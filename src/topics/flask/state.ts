// Vacuum flask short: all motion is a pure function of time.
import {createTimeline, seg, ease, clamp01} from '../../timeline';
import spec from '../../../content/flask.json';
import timings from '../../../public/flask/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const CUP_X = -5;
export const TEA_Y = 6.3; // tea level in the flask
export const CUP_TEA_Y = 2.6;

type V3 = [number, number, number];
type Cam = {pos: V3; target: V3; fov: number};

export type FState = {
  front: number; // flask outer half opacity
  capLift: number; // cap + stopper lifted off 0..1
  cup: number; // comparison cup visible 0..1
  cupFront: number;
  steamTop: number; // steam out of the open flask mouth
  steamNeck: number; // steam trapped under the stopper
  cupSteam: number; // steam over the open cup
  air: number; // air particles in the vacuum gap 0..1 (1 = full of air)
  airOut: number; // 0..1 progress of air being pumped out
  hiWalls: number; hiGap: number; hiMirror: number; hiStopper: number;
  conduct: number; // conduction chains in the cup wall
  convect: number; // warm air rising off the cup
  radiate: number; // heat rays out of the cup
  block: number; // blocked versions inside the flask
  glassT: number; flaskT: number; // HUD temperatures
  hud: 0 | 1 | 2; // 0 none, 1 glass only, 2 both
};

export function fState(time: number): FState {
  const {s, p} = sceneAt(time);
  const st: FState = {
    front: 0, capLift: 0, cup: 1, cupFront: 0, steamTop: 0, steamNeck: 0, cupSteam: 1, air: 0, airOut: 1,
    hiWalls: 0, hiGap: 0, hiMirror: 0, hiStopper: 0, conduct: 0, convect: 0, radiate: 0, block: 0,
    glassT: 90, flaskT: 90, hud: 0,
  };
  const order = scenes.findIndex((x) => x.shot === 'cup');
  const idx = scenes.indexOf(s);
  if (idx < order) { st.cup = 0; st.cupSteam = 0; st.cupFront = 1; st.air = 1; st.airOut = 0; }
  switch (s.shot) {
    case 'hook':
      st.front = 1;
      st.capLift = 1;
      st.steamTop = 1;
      break;
    case 'object':
      st.front = 1;
      st.capLift = 1 - ease(seg(p, 0, 0.3));
      st.steamTop = 1 - seg(p, 0, 0.3);
      break;
    case 'cut':
      st.front = 1 - seg(p, 0.3, 0.8);
      break;
    case 'walls':
      st.hiWalls = seg(p, 0.05, 0.2);
      break;
    case 'vacuum':
      st.hiGap = seg(p, 0.45, 0.65);
      st.airOut = seg(p, 0.08, 0.5);
      st.air = 1 - st.airOut;
      break;
    case 'silver':
      st.air = 0; st.airOut = 1;
      st.hiMirror = seg(p, 0.05, 0.25);
      break;
    case 'cup':
      st.cup = ease(seg(p, 0, 0.3));
      st.cupSteam = st.cup;
      st.cupFront = 1 - seg(p, 0.45, 0.85);
      st.air = 0; st.airOut = 1;
      st.hud = 1;
      st.glassT = 90;
      break;
    case 'conduct':
      st.conduct = seg(p, 0.05, 0.2);
      st.hud = 1; st.glassT = 90 - 12 * p;
      break;
    case 'convect':
      st.convect = seg(p, 0.05, 0.25);
      st.hud = 1; st.glassT = 78 - 12 * p;
      break;
    case 'radiate':
      st.radiate = seg(p, 0.05, 0.2);
      st.hud = 1; st.glassT = 66 - 10 * p;
      break;
    case 'block':
      st.block = seg(p, 0.05, 0.2);
      st.hiGap = 0.5 * st.block;
      st.hud = 2; st.glassT = 56; st.flaskT = 89;
      break;
    case 'lid':
      st.hiStopper = seg(p, 0.05, 0.2);
      st.steamNeck = seg(p, 0, 0.2);
      st.hud = 2; st.glassT = 52; st.flaskT = 88;
      break;
    case 'outro':
      st.front = seg(p, 0, 0.4);
      st.cupFront = st.front;
      st.cupSteam = 0.4;
      break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [2.6, 13.6, 7.5], target: [0, 10.2, 0], fov: 44}),
  object: () => ({pos: [8, 7, 24], target: [0, 5.4, 0], fov: 42}),
  cut: () => ({pos: [3, 6, 17], target: [0, 5, 0], fov: 42}),
  walls: () => ({pos: [1.6, 5.2, 18], target: [0, 4.8, 0], fov: 42}),
  vacuum: () => ({pos: [4.5, 4.6, 11.5], target: [0.7, 4.2, 0], fov: 42}),
  silver: () => ({pos: [-3.2, 5.6, 8.5], target: [-0.6, 5.0, 0], fov: 42}),
  cup: () => ({pos: [CUP_X + 2.5, 4.5, 11.5], target: [CUP_X, 2.6, 0], fov: 42}),
  conduct: () => ({pos: [CUP_X + 1.2, 2.2, 7], target: [CUP_X, 1.6, 0], fov: 42}),
  convect: () => ({pos: [CUP_X + 2.5, 5, 13], target: [CUP_X, 4.6, 0], fov: 42}),
  radiate: () => ({pos: [CUP_X + 1, 2.5, 12], target: [CUP_X, 1.8, 0], fov: 42}),
  block: () => ({pos: [0.9, 4.2, 8.5], target: [0, 4.0, 0], fov: 42}),
  lid: () => ({pos: [3.0, 10.5, 9.5], target: [0, 8.2, 0], fov: 42}),
  outro: () => ({pos: [4, 7, 28], target: [-2.4, 4.8, 0], fov: 44}),
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export function camAt(time: number): Cam {
  const {s, idx, p, lt} = sceneAt(time);
  const to = CAM[s.shot](p);
  const from = idx > 0 ? CAM[scenes[idx - 1].shot](1) : to;
  const k = ease(lt / Math.min(1.6, s.dur * 0.5));
  const pos = lerp3(from.pos, to.pos, k);
  const target = lerp3(from.target, to.target, k);
  pos[0] += 0.2 * Math.sin(time * 0.5);
  if (s.shot === 'object' || s.shot === 'outro') pos[0] -= 5 * clamp01(lt / s.dur);
  return {pos, target, fov: lerp(from.fov, to.fov, k)};
}

export function anchors(time: number): Record<string, V3> {
  const st = fState(time);
  return {
    lid: [0.9, 9.9 + 2.2 * st.capLift, 0.6],
    body: [-1.6, 4, 0.6],
    outer: [-1.56, 5.6, 0.05],
    inner: [1.22, 5.6, 0.05],
    gap: [1.38, 3.8, 0.05],
    mirror: [-1.25, 6.0, 0.05],
    stopper: [0.55, 9.0, 0.1],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') ev.push({t: 0.1, file: 'boil', vol: 0.25});
    if (s.shot === 'object') ev.push({t: s.start + 0.25 * s.dur, file: 'clunk', vol: 0.45});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (['vacuum', 'conduct', 'convect', 'radiate', 'block'].includes(s.shot)) ev.push({t: s.start + 0.12 * s.dur, file: 'ding', vol: 0.35});
    if (s.shot === 'lid') ev.push({t: s.start + 0.1 * s.dur, file: 'clunk', vol: 0.4});
  });
  return ev;
}
