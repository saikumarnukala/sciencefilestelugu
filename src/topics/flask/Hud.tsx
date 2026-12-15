import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {fState} from './state';

const chip = (key: string, label: string, temp: number, color: string) => (
  <span key={key} style={{display: 'inline-block', margin: '0 14px', fontFamily: 'Segoe UI, Nirmala UI, sans-serif', fontWeight: 900, fontSize: 64, color, padding: '10px 30px', borderRadius: 24, background: 'rgba(6,18,26,.86)', border: `4px solid ${color}`, boxShadow: `0 0 34px ${color}66`, fontVariantNumeric: 'tabular-nums'}}>
    {label} {Math.round(temp)}°C
  </span>
);

/** Temperature chips: the plain cup cools, the flask stays hot. */
export const FlaskHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const st = fState(frame / fps);
  if (st.hud === 0) return null;
  const glassCol = st.glassT > 75 ? '#ff9f43' : '#6cc4ff';
  return (
    <div style={{position: 'absolute', top: 1110, width: '100%', textAlign: 'center'}}>
      {chip('g', 'గ్లాసు', st.glassT, glassCol)}
      {st.hud === 2 && chip('f', 'ఫ్లాస్క్', st.flaskT, '#ff6a3d')}
    </div>
  );
};
