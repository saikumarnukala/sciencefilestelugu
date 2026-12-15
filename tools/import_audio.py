"""Import narration clips made outside tts.py (e.g. ElevenLabs MCP) into public/<id>/.

Usage: python -I tools/import_audio.py content/<id>.json <map.json> <engine-label>
map.json: {"<scene id>": "<https url of an mp3>", ...}
Writes <scene>.wav, the <scene>.txt stamp and timings.json (proportional word timings).
"""
import json, subprocess, sys, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from tts import ffprobe_dur, proportional_words  # noqa: E402

spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
urls = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
engine = sys.argv[3]
out = ROOT / "public" / spec["id"]
out.mkdir(parents=True, exist_ok=True)
tmp = Path(tempfile.mkdtemp())
scenes = []
for sc in spec["scenes"]:
    wav = out / f"{sc['id']}.wav"
    if sc["id"] in urls:
        mp3 = tmp / f"{sc['id']}.mp3"
        with urllib.request.urlopen(urls[sc["id"]], timeout=60) as r:
            mp3.write_bytes(r.read())
        # trim leading/trailing silence, keep 24 kHz mono like the other engines
        subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", str(mp3), "-af",
                               "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                               "silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.12",
                               "-ar", "24000", "-ac", "1", str(wav)])
        wav.with_suffix(".txt").write_text(engine + "|" + sc["text"], encoding="utf-8")
    dur = ffprobe_dur(wav)
    scenes.append({"id": sc["id"], "audio": f"{spec['id']}/{wav.name}", "duration": round(dur, 3),
                   "words": proportional_words(sc["text"], dur)})
    print(f"  {sc['id']:8s} {dur:5.2f}s")
(out / "timings.json").write_text(json.dumps({"engine": [engine], "scenes": scenes}, ensure_ascii=False, indent=1), encoding="utf-8")
print("total", round(sum(s["duration"] for s in scenes), 1), "s")
