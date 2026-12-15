import React, {useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig, random} from 'remotion';
import {useThree} from '@react-three/fiber';
import {EffectComposer, Bloom, N8AO, ToneMapping, Vignette, Noise, SMAA} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import * as THREE from 'three';
import {
  PIN_X, KEY_PIN_LEN, DRIVER_LEN, SHEAR_Y, SPRING_TOP, RIGHT_CUTS, WRONG_CUTS, KEY_TIP, KEY_OUT, EXPLODE_PIN,
  DOOR, HINGE, CAM_X, LOBE_R, BOLT, keyProfilePts, lockState, camAt, blockingPins, explodeOffsets,
} from './state';
import {brushedTexture, woodTexture, plasterTexture, backgroundTexture, studioEnvironment} from './materials';

const HX0 = -3, HX1 = 2.7, HY0 = -1.5, HY1 = 3.6, HD = 1.4;
const PX0 = -2.6, PX1 = 2.7;
const CH = 0.23;
const PIN_R = 0.17;
const BV = 0.04; // bevel

/* ------------------------------ geometry ------------------------------ */
function housingBackGeometry() {
  const s = new THREE.Shape();
  s.moveTo(HX0, HY0);
  s.lineTo(HX1, HY0);
  s.lineTo(HX1, -1.02);
  s.lineTo(PX0 - 0.02, -1.02);
  s.lineTo(PX0 - 0.02, 1.02);
  PIN_X.forEach((x) => {
    s.lineTo(x - CH, 1.02);
    s.lineTo(x - CH, SPRING_TOP);
    s.lineTo(x + CH, SPRING_TOP);
    s.lineTo(x + CH, 1.02);
  });
  s.lineTo(HX1, 1.02);
  s.lineTo(HX1, HY1);
  s.lineTo(HX0, HY1);
  s.closePath();
  const depth = HD - 2 * BV;
  const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 3, curveSegments: 4});
  g.translate(0, 0, -(depth + BV));
  return g;
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

function housingFrontGeometry() {
  return new THREE.ExtrudeGeometry(roundedRect(HX0, HY0, HX1, HY1, 0.2), {
    depth: HD - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3,
  });
}

/** Revolve a (radius, x) profile around the X axis; half = 'back' | 'front' | 'full'. */
function revolveX(profile: [number, number][], half: 'back' | 'front' | 'full', seg = 64) {
  const pts = profile.map(([r, x]) => new THREE.Vector2(r, x));
  const phiStart = half === 'back' ? Math.PI / 2 : half === 'front' ? -Math.PI / 2 : 0;
  const g = new THREE.LatheGeometry(pts, seg, phiStart, half === 'full' ? Math.PI * 2 : Math.PI);
  g.rotateZ(-Math.PI / 2); // lathe Y axis -> world +X
  return g;
}
const chamferedCyl = (r: number, x0: number, x1: number, c: number): [number, number][] => [
  [0, x0], [r - c, x0], [r, x0 + c], [r, x1 - c], [r - c, x1], [0, x1],
];

/** Pin profile revolved around Y (pins stand vertically). */
function pinGeometry(len: number, pointed: boolean) {
  const r = PIN_R;
  const prof: [number, number][] = pointed
    ? [[0, 0], [0.1, 0.07], [r, 0.14], [r, len - 0.03], [r - 0.03, len], [0, len]]
    : [[0, 0], [r - 0.03, 0], [r, 0.03], [r, len - 0.03], [r - 0.03, len], [0, len]];
  return new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 40);
}

function keyGeometry(cuts: number[]) {
  const prof = keyProfilePts(cuts);
  const s = new THREE.Shape();
  s.moveTo(KEY_TIP + 0.12, -0.5);
  s.lineTo(3.0, -0.5);
  s.lineTo(3.0, -0.95);
  s.lineTo(4.4, -0.95);
  s.quadraticCurveTo(4.9, -0.95, 4.9, -0.45);
  s.lineTo(4.9, 0.95);
  s.quadraticCurveTo(4.9, 1.45, 4.4, 1.45);
  s.lineTo(3.0, 1.45);
  s.lineTo(3.0, 0.62);
  for (let i = prof.length - 1; i >= 0; i--) s.lineTo(prof[i][0], prof[i][1]);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(4.25, 0.25, 0.22, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.12, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2});
  g.translate(0, 0, -0.06);
  return g;
}

function springGeometry() {
  const turns = 7, r = 0.13, pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 240; i++) {
    const t = i / 240, a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, t, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.024, 10, false);
}

/** Cam: disc + lobe, in the YZ plane at CAM_X; lobe points down (-Y). */
function camGeometry() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.75, -Math.PI / 2 + 0.45, Math.PI * 1.5 - 0.45, false);
  s.lineTo(-0.28, -LOBE_R + 0.15);
  s.quadraticCurveTo(0, -LOBE_R - 0.08, 0.28, -LOBE_R + 0.15);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2});
  g.translate(0, 0, -0.08);
  g.rotateY(Math.PI / 2); // shape XY -> world ZY, extrusion along X
  return g;
}

function leverGeometry() {
  // lever handle: rounded bar along +Z
  const g = new THREE.CapsuleGeometry(0.45, 7, 8, 24);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, 3.8);
  return g;
}

const Face: React.FC<{x0: number; x1: number; y0: number; y1: number; z?: number; mat: THREE.Material}> = ({x0, x1, y0, y1, z = 0.002, mat}) => (
  <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, z]} material={mat} receiveShadow>
    <planeGeometry args={[x1 - x0, y1 - y0]} />
  </mesh>
);

function std(color: string, metalness: number, roughness: number, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({color, metalness, roughness, envMapIntensity: 1.15, ...extra});
}

/* ------------------------------ scene ------------------------------ */
const World: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = lockState(t);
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

  const G = useMemo(
    () => ({
      housingBack: housingBackGeometry(),
      housingFront: housingFrontGeometry(),
      plugBack: revolveX(chamferedCyl(1, PX0, PX1, 0.06), 'back'),
      plugFront: revolveX(chamferedCyl(1, PX0, PX1, 0.06), 'front'),
      flangeBack: revolveX([[0, PX1], [1.15, PX1], [1.15, 2.86], [1.06, 2.95], [0, 2.95]], 'back'),
      flangeFront: revolveX([[0, PX1], [1.15, PX1], [1.15, 2.86], [1.06, 2.95], [0, 2.95]], 'front'),
      ring: revolveX([[1.18, 2.86], [1.55, 2.86], [1.62, 2.94], [1.55, 3.06], [1.18, 3.06]], 'full'),
      rose: revolveX([[0, 2.86], [1.7, 2.86], [1.75, 2.98], [1.4, 3.2], [0, 3.2]], 'full'),
      neck: revolveX(chamferedCyl(0.42, 3.1, 4.2, 0.05), 'full'),
      lever: leverGeometry(),
      keyRight: keyGeometry(RIGHT_CUTS),
      keyWrong: keyGeometry(WRONG_CUTS),
      spring: springGeometry(),
      keyPins: KEY_PIN_LEN.map((l) => pinGeometry(l, true)),
      driver: pinGeometry(DRIVER_LEN, false),
      cam: camGeometry(),
      tail: new THREE.BoxGeometry(0.5, 0.18, 0.5),
      bolt: (() => {
        // latch bolt: rounded bar with a slanted tip, profile in (z, y), extruded along x
        const s = new THREE.Shape();
        const {z0, z1, y0, y1} = BOLT;
        s.moveTo(z1 - 0.1, y0);
        s.lineTo(z0 + 0.45, y0);
        s.lineTo(z0, y0 + 0.3);
        s.lineTo(z0, y1 - 0.08);
        s.quadraticCurveTo(z0, y1, z0 + 0.08, y1);
        s.lineTo(z1 - 0.1, y1);
        s.quadraticCurveTo(z1, y1, z1, y1 - 0.1);
        s.lineTo(z1, y0 + 0.1);
        s.quadraticCurveTo(z1, y0, z1 - 0.1, y0);
        const d = BOLT.x1 - BOLT.x0 - 0.06;
        const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2});
        g.rotateY(-Math.PI / 2); // shape x -> world z, extrusion -> world -x
        g.translate(BOLT.x1 - 0.03, 0, 0);
        return g;
      })(),
    }),
    [],
  );

  const T = useMemo(() => ({brushed: brushedTexture(1), brushed2: brushedTexture(9), wood: woodTexture(), plaster: plasterTexture()}), []);

  const M = useMemo(() => {
    const steel = (c: string, r: number, x: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
      std(c, 1, r, {roughnessMap: T.brushed, clearcoat: 0.2, clearcoatRoughness: 0.4, ...x});
    return {
      housingCut: std('#7d8a95', 0.7, 0.45, {roughnessMap: T.brushed2}),
      housingSide: steel('#c3ccd4', 0.42),
      housingFront: std('#c9d1d8', 0.75, 0.5, {roughnessMap: T.brushed, transparent: true}),
      brass: std('#d9a93f', 1, 0.42, {roughnessMap: T.brushed, side: THREE.DoubleSide}),
      brassFront: std('#d9a93f', 1, 0.42, {roughnessMap: T.brushed, transparent: true}),
      brassCut: std('#b98a35', 0.8, 0.5, {roughnessMap: T.brushed2}),
      chrome: std('#e8edf2', 1, 0.12, {clearcoat: 1, clearcoatRoughness: 0.08}),
      dark: std('#0e1216', 0.2, 0.85),
      keyRight: steel('#e3e7ec', 0.3),
      keyWrong: steel('#8c7b70', 0.45),
      springMat: std('#a7b2bc', 1, 0.28),
      keyPins: PIN_X.map(() => std('#e7b450', 1, 0.3, {clearcoat: 0.4})),
      drivers: PIN_X.map(() => std('#d0d7de', 1, 0.26, {clearcoat: 0.4})),
      xSpring: std('#a7b2bc', 1, 0.28),
      cam: steel('#b7c0c8', 0.35),
      bolt: steel('#d4dbe1', 0.3),
      door: new THREE.MeshPhysicalMaterial({map: T.wood, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.35, transparent: true}),
      doorEdge: new THREE.MeshPhysicalMaterial({color: '#4a2a12', roughness: 0.6, transparent: true}),
      jamb: new THREE.MeshPhysicalMaterial({color: '#d8d2c6', roughness: 0.6, transparent: true}),
      wall: new THREE.MeshStandardMaterial({map: T.plaster, roughness: 0.95, transparent: true}),
      strike: std('#cfd6dc', 1, 0.25, {transparent: true}),
      roomGlow: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffcf8a').multiplyScalar(2.2), toneMapped: false}),
      shearCore: new THREE.MeshBasicMaterial({color: '#4fd8ff', transparent: true, toneMapped: false}),
      shearGlow: new THREE.MeshBasicMaterial({color: '#4fd8ff', transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false}),
      cutGlow: new THREE.MeshBasicMaterial({color: '#4fd8ff', transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}),
      shadow: new THREE.ShadowMaterial({opacity: 0.35}),
      dust: new THREE.PointsMaterial({color: new THREE.Color('#4fd8ff').multiplyScalar(1.6), size: 0.07, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}),
    };
  }, [T]);

  const dust = useMemo(() => {
    const n = 260;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (random('dx' + i) - 0.5) * 34;
      arr[i * 3 + 1] = (random('dy' + i) - 0.5) * 30;
      arr[i * 3 + 2] = (random('dz' + i) - 0.5) * 34;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return {g, base: arr.slice()};
  }, []);
  {
    const pos = dust.g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = dust.base[i * 3 + 1] + t * (0.15 + random('sp' + i) * 0.25);
      pos.setY(i, ((y + 15) % 30) - 15);
    }
    pos.needsUpdate = true;
  }

  /* ---- per-frame material state ---- */
  const setFade = (m: THREE.Material & {opacity: number}, o: number) => {
    m.opacity = o;
    m.depthWrite = o > 0.98;
  };
  setFade(M.housingFront, st.front);
  setFade(M.brassFront, st.front);
  [M.door, M.doorEdge, M.jamb, M.wall, M.strike].forEach((m) => setFade(m as any, st.doorOpacity));

  const block = blockingPins(st);
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const red = new THREE.Color('#ff2a3d');
  const cyan = new THREE.Color('#36c6ff');
  const glowOn = (m: THREE.MeshPhysicalMaterial, c: THREE.Color, k: number) => {
    m.emissive.copy(c);
    m.emissiveIntensity = k;
  };
  PIN_X.forEach((_, i) => {
    const kp = M.keyPins[i], dp = M.drivers[i];
    glowOn(kp, cyan, 0); glowOn(dp, cyan, 0);
    if (st.highlight === i) { glowOn(kp, cyan, 0.5 + 0.6 * pulse); }
    if (st.stackOut > 0.01 && i === EXPLODE_PIN) { glowOn(kp, cyan, 0.25 * st.stackOut); glowOn(dp, cyan, 0.25 * st.stackOut); }
    if (st.block > 0.01) {
      if (block[i].driver) glowOn(dp, red, 2.0 * st.block);
      if (block[i].key) glowOn(kp, red, 2.0 * st.block);
    }
  });
  glowOn(M.housingSide, cyan, 0.35 * st.hiHousing * (0.6 + 0.4 * pulse));
  glowOn(M.housingCut, cyan, 0.35 * st.hiHousing * (0.6 + 0.4 * pulse));
  glowOn(M.brass, cyan, 0.3 * st.hiPlug * (0.6 + 0.4 * pulse));
  glowOn(M.brassCut, cyan, 0.3 * st.hiPlug * (0.6 + 0.4 * pulse));
  glowOn(M.cam, cyan, 0.08 * st.hiCam * (0.5 + 0.5 * pulse));
  glowOn(M.bolt, cyan, 0.12 * st.hiCam * (0.5 + 0.5 * pulse));
  M.cam.opacity = M.bolt.opacity = st.mech;
  M.cam.transparent = M.bolt.transparent = st.mech < 0.99;

  const shearColor = new THREE.Color('#4fd8ff').lerp(new THREE.Color('#3ee08f'), st.green);
  M.shearCore.color.copy(shearColor).multiplyScalar(2.2);
  M.shearGlow.color.copy(shearColor).multiplyScalar(1.5);
  M.shearCore.opacity = st.shear;
  M.shearGlow.opacity = 0.35 * st.shear * (0.8 + 0.2 * pulse);
  M.cutGlow.opacity = 0.45 * st.cut;

  const showFront = st.front > 0.01;
  const showDoor = st.doorOpacity > 0.01;
  const topSegs: [number, number][] = [];
  let sx = PX0;
  PIN_X.forEach((px) => { topSegs.push([sx, px - 0.2]); sx = px + 0.2; });
  topSegs.push([sx, PX1]);
  const ex = explodeOffsets(st);

  return (
    <>
      <ambientLight intensity={0.15} />
      <hemisphereLight args={['#cfe9ff', '#1b1410', 0.35]} />
      <directionalLight position={[10, 16, 14]} intensity={2.6} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-far={80} shadow-bias={-0.0003} shadow-normalBias={0.02} />
      <directionalLight position={[-9, 5, -8]} intensity={2.2} color="#4cc9ff" />
      <pointLight position={[6, -2, 8]} intensity={22} color="#ffb46b" distance={40} />

      <points geometry={dust.g} material={M.dust} />
      {!showDoor && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.3, 0]} receiveShadow material={M.shadow}>
          <planeGeometry args={[80, 80]} />
        </mesh>
      )}

      {/* light from the room behind the door (seen when it opens) */}
      <mesh position={[-45, 2, 8]} rotation={[0, Math.PI / 2, 0]} material={M.roomGlow} visible={st.swing > 0.001}>
        <planeGeometry args={[120, 90]} />
      </mesh>

      {/* static wall + jamb (does not swing) */}
      {showDoor && (
        <group position={[st.doorX, 0, 0]}>
          <mesh position={[DOOR.x0 + (3.3 - DOOR.x0) / 2 - 0.2, 2, DOOR.z0 - 1.6]} material={M.jamb} castShadow receiveShadow>
            <boxGeometry args={[3.3 - DOOR.x0 + 0.4, 50, 3]} />
          </mesh>
          <mesh position={[3.0, 0.35 - 1.8, DOOR.z0 - 0.15]} material={M.strike}>
            <boxGeometry args={[0.6, 4.4, 0.12]} />
          </mesh>
          <mesh position={[DOOR.x0 + 3.5, 2, DOOR.z0 - 21]} material={M.wall} receiveShadow>
            <boxGeometry args={[3.3 - DOOR.x0 + 1.4, 50, 36]} />
          </mesh>
        </group>
      )}

      {/* everything that swings with the door */}
      <group position={[HINGE[0], 0, HINGE[1]]} rotation={[0, st.swing, 0]}>
        <group position={[-HINGE[0], 0, -HINGE[1]]}>
          {showDoor && (
            <group position={[st.doorX, 0, 0]}>
              <mesh position={[(DOOR.x0 + DOOR.x1) / 2, (DOOR.y0 + DOOR.y1) / 2, (DOOR.z0 + DOOR.z1) / 2]}
                material={[M.doorEdge, M.door, M.door, M.door, M.doorEdge, M.doorEdge]} castShadow receiveShadow>
                <boxGeometry args={[DOOR.x1 - DOOR.x0, DOOR.y1 - DOOR.y0, DOOR.z1 - DOOR.z0]} />
              </mesh>
              {/* raised panel lines */}
              {[[-14, 1.2, 10, 18], [6, 18, 10, 18]].map(([y0, z0, h, w], i) => (
                <mesh key={'pn' + i} position={[DOOR.x1 + 0.03, y0 + h / 2 + 3, z0 + w / 2 - 6]} material={M.door}>
                  <boxGeometry args={[0.12, h, w]} />
                </mesh>
              ))}
              {/* escutcheon ring + lever handle */}
              <mesh geometry={G.ring} material={M.chrome} castShadow />
              <group position={[0, 8.5, 1.2]}>
                <mesh geometry={G.rose} material={M.chrome} castShadow />
                <mesh geometry={G.neck} material={M.chrome} castShadow />
                <mesh geometry={G.lever} material={M.chrome} position={[4.2, 0, 0]} castShadow />
              </group>
            </group>
          )}

          {/* housing */}
          <mesh geometry={G.housingBack} material={[M.housingCut, M.housingSide]} castShadow receiveShadow />
          {PIN_X.map((px, i) => <Face key={'ch' + i} x0={px - CH} x1={px + CH} y0={1.0} y1={SPRING_TOP} z={-0.24} mat={M.dark} />)}
          {showFront && <mesh geometry={G.housingFront} material={M.housingFront} castShadow={st.front > 0.5} />}

          {/* cut-plane flash */}
          <mesh position={[0, 1, 0.01]} material={M.cutGlow} visible={st.cut > 0.01}>
            <planeGeometry args={[6.4, 5.6]} />
          </mesh>

          {/* driver pins + springs */}
          {PIN_X.map((px, i) => {
            const top = st.bottoms[i] + KEY_PIN_LEN[i];
            const isEx = i === EXPLODE_PIN;
            const z = isEx ? ex.z : 0;
            const dBottom = top + (isEx ? ex.driver : 0);
            const sBottom = dBottom + DRIVER_LEN + (isEx ? ex.spring - ex.driver : 0);
            const sLen = isEx && st.stackOut > 0.01 ? THREE.MathUtils.lerp(SPRING_TOP - (top + DRIVER_LEN), 1.7, st.stackOut) : SPRING_TOP - (top + DRIVER_LEN);
            return (
              <group key={'d' + i}>
                <mesh geometry={G.driver} position={[px, dBottom, z]} material={M.drivers[i]} castShadow />
                <mesh geometry={G.spring} material={isEx ? M.xSpring : M.springMat} position={[px, sBottom, z]} scale={[1, Math.max(0.05, sLen), 1]} castShadow />
              </group>
            );
          })}

          {/* shear line */}
          <mesh position={[(PX0 + PX1) / 2, SHEAR_Y, 0.2]} material={M.shearCore} visible={st.shear > 0.01}>
            <planeGeometry args={[PX1 - PX0 + 0.3, 0.035]} />
          </mesh>
          <mesh position={[(PX0 + PX1) / 2, SHEAR_Y, 0.19]} material={M.shearGlow} visible={st.shear > 0.01}>
            <planeGeometry args={[PX1 - PX0 + 0.5, 0.22]} />
          </mesh>

          {/* bolt (slides along Z) */}
          <mesh geometry={G.bolt} position={[0, 0, st.boltZ]} material={M.bolt} visible={st.mech > 0.01} castShadow />

          {/* plug group: rotates with the key */}
          <group rotation={[-st.plugAngle, 0, 0]}>
            <mesh geometry={G.plugBack} material={M.brass} castShadow receiveShadow />
            <mesh geometry={G.flangeBack} material={M.brass} castShadow receiveShadow />
            {showFront && <mesh geometry={G.plugFront} material={M.brassFront} />}
            {showFront && <mesh geometry={G.flangeFront} material={M.brassFront} />}
            <Face x0={PX0} x1={PX1} y0={-1} y1={-0.55} mat={M.brassCut} />
            <Face x0={PX1} x1={2.95} y0={-1.15} y1={-0.55} mat={M.brassCut} />
            <Face x0={PX1} x1={2.95} y0={0.75} y1={1.15} mat={M.brassCut} />
            <Face x0={PX0} x1={-2.5} y0={-0.55} y1={0.75} mat={M.brassCut} />
            {topSegs.map(([a, b], i) => <Face key={'ts' + i} x0={a} x1={b} y0={0.75} y1={1.0} mat={M.brassCut} />)}
            <Face x0={-2.5} x1={2.95} y0={-0.55} y1={0.75} z={-0.14} mat={M.dark} />
            {PIN_X.map((px, i) => <Face key={'pc' + i} x0={px - 0.2} x1={px + 0.2} y0={0.75} y1={1.0} z={-0.2} mat={M.dark} />)}
            <mesh position={[2.953, 0.1, 0]} rotation={[0, Math.PI / 2, 0]} material={M.dark}>
              <planeGeometry args={[0.2, 1.3]} />
            </mesh>
            {/* tailpiece + cam behind the plug */}
            <mesh geometry={G.tail} position={[-2.85, -0.0, 0]} material={M.cam} visible={st.mech > 0.01} />
            <mesh geometry={G.cam} position={[CAM_X, 0, 0]} material={M.cam} visible={st.mech > 0.01} castShadow />
            {/* key pins */}
            {PIN_X.map((px, i) => {
              const isEx = i === EXPLODE_PIN;
              const popZ = st.popPin === i ? 0.9 * st.popAmt : 0;
              return (
                <mesh key={'k' + i} geometry={G.keyPins[i]} material={M.keyPins[i]} castShadow
                  position={[px, st.bottoms[i] + (isEx ? ex.key : 0), (isEx ? ex.z : 0) + popZ]} />
              );
            })}
            <group position={[st.rightOffset, 0, 0]} visible={st.rightOffset < KEY_OUT - 0.5}>
              <mesh geometry={G.keyRight} material={M.keyRight} castShadow receiveShadow />
            </group>
            <group position={[st.wrongOffset, 0, 0]} visible={st.wrongOffset < KEY_OUT - 0.5}>
              <mesh geometry={G.keyWrong} material={M.keyWrong} castShadow receiveShadow />
            </group>
          </group>
        </group>
      </group>

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.8} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes />
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.9} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
        <Vignette offset={0.28} darkness={0.55} />
        <Noise opacity={0.03} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};

export const LockScene: React.FC = () => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
      camera={{fov: 50, position: [0, 1, 14]}} style={{position: 'absolute', inset: 0}}>
      <World />
    </ThreeCanvas>
  );
};
