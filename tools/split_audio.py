"""Split one long narration take (all scenes read in order) into per-scene wavs.

Usage: python -I tools/split_audio.py content/<id>.json <mp3 url or path> <engine-label> [skip ids, comma sep]
Scenes listed in `skip` (e.g. a shared cta clip already in public/<id>/) are not expected in the take.
Cuts at the silences closest to where each scene should end (by text length).
"""
import json, re, subprocess, sys, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from tts import ffprobe_dur, proportional_words  # noqa: E402

spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
src, engine = sys.argv[2], sys.argv[3]
skip = set(sys.argv[4].split(",")) if len(sys.argv) > 4 else set()
out = ROOT / "public" / spec["id"]
out.mkdir(parents=True, exist_ok=True)
tmp = Path(tempfile.mkdtemp())
full = tmp / "full.mp3"
cache = ROOT / "out" / "takes" / f"{spec['id']}.mp3"
if src.startswith("http"):
    with urllib.request.urlopen(src, timeout=120) as r:
        full.write_bytes(r.read())
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_bytes(full.read_bytes())
else:
    full.write_bytes(Path(src).read_bytes())
total = ffprobe_dur(full)
todo = [s for s in spec["scenes"] if s["id"] not in skip]

# silences
log = subprocess.run(["ffmpeg", "-v", "info", "-i", str(full), "-af", "silencedetect=noise=-38dB:d=0.18", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
sil = [(a, b) for a, b in zip(starts, ends) if a > 0.3 and b < total - 0.3]
import math
weights = [len(s["text"]) + 6 for s in todo]
W = sum(weights)
n, C = len(todo), len(sil)
mids = [(a + b) / 2 for a, b in sil]
pts = [0.0] + mids + [total]  # index 0 = start, C+1 = end


def seg_cost(i, j, k):
    """scene k spans pts[i]..pts[j]; penalise speaking-rate deviation"""
    d = pts[j] - pts[i]
    if d <= 0.4:
        return 1e9
    exp = weights[k] / W * total
    return 6 * math.log(d / exp) ** 2


def gap_bonus(j):
    if j == 0 or j == C + 1:
        return 0
    a, b = sil[j - 1]
    return -min(b - a, 0.9) * 1.5


# DP: best[k][j] = min cost placing the end of scene k at point j
INF = float("inf")
best = [[INF] * (C + 2) for _ in range(n)]
back = [[-1] * (C + 2) for _ in range(n)]
for j in range(1, C + 2):
    best[0][j] = seg_cost(0, j, 0) + gap_bonus(j)
for k in range(1, n):
    for j in range(1, C + 2):
        for i in range(1, j):
            if best[k - 1][i] == INF:
                continue
            c = best[k - 1][i] + seg_cost(i, j, k) + gap_bonus(j)
            if c < best[k][j]:
                best[k][j], back[k][j] = c, i
ends = [C + 1]
for k in range(n - 1, 0, -1):
    ends.append(back[k][ends[-1]])
ends = ends[::-1]  # point index of each scene's end
cuts = [sil[j - 1] for j in ends[:-1]]
for k, (a, b) in enumerate(cuts):
    print(f"  cut {k}: {a:6.2f}-{b:6.2f}")
bounds = [0.0] + [m for pair in cuts for m in pair] + [total]
for i, sc in enumerate(todo):
    t0, t1 = bounds[2 * i], bounds[2 * i + 1]
    wav = out / f"{sc['id']}.wav"
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-ss", f"{max(0, t0 - 0.03):.3f}", "-to", f"{t1 + 0.05:.3f}", "-i", str(full), "-af",
                           "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                           "silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.12",
                           "-ar", "24000", "-ac", "1", str(wav)])
    wav.with_suffix(".txt").write_text(engine + "|" + sc["text"], encoding="utf-8")
scenes = []
for sc in spec["scenes"]:
    wav = out / f"{sc['id']}.wav"
    dur = ffprobe_dur(wav)
    scenes.append({"id": sc["id"], "audio": f"{spec['id']}/{wav.name}", "duration": round(dur, 3),
                   "words": proportional_words(sc["text"], dur)})
    print(f"  {sc['id']:12s} {dur:5.2f}s  {len(sc['text'])} chars  {len(sc['text']) / max(dur, 0.1):4.1f} ch/s")
(out / "timings.json").write_text(json.dumps({"engine": [engine], "scenes": scenes}, ensure_ascii=False, indent=1), encoding="utf-8")
print("total", round(sum(s["duration"] for s in scenes), 1), "s")
