/**
 * Painted surfaces share one big canvas atlas, so that hundreds of frescoes, signs, mosaics and election notices cost
 * only a handful of draw calls. `art()` paints a piece once, `quad()` hangs it anywhere (as often as needed).
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Evidence } from '../../data/types.ts';
import { rng } from '../../kit/noise.ts';

export type C2 = CanvasRenderingContext2D;
/** piece in the atlas: pixel rectangle and real size in metres */
export interface Art { x: number; y: number; pw: number; ph: number; w: number; h: number }
interface Group { P: number[]; N: number[]; U: number[]; C: number[]; I: number[]; ev: Evidence; alpha: boolean; rough: number }
const AW = 4096, AH = 3072, PAD = 6;

export class Paint {
  private cv = document.createElement('canvas'); private c: C2; private arts = new Map<string, Art>(); private groups = new Map<string, Group>();
  private sx = PAD; private sy = PAD; private row = 0; private free: [number, number, number, number][] = [];
  /** culling region of the following quads */
  region = 'street';
  constructor(private s: Stage) { this.cv.width = AW; this.cv.height = AH; this.c = this.cv.getContext('2d'); }
  /** Paint a piece of w × h metres at `px` pixels per metre (once per key). */
  art(key: string, w: number, h: number, px: number, draw: (c: C2, W: number, H: number) => void): Art {
    const old = this.arts.get(key); if (old) return old; const pw = Math.round(w * px), ph = Math.round(h * px); const W = pw + PAD * 2, H = ph + PAD * 2; let x: number, y: number;
    // shelf packing; the strip left above a low piece is reused by later low pieces
    const k = this.free.findIndex(f => f[2] >= W && f[3] >= H && f[3] < H * 2.2); if (k >= 0) { const f = this.free[k]; x = f[0]; y = f[1]; f[0] += W; f[2] -= W; if (f[2] < 40) this.free.splice(k, 1); }
    else { if (this.sx + W > AW) { if (AW - this.sx > 60) this.free.push([this.sx, this.sy, AW - this.sx, this.row]); this.sx = 0; this.sy += this.row; this.row = 0; } x = this.sx; y = this.sy; if (y + H > AH) { console.error('paint atlas full at ' + key); x = 0; y = 0; } this.sx += W; if (H > this.row) { this.row = H; } else if (this.row - H > 50) this.free.push([x, y + H, W, this.row - H]); }
    x += PAD; y += PAD; const c = this.c; const t = document.createElement('canvas'); t.width = pw; t.height = ph; const tc = t.getContext('2d', { willReadFrequently: false }); draw(tc, pw, ph);
    c.drawImage(t, 0, 0, pw, ph, x - PAD, y - PAD, pw + PAD * 2, ph + PAD * 2); c.clearRect(x, y, pw, ph); c.drawImage(t, x, y); t.width = t.height = 0;
    const a = { x, y, pw, ph, w, h }; this.arts.set(key, a); return a;
  }
  /** Hang a piece. `at` = centre, faces +z before `ry`/`rx`. `cut` = part of the picture to show [u0, v0, u1, v1], v from the bottom. */
  quad(a: Art, o: { at: [number, number, number]; w?: number; h?: number; ry?: number; rx?: number; rz?: number; ev?: Evidence; alpha?: boolean; rough?: number; tint?: number | [number, number, number]; cut?: [number, number, number, number]; flip?: boolean }) {
    const ev = o.ev ?? this.s.b.st.ev, rough = o.rough ?? 0.62, key = [this.region, ev, o.alpha ? 1 : 0, rough].join('|'); let g = this.groups.get(key); if (!g) this.groups.set(key, g = { P: [], N: [], U: [], C: [], I: [], ev, alpha: !!o.alpha, rough });
    const w = (o.w ?? a.w) / 2, h = (o.h ?? a.h) / 2; const m = this.s.b.matrix.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...o.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m), k = g.P.length / 3; const [u0, v0, u1, v1] = o.cut ?? [0, 0, 1, 1]; const t = typeof o.tint === 'number' ? [o.tint, o.tint, o.tint] : o.tint ?? [1, 1, 1];
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = new THREE.Vector3(sx * w, sy * h, 0).applyMatrix4(m); g.P.push(p.x, p.y, p.z); g.N.push(n.x, n.y, n.z); const fx = (sx > 0) !== !!o.flip ? u1 : u0; g.U.push((a.x + a.pw * fx) / AW, 1 - (a.y + a.ph * (1 - (sy > 0 ? v1 : v0))) / AH); g.C.push(t[0], t[1], t[2]); } g.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Repeat a piece over a floor rectangle x0…x1 × z0…z1 at height y (pieces laid edge to edge, cropped at the far sides). `turn` rotates every second tile. */
  floor(a: Art, x0: number, x1: number, z0: number, z1: number, y: number, o: { ev?: Evidence; rough?: number; tint?: number; holes?: [number, number, number, number][] } = {}) {
    for (let x = x0; x < x1 - 1e-3; x += a.w) for (let z = z0; z < z1 - 1e-3; z += a.h) { const X = Math.min(x + a.w, x1), Z = Math.min(z + a.h, z1); let parts: [number, number, number, number][] = [[x, X, z, Z]]; for (const h of o.holes ?? []) parts = parts.flatMap(p => cutRect(p, h)); for (const p of parts) this.quad(a, { at: [(p[0] + p[1]) / 2, y, (p[2] + p[3]) / 2], w: p[1] - p[0], h: p[3] - p[2], rx: -Math.PI / 2, cut: [(p[0] - x) / a.w, 1 - (p[3] - z) / a.h, (p[1] - x) / a.w, 1 - (p[2] - z) / a.h], ev: o.ev, rough: o.rough ?? 0.5, tint: o.tint }); }
  }
  finish() {
    const t = new THREE.CanvasTexture(this.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; let first = true;
    for (const [key, g] of this.groups) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(g.C, 3)); geo.setIndex(g.I); geo.computeBoundingSphere();
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: g.rough, vertexColors: true, transparent: g.alpha, depthWrite: !g.alpha, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.evidence = g.ev; const q = new THREE.Mesh(geo, m); q.receiveShadow = true; q.renderOrder = g.alpha ? 2 : 1; q.matrixAutoUpdate = false; q.name = 'paint ' + key; this.s.add(q, () => { geo.dispose(); m.dispose(); if (first) { first = false; t.dispose(); } }); }
    return { used: this.sy + this.row, groups: this.groups.size };
  }
}
/** a minus h, as up to four rectangles [x0, x1, z0, z1] */
export function cutRect(a: [number, number, number, number], h: [number, number, number, number]): [number, number, number, number][] { const [x0, x1, z0, z1] = a, [a0, a1, b0, b1] = h; if (a1 <= x0 || a0 >= x1 || b1 <= z0 || b0 >= z1) return [a]; const out: [number, number, number, number][] = []; if (a0 > x0) out.push([x0, a0, z0, z1]); if (a1 < x1) out.push([a1, x1, z0, z1]); const l = Math.max(x0, a0), r = Math.min(x1, a1); if (b0 > z0) out.push([l, r, z0, b0]); if (b1 < z1) out.push([l, r, b1, z1]); return out; }

/* ------------------------------------------------------------------ brushwork helpers */
export const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
export const mix = (a: string, b: string, t: number) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); const f = (s: number) => Math.round((p >> s & 255) * (1 - t) + (q >> s & 255) * t); return '#' + ((1 << 24) + (f(16) << 16) + (f(8) << 8) + f(0)).toString(16).slice(1); };
/** uneven lime paint: cloudy tone, fine brush streaks */
export function ground(c: C2, x: number, y: number, w: number, h: number, col: string, seed = 1, k = 1) {
  const r = rng(seed); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = col; c.fillRect(x, y, w, h); const S = Math.max(w, h);
  for (let i = 0; i < 26; i++) { const cx = x + r() * w, cy = y + r() * h, R = S * (0.08 + r() * 0.3); const g = c.createRadialGradient(cx, cy, 0, cx, cy, R); const d = r() < 0.5 ? '#000000' : '#fff2dc'; g.addColorStop(0, rgba(d, 0.05 * k)); g.addColorStop(1, rgba(d, 0)); c.fillStyle = g; c.fillRect(x, y, w, h); }
  c.lineWidth = Math.max(1, S * 0.004); const n = Math.min(260, Math.round(w * h / 900)); for (let i = 0; i < n; i++) { const a = x + r() * w, b = y + r() * h, l = S * (0.03 + r() * 0.1); c.strokeStyle = rgba(r() < 0.5 ? '#000000' : '#fff6e6', 0.035 * k); c.beginPath(); c.moveTo(a, b); c.lineTo(a + l * (r() - 0.5) * 0.4, b + l); c.stroke(); } c.restore();
}
/** small losses, scratches and fading */
export function age(c: C2, x: number, y: number, w: number, h: number, n: number, seed = 2, base = '#d9cfba') { const r = rng(seed); for (let i = 0; i < n; i++) { const a = x + r() * w, b = y + r() * h, s = (1 + r() ** 4 * 7); c.fillStyle = rgba(base, 0.25 + r() * 0.45); c.beginPath(); for (let k = 0; k < 6; k++) { const t = k / 6 * 6.283, q = s * (0.5 + r() * 0.7); c.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q * 0.8); } c.fill(); } c.lineWidth = 0.8; for (let i = 0; i < n * 0.3; i++) { c.strokeStyle = rgba(base, 0.25); const a = x + r() * w, b = y + r() * h; c.beginPath(); c.moveTo(a, b); c.lineTo(a + (r() - 0.5) * 24, b + (r() - 0.5) * 24); c.stroke(); } }
/** brush stroke through points with a width that swells and tapers */
export function brush(c: C2, pts: [number, number][], w: number, col: string, o: { a?: number; taper?: number } = {}) { if (pts.length < 2) return; const P: [number, number][] = []; for (let i = 0; i + 1 < pts.length; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; const m = pts.length > 2 ? 6 : 1; for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; P.push([0, 1].map(q => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3)) as [number, number]); } } P.push(pts[pts.length - 1]); const L: [number, number][] = [], R: [number, number][] = []; const n = P.length, tp = o.taper ?? 0.6; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; const t = i / (n - 1); const k = w / 2 * (1 - tp + tp * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))); L.push([P[i][0] - dy / l * k, P[i][1] + dx / l * k]); R.unshift([P[i][0] + dy / l * k, P[i][1] - dx / l * k]); } c.fillStyle = o.a !== undefined ? rgba(col, o.a) : col; c.beginPath(); for (const p of [...L, ...R]) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); }
/** Turn what is painted in a rectangle into tesserae of `s` pixels with fine joints. */
export function tesserae(c: C2, x: number, y: number, w: number, h: number, s: number, joint = '#8b8272', k = 0.42, seed = 5) {
  const im = c.getImageData(x, y, w, h), d = im.data, src = new Uint8ClampedArray(d); const jn = parseInt(joint.slice(1), 16), J = [jn >> 16, jn >> 8 & 255, jn & 255]; const nx = Math.ceil(w / s), ny = Math.ceil(h / s); const r = rng(seed); const lum = new Float32Array((nx + 1) * (ny + 1)), ox = new Float32Array((ny + 1)), oy = new Float32Array(nx + 1); for (let i = 0; i < lum.length; i++) lum[i] = 0.86 + r() * 0.24; for (let i = 0; i <= ny; i++) ox[i] = r() * s; for (let i = 0; i <= nx; i++) oy[i] = (r() - 0.5) * s * 0.3;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const cy = Math.floor(j / s), fx = i + ox[cy] * (cy % 2 ? 1 : 0.4), cx = Math.floor(fx / s); const u = fx / s - cx, v = (j + oy[cx % nx]) / s; const fv = v - Math.floor(v); const edge = u < 1 / s || fv < 1 / s ? k : 0; const sx = Math.min(w - 1, Math.max(0, Math.round((cx + 0.5) * s - ox[cy] * (cy % 2 ? 1 : 0.4)))), sy = Math.min(h - 1, Math.round((cy + 0.5) * s)); const q = (sy * w + sx) * 4, p = (j * w + i) * 4, L = lum[cy * nx + Math.min(nx - 1, cx)]; for (let e = 0; e < 3; e++) d[p + e] = (src[q + e] * L) * (1 - edge) + J[e] * edge; d[p + 3] = src[q + 3]; }
  c.putImageData(im, x, y);
}
/** Clip to an irregular patch (peeling edges of whitewash, old plaster). */
export function patch(c: C2, W: number, H: number, rough: number, seed = 3) { const r = rng(seed); c.beginPath(); const n = 26; for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const t = i / n, e = r() ** 2 * rough; if (s === 0) c.lineTo(t * W, e); if (s === 1) c.lineTo(W - e, t * H); if (s === 2) c.lineTo(W - t * W, H - e); if (s === 3) c.lineTo(e, H - t * H); } c.closePath(); }

/* ------------------------------------------------------------------ lettering */
/** Skeletons of the brush capitals of the Pompeian sign-writers (scriptura actuaria): narrow letters, bars reduced to short flicks. Units: height 1, y up. */
const G: Record<string, [number, [number, number][][]]> = {
  A: [0.5, [[[0.02, 0], [0.26, 1]], [[0.24, 1.02], [0.5, 0]], [[0.4, 0.02], [0.56, 0.03]]]], B: [0.42, [[[0.08, 0], [0.08, 1]], [[0.02, 0.98], [0.26, 0.98], [0.33, 0.8], [0.24, 0.58], [0.1, 0.55]], [[0.1, 0.55], [0.32, 0.48], [0.4, 0.24], [0.28, 0.02], [0.02, 0.02]]]], C: [0.42, [[[0.4, 0.9], [0.26, 0.99], [0.08, 0.78], [0.04, 0.45], [0.12, 0.12], [0.28, 0.01], [0.42, 0.1]]]],
  D: [0.48, [[[0.08, 0], [0.08, 1]], [[0.0, 0.98], [0.24, 0.96], [0.43, 0.72], [0.44, 0.34], [0.28, 0.05], [0.02, 0.02]]]], E: [0.34, [[[0.1, 0], [0.1, 1]], [[0.02, 0.99], [0.32, 1.0]], [[0.1, 0.52], [0.27, 0.54]], [[0.02, 0.01], [0.33, 0.03]]]], F: [0.34, [[[0.1, 0], [0.1, 1]], [[0.02, 0.99], [0.36, 1.03]], [[0.1, 0.54], [0.28, 0.56]], [[0.02, 0], [0.18, 0.01]]]],
  G: [0.46, [[[0.42, 0.9], [0.26, 0.99], [0.08, 0.78], [0.04, 0.45], [0.12, 0.12], [0.28, 0.01], [0.42, 0.1]], [[0.42, 0.1], [0.42, 0.42]], [[0.32, 0.42], [0.5, 0.43]]]], H: [0.5, [[[0.08, 0], [0.08, 1]], [[0.43, 0], [0.43, 1]], [[0.08, 0.52], [0.43, 0.54]], [[0.0, 0], [0.16, 0.01]], [[0.36, 0], [0.52, 0.01]]]], I: [0.18, [[[0.09, 0], [0.09, 1]], [[0.02, 0.99], [0.16, 1]], [[0.02, 0], [0.17, 0.01]]]],
  L: [0.34, [[[0.1, 0], [0.1, 1.04]], [[0.02, 0.01], [0.34, 0.04]]]], M: [0.68, [[[0.02, 0], [0.16, 1]], [[0.16, 1], [0.34, 0.1]], [[0.34, 0.1], [0.5, 1]], [[0.5, 1], [0.64, 0]], [[0.56, 0.01], [0.72, 0.02]]]], N: [0.52, [[[0.07, 0], [0.07, 1]], [[0.07, 1], [0.44, 0]], [[0.44, 0], [0.44, 1]], [[0, 0], [0.14, 0.01]]]],
  O: [0.48, [[[0.24, 1], [0.08, 0.8], [0.04, 0.48], [0.12, 0.14], [0.26, 0.0], [0.4, 0.18], [0.44, 0.52], [0.36, 0.84], [0.24, 1]]]], P: [0.38, [[[0.1, 0], [0.1, 1]], [[0.02, 0.98], [0.28, 0.97], [0.36, 0.76], [0.26, 0.54], [0.12, 0.5]], [[0.02, 0], [0.18, 0.01]]]], Q: [0.52, [[[0.24, 1], [0.08, 0.8], [0.04, 0.48], [0.12, 0.14], [0.26, 0.0], [0.4, 0.18], [0.44, 0.52], [0.36, 0.84], [0.24, 1]], [[0.22, 0.04], [0.42, -0.14], [0.6, -0.16]]]],
  R: [0.46, [[[0.1, 0], [0.1, 1]], [[0.02, 0.98], [0.28, 0.97], [0.35, 0.78], [0.25, 0.56], [0.12, 0.52]], [[0.2, 0.52], [0.46, 0.0]], [[0.02, 0], [0.18, 0.01]]]], S: [0.38, [[[0.34, 0.9], [0.2, 1.0], [0.06, 0.82], [0.12, 0.58], [0.3, 0.42], [0.35, 0.2], [0.2, 0.01], [0.03, 0.08]]]], T: [0.38, [[[0.19, 0], [0.19, 0.98]], [[0.0, 0.97], [0.38, 1.03]], [[0.1, 0], [0.28, 0.01]]]],
  V: [0.5, [[[0.0, 1], [0.26, 0]], [[0.26, 0], [0.48, 1]], [[-0.04, 1], [0.1, 1]]]], X: [0.46, [[[0.03, 1], [0.44, 0]], [[0.42, 1], [0.02, 0]]]], Y: [0.46, [[[0.02, 1], [0.24, 0.5]], [[0.44, 1.02], [0.24, 0.5]], [[0.24, 0.5], [0.24, 0]]]], Z: [0.42, [[[0.02, 0.97], [0.4, 0.99]], [[0.4, 0.99], [0.02, 0.02]], [[0.02, 0.02], [0.42, 0.02]]]], '·': [0.16, [[[0.06, 0.44], [0.1, 0.56]]]], '-': [0.3, [[[0.02, 0.5], [0.28, 0.5]]]], ' ': [0.24, []], '~': [0.5, []],
};
export const textWidth = (t: string, h: number, track = 0.1) => [...t].reduce((a, k) => a + ((G[k]?.[0] ?? 0.3) + track) * h, 0);
/** Letters with a broad brush held steeply: thin verticals, heavy horizontals and diagonals. `~` leaves a worn, unreadable letter. y = baseline. */
export function letters(c: C2, t: string, x: number, y: number, h: number, col: string, o: { seed?: number; weight?: number; track?: number; a?: number; fit?: number } = {}) {
  const r = rng(o.seed ?? 4), w = h * (o.weight ?? 0.16); let k = 1; if (o.fit) k = Math.min(1.25, o.fit / textWidth(t, h, o.track)); const ang = 0.96, nx = Math.cos(ang) * w / 2, ny = -Math.sin(ang) * w / 2;
  for (const ch of t) { const g = G[ch]; if (!g) { x += h * 0.3; continue; } const jy = (r() - 0.5) * h * 0.03, sc = 1 + (r() - 0.5) * 0.05; if (ch === '~') { for (let i = 0; i < 5; i++) { c.fillStyle = rgba(col, 0.14 + r() * 0.16); c.beginPath(); c.ellipse(x + r() * h * 0.4, y - r() * h, h * 0.05 * (0.5 + r()), h * 0.16 * (0.4 + r()), 0.3, 0, 7); c.fill(); } } const alpha = (o.a ?? 0.92) * (0.8 + r() * 0.2); c.fillStyle = rgba(col, alpha); c.beginPath(); for (const st of g[1]) { const P: [number, number][] = []; const n = st.length > 2 ? 5 : 2; for (let i = 0; i + 1 < st.length; i++) { const p0 = st[Math.max(0, i - 1)], p1 = st[i], p2 = st[i + 1], p3 = st[Math.min(st.length - 1, i + 2)]; for (let q = 0; q < n; q++) { const u = q / n, f = (e: 0 | 1) => st.length > 2 ? 0.5 * (2 * p1[e] + (p2[e] - p0[e]) * u + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * u * u + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * u ** 3) : p1[e] + (p2[e] - p1[e]) * u; P.push([f(0), f(1)]); } } P.push(st[st.length - 1]); const Q = P.map(p => [x + p[0] * h * k, y + jy - p[1] * h * sc] as [number, number]); for (let i = 0; i + 1 < Q.length; i++) { const [a, b] = Q[i], [d, e] = Q[i + 1]; const cr = (d - a) * ny - (e - b) * nx; const s = cr > 0 ? 1 : -1; c.moveTo(a - nx * s, b - ny * s); c.lineTo(a + nx * s, b + ny * s); c.lineTo(d + nx * s, e + ny * s); c.lineTo(d - nx * s, e - ny * s); c.closePath(); } } c.fill('nonzero'); x += (g[0] + (o.track ?? 0.1)) * h * k; }
  return x;
}
