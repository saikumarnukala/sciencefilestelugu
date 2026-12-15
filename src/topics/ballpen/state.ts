// Ball pen short: all motion is a pure function of time.
import {createTimeline, seg, ease} from '../../timeline';
import {makeCam, Cam, V3} from '../../common/Stage';
import spec from '../../../content/ball-pen.json';
import timings from '../../../public/ball-pen/timings.json';

export const TL = createTimeline(spec, timings);
const {scenes, sceneAt} = TL;

export const BALL_R = 0.07;
export const BALL_Y = 0.075;
export const PEN_MID = 6.6;
export const SPEED = 0.18; // paper speed while writing (units/s)

export type BState = {
  front: number;
  write: number; // 0/1 writing (paper moving)
  wt: number; // local writing time
  hiRefill: number; hiBall: number; hiSocket: number; hiHole: number; hiLine: number;
  flip: number; // 0..1 pen turned upside down
  lift: number; // pen raised off the paper
  inkTop: number; // ink level in the refill
  inkGap: number; // ink pulled away from the tip (upside down)
  flow: number; // ink particles flowing to the ball
  coat: number; // ink specks on the ball
  air: number; // air entering the hole
  seal: number;
};

export function bState(time: number): BState {
  const {s, p, lt} = sceneAt(time);
  const st: BState = {front: 0, write: 0, wt: 0, hiRefill: 0, hiBall: 0, hiSocket: 0, hiHole: 0, hiLine: 0,
    flip: 0, lift: 0, inkTop: 11, inkGap: 0, flow: 0, coat: 0.5, air: 0, seal: 0};
  const idx = scenes.indexOf(s);
  const holeIdx = scenes.findIndex((x) => x.shot === 'hole');
  if (idx > holeIdx) st.inkTop = 8.5;
  switch (s.shot) {
    case 'hook':
      st.front = 1; st.write = 1; st.wt = lt + 3; st.coat = 1; break;
    case 'object':
      st.front = 1; break;
    case 'cut':
      st.front = 1 - seg(p, 0.3, 0.8); break;
    case 'refill':
      st.hiRefill = seg(p, 0.05, 0.25); break;
    case 'tip':
      st.hiBall = seg(p, 0.15, 0.35); st.coat = 0; break;
    case 'socket':
      st.hiSocket = seg(p, 0.1, 0.3); st.coat = 0; break;
    case 'roll':
      st.write = 1; st.wt = lt; st.flow = seg(p, 0.1, 0.3); st.coat = seg(p, 0.2, 0.7); break;
    case 'ink':
      st.write = 1; st.wt = lt + 6; st.flow = 1; st.coat = 1; st.hiLine = seg(p, 0.25, 0.45); break;
    case 'gravity': {
      st.lift = ease(seg(p, 0.05, 0.3)) * 3;
      st.flip = seg(p, 0.25, 0.55);
      st.inkGap = 2.2 * seg(p, 0.5, 0.85);
      st.coat = 1;
      break;
    }
    case 'hole':
      st.flip = 1 - seg(p, 0, 0.22); st.lift = 3 * (1 - seg(p, 0.1, 0.3)); st.inkGap = 2.2 * (1 - seg(p, 0, 0.2));
      st.hiHole = seg(p, 0.05, 0.2); st.air = seg(p, 0.1, 0.25); st.inkTop = 11 - 2.5 * seg(p, 0.15, 0.95); break;
    case 'seal':
      st.seal = seg(p, 0.1, 0.3); st.coat = 1; break;
    case 'outro':
      st.front = seg(p, 0, 0.4); break;
  }
  return st;
}

const CAM: Record<string, (p: number) => Cam> = {
  hook: () => ({pos: [1.6, 1.3, 2.6], target: [0.1, 0.5, 0], fov: 40}),
  object: () => ({pos: [5, 9, 16], target: [0, 6.6, 0], fov: 42}),
  cut: () => ({pos: [2.5, 7.5, 13], target: [0, 6.6, 0], fov: 42}),
  refill: () => ({pos: [1.6, 5.2, 6], target: [0, 4.4, 0], fov: 42}),
  tip: () => ({pos: [0.25, 0.4, 1.25], target: [0, 0.32, 0], fov: 40}),
  socket: () => ({pos: [-0.2, 0.22, 0.6], target: [0, 0.14, 0], fov: 40}),
  roll: () => ({pos: [0.35, 0.3, 0.85], target: [0, 0.2, 0], fov: 40}),
  ink: () => ({pos: [0.9, 0.55, 1.1], target: [-0.25, 0.08, 0], fov: 40}),
  gravity: (p) => ({pos: [2.4, 12 + 3 * p, 9 - 2 * p], target: [0, 11 + 3.6 * p, 0], fov: 42}),
  hole: () => ({pos: [2.6, 12, 5.5], target: [0, 11, 0], fov: 42}),
  seal: () => ({pos: [0.3, 0.3, 0.75], target: [0, 0.2, 0], fov: 40}),
  outro: () => ({pos: [6, 9, 24], target: [0, 6.4, 0], fov: 44}),
};

export const camAt = makeCam(TL, CAM);

/** pen-local point -> world, honouring lift/flip */
export function penToWorld(st: BState, p: V3): V3 {
  const a = Math.PI * st.flip;
  const y = p[1] - PEN_MID;
  return [p[0] * Math.cos(a) - y * Math.sin(a), PEN_MID + st.lift + p[0] * Math.sin(a) + y * Math.cos(a), p[2]];
}

export function anchors(time: number): Record<string, V3> {
  const st = bState(time);
  const w = (p: V3) => penToWorld(st, p);
  return {
    body: w([-0.5, 8, 0.4]),
    refill: w([0.16, 10, 0.05]),
    ink: w([0.08, 4.6, 0.05]),
    ball: w([BALL_R, BALL_Y, 0.03]),
    socket: w([-0.08, 0.14, 0.02]),
    hole: w([0.5, 12.3, 0]),
  };
}

export function sfxEvents(): {t: number; file: string; vol: number}[] {
  const ev: {t: number; file: string; vol: number}[] = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({t: s.start - 0.15, file: 'whoosh', vol: 0.25});
    if (s.shot === 'hook') ev.push({t: 0.1, file: 'slide', vol: 0.3});
    if (s.shot === 'cut') ev.push({t: s.start + 0.35 * s.dur, file: 'whoosh', vol: 0.45});
    if (['tip', 'gravity', 'hole', 'seal'].includes(s.shot)) ev.push({t: s.start + 0.15 * s.dur, file: 'ding', vol: 0.35});
    if (s.shot === 'roll' || s.shot === 'ink') ev.push({t: s.start + 0.1, file: 'slide', vol: 0.3});
    if (s.shot === 'gravity') ev.push({t: s.start + 0.4 * s.dur, file: 'whoosh', vol: 0.4});
  });
  return ev;
}
