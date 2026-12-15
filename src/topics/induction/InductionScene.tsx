import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {iState, camAt, GLASS_Y} from './state';

type P = [number, number][];
const G0 = GLASS_Y + 0.02;
const PAN: P = [[0, G0], [1.75, G0], [1.85, G0 + 0.1], [1.9, G0 + 1.5], [1.98, G0 + 1.58], [1.9, G0 + 1.62], [1.78, G0 + 1.5], [1.72, G0 + 0.2], [1.62, G0 + 0.14], [0, G0 + 0.14]];
const CLAY: P = [[0, G0], [1.2, G0], [1.7, G0 + 0.5], [1.85, G0 + 1.1], [1.6, G0 + 1.6], [1.65, G0 + 1.72], [1.5, G0 + 1.72], [1.45, G0 + 1.6], [1.68, G0 + 1.1], [1.55, G0 + 0.55], [1.1, G0 + 0.16], [0, G0 + 0.16]];
const MILK: P = [[0, G0 + 0.15], [1.71, G0 + 0.15], [1.77, G0 + 1.1], [0, G0 + 1.1]];
const SPIRAL_TURNS = 9;

function spiralCurve() {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 600; i++) {
    const u = i / 600;
    const a = u * Math.PI * 2 * SPIRAL_TURNS;
    const r = 0.35 + 1.55 * u;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  return new THREE.CatmullRomCurve3(pts);
}

/** One magnetic field loop in the xz-plane rotated around y. */
function loopGeo(r: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(new THREE.Vector3(r + r * Math.cos(a) * 0.9, 1.0 * r * Math.sin(a) + 0.0, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.025, 6, true);
}

const World: React.FC = () => {
  const t = useT();
  const st = iState(t);

  const M = useMemo(() => ({
    body: std('#2a2e35', 0.3, 0.45),
    bodyF: std('#2a2e35', 0.3, 0.45, {transparent: true}),
    glass: std('#0b0d10', 0, 0.06, {clearcoat: 1, clearcoatRoughness: 0.02, transparent: true}),
    print: new THREE.MeshBasicMaterial({color: '#c8ccd2', transparent: true, opacity: 0.6}),
    panel: std('#14161a', 0, 0.2, {clearcoat: 1}),
    btn: new THREE.MeshBasicMaterial({color: new THREE.Color('#ff5a2a').multiplyScalar(1.4), toneMapped: false}),
    coil: std('#c8743a', 1, 0.3, {envMapIntensity: 2}),
    ferrite: std('#3a3d42', 0.2, 0.7),
    pan: std('#7d8590', 0.9, 0.35, {envMapIntensity: 1.3}),
    panCut: std('#5d646c', 0.8, 0.45),
    clay: std('#b5562e', 0, 0.85),
    clayCut: std('#8e3f1f', 0, 0.9),
    handle: std('#1a1c20', 0, 0.5),
    milk: std('#d9d2bf', 0, 0.55, {envMapIntensity: 0.5}),
    field: new THREE.MeshBasicMaterial({color: new THREE.Color('#5aa8ff').multiplyScalar(2), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}),
    eddy: new THREE.PointsMaterial({map: puffTexture(), size: 0.1, color: new THREE.Color('#ffd24a').multiplyScalar(2.2), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}),
    cur: new THREE.PointsMaterial({map: puffTexture(), size: 0.11, color: new THREE.Color('#5dff9a').multiplyScalar(2), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}),
    steam: new THREE.PointsMaterial({map: puffTexture(), size: 0.8, color: '#f2f6ff', transparent: true, depthWrite: false}),
    bubble: new THREE.PointsMaterial({map: puffTexture(), size: 0.12, color: '#ffffff', transparent: true, depthWrite: false}),
    warm: new THREE.MeshBasicMaterial({color: new THREE.Color('#ff5a1a').multiplyScalar(1.5), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}),
  }), []);

  const G = useMemo(() => {
    const curve = spiralCurve();
    return {
      curve,
      spiral: new THREE.TubeGeometry(curve, 1200, 0.06, 6, false),
      box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 48), disc: new THREE.CircleGeometry(1, 48),
      loops: [0.55, 0.95, 1.4].map(loopGeo),
      ring: new THREE.RingGeometry(0.98, 1, 64),
    };
  }, []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const ac = Math.sin(t * 2 * Math.PI * 1.6); // visualised (slowed) alternation
  M.coil.emissive.set(ac > 0 ? '#ff9a3a' : '#3ab8ff');
  M.coil.emissiveIntensity = st.current * 0.5 * Math.abs(ac) + st.hiCoil * (0.3 + 0.5 * pulse);
  M.bodyF.opacity = st.front; M.bodyF.depthWrite = st.front > 0.98;
  M.glass.opacity = lerp(0.35, 0.97, st.front);
  M.glass.emissive.set('#36c6ff'); M.glass.emissiveIntensity = st.hiGlass * (0.15 + 0.25 * pulse);
  M.pan.emissive.set('#ff4a12'); M.pan.emissiveIntensity = st.heat * 0.06 * (st.clay ? 0 : 1) + st.hiBase * 0.3 * pulse;
  M.panCut.emissive.set('#ff4a12'); M.panCut.emissiveIntensity = st.heat * 1.6;
  M.field.opacity = st.field * (0.35 + 0.4 * Math.abs(ac));
  M.eddy.opacity = st.eddy * (st.clay ? 0 : 1);
  M.cur.opacity = st.current;
  M.steam.opacity = 0.32 * st.steam;
  M.bubble.opacity = 0.9 * st.boil;
  M.warm.opacity = st.glassWarm * 0.6 + st.heat * 0.15 * (st.clay ? 0 : 1);

  const P = useMemo(() => ({cur: pointsGeo(90), eddy: pointsGeo(160), steam: pointsGeo(50), bub: pointsGeo(80)}), []);
  {
    // current along the spiral, direction flips with AC
    const a = P.cur.getAttribute('position') as THREE.BufferAttribute;
    const phase = -Math.cos(t * 2 * Math.PI * 1.6) * 0.04; // integrates the alternating velocity
    const v = new THREE.Vector3();
    for (let i = 0; i < 90; i++) {
      const u = (((i / 90 + phase) % 1) + 1) % 1;
      G.curve.getPointAt(u, v);
      a.setXYZ(i, v.x, 0.42, v.z);
    }
    a.needsUpdate = true;
    // eddy currents: circles in the pan base
    const e = P.eddy.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 160; i++) {
      const ring = i % 4;
      const r = 0.4 + ring * 0.38;
      const ang = (i / 160) * Math.PI * 2 * 4 + t * (2.2 - ring * 0.3) * Math.sign(ac || 1);
      e.setXYZ(i, Math.cos(ang) * r + st.panX, G0 + 0.08, Math.sin(ang) * r);
    }
    e.needsUpdate = true;
    const s = P.steam.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 50; i++) {
      const ph = (t * 0.3 + random('s' + i)) % 1;
      s.setXYZ(i, (random('sx' + i) - 0.5) * 2.4 + Math.sin(ph * 5 + i) * 0.3 + st.panX, G0 + 1.4 + ph * 3.2, (random('sz' + i) - 0.5) * 2.4);
    }
    s.needsUpdate = true;
    const b = P.bub.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 80; i++) {
      const ph = (t * 0.8 + random('b' + i)) % 1;
      const r = Math.sqrt(random('br' + i)) * 1.6;
      const ang = random('ba' + i) * 6.28;
      b.setXYZ(i, Math.cos(ang) * r + st.panX, G0 + 0.2 + ph * 0.9, Math.sin(ang) * r);
    }
    b.needsUpdate = true;
  }

  const loopSpin = [0, 1, 2, 3, 4, 5].map((k) => (k / 6) * Math.PI * 2);
  const fieldScale = 0.85 + 0.15 * Math.abs(ac);

  return (
    <>
      <Lights size={9} />
      <Floor y={-0.01} />
      {/* stove body: back half + fading front half */}
      <mesh geometry={G.box} material={M.body} position={[0, 0.3, -1.4]} scale={[5.2, 0.6, 2.8]} receiveShadow castShadow />
      {st.front > 0.01 && <mesh geometry={G.box} material={M.bodyF} position={[0, 0.3, 1.4]} scale={[5.2, 0.6, 2.8]} receiveShadow />}
      <mesh geometry={G.box} material={M.panel} position={[0, 0.3, 2.81]} scale={[2.4, 0.36, 0.02]} visible={st.front > 0.5} />
      <mesh geometry={G.box} material={M.btn} position={[0.8, 0.3, 2.83]} scale={[0.14, 0.14, 0.01]} visible={st.front > 0.5} />
      <mesh geometry={G.box} material={M.glass} position={[0, GLASS_Y - 0.01, 0]} scale={[5.3, 0.04, 5.6]} />
      <mesh geometry={G.ring} material={M.print} position={[0, GLASS_Y + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={2.0} />
      <mesh geometry={G.disc} material={M.warm} position={[st.panX, GLASS_Y + 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={1.8} />
      {/* coil + ferrite bars */}
      <mesh geometry={G.spiral} material={M.coil} position={[0, 0.42, 0]} />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <mesh key={k} geometry={G.box} material={M.ferrite} position={[Math.cos((k / 6) * Math.PI * 2) * 1.1, 0.32, Math.sin((k / 6) * Math.PI * 2) * 1.1]} rotation={[0, -(k / 6) * Math.PI * 2, 0]} scale={[1.5, 0.08, 0.22]} />
      ))}
      <points geometry={P.cur} material={M.cur} visible={st.current > 0.01 && st.front < 0.6} />
      {/* field loops */}
      {st.field > 0.01 && loopSpin.map((rot, k) => (
        <group key={k} position={[0, 0.42, 0]} rotation={[0, rot, 0]} scale={[1, fieldScale, 1]}>
          {G.loops.map((g, j) => <mesh key={j} geometry={g} material={M.field} />)}
        </group>
      ))}
      {/* pan or clay pot */}
      <group position={[st.panX, 0, 0]}>
        {st.clay ? (
          <Revolved profile={CLAY} mat={M.clay} capMat={M.clayCut} front={st.panFront} />
        ) : (
          <>
            <Revolved profile={PAN} mat={M.pan} capMat={M.panCut} front={st.panFront} />
            <mesh geometry={G.box} material={M.handle} position={[3.0, G0 + 1.3, 0]} scale={[2.2, 0.16, 0.3]} castShadow />
          </>
        )}
        <Revolved profile={MILK} mat={M.milk} front={st.clay ? 1 : st.panFront} />
      </group>
      <points geometry={P.eddy} material={M.eddy} visible={st.eddy > 0.01} />
      <points geometry={P.bub} material={M.bubble} visible={st.boil > 0.01 && st.panFront < 0.5} />
      <points geometry={P.steam} material={M.steam} visible={st.steam > 0.01} />
      {st.heat > 0.05 && !st.clay && <pointLight position={[st.panX, G0 + 0.3, 0]} color="#ff6a2a" intensity={st.heat * 10} distance={4} />}
      <Post />
    </>
  );
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const InductionScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
