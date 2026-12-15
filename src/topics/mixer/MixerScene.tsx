import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Floor, Post, useT} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {mState, camAt, BLADE_Y, JAR_R} from './state';

type P = [number, number][];
const BASE: P = [[0, 0], [1.9, 0], [2.0, 0.12], [1.85, 2.6], [1.6, 2.95], [1.0, 3.0], [1.0, 2.9], [1.5, 2.85], [1.72, 2.55], [1.86, 0.2], [1.75, 0.12], [0, 0.12]];
const JAR: P = [[0.35, 3.2], [1.05, 3.2], [1.1, 3.3], [JAR_R, 3.55], [1.55, 7.2], [1.62, 7.35], [1.55, 7.35], [1.47, 7.2], [JAR_R - 0.07, 3.62], [1.0, 3.45], [0.35, 3.45]];
const LID: P = [[0, 7.55], [1.25, 7.55], [1.6, 7.35], [1.5, 7.3], [1.2, 7.45], [0, 7.45]];
const KNOBP: P = [[0, 7.5], [0.35, 7.5], [0.38, 7.8], [0, 7.85]];
const STATOR: P = [[0.55, 0.6], [1.15, 0.6], [1.15, 2.2], [0.55, 2.2]];

const World: React.FC = () => {
  const t = useT();
  const st = mState(t);

  const M = useMemo(() => ({
    body: std('#f2f2f0', 0, 0.3, {clearcoat: 0.9}),
    bodyCut: std('#b9bec4', 0, 0.5),
    trim: std('#c8202a', 0, 0.35, {clearcoat: 1}),
    steel: std('#e0e4e8', 1, 0.15, {envMapIntensity: 1.8}),
    steelCut: std('#9aa3ab', 0.7, 0.4),
    lid: std('#1f2329', 0, 0.3, {clearcoat: 1, transparent: true}),
    copper: std('#c8743a', 1, 0.3, {envMapIntensity: 2}),
    rotor: std('#7d858e', 1, 0.3),
    shaft: std('#c9ced4', 1, 0.2),
    rubber: std('#2a2d33', 0, 0.7),
    blade: std('#e8ecf0', 1, 0.12, {envMapIntensity: 2.2}),
    blur: new THREE.MeshBasicMaterial({color: '#e8f4ff', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide}),
    rib: std('#d4d9de', 1, 0.2),
    dal: std('#f2c14a', 0, 0.6),
    arrow: new THREE.MeshBasicMaterial({color: new THREE.Color('#4FD8FF').multiplyScalar(1.6), toneMapped: false, transparent: true, depthWrite: false}),
    knob: std('#22262c', 0.3, 0.4),
  }), []);
  const G = useMemo(() => ({
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 32), disc: new THREE.CylinderGeometry(1, 1, 1, 48),
    dal: new THREE.DodecahedronGeometry(1, 0), torus: new THREE.TorusGeometry(1, 0.06, 8, 40), cone: new THREE.ConeGeometry(1, 1, 16),
  }), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.copper.emissive.set('#ff9a3a'); M.copper.emissiveIntensity = st.hiMotor * (0.2 + 0.4 * pulse);
  M.rubber.emissive.copy(cy); M.rubber.emissiveIntensity = st.hiCoupler * (0.4 + 0.6 * pulse);
  M.blade.emissive.copy(cy); M.blade.emissiveIntensity = st.hiBlade * (0.2 + 0.4 * pulse);
  M.rib.emissive.copy(cy); M.rib.emissiveIntensity = st.hiRib * (0.4 + 0.6 * pulse);
  M.blur.opacity = 0.22 * st.blur;
  M.lid.opacity = 0.25 + 0.75 * st.jarFront;
  M.lid.depthWrite = st.jarFront > 0.98;
  M.arrow.opacity = Math.max(st.arrowsUp, st.arrowsDown) * (0.6 + 0.4 * pulse);

  /* dal pieces: settled pile or vortex loop; split into fine powder */
  const N = 320;
  const dal = useMemo(() => new THREE.InstancedMesh(G.dal, M.dal, N), [G, M]);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const visible = i < 90 || random('f' + i) < st.fine * 1.1;
      const size = visible ? (i < 90 ? 0.13 - 0.09 * st.fine : 0.035 + 0.02 * random('fs' + i)) : 0;
      // settled pile
      const ra = Math.sqrt(random('pr' + i)) * (JAR_R - 0.2);
      const aa = random('pa' + i) * Math.PI * 2;
      const pile = new THREE.Vector3(Math.cos(aa) * ra, 3.55 + random('py' + i) * 0.5 * (1 - ra / JAR_R) + 0.08, Math.sin(aa) * ra);
      // vortex loop: out along the bottom, up the wall, in at the top, down the centre
      const ph = (t * 0.45 + random('ph' + i)) % 1;
      const yTop = 5.0 + 0.5 * random('yt' + i);
      let r: number, y: number;
      if (ph < 0.2) { r = 0.25 + (JAR_R - 0.4) * (ph / 0.2); y = BLADE_Y + 0.05; }
      else if (ph < 0.55) { r = JAR_R - 0.15 + 0.12 * ((ph - 0.2) / 0.35); y = BLADE_Y + (yTop - BLADE_Y) * ((ph - 0.2) / 0.35); }
      else if (ph < 0.7) { r = JAR_R - 0.05 - (JAR_R - 0.3) * ((ph - 0.55) / 0.15); y = yTop; }
      else { r = 0.25 + 0.1 * random('rc' + i); y = yTop - (yTop - BLADE_Y - 0.05) * ((ph - 0.7) / 0.3); }
      const ang = random('a' + i) * Math.PI * 2 + t * 4.5 * (r > 0.6 ? 1 : 1.6);
      const vort = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
      v.copy(pile).lerp(vort, st.swirl);
      e.set(t * 3 * st.swirl + i, i * 1.3, t * 2 * st.swirl);
      q.setFromEuler(e);
      m.compose(v, q, new THREE.Vector3(size, size * 0.7, size));
      dal.setMatrixAt(i, m);
    }
    dal.instanceMatrix.needsUpdate = true;
  }

  const lift = st.lift * 1.3;
  const bladeAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

  return (
    <>
      <Lights size={9} />
      <Floor y={-0.01} />
      {/* base */}
      <Revolved profile={BASE} mat={M.body} capMat={M.bodyCut} front={st.front} />
      <mesh geometry={G.torus} material={M.trim} position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.83, 1.83, 1]} />
      {st.front > 0.5 && <mesh geometry={G.cyl} material={M.knob} position={[0, 1.4, 1.82]} rotation={[Math.PI / 2 - 0.08, t * 0, 0]} scale={[0.32, 0.25, 0.32]} />}
      {/* motor */}
      <Revolved profile={STATOR} mat={M.copper} front={st.front > 0.5 ? 1 : 0} />
      <group rotation={[0, st.spin, 0]}>
        <mesh geometry={G.cyl} material={M.rotor} position={[0, 1.4, 0]} scale={[0.48, 1.5, 0.48]} />
        {[0, 1, 2, 3, 4, 5].map((k) => <mesh key={k} geometry={G.box} material={M.copper} position={[Math.cos(k) * 0.49, 1.4, Math.sin(k) * 0.49]} rotation={[0, -k, 0]} scale={[0.03, 1.4, 0.12]} />)}
        <mesh geometry={G.cyl} material={M.shaft} position={[0, 2.55, 0]} scale={[0.07, 1.0, 0.07]} />
        {/* lower coupler (star) */}
        {[0, 1, 2, 3, 4, 5].map((k) => <mesh key={k} geometry={G.box} material={M.rubber} position={[Math.cos((k * Math.PI) / 3) * 0.22, 3.05, Math.sin((k * Math.PI) / 3) * 0.22]} rotation={[0, -(k * Math.PI) / 3, 0]} scale={[0.4, 0.16, 0.12]} />)}
      </group>
      {/* jar assembly (lifts in the coupler shot) */}
      <group position={[0, lift, 0]}>
        <Revolved profile={JAR} mat={M.steel} capMat={M.steelCut} front={st.jarFront} />
        <Revolved profile={LID} mat={M.lid} capMat={M.lid} front={1} />
        <Revolved profile={KNOBP} mat={M.knob} capMat={M.knob} front={1} />
        {[0.785, 2.356, 3.927, 5.498].map((a) => (
          <mesh key={a} geometry={G.box} material={M.rib} position={[Math.cos(a) * (JAR_R + 0.02), 5.3, Math.sin(a) * (JAR_R + 0.02)]} rotation={[0, -a, 0.045]} scale={[0.14, 3.4, 0.1]} />
        ))}
        <group rotation={[0, st.spin, 0]}>
          <mesh geometry={G.cyl} material={M.shaft} position={[0, 3.45, 0]} scale={[0.07, 0.6, 0.07]} />
          <mesh geometry={G.cyl} material={M.rubber} position={[0, 3.15, 0]} scale={[0.2, 0.12, 0.2]} />
          {bladeAngles.map((a, k) => (
            <group key={k} rotation={[0, a, 0]} position={[0, BLADE_Y, 0]}>
              <mesh geometry={G.box} material={M.blade} position={[0.55, (k % 2 ? 0.18 : -0.12), 0]} rotation={[0.35, 0, k % 2 ? 0.45 : -0.3]} scale={[0.95, 0.03, 0.2]} />
            </group>
          ))}
          <mesh geometry={G.cyl} material={M.steel} position={[0, BLADE_Y, 0]} scale={[0.14, 0.12, 0.14]} />
        </group>
        {st.blur > 0.01 && <mesh geometry={G.disc} material={M.blur} position={[0, BLADE_Y, 0]} scale={[1.05, 0.25, 1.05]} />}
        <primitive object={dal} />
      </group>
      {/* flow arrows */}
      {st.arrowsUp > 0.01 && [0, Math.PI].map((a) => (
        <group key={'u' + a} position={[Math.cos(a) * 1.0, 4.7, Math.sin(a) * 0.3 + 0.9]}>
          <mesh geometry={G.cone} material={M.arrow} position={[0, 0.45, 0]} scale={[0.16, 0.3, 0.16]} />
          <mesh geometry={G.box} material={M.arrow} scale={[0.07, 0.7, 0.07]} />
        </group>
      ))}
      {st.arrowsDown > 0.01 && (
        <group position={[0, 4.6, 0.4]} rotation={[Math.PI, 0, 0]}>
          <mesh geometry={G.cone} material={M.arrow} position={[0, 0.45, 0]} scale={[0.16, 0.3, 0.16]} />
          <mesh geometry={G.box} material={M.arrow} scale={[0.07, 0.7, 0.07]} />
        </group>
      )}
      <Post />
    </>
  );
};

export const MixerScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
