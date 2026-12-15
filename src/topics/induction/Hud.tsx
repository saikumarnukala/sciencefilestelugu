import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {iState} from './state';

/** Alternating-current waveform card. */
export const InductionHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = iState(t);
  if (st.hud < 0.5) return null;
  const W = 620, H = 150;
  let d = '';
  for (let i = 0; i <= 200; i++) {
    const x = (i / 200) * W;
    const y = H / 2 - Math.sin((i / 200) * Math.PI * 2 * 4 - t * 2 * Math.PI * 1.6) * (H / 2 - 14);
    d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return (
    <div style={{position: 'absolute', top: 1110, width: '100%', display: 'flex', justifyContent: 'center'}}>
      <div style={{padding: 18, borderRadius: 26, background: 'rgba(6,18,26,.86)', border: '4px solid #ff9f43', boxShadow: '0 0 40px #ff9f4366'}}>
        <svg width={W} height={H}>
          <line x1={0} y1={H / 2} x2={W} y2={H / 2} stroke="#ffffff33" strokeWidth={3} />
          <path d={d} fill="none" stroke="#ffb066" strokeWidth={7} strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
};
