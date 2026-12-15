// Matchstick short: all motion is a pure function of time.
import {createTimeline, seg, ease, bump} from '../../timeline';
import {makeCam, Cam, V3, lerp, lerp3} from '../../common/Stage';
import spec from '../../../content/matchstick.json';
import timings from '../../../public/matchstick/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const BOX = {x: 5.2, y: 1.5, z: 3.6};
export const STRIP_Z = BOX.z / 2 + 0.012;

export type MState = {
  headPos: V3; // world position of the match head centre
  rot: V3; // match group rotation (stick runs along local +y from the head)
  front: number; // head cut-away (1 = solid)
  flame: number; heat: number; sparks: number; o2: number; sulfurGlow: number; waxHi: number;
  hiStrip: number; hiHead: number; pGrab: number;
};

const UP: V3 = [0, 0, -Math.PI]; // head on top, stick hanging down
const STRIKE: V3 = [0.5, 0, -0.8]; // stick up-right and out of the strip face
const strikeHead = (k: number): V3 => [lerp(1.9, -1.7, k), 0.75, STRIP_Z + 0.17];

export function mState(time: number): MState {
  const {s, p} = sceneAt(time);
  const st: MState = {headPos: [2.2, 4.2, 1.2], rot: UP, front: 1, flame: 0, heat: 0, sparks: 0, o2: 0, sulfurGlow: 0, waxHi: 0,
    hiStrip: 0, hiHead: 0, pGrab: 0};
  const idx = scenes.indexOf(s);
  const lit = scenes.findIndex((x) => x.shot === 'sulfur');
  if (idx > lit) st.flame = 1;
  switch (s.shot) {
    case 'hook': {
      const k = seg(p, 0.12, 0.42);
      const away = seg(p, 0.42, 0.7);
      st.headPos = lerp3(strikeHead(k), [-1.2, 3.6, 2.4], away);
      st.rot = lerp3(STRIKE, UP, away);
      st.heat = bump(p, 0.15, 0.48);
      st.sparks = bump(p, 0.36, 0.6);
      st.flame = seg(p, 0.4, 0.6);
      break;
    }
    case 'object':
      break;
    case 'head':
      st.front = 1 - seg(p, 0.1, 0.4); st.hiHead = seg(p, 0.1, 0.3); break;
    case 'strip':
      st.hiStrip = seg(p, 0.1, 0.3); break;
    case 'rub': {
      const into = seg(p, 0, 0.25);
      const k = seg(p, 0.25, 0.95);
      st.headPos = lerp3([2.2, 4.2, 1.2], strikeHead(k * 0.7), into);
      st.rot = lerp3(UP, STRIKE, into);
      st.heat = seg(p, 0.3, 0.5);
      break;
    }
    case 'spark': {
      const k = 0.7 + 0.3 * seg(p, 0, 0.4);
      st.headPos = strikeHead(k);
      st.rot = STRIKE;
      st.heat = 1 - 0.5 * seg(p, 0.4, 0.8);
      st.pGrab = seg(p, 0.05, 0.4);
      st.sparks = seg(p, 0.35, 0.5) * (1 - 0.3 * seg(p, 0.8, 1));
      break;
    }
    case 'oxygen':
      st.headPos = [-1.2, 3.6, 2.4]; st.front = 0; st.sparks = 0.08; st.o2 = seg(p, 0.15, 0.4); st.heat = 0.1; break;
    case 'sulfur':
      st.headPos = [-1.2, 3.6, 2.4]; st.front = seg(p, 0.5, 0.8); st.o2 = 1 - seg(p, 0.6, 0.9);
      st.sulfurGlow = seg(p, 0.05, 0.35); st.flame = seg(p, 0.2, 0.55); st.heat = 0.8; break;
    case 'wood':
      st.headPos = [-1.2, 3.6, 2.4]; st.waxHi = seg(p, 0.15, 0.35); break;
    case 'safety':
      st.headPos = [-1.2, 3.6, 2.4]; st.hiStrip = seg(p, 0.1, 0.3); st.hiHead = st.hiStrip; break;
    case 'outro':
      st.headPos = [-1.2, 3.6, 2.4]; break;
  }
  if (['oxygen', 'sulfur', 'wood', 'safety', 'outro'].includes(s.shot)) st.rot = UP;
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: (p) => ({pos: [lerp(1.2, -0.6, p), 3.2, 8.5], target: [lerp(0.4, -0.8, p), lerp(1.4, 2.6, p), 1.6], fov: 44}),
  object: () => ({pos: [5, 6.5, 11], target: [0.4, 1.8, 0], fov: 42}),
  head: () => ({pos: [2.35, 4.3, 2.75], target: [2.2, 4.15, 1.2], fov: 40}),
  strip: () => ({pos: [0.3, 1.0, 3.6], target: [0.2, 0.75, STRIP_Z], fov: 40}),
  rub: () => ({pos: [0.8, 2.2, 6.2], target: [0.6, 1.1, 1.8], fov: 42}),
  spark: () => ({pos: [-1.0, 1.4, 3.8], target: [-1.3, 0.85, 2.0], fov: 40}),
  oxygen: () => ({pos: [-1.1, 3.75, 3.6], target: [-1.2, 3.6, 2.4], fov: 40}),
  sulfur: () => ({pos: [-0.6, 4.4, 6.8], target: [-1.2, 4.1, 2.4], fov: 42}),
  wood: () => ({pos: [0.4, 3.8, 8.2], target: [-1.2, 3.2, 2.4], fov: 42}),
  safety: () => ({pos: [3.5, 5.5, 10], target: [-0.3, 2.0, 1.2], fov: 42}),
  outro: () => ({pos: [5, 6, 12], target: [-0.3, 2.2, 0.8], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 3);

/** head-local point -> world (match rotation order XYZ) */
export function headToWorld(st: MState, p: V3): V3 {
  const [rx, , rz] = st.rot;
  // rotate about z then x (three.js Euler XYZ applies X first in matrix order: R = Rx*Ry*Rz)
  let [x, y, z] = p;
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  return [st.headPos[0] + x, st.headPos[1] + y, st.headPos[2] + z];
}

export function anchors(time: number): Record<string, V3> {
  const st = mState(time);
  const h = (p: V3) => headToWorld(st, p);
  return {
    box: [-1.5, 1.0, BOX.z / 2],
    strip: [-1.2, 1.1, STRIP_Z],
    phos: [0.2, 0.9, STRIP_Z],
    kclo3: h([-0.07, -0.08, 0]),
    sulfur: h([0.08, 0.05, 0]),
    glass: h([0.02, 0.14, 0]),
    wax: h([0.07, 1.6, 0.05]),
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') { ev.push({t: s.start + 0.12 * s.dur, file: 'slide', vol: 0.5}); ev.push({t: s.start + 0.4 * s.dur, file: 'zap', vol: 0.35}); ev.push({t: s.start + 0.42 * s.dur, file: 'boil', vol: 0.2}); }
    if (s.shot === 'rub') ev.push({t: s.start + 0.25 * s.dur, file: 'slide', vol: 0.45});
    if (s.shot === 'spark') ev.push({t: s.start + 0.35 * s.dur, file: 'zap', vol: 0.4});
    if (s.shot === 'sulfur') ev.push({t: s.start + 0.2 * s.dur, file: 'boil', vol: 0.3});
    if (['head', 'strip', 'oxygen', 'safety'].includes(s.shot)) ev.push({t: s.start + 0.15 * s.dur, file: 'ding', vol: 0.3});
  });
  return ev;
}
