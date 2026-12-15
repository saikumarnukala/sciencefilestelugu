import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {cookerState} from './state';
import {FONT} from '../../common/Overlay';

/** Thermometer + pressure dial, bottom-right above captions. */
export const CookerHud: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const st = cookerState(frame / fps);
  const k = st.showHud;
  if (k < 0.01) return null;
  const temp = st.temp;
  const tk = Math.min(1, Math.max(0, (temp - 20) / 110)); // 20..130 °C scale
  const hot = temp > 101;
  const tColor = hot ? '#ff4d5e' : temp > 95 ? '#ff9f43' : '#4FD8FF';
  const ang = -120 + 240 * st.pressure;
  const box: React.CSSProperties = {background: 'rgba(6,18,26,.86)', border: '3px solid #4FD8FF88', borderRadius: 28, padding: '18px 22px', boxShadow: '0 0 30px #4FD8FF44'};
  return (
    <div style={{position: 'absolute', left: 50, right: 50, top: 1110, display: 'flex', justifyContent: 'space-between', opacity: k, transform: `translateY(${(1 - k) * 40}px)`}}>
      {/* thermometer */}
      <div style={{...box, display: 'flex', alignItems: 'center', gap: 20}}>
        <div style={{position: 'relative', width: 34, height: 190}}>
          <div style={{position: 'absolute', left: 7, top: 0, width: 20, height: 160, borderRadius: 10, background: '#1b2a33', border: '2px solid #ffffff55', overflow: 'hidden'}}>
            <div style={{position: 'absolute', bottom: 0, width: '100%', height: `${tk * 100}%`, background: tColor, boxShadow: `0 0 16px ${tColor}`}} />
          </div>
          <div style={{position: 'absolute', left: 0, bottom: 0, width: 34, height: 34, borderRadius: 17, background: tColor, boxShadow: `0 0 20px ${tColor}`}} />
        </div>
        <div style={{fontFamily: 'Segoe UI, sans-serif', fontWeight: 800, fontSize: 84, color: tColor, textShadow: `0 0 20px ${tColor}88`, minWidth: 250, fontVariantNumeric: 'tabular-nums'}}>
          {Math.round(temp)}°C
        </div>
      </div>
      {/* pressure dial */}
      <div style={{...box, display: 'flex', alignItems: 'center', gap: 16}}>
        <svg width={190} height={190} viewBox="-100 -100 200 200">
          <circle r={90} fill="#0d1c24" stroke="#ffffff55" strokeWidth={4} />
          {new Array(9).fill(0).map((_, i) => {
            const a = ((-120 + i * 30) * Math.PI) / 180;
            return <line key={i} x1={Math.sin(a) * 66} y1={-Math.cos(a) * 66} x2={Math.sin(a) * 82} y2={-Math.cos(a) * 82} stroke={i > 6 ? '#ff4d5e' : '#ffffffaa'} strokeWidth={5} />;
          })}
          <path d={describeArc(0, 0, 74, 90, 120)} stroke="#ff4d5e" strokeWidth={8} fill="none" />
          <g transform={`rotate(${ang})`}>
            <line x1={0} y1={12} x2={0} y2={-70} stroke="#FFD84D" strokeWidth={7} strokeLinecap="round" />
          </g>
          <circle r={12} fill="#FFD84D" />
        </svg>
        <div style={{fontFamily: FONT, fontWeight: 700, fontSize: 46, color: 'white', lineHeight: 1.15}}>
          ప్రెషర్
          <div style={{fontFamily: 'Segoe UI, sans-serif', fontSize: 40, color: '#FFD84D'}}>{(1 + st.pressure * 1.0).toFixed(1)} atm</div>
        </div>
      </div>
    </div>
  );
};

function describeArc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
}
