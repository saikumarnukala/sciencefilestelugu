import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {zState} from './state';

/** Voltage readout while the circuit is explained. */
export const BatHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const st = zState(frame / fps);
  if (st.volts <= 0) return null;
  const hot = st.volts > 100;
  const color = hot ? '#4FD8FF' : '#3ee08f';
  return (
    <div style={{position: 'absolute', top: 1130, width: '100%', textAlign: 'center'}}>
      <span style={{display: 'inline-block', fontFamily: 'Segoe UI, sans-serif', fontWeight: 900, fontSize: 84, color, padding: '8px 40px', borderRadius: 24, background: 'rgba(6,18,26,.86)', border: `4px solid ${color}`, boxShadow: `0 0 40px ${color}66`, fontVariantNumeric: 'tabular-nums'}}>
        ⚡ {st.volts < 10 ? st.volts.toFixed(1) : Math.round(st.volts).toLocaleString('en-IN')} V
      </span>
    </div>
  );
};
