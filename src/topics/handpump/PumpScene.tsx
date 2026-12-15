import React, {useMemo} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Stage, Lights, Post, useT, pointsGeo} from '../../common/Stage';
import {Revolved, std} from '../cooker/CookerScene';
import {puffTexture} from '../cooker/textures';
import {plasterTexture} from '../pinlock/materials';
import {hState, camAt, PIVOT, SHORT, LONG, CYL_TOP, CYL_BOT, PLUNGER0, SPOUT_Y, WATER_TABLE} from './state';

type P = [number, number][];
const HEAD: P = [[0.25, 0.3], [0.62, 0.3], [0.62, 0.6], [0.55, 0.7], [0.55, 4.2], [0.62, 4.3], [0.62, 4.45], [0.1, 4.45], [0.1, 4.38], [0.48, 4.38], [0.48, 0.7], [0.25, 0.7]];
const MAIN: P = [[0.2, CYL_TOP + 0.1], [0.26, CYL_TOP + 0.1], [0.26, 0.4], [0.2, 0.4]];
const CYL: P = [[0.37, CYL_BOT - 0.2], [0.46, CYL_BOT - 0.2], [0.46, CYL_TOP], [0.3, CYL_TOP + 0.15], [0.26, CYL_TOP + 0.15], [0.26, CYL_TOP + 0.05], [0.37, CYL_TOP - 0.05]];
const FOOT_SEAT: P = [[0.2, CYL_BOT - 0.05], [0.37, CYL_BOT - 0.05], [0.37, CYL_BOT + 0.05], [0.2, CYL_BOT + 0.05]];
const STRAINER: P = [[0.15, CYL_BOT - 1.4], [0.3, CYL_BOT - 1.4], [0.3, CYL_BOT - 0.2], [0.24, CYL_BOT - 0.2], [0.24, CYL_BOT - 1.32], [0.15, CYL_BOT - 1.32]];

const LAYERS = [
  {top: 0, bot: -2.6, color: '#6b4a2e'},
  {top: -2.6, bot: WATER_TABLE, color: '#8a6a45'},
  {top: WATER_TABLE, bot: -15, color: '#4a5f6e'},
];

const World: React.FC = () => {
  const t = useT();
  const st = hState(t);

  const M = useMemo(() => {
    const plaster = plasterTexture(5);
    return {
      paint: std('#2e6b4f', 0.4, 0.45, {clearcoat: 0.6}),
      paintCut: std('#9aa4ad', 0.8, 0.4),
      steel: std('#c8ced4', 1, 0.3, {envMapIntensity: 1.8}),
      steelCut: std('#8c959e', 0.7, 0.45),
      brass: std('#d4a64a', 1, 0.28, {envMapIntensity: 2}),
      brassCut: std('#b0883a', 0.9, 0.4),
      rubber: std('#22252a', 0, 0.7),
      concrete: std('#a7a39a', 0, 0.9, {roughnessMap: plaster}),
      grass: std('#3d7a35', 0, 0.9),
      water: std('#3aa0ff', 0, 0.05, {transmission: 0.6, thickness: 0.5, transparent: true, opacity: 0.8, emissive: new THREE.Color('#0a3a7a'), emissiveIntensity: 0.6}),
      layers: LAYERS.map((l) => std(l.color, 0, 0.95)),
      layersF: LAYERS.map((l) => std(l.color, 0, 0.95, {transparent: true})),
      table: new THREE.MeshBasicMaterial({color: new THREE.Color('#3ad0ff').multiplyScalar(1.6), toneMapped: false, transparent: true}),
      drop: new THREE.PointsMaterial({map: puffTexture(), size: 0.16, color: '#7fd0ff', transparent: true, depthWrite: false}),
      flow: new THREE.PointsMaterial({map: puffTexture(), size: 0.12, color: new THREE.Color('#9fe4ff').multiplyScalar(1.5), transparent: true, depthWrite: false, toneMapped: false}),
      puddle: std('#3aa0ff', 0, 0.05, {transparent: true, opacity: 0.7, clearcoat: 1}),
      hi: new THREE.MeshBasicMaterial({color: new THREE.Color('#36c6ff').multiplyScalar(2), toneMapped: false, transparent: true, depthWrite: false}),
    };
  }, []);
  const G = useMemo(() => ({cyl: new THREE.CylinderGeometry(1, 1, 1, 32), box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CylinderGeometry(1, 1, 1, 32)}), []);

  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const cy = new THREE.Color('#36c6ff');
  M.paint.emissive.copy(cy); M.paint.emissiveIntensity = st.hiHandle * 0.35 * pulse;
  M.brassCut.emissive.copy(cy); M.brassCut.emissiveIntensity = st.hiCyl * (0.3 + 0.4 * pulse);
  M.rubber.emissive.copy(cy); M.rubber.emissiveIntensity = Math.max(st.hiPlunger, st.hiFoot) * (0.6 + 0.6 * pulse);
  M.steel.emissive.copy(cy); M.steel.emissiveIntensity = st.hiRod * 0.4 * pulse;
  M.layersF.forEach((m) => { m.opacity = st.front; m.depthWrite = st.front > 0.98; });
  M.table.opacity = st.hiTable * (0.5 + 0.4 * pulse) + 0.25 * (1 - st.front);

  const plungerY = PLUNGER0 + st.rodLift;
  const rodTop: [number, number] = [PIVOT[0] - SHORT * Math.cos(st.theta), PIVOT[1] - SHORT * Math.sin(st.theta)];
  const rodBot = plungerY + 0.15;
  const grip: [number, number] = [PIVOT[0] + LONG * Math.cos(st.theta), PIVOT[1] + LONG * Math.sin(st.theta)];

  /* particles: spout stream, foot inflow, plunger pass-through, rising column */
  const P = useMemo(() => ({stream: pointsGeo(120), foot: pointsGeo(60), pass: pointsGeo(50), rise: pointsGeo(80)}), []);
  {
    const a = P.stream.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 120; i++) {
      const ph = (t * 1.3 + random('s' + i)) % 1;
      const tt = ph * 0.8;
      a.setXYZ(i, -1.95 - 1.2 * tt + (random('sx' + i) - 0.5) * 0.12, SPOUT_Y - 4.9 * tt * tt * 1.2, (random('sz' + i) - 0.5) * 0.12);
    }
    a.needsUpdate = true;
    const f = P.foot.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 60; i++) {
      const ph = (t * 0.9 + random('f' + i)) % 1;
      const y = CYL_BOT - 1.3 + ph * (plungerY - (CYL_BOT - 1.3) - 0.2);
      const r = (y < CYL_BOT ? 0.2 : 0.32) * Math.sqrt(random('fr' + i));
      const ang = random('fa' + i) * 6.28;
      f.setXYZ(i, Math.cos(ang) * r, y, Math.abs(Math.sin(ang)) * r * 0.5 + 0.05);
    }
    f.needsUpdate = true;
    const ps = P.pass.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 50; i++) {
      const ph = (t * 0.9 + random('p' + i)) % 1;
      const y = plungerY - 0.6 + ph * 1.4;
      const r = (Math.abs(y - plungerY) < 0.15 ? 0.14 : 0.3) * Math.sqrt(random('pr' + i));
      const ang = random('pa' + i) * 6.28;
      ps.setXYZ(i, Math.cos(ang) * r, y, Math.abs(Math.sin(ang)) * r * 0.5 + 0.05);
    }
    ps.needsUpdate = true;
    const r = P.rise.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 80; i++) {
      const ph = (t * 0.25 + random('r' + i)) % 1;
      const y = CYL_TOP + ph * (st.level - CYL_TOP);
      r.setXYZ(i, (random('rx' + i) - 0.5) * 0.3, y, 0.1);
    }
    r.needsUpdate = true;
    M.drop.opacity = st.stream;
    M.flow.opacity = 1;
  }

  const footRot = -1.1 * st.footOpen;
  const plRot = -1.0 * st.plungerOpen;
  const waterTop = st.level;

  return (
    <>
      <Lights size={16} />
      {/* ground: back half always, front half fades at the cut */}
      {LAYERS.map((l, i) => (
        <React.Fragment key={i}>
          <mesh geometry={G.box} material={M.layers[i]} position={[0, (l.top + l.bot) / 2, -3]} scale={[14, l.top - l.bot, 6]} receiveShadow />
          {st.front > 0.01 && <mesh geometry={G.box} material={M.layersF[i]} position={[0, (l.top + l.bot) / 2, 3]} scale={[14, l.top - l.bot, 6]} receiveShadow />}
        </React.Fragment>
      ))}
      <mesh geometry={G.box} material={M.grass} position={[0, -0.04, 0]} scale={[14.02, 0.1, 12.02]} receiveShadow />
      <mesh geometry={G.box} material={M.table} position={[0, WATER_TABLE, 0.02]} scale={[14.04, 0.05, 0.02]} />
      <mesh geometry={G.box} material={M.concrete} position={[0, 0.15, 0]} scale={[4.5, 0.3, 4.5]} castShadow receiveShadow />

      {/* pump head + handle */}
      <Revolved profile={HEAD} mat={M.paint} capMat={M.paintCut} front={Math.max(st.front, 0.999)} />
      <mesh geometry={G.box} material={M.paint} position={[0.9, 4.55, 0]} scale={[1.3, 0.3, 0.35]} castShadow />
      <mesh geometry={G.cyl} material={M.steel} position={[PIVOT[0], PIVOT[1], 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.12, 0.5, 0.12]} />
      <group position={PIVOT} rotation={[0, 0, st.theta]}>
        <mesh geometry={G.box} material={M.paint} position={[(LONG - SHORT) / 2, 0, 0]} scale={[LONG + SHORT, 0.22, 0.2]} castShadow />
        <mesh geometry={G.cyl} material={M.rubber} position={[LONG - 0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.16, 0.9, 0.16]} castShadow />
      </group>
      {/* spout */}
      <mesh geometry={G.cyl} material={M.paint} position={[-1.25, SPOUT_Y, 0]} rotation={[0, 0, Math.PI / 2 + 0.12]} scale={[0.2, 1.4, 0.2]} castShadow />
      <points geometry={P.stream} material={M.drop} visible={st.stream > 0.01} />
      <mesh geometry={G.disc} material={M.puddle} position={[-2.6, 0.31, 0.3]} scale={[1.1 * st.stream + 0.001, 0.01, 0.8 * st.stream + 0.001]} />

      {/* underground hardware */}
      <Revolved profile={MAIN} mat={M.steel} capMat={M.steelCut} front={st.front} />
      <Revolved profile={CYL} mat={M.brass} capMat={M.brassCut} front={st.front} />
      <Revolved profile={STRAINER} mat={M.steel} capMat={M.steelCut} front={st.front} />
      <Revolved profile={FOOT_SEAT} mat={M.brass} capMat={M.brassCut} front={0} />
      {/* rod */}
      <mesh geometry={G.cyl} material={M.steel} position={[0, (rodTop[1] + rodBot) / 2, 0]} scale={[0.05, rodTop[1] - rodBot, 0.05]} />
      <mesh geometry={G.box} material={M.steel} position={[rodTop[0] / 2, rodTop[1], 0]} scale={[Math.abs(rodTop[0]) + 0.12, 0.1, 0.1]} />
      {/* plunger: cup + flap valve */}
      <group position={[0, plungerY, 0]}>
        <mesh geometry={G.cyl} material={M.rubber} position={[0, -0.05, 0]} scale={[0.36, 0.3, 0.36]} />
        <mesh geometry={G.cyl} material={M.brass} position={[0, 0.15, 0]} scale={[0.33, 0.12, 0.33]} />
        <group position={[-0.16, 0.24, 0]} rotation={[0, 0, plRot]}>
          <mesh geometry={G.disc} material={M.rubber} position={[0.16, 0, 0]} scale={[0.16, 0.04, 0.16]} />
        </group>
      </group>
      {/* foot valve flap */}
      <group position={[-0.3, CYL_BOT + 0.08, 0]} rotation={[0, 0, footRot]}>
        <mesh geometry={G.disc} material={M.rubber} position={[0.3, 0, 0]} scale={[0.3, 0.05, 0.3]} />
      </group>
      {/* water */}
      <mesh geometry={G.cyl} material={M.water} position={[0, (CYL_BOT + CYL_TOP) / 2, 0]} scale={[0.36, CYL_TOP - CYL_BOT, 0.36]} />
      {waterTop > CYL_TOP + 0.05 && <mesh geometry={G.cyl} material={M.water} position={[0, (CYL_TOP + waterTop) / 2, 0]} scale={[0.19, waterTop - CYL_TOP, 0.19]} />}
      <points geometry={P.foot} material={M.flow} visible={st.footOpen > 0.2 && st.front < 0.5} />
      <points geometry={P.pass} material={M.flow} visible={st.plungerOpen > 0.2 && st.front < 0.5} />
      <points geometry={P.rise} material={M.flow} visible={st.rise > 0.01} />
      <Post />
    </>
  );
};

export const PumpScene: React.FC = () => (
  <Stage camAt={camAt}>
    <World />
  </Stage>
);
