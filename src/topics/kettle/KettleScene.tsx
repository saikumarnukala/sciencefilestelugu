import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo, glowMat} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {kState, camAt, DISC, WATER_Y} from './state';

type P = [number, number][];
const BODY: P = [[0, 0.55], [2.15, 0.55], [2.3, 0.8], [2.3, 4.6], [2.05, 6.3], [1.75, 6.75], [1.6, 6.75], [1.9, 6.3], [2.15, 4.6], [2.15, 0.9], [2.0, 0.75], [0, 0.75]];
const LID: P = [[0, 6.95], [1.25, 6.95], [1.62, 6.7], [1.55, 6.62], [1.2, 6.85], [0, 6.85]];
const KNOB: P = [[0, 6.9], [0.35, 6.9], [0.42, 7.1], [0.3, 7.25], [0, 7.28]];
const BASE: P = [[0, 0], [2.45, 0], [2.55, 0.12], [2.45, 0.5], [0, 0.5]];
const WATER: P = [[0, 0.76], [2.14, 0.76], [2.14, 4.6], [2.05, WATER_Y], [0, WATER_Y]];
const TUBE_X0 = -1.85, TUBE_X1 = DISC[0] + 0.12;

function spiralGeo() {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 400; i++) {
    const u = i / 400;
    const a = u * Math.PI * 2 * 4.5;
    const r = 0.3 + 1.5 * u;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.08, 8, false);
}

function domeGeo(R: number, h: number) {
  // spherical cap facing +y, radius R, rise h
  const rs = (R * R + h * h) / (2 * h);
  const theta = Math.asin(R / rs);
  const g = new THREE.SphereGeometry(rs, 32, 8, 0, Math.PI * 2, 0, theta);
  g.translate(0, -(rs - h), 0);
  return g;
}

const World: React.FC = () => {
  const t = useT();
  const st = kState(t);

  const M = useMemo(() => ({
    steel: std('#d9dee3', 1, 0.18, {envMapIntensity: 1.8}),
    steelCut: std('#9aa3ab', 0.7, 0.4),
    plastic: std('#1d2229', 0, 0.35, {clearcoat: 0.8}),
    housing: std('#1d2229', 0, 0.35, {clearcoat: 0.8, transparent: true}),
    switch: std('#e23b2e', 0, 0.35, {clearcoat: 1}),
    lamp: glowMat('#3cc2ff', 3),
    coil: std('#5a3a2a', 0.8, 0.4),
    plate: std('#8a9098', 1, 0.35),
    water: std('#5fb8ff', 0, 0.05, {transmission: 0.85, thickness: 1.2, transparent: true, opacity: 0.55, ior: 1.33, depthWrite: false}),
    tube: std('#d0d6dc', 0.2, 0.15, {transparent: true, opacity: 0.45, transmission: 0.5, depthWrite: false}),
    discA: std('#c8743a', 1, 0.25, {envMapIntensity: 2}),
    discB: std('#c9ced4', 1, 0.25, {envMapIntensity: 2}),
    rod: std('#e8e8e8', 0, 0.5),
    bubble: new THREE.PointsMaterial({map: puffTexture(), size: 0.16, color: '#ffffff', transparent: true, depthWrite: false, opacity: 0.85}),
    steam: new THREE.PointsMaterial({map: puffTexture(), size: 0.7, color: '#eef6ff', transparent: true, depthWrite: false, opacity: 0.35}),
    tsteam: new THREE.PointsMaterial({map: puffTexture(), size: 0.18, color: new THREE.Color('#ffd0a0').multiplyScalar(1.4), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}),
  }), []);
  const G = useMemo(() => ({spiral: spiralGeo(), dome: domeGeo(0.32, 0.07), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 24), torus: new THREE.TorusGeometry(1, 0.14, 12, 32, Math.PI)}), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.coil.emissive.set('#ff4a12'); M.coil.emissiveIntensity = st.glow * (2.2 + 0.3 * Math.sin(t * 5)) + st.hiCoil * 0.5 * pulse;
  M.plate.emissive.set('#ff5a1a'); M.plate.emissiveIntensity = st.glow * 0.25;
  M.tube.emissive.copy(cy); M.tube.emissiveIntensity = st.hiTube * (0.4 + 0.6 * pulse);
  M.discA.emissive.set('#ff8a3a'); M.discA.emissiveIntensity = st.hiDisc * (0.15 + 0.35 * pulse);
  M.discB.emissive.copy(cy); M.discB.emissiveIntensity = st.hiDisc * (0.15 + 0.35 * pulse);
  M.switch.emissive.set('#ff3020'); M.switch.emissiveIntensity = st.hiSwitch * (0.4 + 0.6 * pulse);
  M.lamp.opacity = st.power;
  M.housing.opacity = lerp(0.18, 1, st.front);
  M.housing.depthWrite = st.front > 0.98;

  /* particles */
  const P = useMemo(() => ({bub: pointsGeo(220), steam: pointsGeo(60), tube: pointsGeo(40)}), []);
  {
    const a = P.bub.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 220; i++) {
      const ph = (t * (0.5 + random('bs' + i) * 0.5) + random('b' + i)) % 1;
      const r = Math.sqrt(random('br' + i)) * 1.9;
      const ang = random('ba' + i) * 6.28 + ph;
      a.setXYZ(i, Math.cos(ang) * r, 0.9 + ph * (WATER_Y - 1.0), Math.sin(ang) * r);
    }
    a.needsUpdate = true;
    M.bubble.opacity = 0.85 * st.bubbles;
    const s = P.steam.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 60; i++) {
      const ph = (t * 0.35 + random('s' + i)) % 1;
      const fromSpout = i % 2 === 0;
      const x0 = fromSpout ? 2.4 : (random('sx' + i) - 0.5) * 0.8;
      const y0 = fromSpout ? 6.4 : 7.2;
      s.setXYZ(i, x0 + ph * (fromSpout ? 1.2 : 0.4) + Math.sin(ph * 6 + i) * 0.3, y0 + ph * 3.2, (random('sz' + i) - 0.5) * 0.8);
    }
    s.needsUpdate = true;
    M.steam.opacity = 0.3 * st.steam;
    const tb = P.tube.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      const ph = (t * 0.7 + i / 40) % 1;
      tb.setXYZ(i, lerp(TUBE_X0 + 0.4, TUBE_X1 + 0.1, ph), DISC[1] + (random('ty' + i) - 0.5) * 0.12, (random('tz' + i) - 0.5) * 0.12);
    }
    tb.needsUpdate = true;
    M.tsteam.opacity = st.tubeSteam;
  }

  /* bimetal disc: axis along +x, dome faces the tube (+x) until it snaps */
  const domeSign = 1 - 2 * st.snap; // 1 -> -1
  const sep = 0.22 * st.layers;
  const rodX = DISC[0] - 0.12 - 0.12 * st.snap;
  const switchRot = lerp(0.0, 0.35, st.switchUp);

  return (
    <>
      <Lights size={10} />
      <Floor y={-0.01} />
      <Revolved profile={BASE} mat={M.plastic} capMat={M.plastic} front={1} />
      <Revolved profile={BODY} mat={M.steel} capMat={M.steelCut} front={st.front} />
      <Revolved profile={LID} mat={M.plastic} capMat={M.plastic} front={st.front} />
      <Revolved profile={KNOB} mat={M.plastic} capMat={M.plastic} front={1} />
      <Revolved profile={WATER} mat={M.water} front={0} />
      {/* spout */}
      <mesh geometry={G.cyl} material={M.steel} position={[2.25, 6.15, 0]} rotation={[0, 0, -0.9]} scale={[0.32, 0.9, 0.32]} />
      {/* concealed element */}
      <mesh geometry={G.cyl} material={M.plate} position={[0, 0.7, 0]} scale={[2.1, 0.06, 2.1]} />
      <mesh geometry={G.spiral} material={M.coil} position={[0, 0.6, 0]} />
      {st.glow > 0.05 && <pointLight position={[0, 1.2, 0]} color="#ff6a2a" intensity={st.glow * 18} distance={6} />}
      {/* handle */}
      <mesh geometry={G.box} material={M.plastic} position={[-3.3, 3.6, 0]} scale={[0.45, 5.6, 0.55]} castShadow />
      <mesh geometry={G.box} material={M.plastic} position={[-2.75, 1.0, 0]} scale={[1.2, 0.45, 0.55]} castShadow />
      <mesh geometry={G.box} material={M.housing} position={[-2.65, 6.55, 0]} scale={[1.6, 0.75, 0.7]} />
      <mesh geometry={G.box} material={M.lamp} position={[-3.3, 1.6, 0.29]} scale={[0.18, 0.5, 0.02]} />
      {/* switch lever on top */}
      <group position={[-3.15, 6.95, 0]} rotation={[0, 0, switchRot]}>
        <mesh geometry={G.box} material={M.switch} position={[0.15, 0.08, 0]} scale={[0.6, 0.16, 0.36]} />
      </group>
      {/* steam tube */}
      <mesh geometry={G.cyl} material={M.tube} position={[(TUBE_X0 + TUBE_X1) / 2, DISC[1], 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.12, TUBE_X0 - TUBE_X1, 0.12]} />
      <points geometry={P.tube} material={M.tsteam} visible={st.tubeSteam > 0.01} />
      {/* bimetal disc */}
      <group position={DISC} rotation={[0, 0, -Math.PI / 2]}>
        <group scale={[1, domeSign, 1]}>
          <mesh geometry={G.dome} material={M.discA} position={[0, sep, 0]} />
          <mesh geometry={G.dome} material={M.discB} position={[0, -0.025 - sep, 0]} />
        </group>
      </group>
      {/* push rod from disc up to the switch */}
      <mesh geometry={G.cyl} material={M.rod} position={[rodX, DISC[1] + 0.25, 0]} scale={[0.04, 0.5, 0.04]} />
      {/* bubbles & steam */}
      <points geometry={P.bub} material={M.bubble} visible={st.bubbles > 0.01} />
      <points geometry={P.steam} material={M.steam} visible={st.steam > 0.01} />
      <Post />
    </>
  );
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const KettleScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
