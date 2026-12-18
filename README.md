# Science Files Telugu – Shorts pipeline

Same stack as the channel (Three.js 3D + Remotion + Gemini Fenrir Telugu voice), with these upgrades:

| Before (current channel) | Now |
|---|---|
| Captions only as YouTube CC (small, wrap badly, cover the model) | Big burned-in Telugu captions with the current word highlighted in yellow |
| Hook text only on the thumbnail | Thumbnail-style hook title animates in during the first 5 s |
| Parts not labelled on screen | 3D-tracked callout labels that pop in when the narrator names the part |
| Flat, foggy lighting | Studio lighting: key, cyan rim and warm fill lights, metal reflections, soft shadows, dark gradient background with particles, vignette |
| No music or sound effects | Synthesized music bed plus sound effects (clicks, clunks, whooshes, ding), no copyright risk |
| Same look the whole way through | Status badges (🔒 లాక్ / ✗ తప్పు కీ / ✓ సరైన కీ), a punch-in and flash at each scene change, a progress bar and an end card asking viewers to comment and subscribe |
| Served at 720p | Rendered 1080×1920, CRF 16 |

## Make a video

```powershell
.\.venv\Scripts\python -I tools\tts.py content\pin-lock.json   # narration + word timings (cached per scene)
.\.venv\Scripts\python -I tools\sfx.py 55                      # music + SFX (once)
npx remotion studio                                            # preview / tweak live
npx remotion render src/index.ts PinLock out/pin-lock.mp4 --gl=angle
```

## Voice order
1. Gemini TTS, voice **Fenrir**: `GEMINI_API_KEY`, then `GEMINI_API_KEY_2` (it switches keys on quota errors)
2. ElevenLabs **Bunty – Punchy, Crisp and Reel King** (`ELEVENLABS_API_KEY`, optional `ELEVENLABS_VOICE_ID`), model `eleven_v3`
3. edge-tts `te-IN-MohanNeural` (free)

Force one with `$env:TTS_ENGINE='eleven'` (or `gemini` / `edge`).
To re-voice one scene, delete `public/<id>/<scene>.wav`.

## New topic
1. Copy `content/pin-lock.json` and write the scenes: Telugu `text`, a `shot` name, plus `hook`, `chip`, `badges` and `labels`.
2. Add `src/topics/<topic>/` with a `state.ts` (camera shots, motion over time, label anchors, SFX timeline) and a 3D scene component.
3. Point `src/timeline.ts`, `Main.tsx` and `Root.tsx` at it.

## Render on a Mac (Apple Silicon)

```bash
npm install                      # once per machine
REMOTION_HQ=1 npx remotion render src/index.ts <Comp> out/<id>.mp4 --concurrency=8 --hardware-acceleration=if-possible
```

- **Windows-only flag:** drop `--gl=angle` on the Mac.
- **`REMOTION_HQ=1`:** turns on high-quality graphics: full-resolution ambient occlusion and depth of field, 4096 shadow maps and softer shadows.
- **Without the flag:** the default stays fast, for the Windows PC.
- **Graphics stack:** lives in `src/common/Stage.tsx`:
  - soft shadows
  - auto-focus depth of field on the camera target
  - ACES tone mapping
  - a light colour grade
- **A/B test stills:** `REMOTION_DBG="nograde,nodof,noao"` switches parts off.