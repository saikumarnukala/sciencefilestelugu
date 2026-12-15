import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {sState, camAt, C, S, N_MAIN, N_SMALL} from './state';
import {clamp01} from '../../timeline';

type P = [number, number][];
const PLATE: P = [[0, 0], [2.4, 0], [2.5, 0.08], [3.9, 0.42], [4.0, 0.48], [3.92, 0.53], [2.6, 0.2], [0, 0.2]];
const TOTAL = 1 + N_MAIN + 3 * N_SMALL;
const SMALL_C: [number, number, number][] = [[-2.2, 0.8, 0], [2.0, 1.1, 0.5], [0.1, -1.8, -0.4]];
const SMALL_R = 0.75;

function fib(i: number, n: number): THREE.Vector3 {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(1 - y * y);
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
}

function tailGeo() {
  const pts: THREE.Vector3[] = [new THREE.Vector3(0, -0.18, 0)];
  for (let i = 0; i < 12; i++) pts.push(new THREE.Vector3((i % 2 ? 1 : -1) * 0.09, -0.28 - i * 0.11, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 96, 0.045, 8, false);
}

const World: React.FC = () => {
  const t = useT();
  const st = sState(t);

  const M = useMemo(() => ({
    plate: std('#b9c3cc', 0, 0.22, {clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.6}),
    plateCut: std('#e8e8e4', 0, 0.3),
    oil: std('#e0a21c', 0, 0.05, {clearcoat: 1, transparent: true, opacity: 0.85, emissive: new THREE.Color('#5a3a00'), emissiveIntensity: 0.4}),
    water: std('#9fdcff', 0, 0.02, {transmission: 0.9, thickness: 0.5, ior: 1.33, transparent: true, clearcoat: 1}),
    foam: std('#ffffff', 0, 0.1, {transmission: 0.6, thickness: 0.1, transparent: true, opacity: 0.85, iridescence: 1, iridescenceIOR: 1.3}),
    bigOil: std('#f0b020', 0, 0.06, {transmission: 0.55, thickness: 2, ior: 1.47, clearcoat: 1, emissive: new THREE.Color('#6a4200'), emissiveIntensity: 0.45}),
    head: new THREE.MeshStandardMaterial({color: '#2fb8ff', roughness: 0.3, metalness: 0.1, emissive: new THREE.Color('#0a4a80'), emissiveIntensity: 0.5}),
    tail: new THREE.MeshStandardMaterial({color: '#ffb347', roughness: 0.45, metalness: 0.05, emissive: new THREE.Color('#5a2a00'), emissiveIntensity: 0.3}),
    flow: new THREE.PointsMaterial({map: puffTexture(), size: 0.012, color: '#7fd4ff', transparent: true, depthWrite: false, opacity: 0.6}),
    sparkle: new THREE.PointsMaterial({map: puffTexture(), size: 0.35, color: new THREE.Color('#ffffff').multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}),
  }), []);
  const G = useMemo(() => ({head: new THREE.SphereGeometry(0.24, 20, 16), tail: tailGeo(), sphere: new THREE.SphereGeometry(1, 48, 32)}), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  M.head.emissiveIntensity = 0.5 + st.hiHead * 1.6 * pulse;
  M.tail.emissiveIntensity = 0.3 + st.hiTail * 1.4 * pulse;
  M.oil.opacity = 0.85 * st.oil;

  /* molecules */
  const mol = useMemo(() => ({heads: new THREE.InstancedMesh(G.head, M.head, TOTAL), tails: new THREE.InstancedMesh(G.tail, M.tail, TOTAL)}), [G, M]);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    const down = new THREE.Vector3(0, -1, 0);
    const mainC = new THREE.Vector3(6 * st.away, 3 * st.away, 0);
    const put = (i: number, pos: THREE.Vector3, quat: THREE.Quaternion, sc: number) => {
      m.compose(pos, quat, new THREE.Vector3(sc, sc, sc));
      mol.heads.setMatrixAt(i, m);
      mol.tails.setMatrixAt(i, m);
    };
    // hero
    put(0, new THREE.Vector3(0, 0.7, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.4 * Math.sin(t * 0.8), 0.15 * Math.sin(t * 1.1))), 2.2 * st.hero + 1e-4);
    const free = (i: number) => {
      const dir = new THREE.Vector3(random('fx' + i) - 0.5, random('fy' + i) - 0.5, random('fz' + i) - 0.5).normalize();
      const r = 4.2 + random('fr' + i) * 3.5;
      const p = dir.multiplyScalar(r);
      p.x += 0.3 * Math.sin(t * 0.7 + i); p.y += 0.3 * Math.cos(t * 0.6 + i * 1.3);
      const d = new THREE.Vector3(random('dx' + i) - 0.5, random('dy' + i) - 0.5, random('dz' + i) - 0.5).normalize();
      qa.setFromUnitVectors(down, d);
      return {p, q: qa.clone()};
    };
    for (let k = 0; k < N_MAIN; k++) {
      const i = 1 + k;
      const n = fib(k, N_MAIN);
      const first = k % 7 < 3; // ~43% attach during 'grab'
      const delay = random('dl' + k) * 0.6;
      const a = first ? clamp01((st.attach - delay) / 0.4) : clamp01((st.attach2 - delay) / 0.4);
      const f = free(i);
      const target = n.clone().multiplyScalar(st.dropR + 0.28).add(mainC);
      qb.setFromUnitVectors(down, n.clone().negate());
      const e = a * a * (3 - 2 * a);
      const pos = f.p.lerp(target, e);
      q.copy(f.q).slerp(qb, e);
      const vis = st.micro * (1 - st.hero * 0.999) * (st.split > 0.01 ? 0 : 1) * (st.drop > 0.01 || st.attach > 0 ? 1 : 0);
      put(i, pos, q, 0.9 * vis + 1e-4);
    }
    for (let s = 0; s < 3; s++) {
      const c = new THREE.Vector3(...SMALL_C[s]);
      for (let k = 0; k < N_SMALL; k++) {
        const i = 1 + N_MAIN + s * N_SMALL + k;
        const n = fib(k, N_SMALL);
        const delay = random('sd' + i) * 0.5;
        const a = clamp01((st.attach - delay) / 0.5);
        const f = free(i);
        const target = n.clone().multiplyScalar(SMALL_R + 0.25).add(c);
        qb.setFromUnitVectors(down, n.clone().negate());
        const e = a * a * (3 - 2 * a);
        q.copy(f.q).slerp(qb, e);
        put(i, f.p.lerp(target, e), q, 0.75 * st.split + 1e-4);
      }
    }
    mol.heads.instanceMatrix.needsUpdate = true;
    mol.tails.instanceMatrix.needsUpdate = true;
  }

  /* water stream + sparkles */
  const P = useMemo(() => ({flow: pointsGeo(400), sparkle: pointsGeo(24)}), []);
  {
    const a = P.flow.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 400; i++) {
      const ph = (t * (0.08 + 0.12 * st.flow) + random('w' + i)) % 1;
      a.setXYZ(i, C[0] + S * (-12 + 24 * ph), C[1] + S * ((random('wy' + i) - 0.5) * 12 + 0.4 * Math.sin(t * 2 + i)), C[2] + S * (random('wz' + i) - 0.5) * 10);
    }
    a.needsUpdate = true;
    const sp = P.sparkle.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 24; i++) {
      const ang = random('sa' + i) * Math.PI * 2, r = random('sr' + i) * 3.3;
      sp.setXYZ(i, Math.cos(ang) * r, 0.25 + 0.3 * r / 3.3 * (r > 2.5 ? 1 : 0), Math.sin(ang) * r);
    }
    sp.needsUpdate = true;
    M.sparkle.opacity = st.sparkle * (0.4 + 0.6 * Math.abs(Math.sin(t * 3)));
  }

  /* macro: oil blobs, water beads, foam */
  const oilBlobs = useMemo(() => new Array(6).fill(0).map((_, i) => ({
    x: C[0] + (random('ox' + i) - 0.5) * 2.2, z: C[2] + (random('oz' + i) - 0.5) * 1.6, r: 0.45 + random('or' + i) * 0.45,
  })), []);
  const beads = new Array(9).fill(0).map((_, i) => {
    const t0 = random('bt' + i) * 0.5;
    const k = clamp01((st.drops - t0) / 0.4);
    const x = C[0] + (random('bx' + i) - 0.5) * 2;
    const z = C[2] + (random('bz' + i) - 0.5) * 1.4;
    const fall = 1 - k;
    const y = 0.3 + 3.5 * fall * fall;
    const land = k >= 1 ? 1 : 0;
    const r = 0.11 + random('br' + i) * 0.09;
    return {x, y: y + r * (land ? 0.55 : 1), z, r, sq: land ? 0.6 : 1, vis: st.drops > t0 ? 1 : 0};
  });
  const foam = new Array(40).fill(0).map((_, i) => ({
    x: C[0] + (random('fmx' + i) - 0.5) * 2.6, z: C[2] + (random('fmz' + i) - 0.5) * 1.8,
    r: (0.08 + random('fmr' + i) * 0.16) * clamp01((st.foam - random('fmt' + i) * 0.4) / 0.4) * (1 - clamp01((st.sparkle - 0.3) * 2)),
  }));

  const macro = st.macro > 0.5;
  const micro = st.micro > 0.5;
  const mainC: [number, number, number] = [6 * st.away, 3 * st.away, 0];

  return (
    <>
      <Lights size={7} />
      {macro && (
        <>
          <Floor />
          <Revolved profile={PLATE} mat={M.plate} capMat={M.plateCut} front={1} />
          {st.oil > 0.01 && oilBlobs.map((b, i) => (
            <mesh key={'o' + i} geometry={G.sphere} material={M.oil} position={[b.x, 0.205, b.z]} scale={[b.r, 0.03, b.r * 0.8]} />
          ))}
          {beads.map((b, i) => b.vis ? <mesh key={'b' + i} geometry={G.sphere} material={M.water} position={[b.x, b.y, b.z]} scale={[b.r, b.r * b.sq, b.r]} castShadow /> : null)}
          {foam.map((f, i) => f.r > 0.005 ? <mesh key={'f' + i} geometry={G.sphere} material={M.foam} position={[f.x, 0.22 + f.r * 0.8, f.z]} scale={f.r} /> : null)}
          <points geometry={P.sparkle} material={M.sparkle} visible={st.sparkle > 0.01} />
        </>
      )}
      {micro && (
        <group position={C} scale={S}>
          <directionalLight position={[5, 8, 10]} intensity={1.2} />
          {st.drop > 0.01 && st.split < 0.99 && (
            <mesh geometry={G.sphere} material={M.bigOil} position={mainC} scale={st.dropR * st.drop * (1 - st.split) + 1e-4} />
          )}
          {st.split > 0.01 && SMALL_C.map((c, i) => <mesh key={'s' + i} geometry={G.sphere} material={M.bigOil} position={c} scale={SMALL_R * st.split} />)}
          {st.split > 0.01 && st.split < 0.99 && <mesh geometry={G.sphere} material={M.bigOil} scale={2.2 * (1 - st.split)} />}
          <primitive object={mol.heads} />
          <primitive object={mol.tails} />
        </group>
      )}
      <points geometry={P.flow} material={M.flow} visible={micro} />
      <Post threshold={0.95} bloom={0.8} />
    </>
  );
};

export const SoapScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
