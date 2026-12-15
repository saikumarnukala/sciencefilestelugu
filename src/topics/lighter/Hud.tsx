import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {lState} from './state';
import {useTL} from '../../timeline';

/** + / − charge rows during the lattice zoom, and a voltage counter. */
export const LighterHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {sceneAt} = useTL();
  const t = frame / fps;
  const st = lState(t);
  const {s, p} = sceneAt(t);
  const out: React.ReactNode[] = [];
  if (st.lattice > 0.01 && st.charge > 0.01) {
    const row = (txt: string, color: string, top: number) => (
      <div key={txt} style={{position: 'absolute', top, width: '100%', textAlign: 'center', fontSize: 120, fontWeight: 900, letterSpacing: 40, color, opacity: st.charge, textShadow: `0 0 30px ${color}, 0 6px 0 rgba(0,0,0,.5)`, fontFamily: 'Segoe UI, sans-serif'}}>
        {txt}
      </div>
    );
    out.push(row('+ + + +', '#ff4d5e', 330), row('− − − −', '#3aa0ff', 1130));
  }
  if (s.shot === 'volt') {
    const v = Math.round(10000 * Math.min(1, Math.pow(p / 0.55, 2)) + (p > 0.55 ? 3 * Math.sin(frame * 3) : 0) * 100);
    out.push(
      <div key="v" style={{position: 'absolute', top: 1110, width: '100%', textAlign: 'center'}}>
        <span style={{display: 'inline-block', fontFamily: 'Segoe UI, sans-serif', fontWeight: 900, fontSize: 110, color: '#FFD84D', padding: '10px 40px', borderRadius: 26, background: 'rgba(6,18,26,.86)', border: '4px solid #FFD84D', boxShadow: '0 0 40px #FFD84D66', fontVariantNumeric: 'tabular-nums'}}>
          ⚡ {v.toLocaleString('en-IN')} V
        </span>
      </div>,
    );
  }
  return <>{out}</>;
};
