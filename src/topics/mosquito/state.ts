// Mosquito bat short: all motion is a pure function of time.
import {createTimeline, seg, bump} from '../../timeline';
import {makeCam, Cam, V3, lerp3} from '../../common/Stage';
import spec from '../../../content/mosquito-bat.json';
import timings from '../../../public/mosquito-bat/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const HEAD_C: V3 = [0, 10.6, 0];
export const HEAD_A = 3.0, HEAD_B = 3.8;
export const HIT: V3 = [0.35, 10.9, 0.12];

export type ZState = {
  front: number;
  batt: number; osc: number; trans: number; cap: number; // circuit activity 0..1
  hiMid: number; hiOuter: number; hiBatt: number; hiOsc: number; hiTr: number; hiCap: number;
  bug: V3; bugVis: number; bugDead: number; bugRot: number;
  zap: number; // arc flash
  warn: number;
  volts: number; // HUD readout
};

function bugPath(p: number, a: number, b: number): {pos: V3; dead: number; zap: number; rot: number} {
  const k = seg(p, 0, a);
  const start: V3 = [3.2, 13.2, 4];
  const wob: V3 = [0.25 * Math.sin(p * 40), 0.2 * Math.cos(p * 33), 0];
  let pos = lerp3(start, HIT, k);
  if (k < 1) pos = [pos[0] + wob[0] * (1 - k), pos[1] + wob[1] * (1 - k), pos[2]];
  const fall = seg(p, b, 1);
  if (fall > 0) pos = [HIT[0] + 0.3 * fall, HIT[1] - 5 * fall * fall, HIT[2] + 1.2 * fall];
  return {pos, dead: seg(p, a + 0.02, a + 0.12), zap: bump(p, a - 0.01, a + 0.16), rot: 3 * fall};
}

export function zState(time: number): ZState {
  const {s, p} = sceneAt(time);
  const st: ZState = {front: 0, batt: 1, osc: 1, trans: 1, cap: 1, hiMid: 0, hiOuter: 0, hiBatt: 0, hiOsc: 0, hiTr: 0, hiCap: 0,
    bug: [3, 13, 4], bugVis: 0, bugDead: 0, bugRot: 0, zap: 0, warn: 0, volts: 0};
  const idx = scenes.indexOf(s);
  const capIdx = scenes.findIndex((x) => x.shot === 'capacitor');
  if (idx < capIdx) { st.cap = 0; st.trans = 0; st.osc = 0; st.batt = 0; }
  switch (s.shot) {
    case 'hook': {
      st.front = 1;
      const b = bugPath(p, 0.45, 0.7);
      Object.assign(st, {bug: b.pos, bugVis: 1, bugDead: b.dead, zap: b.zap, bugRot: b.rot});
      break;
    }
    case 'object': st.front = 1; break;
    case 'cut': st.front = 1 - seg(p, 0.25, 0.8); break;
    case 'battery': st.batt = seg(p, 0.15, 0.4); st.hiBatt = seg(p, 0.05, 0.25); st.volts = 3.7; break;
    case 'oscillator': st.batt = 1; st.osc = seg(p, 0.1, 0.3); st.hiOsc = seg(p, 0.05, 0.25); st.volts = 3.7; break;
    case 'transformer': st.batt = 1; st.osc = 1; st.trans = seg(p, 0.2, 0.5); st.hiTr = seg(p, 0.05, 0.25); st.volts = 3.7 + 1996 * seg(p, 0.45, 0.85); break;
    case 'capacitor': st.batt = 1; st.osc = 1; st.trans = 1; st.cap = seg(p, 0.1, 0.8); st.hiCap = seg(p, 0.05, 0.25); st.volts = 2000; break;
    case 'mesh': st.hiMid = seg(p, 0.05, 0.25); st.hiOuter = seg(p, 0.5, 0.7); break;
    case 'zap': {
      const b = bugPath(p, 0.4, 0.62);
      Object.assign(st, {bug: b.pos, bugVis: 1, bugDead: b.dead, zap: b.zap, bugRot: b.rot});
      break;
    }
    case 'safe': st.warn = seg(p, 0.15, 0.35); st.front = seg(p, 0, 0.4); break;
    case 'outro': st.front = 1; break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [2.2, 11.4, 6.5], target: [0.3, 10.7, 0], fov: 44}),
  object: () => ({pos: [5, 8.5, 18], target: [0, 7.6, 0], fov: 42}),
  cut: () => ({pos: [2.6, 3.8, 9], target: [0, 3.3, 0], fov: 42}),
  battery: () => ({pos: [1.5, 2.0, 4.2], target: [0, 1.6, 0], fov: 42}),
  oscillator: () => ({pos: [1.5, 4.0, 4.0], target: [0, 3.8, 0], fov: 42}),
  transformer: () => ({pos: [1.3, 5.2, 3.2], target: [0, 4.95, 0], fov: 42}),
  capacitor: () => ({pos: [-1.3, 5.7, 3.2], target: [0, 5.55, 0], fov: 42}),
  mesh: () => ({pos: [7.5, 12.2, 8.5], target: [0, 10.6, 0], fov: 42}),
  zap: () => ({pos: [1.9, 11.3, 4.2], target: [0.4, 10.8, 0], fov: 42}),
  safe: () => ({pos: [4, 8.5, 17], target: [0, 7.6, 0], fov: 42}),
  outro: () => ({pos: [5, 9, 20], target: [0, 7.6, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 4);

export function anchors(time: number): Record<string, V3> {
  return {
    mesh: [1.8, 12.2, 0.2],
    handle: [-0.5, 3.0, 0.4],
    battery: [0.36, 1.6, 0.05],
    osc: [-0.3, 3.6, 0.05],
    tr: [0.3, 5.0, 0.05],
    cap: [-0.2, 5.6, 0.05],
    mid: [1.2, 12.6, 0.0],
    outer: [-1.0, 9.0, 0.2],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') ev.push({t: s.start + 0.45 * s.dur, file: 'zap', vol: 0.7});
    if (s.shot === 'zap') ev.push({t: s.start + 0.4 * s.dur, file: 'zap', vol: 0.7});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (['battery', 'oscillator', 'transformer', 'capacitor', 'mesh'].includes(s.shot)) ev.push({t: s.start + 0.15 * s.dur, file: 'ding', vol: 0.3});
    if (s.shot === 'oscillator') for (let k = 0; k < 6; k++) ev.push({t: s.start + 0.3 * s.dur + k * 0.25, file: 'click', vol: 0.2});
  });
  return ev;
}
