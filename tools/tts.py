"""Generate narration + word timings for a short.

Usage: python tools/tts.py content/pin-lock.json

Uses Gemini TTS (voice Fenrir, same as the channel) when GEMINI_API_KEY is set,
otherwise falls back to edge-tts (te-IN-MohanNeural, free, no key).
Writes public/<id>/<scene>.wav and public/<id>/timings.json.
"""
import asyncio, base64, json, os, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEMINI_MODEL = os.environ.get("GEMINI_TTS_MODEL", "gemini-2.5-flash-preview-tts")
GEMINI_VOICE = os.environ.get("GEMINI_TTS_VOICE", "Fenrir")
EDGE_VOICE = os.environ.get("EDGE_TTS_VOICE", "te-IN-MohanNeural")
STYLE = ("Read this in Telugu like an excited, friendly science YouTuber explaining to a curious "
         "friend. Natural pace, clear, energetic but not shouting: ")


def ffprobe_dur(p: Path) -> float:
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                   "-of", "default=nw=1:nk=1", str(p)])
    return float(out.strip())


def proportional_words(text: str, dur: float, lead=0.05, tail=0.15):
    """Gemini gives no timestamps: spread words by character weight."""
    words = text.split()
    weights = [len(w) + 2 for w in words]
    total = sum(weights)
    t, span, res = lead, max(dur - lead - tail, 0.5), []
    for w, wt in zip(words, weights):
        d = span * wt / total
        res.append({"text": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
    return res


def load_keys():
    """GEMINI_API_KEY, GEMINI_API_KEY_2, ... from the process env or the Windows user env."""
    names = ["GEMINI_API_KEY"] + [f"GEMINI_API_KEY_{i}" for i in range(2, 6)]
    keys = []
    for n in names:
        v = os.environ.get(n)
        if not v and os.name == "nt":
            try:
                import winreg
                with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as k:
                    v = winreg.QueryValueEx(k, n)[0]
            except OSError:
                v = None
        if v:
            keys.append(v.strip())
    return keys


def gemini(text: str, wav: Path, keys: list):
    """Try each key in turn; move to the next on quota / auth errors."""
    import urllib.error
    last = None
    import http.client, time
    for i, key in enumerate(list(keys)):
        try:
            for attempt in range(4):
                try:
                    return gemini_one(text, wav, key)
                except (urllib.error.URLError, http.client.HTTPException, ConnectionError, TimeoutError) as e:
                    if isinstance(e, urllib.error.HTTPError) and e.code not in (500, 502, 503, 504):
                        raise
                    print(f"    network/server error ({e}); retry {attempt + 1}")
                    time.sleep(3 * (attempt + 1))
            raise RuntimeError("network retries exhausted")
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="ignore")[:300]
            last = f"key#{i + 1} HTTP {e.code}: {msg}"
            print("   ", last)
            if e.code in (429, 403, 401, 400):
                keys.append(keys.pop(0))  # rotate: next scene starts with the next key
                continue
            raise
    raise RuntimeError("all Gemini keys failed: " + str(last))


def gemini_one(text: str, wav: Path, key: str):
    body = {
        "contents": [{"parts": [{"text": STYLE + text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": GEMINI_VOICE}}},
        },
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
        data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = json.load(r)
    pcm = base64.b64decode(data["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    raw = wav.with_suffix(".pcm")
    raw.write_bytes(pcm)
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1",
                           "-i", str(raw), "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                           "silenceremove=start_periods=1:start_threshold=-50dB,areverse", "-ar", "48000", str(wav)])
    raw.unlink()
    return proportional_words(text, ffprobe_dur(wav))


def user_env(name: str):
    v = os.environ.get(name)
    if not v and os.name == "nt":
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as k:
                v = winreg.QueryValueEx(k, name)[0]
        except OSError:
            v = None
    return v.strip() if v else None


ELEVEN_VOICE_NAME = os.environ.get("ELEVENLABS_VOICE_NAME", "Bunty")
ELEVEN_MODEL = os.environ.get("ELEVENLABS_MODEL", "eleven_v3")  # v3 supports Telugu


def _xi(method, path, key, body=None):
    req = urllib.request.Request("https://api.elevenlabs.io" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"xi-api-key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)


def eleven_voice_id(key: str) -> str:
    vid = user_env("ELEVENLABS_VOICE_ID") or "FZkK3TvQ0pjyDmT8fzIW"  # Bunty - Punchy, Crisp and Reel King
    if vid:
        return vid
    name = ELEVEN_VOICE_NAME.lower()
    for v in _xi("GET", "/v1/voices", key).get("voices", []):
        if v["name"].lower().startswith(name):
            return v["voice_id"]
    # not in "My voices" yet: find it in the shared library and add it
    q = urllib.parse.quote(ELEVEN_VOICE_NAME)
    for v in _xi("GET", f"/v1/shared-voices?search={q}&page_size=20", key).get("voices", []):
        if v["name"].lower().startswith(name):
            _xi("POST", f"/v1/voices/add/{v['public_owner_id']}/{v['voice_id']}", key, {"new_name": v["name"]})
            return v["voice_id"]
    raise RuntimeError(f"ElevenLabs voice '{ELEVEN_VOICE_NAME}' not found")


def eleven(text: str, wav: Path, key: str, voice_id: str):
    data = _xi("POST", f"/v1/text-to-speech/{voice_id}/with-timestamps?output_format=mp3_44100_128", key,
               {"text": text, "model_id": ELEVEN_MODEL,
                "voice_settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.5, "use_speaker_boost": True}})
    tmp = wav.with_suffix(".mp3")
    tmp.write_bytes(base64.b64decode(data["audio_base64"]))
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-ar", "48000", str(wav)])
    tmp.unlink()
    al = data.get("alignment") or {}
    chars, st, en = al.get("characters", []), al.get("character_start_times_seconds", []), al.get("character_end_times_seconds", [])
    words, cur, ws = [], "", None
    for c, s, e in zip(chars, st, en):
        if c.isspace():
            if cur:
                words.append({"text": cur, "start": round(ws, 3), "end": round(prev_e, 3)})
            cur, ws = "", None
            continue
        if ws is None:
            ws = s
        cur += c
        prev_e = e
    if cur:
        words.append({"text": cur, "start": round(ws, 3), "end": round(prev_e, 3)})
    return words or proportional_words(text, ffprobe_dur(wav))


async def edge(text: str, wav: Path):
    import edge_tts
    try:
        com = edge_tts.Communicate(text, EDGE_VOICE, rate="+8%", boundary="WordBoundary")
    except TypeError:
        com = edge_tts.Communicate(text, EDGE_VOICE, rate="+8%")
    mp3, words = bytearray(), []
    async for ch in com.stream():
        if ch["type"] == "audio":
            mp3 += ch["data"]
        elif ch["type"] == "WordBoundary":
            s = ch["offset"] / 1e7
            words.append({"text": ch["text"], "start": round(s, 3), "end": round(s + ch["duration"] / 1e7, 3)})
    tmp = wav.with_suffix(".mp3")
    tmp.write_bytes(mp3)
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-ar", "48000", str(wav)])
    tmp.unlink()
    dur = ffprobe_dur(wav)
    return words if words else proportional_words(text, dur)


def main():
    spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    out = ROOT / "public" / spec["id"]
    out.mkdir(parents=True, exist_ok=True)
    # Priority: Gemini Fenrir (all keys) -> ElevenLabs "Bunty" -> edge-tts.  TTS_ENGINE=eleven|edge forces one.
    force = os.environ.get("TTS_ENGINE", "auto")
    gkeys = load_keys() if force in ("auto", "gemini") else []
    xi_key = user_env("ELEVENLABS_API_KEY") if force in ("auto", "eleven") else None
    xi_voice = None
    print("TTS: gemini keys =", len(gkeys), "| elevenlabs key =", bool(xi_key))
    scenes, engines = [], set()
    old = {}
    tj = out / "timings.json"
    if tj.exists():
        old = {s["id"]: s for s in json.loads(tj.read_text(encoding="utf-8"))["scenes"]}
    for sc in spec["scenes"]:
        wav = out / f"{sc['id']}.wav"
        stamp = wav.with_suffix(".txt")
        cached_engine = stamp.read_text(encoding="utf-8").split("|", 1)[0] if stamp.exists() else ""
        upgrade = gkeys and not cached_engine.startswith("gemini")  # re-try fallback scenes with Fenrir
        if wav.exists() and stamp.exists() and stamp.read_text(encoding="utf-8").split("|", 1)[-1] == sc["text"] \
                and sc["id"] in old and force == "auto" and not upgrade:
            engine, words = cached_engine, old[sc["id"]]["words"]  # cached
        else:
            words = None
            if gkeys:
                import time
                for rnd in range(7):  # free tier is a per-minute limit: wait it out before giving up
                    try:
                        words, engine = gemini(sc["text"], wav, gkeys), "gemini:" + GEMINI_VOICE
                        time.sleep(12)  # pace requests so the next scene doesn't hit the per-minute cap
                        break
                    except Exception as e:
                        if "429" in str(e) and rnd < 6:
                            print(f"    all keys rate-limited; waiting 65s (round {rnd + 1}/6)")
                            time.sleep(65)
                            continue
                        print("    gemini failed for this scene:", str(e)[:160], "-> next engine")
                        break
            if words is None and wav.exists() and cached_engine and sc["id"] in old \
                    and stamp.read_text(encoding="utf-8").split("|", 1)[-1] == sc["text"]:
                engine, words = cached_engine, old[sc["id"]]["words"]  # keep the existing fallback audio
            if words is None and xi_key:
                try:
                    xi_voice = xi_voice or eleven_voice_id(xi_key)
                    words, engine = eleven(sc["text"], wav, xi_key, xi_voice), "eleven:" + ELEVEN_VOICE_NAME
                except Exception as e:
                    print("    elevenlabs failed:", str(e)[:160], "-> edge-tts")
                    xi_key = None
            if words is None:
                words, engine = asyncio.run(edge(sc["text"], wav)), "edge:" + EDGE_VOICE
            stamp.write_text(engine + "|" + sc["text"], encoding="utf-8")
        engines.add(engine)
        dur = ffprobe_dur(wav)
        scenes.append({"id": sc["id"], "audio": f"{spec['id']}/{wav.name}", "duration": round(dur, 3), "words": words})
        print(f"  {sc['id']:8s} {dur:5.2f}s  {len(words)} words  [{engine}]")
    (out / "timings.json").write_text(json.dumps({"engine": sorted(engines), "scenes": scenes}, ensure_ascii=False, indent=1),
                                      encoding="utf-8")
    print("total", round(sum(s["duration"] for s in scenes), 1), "s")


if __name__ == "__main__":
    main()
