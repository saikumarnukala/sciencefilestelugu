// Soap short: macro plate + micro (molecule) world nested at the oil stain.
import {createTimeline, seg, ease} from '../../timeline';
import {makeCam, Cam, V3, lerp3} from '../../common/Stage';
import spec from '../../../content/soap.json';
import timings from '../../../public/soap/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const C: V3 = [0.6, 0.32, 0.3]; // micro world centre (on the oil stain)
export const S = 0.06; // micro world scale
export const N_MAIN = 140;
export const N_SMALL = 40;

export type SState = {
  macro: number; // macro objects visible 0..1
  micro: number;
  oil: number; // oil stain amount on the plate
  drops: number; // water drops falling/beading 0..1
  foam: number;
  sparkle: number;
  hero: number; // single big molecule
  drop: number; // oil drop visible in micro world
  dropR: number;
  attach: number; // 0..1 fraction (with stagger) of main molecules attached
  attach2: number; // remaining molecules
  away: number; // micelle carried away by water
  flow: number; // water stream
  split: number; // rub: big drop splits into three small micelles
  hiHead: number; hiTail: number;
};

export function sState(time: number): SState {
  const {s, p} = sceneAt(time);
  const st: SState = {macro: 1, micro: 0, oil: 1, drops: 0, foam: 0, sparkle: 0, hero: 0, drop: 0, dropR: 2,
    attach: 0, attach2: 0, away: 0, flow: 0, split: 0, hiHead: 0, hiTail: 0};
  switch (s.shot) {
    case 'hook':
      st.drops = seg(p, 0, 0.35);
      st.foam = seg(p, 0.45, 0.7);
      st.oil = 1 - seg(p, 0.55, 0.95);
      st.sparkle = seg(p, 0.8, 1);
      break;
    case 'object':
      st.foam = 0; break;
    case 'water':
      st.drops = seg(p, 0.05, 0.6); break;
    case 'zoom':
      st.drops = 0;
      st.macro = 1 - seg(p, 0.55, 0.8);
      st.micro = seg(p, 0.55, 0.8);
      st.hero = st.micro;
      break;
    case 'molecule':
      st.macro = 0; st.micro = 1; st.hero = 1;
      st.hiHead = seg(p, 0.15, 0.3) * (1 - seg(p, 0.55, 0.65));
      st.hiTail = seg(p, 0.6, 0.72);
      break;
    case 'grab':
      st.macro = 0; st.micro = 1; st.hero = 1 - seg(p, 0, 0.2); st.drop = seg(p, 0, 0.2); st.attach = seg(p, 0.1, 0.95) ; break;
    case 'micelle':
      st.macro = 0; st.micro = 1; st.drop = 1; st.attach = 1; st.attach2 = seg(p, 0.05, 0.8); st.dropR = 2 - 0.4 * seg(p, 0.3, 0.9); break;
    case 'rinse':
      st.macro = 0; st.micro = 1; st.drop = 1; st.attach = 1; st.attach2 = 1; st.dropR = 1.6; st.flow = seg(p, 0, 0.2); st.away = seg(p, 0.25, 1); break;
    case 'rub':
      st.macro = 0; st.micro = 1; st.split = seg(p, 0.05, 0.5); st.flow = 0.4; st.attach = seg(p, 0.4, 0.95); break;
    case 'clean':
      st.oil = 0; st.sparkle = seg(p, 0.1, 0.4); break;
    case 'outro':
      st.oil = 0; st.sparkle = 0.5; break;
  }
  return st;
}

const mic = (o: V3): V3 => [C[0] + o[0] * S, C[1] + o[1] * S, C[2] + o[2] * S];

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [0.5, 6.5, 6.5], target: [0.2, 0.2, 0], fov: 44}),
  object: () => ({pos: [5, 6, 9], target: [0, 0.3, 0], fov: 42}),
  water: () => ({pos: [2.4, 3.2, 5], target: [0.6, 0.5, 0.3], fov: 42}),
  zoom: (p) => {
    const k = ease(Math.min(1, p * 1.25));
    return {pos: lerp3([1.3, 1.6, 2.4], mic([0, 0.5, 7]), k), target: lerp3([0.6, 0.35, 0.3], mic([0, 0, 0]), k), fov: 42};
  },
  molecule: () => ({pos: mic([0.3, 0.2, 6.2]), target: mic([0, -0.4, 0]), fov: 42}),
  grab: () => ({pos: mic([2, 2, 11]), target: mic([0, 0, 0]), fov: 42}),
  micelle: (p) => ({pos: mic([3 - 6 * p, 2, 9.5]), target: mic([0, 0, 0]), fov: 42}),
  rinse: () => ({pos: mic([4, 3, 15]), target: mic([4, 1.5, 0]), fov: 42}),
  rub: () => ({pos: mic([1, 2, 13]), target: mic([0, 0, 0]), fov: 42}),
  clean: () => ({pos: [3, 5, 7], target: [0, 0.2, 0], fov: 42}),
  outro: () => ({pos: [5, 6, 10], target: [0, 0.2, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 3);

export function anchors(time: number): Record<string, V3> {
  const st = sState(time);
  return {
    oil: [0.9, 0.3, 0.5],
    head: mic([0, 0.9, 0]),
    tail: mic([0.1, -1.6, 0]),
    oilblob: mic([st.dropR * 0.6, -st.dropR * 0.5, 0.8]),
    mic: mic([1.2, 1.4, 0.5]),
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') { ev.push({t: 0.2, file: 'pop', vol: 0.3}); ev.push({t: s.start + 0.5 * s.dur, file: 'boil', vol: 0.15}); }
    if (s.shot === 'water') ev.push({t: s.start + 0.25 * s.dur, file: 'pop', vol: 0.35});
    if (s.shot === 'zoom') ev.push({t: s.start + 0.5 * s.dur, file: 'whoosh', vol: 0.5});
    if (['molecule', 'micelle', 'clean'].includes(s.shot)) ev.push({t: s.start + 0.2 * s.dur, file: 'ding', vol: 0.35});
    if (s.shot === 'rinse') ev.push({t: s.start + 0.25 * s.dur, file: 'slide', vol: 0.3});
  });
  return ev;
}
