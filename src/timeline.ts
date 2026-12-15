import React, {createContext, useContext} from 'react';

export const FPS = 30;
export const W = 1080;
export const H = 1920;
const GAP = 0.3; // breath between scenes
const TAIL = 1.8; // hold on the end card

export type Word = {text: string; start: number; end: number};
export type SceneT = {
  id: string;
  shot: string;
  text: string;
  audio: string;
  start: number;
  dur: number;
  audioDur: number;
  words: Word[];
  from: number;
  frames: number;
};
export type Spec = {
  id: string;
  title: string;
  hook: string[];
  chip: string;
  scenes: {id: string; shot: string; text: string}[];
  labels: Record<string, (string | number)[][]>;
  badges: Record<string, [string, string, number]>;
  [k: string]: unknown;
};
type Timings = {scenes: {id: string; audio: string; duration: number; words: Word[]}[]};

export function createTimeline(specIn: unknown, timingsIn: unknown) {
  const spec = specIn as Spec;
  const timings = timingsIn as Timings;
  let t = 0;
  const scenes: SceneT[] = spec.scenes.map((s, i) => {
    const tm = timings.scenes.find((x) => x.id === s.id);
    if (!tm) throw new Error('No narration for scene ' + s.id + ' - run tools/tts.py');
    const isLast = i === spec.scenes.length - 1;
    const dur = tm.duration + (isLast ? TAIL : GAP);
    const sc: SceneT = {...s, audio: tm.audio, start: t, dur, audioDur: tm.duration, words: tm.words, from: Math.round(t * FPS), frames: 0};
    t += dur;
    return sc;
  });
  scenes.forEach((s, i) => {
    const end = i < scenes.length - 1 ? scenes[i + 1].from : Math.round(t * FPS);
    s.frames = end - s.from;
  });
  const sceneAt = (time: number) => {
    let idx = 0;
    for (let i = 0; i < scenes.length; i++) if (time >= scenes[i].start) idx = i;
    const s = scenes[idx];
    const lt = time - s.start;
    return {s, idx, lt, p: Math.min(1, Math.max(0, lt / s.dur))};
  };
  return {SPEC: spec, scenes, sceneAt, TOTAL_SECONDS: t, TOTAL_FRAMES: Math.round(t * FPS)};
}
export type TL = ReturnType<typeof createTimeline>;

export const TLContext = createContext<TL | null>(null);
export const useTL = () => {
  const tl = useContext(TLContext);
  if (!tl) throw new Error('TLContext missing');
  return tl;
};
export const TLProvider: React.FC<{tl: TL; children: React.ReactNode}> = ({tl, children}) =>
  React.createElement(TLContext.Provider, {value: tl}, children);

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ease = (x: number) => {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const seg = (p: number, a: number, b: number) => ease((p - a) / (b - a));
export const bump = (p: number, a: number, b: number) => (p < a || p > b ? 0 : Math.sin(((p - a) / (b - a)) * Math.PI));
