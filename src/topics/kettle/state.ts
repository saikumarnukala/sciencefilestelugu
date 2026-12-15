// Electric kettle short: all motion is a pure function of time.
import {createTimeline, seg} from '../../timeline';
import {makeCam, Cam, V3, lerp} from '../../common/Stage';
import spec from '../../../content/kettle.json';
import timings from '../../../public/kettle/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const DISC: V3 = [-3.0, 6.42, 0];
export const WATER_Y = 5.0;

export type KState = {
  front: number;
  power: number; // element on 0..1 (glow follows with lag)
  glow: number;
  temp: number;
  bubbles: number; steam: number; tubeSteam: number;
  snap: number; // 0 dome up .. 1 snapped
  switchUp: number; // 0 on (down) .. 1 off (up)
  hiCoil: number; hiTube: number; hiDisc: number; hiSwitch: number;
  layers: number; // exploded two-layer view of the disc
  hud: number;
};

export function kState(time: number): KState {
  const {s, p} = sceneAt(time);
  const st: KState = {front: 0, power: 0, glow: 0, temp: 28, bubbles: 0, steam: 0, tubeSteam: 0, snap: 0, switchUp: 1,
    hiCoil: 0, hiTube: 0, hiDisc: 0, hiSwitch: 0, layers: 0, hud: 0};
  const on = () => { st.power = 1; st.switchUp = 0; };
  switch (s.shot) {
    case 'hook': {
      on(); st.front = 1; st.temp = 99; st.glow = 1; st.bubbles = 1; st.steam = 1; st.tubeSteam = 1;
      const c = seg(p, 0.55, 0.62);
      st.snap = c; st.switchUp = c; st.power = 1 - c; st.glow = 1 - seg(p, 0.6, 1);
      st.bubbles = 1 - seg(p, 0.65, 1);
      st.hud = 1; st.temp = 100;
      break;
    }
    case 'object': st.front = 1; break;
    case 'cut': st.front = 1 - seg(p, 0.25, 0.8); break;
    case 'heater': on(); st.glow = seg(p, 0.1, 0.5); st.hiCoil = seg(p, 0.05, 0.2); st.temp = 28 + 32 * seg(p, 0.3, 1); st.hud = 1; break;
    case 'boil': on(); st.glow = 1; st.temp = 60 + 40 * seg(p, 0, 0.6); st.bubbles = seg(p, 0.1, 0.6); st.steam = seg(p, 0.3, 0.8); st.hud = 1; break;
    case 'tube': on(); st.glow = 1; st.temp = 100; st.bubbles = 1; st.steam = 1; st.tubeSteam = seg(p, 0.1, 0.5); st.hiTube = seg(p, 0.05, 0.25); st.hud = 1; break;
    case 'bimetal': on(); st.glow = 1; st.temp = 100; st.bubbles = 1; st.steam = 1; st.tubeSteam = 1; st.hiDisc = seg(p, 0.05, 0.2); st.layers = seg(p, 0.35, 0.6) * (1 - seg(p, 0.88, 1)); st.hud = 1; break;
    case 'bend': {
      on(); st.glow = 1; st.temp = 100; st.bubbles = 1; st.steam = 1; st.tubeSteam = 1; st.hud = 1;
      st.layers = seg(p, 0, 0.15) * (1 - seg(p, 0.45, 0.55));
      st.snap = seg(p, 0.62, 0.66);
      st.hiDisc = 1;
      break;
    }
    case 'click': {
      st.snap = 1; st.temp = 100; st.hud = 1;
      const c = seg(p, 0.05, 0.12);
      st.switchUp = c; st.power = 1 - c; st.glow = 1 - seg(p, 0.1, 0.6); st.bubbles = 1 - seg(p, 0.15, 0.7);
      st.steam = 1 - seg(p, 0.3, 1) * 0.7; st.tubeSteam = 1 - seg(p, 0.2, 0.8); st.hiSwitch = seg(p, 0.1, 0.25);
      break;
    }
    case 'reset': st.snap = 1 - seg(p, 0.5, 0.56); st.temp = lerp(95, 60, seg(p, 0, 0.6)); st.steam = 0.3 * (1 - seg(p, 0, 0.5)); st.hiDisc = seg(p, 0.45, 0.55) * (1 - seg(p, 0.8, 0.95)); st.hud = 1; break;
    case 'outro': st.front = seg(p, 0, 0.4); break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [3.5, 7.5, 13], target: [-0.6, 4.6, 0], fov: 44}),
  object: () => ({pos: [6, 6.5, 16], target: [-0.4, 3.8, 0], fov: 42}),
  cut: () => ({pos: [3, 5.5, 14], target: [-0.3, 3.6, 0], fov: 42}),
  heater: () => ({pos: [2, 3.2, 8.5], target: [0, 1.6, 0], fov: 42}),
  boil: () => ({pos: [3, 5, 12], target: [0, 3.8, 0], fov: 42}),
  tube: () => ({pos: [-0.6, 7.8, 6.2], target: [-2.1, 6.3, 0], fov: 42}),
  bimetal: () => ({pos: [-2.2, 6.5, 2.4], target: [-2.95, 6.36, 0], fov: 40}),
  bend: () => ({pos: [-2.1, 6.48, 2.1], target: [-2.95, 6.36, 0], fov: 40}),
  click: () => ({pos: [-0.6, 7.8, 5.4], target: [-2.8, 6.6, 0], fov: 42}),
  reset: () => ({pos: [-1.2, 7.3, 4.2], target: [-3.0, 6.5, 0], fov: 42}),
  outro: () => ({pos: [6, 6.5, 17], target: [-0.4, 3.8, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 4);

export function anchors(): Record<string, V3> {
  return {
    switch: [-3.0, 7.0, 0.3],
    base: [1.6, 0.45, 2.2],
    coil: [0.9, 1.2, 0.2],
    tube: [-2.2, 6.32, 0.1],
    disc: [-2.75, 6.42, 0.15],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') { ev.push({t: 0.05, file: 'boil', vol: 0.35}); ev.push({t: s.start + 0.56 * s.dur, file: 'click', vol: 0.8}); }
    if (s.shot === 'boil') ev.push({t: s.start + 0.2 * s.dur, file: 'boil', vol: 0.35});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (s.shot === 'bend') ev.push({t: s.start + 0.62 * s.dur, file: 'click', vol: 0.8});
    if (s.shot === 'click') ev.push({t: s.start + 0.06 * s.dur, file: 'click', vol: 0.8});
    if (s.shot === 'reset') ev.push({t: s.start + 0.5 * s.dur, file: 'click', vol: 0.5});
    if (['heater', 'bimetal'].includes(s.shot)) ev.push({t: s.start + 0.15 * s.dur, file: 'ding', vol: 0.3});
  });
  return ev;
}
