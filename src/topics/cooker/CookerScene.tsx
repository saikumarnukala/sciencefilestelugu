import React, {useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig, random} from 'remotion';
import {useThree} from '@react-three/fiber';
import {EffectComposer, Bloom, N8AO, ToneMapping, Vignette, Noise, SMAA} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import * as THREE from 'three';
import {R, WALL, RIM_Y, PIPE_TOP, WEIGHT_BASE, WATER_Y, SAFETY_X, cookerState, camAt} from './state';
import {brushedTexture, backgroundTexture, studioEnvironment} from '../pinlock/materials';
import {graniteTexture, tileTexture, puffTexture} from './textures';

type P = [number, number][];

/* ---------- profiles (r, y), closed outlines ---------- */
const POT: P = [
  [0, 0], [R - 0.5, 0], [R - 0.14, 0.08], [R, 0.5], [R, RIM_Y - 0.12], [R + 0.1, RIM_Y], [R - WALL, RIM_Y], [R - WALL, 0.55], [R - 0.55, WALL], [0, WALL],
];
const LID: P = [
  [0.16, 4.97], [1.5, 4.93], [R - 0.6, 4.8], [R + 0.1, 4.64], [R + 0.18, 4.6], [R + 0.18, 4.22], [R + 0.11, 4.22], [R + 0.11, 4.52],
  [R - 0.6, 4.66], [1.5, 4.79], [0.16, 4.83],
];
const GASKET: P = [[3.72, 4.42], [4.06, 4.42], [4.1, 4.47], [4.1, 4.55], [3.72, 4.6], [3.68, 4.5]];
const PIPE: P = [[0.07, 4.62], [0.16, 4.62], [0.16, PIPE_TOP], [0.07, PIPE_TOP]];
const WEIGHT: P = [
  [0, 1.45], [0.3, 1.38], [0.3, 1.18], [0.2, 1.1], [0.22, 0.95], [0.44, 0.76], [0.48, 0.3], [0.62, 0.12], [0.62, 0], [0.18, 0], [0.18, 0.3], [0, 0.3],
];
const SAFETY: P = [[0, 0], [0.34, 0], [0.34, 0.26], [0.22, 0.34], [0.22, 0.44], [0, 0.46]];
const WATER: P = [[0, WALL + 0.02], [R - WALL - 0.03, WALL + 0.02], [R - WALL - 0.03, WATER_Y], [0, WATER_Y]];

function lathe(profile: P, half: 'back' | 'front', seg = 96) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  pts.push(pts[0].clone());
  return new THREE.LatheGeometry(pts, seg, half === 'back' ? Math.PI / 2 : -Math.PI / 2, Math.PI);
}
function capGeometry(profile: P) {
  const right = new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const left = new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(-r, y)));
  return [new THREE.ShapeGeometry(right), new THREE.ShapeGeometry(left)];
}

/** A solid of revolution cut in half: back half + flat cut faces always, front half fades with `front`. */
export const Revolved: React.FC<{profile: P; mat: THREE.MeshPhysicalMaterial; capMat?: THREE.Material; front: number; position?: [number, number, number]; shadows?: boolean}> = ({
  profile, mat, capMat, front, position = [0, 0, 0], shadows = true,
}) => {
  const g = useMemo(() => ({back: lathe(profile, 'back'), front: lathe(profile, 'front'), caps: capGeometry(profile)}), [profile]);
  const fm = useMemo(() => {
    const m = mat.clone();
    m.transparent = true;
    return m;
  }, [mat]);
  fm.opacity = front;
  fm.depthWrite = front > 0.98;
  fm.emissive.copy(mat.emissive);
  fm.emissiveIntensity = mat.emissiveIntensity;
  return (
    <group position={position}>
      <mesh geometry={g.back} material={mat} castShadow={shadows} receiveShadow />
      {g.caps.map((c, i) => <mesh key={i} geometry={c} material={capMat ?? mat} position={[0, 0, 0.001]} receiveShadow />)}
      {front > 0.01 && <mesh geometry={g.front} material={fm} castShadow={shadows && front > 0.5} />}
    </group>
  );
};

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
function bar(x0: number, y0: number, x1: number, y1: number, depth: number, r = 0.25) {
  const g = new THREE.ExtrudeGeometry(roundedRect(x0, y0, x1, y1, r), {depth: depth - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3});
  g.translate(0, 0, -(depth - 0.1) / 2);
  return g;
}

export function std(color: string, metalness: number, roughness: number, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({color, metalness, roughness, envMapIntensity: 1.15, ...extra});
}

/* ------------------------------ scene ------------------------------ */
const World: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = cookerState(t);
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
  pc.near = 0.1;
  pc.far = 300;
  pc.updateProjectionMatrix();
  pc.lookAt(...cam.target);

  const T = useMemo(() => ({brushed: brushedTexture(3), granite: graniteTexture(), tile: tileTexture(), puff: puffTexture()}), []);
  const M = useMemo(() => {
    const alu = (c: string, r: number) => std(c, 0.9, r, {roughnessMap: T.brushed, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 2.4});
    return {
      pot: alu('#eef2f5', 0.34),
      potCut: std('#7d8a95', 0.6, 0.5),
      lid: alu('#f4f7f9', 0.3),
      gasket: std('#1c1c1f', 0, 0.75, {clearcoat: 0.2}),
      pipe: alu('#c8cfd5', 0.3),
      weight: std('#e3e8ec', 0.9, 0.22, {clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 2.4}),
      safety: alu('#bfc6cc', 0.3),
      plug: std('#f2efe6', 0, 0.4),
      bakelite: std('#141414', 0, 0.35, {clearcoat: 0.6, clearcoatRoughness: 0.25}),
      bracket: alu('#b9c0c6', 0.35),
      water: new THREE.MeshPhysicalMaterial({color: '#2b88d8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, emissive: new THREE.Color('#0a3a66'), emissiveIntensity: 0.4, side: THREE.DoubleSide}),
      waterCap: new THREE.MeshBasicMaterial({color: '#2f8fe0', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide}),
      bubble: new THREE.MeshPhysicalMaterial({color: '#bfe6ff', roughness: 0.05, transparent: true, opacity: 0.75, emissive: new THREE.Color('#9fd8ff'), emissiveIntensity: 0.4}),
      stoveTop: std('#0c0d10', 0.3, 0.15, {clearcoat: 1, clearcoatRoughness: 0.05}),
      grate: std('#202226', 0.7, 0.5),
      burner: std('#b48a3a', 1, 0.35),
      flame: new THREE.MeshBasicMaterial({color: new THREE.Color('#2f7dff').multiplyScalar(3), transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false}),
      flameCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#bfe0ff').multiplyScalar(2.5), transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false}),
      counter: new THREE.MeshPhysicalMaterial({map: T.granite, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1, transparent: true}),
      tiles: new THREE.MeshStandardMaterial({map: T.tile, roughness: 0.3, transparent: true}),
      cutGlow: new THREE.MeshBasicMaterial({color: '#4fd8ff', transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}),
      shadow: new THREE.ShadowMaterial({opacity: 0.35}),
      steamIn: new THREE.PointsMaterial({map: T.puff, size: 2.6, transparent: true, depthWrite: false, color: '#e8f4ff', opacity: 0.18}),
      steamOut: new THREE.PointsMaterial({map: T.puff, size: 3.2, transparent: true, depthWrite: false, vertexColors: true}),
      jet: new THREE.PointsMaterial({map: T.puff, size: 1.6, transparent: true, depthWrite: false, vertexColors: true}),
    };
  }, [T]);

  const G = useMemo(() => ({
    bodyHandle: bar(R + 0.5, 3.55, R + 5.6, 4.15, 0.85, 0.28),
    bodyBracket: bar(R - 0.05, 3.62, R + 0.8, 4.08, 0.95, 0.08),
    lidHandle: bar(2.5, 5.05, R + 5.2, 5.5, 0.8, 0.22),
    lidBracket: bar(2.5, 4.8, 3.4, 5.15, 0.9, 0.08),
    flame: new THREE.ConeGeometry(0.1, 1, 10, 1, true),
    grate: new THREE.BoxGeometry(2.9, 0.22, 0.22),
    bubble: new THREE.SphereGeometry(1, 12, 10),
  }), []);

  /* ---- particles ---- */
  const P = useMemo(() => {
    const mk = (n: number, itemSize = 3) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      if (itemSize === 4) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
      return g;
    };
    return {steamIn: mk(240), steamOut: mk(160, 4), jet: mk(220, 4)};
  }, []);
  {
    // steam inside the headspace (back half)
    const pos = P.steamIn.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.PI + random('sa' + i) * Math.PI + t * (0.15 + 0.2 * random('sw' + i));
      const r = 0.4 + random('sr' + i) * 3.2;
      const y = WATER_Y + 0.2 + ((random('sy' + i) + t * 0.05 * (1 + random('sv' + i))) % 1) * (RIM_Y - WATER_Y + 0.1);
      pos.setXYZ(i, Math.cos(a) * r, y, Math.min(0.2, Math.sin(a) * r));
    }
    pos.needsUpdate = true;
    M.steamIn.opacity = 0.32 * st.steam;
    // open-pot steam rising out of the top
    const po = P.steamOut.getAttribute('position') as THREE.BufferAttribute;
    const co = P.steamOut.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < po.count; i++) {
      const age = (random('oa' + i) + t * (0.12 + 0.08 * random('os' + i))) % 1;
      const a = random('oang' + i) * Math.PI * 2;
      const r = random('orr' + i) * 3.2 * (1 + age * 0.6);
      po.setXYZ(i, Math.cos(a) * r + Math.sin(t + i) * 0.3 * age, WATER_Y + age * 8, Math.sin(a) * r * 0.6 - 0.8);
      co.setXYZW(i, 1, 1, 1, st.openSteam * 0.16 * Math.sin(age * Math.PI));
    }
    po.needsUpdate = true; co.needsUpdate = true;
    // jet out of the whistle
    const pj = P.jet.getAttribute('position') as THREE.BufferAttribute;
    const cj = P.jet.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < pj.count; i++) {
      const age = (random('ja' + i) + t * (1.4 + random('js' + i))) % 1;
      const a = random('jang' + i) * Math.PI * 2;
      const spread = 0.15 + age * 1.6;
      pj.setXYZ(i, Math.cos(a) * spread * random('jr' + i), PIPE_TOP + 0.5 + st.weightLift + age * 7 * (0.5 + 0.5 * st.jet), Math.sin(a) * spread * random('jr2' + i));
      cj.setXYZW(i, 1, 1, 1, st.jet * 0.32 * Math.pow(1 - age, 1.3));
    }
    pj.needsUpdate = true; cj.needsUpdate = true;
  }

  /* ---- highlights ---- */
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cyan = new THREE.Color('#36c6ff');
  const hl = (m: THREE.MeshPhysicalMaterial, k: number) => { m.emissive.copy(cyan); m.emissiveIntensity = k * (0.35 + 0.35 * pulse); };
  hl(M.gasket, st.hiGasket * 1.6);
  hl(M.pipe, st.hiPipe);
  hl(M.weight, st.hiWeight * 0.3);
  hl(M.safety, st.hiSafety);
  hl(M.plug, st.hiSafety * 0.8);
  M.cutGlow.opacity = 0;
  [M.counter, M.tiles].forEach((m) => { m.opacity = st.kitchen; m.depthWrite = st.kitchen > 0.98; });
  const fl = st.flame;
  M.flame.opacity = 0.85 * fl;
  M.flameCore.opacity = 0.8 * fl;

  const bubbleRef = useMemo(() => new THREE.InstancedMesh(G.bubble, M.bubble, 110), [G, M]);
  {
    const m = new THREE.Matrix4();
    const n = Math.round(110 * st.boil);
    for (let i = 0; i < 110; i++) {
      if (i >= n) { m.makeScale(0, 0, 0); bubbleRef.setMatrixAt(i, m); continue; }
      const a = Math.PI + 0.1 + random('ba' + i) * (Math.PI - 0.2);
      const r = 0.3 + random('br' + i) * 3.3;
      const u = (random('bu' + i) + t * (0.35 + 0.4 * random('bs' + i))) % 1;
      const y = WALL + 0.1 + u * (WATER_Y - WALL - 0.15);
      const s = 0.04 + 0.1 * u * (0.5 + random('bz' + i));
      m.makeScale(s, s, s);
      m.setPosition(Math.cos(a) * r + Math.sin(t * 3 + i) * 0.05, y, Math.sin(a) * r);
      bubbleRef.setMatrixAt(i, m);
    }
    bubbleRef.instanceMatrix.needsUpdate = true;
  }

  const showKitchen = st.kitchen > 0.01;
  const flames = new Array(28).fill(0).map((_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const h = (0.38 + 0.14 * Math.sin(t * 17 + i * 2.3) + 0.06 * Math.sin(t * 31 + i)) * fl;
    return {a, h};
  });

  return (
    <>
      <ambientLight intensity={0.15} />
      <hemisphereLight args={['#fff1dc', '#1b1410', 0.4]} />
      <directionalLight position={[10, 18, 14]} intensity={3.2} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-far={80} shadow-bias={-0.0003} shadow-normalBias={0.02} />
      <directionalLight position={[-10, 6, -8]} intensity={2.0} color="#4cc9ff" />
      <pointLight position={[7, 2, 9]} intensity={30} color="#ffb46b" distance={45} />
      <pointLight position={[0, -0.2, 0]} intensity={14 * fl} color="#4d8dff" distance={8} />

      {/* kitchen */}
      {showKitchen && (
        <>
          <mesh position={[0, -2, 0]} material={M.counter} receiveShadow>
            <boxGeometry args={[80, 2.2, 18]} />
          </mesh>
          <mesh position={[0, 14, -9]} material={M.tiles} receiveShadow>
            <planeGeometry args={[80, 32]} />
          </mesh>
        </>
      )}
      {!showKitchen && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.92, 0]} receiveShadow material={M.shadow}>
          <planeGeometry args={[80, 80]} />
        </mesh>
      )}

      {/* stove */}
      <mesh position={[0, -0.76, 0]} material={M.stoveTop} receiveShadow castShadow>
        <boxGeometry args={[13, 0.3, 9]} />
      </mesh>
      <mesh position={[0, -0.5, 0]} material={M.burner} castShadow>
        <cylinderGeometry args={[1.15, 1.25, 0.24, 48]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={'g' + i} geometry={G.grate} material={M.grate} position={[Math.cos((i * Math.PI) / 2) * 2.7, -0.11, Math.sin((i * Math.PI) / 2) * 2.7]} rotation={[0, -(i * Math.PI) / 2, 0]} castShadow />
      ))}
      {flames.map(({a, h}, i) => (
        <group key={'f' + i} position={[Math.cos(a) * 1.22, -0.38 + h / 2, Math.sin(a) * 1.22]} rotation={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]}>
          <mesh geometry={G.flame} material={M.flame} scale={[1, h, 1]} />
          <mesh geometry={G.flame} material={M.flameCore} scale={[0.5, h * 0.55, 0.5]} position={[0, -h * 0.2, 0]} />
        </group>
      ))}

      {/* pot body */}
      <Revolved profile={POT} mat={M.pot} capMat={M.potCut} front={st.front} />
      <mesh geometry={G.bodyBracket} material={M.bracket} castShadow />
      <mesh geometry={G.bodyHandle} material={M.bakelite} castShadow />

      {/* water + bubbles + steam */}
      <Revolved profile={WATER} mat={M.water} capMat={M.waterCap} front={0} shadows={false} />
      <primitive object={bubbleRef} />
      <points geometry={P.steamIn} material={M.steamIn} visible={st.steam > 0.01} />
      <points geometry={P.steamOut} material={M.steamOut} visible={st.openSteam > 0.01} />

      {/* cut flash */}
      <mesh position={[0, 2.8, 0.02]} material={M.cutGlow} visible={false}>
        <planeGeometry args={[9, 7.5]} />
      </mesh>

      {/* lid assembly */}
      <group position={[0, st.lidLift, 0]}>
        <Revolved profile={LID} mat={M.lid} capMat={M.potCut} front={st.front} />
        <Revolved profile={GASKET} mat={M.gasket} front={st.front} shadows={false} />
        <Revolved profile={PIPE} mat={M.pipe} front={st.front} />
        <Revolved profile={WEIGHT} mat={M.weight} front={st.front} position={[0, WEIGHT_BASE + st.weightLift, 0]} />
        <Revolved profile={SAFETY} mat={M.safety} front={st.front} position={[SAFETY_X, 4.84, 0]} />
        <mesh position={[SAFETY_X, 5.31, 0]} material={M.plug}>
          <cylinderGeometry args={[0.13, 0.13, 0.05, 24]} />
        </mesh>
        <mesh geometry={G.lidBracket} material={M.bracket} castShadow />
        <mesh geometry={G.lidHandle} material={M.bakelite} castShadow />
        <points geometry={P.jet} material={M.jet} visible={st.jet > 0.01} />
      </group>

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.9} distanceFalloff={0.6} intensity={2.0} quality="medium" halfRes />
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.9} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
        <Vignette offset={0.28} darkness={0.55} />
        <Noise opacity={0.03} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};

export const CookerScene: React.FC = () => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
      camera={{fov: 50, position: [0, 4, 20]}} style={{position: 'absolute', inset: 0}}>
      <World />
    </ThreeCanvas>
  );
};
