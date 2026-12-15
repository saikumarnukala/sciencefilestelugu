// Mixer grinder short: all motion is a pure function of time.
import {createTimeline, seg} from '../../timeline';
import {makeCam, Cam, V3} from '../../common/Stage';
import spec from '../../../content/mixer.json';
import timings from '../../../public/mixer/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const BLADE_Y = 3.75;
export const JAR_R = 1.35;

export type MState = {
  front: number; jarFront: number;
  spin: number; // rotor/blade angle (rad)
  blur: number; // motion-blur disc opacity
  swirl: number; // 0 = pieces settled, 1 = full vortex loop
  fine: number; // 0 = chunky dal, 1 = powder
  hiMotor: number; hiCoupler: number; hiBlade: number; hiRib: number;
  arrowsUp: number; arrowsDown: number;
  lift: number; // jar lifted off the base to show the coupler
};

export function mState(time: number): MState {
  const {s, p, lt} = sceneAt(time);
  const st: MState = {front: 1, jarFront: 1, spin: 0, blur: 0, swirl: 0, fine: 0, hiMotor: 0, hiCoupler: 0, hiBlade: 0, hiRib: 0, arrowsUp: 0, arrowsDown: 0, lift: 0};
  const idx = scenes.indexOf(s);
  const fineIdx = scenes.findIndex((x) => x.shot === 'fine');
  const fast = () => { st.spin = time * 31; st.blur = 1; st.swirl = 1; };
  st.fine = idx > fineIdx ? 1 : 0.15 * Math.min(1, Math.max(0, idx - 5) / 3);
  switch (s.shot) {
    case 'hook': fast(); st.fine = seg(p, 0.2, 1); st.swirl = seg(p, 0, 0.15); st.jarFront = 1; break;
    case 'object': st.fine = 0; break;
    case 'cut': st.front = 1 - seg(p, 0.2, 0.75); st.jarFront = 1 - seg(p, 0.3, 0.85); st.fine = 0; break;
    case 'motor': st.front = 0; st.jarFront = 0; st.spin = lt * 2.2; st.hiMotor = seg(p, 0.05, 0.2); st.fine = 0; break;
    case 'coupler': st.front = 0; st.jarFront = 0; st.spin = lt * 2.2; st.hiCoupler = seg(p, 0.05, 0.2); st.lift = seg(p, 0.1, 0.35) * (1 - seg(p, 0.75, 0.95)); st.fine = 0; break;
    case 'blades': st.front = 0; st.jarFront = 0; st.spin = lt * 1.2; st.hiBlade = seg(p, 0.05, 0.2); st.fine = 0.6; break;
    case 'vortex': st.front = 0; st.jarFront = 0; fast(); st.swirl = seg(p, 0, 0.3); st.arrowsUp = seg(p, 0.4, 0.6); st.fine = 0.05; break;
    case 'down': st.front = 0; st.jarFront = 0; fast(); st.arrowsDown = seg(p, 0.05, 0.25); st.fine = 0.1 + 0.15 * p; break;
    case 'ribs': st.front = 0; st.jarFront = 0; fast(); st.hiRib = seg(p, 0.05, 0.25); st.fine = 0.25 + 0.15 * p; break;
    case 'fine': st.front = 0; st.jarFront = 0; fast(); st.fine = 0.4 + 0.6 * seg(p, 0, 0.8); break;
    case 'outro': st.front = seg(p, 0, 0.4); st.jarFront = st.front; st.fine = 1; break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [3.6, 7.6, 10.5], target: [0, 4.3, 0], fov: 44}),
  object: () => ({pos: [6, 6.5, 13], target: [0, 4, 0], fov: 42}),
  cut: () => ({pos: [3, 5, 11], target: [0, 3.8, 0], fov: 42}),
  motor: () => ({pos: [2.2, 2.4, 5.2], target: [0, 1.6, 0], fov: 42}),
  coupler: () => ({pos: [-2.2, 3.9, 4.6], target: [0, 3.3, 0], fov: 42}),
  blades: () => ({pos: [2.6, 5.0, 5.4], target: [0, 3.8, 0], fov: 42}),
  vortex: () => ({pos: [3.2, 5.6, 7.4], target: [0, 4.8, 0], fov: 42}),
  down: () => ({pos: [1.6, 7.6, 5.8], target: [0, 4.6, 0], fov: 42}),
  ribs: () => ({pos: [1.8, 5.6, 4.6], target: [-0.6, 5.0, 0], fov: 42}),
  fine: () => ({pos: [1.6, 6.2, 5], target: [0, 4.4, 0], fov: 42}),
  outro: () => ({pos: [6, 6.5, 14], target: [0, 4, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM, ['object', 'outro'], 4);

export function anchors(): Record<string, V3> {
  return {
    jar: [1.45, 6.2, 0.3],
    base: [-1.75, 1.6, 0.9],
    motor: [0.75, 1.6, 0.2],
    coupler: [-0.45, 3.1, 0.2],
    blade: [0.9, BLADE_Y, 0.2],
    rib: [-0.95, 5.0, 0.95],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (['hook', 'vortex', 'down', 'ribs', 'fine'].includes(s.shot)) for (let k = 0; k < s.dur; k += 1.1) ev.push({t: s.start + k, file: 'whoosh', vol: 0.18});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (['motor', 'coupler', 'blades', 'ribs'].includes(s.shot)) ev.push({t: s.start + 0.15 * s.dur, file: 'ding', vol: 0.3});
    if (s.shot === 'coupler') ev.push({t: s.start + 0.75 * s.dur, file: 'clunk', vol: 0.4});
  });
  return ev;
}
