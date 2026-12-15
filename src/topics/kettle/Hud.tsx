import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {kState} from './state';

/** Water temperature + power status readout. */
export const KettleHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const st = kState(frame / fps);
  if (st.hud < 0.5) return null;
  const on = st.power > 0.5;
  const tc = st.temp >= 99 ? '#ff6a3d' : st.temp > 60 ? '#ffb23d' : '#4FD8FF';
  const pc = on ? '#3ee08f' : '#ff4d4d';
  const pill = (color: string): React.CSSProperties => ({display: 'inline-block', margin: '0 14px', fontFamily: 'Segoe UI, sans-serif', fontWeight: 900, fontSize: 72, color, padding: '8px 34px', borderRadius: 24, background: 'rgba(6,18,26,.86)', border: `4px solid ${color}`, boxShadow: `0 0 40px ${color}66`, fontVariantNumeric: 'tabular-nums'});
  return (
    <div style={{position: 'absolute', top: 1130, width: '100%', textAlign: 'center'}}>
      <span style={pill(tc)}>🌡 {Math.round(st.temp)}°C</span>
      <span style={pill(pc)}>{on ? '⚡ ON' : '⏻ OFF'}</span>
    </div>
  );
};
