// Shared 3D stage: camera rig, studio lights, shadow floor, post stack. Topics only build their objects.
import React, {useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useVideoConfig, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import {EffectComposer, Bloom, N8AO, ToneMapping, Vignette, Noise, SMAA} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import * as THREE from 'three';
import {backgroundTexture, studioEnvironment} from '../topics/pinlock/materials';
import {ease, clamp01, TL} from '../timeline';

export type V3 = [number, number, number];
export type Cam = {pos: V3; target: V3; fov: number};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** Camera that eases from the previous shot's end pose to this shot's pose, plus a slow drift. */
export function makeCam(tl: TL, CAM: Record<string, (p: number) => Cam>, orbit: string[] = ['object', 'outro'], orbitAmt = 5) {
  return (time: number): Cam => {
    const {s, idx, p, lt} = tl.sceneAt(time);
    const to = CAM[s.shot](p);
    const from = idx > 0 ? CAM[tl.scenes[idx - 1].shot](1) : to;
    const k = ease(lt / Math.min(1.6, s.dur * 0.5));
    const pos = lerp3(from.pos, to.pos, k);
    const target = lerp3(from.target, to.target, k);
    pos[0] += 0.2 * Math.sin(time * 0.5);
    if (orbit.includes(s.shot)) pos[0] -= orbitAmt * clamp01(lt / s.dur);
    return {pos, target, fov: lerp(from.fov, to.fov, k)};
  };
}

export function useT() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return frame / fps;
}

const Rig: React.FC<{cam: Cam}> = ({cam}) => {
  const {camera, gl, scene} = useThree();
  useMemo(() => {
    scene.environment = studioEnvironment(gl);
    scene.background = backgroundTexture();
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
  }, [gl, scene]);
  const pc = camera as THREE.PerspectiveCamera;
  pc.position.set(...cam.pos);
  pc.fov = cam.fov;
  pc.near = 0.02;
  pc.far = 300;
  pc.updateProjectionMatrix();
  pc.lookAt(...cam.target);
  return null;
};

export const Lights: React.FC<{size?: number; warm?: number}> = ({size = 14, warm = 20}) => (
  <>
    <ambientLight intensity={0.2} />
    <hemisphereLight args={['#eaf4ff', '#1a1410', 0.45]} />
    <directionalLight position={[8, 16, 12]} intensity={3.0} castShadow shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size + 2} shadow-camera-bottom={-6} shadow-camera-far={60} shadow-bias={-0.0004} shadow-normalBias={0.02} />
    <directionalLight position={[-9, 6, 6]} intensity={1.0} color="#a8dcff" />
    <pointLight position={[4, 3, 8]} intensity={warm} color="#ffb46b" distance={30} />
  </>
);

export const Floor: React.FC<{y?: number; opacity?: number}> = ({y = 0, opacity = 0.35}) => {
  const m = useMemo(() => new THREE.ShadowMaterial({opacity}), [opacity]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y - 0.01, 0]} receiveShadow material={m}>
      <planeGeometry args={[80, 80]} />
    </mesh>
  );
};

export const Post: React.FC<{bloom?: number; threshold?: number}> = ({bloom = 1.0, threshold = 0.85}) => (
  <EffectComposer multisampling={0} enableNormalPass={false}>
    <N8AO aoRadius={0.6} distanceFalloff={0.6} intensity={2.0} quality="medium" halfRes />
    <Bloom mipmapBlur luminanceThreshold={threshold} luminanceSmoothing={0.2} intensity={bloom} radius={0.7} />
    <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    <SMAA />
    <Vignette offset={0.28} darkness={0.55} />
    <Noise opacity={0.03} blendFunction={BlendFunction.OVERLAY} />
  </EffectComposer>
);

/** Full-frame canvas with camera rig; children are the world. */
export const Stage: React.FC<{camAt: (t: number) => Cam; children: React.ReactNode}> = ({camAt, children}) => {
  const {width, height} = useVideoConfig();
  const t = useT();
  return (
    <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
      camera={{fov: 50, position: [0, 3, 28]}} style={{position: 'absolute', inset: 0}}>
      <Rig cam={camAt(t)} />
      {children}
    </ThreeCanvas>
  );
};

export const glowMat = (c: string, k: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, transparent: true, opacity, depthWrite: false});

/** Points geometry with n positions (+ optional colors). */
export function pointsGeo(n: number, colors = false) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
