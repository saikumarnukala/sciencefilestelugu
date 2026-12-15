// Everything that moves in the door-lock short, as a pure function of time.
// The 3D scene, the 2D labels and the SFX timeline all read from here, so they stay in sync.
import {createTimeline, seg, ease, clamp01} from '../../timeline';
import spec from '../../../content/pin-lock.json';
import timings from '../../../public/pin-lock/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const PIN_X = [-1.8, -0.9, 0, 0.9, 1.8];
export const KEY_PIN_LEN = [0.75, 1.05, 0.65, 0.95, 0.8];
export const DRIVER_LEN = 0.85;
export const SHEAR_Y = 1;
export const REST = -0.35;
export const SPRING_TOP = 3.2;
export const RIGHT_CUTS = KEY_PIN_LEN.map((l) => SHEAR_Y - l);
export const WRONG_CUTS = [0.45, -0.25, 0.1, 0.3, 0.0];
export const KEY_TIP = -2.45;
export const KEY_SHOULDER = 2.7;
export const KEY_OUT = 12;
export const EXPLODE_PIN = 2;
// door / mechanism
export const DOOR = {x0: -4.3, x1: 2.88, z0: -4, z1: 22, y0: -22, y1: 26};
export const HINGE: [number, number] = [DOOR.x0, DOOR.z1];
export const CAM_X = -3.2;
export const LOBE_R = 1.45;
export const BOLT = {x0: -3.75, x1: -3.35, y0: -2.2, y1: -1.45, z0: -5.4, z1: 0.6};

export function keyProfilePts(cuts: number[]): [number, number][] {
  const pts: [number, number][] = [
    [KEY_TIP, -0.42],
    [KEY_TIP + 0.25, -0.1],
  ];
  PIN_X.forEach((x, i) => pts.push([x - 0.09, cuts[i]], [x + 0.09, cuts[i]]));
  pts.push([2.25, 0.62], [KEY_SHOULDER, 0.62]);
  return pts;
}
const PROF_R = keyProfilePts(RIGHT_CUTS);
const PROF_W = keyProfilePts(WRONG_CUTS);

function profileAt(pts: [number, number][], x: number) {
  if (x < pts[0][0] || x > pts[pts.length - 1][0]) return -Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  }
  return -Infinity;
}

type V3 = [number, number, number];
type Cam = {pos: V3; target: V3; fov: number};
const CAM: Record<string, Cam> = {
  door: {pos: [44, 8, 14], target: [0, 4, 3], fov: 40},
  keyhole: {pos: [8.2, 1.2, 2.6], target: [2.9, 0.1, 0], fov: 40},
  extract: {pos: [9.5, 3.8, 11], target: [0.4, 0.9, 0], fov: 46},
  body: {pos: [3.2, 2.6, 13], target: [0.2, 0.9, 0], fov: 50},
  stack: {pos: [3.0, 1.4, 8.8], target: [0.2, 0.55, 1.4], fov: 45},
  lengths: {pos: [0.6, 0.9, 10.5], target: [0.1, 0.6, 0.4], fov: 48},
  cam: {pos: [-15, 3.2, 1.5], target: [-3.3, -0.9, -1.2], fov: 46},
  locked: {pos: [0.3, 1.1, 13.5], target: [0.4, 1.0, 0], fov: 54},
  shear: {pos: [0.1, 1.0, 11], target: [0.0, 1.0, 0], fov: 54},
  wrongkey: {pos: [1.1, 1.0, 13.5], target: [0.9, 0.95, 0], fov: 54},
  rightkey: {pos: [0.7, 1.05, 13.2], target: [0.9, 0.95, 0], fov: 54},
  turn: {pos: [-11, 5.5, 9], target: [-2.2, -0.6, -1.0], fov: 50},
  open: {pos: [40, 9, 2], target: [-4, 4, -5], fov: 42},
  outro: {pos: [44, 11, 6], target: [-4, 4.5, -4], fov: 44},
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

function orbit(pos: V3, target: V3, a: number): V3 {
  const dx = pos[0] - target[0];
  const dz = pos[2] - target[2];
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
  let a = 0.035 * Math.sin(time * 0.45);
  if (s.shot === 'door') a += -0.25 * (1 - ease(lt / s.dur));
  if (s.shot === 'outro') a += 0.2 * clamp01(lt / s.dur);
  pos = orbit(pos, target, a);
  // slow push-in on every shot
  const push = s.shot === 'door' ? 1 - 0.18 * ease(lt / s.dur) : 1 - 0.05 * clamp01(lt / s.dur);
  pos = lerp3(target, pos, push);
  return {pos, target, fov: lerp(from.fov, to.fov, k)};
}

function jolts(p: number, a: number, b: number) {
  if (p < a || p > b) return 0;
  const u = ((p - a) / (b - a)) * 2;
  return Math.pow(Math.abs(Math.sin(u * Math.PI)), 0.6);
}
const bump = (p: number, a: number, b: number) => (p < a || p > b ? 0 : Math.sin(((p - a) / (b - a)) * Math.PI));

export type LockState = {
  front: number;
  rightOffset: number;
  wrongOffset: number;
  plugAngle: number;
  shear: number;
  green: number;
  block: number;
  highlight: number; // key-pin index pulsing cyan
  hiHousing: number;
  hiPlug: number;
  hiCam: number;
  stackOut: number; // 0..1 explode one pin stack toward the camera
  popPin: number;
  popAmt: number;
  doorX: number;
  doorOpacity: number;
  swing: number;
  mech: number; // cam + bolt visibility
  cut: number; // glow of the cutting plane
  boltZ: number;
  bottoms: number[];
};

export function lockState(time: number): LockState {
  const {s, p} = sceneAt(time);
  const st: LockState = {
    front: 0, rightOffset: KEY_OUT, wrongOffset: KEY_OUT, plugAngle: 0, shear: 0, green: 0, block: 0, highlight: -1,
    hiHousing: 0, hiPlug: 0, hiCam: 0, stackOut: 0, popPin: -1, popAmt: 0, doorX: -14, doorOpacity: 0, swing: 0, mech: 0,
    cut: 0, boltZ: 0, bottoms: [],
  };
  const J = 0.075;
  switch (s.shot) {
    case 'door':
    case 'keyhole':
      st.front = 1; st.doorX = 0; st.doorOpacity = 1; st.mech = 1;
      break;
    case 'extract':
      st.doorX = -14 * seg(p, 0.12, 0.6);
      st.doorOpacity = 1 - seg(p, 0.14, 0.42);
      st.mech = st.doorOpacity;
      st.front = 1 - seg(p, 0.66, 0.95);
      st.cut = bump(p, 0.6, 1.0);
      break;
    case 'body':
      st.hiHousing = bump(p, 0.04, 0.5);
      st.hiPlug = bump(p, 0.48, 0.98);
      break;
    case 'stack':
      st.stackOut = seg(p, 0.1, 0.32) * (1 - seg(p, 0.9, 1));
      break;
    case 'lengths': {
      const u = (p - 0.12) / 0.15;
      if (u >= 0 && u < 5) {
        st.popPin = Math.floor(u);
        st.popAmt = Math.sin((u - st.popPin) * Math.PI);
        st.highlight = st.popPin;
      }
      break;
    }
    case 'cam':
      st.mech = seg(p, 0, 0.25);
      st.hiCam = seg(p, 0.15, 0.3);
      break;
    case 'locked': {
      const j = jolts(p, 0.6, 0.92);
      st.plugAngle = J * j;
      st.block = j;
      break;
    }
    case 'shear':
      st.shear = seg(p, 0.08, 0.25);
      st.block = 0.5 + 0.5 * Math.sin(p * 20) > 0.5 && p > 0.55 ? 0.6 : 0;
      break;
    case 'wrongkey': {
      st.shear = 1;
      st.wrongOffset = 6.5 * (1 - seg(p, 0.04, 0.38));
      const j = jolts(p, 0.66, 0.95);
      st.plugAngle = J * j;
      st.block = Math.max(j, p > 0.42 ? 0.35 : 0);
      break;
    }
    case 'rightkey':
      st.wrongOffset = 7 * seg(p, 0, 0.14);
      st.rightOffset = 7 * (1 - seg(p, 0.16, 0.55));
      st.shear = 1;
      st.green = seg(p, 0.55, 0.65);
      break;
    case 'turn':
      st.rightOffset = 0;
      st.plugAngle = (Math.PI / 2) * seg(p, 0.15, 0.75);
      st.shear = 1 - seg(p, 0.6, 0.85);
      st.green = 1;
      st.mech = seg(p, 0, 0.12);
      break;
    case 'open':
      st.rightOffset = 0;
      st.plugAngle = Math.PI / 2;
      st.doorX = -14 * (1 - seg(p, 0, 0.3));
      st.doorOpacity = seg(p, 0, 0.25);
      st.front = seg(p, 0, 0.2);
      st.swing = 1.05 * seg(p, 0.35, 0.9);
      st.mech = 1;
      break;
    case 'outro':
      st.rightOffset = 0; st.plugAngle = Math.PI / 2; st.doorX = 0; st.doorOpacity = 1; st.front = 1; st.swing = 1.05; st.mech = 1;
      break;
  }
  st.boltZ = LOBE_R * Math.sin(st.plugAngle);
  st.bottoms = PIN_X.map((x) =>
    Math.max(REST, profileAt(PROF_R, x - st.rightOffset), profileAt(PROF_W, x - st.wrongOffset)),
  );
  return st;
}

export function blockingPins(st: LockState) {
  return st.bottoms.map((b, i) => {
    const top = b + KEY_PIN_LEN[i];
    return {driver: top < SHEAR_Y - 0.02, key: top > SHEAR_Y + 0.02};
  });
}

/** Where the exploded pin stack sits (offsets added to pin EXPLODE_PIN). */
export function explodeOffsets(st: LockState) {
  const k = st.stackOut;
  return {z: 2.4 * k, key: -0.25 * k, driver: 0.25 * k, spring: 0.75 * k};
}

/** 3D anchor points for callout labels (world space, door closed). */
export function anchors(time: number): Record<string, V3> {
  const st = lockState(time);
  const i = EXPLODE_PIN;
  const ex = explodeOffsets(st);
  const b = st.bottoms[i];
  const top = b + KEY_PIN_LEN[i];
  return {
    keyway: [2.96, 0.55, 0],
    housing: [-1.35, 3.0, 0.1],
    plug: [1.3, -0.78, 0.4],
    xKeyPin: [PIN_X[i] + 0.17, b + ex.key + KEY_PIN_LEN[i] / 2, ex.z],
    xDriverPin: [PIN_X[i] - 0.17, top + ex.driver + DRIVER_LEN / 2, ex.z],
    xSpring: [PIN_X[i] + 0.15, top + DRIVER_LEN + ex.spring + 1.0, ex.z],
    cam: [CAM_X - 0.1, -1.0, 0.2],
    bolt: [(BOLT.x0 + BOLT.x1) / 2, (BOLT.y0 + BOLT.y1) / 2, (BOLT.z0 + BOLT.z1) / 2 + st.boltZ],
    blocked: [PIN_X[1], SHEAR_Y, 0.17],
    shear: [-2.2, SHEAR_Y, 0.12],
    wrongKey: [3.7 + st.wrongOffset, 1.1, 0.1],
    rightKey: [3.7 + st.rightOffset, 1.1, 0.1],
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.3});
    const at = (p: number) => s.start + p * s.dur;
    switch (s.shot) {
      case 'door': ev.push({t: 0.05, file: 'pop', vol: 0.5}); break;
      case 'extract': ev.push({t: at(0.12), file: 'slide', vol: 0.5}, {t: at(0.64), file: 'whoosh', vol: 0.5}); break;
      case 'stack': ev.push({t: at(0.1), file: 'pop', vol: 0.4}); break;
      case 'lengths': [0, 1, 2, 3, 4].forEach((k) => ev.push({t: at(0.12 + 0.15 * k + 0.02), file: 'click', vol: 0.45})); break;
      case 'locked': [0.64, 0.8].forEach((p) => ev.push({t: at(p), file: 'clunk', vol: 0.7})); break;
      case 'wrongkey': ev.push({t: at(0.05), file: 'slide', vol: 0.45}); [0.7, 0.87].forEach((p) => ev.push({t: at(p), file: 'clunk', vol: 0.7})); break;
      case 'rightkey':
        ev.push({t: at(0.17), file: 'slide', vol: 0.45});
        [0.53, 0.545, 0.56].forEach((p) => ev.push({t: at(p), file: 'click', vol: 0.6}));
        ev.push({t: at(0.6), file: 'pop', vol: 0.35});
        break;
      case 'turn': ev.push({t: at(0.18), file: 'slide', vol: 0.35}, {t: at(0.75), file: 'clunk', vol: 0.5}); break;
      case 'open': ev.push({t: at(0.38), file: 'slide', vol: 0.3}, {t: at(0.4), file: 'ding', vol: 0.55}); break;
    }
  });
  return ev;
}
