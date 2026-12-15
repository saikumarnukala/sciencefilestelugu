// Candle-style flame: nested additive teardrops that flicker. Base at the group origin, grows +y.
import React, {useMemo} from 'react';
import * as THREE from 'three';

function teardrop(h: number, r: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24; // 0 bottom .. 1 tip
    const rr = r * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.8) * (1 - u * 0.55);
    pts.push(new THREE.Vector2(Math.max(rr, 0.0001), u * h));
  }
  pts.push(new THREE.Vector2(0.0001, h));
  return new THREE.LatheGeometry(pts, 32);
}

const add = (c: string, k: number) =>
  new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false});

export const Flame: React.FC<{t: number; amount: number; size?: number; position?: [number, number, number]; light?: boolean}> = ({t, amount, size = 1, position = [0, 0, 0], light = true}) => {
  const G = useMemo(() => ({outer: teardrop(1, 0.32), mid: teardrop(0.75, 0.22), core: teardrop(0.35, 0.14)}), []);
  const M = useMemo(() => ({outer: add('#ff7a1a', 1.6), mid: add('#ffc04a', 2.2), core: add('#3d7dff', 2.0)}), []);
  if (amount < 0.01) return null;
  const fl = 1 + 0.12 * Math.sin(t * 23) + 0.07 * Math.sin(t * 37 + 1.3);
  const sway = 0.08 * Math.sin(t * 5.3) + 0.04 * Math.sin(t * 11);
  M.outer.opacity = 0.55 * amount;
  M.mid.opacity = 0.75 * amount;
  M.core.opacity = 0.6 * amount;
  const s = size * amount;
  return (
    <group position={position} scale={[s, s * fl, s]} rotation={[0, 0, sway]}>
      <mesh geometry={G.outer} material={M.outer} />
      <mesh geometry={G.mid} material={M.mid} position={[0, 0.02, 0]} />
      <mesh geometry={G.core} material={M.core} position={[0, -0.02, 0]} />
      {light && <pointLight position={[0, 0.5, 0.3]} intensity={10 * amount * size} color="#ffa040" distance={8 * size} />}
    </group>
  );
};
