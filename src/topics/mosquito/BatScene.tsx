import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo, glowMat} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {zState, camAt, HEAD_C, HEAD_A, HEAD_B, HIT} from './state';

type P = [number, number][];
const HANDLE: P = [[0, 0], [0.5, 0], [0.58, 0.15], [0.58, 5.9], [0.42, 6.5], [0.3, 6.95], [0.22, 6.95], [0.34, 6.5], [0.5, 5.9], [0.5, 0.15], [0.45, 0.08], [0, 0.08]];
const BATT: P = [[0, 0.4], [0.34, 0.4], [0.36, 0.45], [0.36, 2.55], [0.34, 2.6], [0.12, 2.6], [0.12, 2.66], [0, 2.66]];
const CAP: P = [[0, 5.35], [0.2, 5.35], [0.2, 5.95], [0.17, 6.0], [0, 6.0]];
const BOBBIN: P = [[0.08, 4.72], [0.3, 4.72], [0.3, 4.76], [0.13, 4.76], [0.13, 5.24], [0.3, 5.24], [0.3, 5.28], [0.08, 5.28]];
const MESH_Z = 0.16;

function ellipseTube() {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    pts.push(new THREE.Vector3(HEAD_A * Math.cos(a), HEAD_B * Math.sin(a), 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 256, 0.2, 12, true);
}

function arcGeo(seed: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const j = i === 0 || i === 8 ? 0 : 0.06;
    pts.push(new THREE.Vector3((random('ax' + seed + i) - 0.5) * j, (random('ay' + seed + i) - 0.5) * j, -MESH_Z + u * MESH_Z));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 5, false);
}

const World: React.FC = () => {
  const t = useT();
  const st = zState(t);

  const M = useMemo(() => ({
    shell: std('#f2a81d', 0, 0.35, {clearcoat: 0.8, clearcoatRoughness: 0.15}),
    shellCut: std('#c0c6cc', 0, 0.5),
    frame: std('#f2a81d', 0, 0.35, {clearcoat: 0.8}),
    outer: std('#d0d6dc', 1, 0.3, {envMapIntensity: 1.6}),
    mid: std('#d08a4a', 1, 0.3, {envMapIntensity: 1.6}),
    batt: std('#2f9e5a', 0.2, 0.35, {clearcoat: 1}),
    battCut: std('#a5acb3', 0.8, 0.4),
    board: std('#1f6b3a', 0, 0.5),
    chip: std('#15171b', 0, 0.4),
    copper: std('#c8743a', 1, 0.28, {envMapIntensity: 2}),
    bobbin: std('#e8e4da', 0, 0.6),
    cap: std('#2d5fd6', 0.1, 0.3, {clearcoat: 1}),
    capCut: std('#9fb6e8', 0, 0.4),
    led: glowMat('#ff3030', 3),
    button: std('#d9342b', 0, 0.4),
    wire: std('#b0262a', 0, 0.5),
    bug: std('#2a2622', 0, 0.55),
    wing: new THREE.MeshPhysicalMaterial({color: '#d8e8ff', transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false, iridescence: 1}),
    arc: glowMat('#bfe6ff', 4),
    flash: new THREE.SpriteMaterial({map: puffTexture(), color: new THREE.Color('#9fd8ff').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
    pulse: new THREE.PointsMaterial({map: puffTexture(), size: 0.12, color: new THREE.Color('#5dff9a').multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
    hv: new THREE.PointsMaterial({map: puffTexture(), size: 0.1, color: new THREE.Color('#6fd6ff').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
  }), []);

  const G = useMemo(() => ({
    frame: ellipseTube(), cyl: new THREE.CylinderGeometry(1, 1, 1, 16), box: new THREE.BoxGeometry(1, 1, 1),
    torus: new THREE.TorusGeometry(1, 0.08, 6, 32), sphere: new THREE.SphereGeometry(1, 16, 12),
    arcs: [0, 1, 2, 3].map(arcGeo), circle: new THREE.CircleGeometry(1, 24),
  }), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  const setHi = (m: THREE.MeshPhysicalMaterial, k: number, c = cy) => { m.emissive.copy(c); m.emissiveIntensity = k * (0.3 + 0.5 * pulse); };
  setHi(M.batt, st.hiBatt);
  setHi(M.chip, st.hiOsc);
  setHi(M.copper, st.hiTr, new THREE.Color('#ff9a3a'));
  M.cap.emissive.copy(cy); M.cap.emissiveIntensity = Math.max(st.hiCap * 0.3 * pulse, st.cap * 0.6 * (0.7 + 0.3 * Math.sin(t * 9)));
  M.capCut.emissive.copy(cy); M.capCut.emissiveIntensity = st.cap * 0.9;
  setHi(M.mid, Math.max(st.hiMid, st.warn), new THREE.Color(st.warn > 0.1 ? '#ff4040' : '#ff9a3a'));
  setHi(M.outer, st.hiOuter);
  const oscOn = st.osc > 0.1 && Math.sin(t * 22) > 0 ? 1 : 0;
  M.led.opacity = st.osc * (0.3 + 0.7 * oscOn);

  /* grids */
  const grids = useMemo(() => {
    const outer = new THREE.InstancedMesh(G.cyl, M.outer, 2 * 24);
    const mid = new THREE.InstancedMesh(G.cyl, M.mid, 30);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const z of [-MESH_Z, MESH_Z]) for (let k = 0; k < 24; k++) {
      const x = -HEAD_A + (k + 0.5) * (2 * HEAD_A / 24);
      const h = 2 * HEAD_B * Math.sqrt(Math.max(0, 1 - (x / HEAD_A) ** 2));
      m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(0.018, h, 0.018));
      outer.setMatrixAt(n++, m);
    }
    for (let k = 0; k < 30; k++) {
      const y = -HEAD_B + (k + 0.5) * (2 * HEAD_B / 30);
      const w = 2 * HEAD_A * Math.sqrt(Math.max(0, 1 - (y / HEAD_B) ** 2));
      m.compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), new THREE.Vector3(0.018, w, 0.018));
      mid.setMatrixAt(k, m);
    }
    return {outer, mid};
  }, [G, M]);

  /* current pulses: battery -> board -> transformer -> cap -> head */
  const P = useMemo(() => ({lv: pointsGeo(30), hv: pointsGeo(40)}), []);
  {
    const a = P.lv.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 30; i++) {
      const ph = (t * 0.6 + i / 30) % 1;
      // up the right side of the battery into the board
      a.setXYZ(i, 0.42, 0.6 + ph * 4.1, 0.05);
    }
    a.needsUpdate = true;
    M.pulse.opacity = st.batt * (st.osc > 0.5 ? 0.3 + 0.7 * oscOn : 1);
    const h = P.hv.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      const ph = (t * 0.9 + i / 40) % 1;
      const y = 5.25 + ph * 1.6;
      h.setXYZ(i, -0.16 + (random('hx' + i) - 0.5) * 0.04, y, 0.05);
    }
    h.needsUpdate = true;
    M.hv.opacity = st.trans;
  }

  /* windings */
  const windings = useMemo(() => {
    const list: {y: number; r: number; tube: number}[] = [];
    for (let i = 0; i < 4; i++) list.push({y: 4.8 + i * 0.05, r: 0.16, tube: 0.025});
    for (let i = 0; i < 22; i++) list.push({y: 5.0 + i * 0.011, r: 0.2 + (i % 3) * 0.02, tube: 0.008});
    return list;
  }, []);

  /* mosquito */
  const flap = Math.sin(t * 90) * 0.6;
  const bugCol = new THREE.Color('#2a2622').lerp(new THREE.Color('#050505'), st.bugDead);
  M.bug.color.copy(bugCol);

  return (
    <>
      <Lights size={10} />
      <Floor y={-0.01} />
      {/* handle */}
      <Revolved profile={HANDLE} mat={M.shell} capMat={M.shellCut} front={st.front} />
      <mesh geometry={G.box} material={M.button} position={[0, 4.2, 0.58]} scale={[0.3, 0.45, 0.12]} />
      <Revolved profile={BATT} mat={M.batt} capMat={M.battCut} front={0} />
      <mesh geometry={G.box} material={M.board} position={[0, 3.7, -0.12]} scale={[0.75, 1.8, 0.05]} />
      <mesh geometry={G.box} material={M.chip} position={[-0.15, 3.4, -0.06]} scale={[0.22, 0.28, 0.1]} />
      <mesh geometry={G.box} material={M.chip} position={[0.15, 3.0, -0.07]} scale={[0.12, 0.16, 0.06]} />
      <mesh geometry={G.sphere} material={M.led} position={[0.22, 4.0, -0.05]} scale={0.05} />
      <Revolved profile={BOBBIN} mat={M.bobbin} front={0} />
      {windings.map((w, i) => <mesh key={i} geometry={G.torus} material={M.copper} position={[0, w.y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[w.r, w.r, w.tube / 0.08]} />)}
      <Revolved profile={CAP} mat={M.cap} capMat={M.capCut} front={0} />
      {/* wires up the neck */}
      <mesh geometry={G.cyl} material={M.wire} position={[0.1, 6.3, 0]} scale={[0.03, 1.4, 0.03]} />
      <mesh geometry={G.cyl} material={M.outer} position={[-0.1, 6.3, 0]} scale={[0.03, 1.4, 0.03]} />
      <points geometry={P.lv} material={M.pulse} visible={st.batt > 0.01} />
      <points geometry={P.hv} material={M.hv} visible={st.trans > 0.01} />

      {/* head */}
      <group position={HEAD_C}>
        <mesh geometry={G.frame} material={M.frame} castShadow />
        <primitive object={grids.outer} />
        <primitive object={grids.mid} />
      </group>

      {/* mosquito */}
      {st.bugVis > 0 && (
        <group position={st.bug} rotation={[0.3 + st.bugRot, -0.6, 0.2 + st.bugRot * 0.5]} scale={0.55}>
          <mesh geometry={G.sphere} material={M.bug} position={[0, 0, 0]} scale={[0.14, 0.12, 0.12]} />
          <mesh geometry={G.sphere} material={M.bug} position={[-0.32, -0.05, 0]} scale={[0.3, 0.08, 0.08]} rotation={[0, 0, 0.15]} />
          <mesh geometry={G.sphere} material={M.bug} position={[0.17, 0.02, 0]} scale={0.07} />
          <mesh geometry={G.cyl} material={M.bug} position={[0.32, -0.02, 0]} rotation={[0, 0, Math.PI / 2 + 0.2]} scale={[0.008, 0.28, 0.008]} />
          {[-1, 1].map((s) => [0.08, 0, -0.08].map((x, k) => (
            <mesh key={s + '' + k} geometry={G.cyl} material={M.bug} position={[x, -0.18, s * 0.14]} rotation={[s * 0.7, 0, (k - 1) * 0.4]} scale={[0.006, 0.42, 0.006]} />
          )))}
          {[-1, 1].map((s) => (
            <mesh key={'w' + s} geometry={G.circle} material={M.wing} position={[-0.12, 0.1, s * 0.2]} rotation={[Math.PI / 2 + s * (0.4 + flap * (1 - st.bugDead)), 0, 0.2]} scale={[0.32, 0.09, 1]} />
          ))}
        </group>
      )}
      {st.zap > 0.01 && (
        <>
          {G.arcs.map((g, i) => (
            <mesh key={i} geometry={g} material={M.arc} position={[HIT[0] + (i - 1.5) * 0.06, HIT[1] + Math.sin(t * 50 + i) * 0.05, 0]} scale={[1, 1, 1]} visible={Math.sin(t * 60 + i * 2) > -0.3} />
          ))}
          <sprite material={M.flash} position={HIT} scale={[2.2 * st.zap, 2.2 * st.zap, 1]} />
          <pointLight position={HIT} intensity={40 * st.zap} color="#9fd8ff" distance={8} />
        </>
      )}
      <Post />
    </>
  );
};

export const BatScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
