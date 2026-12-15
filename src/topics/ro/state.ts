// RO purifier short: macro cabinet + a micro membrane world nested inside the RO cartridge.
import {createTimeline, seg} from '../../timeline';
import {makeCam, Cam, V3, lerp3} from '../../common/Stage';
import spec from '../../../content/ro-purifier.json';
import timings from '../../../public/ro-purifier/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const MC: V3 = [0.6, 3.8, 0];
export const S = 0.04;
export const mic = (v: V3): V3 => [MC[0] + S * v[0], MC[1] + S * v[1], MC[2] + S * v[2]];
export const CART = {sed: -1.5, carb: -0.55, pump: 0.05, ro: 0.6, uv: 1.6};

export type RState = {
  front: number; macro: number; micro: number;
  flow: number; // macro water flow 0..1
  dirt: number; chlorine: number; uvOn: number; germs: number; germKill: number;
  hiSed: number; hiCarb: number; hiRo: number; hiUv: number;
  speed: number; // micro water speed
  salt: number; // salt ions present
  waste: number; // salt sweeping to waste
  pressure: number;
  fill: number; // glass fill
  tap: number;
};

export function rState(time: number): RState {
  const {s, p} = sceneAt(time);
  const st: RState = {front: 0, macro: 1, micro: 0, flow: 1, dirt: 1, chlorine: 0, uvOn: 1, germs: 0, germKill: 0,
    hiSed: 0, hiCarb: 0, hiRo: 0, hiUv: 0, speed: 0, salt: 1, waste: 0, pressure: 0, fill: 0, tap: 0};
  switch (s.shot) {
    case 'hook': st.front = 1; st.tap = 1; st.fill = seg(p, 0.05, 0.95); break;
    case 'object': st.front = 1; st.fill = 1; break;
    case 'cut': st.front = 1 - seg(p, 0.2, 0.75); st.fill = 1; break;
    case 'sediment': st.dirt = seg(p, 0.1, 0.9); st.hiSed = seg(p, 0.05, 0.2); break;
    case 'carbon': st.chlorine = 1; st.hiCarb = seg(p, 0.05, 0.2); break;
    case 'zoom': st.hiRo = seg(p, 0.05, 0.25); st.micro = seg(p, 0.45, 0.55); st.macro = 1 - seg(p, 0.5, 0.55); break;
    case 'pores': st.macro = 0; st.micro = 1; st.speed = 0.06; break;
    case 'pressure': st.macro = 0; st.micro = 1; st.speed = 0.06 + 0.2 * seg(p, 0.1, 0.4); st.pressure = seg(p, 0.05, 0.3); break;
    case 'salt': st.macro = 0; st.micro = 1; st.speed = 0.26; st.pressure = 1; st.waste = seg(p, 0.05, 0.3); break;
    case 'uv': st.hiUv = seg(p, 0.05, 0.2); st.germs = 1; st.germKill = seg(p, 0.3, 0.75); st.tap = seg(p, 0.7, 0.8); st.fill = seg(p, 0.75, 1); break;
    case 'outro': st.front = seg(p, 0, 0.4); st.fill = 1; break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [3.4, 2.4, 6.2], target: [1.4, 1.4, 0.9], fov: 44}),
  object: () => ({pos: [5, 5, 13], target: [0, 3.2, 0], fov: 42}),
  cut: () => ({pos: [2.5, 4.2, 10], target: [0, 3.4, 0], fov: 42}),
  sediment: () => ({pos: [-0.2, 4.8, 6.0], target: [-1.2, 3.8, 0], fov: 42}),
  carbon: () => ({pos: [0.6, 4.8, 6.0], target: [-0.45, 3.8, 0], fov: 42}),
  zoom: (p) => {
    const k = seg(p, 0.15, 0.85);
    return {pos: lerp3([1.8, 4.4, 4.4], mic([-3, 1.5, 9]), k * k), target: lerp3([0.6, 3.8, 0], mic([0, 0, 0]), k), fov: 42};
  },
  pores: () => ({pos: mic([-3.5, 1.2, 8]), target: mic([0, 0, 0]), fov: 42}),
  pressure: () => ({pos: mic([-4, 2, 9.5]), target: mic([0.5, 0, 0]), fov: 42}),
  salt: () => ({pos: mic([0, 0.5, 13]), target: mic([0, -0.4, 0]), fov: 42}),
  uv: () => ({pos: [3.4, 3.6, 4.4], target: [1.6, 3.0, 0], fov: 42}),
  outro: () => ({pos: [5, 5, 14], target: [0, 3.2, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 4);

export function anchors(): Record<string, V3> {
  return {
    body: [-2.2, 4.5, 1.05],
    sed: [-1.12, 4.6, 0.2],
    carb: [-0.17, 4.6, 0.2],
    ro: [0.95, 4.4, 0.3],
    waste: mic([-2.2, -2.6, 0]),
    clean: mic([2.4, 1.6, 0]),
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') ev.push({t: s.start + 0.05, file: 'boil', vol: 0.25});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (s.shot === 'zoom') ev.push({t: s.start + 0.5 * s.dur, file: 'whoosh', vol: 0.5});
    if (['sediment', 'carbon', 'pressure', 'uv'].includes(s.shot)) ev.push({t: s.start + 0.2 * s.dur, file: 'ding', vol: 0.3});
    if (s.shot === 'uv') ev.push({t: s.start + 0.3 * s.dur, file: 'zap', vol: 0.3});
  });
  return ev;
}
