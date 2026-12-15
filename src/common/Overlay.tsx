import React from 'react';
import {AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {W, H, Word, useTL, SceneT} from '../timeline';

export const FONT = '"Nirmala UI", "Gautami", "Segoe UI Emoji", sans-serif';
const CYAN = '#4FD8FF';
const YELLOW = '#FFD84D';
const OUTLINE =
  '0 0 14px rgba(0,0,0,.85), 4px 4px 0 #000, -4px -4px 0 #000, 4px -4px 0 #000, -4px 4px 0 #000, 0 5px 0 #000, 0 -5px 0 #000, 5px 0 0 #000, -5px 0 0 #000';

/* ---------- background: deep studio gradient + drifting particles ---------- */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const dots = new Array(46).fill(0).map((_, i) => {
    const x = random('x' + i) * W;
    const speed = 0.25 + random('s' + i) * 0.7;
    const y = (((random('y' + i) * H - frame * speed) % H) + H) % H;
    const r = 2 + random('r' + i) * 5;
    const o = 0.12 + random('o' + i) * 0.3;
    return <div key={i} style={{position: 'absolute', left: x, top: y, width: r, height: r, borderRadius: r, background: CYAN, opacity: o, filter: 'blur(1px)'}} />;
  });
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 42%, #17384a 0%, #0b1a24 45%, #04080c 100%)'}}>
      <AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(79,216,255,.05) 2px, transparent 2px), linear-gradient(90deg, rgba(79,216,255,.05) 2px, transparent 2px)', backgroundSize: '90px 90px', maskImage: 'radial-gradient(ellipse at 50% 60%, black 20%, transparent 70%)', WebkitMaskImage: 'radial-gradient(ellipse at 50% 60%, black 20%, transparent 70%)'}} />
      {dots}
    </AbsoluteFill>
  );
};

export const Vignette: React.FC = () => (
  <AbsoluteFill style={{pointerEvents: 'none', background: 'radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,.55) 100%)'}} />
);

/* ---------- progress bar + brand ---------- */
export const TopBar: React.FC = () => {
  const {scenes, SPEC, TOTAL_FRAMES} = useTL();
  const frame = useCurrentFrame();
  const t = frame / 30;
  const afterHook = interpolate(t, [scenes[0].dur - 0.3, scenes[0].dur + 0.3], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <>
      <div style={{position: 'absolute', top: 0, left: 0, height: 10, width: (frame / TOTAL_FRAMES) * W, background: `linear-gradient(90deg, ${CYAN}, #9cf0ff)`, boxShadow: `0 0 18px ${CYAN}`}} />
      <div style={{position: 'absolute', top: 54, left: 54, fontFamily: 'Segoe UI, sans-serif', fontWeight: 800, letterSpacing: 4, fontSize: 26, color: 'white', opacity: 0.85, padding: '8px 16px', background: 'rgba(5,15,22,.6)', border: `2px solid ${CYAN}55`, borderRadius: 10}}>
        SCIENCE FILES TELUGU
      </div>
      <div style={{position: 'absolute', top: 130, width: '100%', textAlign: 'center', opacity: afterHook, transform: `translateY(${(1 - afterHook) * -30}px)`}}>
        <span style={{fontFamily: FONT, fontWeight: 700, fontSize: 50, color: 'white', padding: '10px 30px', borderRadius: 50, background: 'rgba(5,15,22,.72)', border: `3px solid ${CYAN}`, boxShadow: `0 0 24px ${CYAN}66`}}>
          {SPEC.chip}
        </span>
      </div>
    </>
  );
};

/* ---------- hook title (thumbnail style, first scene) ---------- */
export const HookTitle: React.FC = () => {
  const {scenes, SPEC} = useTL();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const end = scenes[0].frames;
  if (frame > end + 10) return null;
  const out = interpolate(frame, [end - 8, end + 6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const line = (txt: string, i: number, color: string, size: number) => {
    const s = spring({frame: frame - 3 - i * 7, fps, config: {damping: 11, stiffness: 160}});
    return (
      <div style={{fontFamily: FONT, fontWeight: 700, fontSize: size, lineHeight: 1.18, color, whiteSpace: 'nowrap', textShadow: OUTLINE, transform: `scale(${0.4 + 0.6 * s}) rotate(${(1 - s) * (i ? 6 : -6)}deg)`, opacity: Math.min(1, s * 1.5)}}>
        {txt}
      </div>
    );
  };
  return (
    <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center', opacity: out, transform: `translateY(${(1 - out) * -60}px)`}}>
      {line(SPEC.hook[0], 0, 'white', 104)}
      {line(SPEC.hook[1], 1, CYAN, 80)}
    </div>
  );
};

/* ---------- burned-in Telugu captions with word highlight ---------- */
function chunkWords(words: Word[]) {
  const chunks: Word[][] = [];
  let cur: Word[] = [];
  let chars = 0;
  for (const w of words) {
    if (cur.length && (cur.length >= 3 || chars + w.text.length > 20)) {
      chunks.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += w.text.length;
    if (/[.!?]$/.test(w.text)) {
      chunks.push(cur);
      cur = [];
      chars = 0;
    }
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

export const Captions: React.FC = () => {
  const {sceneAt} = useTL();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const {s, lt} = sceneAt(t);
  if (lt > s.audioDur + 0.25) return null;
  const chunks = chunkWords(s.words);
  let ci = 0;
  for (let i = 0; i < chunks.length; i++) if (lt >= chunks[i][0].start - 0.05) ci = i;
  const chunk = chunks[ci];
  const chunkStartF = Math.round((s.start + chunk[0].start) * fps);
  const pop = spring({frame: frame - chunkStartF, fps, config: {damping: 13, stiffness: 220}, durationInFrames: 8});
  return (
    <div style={{position: 'absolute', top: 1395, left: 60, right: 60, textAlign: 'center', transform: `scale(${0.85 + 0.15 * pop})`}}>
      {chunk.map((w, i) => {
        const active = lt >= w.start && lt < (chunk[i + 1]?.start ?? w.end + 0.3);
        return (
          <span key={i} style={{display: 'inline-block', margin: '0 12px', fontFamily: FONT, fontWeight: 700, fontSize: 80, lineHeight: 1.3, color: active ? YELLOW : 'white', textShadow: OUTLINE, transform: active ? 'scale(1.1) translateY(-4px)' : 'none'}}>
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

/* ---------- status badge per scene ---------- */
export const Badge: React.FC = () => {
  const {sceneAt, SPEC} = useTL();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const {s, p} = sceneAt(t);
  const b = SPEC.badges[s.id];
  if (!b) return null;
  const [txt, color, at] = b;
  const startF = Math.round((s.start + at * s.dur) * fps);
  const k = spring({frame: frame - startF, fps, config: {damping: 10, stiffness: 180}});
  const out = interpolate(p, [0.93, 1], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (frame < startF) return null;
  return (
    <div style={{position: 'absolute', top: 245, width: '100%', textAlign: 'center', opacity: out}}>
      <span style={{display: 'inline-block', fontFamily: FONT, fontWeight: 700, fontSize: 72, color: 'white', padding: '12px 40px', borderRadius: 24, background: color, boxShadow: `0 0 40px ${color}aa, 0 8px 0 rgba(0,0,0,.35)`, transform: `scale(${k}) rotate(${(1 - k) * -10}deg)`, textShadow: '0 3px 0 rgba(0,0,0,.35)'}}>
        {txt}
      </span>
    </div>
  );
};

/* ---------- 3D-anchored callout labels ---------- */
type V3 = [number, number, number];
const projCam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
function project(p: V3, cam: {pos: V3; target: V3; fov: number}) {
  projCam.fov = cam.fov;
  projCam.position.set(...cam.pos);
  projCam.updateProjectionMatrix();
  projCam.lookAt(...cam.target);
  projCam.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(projCam);
  return {x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H};
}

const norm = (x: string) => x.replace(/[.,!?✓]/g, '').trim();

export const Labels: React.FC<{camAt: (t: number) => {pos: V3; target: V3; fov: number}; anchors: (t: number) => Record<string, V3>}> = ({camAt, anchors}) => {
  const {sceneAt, SPEC} = useTL();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const {s, lt} = sceneAt(t);
  const defs = SPEC.labels[s.id];
  if (!defs) return null;
  const cam = camAt(t);
  const anc = anchors(t);
  return (
    <AbsoluteFill>
      {defs.map((d, i) => {
        const [name, text, dx = 0, dy = -170, color = CYAN] = d as [string, string, number, number, string];
        const first = norm(text.split(' ')[0]);
        const w = s.words.find((x) => norm(x.text).startsWith(first) || first.startsWith(norm(x.text)));
        const appear = w ? w.start - 0.1 : s.dur * (0.2 + 0.22 * i);
        const k = spring({frame: frame - Math.round((s.start + appear) * fps), fps, config: {damping: 12, stiffness: 170}});
        const out = interpolate(lt, [s.dur - 0.35, s.dur - 0.05], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        if (lt < appear) return null;
        const a = project(anc[name], cam);
        const px = a.x + dx * k, py = a.y + dy * k;
        return (
          <div key={i} style={{position: 'absolute', inset: 0, opacity: out}}>
            <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
              <line x1={a.x} y1={a.y} x2={px} y2={py} stroke={color} strokeWidth={5} strokeLinecap="round" />
              <circle cx={a.x} cy={a.y} r={13 * k} fill={color} stroke="white" strokeWidth={4} />
              <circle cx={a.x} cy={a.y} r={13 + 22 * ((frame % 30) / 30)} fill="none" stroke={color} strokeWidth={3} opacity={1 - (frame % 30) / 30} />
            </svg>
            <div style={{position: 'absolute', left: px, top: py, transform: `translate(-50%, -50%) scale(${k})`, whiteSpace: 'nowrap', fontFamily: FONT, fontWeight: 700, fontSize: 56, color: 'white', padding: '8px 28px', borderRadius: 40, background: 'rgba(6,18,26,.88)', border: `4px solid ${color}`, boxShadow: `0 0 26px ${color}88`}}>
              {text}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- scene transition flash ---------- */
export const Flash: React.FC = () => {
  const {scenes} = useTL();
  const frame = useCurrentFrame();
  let o = 0;
  scenes.forEach((s, i) => {
    if (i === 0) return;
    const d = frame - s.from;
    if (d >= -2 && d < 8) o = Math.max(o, interpolate(d, [-2, 0, 8], [0, 0.22, 0]));
  });
  return o > 0 ? <AbsoluteFill style={{background: 'white', opacity: o, mixBlendMode: 'screen'}} /> : null;
};

export function punchScale(frame: number, scenes: SceneT[]) {
  let sc = 1;
  scenes.forEach((s, i) => {
    if (i === 0) return;
    const d = frame - s.from;
    if (d >= 0 && d < 10) sc = Math.max(sc, interpolate(d, [0, 10], [1.035, 1], {extrapolateRight: 'clamp'}));
  });
  return sc;
}

/* ---------- end card ---------- */
export const EndCard: React.FC = () => {
  const {scenes} = useTL();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const last = scenes[scenes.length - 1];
  const d = frame - last.from;
  if (d < 0) return null;
  const k = spring({frame: d, fps, config: {damping: 11, stiffness: 150}});
  const k2 = spring({frame: d - 10, fps, config: {damping: 9, stiffness: 160}});
  const pulse = 1 + 0.05 * Math.sin(d / 4);
  return (
    <div style={{position: 'absolute', top: 250, width: '100%', textAlign: 'center'}}>
      <div style={{fontFamily: FONT, fontWeight: 700, fontSize: 104, color: 'white', textShadow: OUTLINE, transform: `scale(${k})`}}>తర్వాత ఏది? 🤔</div>
      <div style={{marginTop: 26, transform: `scale(${k2})`}}>
        <span style={{display: 'inline-block', fontFamily: FONT, fontWeight: 700, fontSize: 58, color: '#0b1a24', background: YELLOW, padding: '12px 36px', borderRadius: 50, boxShadow: '0 8px 0 rgba(0,0,0,.35)'}}>💬 కామెంట్‌లో చెప్పండి</span>
      </div>
      <div style={{marginTop: 34, transform: `scale(${k2 * pulse})`}}>
        <span style={{display: 'inline-block', fontFamily: 'Segoe UI, sans-serif', fontWeight: 800, fontSize: 52, color: 'white', background: '#ff0033', padding: '14px 44px', borderRadius: 14, boxShadow: '0 0 40px #ff003399, 0 8px 0 rgba(0,0,0,.35)'}}>▶ SUBSCRIBE</span>
      </div>
    </div>
  );
};
