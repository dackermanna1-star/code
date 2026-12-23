import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { HELD_FOV, type Arsenal } from './arsenal';
import { SIGHT } from './models';

const S = 1024;
/** Tangent of the angle covered by half the reflex reticle. */
const HALF = 0.16;
/** Drop of a 40 mm shell below the 25 m zero, as tangents, for 50, 75 and 100 m. */
const DROPS = [0.028, 0.06, 0.096] as const;

/** Telescope reticle in the style of the PGO-7 on the left, holographic circle with drop marks on the right. */
function draw(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = S * 2;
  c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, S * 2, S);
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineCap = 'butt';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const line = (x0: number, y0: number, x1: number, y1: number, w = 2.6): void => {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    },
    text = (t: string, x: number, y: number, s = 26): void => {
      g.font = `500 ${s}px "Helvetica Neue", Arial, sans-serif`;
      g.fillText(t, x, y);
    },
    m = S / 2;
  // Lateral lead scale
  line(m - 300, m, m - 22, m);
  line(m + 22, m, m + 300, m);
  line(m - 9, m, m + 9, m, 2.2);
  line(m, m - 9, m, m + 9, 2.2);
  for (let i = 1; i <= 5; i++)
    for (const s of [1, -1]) {
      const x = m + s * i * 56;
      line(x, m - (i % 2 ? 10 : 16), x, m + 10);
      if (i % 2 === 0 || i === 5) text(String(i), x, m - 32, 24);
      line(x - s * 28, m - 6, x - s * 28, m + 6, 2);
    }
  // Range lines
  [1, 2, 3, 4, 5].forEach((n) => {
    const y = m + 34 * n + n * n * 3.2,
      w = 58 - n * 6;
    line(m - w, y, m - 7, y);
    line(m + 7, y, m + w, y);
    line(m - 3, y, m + 3, y, 4);
    text(String(n + 1), n % 2 ? m + w + 20 : m - w - 20, y, 24);
  });
  line(m, m + 24, m, m + 34 * 5 + 80 + 40, 1.6);
  // Range finder: height of a doorway against distance
  g.lineWidth = 2.6;
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const d = 2 + (i / 60) * 8,
      x = m - 330 + (i / 60) * 200,
      y = m + 300 - 360 / d;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  line(m - 334, m + 300, m - 126, m + 300);
  for (const d of [2, 4, 6, 8, 10]) {
    const x = m - 330 + ((d - 2) / 8) * 200,
      y = m + 300 - 360 / d;
    line(x, y - 7, x, y + 7);
    text(String(d), x, y - 22, 20);
  }
  text('2,7', m - 232, m + 322, 20);
  // Reflex sight
  const r = S + S / 2,
    k = S / 2 / HALF;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(r, m, 0.0165 * k, 0, 7);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    if (i === 1) continue;
    line(
      r + Math.cos(a) * 0.0165 * k,
      m + Math.sin(a) * 0.0165 * k,
      r + Math.cos(a) * 0.0215 * k,
      m + Math.sin(a) * 0.0215 * k,
      5,
    );
  }
  g.beginPath();
  g.arc(r, m, 5.5, 0, 7);
  g.fill();
  DROPS.forEach((d, i) => {
    const y = m + d * k,
      w = 24 - i * 5;
    line(r - w, y, r - 7, y, 4.5);
    line(r + 7, y, r + w, y, 4.5);
    g.beginPath();
    g.arc(r, y, 3.6, 0, 7);
    g.fill();
  });
  return c;
}

const O = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3();
/** Keeps the sight overlays of the final pass in step with the weapon. */
export class Reticle {
  constructor(private readonly pipe: Pipeline) {
    const t = new THREE.CanvasTexture(draw());
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 4;
    pipe.sight.tReticle.value = t;
  }
  update(a: Arsenal, cam: THREE.PerspectiveCamera, dark: number): void {
    const u = this.pipe.sight,
      zoom = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((HELD_FOV * Math.PI) / 360);
    u.uScope.value.x = a.scope;
    u.uScope.value.z = dark;
    if (a.id !== 'mgl' || a.lowered) {
      u.uSightA.value.z = 0;
      return;
    }
    const m = a.nodes[2]!;
    O.set(0, SIGHT.y + 0.0004, -SIGHT.d).applyMatrix4(m);
    m.extractBasis(X, Y, Z);
    u.uSightO.value.copy(O);
    u.uSightX.value.copy(X).divideScalar(0.0152);
    u.uSightY.value.copy(Y).divideScalar(0.0138);
    u.uSightA.value.set((-Z.x / Z.z) * zoom, (-Z.y / Z.z) * zoom, a.raiseShown, zoom);
  }
}
