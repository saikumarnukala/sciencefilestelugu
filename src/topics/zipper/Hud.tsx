import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {zipState} from './state';

/** Big ← → pull arrows while the tapes are tugged sideways. */
export const ZipperHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const st = zipState(frame / fps);
  if (st.tug < 0.02) return null;
  const k = st.tug;
  const arrow = (dir: -1 | 1) => (
    <div style={{position: 'absolute', top: 820, [dir < 0 ? 'left' : 'right']: 40 - 50 * k, fontSize: 170, color: '#FFD84D', fontWeight: 900, opacity: Math.min(1, k * 1.6), textShadow: '0 0 30px #FFD84Daa, 0 6px 0 rgba(0,0,0,.5)', fontFamily: 'Segoe UI Symbol, Segoe UI, sans-serif'}}>
      {dir < 0 ? '⟵' : '⟶'}
    </div>
  );
  return (
    <>
      {arrow(-1)}
      {arrow(1)}
    </>
  );
};
