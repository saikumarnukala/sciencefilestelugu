// Piezo gas lighter short: all motion is a pure function of time.
import {createTimeline, seg, ease, clamp01, bump} from '../../timeline';
import spec from '../../../content/gas-lighter.json';
import timings from '../../../public/gas-lighter/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

/* lighter stands along +Y: handle y -7.3..0.5, tube to 11.4, tip head to 12.1 */
export const CRYSTAL = {y0: -1.6, y1: -0.6, r: 0.3};
export const HAMMER_REST = -2.45; // hammer centre at rest
export const HAMMER_BACK = -3.7; // pulled back
export const HAMMER_HIT = -1.92; // touching crystal
export const SPRING_BASE = -6.3;
export const TIP_Y = 11.85; // electrode tip
export const BURNER = {x: 1.75, y: 11.75, r: 1.05};
export const WIRE_TOP = 11.85;

type V3 = [number, number, number];
type Cam = {pos: V3; target: V3; fov: number};

export type LState = {
  front: number; // outer shell opacity (cutaway)
  press: number; // button pressed 0..1
  hammerY: number;
  strike: number; // flash at crystal on impact
  squeeze: number; // lattice compression 0..1
  charge: number; // charge separation 0..1
  pulse: number; // position of the current pulse along the wire 0..1 (−1 = none)
  spark: number; // spark intensity
  flame: number; // burner flame 0..1
  burner: number; // burner visible 0..1
  lattice: number; // lattice zoom visible
  hiCrystal: number; hiWire: number; hiParts: number;
};

/** one click: press 0-0.55, snap 0.55-0.58, spark 0.58-0.68, button returns 0.7-1 */
function click(u: number) {
  const press = u < 0.55 ? ease(u / 0.55) : u < 0.58 ? 1 : 1 - ease((u - 0.7) / 0.3) * (u > 0.7 ? 1 : 0);
  let hammerY: number;
  if (u < 0.55) hammerY = HAMMER_REST + (HAMMER_BACK - HAMMER_REST) * ease(u / 0.55);
  else if (u < 0.58) hammerY = HAMMER_BACK + (HAMMER_HIT - HAMMER_BACK) * ((u - 0.55) / 0.03);
  else hammerY = HAMMER_HIT + (HAMMER_REST - HAMMER_HIT) * ease((u - 0.6) / 0.35);
  const strike = u >= 0.575 && u < 0.7 ? 1 - (u - 0.575) / 0.125 : 0;
  const spark = u >= 0.58 && u < 0.68 ? 0.6 + 0.4 * Math.sin(u * 900) : 0;
  return {press: Math.max(0, press), hammerY, strike, spark};
}

export function lState(time: number): LState {
  const {s, p, lt} = sceneAt(time);
  const st: LState = {
    front: 1, press: 0, hammerY: HAMMER_REST, strike: 0, squeeze: 0, charge: 0, pulse: -1, spark: 0, flame: 0, burner: 0, lattice: 0,
    hiCrystal: 0, hiWire: 0, hiParts: 0,
  };
  const apply = (c: ReturnType<typeof click>) => Object.assign(st, c);
  switch (s.shot) {
    case 'hook': {
      st.burner = 1;
      const per = 1.5;
      const n = Math.floor((lt + 0.2) / per);
      apply(click(((lt + 0.2) % per) / per));
      st.flame = n >= 2 ? seg((lt + 0.2 - per * 2) / per, 0.6, 0.85) : 0;
      if (n >= 3) st.flame = 1;
      break;
    }
    case 'object':
      st.burner = 1 - seg(p, 0, 0.2);
      st.flame = st.burner;
      break;
    case 'cut':
      st.front = 1 - seg(p, 0.3, 0.8);
      break;
    case 'parts':
      st.front = 0;
      st.hiParts = 1;
      break;
    case 'crystal':
      st.front = 0;
      st.hiCrystal = seg(p, 0.05, 0.2);
      if (p > 0.6) { const c = click(0.55 + clamp01((p - 0.6) / 0.25) * 0.45); st.hammerY = c.hammerY; st.strike = c.strike; }
      break;
    case 'wire':
      st.front = 0;
      st.hiWire = seg(p, 0.05, 0.2);
      break;
    case 'press':
      st.front = 0;
      st.press = seg(p, 0.15, 0.7);
      st.hammerY = HAMMER_REST + (HAMMER_BACK - HAMMER_REST) * st.press;
      st.hiParts = 0.6;
      break;
    case 'snap': {
      st.front = 0;
      const u = 0.55 + clamp01((p - 0.32) / 0.4) * 0.45; // starts fully pulled back
      apply(click(p < 0.32 ? 0.549 : u));
      st.spark = 0;
      break;
    }
    case 'atoms':
      st.front = 0;
      st.lattice = seg(p, 0, 0.12) * (1 - seg(p, 0.95, 1));
      st.squeeze = bump(p, 0.25, 0.95) > 0 ? Math.min(1, bump(p, 0.25, 0.95) * 1.6) : 0;
      st.charge = seg(p, 0.45, 0.7) * (1 - seg(p, 0.92, 1));
      st.hammerY = HAMMER_HIT + 0.3 * (1 - st.squeeze);
      break;
    case 'volt':
      st.front = 0;
      st.hammerY = HAMMER_HIT;
      st.strike = 0.6 + 0.4 * Math.sin(lt * 30);
      st.charge = 1;
      st.hiCrystal = 0.6;
      st.pulse = seg(p, 0.35, 1) * 0.25;
      break;
    case 'spark':
      st.front = 0;
      st.burner = seg(p, 0.5, 0.8);
      st.pulse = p < 0.4 ? 0.25 + 0.75 * seg(p, 0, 0.4) : -1;
      st.hiWire = 1 - seg(p, 0.35, 0.5);
      st.spark = p > 0.38 && p < 0.75 ? 0.6 + 0.4 * Math.sin(lt * 70) : 0;
      break;
    case 'fire':
      st.front = seg(p, 0.5, 0.9);
      st.burner = 1;
      st.spark = p < 0.2 ? 0.7 + 0.3 * Math.sin(lt * 70) : 0;
      st.flame = seg(p, 0.12, 0.35);
      break;
    case 'outro': {
      st.burner = 1;
      st.flame = 1;
      break;
    }
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [4.2, 13.8, 7.2], target: [0.9, 11.9, 0], fov: 42}),
  object: () => ({pos: [10, 3.5, 28], target: [0.2, 2.4, 0], fov: 42}),
  cut: () => ({pos: [2.2, -2.2, 12.5], target: [0, -2.6, 0], fov: 42}),
  parts: () => ({pos: [1.4, -2.4, 7.4], target: [0, -2.5, 0], fov: 42}),
  crystal: () => ({pos: [1.0, -1.3, 4.0], target: [0, -1.5, 0], fov: 40}),
  wire: (p) => ({pos: [3.2, -0.5 + 11 * ease(p), 9], target: [0, -0.8 + 11.5 * ease(p), 0], fov: 42}),
  press: () => ({pos: [2.0, -2.9, 7.6], target: [0, -2.9, 0], fov: 42}),
  snap: () => ({pos: [1.5, -2.3, 5.6], target: [0, -2.3, 0], fov: 40}),
  atoms: () => ({pos: [0.25, -1.1, 1.75], target: [0, -1.1, 0], fov: 40}),
  volt: () => ({pos: [2.2, 1.2, 9], target: [0, 0.6, 0], fov: 42}),
  spark: () => ({pos: [1.6, 12.5, 3.6], target: [0.35, 11.95, 0], fov: 40}),
  fire: () => ({pos: [4.6, 14, 7.5], target: [1.2, 12.1, 0], fov: 42}),
  outro: () => ({pos: [10, 6, 28], target: [0.5, 3.2, 0], fov: 44}),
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
  const st = lState(time);
  return {
    button: [0.95, -3.2, 0.1],
    handle: [-0.9, -4.5, 0.3],
    tube: [0.3, 6, 0.1],
    spring: [0.35, (SPRING_BASE + st.hammerY) / 2, 0.2],
    hammer: [-0.4, st.hammerY, 0.2],
    crystal: [0.3, (CRYSTAL.y0 + CRYSTAL.y1) / 2, 0.2],
    wire: [0.05, 3.5, 0.05],
    gap: [0.3, TIP_Y + 0.05, 0.1],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  let prevStrike = 0, prevSpark = 0, prevFlame = 0;
  for (let t = 0; t < TL.TOTAL_SECONDS; t += 1 / 30) {
    const st = lState(t);
    if (st.strike > 0.5 && prevStrike <= 0.5) ev.push({t, file: 'click', vol: 0.7});
    if (st.spark > 0.3 && prevSpark <= 0.3) ev.push({t, file: 'zap', vol: 0.55});
    if (st.flame > 0.2 && prevFlame <= 0.2) ev.push({t, file: 'whoosh', vol: 0.6});
    prevStrike = st.strike; prevSpark = st.spark; prevFlame = st.flame;
  }
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (s.shot === 'crystal') ev.push({t: s.start + 0.12 * s.dur, file: 'ding', vol: 0.35});
    if (s.shot === 'atoms') ev.push({t: s.start + 0.3 * s.dur, file: 'clunk', vol: 0.4});
  });
  return ev;
}
