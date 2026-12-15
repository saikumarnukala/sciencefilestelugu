import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo, glowMat} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {rState, camAt, MC, S, CART} from './state';

type P = [number, number][];
const cart = (r: number, y0: number, y1: number): P => [[0, y0], [r * 0.85, y0], [r, y0 + 0.12], [r, y1 - 0.12], [r * 0.85, y1], [0.1, y1], [0.1, y1 + 0.15], [0, y1 + 0.15]];
const SED = cart(0.38, 2.1, 5.6);
const CARB = cart(0.38, 2.1, 5.6);
const RO = cart(0.5, 1.9, 5.7);
const GLASS: P = [[0, 0.02], [0.42, 0.02], [0.5, 1.15], [0.46, 1.15], [0.39, 0.08], [0, 0.08]];
const Z = 0.62; // flow particles in front of cartridges

const PATH: [number, number][] = [[-2.6, 5.95], [CART.sed, 5.95], [CART.sed, 2.0], [CART.carb, 2.0], [CART.carb, 5.95], [CART.pump, 5.95], [CART.pump, 1.0], [CART.ro, 1.0], [CART.ro, 5.95], [CART.uv, 5.95], [CART.uv, 1.5], [1.4, 1.5]];
function pathAt(u: number): [number, number] {
  const L: number[] = [0];
  for (let i = 1; i < PATH.length; i++) L.push(L[i - 1] + Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]));
  const d = u * L[L.length - 1];
  for (let i = 1; i < PATH.length; i++) if (d <= L[i]) {
    const k = (d - L[i - 1]) / (L[i] - L[i - 1]);
    return [PATH[i - 1][0] + (PATH[i][0] - PATH[i - 1][0]) * k, PATH[i - 1][1] + (PATH[i][1] - PATH[i - 1][1]) * k];
  }
  return PATH[PATH.length - 1];
}

/* micro world: membrane lattice at x=0, holes on a grid */
const HOLE = 0.5, BAR = 0.16, EXT = 3.2;
const HOLES: number[] = [];
for (let v = -EXT + HOLE / 2; v < EXT; v += HOLE) HOLES.push(v);

const Micro: React.FC<{t: number}> = ({t}) => {
  const st = rState(t);
  const M = useMemo(() => ({
    mem: std('#cfe6f5', 0, 0.35, {clearcoat: 0.6}),
    O: std('#3aa0ff', 0, 0.2, {clearcoat: 1, emissive: new THREE.Color('#0a3a7a'), emissiveIntensity: 0.5}),
    H: std('#f4f8ff', 0, 0.3),
    Na: std('#a46bff', 0.1, 0.3, {clearcoat: 1}),
    Cl: std('#4fd17a', 0.1, 0.3, {clearcoat: 1}),
    arrow: new THREE.MeshBasicMaterial({color: new THREE.Color('#ff9f43').multiplyScalar(1.5), toneMapped: false, transparent: true}),
  }), []);
  const G = useMemo(() => ({box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(1, 20, 14), cone: new THREE.ConeGeometry(1, 1, 24)}), []);

  const N_W = 140, N_S = 36;
  const I = useMemo(() => {
    const bars: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4();
    for (let k = 0; k <= HOLES.length; k++) {
      const v = -EXT + k * HOLE;
      bars.push(m.clone().compose(new THREE.Vector3(0, v, 0), new THREE.Quaternion(), new THREE.Vector3(0.5, BAR, 2 * EXT)));
      bars.push(m.clone().compose(new THREE.Vector3(0, 0, v), new THREE.Quaternion(), new THREE.Vector3(0.5, 2 * EXT, BAR)));
    }
    const mem = new THREE.InstancedMesh(G.box, M.mem, bars.length);
    bars.forEach((b, i) => mem.setMatrixAt(i, b));
    return {mem, O: new THREE.InstancedMesh(G.sph, M.O, N_W), H: new THREE.InstancedMesh(G.sph, M.H, N_W * 2), Na: new THREE.InstancedMesh(G.sph, M.Na, N_S), Cl: new THREE.InstancedMesh(G.sph, M.Cl, N_S)};
  }, [G, M]);

  // integrate speed piecewise so motion is continuous across shots
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const travel = t * (st.speed || 0.0);
  for (let i = 0; i < N_W; i++) {
    const hy = HOLES[Math.floor(random('wy' + i) * HOLES.length)];
    const hz = HOLES[Math.floor(random('wz' + i) * HOLES.length)];
    const ph = (random('w' + i) + travel * (0.8 + 0.4 * random('ws' + i))) % 1;
    const x = -4 + ph * 8;
    const far = Math.min(1, Math.abs(x) / 1.2);
    const y = hy + (random('jy' + i) - 0.5) * 0.9 * far + Math.sin(t * 3 + i) * 0.05;
    const z = hz + (random('jz' + i) - 0.5) * 0.9 * far;
    e.set(t * (1 + random('r' + i)), i, t * 0.7);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(0.12, 0.12, 0.12));
    I.O.setMatrixAt(i, m);
    for (let h = 0; h < 2; h++) {
      const off = new THREE.Vector3(h ? 0.11 : -0.11, 0.08, 0).applyQuaternion(q);
      m.compose(new THREE.Vector3(x + off.x, y + off.y, z + off.z), q, new THREE.Vector3(0.07, 0.07, 0.07));
      I.H.setMatrixAt(i * 2 + h, m);
    }
  }
  I.O.instanceMatrix.needsUpdate = true; I.H.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < N_S * 2; i++) {
    const isNa = i < N_S;
    const j = isNa ? i : i - N_S;
    const ph = (random('s' + i) + t * 0.12 * (0.7 + 0.6 * random('ss' + i))) % 1;
    const y0 = (random('sy' + i) - 0.5) * 6;
    const z = (random('sz' + i) - 0.5) * 5.6;
    let x = -4 + 3.4 * Math.min(1, ph * 2.2);
    let y = y0 + Math.sin(t * 2 + i) * 0.1;
    if (st.waste > 0) {
      const slide = Math.max(0, ph - 0.45) * 12 * st.waste;
      y = ((y0 - slide + 3.5) % 7 + 7) % 7 - 3.5;
      x = Math.min(x, -0.5 - 0.15 * random('sx' + i));
    } else {
      const bounce = Math.max(0, ph * 2.2 - 1);
      x = -0.6 - 0.4 * Math.sin(Math.min(1, bounce) * Math.PI) - 0.1 * random('sx' + i);
      if (ph * 2.2 < 1) x = -4 + 3.4 * ph * 2.2;
    }
    m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(isNa ? 0.22 : 0.27));
    (isNa ? I.Na : I.Cl).setMatrixAt(j, m);
  }
  I.Na.instanceMatrix.needsUpdate = true; I.Cl.instanceMatrix.needsUpdate = true;
  M.arrow.opacity = st.pressure * (0.6 + 0.4 * Math.sin(t * 8));

  return (
    <group position={MC} scale={S} visible={st.micro > 0.01}>
      <primitive object={I.mem} />
      <primitive object={I.O} />
      <primitive object={I.H} />
      <primitive object={I.Na} />
      <primitive object={I.Cl} />
      {[-1.5, 0, 1.5].map((y) => (
        <group key={y} position={[-3.6 + 0.3 * Math.sin(t * 8), y, 2.2]} rotation={[0, 0, -Math.PI / 2]}>
          <mesh geometry={G.cone} material={M.arrow} position={[0, 0.6, 0]} scale={[0.35, 0.6, 0.35]} />
          <mesh geometry={G.box} material={M.arrow} position={[0, -0.1, 0]} scale={[0.18, 1, 0.18]} />
        </group>
      ))}
    </group>
  );
};

const World: React.FC = () => {
  const t = useT();
  const st = rState(t);

  const M = useMemo(() => ({
    shell: std('#9fb0bf', 0, 0.45, {envMapIntensity: 0.6}),
    shellF: std('#f4f6f8', 0, 0.3, {clearcoat: 0.8, transparent: true}),
    front: std('#16365c', 0.2, 0.25, {clearcoat: 1, transparent: true}),
    led: glowMat('#4FD8FF', 2.5),
    sed: std('#f5f1e6', 0, 0.9),
    sedCut: std('#e8dfc8', 0, 0.95),
    carb: std('#1c1d20', 0, 0.8),
    carbCut: std('#2b2b2b', 0, 0.95),
    ro: std('#d8e8f5', 0.1, 0.3, {clearcoat: 1}),
    roCut: std('#bcd6ea', 0, 0.5),
    uvTube: std('#e8f0ff', 0, 0.05, {transmission: 0.8, transparent: true, opacity: 0.5, depthWrite: false}),
    uvLamp: glowMat('#b07bff', 3),
    pump: std('#3a3f46', 0.6, 0.4),
    pipe: std('#cfd6dc', 0, 0.4),
    tap: std('#d8dde2', 1, 0.2),
    glass: std('#e8f4ff', 0, 0.02, {transmission: 0.95, thickness: 0.2, transparent: true, depthWrite: false}),
    water: std('#5fb8ff', 0, 0.05, {transmission: 0.8, thickness: 0.6, transparent: true, opacity: 0.65, depthWrite: false}),
    flow: new THREE.PointsMaterial({map: puffTexture(), size: 0.14, color: new THREE.Color('#7fd0ff').multiplyScalar(1.6), transparent: true, depthWrite: false, toneMapped: false}),
    dirt: new THREE.PointsMaterial({map: puffTexture(), size: 0.1, color: '#7a5532', transparent: true, depthWrite: false}),
    chl: new THREE.PointsMaterial({map: puffTexture(), size: 0.12, color: new THREE.Color('#d6ff4a').multiplyScalar(1.4), transparent: true, depthWrite: false, toneMapped: false}),
    germ: std('#4ad66a', 0, 0.5, {emissive: new THREE.Color('#1a6a2a'), emissiveIntensity: 0.6}),
    stream: new THREE.PointsMaterial({map: puffTexture(), size: 0.09, color: '#9fd8ff', transparent: true, depthWrite: false}),
  }), []);
  const G = useMemo(() => ({box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 24), cap: new THREE.CapsuleGeometry(0.035, 0.1, 4, 8)}), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.sed.emissive.copy(cy); M.sed.emissiveIntensity = st.hiSed * 0.35 * pulse;
  M.carb.emissive.copy(cy); M.carb.emissiveIntensity = st.hiCarb * 0.5 * pulse;
  M.ro.emissive.copy(cy); M.ro.emissiveIntensity = st.hiRo * 0.4 * pulse;
  M.shellF.opacity = st.front; M.shellF.depthWrite = st.front > 0.98;
  M.front.opacity = st.front;
  M.uvLamp.opacity = 0.5 + 0.5 * st.uvOn;
  const sed = st.dirt;
  M.sed.color.set('#f5f1e6').lerp(new THREE.Color('#b08a5a'), 0.45 * sed);

  const P = useMemo(() => ({flow: pointsGeo(140), dirt: pointsGeo(200), chl: pointsGeo(50), stream: pointsGeo(40)}), []);
  {
    const a = P.flow.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 140; i++) {
      const u = (i / 140 + t * 0.05) % 1;
      const [x, y] = pathAt(u);
      a.setXYZ(i, x, y, Z);
    }
    a.needsUpdate = true;
    const d = P.dirt.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 200; i++) {
      const vis = random('dv' + i) < sed;
      const ang = random('da' + i) * Math.PI * 2;
      const y = 2.2 + random('dy' + i) * 3.3;
      d.setXYZ(i, CART.sed + Math.cos(ang) * 0.4, vis ? y : -50, Math.sin(ang) * 0.4);
    }
    d.needsUpdate = true;
    const c = P.chl.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 50; i++) {
      const ph = (t * 0.4 + random('c' + i)) % 1;
      const y = 2.1 + ph * 3.6;
      const r = 0.9 - 0.55 * ph;
      const ang = random('ca' + i) * Math.PI + ph * 2;
      c.setXYZ(i, CART.carb + Math.cos(ang) * r, y, Math.abs(Math.sin(ang)) * r + 0.1);
    }
    c.needsUpdate = true;
    M.chl.opacity = st.chlorine;
    const s = P.stream.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      const ph = (t * 1.6 + i / 40) % 1;
      s.setXYZ(i, 1.3 + (random('tx' + i) - 0.5) * 0.04, 1.32 - ph * 1.1, 1.3 + (random('tz' + i) - 0.5) * 0.04);
    }
    s.needsUpdate = true;
    M.stream.opacity = st.tap;
  }

  const germs = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const ph = (t * 0.12 + i / 8) % 1;
    const killed = st.germKill > 0 && random('gk' + i) < st.germKill * 1.2;
    return {pos: [CART.uv + (random('gx' + i) - 0.5) * 0.25, 5.6 - ph * 3.8, Z - 0.3] as [number, number, number], rot: t * 2 + i, killed};
  });

  return (
    <>
      <Lights size={9} />
      <Floor y={-0.01} />
      <group visible={st.macro > 0.01}>
        {/* cabinet shell */}
        <mesh geometry={G.box} material={M.shell} position={[0, 3.3, -0.95]} scale={[4.6, 6.6, 0.1]} receiveShadow castShadow />
        <mesh geometry={G.box} material={M.shell} position={[-2.25, 3.3, 0]} scale={[0.1, 6.6, 2]} castShadow />
        <mesh geometry={G.box} material={M.shell} position={[2.25, 3.3, 0]} scale={[0.1, 6.6, 2]} castShadow />
        <mesh geometry={G.box} material={M.shell} position={[0, 6.55, 0]} scale={[4.6, 0.1, 2]} castShadow />
        <mesh geometry={G.box} material={M.shell} position={[0, 0.25, 0]} scale={[4.6, 0.5, 2]} castShadow receiveShadow />
        {st.front > 0.01 && (
          <>
            <mesh geometry={G.box} material={M.front} position={[0, 3.6, 0.98]} scale={[4.5, 6, 0.06]} />
            <mesh geometry={G.box} material={M.led} position={[0, 5.6, 1.02]} scale={[2.4, 0.12, 0.02]} />
            {[-0.9, -0.3, 0.3, 0.9].map((x) => <mesh key={x} geometry={G.box} material={M.led} position={[x, 5.1, 1.02]} scale={[0.32, 0.32, 0.02]} />)}
          </>
        )}
        {/* cartridges */}
        <group position={[CART.sed, 0, 0]}><Revolved profile={SED} mat={M.sed} capMat={M.sedCut} front={1} /></group>
        <group position={[CART.carb, 0, 0]}><Revolved profile={CARB} mat={M.carb} capMat={M.carbCut} front={1} /></group>
        <group position={[CART.ro, 0, 0]}><Revolved profile={RO} mat={M.ro} capMat={M.roCut} front={1} /></group>
        {[2.3, 3.0, 3.7, 4.4, 5.1].map((y) => <mesh key={y} geometry={G.cyl} material={M.pipe} position={[CART.ro, y, 0]} scale={[0.51, 0.06, 0.51]} />)}
        <mesh geometry={G.cyl} material={M.uvTube} position={[CART.uv, 3.8, 0]} scale={[0.24, 3.8, 0.24]} />
        <mesh geometry={G.cyl} material={M.uvLamp} position={[CART.uv, 3.8, 0]} scale={[0.07, 3.4, 0.07]} />
        {st.uvOn > 0 && <pointLight position={[CART.uv, 3.8, 0.4]} color="#a070ff" intensity={6 + 10 * st.hiUv} distance={3} />}
        <mesh geometry={G.box} material={M.pump} position={[CART.pump + 0.05, 1.0, 0]} scale={[0.7, 0.7, 0.9]} castShadow />
        {/* pipes */}
        {PATH.slice(1).map(([x1, y1], i) => {
          const [x0, y0] = PATH[i];
          const len = Math.hypot(x1 - x0, y1 - y0);
          return <mesh key={i} geometry={G.cyl} material={M.pipe} position={[(x0 + x1) / 2, (y0 + y1) / 2, 0.5]} rotation={[0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2]} scale={[0.05, len, 0.05]} />;
        })}
        <points geometry={P.flow} material={M.flow} visible={st.front < 0.7} />
        <points geometry={P.dirt} material={M.dirt} />
        <points geometry={P.chl} material={M.chl} visible={st.chlorine > 0.01} />
        {st.germs > 0 && germs.map((g, i) => (
          <mesh key={i} geometry={G.cap} position={g.pos} rotation={[g.rot, g.rot * 0.7, 0]} scale={2} material={g.killed ? M.pipe : M.germ} />
        ))}
        {/* tap + glass */}
        <mesh geometry={G.box} material={M.tap} position={[1.3, 1.45, 1.1]} scale={[0.14, 0.14, 0.5]} />
        <mesh geometry={G.cyl} material={M.tap} position={[1.3, 1.35, 1.3]} scale={[0.07, 0.16, 0.07]} />
        <points geometry={P.stream} material={M.stream} visible={st.tap > 0.01} />
        <group position={[1.3, 0.0, 1.3]}>
          <Revolved profile={GLASS} mat={M.glass} front={1} />
          {st.fill > 0.02 && <mesh geometry={G.cyl} material={M.water} position={[0, 0.08 + 0.5 * st.fill * 0.95, 0]} scale={[0.4, st.fill * 0.95, 0.4]} />}
        </group>
      </group>
      <Micro t={t} />
      <Post />
    </>
  );
};

export const ROScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
