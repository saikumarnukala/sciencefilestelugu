import React, {useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {useThree} from '@react-three/fiber';
import {EffectComposer, Bloom, N8AO, ToneMapping, Vignette, Noise, SMAA} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import * as THREE from 'three';
import {backgroundTexture, studioEnvironment} from '../pinlock/materials';
import {zipState, camAt, sepAt, slopeAt, leftY, rightY, heroPose, N, HEAD, S_HALF, STOP_TOP, STOP_BOT, PITCH} from './state';

const TW = 0.42; // tooth width along Y

/** Tooth side profile (u toward the axis, v = thickness): bump on top, hollow underneath. m = ±1 mirrors. */
function toothGeometry(m: number) {
  const s = new THREE.Shape();
  s.moveTo(m * -0.3, -0.14);
  s.lineTo(m * 0.6, -0.14);
  s.quadraticCurveTo(m * 0.75, 0.1, m * 0.9, -0.14); // hollow
  s.lineTo(m * 0.98, -0.14);
  s.quadraticCurveTo(m * 1.12, 0, m * 0.98, 0.14); // rounded head
  s.lineTo(m * 0.9, 0.14);
  s.quadraticCurveTo(m * 0.75, 0.38, m * 0.6, 0.14); // bump (hook)
  s.lineTo(m * -0.3, 0.14);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: TW - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10});
  g.rotateX(Math.PI / 2); // profile -> XZ plane, width along -Y
  g.translate(0, (TW - 0.06) / 2, 0);
  g.computeVertexNormals();
  return g;
}

function roundedShape(x0: number, y0: number, x1: number, y1: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
function plateShape() {
  const s = new THREE.Shape();
  const pts: [number, number][] = [[-1.0, -S_HALF], [1.0, -S_HALF], [1.8, S_HALF], [-1.8, S_HALF]];
  s.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => s.lineTo(...p));
  s.closePath();
  return s;
}

function fabricTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b2f5c';
  g.fillRect(0, 0, 512, 512);
  for (let i = -512; i < 1024; i += 6) {
    g.strokeStyle = i % 12 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.18)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 512, 512); g.stroke();
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.06})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 14);
  t.anisotropy = 8;
  return t;
}

const ROWS = 220;
function tapeGeometry() {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(ROWS * 3 * 3);
  const uv = new Float32Array(ROWS * 3 * 2);
  const idx: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < 3; c++) {
      uv[(r * 3 + c) * 2] = c / 2;
      uv[(r * 3 + c) * 2 + 1] = r / (ROWS - 1);
    }
    if (r < ROWS - 1) for (let c = 0; c < 2; c++) {
      const a = r * 3 + c, b = a + 1, d = a + 3, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const TAPE_Y0 = STOP_BOT - 0.6, TAPE_Y1 = STOP_TOP + 0.9;

const World: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = zipState(t);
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

  const G = useMemo(() => {
    const plate = new THREE.ExtrudeGeometry(plateShape(), {depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.06, bevelSegments: 3});
    const wedgeS = new THREE.Shape([new THREE.Vector2(-0.26, S_HALF), new THREE.Vector2(0.26, S_HALF), new THREE.Vector2(0, 0.05)]);
    const wedge = new THREE.ExtrudeGeometry(wedgeS, {depth: 0.6, bevelEnabled: false});
    wedge.translate(0, 0, -0.3);
    const bridge = new THREE.TorusGeometry(0.34, 0.08, 10, 24, Math.PI);
    bridge.rotateX(Math.PI / 2);
    bridge.rotateZ(Math.PI / 2);
    const tabS = roundedShape(-0.4, -2.6, 0.4, 0.15, 0.3);
    tabS.holes.push(roundedShape(-0.2, -0.38, 0.2, -0.04, 0.08) as unknown as THREE.Path);
    const tab = new THREE.ExtrudeGeometry(tabS, {depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2});
    const yBar = new THREE.BoxGeometry(0.09, 1, 0.02);
    return {L: toothGeometry(1), R: toothGeometry(-1), plate, wedge, bridge, tab, tapeL: tapeGeometry(), tapeR: tapeGeometry(), yBar};
  }, []);

  const M = useMemo(() => {
    const fab = fabricTexture();
    const chrome = (c: string, r: number) => new THREE.MeshPhysicalMaterial({color: c, metalness: 1, roughness: r, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 2.0});
    return {
      teethL: new THREE.MeshPhysicalMaterial({color: '#ffffff', metalness: 0.9, roughness: 0.28, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.8}),
      teethR: new THREE.MeshPhysicalMaterial({color: '#ffffff', metalness: 0.9, roughness: 0.28, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.8}),
      hero: new THREE.MeshPhysicalMaterial({color: '#f0b850', metalness: 0.85, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 2.6}),
      tape: new THREE.MeshPhysicalMaterial({map: fab, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#5a78c0'), sheenRoughness: 0.5, side: THREE.DoubleSide}),
      plateTop: Object.assign(chrome('#d4d9de', 0.22), {transparent: true}),
      plateBot: chrome('#b9c0c7', 0.3),
      wedge: chrome('#c9cfd5', 0.25),
      tab: Object.assign(chrome('#dde2e6', 0.18), {transparent: true}),
      stop: chrome('#c7cdd3', 0.3),
      glow: new THREE.MeshBasicMaterial({color: new THREE.Color('#36c6ff').multiplyScalar(2.2), transparent: true, toneMapped: false, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending}),
      shadow: new THREE.ShadowMaterial({opacity: 0.33}),
    };
  }, []);

  /* ---- teeth instances ---- */
  const inst = useMemo(() => {
    const l = new THREE.InstancedMesh(G.L, M.teethL, N);
    const r = new THREE.InstancedMesh(G.R, M.teethR, N);
    l.castShadow = r.castShadow = true;
    l.receiveShadow = r.receiveShadow = true;
    return {l, r};
  }, [G, M]);

  const BRASS = new THREE.Color('#e6ab45');
  const GREEN = new THREE.Color('#3ee08f');
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
  const tugX = 0.05 * st.tug;
  const throat = st.ys - S_HALF;
  for (let i = 0; i < N; i++) {
    for (const side of [-1, 1] as const) {
      const y = side < 0 ? leftY(i) : rightY(i);
      const sep = sepAt(y, st.ys);
      const s = slopeAt(y, st.ys);
      const x = side * (HEAD + sep + (sep === 0 ? tugX * 0.4 : 0));
      e.set(0, 0, side < 0 ? Math.atan(s) : -Math.atan(s));
      q.setFromEuler(e);
      const hidden = side < 0 && i === st.heroIndex && st.hero > 0.01;
      sc.setScalar(hidden ? 0 : 1);
      pv.set(x, y, 0);
      tmpM.compose(pv, q, sc);
      const m = side < 0 ? inst.l : inst.r;
      m.setMatrixAt(i, tmpM);
      // tint: freshly locked teeth just below the throat glow green in the lock close-up
      const d = throat - y;
      const g = st.hiLock * (d > -0.1 && d < 2.2 ? 1 - d / 2.2 : 0);
      col.copy(BRASS).lerp(GREEN, Math.max(0, g) * 0.8);
      m.setColorAt(i, col);
    }
  }
  inst.l.instanceMatrix.needsUpdate = inst.r.instanceMatrix.needsUpdate = true;
  if (inst.l.instanceColor) inst.l.instanceColor.needsUpdate = true;
  if (inst.r.instanceColor) inst.r.instanceColor.needsUpdate = true;
  M.teethL.emissive.set('#ff7a1a');
  M.teethL.emissiveIntensity = 0.55 * st.stagger;
  M.teethR.emissive.set('#1aa8ff');
  M.teethR.emissiveIntensity = 0.55 * st.stagger;

  /* ---- tapes follow the teeth ---- */
  for (const [geo, side] of [[G.tapeL, -1], [G.tapeR, 1]] as const) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let r = 0; r < ROWS; r++) {
      const y = TAPE_Y0 + (r / (ROWS - 1)) * (TAPE_Y1 - TAPE_Y0);
      const sep = y < STOP_BOT + 0.2 ? 0 : sepAt(Math.min(y, STOP_TOP), st.ys);
      const inner = side * (HEAD + sep - 0.4);
      const wave = 0.04 * Math.sin(y * 1.7 + side);
      for (let c = 0; c < 3; c++) {
        const w = (c / 2) * (3.4 + 0.25 * st.tug);
        pos.setXYZ(r * 3 + c, inner + side * w, y, -0.02 + wave * (c / 2));
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  /* ---- highlights ---- */
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  M.wedge.emissive.set('#36c6ff');
  M.wedge.emissiveIntensity = st.hiWedge * (0.35 + 0.4 * pulse);
  M.stop.emissive.set('#36c6ff');
  M.stop.emissiveIntensity = st.hiStops * (0.3 + 0.4 * pulse);
  M.plateTop.opacity = M.tab.opacity = st.front;
  M.plateTop.depthWrite = M.tab.depthWrite = st.front > 0.98;
  M.glow.opacity = st.hiY * (0.6 + 0.3 * pulse);

  const h = heroPose(st);
  const topSep = sepAt(STOP_TOP, st.ys);
  const topSlope = slopeAt(STOP_TOP, st.ys);
  // Y-shaped channel centre-lines (left arm, right arm, stem)
  const arm = (side: number): [THREE.Vector3, THREE.Vector3] => [new THREE.Vector3(side * 0.95, S_HALF, 0), new THREE.Vector3(0, -0.25, 0)];
  const barProps = (a: THREE.Vector3, b: THREE.Vector3) => {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const ang = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    return {position: [mid.x, mid.y, 0.5] as [number, number, number], rotation: [0, 0, ang] as [number, number, number], scale: [1, len, 1] as [number, number, number]};
  };

  return (
    <>
      <ambientLight intensity={0.2} />
      <hemisphereLight args={['#eaf4ff', '#1a1410', 0.45]} />
      <directionalLight position={[6, 10, 14]} intensity={3.4} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-far={60} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight position={[-9, 4, 6]} intensity={0.9} color="#a8dcff" />
      <pointLight position={[4, -6, 8]} intensity={25} color="#ffb46b" distance={40} />

      <mesh position={[0, 0, -1.2]} material={M.shadow} receiveShadow>
        <planeGeometry args={[90, 90]} />
      </mesh>

      {/* tapes + teeth */}
      <mesh geometry={G.tapeL} material={M.tape} receiveShadow castShadow />
      <mesh geometry={G.tapeR} material={M.tape} receiveShadow castShadow />
      <primitive object={inst.l} />
      <primitive object={inst.r} />

      {/* stops */}
      <mesh position={[0, STOP_BOT, 0]} material={M.stop} castShadow>
        <boxGeometry args={[2.6, 0.5, 0.42]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (HEAD + topSep - 0.2), STOP_TOP, 0]} rotation={[0, 0, side * -Math.atan(topSlope)]} material={M.stop} castShadow>
          <boxGeometry args={[0.9, 0.32, 0.38]} />
        </mesh>
      ))}

      {/* slider */}
      <group position={[0, st.ys, 0]}>
        <mesh geometry={G.plate} material={M.plateBot} position={[0, 0, -0.44]} castShadow receiveShadow />
        <mesh geometry={G.wedge} material={M.wedge} castShadow />
        <mesh geometry={G.plate} material={M.plateTop} position={[0, 0, 0.3]} castShadow={st.front > 0.5} visible={st.front > 0.01} />
        <mesh geometry={G.bridge} material={M.tab} position={[0, 0.2, 0.44]} visible={st.front > 0.01} />
        <group position={[0, 0.2, 0.7]} rotation={[-0.32, 0, 0]} visible={st.front > 0.01}>
          <mesh geometry={G.tab} material={M.tab} castShadow={st.front > 0.5} />
        </group>
        {st.hiY > 0.01 && (
          <>
            <mesh geometry={G.yBar} material={M.glow} {...barProps(...arm(-1))} renderOrder={10} />
            <mesh geometry={G.yBar} material={M.glow} {...barProps(...arm(1))} renderOrder={10} />
            <mesh geometry={G.yBar} material={M.glow} {...barProps(new THREE.Vector3(0, -0.25, 0), new THREE.Vector3(0, -S_HALF, 0))} renderOrder={10} />
          </>
        )}
      </group>

      {/* hero tooth close-up */}
      {st.hero > 0.01 && (
        <group position={h.pos} rotation={[0, h.spin, 0]} scale={h.scale}>
          <group rotation={[h.tilt, 0, 0]}>
            <mesh geometry={G.L} material={M.hero} position={[-0.35 * st.hero, 0, 0]} castShadow />
          </group>
        </group>
      )}

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.6} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes />
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.8} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
        <Vignette offset={0.28} darkness={0.55} />
        <Noise opacity={0.03} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};

export const ZipperScene: React.FC = () => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
      camera={{fov: 50, position: [0, 0, 30]}} style={{position: 'absolute', inset: 0}}>
      <World />
    </ThreeCanvas>
  );
};

export {PITCH};
