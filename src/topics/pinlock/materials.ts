// Procedural textures + studio environment (no downloads needed).
import * as THREE from 'three';

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
}

/** Brushed-metal roughness map: fine horizontal streaks + a few scratches. */
export function brushedTexture(seed = 1) {
  const r = rng(seed);
  const [c, g] = canvas(512, 512);
  g.fillStyle = 'rgb(110,110,110)';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = 80 + r() * 90;
    g.strokeStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.35})`;
    g.lineWidth = 0.5 + r() * 1.2;
    const y = r() * 512, x = r() * 512, len = 40 + r() * 260;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (r() - 0.5) * 2); g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(200,200,200,${0.2 + r() * 0.3})`;
    g.lineWidth = 0.6;
    const x = r() * 512, y = r() * 512, a = r() * Math.PI;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 60 * r(), y + Math.sin(a) * 60 * r()); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.35, 0.35);
  return t;
}

/** Warm wood grain colour map for the door. */
export function woodTexture(seed = 7) {
  const r = rng(seed);
  const [c, g] = canvas(1024, 1024);
  const grad = g.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#5a3418'); grad.addColorStop(0.5, '#6e4220'); grad.addColorStop(1, '#583116');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) {
    const x0 = r() * 1024, amp = 4 + r() * 16, f = 0.004 + r() * 0.01, ph = r() * 6;
    const dark = r() < 0.5;
    g.strokeStyle = dark ? `rgba(40,20,8,${0.12 + r() * 0.25})` : `rgba(150,95,50,${0.08 + r() * 0.18})`;
    g.lineWidth = 0.8 + r() * 3;
    g.beginPath();
    for (let y = 0; y <= 1024; y += 16) {
      const x = x0 + Math.sin(y * f + ph) * amp;
      y === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Subtle plaster for the wall. */
export function plasterTexture(seed = 3) {
  const r = rng(seed);
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#3b4a57'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = r();
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.03 * r()})` : `rgba(0,0,0,${0.05 * r()})`;
    g.fillRect(r() * 512, r() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Dark studio gradient used as scene.background. */
export function backgroundTexture() {
  const [c, g] = canvas(540, 960);
  const grad = g.createRadialGradient(270, 400, 40, 270, 480, 720);
  grad.addColorStop(0, '#1b4357'); grad.addColorStop(0.45, '#0b1a24'); grad.addColorStop(1, '#020407');
  g.fillStyle = grad; g.fillRect(0, 0, 540, 960);
  g.strokeStyle = 'rgba(79,216,255,0.05)'; g.lineWidth = 1;
  for (let x = 0; x < 540; x += 45) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 960); g.stroke(); }
  for (let y = 0; y < 960; y += 45) { g.beginPath(); g.moveTo(0, y); g.lineTo(540, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Photo-studio style environment: softboxes + coloured strips, baked to PMREM. */
export function studioEnvironment(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#06080b');
  const box = (w: number, h: number, pos: [number, number, number], color: string, power: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false}),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(12, 5, [0, 9, 3], '#ffffff', 4); // top softbox
  box(3, 12, [-9, 2, 3], '#9fd8ff', 2.4); // cool strip
  box(3, 12, [9, 1, -3], '#ffd1a1', 2.6); // warm strip
  box(10, 3, [2, 1, 10], '#ffffff', 1.6); // front fill
  box(20, 20, [0, -10, 0], '#2a333c', 1.0); // floor bounce
  box(20, 12, [0, 3, -12], '#33414d', 1.3); // back
  const pm = new THREE.PMREMGenerator(gl);
  const tex = pm.fromScene(s, 0.015).texture;
  pm.dispose();
  return tex;
}
