// Induction stove short: all motion is a pure function of time.
import {createTimeline, seg} from '../../timeline';
import {makeCam, Cam, V3, lerp} from '../../common/Stage';
import spec from '../../../content/induction.json';
import timings from '../../../public/induction/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const GLASS_Y = 0.62;

export type IState = {
  front: number; panFront: number;
  current: number; // AC current visible 0..1
  field: number; eddy: number; heat: number; glassWarm: number;
  boil: number; steam: number;
  hiCoil: number; hiGlass: number; hiBase: number;
  clay: number; // 1 = clay pot shown (no heating)
  panX: number;
  hud: number;
};

export function iState(time: number): IState {
  const {s, p} = sceneAt(time);
  const st: IState = {front: 0, panFront: 1, current: 0, field: 0, eddy: 0, heat: 0, glassWarm: 0, boil: 0, steam: 0,
    hiCoil: 0, hiGlass: 0, hiBase: 0, clay: 0, panX: 0, hud: 0};
  const full = () => { st.current = 1; st.field = 1; st.eddy = 1; st.heat = 1; st.glassWarm = 0.35; st.boil = 1; st.steam = 1; };
  switch (s.shot) {
    case 'hook': st.front = 1; st.heat = 1; st.boil = 1; st.steam = 1; st.glassWarm = 0.2; break;
    case 'object': st.front = 1; st.boil = 0.5; st.steam = 0.5; st.heat = 0.6; break;
    case 'cut': st.front = 1 - seg(p, 0.2, 0.75); st.panFront = 1 - seg(p, 0.4, 0.9); st.boil = 0.4; break;
    case 'coil': st.panFront = 0; st.hiCoil = seg(p, 0.1, 0.3); break;
    case 'ac': st.panFront = 0; st.current = seg(p, 0.1, 0.3); st.hud = 1; break;
    case 'field': st.panFront = 0; st.current = 1; st.field = seg(p, 0.1, 0.5); st.hud = 1; break;
    case 'eddy': st.panFront = 0; st.current = 1; st.field = 1; st.eddy = seg(p, 0.15, 0.45); st.hiBase = seg(p, 0.1, 0.3) * (1 - seg(p, 0.7, 0.9)); break;
    case 'heat': st.panFront = 0; st.current = 1; st.field = 0.6; st.eddy = 1; st.heat = seg(p, 0.05, 0.5); st.boil = seg(p, 0.3, 0.8); st.steam = seg(p, 0.5, 1); break;
    case 'glass': st.panFront = 0; full(); st.field = 0.3; st.hiGlass = seg(p, 0.1, 0.3); break;
    case 'pan': {
      st.panFront = 1; st.front = 1;
      st.clay = p < 0.53 ? 1 : 0;
      st.panX = p < 0.53 ? -7 * seg(p, 0.42, 0.53) : 7 * (1 - seg(p, 0.53, 0.64));
      st.heat = st.clay ? 0 : seg(p, 0.66, 0.85);
      st.boil = st.clay ? 0 : seg(p, 0.75, 0.95);
      st.steam = st.boil;
      st.current = st.clay ? 1 : 0;
      break;
    }
    case 'outro': st.front = 1; st.heat = 1; st.boil = 1; st.steam = 1; break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: (p) => ({pos: [lerp(3.5, 2.5, p), 5.6, 8.8], target: [0, 1.2, 0], fov: 44}),
  object: () => ({pos: [6, 5.5, 11], target: [0, 0.9, 0], fov: 42}),
  cut: () => ({pos: [3, 3.6, 9.5], target: [0, 0.8, 0], fov: 42}),
  coil: () => ({pos: [1.2, 2.2, 5.6], target: [0, 0.2, 0], fov: 42}),
  ac: () => ({pos: [0.5, 2.0, 5.4], target: [0, 0.2, 0], fov: 42}),
  field: () => ({pos: [2.4, 2.4, 8], target: [0, 1.1, 0], fov: 42}),
  eddy: () => ({pos: [1.4, 3.2, 5.6], target: [0, 0.75, 0], fov: 42}),
  heat: () => ({pos: [2.6, 3.0, 7.2], target: [0, 1.0, 0], fov: 42}),
  glass: () => ({pos: [3.2, 2.2, 6.2], target: [1.2, 0.6, 0], fov: 42}),
  pan: () => ({pos: [4, 4.5, 9.5], target: [0, 1.0, 0], fov: 42}),
  outro: () => ({pos: [6, 5.5, 12], target: [0, 0.9, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 4);

export function anchors(time: number): Record<string, V3> {
  const st = iState(time);
  return {
    glass: [-2.0, GLASS_Y, 1.8],
    pan: [1.9 + st.panX, 1.7, 0],
    coil: [0, 0.4, 1.4],
    base: [1.1, GLASS_Y + 0.12, 0.3],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook' || s.shot === 'heat') ev.push({t: s.start + 0.1 * s.dur, file: 'boil', vol: 0.35});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (['coil', 'ac', 'eddy', 'pan'].includes(s.shot)) ev.push({t: s.start + 0.2 * s.dur, file: 'ding', vol: 0.3});
    if (s.shot === 'pan') ev.push({t: s.start + 0.6 * s.dur, file: 'clunk', vol: 0.4});
  });
  return ev;
}
