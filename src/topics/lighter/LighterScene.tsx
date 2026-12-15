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
import {lState, camAt, CRYSTAL, SPRING_BASE, TIP_Y, BURNER, WIRE_TOP} from './state';

type P = [number, number][];
const HANDLE: P = [
  [0, -7.3], [0.72, -7.3], [0.86, -7.12], [0.96, -6.0], [1.02, -4.2], [0.93, -2.0], [0.72, -0.6], [0.46, 0.1], [0.34, 0.55],
  [0.27, 0.55], [0.38, 0.1], [0.64, -0.6], [0.85, -2.0], [0.94, -4.2], [0.88, -6.0], [0.78, -7.02], [0, -7.02],
];
const TUBE: P = [[0.24, 0.3], [0.3, 0.3], [0.3, 11.4], [0.24, 11.4]];
const HEAD: P = [[0.3, 11.3], [0.44, 11.45], [0.44, 12.1], [0.37, 12.1], [0.37, 11.55], [0.27, 11.45]];

const World: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = lState(t);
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
    return {
      handle: std('#d0222c', 0.05, 0.32, {clearcoat: 1, clearcoatRoughness: 0.12}),
      handleCut: std('#7a1018', 0.0, 0.6),
      steel: std('#dfe4e9', 0.95, 0.3, {roughnessMap: brushed, envMapIntensity: 2.2}),
      steelCut: std('#8c959e', 0.7, 0.45),
      button: std('#1b1b1e', 0, 0.55, {clearcoat: 0.3}),
      hammer: std('#b8c0c8', 1, 0.22, {envMapIntensity: 2.2}),
      spring: std('#e8ecef', 1, 0.2, {envMapIntensity: 2.4}),
      crystal: new THREE.MeshPhysicalMaterial({color: '#f1e3b6', roughness: 0.15, transmission: 0.35, thickness: 0.5, ior: 1.55, clearcoat: 1, transparent: true, emissive: new THREE.Color('#36c6ff')}),
      cap: std('#c9a24a', 1, 0.3),
      wire: std('#d2783a', 1, 0.3, {emissive: new THREE.Color('#ffd84d')}),
      atom: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.3, metalness: 0.1}),
      pulse: new THREE.MeshBasicMaterial({color: new THREE.Color('#9fe8ff').multiplyScalar(4), toneMapped: false}),
      spark: new THREE.MeshBasicMaterial({color: new THREE.Color('#bfe9ff').multiplyScalar(6), toneMapped: false}),
      glow: new THREE.SpriteMaterial({map: puffTexture(), color: new THREE.Color('#7fd8ff').multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}),
      strikeGlow: new THREE.SpriteMaterial({map: puffTexture(), color: new THREE.Color('#ffffff').multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}),
      brass: std('#b48a3a', 1, 0.35),
      stove: std('#0b0c0f', 0.3, 0.12, {clearcoat: 1, clearcoatRoughness: 0.05}),
      flame: new THREE.MeshBasicMaterial({color: new THREE.Color('#2f7dff').multiplyScalar(3), transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false}),
      flameCore: new THREE.MeshBasicMaterial({color: new THREE.Color('#bfe0ff').multiplyScalar(2.5), transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false}),
      shadow: new THREE.ShadowMaterial({opacity: 0.35}),
    };
  }, []);

  const G = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 9, n = 260;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.34, i / n, Math.sin(a) * 0.34));
    }
    const spring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.045, 8, false);
    const wire = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, CRYSTAL.y1, 0), new THREE.Vector3(0, WIRE_TOP, 0)), 64, 0.05, 8, false);
    return {spring, wire, flame: new THREE.ConeGeometry(0.07, 1, 10, 1, true), atom: new THREE.SphereGeometry(1, 14, 12)};
  }, []);

  /* highlights */
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.crystal.emissive.copy(cy).lerp(new THREE.Color('#ffffff'), Math.min(1, st.strike));
  M.crystal.emissiveIntensity = st.hiCrystal * (0.3 + 0.3 * pulse) + 1.6 * st.strike + st.hiParts * 0.15;
  M.crystal.opacity = st.lattice > 0.01 ? 1 - 0.75 * st.lattice : 1;
  M.crystal.depthWrite = st.lattice < 0.01;
  M.wire.emissiveIntensity = st.hiWire * (0.4 + 0.5 * pulse) + (st.pulse >= 0 ? 0.25 : 0);
  M.hammer.emissive.copy(cy);
  M.hammer.emissiveIntensity = st.hiParts * 0.12;
  M.spring.emissive.copy(cy);
  M.spring.emissiveIntensity = st.hiParts * 0.12;
  M.flame.opacity = 0.85 * st.flame;
  M.flameCore.opacity = 0.8 * st.flame;

  const hammerTop = st.hammerY + 0.3;
  const hammerBot = st.hammerY - 0.3;
  const springLen = Math.max(0.3, hammerBot - SPRING_BASE);

  /* lattice of atoms inside the crystal */
  const lattice = useMemo(() => new THREE.InstancedMesh(G.atom, M.atom, 6 * 9 * 2), [G, M]);
  {
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const red = new THREE.Color('#ff4d5e'), blue = new THREE.Color('#3aa0ff'), base = new THREE.Color('#e8e0c8');
    const mid = (CRYSTAL.y0 + CRYSTAL.y1) / 2;
    let i = 0;
    for (let ix = 0; ix < 6; ix++) for (let iy = 0; iy < 9; iy++) for (let iz = 0; iz < 2; iz++) {
      const x = -0.2 + ix * 0.08;
      let y = CRYSTAL.y0 + 0.1 + iy * 0.1;
      y = mid + (y - mid) * (1 - 0.14 * st.squeeze);
      const z = 0.08 + iz * 0.1;
      const jig = 0.006 * Math.sin(t * 20 + i);
      const sc = st.lattice > 0.01 ? 0.03 : 0;
      m.makeScale(sc, sc, sc);
      m.setPosition(x + jig, y, z);
      lattice.setMatrixAt(i, m);
      const k = (y - mid) / 0.45; // -1 bottom .. +1 top
      col.copy(base).lerp(k > 0 ? red : blue, st.charge * Math.min(1, Math.abs(k) * 1.4));
      lattice.setColorAt(i, col);
      i++;
    }
    lattice.instanceMatrix.needsUpdate = true;
    if (lattice.instanceColor) lattice.instanceColor.needsUpdate = true;
  }

  /* spark bolt: jagged tube re-randomised every frame */
  const sparkGeo = useMemo(() => {
    if (st.spark < 0.05) return null;
    const a = new THREE.Vector3(0.06, TIP_Y + 0.02, 0.04), b = new THREE.Vector3(0.38, TIP_Y + 0.16, 0.04);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const p = a.clone().lerp(b, i / 6);
      if (i > 0 && i < 6) p.add(new THREE.Vector3(0, (random('sy' + frame + i) - 0.5) * 0.09, (random('sz' + frame + i) - 0.5) * 0.06));
      pts.push(p);
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 24, 0.012, 5, false);
  }, [frame, st.spark]);

  const pulseY = st.pulse >= 0 ? CRYSTAL.y1 + (WIRE_TOP - CRYSTAL.y1) * st.pulse : null;
  const flames = new Array(30).fill(0).map((_, i) => {
    const a = (i / 30) * Math.PI * 2;
    const h = (0.32 + 0.12 * Math.sin(t * 17 + i * 2.3) + 0.05 * Math.sin(t * 31 + i)) * st.flame;
    return {a, h};
  });

  return (
    <>
      <ambientLight intensity={0.2} />
      <hemisphereLight args={['#eaf4ff', '#1a1410', 0.45]} />
      <directionalLight position={[8, 14, 12]} intensity={3.0} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={16} shadow-camera-bottom={-10} shadow-camera-far={60} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight position={[-9, 5, 6]} intensity={1.0} color="#a8dcff" />
      <pointLight position={[4, -4, 7]} intensity={22} color="#ffb46b" distance={30} />
      {st.strike > 0.05 && <pointLight position={[0.6, (CRYSTAL.y0 + CRYSTAL.y1) / 2, 0.8]} intensity={8 * st.strike} color="#bfe9ff" distance={4} />}
      {st.spark > 0.05 && <pointLight position={[0.25, TIP_Y + 0.1, 0.4]} intensity={6 * st.spark} color="#9fd8ff" distance={5} />}
      {st.flame > 0.05 && <pointLight position={[BURNER.x, BURNER.y + 0.4, 0]} intensity={14 * st.flame} color="#4d8dff" distance={7} />}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -7.32, 0]} receiveShadow material={M.shadow}>
        <planeGeometry args={[80, 80]} />
      </mesh>

      {/* shell */}
      <Revolved profile={HANDLE} mat={M.handle} capMat={M.handleCut} front={st.front} />
      <Revolved profile={TUBE} mat={M.steel} capMat={M.steelCut} front={st.front} />
      <Revolved profile={HEAD} mat={M.steel} capMat={M.steelCut} front={st.front} />

      {/* button on the +x side */}
      <mesh position={[0.98 - 0.22 * st.press, -3.2, 0]} material={M.button} castShadow>
        <boxGeometry args={[0.32, 1.0, 0.55]} />
      </mesh>

      {/* mechanism */}
      <mesh position={[0, SPRING_BASE - 0.06, 0]} material={M.hammer}>
        <cylinderGeometry args={[0.5, 0.5, 0.12, 32]} />
      </mesh>
      <mesh geometry={G.spring} material={M.spring} position={[0, SPRING_BASE, 0]} scale={[1, springLen, 1]} castShadow />
      <mesh position={[0, st.hammerY, 0]} material={M.hammer} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.6, 40]} />
      </mesh>
      <mesh position={[0, hammerTop + 0.05, 0]} material={M.hammer}>
        <cylinderGeometry args={[0.12, 0.2, 0.1, 24]} />
      </mesh>
      <mesh position={[0, CRYSTAL.y0 - 0.05, 0]} material={M.cap}>
        <cylinderGeometry args={[0.34, 0.34, 0.1, 32]} />
      </mesh>
      <mesh position={[0, (CRYSTAL.y0 + CRYSTAL.y1) / 2, 0]} material={M.crystal} castShadow>
        <cylinderGeometry args={[CRYSTAL.r, CRYSTAL.r, CRYSTAL.y1 - CRYSTAL.y0, 40]} />
      </mesh>
      <mesh position={[0, CRYSTAL.y1 + 0.05, 0]} material={M.cap}>
        <cylinderGeometry args={[0.34, 0.34, 0.1, 32]} />
      </mesh>
      <primitive object={lattice} />
      {st.strike > 0.05 && <sprite material={M.strikeGlow} position={[0, CRYSTAL.y0 - 0.1, 0.35]} scale={[1.6 * st.strike, 1.6 * st.strike, 1]} />}

      {/* wire + electrode */}
      <mesh geometry={G.wire} material={M.wire} />
      <mesh position={[0, TIP_Y, 0]} material={M.wire}>
        <sphereGeometry args={[0.07, 16, 12]} />
      </mesh>
      {pulseY !== null && (
        <>
          <mesh position={[0, pulseY, 0.02]} material={M.pulse}>
            <sphereGeometry args={[0.11, 16, 12]} />
          </mesh>
          <sprite material={M.glow} position={[0, pulseY, 0.1]} scale={[1.2, 1.2, 1]} />
          <pointLight position={[0, pulseY, 0.5]} intensity={4} color="#9fe8ff" distance={3} />
        </>
      )}

      {/* spark */}
      {sparkGeo && (
        <>
          <mesh geometry={sparkGeo} material={M.spark} />
          <sprite material={M.glow} position={[0.22, TIP_Y + 0.09, 0.1]} scale={[0.45 * st.spark, 0.45 * st.spark, 1]} />
        </>
      )}

      {/* stove burner beside the tip */}
      {st.burner > 0.01 && (
        <group position={[BURNER.x, BURNER.y, 0]} scale={st.burner}>
          <mesh position={[0.6, -0.32, 0]} material={M.stove} receiveShadow>
            <boxGeometry args={[4.2, 0.18, 3.2]} />
          </mesh>
          <mesh position={[0, -0.12, 0]} material={M.brass} castShadow>
            <cylinderGeometry args={[BURNER.r, BURNER.r + 0.1, 0.22, 48]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={M.button}>
            <cylinderGeometry args={[BURNER.r * 0.72, BURNER.r * 0.72, 0.1, 40]} />
          </mesh>
          {flames.map(({a, h}, i) => (
            <group key={i} position={[Math.cos(a) * BURNER.r, 0.02 + h / 2, Math.sin(a) * BURNER.r]} rotation={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]}>
              <mesh geometry={G.flame} material={M.flame} scale={[1, h, 1]} />
              <mesh geometry={G.flame} material={M.flameCore} scale={[0.5, h * 0.55, 0.5]} position={[0, -h * 0.2, 0]} />
            </group>
          ))}
        </group>
      )}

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

export const LighterScene: React.FC = () => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
      camera={{fov: 50, position: [0, 3, 28]}} style={{position: 'absolute', inset: 0}}>
      <World />
    </ThreeCanvas>
  );
};
