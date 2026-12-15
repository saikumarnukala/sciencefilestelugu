import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo} from '../../common/Stage';
import {Flame} from '../../common/Flame';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {woodTexture} from '../pinlock/materials';
import {mState, camAt, BOX, STRIP_Z, headToWorld} from './state';

type P = [number, number][];
// match head: ellipsoid around the head centre, stick enters from +y
const HEAD: P = (() => {
  const pts: P = [];
  for (let i = 0; i <= 20; i++) {
    const a = -Math.PI / 2 + (i / 20) * Math.PI;
    pts.push([Math.max(0.0001, 0.17 * Math.cos(a)), 0.27 * Math.sin(a)]);
  }
  return pts.map(([r, y]) => [r, y] as [number, number]).concat([[0, 0.27], [0, -0.27]]);
})();
const STICK_L = 4.2;

/* positions of the three chemicals inside the head (head-local, back half) */
const CHEM = new Array(54).fill(0).map((_, i) => {
  const kind = i % 3; // 0 KClO3, 1 sulfur, 2 glass
  let x = 0, y = 0;
  for (let k = 0; k < 20; k++) {
    x = (random('cx' + i + k) * 2 - 1) * 0.15;
    y = (random('cy' + i + k) * 2 - 1) * 0.24;
    if ((x / 0.15) ** 2 + (y / 0.24) ** 2 < 0.85) break;
  }
  return {kind, x, y, z: 0.006 + random('cz' + i) * 0.008, s: 0.016 + random('cs' + i) * 0.01};
});

const World: React.FC = () => {
  const t = useT();
  const st = mState(t);

  const M = useMemo(() => {
    const wood = woodTexture(11);
    return {
      sleeve: std('#f3d27a', 0, 0.55),
      label: std('#d23c2a', 0, 0.45, {clearcoat: 0.4}),
      tray: std('#e8d6b0', 0, 0.8, {map: wood}),
      strip: std('#5a2a22', 0, 0.95),
      stick: std('#e9c99a', 0, 0.65, {map: wood, clearcoat: 0, clearcoatRoughness: 0.3}),
      head: std('#8a1d14', 0, 0.55, {clearcoat: 0.6}),
      headCut: std('#6e1a12', 0, 0.8),
      boxHead: std('#7a1a12', 0, 0.55),
      chem: new THREE.MeshStandardMaterial({roughness: 0.35, metalness: 0.1}),
      speck: new THREE.MeshStandardMaterial({roughness: 0.3, metalness: 0.2}),
      glow: new THREE.SpriteMaterial({map: puffTexture(), color: new THREE.Color('#ff7a2a').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      spark: new THREE.PointsMaterial({map: puffTexture(), size: 0.12, color: new THREE.Color('#fff2c0').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      o2: new THREE.PointsMaterial({map: puffTexture(), size: 0.07, color: new THREE.Color('#5fe0ff').multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
      smoke: new THREE.PointsMaterial({map: puffTexture(), size: 0.9, color: '#cfcfcf', transparent: true, depthWrite: false, opacity: 0.12}),
    };
  }, []);

  const G = useMemo(() => ({
    stick: new THREE.BoxGeometry(0.13, STICK_L, 0.13),
    cube: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 10, 8),
    tet: new THREE.TetrahedronGeometry(1),
    boxStick: new THREE.BoxGeometry(4.2, 0.12, 0.12),
    boxHead: new THREE.SphereGeometry(1, 12, 10),
  }), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.strip.emissive.copy(cy); M.strip.emissiveIntensity = st.hiStrip * (0.15 + 0.25 * pulse);
  M.headCut.emissive.copy(new THREE.Color('#ff7a2a')); M.headCut.emissiveIntensity = 0.15 * st.heat + 0.6 * st.sulfurGlow;
  M.head.emissive.copy(st.hiHead > 0.5 && st.heat < 0.1 ? cy : new THREE.Color('#ff5a1a'));
  M.head.emissiveIntensity = Math.max(st.hiHead * 0.25 * pulse, 0.8 * st.heat * (0.7 + 0.3 * Math.sin(t * 30)));
  M.stick.emissive.copy(new THREE.Color('#ffe7a8')); M.stick.emissiveIntensity = st.waxHi * (0.08 + 0.12 * pulse);
  M.stick.clearcoat = 0.2 + 0.8 * st.waxHi;

  /* chemicals inside the head */
  const chem = useMemo(() => {
    const geo = G.cube;
    const im = new THREE.InstancedMesh(geo, M.chem, CHEM.length);
    const m = new THREE.Matrix4();
    const cols = [new THREE.Color('#f4f6ff'), new THREE.Color('#ffd42a'), new THREE.Color('#9fd8e8')];
    CHEM.forEach((c, i) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(random('r1' + i) * 3, random('r2' + i) * 3, 0));
      const sc = c.kind === 1 ? c.s * 0.9 : c.s;
      m.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(sc, sc * (c.kind === 2 ? 0.4 : 1), 0.004));
      im.setMatrixAt(i, m);
      im.setColorAt(i, cols[c.kind]);
    });
    return im;
  }, [G, M]);
  {
    const yel = new THREE.Color('#ffd42a'), hot = new THREE.Color('#ffffff');
    CHEM.forEach((c, i) => {
      if (c.kind === 1) chem.setColorAt(i, yel.clone().lerp(hot, st.sulfurGlow * (0.5 + 0.5 * Math.sin(t * 20 + i))));
    });
    if (chem.instanceColor) chem.instanceColor.needsUpdate = true;
    M.chem.emissive.copy(new THREE.Color('#ffb020'));
    M.chem.emissiveIntensity = 0.6 * st.sulfurGlow;
  }

  /* striker strip specks: red phosphorus + glass */
  const specks = useMemo(() => {
    const n = 900;
    const im = new THREE.InstancedMesh(G.sphere, M.speck, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const glass = random('g' + i) < 0.35;
      const s = glass ? 0.016 : 0.012 + random('ps' + i) * 0.01;
      m.compose(new THREE.Vector3(-2.35 + random('sx' + i) * 4.7, 0.22 + random('sy' + i) * 1.06, STRIP_Z + 0.004),
        new THREE.Quaternion(), new THREE.Vector3(s, s, s * 0.6));
      im.setMatrixAt(i, m);
      im.setColorAt(i, new THREE.Color(glass ? '#d8f0ff' : random('pc' + i) < 0.5 ? '#b3261e' : '#7a140f'));
    }
    return im;
  }, [G, M]);

  /* sparks, oxygen, smoke */
  const P = useMemo(() => ({spark: pointsGeo(60), o2: pointsGeo(60), smoke: pointsGeo(30)}), []);
  const hw = st.headPos;
  {
    const a = P.spark.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 60; i++) {
      const ph = (t * 1.6 + random('k' + i)) % 1;
      const dir = new THREE.Vector3(random('kx' + i) - 0.5, random('ky' + i) * 0.9, random('kz' + i) - 0.3).normalize();
      const d = ph * (0.3 + 0.5 * random('kd' + i));
      a.setXYZ(i, hw[0] + dir.x * d, hw[1] + dir.y * d - 0.4 * ph * ph, hw[2] + dir.z * d);
    }
    a.needsUpdate = true;
    M.spark.opacity = st.sparks;
    const o = P.o2.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 60; i++) {
      const c = CHEM[(i * 3) % CHEM.length];
      const ph = (t * 0.6 + random('o' + i)) % 1;
      const w = headToWorld(st, [c.x * (1 + ph * 1.8), c.y * (1 + ph * 1.2), 0.02 + ph * 0.05]);
      o.setXYZ(i, w[0], w[1] + ph * 0.1, w[2]);
    }
    o.needsUpdate = true;
    M.o2.opacity = st.o2;
    const sm = P.smoke.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 30; i++) {
      const ph = (t * 0.25 + random('m' + i)) % 1;
      sm.setXYZ(i, hw[0] + 0.3 * Math.sin(t + i) * ph, hw[1] + 0.9 + ph * 4, hw[2] - 0.2 + (random('mz' + i) - 0.5) * 0.4);
    }
    sm.needsUpdate = true;
    M.smoke.opacity = 0.1 * st.flame;
  }

  /* the other matches lying in the tray */
  const trayX = 1.4;
  const tray = useMemo(() => {
    const n = 14;
    const sticks = new THREE.InstancedMesh(G.boxStick, M.stick, n);
    const heads = new THREE.InstancedMesh(G.boxHead, M.boxHead, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const z = -1.4 + (i % 7) * 0.42 + (random('tz' + i) - 0.5) * 0.08;
      const y = 0.3 + Math.floor(i / 7) * 0.13;
      const flip = i % 2 ? 1 : -1;
      m.compose(new THREE.Vector3(0, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (random('ta' + i) - 0.5) * 0.04, 0)), new THREE.Vector3(1, 1, 1));
      sticks.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(flip * 2.12, y, z), new THREE.Quaternion(), new THREE.Vector3(0.24, 0.15, 0.15));
      heads.setMatrixAt(i, m);
    }
    return {sticks, heads};
  }, [G, M]);

  const fireWorld = headToWorld(st, [0, -0.15, 0]);

  return (
    <>
      <Lights size={8} warm={12} />
      <Floor />
      {/* sleeve: open at both x ends */}
      <group>
        <mesh material={M.label} position={[0, BOX.y - 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[BOX.x, 0.06, BOX.z]} />
        </mesh>
        <mesh material={M.sleeve} position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[BOX.x, 0.06, BOX.z]} />
        </mesh>
        <mesh material={M.sleeve} position={[0, BOX.y / 2, BOX.z / 2 - 0.03]} castShadow receiveShadow>
          <boxGeometry args={[BOX.x, BOX.y, 0.06]} />
        </mesh>
        <mesh material={M.sleeve} position={[0, BOX.y / 2, -BOX.z / 2 + 0.03]} castShadow receiveShadow>
          <boxGeometry args={[BOX.x, BOX.y, 0.06]} />
        </mesh>
        <mesh material={M.strip} position={[0, 0.75, STRIP_Z - 0.006]} receiveShadow>
          <boxGeometry args={[4.8, 1.12, 0.012]} />
        </mesh>
        <primitive object={specks} />
      </group>
      {/* tray slid out */}
      <group position={[trayX, 0.07, 0]}>
        <mesh material={M.tray} position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[BOX.x - 0.15, 0.04, BOX.z - 0.16]} />
        </mesh>
        <mesh material={M.tray} position={[(BOX.x - 0.15) / 2, 0.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.04, 1.2, BOX.z - 0.16]} />
        </mesh>
        <primitive object={tray.sticks} />
        <primitive object={tray.heads} />
      </group>

      {/* hero match */}
      <group position={st.headPos} rotation={st.rot}>
        <Revolved profile={HEAD} mat={M.head} capMat={M.headCut} front={st.front} />
        <primitive object={chem} visible={st.front < 0.98} />
        <mesh geometry={G.stick} material={M.stick} position={[0, 0.12 + STICK_L / 2, 0]} castShadow />
      </group>
      <Flame t={t} amount={st.flame} size={1.1} position={fireWorld} />
      <sprite material={M.glow} position={[hw[0], hw[1], hw[2] + 0.05]} scale={[0.9 * st.heat + 0.001, 0.9 * st.heat + 0.001, 1]} />
      <points geometry={P.spark} material={M.spark} visible={st.sparks > 0.01} />
      <points geometry={P.o2} material={M.o2} visible={st.o2 > 0.01} />
      <points geometry={P.smoke} material={M.smoke} visible={st.flame > 0.05} />
      <Post />
    </>
  );
};

export const MatchScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
