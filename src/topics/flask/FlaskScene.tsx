import React, {useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig, random} from 'remotion';
import {useThree} from '@react-three/fiber';
import {EffectComposer, Bloom, N8AO, ToneMapping, Vignette, Noise, SMAA} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import * as THREE from 'three';
import {backgroundTexture, studioEnvironment, brushedTexture} from '../pinlock/materials';
import {puffTexture} from '../cooker/textures';
import {Revolved, std} from '../cooker/CookerScene';
import {fState, camAt, CUP_X, TEA_Y, CUP_TEA_Y} from './state';
import {clamp01} from '../../timeline';

type P = [number, number][];
const OUTER: P = [
  [0, 0], [1.5, 0], [1.6, 0.1], [1.6, 7.2], [1.45, 7.9], [1.05, 8.4], [1.0, 8.8],
  [0.92, 8.8], [0.97, 8.4], [1.37, 7.88], [1.52, 7.2], [1.52, 0.18], [1.45, 0.08], [0, 0.08],
];
const INNER: P = [
  [0, 0.5], [1.1, 0.5], [1.25, 0.7], [1.25, 7.0], [1.1, 7.65], [0.8, 8.1], [0.75, 8.8],
  [0.69, 8.8], [0.69, 8.1], [1.04, 7.63], [1.19, 7.0], [1.19, 0.74], [1.06, 0.56], [0, 0.56],
];
const LIP: P = [[0.69, 8.8], [1.0, 8.8], [1.0, 8.92], [0.69, 8.92]];
const GAP: P = [
  [1.45, 0.08], [1.52, 0.18], [1.52, 7.2], [1.37, 7.88], [0.97, 8.4], [0.92, 8.8], [0.75, 8.8], [0.8, 8.1], [1.1, 7.65], [1.25, 7.0], [1.25, 0.7], [1.1, 0.5], [0, 0.5], [0, 0.08],
];
const TEA: P = [[0, 0.56], [1.06, 0.56], [1.19, 0.74], [1.19, TEA_Y], [0, TEA_Y]];
const STOPPER: P = [[0, 8.2], [0.64, 8.2], [0.68, 9.4], [0.95, 9.4], [0.95, 9.62], [0, 9.62]];
const CAP: P = [[1.05, 8.45], [1.16, 8.45], [1.18, 10.4], [1.08, 10.62], [0, 10.62], [0, 10.5], [1.05, 10.5]];
const CUP: P = [[0, 0], [1.0, 0], [1.15, 3.2], [1.06, 3.2], [0.92, 0.09], [0, 0.09]];
const CUP_TEA: P = [[0, 0.09], [0.92, 0.09], [1.03, CUP_TEA_Y], [0, CUP_TEA_Y]];

/** wavy heat-ray tube along +x, length 1 */
function waveGeo(periods = 3, amp = 0.07) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    pts.push(new THREE.Vector3(u, Math.sin(u * periods * Math.PI * 2) * amp, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.022, 6, false);
}

const World: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = fState(t);
  const cam = camAt(t);
  const {camera, gl, scene} = useThree();

  useMemo(() => {
    scene.environment = studioEnvironment(gl);
    scene.background = backgroundTexture();
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
  }, [gl, scene]);

  const pc = camera as THREE.PerspectiveCamera;
  pc.position.set(...cam.pos);
  pc.fov = cam.fov;
  pc.near = 0.05;
  pc.far = 300;
  pc.updateProjectionMatrix();
  pc.lookAt(...cam.target);

  const M = useMemo(() => {
    const brushed = brushedTexture(4);
    const glow = (c: string, k: number) => new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, transparent: true});
    return {
      shell: std('#1d7fa0', 0.55, 0.3, {clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.6}),
      shellCut: std('#9aa4ad', 0.8, 0.4),
      mirror: std('#f4f7fa', 1, 0.04, {envMapIntensity: 3.2}),
      mirrorCut: std('#c8d0d8', 1, 0.2),
      lip: std('#c9d1d8', 1, 0.25, {roughnessMap: brushed}),
      tea: std('#7a3a10', 0, 0.08, {clearcoat: 1, emissive: new THREE.Color('#3a1404'), emissiveIntensity: 0.6}),
      teaCut: std('#a85a22', 0, 0.3, {emissive: new THREE.Color('#5a2208'), emissiveIntensity: 0.7}),
      stopper: std('#a89f90', 0, 0.6),
      cap: std('#16181d', 0.2, 0.25, {clearcoat: 1, clearcoatRoughness: 0.08}),
      steel: std('#d5dbe0', 1, 0.28, {roughnessMap: brushed, envMapIntensity: 2.2}),
      steelCut: std('#8c959e', 0.7, 0.45),
      gap: new THREE.MeshBasicMaterial({color: new THREE.Color('#36c6ff').multiplyScalar(1.6), transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide}),
      atomHot: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.35}),
      ray: new Array(16).fill(0).map(() => glow('#ff6a2a', 3.5)),
      air: new THREE.PointsMaterial({map: puffTexture(), size: 0.22, transparent: true, depthWrite: false, color: '#bfe9ff', opacity: 1}),
      steam: new THREE.PointsMaterial({map: puffTexture(), size: 1.6, transparent: true, depthWrite: false, color: '#f2f6fa', opacity: 0.25}),
      warm: new THREE.PointsMaterial({map: puffTexture(), size: 1.3, transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, toneMapped: false}),
      shadow: new THREE.ShadowMaterial({opacity: 0.35}),
    };
  }, []);

  const G = useMemo(() => {
    const gapShape = (sgn: number) => new THREE.ShapeGeometry(new THREE.Shape(GAP.map(([r, y]) => new THREE.Vector2(sgn * r, y))));
    return {wave: waveGeo(), atom: new THREE.SphereGeometry(1, 14, 12), gapR: gapShape(1), gapL: gapShape(-1)};
  }, []);

  /* highlights */
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.shellCut.emissive.copy(cy);
  M.shellCut.emissiveIntensity = st.hiWalls * (0.25 + 0.35 * pulse);
  M.mirrorCut.emissive.copy(cy);
  M.mirrorCut.emissiveIntensity = st.hiWalls * (0.25 + 0.35 * (1 - pulse));
  M.mirror.emissive.copy(new THREE.Color('#ffffff'));
  M.mirror.emissiveIntensity = st.hiMirror * (0.15 + 0.25 * pulse);
  M.gap.opacity = st.hiGap * (0.35 + 0.25 * pulse);
  M.stopper.emissive.copy(cy);
  M.stopper.emissiveIntensity = st.hiStopper * (0.1 + 0.15 * pulse);

  /* particles: air in the gap, steam, warm air */
  const P = useMemo(() => {
    const mk = (n: number, colors = false) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      if (colors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      return g;
    };
    return {air: mk(140), steamTop: mk(70), steamNeck: mk(40), cupSteam: mk(50), warm: mk(160, true)};
  }, []);
  {
    const a = P.air.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 140; i++) {
      const side = i % 2 ? 1 : -1;
      const y0 = 0.3 + random('ay' + i) * 7.2;
      const r = 1.3 + random('ar' + i) * 0.18;
      const fly = st.airOut * (2 + random('af' + i) * 3);
      a.setXYZ(i, side * (r + 0.02 * Math.sin(t * 9 + i)), y0 + fly + 0.05 * Math.sin(t * 7 + i * 3), 0.04);
    }
    a.needsUpdate = true;
    M.air.opacity = st.air;
    const steam = (g: THREE.BufferGeometry, n: number, seed: string, x0: number, y0: number, rad: number, rise: number, speed: number) => {
      const pa = g.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        const ph = (t * speed + random(seed + i)) % 1;
        const ang = random(seed + 'a' + i) * Math.PI * 2;
        const rr = rad * (0.3 + 0.7 * random(seed + 'r' + i)) * (1 + ph * 1.4);
        pa.setXYZ(i, x0 + Math.cos(ang) * rr + 0.3 * Math.sin(t * 1.3 + i), y0 + ph * rise, Math.sin(ang) * rr * 0.6);
      }
      pa.needsUpdate = true;
    };
    steam(P.steamTop, 70, 'st', 0, 8.9, 0.55, 4.5, 0.35);
    steam(P.cupSteam, 50, 'cs', CUP_X, CUP_TEA_Y + 0.4, 0.6, 3.5, 0.3);
    // trapped steam bounces between tea and stopper
    const pn = P.steamNeck.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      const ph = (t * 0.5 + random('sn' + i)) % 1;
      const yy = TEA_Y + 0.2 + (8.0 - TEA_Y - 0.2) * (ph < 0.5 ? ph * 2 : 2 - ph * 2);
      const lim = yy > 7.2 ? 0.55 : 0.9;
      pn.setXYZ(i, (random('snx' + i) - 0.5) * 2 * lim, yy, -0.1 - random('snz' + i) * 0.4);
    }
    pn.needsUpdate = true;
    // warm air rising off the cup (convection)
    const pw = P.warm.getAttribute('position') as THREE.BufferAttribute;
    const cw = P.warm.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < 160; i++) {
      const ph = (t * 0.28 + random('w' + i)) % 1;
      const side = random('ws' + i) < 0.35 ? 0 : random('wsd' + i) < 0.5 ? -1 : 1; // over the top, or up the sides
      const x = side === 0 ? (random('wx' + i) - 0.5) * 1.8 : side * (1.25 + 0.25 * random('wx' + i));
      const y = side === 0 ? CUP_TEA_Y + 0.6 + ph * 6 : 0.3 + ph * 7;
      const drift = 0.5 * Math.sin(t * 1.4 + i) * ph;
      pw.setXYZ(i, CUP_X + x * (1 + 0.6 * ph) + drift, y, (random('wz' + i) - 0.5) * 1.2);
      const k = st.convect * Math.sin(Math.PI * ph) * 0.55;
      cw.setXYZ(i, 1.0 * k, 0.45 * k, 0.12 * k);
    }
    pw.needsUpdate = true;
    cw.needsUpdate = true;
  }

  /* conduction chains: cup wall (heat passes) and flask wall (stops at the vacuum) */
  const chains = useMemo(() => new THREE.InstancedMesh(G.atom, M.atomHot, 2 * 4 * 6 + 2 * 4 * 5), [G, M]);
  {
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const cold = new THREE.Color('#8fb8ff'), hot = new THREE.Color('#ff5a2a');
    let i = 0;
    const put = (x: number, y: number, heat: number, vis: number) => {
      const j = 0.035 * heat;
      const s = 0.075 * vis;
      m.makeScale(s, s, s);
      m.setPosition(x + j * Math.sin(t * 40 + i * 1.7), y + j * Math.cos(t * 37 + i * 2.3), 0.12);
      chains.setMatrixAt(i, m);
      chains.setColorAt(i, col.copy(cold).lerp(hot, heat));
      i++;
    };
    const cupR = [0.45, 0.7, 0.92, 1.1, 1.35, 1.6];
    for (const sgn of [-1, 1]) for (const y of [0.6, 1.2, 1.8, 2.3]) cupR.forEach((r, k) => {
      const wave = clamp01(Math.sin(t * 3 - k * 0.9 - y) * 0.5 + 0.5);
      const heat = Math.max(0, 1 - k * 0.12) * (0.4 + 0.6 * wave);
      put(CUP_X + sgn * r, y, heat * st.conduct, st.conduct);
    });
    const fR = [0.5, 0.8, 1.05, 1.22, 1.56];
    for (const sgn of [-1, 1]) for (const y of [1.5, 3, 4.5, 6]) fR.forEach((r, k) => {
      const heat = k < 4 ? (0.6 + 0.4 * clamp01(Math.sin(t * 3 - k * 0.9 - y) * 0.5 + 0.5)) * (k === 3 ? 0.8 : 1) : 0;
      put(sgn * r, y - 0.3, heat * st.block, st.block);
    });
    chains.instanceMatrix.needsUpdate = true;
    if (chains.instanceColor) chains.instanceColor.needsUpdate = true;
  }

  /* heat rays */
  const rays: React.ReactNode[] = [];
  if (st.radiate > 0.01) {
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2 + 0.2;
      const ph = (t * 0.45 + k * 0.37) % 1;
      const r0 = 1.3 + 3.2 * ph;
      M.ray[k].opacity = st.radiate * (1 - ph);
      rays.push(<mesh key={'r' + k} geometry={G.wave} material={M.ray[k]} position={[CUP_X + Math.cos(ang) * r0, 1.4 + Math.sin(ang) * r0, 0.3]} rotation={[0, 0, ang]} scale={[1.2, 1.4, 1.4]} />);
    }
  }
  if (st.block > 0.01) {
    const dirs = [0.35, 0, -0.35, Math.PI - 0.35, Math.PI, Math.PI + 0.35];
    dirs.forEach((ang, k) => {
      const ph = (t * 0.6 + k * 0.29) % 1;
      const out = ph < 0.5;
      const r = 0.15 + 0.6 * (out ? ph * 2 : 2 - ph * 2);
      const a = out ? ang : ang + Math.PI;
      M.ray[10 + k].opacity = st.block;
      rays.push(<mesh key={'b' + k} geometry={G.wave} material={M.ray[10 + k]} position={[Math.cos(ang) * r - (out ? 0 : Math.cos(a) * 0.45), 3.6 + Math.sin(ang) * r * 0.9, 0.3]} rotation={[0, 0, a]} scale={[0.45, 1, 1]} />);
    });
  }

  const capY = 2.6 * st.capLift;
  const capX = 1.2 * st.capLift;

  return (
    <>
      <ambientLight intensity={0.2} />
      <hemisphereLight args={['#eaf4ff', '#1a1410', 0.45]} />
      <directionalLight position={[8, 16, 12]} intensity={3.0} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={16} shadow-camera-bottom={-6} shadow-camera-far={60} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight position={[-9, 6, 6]} intensity={1.0} color="#a8dcff" />
      <pointLight position={[4, 3, 8]} intensity={20} color="#ffb46b" distance={30} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow material={M.shadow}>
        <planeGeometry args={[80, 80]} />
      </mesh>

      {/* flask */}
      <Revolved profile={OUTER} mat={M.shell} capMat={M.shellCut} front={st.front} />
      <Revolved profile={INNER} mat={M.mirror} capMat={M.mirrorCut} front={st.front} />
      <Revolved profile={LIP} mat={M.lip} front={st.front} />
      <Revolved profile={TEA} mat={M.tea} capMat={M.teaCut} front={0} shadows={false} />
      <mesh geometry={G.gapR} material={M.gap} position={[0, 0, 0.004]} />
      <mesh geometry={G.gapL} material={M.gap} position={[0, 0, 0.004]} />
      <group position={[capX, capY, 0]} rotation={[0, 0, -0.25 * st.capLift]}>
        <Revolved profile={STOPPER} mat={M.stopper} front={st.front} />
        <Revolved profile={CAP} mat={M.cap} capMat={M.steelCut} front={st.capLift > 0.01 ? 1 : st.front} />
      </group>
      <points geometry={P.air} material={M.air} visible={st.air > 0.01} />
      <points geometry={P.steamTop} material={M.steam} visible={st.steamTop > 0.01} />
      <points geometry={P.steamNeck} material={M.steam} visible={st.steamNeck > 0.01} />

      {/* comparison cup */}
      {st.cup > 0.01 && (
        <group position={[CUP_X, 0, 0]} scale={st.cup}>
          <Revolved profile={CUP} mat={M.steel} capMat={M.steelCut} front={st.cupFront} />
          <Revolved profile={CUP_TEA} mat={M.tea} capMat={M.teaCut} front={st.cupFront} shadows={false} />
        </group>
      )}
      <points geometry={P.cupSteam} material={M.steam} visible={st.cupSteam > 0.01} />
      <points geometry={P.warm} material={M.warm} visible={st.convect > 0.01} />
      <primitive object={chains} />
      {rays}

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.6} distanceFalloff={0.6} intensity={2.0} quality="medium" halfRes />
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={1.0} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
        <Vignette offset={0.28} darkness={0.55} />
        <Noise opacity={0.03} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};

export const FlaskScene: React.FC = () => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
      camera={{fov: 50, position: [0, 3, 28]}} style={{position: 'absolute', inset: 0}}>
      <World />
    </ThreeCanvas>
  );
};
