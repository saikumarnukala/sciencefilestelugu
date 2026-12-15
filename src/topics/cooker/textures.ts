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

export function graniteTexture() {
  const r = rng(11);
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#1d1f22'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26000; i++) {
    const v = r();
    g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.4 * r()})` : v < 0.85 ? `rgba(120,110,100,${0.35 * r()})` : `rgba(220,210,190,${0.5 * r()})`;
    const s = 1 + r() * 3;
    g.fillRect(r() * 1024, r() * 1024, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}

export function tileTexture() {
  const r = rng(5);
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#c9c4ba'; g.fillRect(0, 0, 1024, 1024);
  const n = 8, s = 1024 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 225 + r() * 18;
    g.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
    g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
    const gr = g.createLinearGradient(x * s, y * s, x * s + s, y * s + s);
    gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0.05)');
    g.fillStyle = gr; g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 3);
  return t;
}

/** Soft round sprite for steam particles. */
export function puffTexture() {
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
