// Zipper short: everything that moves is a pure function of time.
import {createTimeline, seg, ease, clamp01, bump} from '../../timeline';
import spec from '../../../content/zipper.json';
import timings from '../../../public/zipper/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

/* zipper runs along Y; left tape x<0, right tape x>0 */
export const PITCH = 0.84; // same-side tooth spacing
export const N = 24; // teeth per side
export const Y0 = -10; // first left tooth
export const HEAD = 0.65; // tooth centre offset from axis when closed
export const S_HALF = 1.3; // slider half-length (mouth at +, throat at -)
export const MOUTH_SEP = 0.6;
const SLOPE = 0.22;
export const Y_MIN = -9.1, Y_MAX = 8.9;
export const STOP_TOP = 10.25, STOP_BOT = -10.6;

/** extra half-gap of each side at height y, for a slider centred at ys */
export function sepAt(y: number, ys: number) {
  const throat = ys - S_HALF, mouth = ys + S_HALF;
  if (y <= throat) return 0;
  if (y <= mouth) {
    const u = (y - throat) / (mouth - throat);
    return MOUTH_SEP * u * u * (3 - 2 * u);
  }
  return MOUTH_SEP + (y - mouth) * SLOPE;
}
export const slopeAt = (y: number, ys: number) => (sepAt(y + 0.02, ys) - sepAt(y - 0.02, ys)) / 0.04;
export const leftY = (i: number) => Y0 + i * PITCH;
export const rightY = (i: number) => Y0 + i * PITCH + PITCH / 2;

type V3 = [number, number, number];
type Cam = {pos: V3; target: V3; fov: number};

export type ZipState = {
  ys: number; // slider centre
  front: number; // top plate + tab opacity
  hiY: number; hiWedge: number; hiStops: number; hiLock: number;
  stagger: number; // colour the two sides differently
  hero: number; // single-tooth close-up 0..1
  heroSpin: number;
  tug: number; // sideways pull on the tapes
  heroIndex: number;
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function zipState(time: number): ZipState {
  const {s, p, lt} = sceneAt(time);
  const st: ZipState = {ys: 0, front: 1, hiY: 0, hiWedge: 0, hiStops: 0, hiLock: 0, stagger: 0, hero: 0, heroSpin: 0, tug: 0, heroIndex: 8};
  switch (s.shot) {
    case 'hook':
      st.ys = lerp(-7, 5, ease(clamp01(lt / (s.dur * 0.75))));
      break;
    case 'object':
      st.ys = lerp(5, 0, seg(p, 0, 0.35));
      break;
    case 'teeth':
      st.ys = 0;
      st.hero = seg(p, 0.05, 0.25) * (1 - seg(p, 0.93, 1));
      st.heroSpin = Math.sin(lt * 0.9) * 0.35;
      break;
    case 'stagger':
      st.ys = lerp(0, Y_MIN, seg(p, 0, 0.3));
      st.stagger = seg(p, 0.25, 0.4);
      break;
    case 'slider':
      st.ys = lerp(Y_MIN, -1, seg(p, 0, 0.25));
      st.front = 1 - 0.6 * seg(p, 0.3, 0.45);
      st.hiY = seg(p, 0.35, 0.5);
      break;
    case 'wedge':
      st.ys = -1;
      st.front = 0.4 * (1 - seg(p, 0, 0.25));
      st.hiWedge = seg(p, 0.15, 0.3);
      st.hiY = 1 - seg(p, 0, 0.2);
      break;
    case 'close':
      st.ys = lerp(-1, 3, seg(p, 0.12, 0.95));
      st.front = 0.15;
      break;
    case 'lock':
      st.ys = lerp(3, 5.5, seg(p, 0.05, 0.95));
      st.front = 0.12;
      st.hiLock = seg(p, 0.1, 0.25);
      break;
    case 'strong':
      st.ys = lerp(5.5, Y_MAX, seg(p, 0, 0.25));
      st.tug = bump(p, 0.3, 0.55) + bump(p, 0.6, 0.85);
      break;
    case 'open':
      st.ys = lerp(Y_MAX, 1, seg(p, 0.08, 0.92));
      st.front = 0.3;
      st.hiWedge = 0.8;
      break;
    case 'stop':
      st.ys = lerp(1, Y_MIN, seg(p, 0.1, 0.5));
      st.hiStops = seg(p, 0.45, 0.6);
      break;
    case 'outro':
      st.ys = lerp(Y_MIN, 4, ease(clamp01(lt / (s.dur * 0.8))));
      break;
  }
  return st;
}

const CAM: Record<string, (st: ZipState, lt: number) => Cam> = {
  hook: (st) => ({pos: [6.5, st.ys - 4.2, 11.5], target: [0, st.ys - 0.6, 0], fov: 42}),
  object: () => ({pos: [7, 1.0, 27.5], target: [0, 0.3, 0], fov: 42}),
  teeth: () => ({pos: [0.6, -3.2, 11], target: [0.2, -3.2, 1.8], fov: 40}),
  stagger: () => ({pos: [1.5, -1.5, 15], target: [0, -1, 0], fov: 42}),
  slider: () => ({pos: [0.4, -1.1, 11.5], target: [0, -1.4, 0], fov: 40}),
  wedge: () => ({pos: [1.8, 0.2, 5.6], target: [0, -0.4, 0], fov: 40}),
  close: (st) => ({pos: [3, st.ys - 2.4, 7.5], target: [0, st.ys - 0.7, 0], fov: 42}),
  lock: (st) => ({pos: [1.6, st.ys - 3.1, 4.2], target: [0, st.ys - 2.0, 0], fov: 40}),
  strong: () => ({pos: [0.5, -2.5, 15], target: [0, -2.5, 0], fov: 42}),
  open: (st) => ({pos: [-3, st.ys + 2.6, 7.5], target: [0, st.ys + 1.0, 0], fov: 42}),
  stop: () => ({pos: [3.5, -0.8, 34], target: [0, -0.8, 0], fov: 42}),
  outro: () => ({pos: [10, 2, 32], target: [0, 0.5, 0], fov: 44}),
};

const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export function camAt(time: number): Cam {
  const {s, idx, lt} = sceneAt(time);
  const st = zipState(time);
  const to = CAM[s.shot](st, lt);
  let from = to;
  if (idx > 0) {
    const prev = scenes[idx - 1];
    from = CAM[prev.shot](zipState(prev.start + prev.dur - 0.001), prev.dur);
  }
  const k = ease(lt / Math.min(1.6, s.dur * 0.5));
  const pos = lerp3(from.pos, to.pos, k);
  const target = lerp3(from.target, to.target, k);
  // gentle drift
  const d = 0.25 * Math.sin(time * 0.5);
  pos[0] += d;
  if (s.shot === 'object' || s.shot === 'outro') pos[0] += -4 * clamp01(lt / s.dur);
  return {pos, target, fov: lerp(from.fov, to.fov, k)};
}

/** world-space transform of the hero tooth (teeth shot) */
export function heroPose(st: ZipState) {
  const i = st.heroIndex;
  const home: V3 = [-HEAD, leftY(i), 0];
  const out: V3 = [-0.1, -3.0, 2.2];
  const k = st.hero;
  return {pos: lerp3(home, out, k), scale: lerp(1, 2.0, k), tilt: (-Math.PI / 2) * k, spin: st.heroSpin * k};
}

export function anchors(time: number): Record<string, V3> {
  const st = zipState(time);
  const ys = st.ys;
  const h = heroPose(st);
  const topSep = sepAt(STOP_TOP, ys);
  return {
    tapeL: [-2.4, 5.5, 0.05],
    slider: [0.9, ys + 0.5, 0.45],
    teethR: [0.5, -4.2, 0.2],
    hook: [h.pos[0] + 0.4 * h.scale, h.pos[1] + 0.24 * h.scale, h.pos[2]],
    hollow: [h.pos[0] + 0.4 * h.scale, h.pos[1] - 0.1 * h.scale, h.pos[2]],
    mouthL: [-0.95, ys + 1.25, 0.45],
    throat: [0, ys - 1.25, 0.45],
    wedge: [0, ys + 0.75, 0.32],
    stopTop: [-HEAD - topSep, STOP_TOP, 0.15],
    stopBottom: [0, STOP_BOT, 0.15],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.28});
    const at = (p: number) => s.start + p * s.dur;
    if (s.shot === 'hook') ev.push({t: 0.1, file: 'zip', vol: 0.7});
    if (s.shot === 'object') ev.push({t: at(0.02), file: 'zip', vol: 0.4});
    if (s.shot === 'teeth') ev.push({t: at(0.08), file: 'pop', vol: 0.45});
    if (s.shot === 'stagger') ev.push({t: at(0.05), file: 'zip', vol: 0.4});
    if (s.shot === 'close') ev.push({t: at(0.14), file: 'zip', vol: 0.55});
    if (s.shot === 'strong') { ev.push({t: at(0.42), file: 'clunk', vol: 0.45}); ev.push({t: at(0.72), file: 'clunk', vol: 0.45}); }
    if (s.shot === 'open') ev.push({t: at(0.1), file: 'zip', vol: 0.6});
    if (s.shot === 'stop') { ev.push({t: at(0.12), file: 'zip', vol: 0.45}); ev.push({t: at(0.5), file: 'clunk', vol: 0.6}); }
    if (s.shot === 'outro') ev.push({t: at(0.02), file: 'zip', vol: 0.5});
  });
  // tick for every tooth that locks in the slow close-up
  const lock = scenes.find((s) => s.shot === 'lock');
  if (lock) {
    let prevK = -1;
    for (let t = lock.start; t < lock.start + lock.dur; t += 1 / 30) {
      const k = Math.floor((zipState(t).ys - S_HALF) / (PITCH / 2));
      if (prevK !== -1 && k !== prevK) ev.push({t, file: 'click', vol: 0.35});
      prevK = k;
    }
  }
  return ev;
}
