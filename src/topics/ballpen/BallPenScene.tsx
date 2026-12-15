import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT, pointsGeo} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {bState, camAt, BALL_R, BALL_Y, PEN_MID, SPEED} from './state';

type P = [number, number][];
const BODY: P = [[0.2, 1.25], [0.5, 2.5], [0.5, 12.9], [0.44, 13.3], [0, 13.3], [0, 13.22], [0.38, 13.22], [0.44, 12.9], [0.44, 2.55], [0.16, 1.32]];
const GRIP: P = [[0.52, 2.7], [0.56, 2.9], [0.56, 4.8], [0.52, 5.0], [0.5, 5.0], [0.5, 2.7]];
const CLIP_Y = 11.2;
const REFILL: P = [[0.16, 1.5], [0.16, 12.5], [0.12, 12.5], [0.12, 1.5]];
const TIP: P = [[0.052, 0.105], [0.085, 0.1], [0.16, 0.9], [0.16, 1.6], [0.12, 1.6], [0.12, 0.95], [0.035, 0.55], [0.035, 0.19], [0.075, 0.16], [0.075, 0.12]];
const TIP_INK: P = [[0, 0.15], [0.035, 0.19], [0.035, 0.55], [0.12, 0.95], [0.12, 1.6], [0, 1.6]];
const HOLE_Y = 12.3;

const World: React.FC = () => {
  const t = useT();
  const st = bState(t);

  const M = useMemo(() => ({
    body: std('#2a6fdb', 0.0, 0.18, {transmission: 0.55, thickness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, ior: 1.45}),
    bodyCut: std('#8fb4ee', 0, 0.4),
    grip: std('#1a1d24', 0, 0.75),
    refill: std('#f2f4f6', 0, 0.35, {transmission: 0.5, thickness: 0.2, transparent: true}),
    refillCut: std('#d8dde2', 0, 0.5),
    brass: std('#d9a441', 1, 0.25, {envMapIntensity: 2}),
    brassCut: std('#b88934', 0.9, 0.4),
    ball: std('#e8edf2', 1, 0.06, {envMapIntensity: 3}),
    ink: std('#0f2a8a', 0, 0.12, {clearcoat: 1, emissive: new THREE.Color('#0a1a60'), emissiveIntensity: 0.4}),
    inkCut: std('#2346c8', 0, 0.3, {emissive: new THREE.Color('#10248a'), emissiveIntensity: 0.6}),
    paper: std('#f4f1ea', 0, 0.85),
    line: new THREE.MeshStandardMaterial({color: '#13308f', roughness: 0.3, emissive: new THREE.Color('#2b5cff'), emissiveIntensity: 0}),
    speck: new THREE.MeshStandardMaterial({color: '#13308f', roughness: 0.25, transparent: true}),
    cap: std('#1b4fae', 0, 0.3, {clearcoat: 1}),
    hole: new THREE.MeshBasicMaterial({color: '#050608'}),
    air: new THREE.PointsMaterial({map: puffTexture(), size: 0.35, transparent: true, depthWrite: false, color: '#bfe9ff', opacity: 1}),
    flow: new THREE.PointsMaterial({size: 0.018, color: '#3a6bff', transparent: true, depthWrite: false}),
    ring: new THREE.MeshBasicMaterial({color: new THREE.Color('#36c6ff').multiplyScalar(2), toneMapped: false, transparent: true, depthWrite: false}),
  }), []);

  const G = useMemo(() => ({
    ball: new THREE.SphereGeometry(BALL_R, 48, 32),
    speck: new THREE.SphereGeometry(1, 8, 6),
    inkCyl: new THREE.CylinderGeometry(0.118, 0.118, 1, 32),
    ring: new THREE.TorusGeometry(0.08, 0.005, 8, 48),
    clip: new THREE.BoxGeometry(0.12, 4.2, 0.22),
  }), []);

  /* highlights */
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.refillCut.emissive.copy(cy); M.refillCut.emissiveIntensity = st.hiRefill * (0.2 + 0.3 * pulse);
  M.inkCut.emissiveIntensity = 0.6 + st.hiRefill * 1.2 * pulse;
  M.ball.emissive.copy(cy); M.ball.emissiveIntensity = st.hiBall * (0.15 + 0.25 * pulse);
  M.brassCut.emissive.copy(cy); M.brassCut.emissiveIntensity = st.hiSocket * (0.3 + 0.4 * pulse);
  M.line.emissiveIntensity = st.hiLine * (0.6 + 0.8 * pulse);
  M.ring.opacity = Math.max(st.hiSocket, st.seal) * (0.5 + 0.5 * pulse);

  /* writing: paper slides -x, ball rolls */
  const travel = st.write ? SPEED * st.wt : 0;
  const ballAng = -travel / BALL_R;

  /* ink specks on the ball (rotate with it) */
  const specks = useMemo(() => new THREE.InstancedMesh(G.speck, M.speck, 70), [G, M]);
  {
    const m = new THREE.Matrix4();
    for (let i = 0; i < 70; i++) {
      const u = random('su' + i) * 2 - 1, a = random('sa' + i) * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const d = BALL_R * 1.003;
      const s = 0.012 * (0.6 + random('ss' + i));
      m.makeScale(s, s, s * 0.25);
      const n = new THREE.Vector3(r * Math.cos(a), u, r * Math.sin(a));
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      m.compose(n.clone().multiplyScalar(d), q, new THREE.Vector3(s, s, s * 0.25));
      specks.setMatrixAt(i, m);
    }
    specks.instanceMatrix.needsUpdate = true;
    M.speck.opacity = st.coat;
  }

  /* particles */
  const P = useMemo(() => ({air: pointsGeo(40), flow: pointsGeo(120)}), []);
  {
    const a = P.air.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      const ph = (t * 0.35 + random('a' + i)) % 1;
      // in through the hole (x from 1.6 to 0.2), then down into the refill top
      const x = ph < 0.4 ? 1.6 - (ph / 0.4) * 1.45 : 0.15 * (1 - (ph - 0.4) / 0.6) + (random('ax' + i) - 0.5) * 0.1;
      const y = ph < 0.4 ? HOLE_Y + (random('ay' + i) - 0.5) * 0.15 : HOLE_Y - ((ph - 0.4) / 0.6) * (HOLE_Y - st.inkTop - 0.3);
      a.setXYZ(i, x, y, (random('az' + i) - 0.5) * 0.15);
    }
    a.needsUpdate = true;
    M.air.opacity = st.air;
    const f = P.flow.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 120; i++) {
      const ph = (t * 0.25 + random('f' + i)) % 1;
      const y = 0.9 - ph * 0.78;
      const rmax = y > 0.55 ? 0.035 + (y - 0.55) * 0.21 : y > 0.19 ? 0.033 : 0.033 + (0.19 - y) * 1.2;
      const ang = random('fa' + i) * Math.PI * 2;
      const rr = rmax * Math.sqrt(random('fr' + i));
      f.setXYZ(i, Math.cos(ang) * rr, y, Math.abs(Math.sin(ang) * rr) * 0.3 + 0.01);
    }
    f.needsUpdate = true;
    M.flow.opacity = st.flow;
  }

  const inkLen = st.inkTop - 1.6 - st.inkGap;
  const tipInkVis = st.inkGap < 0.05;

  return (
    <>
      <Lights size={10} />
      {/* paper */}
      <group position={[-travel % 40, 0, 0]}>
        <mesh material={M.paper} position={[0, -0.012, 0]} receiveShadow>
          <boxGeometry args={[60, 0.02, 30]} />
        </mesh>
      </group>
      {travel > 0.001 && (
        <mesh material={M.line} position={[-travel / 2, 0.0005, 0]} receiveShadow>
          <boxGeometry args={[travel, 0.002, 0.09]} />
        </mesh>
      )}
      <Floor y={-0.03} opacity={0.0} />

      <group position={[0, PEN_MID + st.lift, 0]} rotation={[0, 0, Math.PI * st.flip]}>
        <group position={[0, -PEN_MID, 0]}>
          <Revolved profile={BODY} mat={M.body} capMat={M.bodyCut} front={st.front} />
          <Revolved profile={GRIP} mat={M.grip} front={st.front} />
          <mesh geometry={G.clip} material={M.cap} position={[0, CLIP_Y, -0.62]} castShadow />
          <mesh material={M.hole} position={[0.501, HOLE_Y, 0]} rotation={[0, Math.PI / 2, 0]}>
            <circleGeometry args={[0.07, 24]} />
          </mesh>
          <mesh material={M.ring} position={[0.505, HOLE_Y, 0]} rotation={[0, Math.PI / 2, 0]} scale={st.hiHole > 0.01 ? 1.4 : 0.001}>
            <torusGeometry args={[0.1, 0.012, 8, 32]} />
          </mesh>
          <Revolved profile={REFILL} mat={M.refill} capMat={M.refillCut} front={0} />
          {inkLen > 0.05 && <mesh geometry={G.inkCyl} material={M.inkCut} position={[0, 1.6 + st.inkGap + inkLen / 2, 0]} scale={[1, inkLen, 1]} />}
          <Revolved profile={TIP} mat={M.brass} capMat={M.brassCut} front={0} />
          {tipInkVis && <Revolved profile={TIP_INK} mat={M.ink} capMat={M.inkCut} front={0} shadows={false} />}
          <group position={[0, BALL_Y, 0]} rotation={[0, 0, ballAng]}>
            <mesh geometry={G.ball} material={M.ball} castShadow />
            <primitive object={specks} />
          </group>
          <mesh geometry={G.ring} material={M.ring} position={[0, 0.105, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <points geometry={P.flow} material={M.flow} visible={st.flow > 0.01} />
          <points geometry={P.air} material={M.air} visible={st.air > 0.01} />
        </group>
      </group>
      <Post />
    </>
  );
};

export const BallPenScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
