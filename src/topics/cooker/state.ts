// Pressure cooker short: everything that moves, as a pure function of time.
import {createTimeline, seg, ease, clamp01, bump} from '../../timeline';
import spec from '../../../content/pressure-cooker.json';
import timings from '../../../public/pressure-cooker/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

// geometry constants (Y up, cooker axis = Y)
export const R = 4; // pot outer radius
export const WALL = 0.15;
export const RIM_Y = 4.4;
export const LID_Y = 4.4; // underside of lid rim
export const PIPE_TOP = 5.5;
export const WEIGHT_BASE = 5.2;
export const WATER_Y = 2.2;
export const SAFETY_X = 2.0;

type V3 = [number, number, number];
type Cam = {pos: V3; target: V3; fov: number};
const CAM: Record<string, Cam> = {
  kitchen: {pos: [14, 9.5, 18], target: [1.6, 3.4, 0], fov: 42},
  object: {pos: [9.5, 7.5, 12.5], target: [1.4, 3.6, 0], fov: 42},
  cut: {pos: [0.6, 4.6, 21], target: [0.6, 3.1, 0], fov: 46},
  gasket: {pos: [-1.6, 5.6, 5.2], target: [-3.9, 4.45, 0], fov: 40},
  vent: {pos: [1.4, 6.4, 6.2], target: [0.2, 5.6, 0], fov: 42},
  safety: {pos: [3.6, 6.0, 5.6], target: [2.0, 5.0, 0], fov: 40},
  openpot: {pos: [0.5, 4.6, 19], target: [0.3, 3.4, 0], fov: 46},
  sealed: {pos: [0.3, 4.4, 18], target: [0.2, 3.1, 0], fov: 46},
  boil: {pos: [-0.4, 3.8, 15.5], target: [0, 2.6, 0], fov: 46},
  whistle: {pos: [2.8, 7.4, 9.5], target: [0.2, 5.8, 0], fov: 44},
  drop: {pos: [-2.4, 7.0, 10.5], target: [0.1, 5.6, 0], fov: 44},
  fast: {pos: [13, 9, 17], target: [1.4, 3.6, 0], fov: 42},
  outro: {pos: [15, 11, 20], target: [1.6, 4.4, 0], fov: 44},
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function orbit(pos: V3, target: V3, a: number): V3 {
  const dx = pos[0] - target[0], dz = pos[2] - target[2];
  const c = Math.cos(a), s = Math.sin(a);
  return [target[0] + dx * c + dz * s, pos[1], target[2] - dx * s + dz * c];
}

export function camAt(time: number): Cam {
  const {s, idx, lt} = sceneAt(time);
  const to = CAM[s.shot];
  const from = idx > 0 ? CAM[scenes[idx - 1].shot] : to;
  const k = ease(lt / Math.min(1.8, s.dur * 0.6));
  let pos = lerp3(from.pos, to.pos, k);
  const target = lerp3(from.target, to.target, k);
  let a = 0.04 * Math.sin(time * 0.4);
  if (s.shot === 'kitchen') a += -0.3 * (1 - ease(lt / s.dur));
  if (s.shot === 'outro' || s.shot === 'fast') a += 0.18 * clamp01(lt / s.dur);
  pos = orbit(pos, target, a);
  const push = s.shot === 'kitchen' ? 1 - 0.15 * ease(lt / s.dur) : 1 - 0.05 * clamp01(lt / s.dur);
  pos = lerp3(target, pos, push);
  return {pos, target, fov: lerp(from.fov, to.fov, k)};
}

export type CookerState = {
  front: number; // outer half opacity (cutaway)
  kitchen: number; // counter + backsplash opacity
  lidLift: number; // lid raised (openpot)
  flame: number;
  temp: number; // water temperature °C (HUD)
  pressure: number; // 0..1 gauge
  steam: number; // steam density inside
  boil: number; // bubble intensity
  weightLift: number; // whistle weight lift (units)
  jet: number; // steam jet strength out of the whistle
  openSteam: number; // steam rising from an open pot
  hiGasket: number; hiPipe: number; hiWeight: number; hiSafety: number;
  cut: number;
  showHud: number;
};

/** periodic whistle: returns lift 0..1 in short bursts */
function whistleBursts(t: number, period: number, duty = 0.45) {
  const u = (t % period) / period;
  return u < duty ? Math.pow(Math.sin((u / duty) * Math.PI), 0.5) : 0;
}

export function cookerState(time: number): CookerState {
  const {s, p, lt} = sceneAt(time);
  const st: CookerState = {
    front: 1, kitchen: 1, lidLift: 0, flame: 1, temp: 120, pressure: 0.9, steam: 0.8, boil: 0.35, weightLift: 0, jet: 0, openSteam: 0,
    hiGasket: 0, hiPipe: 0, hiWeight: 0, hiSafety: 0, cut: 0, showHud: 0,
  };
  const LIFT = 0.42;
  switch (s.shot) {
    case 'kitchen': {
      const w = whistleBursts(lt + 0.6, 2.6);
      st.weightLift = LIFT * w; st.jet = w;
      break;
    }
    case 'object':
      st.steam = 0;
      break;
    case 'cut':
      st.front = 1 - seg(p, 0.35, 0.8);
      st.kitchen = 1 - seg(p, 0.1, 0.5);
      st.cut = bump(p, 0.35, 0.95);
      st.steam = 0;
      break;
    case 'gasket':
      st.front = 0; st.kitchen = 0; st.steam = 0;
      st.lidLift = 0.25 * (1 - seg(p, 0.25, 0.55));
      st.hiGasket = seg(p, 0.1, 0.25);
      break;
    case 'vent':
      st.front = 0; st.kitchen = 0; st.steam = 0;
      st.hiPipe = bump(p, 0.05, 0.55) ; st.hiWeight = seg(p, 0.45, 0.6);
      break;
    case 'safety':
      st.front = 0; st.kitchen = 0; st.steam = 0;
      st.hiSafety = seg(p, 0.08, 0.2);
      break;
    case 'openpot':
      st.front = 0; st.kitchen = 0; st.showHud = 1;
      st.lidLift = 9 * seg(p, 0.0, 0.22);
      st.temp = lerp(35, 100, seg(p, 0.15, 0.6));
      st.pressure = 0;
      st.steam = 0;
      st.boil = 0.25 + 0.75 * seg(p, 0.5, 0.65);
      st.openSteam = seg(p, 0.45, 0.7);
      break;
    case 'sealed':
      st.front = 0; st.kitchen = 0; st.showHud = 1;
      st.lidLift = 9 * (1 - seg(p, 0.0, 0.2));
      st.temp = lerp(100, 108, seg(p, 0.3, 1));
      st.pressure = 0.45 * seg(p, 0.3, 1);
      st.steam = seg(p, 0.25, 0.9);
      st.boil = 1 - 0.5 * seg(p, 0.3, 1);
      st.openSteam = 1 - seg(p, 0, 0.2);
      break;
    case 'boil':
      st.front = 0; st.kitchen = 0; st.showHud = 1;
      st.temp = lerp(108, 120, seg(p, 0.1, 0.65));
      st.pressure = lerp(0.45, 0.95, seg(p, 0.1, 0.65));
      st.steam = 1; st.boil = 0.5;
      break;
    case 'whistle': {
      st.front = 0; st.kitchen = 0; st.showHud = 1;
      const w = seg(p, 0.28, 0.36) * (1 - seg(p, 0.92, 1));
      st.weightLift = LIFT * w; st.jet = w; st.hiWeight = w;
      st.pressure = 1 - 0.08 * w; st.temp = 120 + 1.5 * (1 - w);
      st.steam = 1 - 0.25 * w;
      break;
    }
    case 'drop': {
      st.front = 0; st.kitchen = 0; st.showHud = 1;
      const w = Math.max(1 - seg(p, 0.08, 0.2), bump(p, 0.55, 0.85) > 0 ? Math.pow(bump(p, 0.55, 0.85), 0.5) : 0);
      st.weightLift = LIFT * w; st.jet = w;
      st.pressure = 0.82 + 0.16 * (1 - w); st.temp = 118 + 2 * (1 - w);
      st.steam = 0.75 + 0.25 * (1 - w);
      break;
    }
    case 'fast': {
      st.front = seg(p, 0, 0.3); st.kitchen = seg(p, 0, 0.3); st.showHud = 1 - seg(p, 0.0, 0.2);
      const w = whistleBursts(lt + 0.3, 2.4);
      st.weightLift = LIFT * w; st.jet = w;
      break;
    }
    case 'outro': {
      const w = whistleBursts(lt + 1.2, 2.4);
      st.weightLift = LIFT * w; st.jet = w;
      break;
    }
  }
  return st;
}

export function anchors(time: number): Record<string, V3> {
  const st = cookerState(time);
  const ly = st.lidLift;
  return {
    weightTop: [0, 6.6 + st.weightLift + ly, 0.3],
    lidTop: [-1.7, 4.86 + ly, 2.3],
    bodySide: [-2.75, 2.0, 2.9],
    gasket: [-3.95, 4.42 + ly, 0.08],
    pipe: [0.17, 5.05 + ly, 0.1],
    weight: [0.5, 5.75 + st.weightLift + ly, 0.1],
    safety: [SAFETY_X, 5.0 + ly, 0.15],
    steam: [-1.8, 3.6, -0.5],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  // whistle sound whenever the weight starts lifting (sampled)
  let prev = 0;
  for (let t = 0; t < TL.TOTAL_SECONDS; t += 1 / 30) {
    const w = cookerState(t).jet;
    if (w > 0.3 && prev <= 0.3) ev.push({t: t - 0.05, file: 'whistle', vol: 0.55});
    prev = w;
  }
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.28});
    const at = (p: number) => s.start + p * s.dur;
    if (s.shot === 'kitchen') ev.push({t: 0.05, file: 'pop', vol: 0.45});
    if (s.shot === 'cut') ev.push({t: at(0.38), file: 'whoosh', vol: 0.5});
    if (s.shot === 'gasket') ev.push({t: at(0.5), file: 'clunk', vol: 0.45});
    if (s.shot === 'openpot') { ev.push({t: at(0.05), file: 'slide', vol: 0.35}); ev.push({t: at(0.5), file: 'boil', vol: 0.5}); }
    if (s.shot === 'sealed') ev.push({t: at(0.12), file: 'clunk', vol: 0.55});
    if (s.shot === 'boil') ev.push({t: at(0.45), file: 'pop', vol: 0.4});
    if (s.shot === 'drop') ev.push({t: at(0.18), file: 'click', vol: 0.6});
  });
  return ev;
}
