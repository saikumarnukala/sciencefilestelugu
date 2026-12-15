// Hand pump short: all motion is a pure function of time.
import {createTimeline, seg, ease} from '../../timeline';
import {makeCam, Cam, V3, lerp} from '../../common/Stage';
import spec from '../../../content/hand-pump.json';
import timings from '../../../public/hand-pump/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const PIVOT: V3 = [1.4, 4.7, 0];
export const SHORT = 1.4; // pivot -> rod
export const LONG = 4.6; // pivot -> grip
export const A = 0.36; // handle swing (rad)
export const CYL_TOP = -10.6, CYL_BOT = -12.6, PLUNGER0 = -11.6;
export const SPOUT_Y = 3.3;
export const WATER_TABLE = -6;

export type HState = {
  theta: number; // handle angle, + = grip end up
  rodLift: number; footOpen: number; plungerOpen: number;
  level: number; // water level in the rising main
  stream: number; // water out of the spout
  front: number; // ground + pipe front half
  hiHandle: number; hiCyl: number; hiPlunger: number; hiFoot: number; hiRod: number; hiTable: number;
  rise: number; // water rising particles in the main
};

const thetaAt = (time: number): number => {
  const {s, p, lt} = sceneAt(time);
  switch (s.shot) {
    case 'hook': case 'lift': case 'spout': return A * Math.sin(lt * 5.2);
    case 'lever': case 'outro': return A * Math.sin(lt * 3);
    case 'handle': return lerp(A, -A, seg(p, 0.15, 0.55));
    case 'up': return lerp(A, -A, seg(p, 0.12, 0.55));
    case 'down': return lerp(-A, A, seg(p, 0.12, 0.55));
    default: return A;
  }
};

export function hState(time: number): HState {
  const {s, p, lt} = sceneAt(time);
  const theta = thetaAt(time);
  const rodLift = -Math.sin(theta) * SHORT;
  const v = -Math.sin(thetaAt(time + 0.05)) * SHORT - (-Math.sin(thetaAt(time - 0.05)) * SHORT);
  const st: HState = {theta, rodLift, footOpen: Math.min(1, Math.max(0, v * 8)), plungerOpen: Math.min(1, Math.max(0, -v * 8)),
    level: CYL_TOP, stream: 0, front: 0, hiHandle: 0, hiCyl: 0, hiPlunger: 0, hiFoot: 0, hiRod: 0, hiTable: 0, rise: 0};
  const idx = scenes.indexOf(s);
  const liftIdx = scenes.findIndex((x) => x.shot === 'lift');
  if (idx > liftIdx) st.level = SPOUT_Y;
  switch (s.shot) {
    case 'hook': st.front = 1; st.level = SPOUT_Y; st.stream = seg(p, 0.1, 0.3); break;
    case 'object': st.front = 1; st.hiHandle = 0; break;
    case 'cut': st.front = 1 - seg(p, 0.25, 0.8); st.hiTable = seg(p, 0.7, 0.9); break;
    case 'parts':
      st.hiCyl = seg(p, 0.05, 0.25) * (1 - seg(p, 0.4, 0.5));
      st.hiPlunger = seg(p, 0.35, 0.5) * (1 - seg(p, 0.7, 0.8));
      st.hiFoot = seg(p, 0.65, 0.8);
      break;
    case 'handle': st.hiHandle = seg(p, 0.05, 0.2); st.hiRod = seg(p, 0.35, 0.55); break;
    case 'up': st.hiFoot = st.footOpen; break;
    case 'down': st.hiPlunger = st.plungerOpen; st.level = CYL_TOP + 0.3 * seg(p, 0.3, 0.9); break;
    case 'lift': {
      const strokes = lt * 5.2 / (2 * Math.PI);
      const k = Math.min(1, (Math.floor(strokes) + ease(strokes % 1)) / Math.max(1, s.dur * 5.2 / (2 * Math.PI) - 0.6));
      st.level = lerp(CYL_TOP + 0.3, SPOUT_Y, k);
      st.rise = 1;
      break;
    }
    case 'spout': st.stream = seg(p, 0.05, 0.2); break;
    case 'lever': st.stream = 1; st.hiHandle = seg(p, 0.05, 0.2); break;
    case 'outro': st.stream = 1; st.front = seg(p, 0, 0.5); break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [-2.5, 4.6, 12], target: [0.4, 2.6, 0], fov: 44}),
  object: () => ({pos: [6, 5, 15], target: [0.6, 2.4, 0], fov: 42}),
  cut: (p) => ({pos: [4, lerp(2, -3, p), lerp(18, 31, p)], target: [0, lerp(1, -4.2, p), 0], fov: 44}),
  parts: () => ({pos: [2.2, -10.9, 7], target: [0, -11.6, 0], fov: 42}),
  handle: () => ({pos: [5, 4.4, 14], target: [2.2, 3.2, 0], fov: 42}),
  up: () => ({pos: [2.4, -11.0, 6.4], target: [0, -11.7, 0], fov: 42}),
  down: () => ({pos: [-2.2, -11.0, 6.4], target: [0, -11.5, 0], fov: 42}),
  lift: () => ({pos: [3, -3.5, 31], target: [0, -4.2, 0], fov: 44}),
  spout: () => ({pos: [-4.5, 3.6, 9], target: [-1.6, 2.4, 0], fov: 42}),
  lever: () => ({pos: [5, 5.4, 13.5], target: [2.6, 4.0, 0], fov: 42}),
  outro: () => ({pos: [6, 2, 26], target: [0, -1.5, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 4);

export const handleEnd = (st: HState, d: number): V3 => [PIVOT[0] + d * Math.cos(st.theta), PIVOT[1] + d * Math.sin(st.theta), 0];

export function anchors(time: number): Record<string, V3> {
  const st = hState(time);
  return {
    handle: handleEnd(st, LONG * 0.8),
    spout: [-1.9, SPOUT_Y + 0.1, 0.3],
    cyl: [0.42, -11.2, 0.1],
    plunger: [-0.3, PLUNGER0 + st.rodLift, 0.1],
    foot: [-0.25, CYL_BOT + 0.1, 0.1],
    rod: [0.05, 2.2, 0.1],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (['hook', 'lift', 'spout'].includes(s.shot)) for (let k = 0; k < s.dur * 5.2 / (2 * Math.PI); k++) ev.push({t: s.start + (k * 2 * Math.PI) / 5.2 + 0.3, file: 'clunk', vol: 0.25});
    if (s.shot === 'hook' || s.shot === 'spout') ev.push({t: s.start + 0.2 * s.dur, file: 'boil', vol: 0.25});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (['up', 'down', 'handle'].includes(s.shot)) ev.push({t: s.start + 0.5 * s.dur, file: 'clunk', vol: 0.35});
    if (['parts', 'lever'].includes(s.shot)) ev.push({t: s.start + 0.15 * s.dur, file: 'ding', vol: 0.35});
  });
  return ev;
}
