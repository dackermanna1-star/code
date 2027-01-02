/** Foliage of the Joggins plants, painted from published descriptions (dossier §3.3–3.9). Colours follow living clubmosses, horsetails and ferns. */
import * as THREE from 'three';
import { atlas } from '../../kit/leaves.ts';
import type { Rect } from '../../kit/Plants.ts';
import { rng } from '../../kit/noise.ts';

type C = CanvasRenderingContext2D;
const Z = 2048; const R = (x: number, y: number, w: number, h: number): Rect => [x / Z, y / Z, w / Z, h / Z];
export const RECT = {
  shoot: R(0, 0, 256, 768), climber: R(0, 768, 256, 768), fork: R(0, 1536, 512, 512), spray: R(256, 0, 512, 512), sprayDead: R(256, 512, 512, 256), canopy: R(256, 768, 512, 512), alethTip: R(512, 1280, 256, 768),
  aleth: R(768, 0, 512, 1024), alethDead: R(1280, 0, 256, 1024), psaron: R(768, 1024, 384, 1024), lacy: R(1152, 1024, 384, 512), lacy2: R(1152, 1536, 384, 512),
  cord: R(1536, 0, 512, 512), cordDead: R(1536, 512, 512, 256), strap: R(1536, 768, 512, 256), whorl: R(1536, 1024, 256, 256), aster: R(1792, 1024, 256, 768), spheno: R(1536, 1280, 256, 256), young: R(1536, 1536, 256, 512), twig: R(1792, 1792, 256, 256),
};
const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
/** narrow tapering blade along a quadratic curve */
function blade(c: C, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, col: string, tip = 0.12, rib?: string) {
  const n = 10, L: number[][] = [], Q: number[][] = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1; let dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const ww = w * 0.5 * (t < 0.1 ? 0.6 + t * 4 : 1 - (1 - tip) * Math.pow((t - 0.1) / 0.9, 2.2)); L.push([x - dy * ww, y + dx * ww]); Q.push([x + dy * ww, y - dx * ww]); }
  const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, mix(col, '#1a1a08', 0.45)); g.addColorStop(0.35, col); g.addColorStop(1, mix(col, '#e8e59a', 0.12)); c.fillStyle = g; c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (const p of L) c.lineTo(p[0], p[1]); for (const p of Q.reverse()) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); if (rib) { c.strokeStyle = rib; c.globalAlpha = 0.5; c.lineWidth = Math.max(0.6, w * 0.12); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke(); c.globalAlpha = 1; }
}
const clip = (c: C, x: number, y: number, w: number, h: number, f: () => void) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); f(); c.restore(); };
/** leafy shoot of a tree lycopsid: needle leaves at 45–50° all round a thin axis */
function shoot(c: C, x: number, y: number, x1: number, y1: number, len: number, w: number, n: number, seed: number, cols: [string, string], axis = '#5f6436') {
  const r = rng(seed), L = Math.hypot(x1 - x, y1 - y), a0 = Math.atan2(y1 - y, x1 - x); c.strokeStyle = axis; c.lineCap = 'round'; c.lineWidth = w * 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke();
  for (let i = 0; i < n; i++) { const t = (i + r() * 0.6) / n, px = x + (x1 - x) * t, py = y + (y1 - y) * t; const s = i % 2 ? 1 : -1; const spread = (0.28 + 0.62 * r()) * (1 - 0.45 * t); const a = a0 + s * spread; const l = len * (0.75 + r() * 0.4) * (t > 0.85 ? 1.15 : 1); const ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l + l * 0.1; blade(c, px, py, px + Math.cos(a - s * 0.18) * l * 0.55, py + Math.sin(a - s * 0.18) * l * 0.55, ex, ey, w * (0.8 + r() * 0.5), mix(mix(cols[0], cols[1], r()), '#101404', 0.34 * (1 - i / n) * r())); } void L;
}
/** fan of long strap- or grass-like leaves from one point */
function fan(c: C, x: number, y: number, w: number, h: number, n: number, bw: number, seed: number, cols: [string, string], o: { spread?: number; droop?: number; tip?: number; rib?: string } = {}) { const r = rng(seed), cx = x + w / 2, by = y + h; for (let i = 0; i < n; i++) { const a = (r() * 2 - 1) * (o.spread ?? 1.15), l = h * (0.66 + 0.32 * r()) * (1 - 0.14 * Math.abs(a)); const mx = cx + Math.sin(a * 0.75) * l * 0.6, my = by - Math.cos(a * 0.75) * l * 0.66; const ex = cx + Math.sin(a) * l * 0.98, ey = by - Math.cos(a) * l * 0.92 + (o.droop ?? 0.2) * l * Math.abs(a); blade(c, cx + (r() - 0.5) * w * 0.05, by, mx, my, Math.min(x + w - 3, Math.max(x + 3, ex)), Math.min(by - 2, Math.max(y + 3, ey)), bw * (0.75 + r() * 0.5), mix(mix(cols[0], cols[1], r()), '#0e1204', 0.42 * (1 - i / n)), o.tip, o.rib); } }

/** Twice-divided fern-like frond with true small leaflets: a comb of short strokes along every side branch. */
function frond2(c: C, x: number, y: number, w: number, h: number, o: { n: number; len: number; pitch: number; bw: number; ang?: number; env: (t: number) => number; cols: [string, string]; rachis: string; seed: number; gaps?: number; curl?: number; round?: boolean }) {
  const r = rng(o.seed), cx = x + w / 2, by = y + h; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.lineCap = 'round';
  for (let i = 0; i < o.n; i++) { const t = (i + 0.35) / o.n; for (const s of [-1, 1]) { if (r() < (o.gaps ?? 0)) continue; const L = o.env(t) * (w / 2 - 4) * (0.93 + r() * 0.1); if (L < 5) continue; const a = (o.ang ?? 1.15) * (1 - 0.35 * t) + (r() - 0.5) * 0.07, py = by - h * (0.02 + 0.95 * t) - (s > 0 ? h / o.n * 0.3 : 0), q0 = cx, dx = s * Math.sin(a), dy = -Math.cos(a); const m = Math.max(4, Math.floor(L / o.pitch)); const P: number[][] = []; for (let k = 0; k <= m; k++) { const u = k / m; P.push([q0 + dx * L * u, py + dy * L * u + (o.curl ?? 0.05) * L * u * u]); }
      const base = r(); for (const e of [-1, 1]) for (let k = 1; k <= m; k++) { const u = k / m, l = o.len * (1 - Math.pow(u, 2.2) * 0.72) * Math.min(1, 0.55 + L / 120); const q = a * s + e * 1.22; c.strokeStyle = mix(mix(o.cols[0], o.cols[1], clamp01(base * 0.5 + r() * 0.5)), '#0e1206', e < 0 ? 0.22 : 0.02); c.lineWidth = o.bw * (1 - u * 0.25); const ex = P[k][0] + Math.sin(q) * l, ey = P[k][1] - Math.cos(q) * l; c.beginPath(); c.moveTo(P[k][0], P[k][1]); c.lineTo(ex, ey); c.stroke(); if (o.round) { c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(ex, ey, o.bw * 0.95, 0, 7); c.fill(); } }
      c.strokeStyle = mix(o.rachis, o.cols[1], 0.4); c.lineWidth = Math.max(1.1, o.bw * 0.55); c.beginPath(); P.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); } }
  c.strokeStyle = o.rachis; for (let i = 0; i < 14; i++) { c.lineWidth = Math.max(1.2, w * 0.018 * (1 - i / 14)); c.beginPath(); c.moveTo(cx, by - h * 0.97 * i / 14); c.lineTo(cx, by - h * 0.97 * (i + 1) / 14); c.stroke(); } c.restore();
}
const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;

export function leafAtlas() {
  return atlas(Z, c => {
    const G1: [string, string] = ['#4c652b', '#7d9244'], OLD: [string, string] = ['#63563a', '#8f7d52'];
    clip(c, 0, 0, 256, 768, () => { shoot(c, 128, 766, 128, 60, 92, 5.2, 190, 1, G1); });
    // dichotomous end branch with leafy shoots: two to three orders of equal forks
    clip(c, 0, 1536, 512, 512, () => { const go = (x: number, y: number, a: number, l: number, k: number, s: number) => { const ex = x + Math.sin(a) * l, ey = y - Math.cos(a) * l; if (k === 0) { shoot(c, x, y, ex, ey, 40, 3.4, 90, s, G1); return; } c.strokeStyle = '#6b6844'; c.lineWidth = 3 + k * 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke(); shoot(c, x, y, ex, ey, 30, 3, 40, s + 7, G1); go(ex, ey, a - 0.42, l * 0.92, k - 1, s * 2 + 1); go(ex, ey, a + 0.4, l * 0.9, k - 1, s * 2 + 2); }; go(256, 2047, 0.03, 140, 2, 5); go(256, 2047, -0.75, 120, 1, 15); go(256, 2047, 0.72, 125, 1, 25); });
    clip(c, 256, 0, 512, 512, () => fan(c, 256, 0, 512, 512, 40, 6.4, 2, G1, { spread: 1.15, droop: 0.34, tip: 0.1 }));
    clip(c, 256, 512, 512, 256, () => fan(c, 256, 512, 512, 256, 26, 6, 3, OLD, { spread: 1.45, droop: 0.1, tip: 0.1 }));
    // far canopy: loose tufts on forks with much sky between
    clip(c, 256, 768, 512, 512, () => { const r = rng(8); c.strokeStyle = '#5b5738'; for (let i = 0; i < 9; i++) { c.lineWidth = 3; c.beginPath(); c.moveTo(512, 1276); c.quadraticCurveTo(512 + (r() - 0.5) * 120, 1100, 512 + (r() - 0.5) * 420, 840 + r() * 260); c.stroke(); } for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 205; const x = 512 + Math.cos(a) * d, y = 1000 + Math.sin(a) * d * 0.95; const t = Math.atan2(y - 1180, x - 512); shoot(c, x, y, x + Math.cos(t) * 52, y + Math.sin(t) * 52, 24, 3.6, 26, i + 30, G1); } });
    // Alethopteris: leathery leaflets 1–3 cm long, broadly attached and close-set, on a twice-divided frond
    const feather = (t: number) => Math.min(1, 0.45 + t * 3.4) * Math.pow(1 - t, 0.62);
    frond2(c, 768, 0, 512, 1024, { n: 25, len: 15, pitch: 4.3, bw: 3.5, env: feather, cols: ['#3a5223', '#66823a'], rachis: '#6f6a3c', seed: 11, gaps: 0.02 });
    frond2(c, 512, 1280, 256, 768, { n: 21, len: 12, pitch: 3.9, bw: 3, env: feather, cols: ['#40592a', '#6c883e'], rachis: '#6f6a3c', seed: 14, gaps: 0.02 });
    frond2(c, 1280, 0, 256, 1024, { n: 21, len: 8, pitch: 4.8, bw: 2.3, ang: 0.7, env: feather, cols: ['#43351f', '#7a6440'], rachis: '#4a3b26', seed: 12, gaps: 0.3, curl: 0.4 });
    // marattialean frond: many narrow side leaves with small rounded leaflets
    frond2(c, 768, 1024, 384, 1024, { n: 34, len: 9.5, pitch: 3.5, bw: 2.9, ang: 1.25, env: t => Math.sin(Math.PI * Math.pow(0.12 + 0.88 * t, 0.66)) ** 0.8, cols: ['#45662b', '#789446'], rachis: '#6f6038', seed: 21, gaps: 0.01 });
    // small ground ferns (Renaultia, Zeilleria type): lacy, triangular
    frond2(c, 1152, 1024, 384, 512, { n: 14, len: 9.5, pitch: 5.4, bw: 2.7, ang: 1.1, env: t => 1 - 0.94 * t, cols: ['#4a6c2f', '#85a24e'], rachis: '#5f6236', seed: 31, gaps: 0.02, round: true });
    frond2(c, 1152, 1536, 384, 512, { n: 17, len: 8.5, pitch: 4.8, bw: 2.4, ang: 1.05, env: t => Math.sin(Math.PI * Math.pow(0.1 + 0.9 * t, 0.7)) ** 0.7 * 0.86, cols: ['#426229', '#748f40'], rachis: '#5a5a33', seed: 33, gaps: 0.03, round: true });
    // Cordaites: strap leaves with rounded tips and parallel veins
    clip(c, 1536, 0, 512, 512, () => fan(c, 1536, 0, 512, 512, 19, 34, 41, ['#4b6534', '#7a8f4c'], { spread: 1.25, droop: 0.24, tip: 0.62, rib: '#9aa966' }));
    clip(c, 1536, 512, 512, 256, () => fan(c, 1536, 512, 512, 256, 11, 24, 42, ['#6d6248', '#948466'], { spread: 1.4, droop: 0.05, tip: 0.6, rib: '#5a5038' }));
    clip(c, 1536, 768, 512, 256, () => { const r = rng(43); for (let i = 0; i < 5; i++) { const y = 795 + i * 50; blade(c, 1544, y, 1790, y + (r() - 0.5) * 60, 2036, y + (r() - 0.5) * 34, 32 + r() * 8, mix('#6a5c40', '#9c8b68', r()), 0.6, '#584c34'); } });
    // Annularia: flat star of 8–20 narrow leaves
    clip(c, 1536, 1024, 256, 256, () => { const r = rng(51); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + (r() - 0.5) * 0.06, l = 112 * (0.88 + r() * 0.14); blade(c, 1664, 1152, 1664 + Math.cos(a) * l * 0.5, 1152 + Math.sin(a) * l * 0.5, 1664 + Math.cos(a) * l, 1152 + Math.sin(a) * l, 15, mix('#5f8038', '#98b25c', r()), 0.3, '#b9c682'); } });
    // Asterophyllites: side branch with cup-shaped whorls
    clip(c, 1792, 1024, 256, 768, () => { const r = rng(52); c.strokeStyle = '#74824a'; c.lineWidth = 7; c.beginPath(); c.moveTo(1920, 1790); c.lineTo(1920, 1040); c.stroke(); for (let k = 0; k < 15; k++) { const y = 1766 - k * 48, sz = 1 - 0.5 * (k / 15) ** 2; for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 2.7, l = 72 * sz * (0.86 + r() * 0.2); blade(c, 1920, y, 1920 + Math.sin(a) * l * 0.62, y - Math.cos(a) * l * 0.35, 1920 + Math.sin(a) * l * 1.35, y - Math.cos(a) * l * 0.75 - 10, 6.5, mix('#587a34', '#8fa955', r()), 0.2); } } });
    clip(c, 1536, 1280, 256, 256, () => { const r = rng(53); for (let k = 0; k < 9; k++) { let x = 1664 + (r() - 0.5) * 60, y = 1408 + (r() - 0.5) * 60; const a = k / 9 * 6.28 + r() * 0.4; for (let j = 0; j < 5; j++) { const nx = x + Math.cos(a + j * 0.1) * 22, ny = y + Math.sin(a + j * 0.1) * 22; c.strokeStyle = '#6a7440'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283 + j, l = 14 - j; c.fillStyle = mix('#527634', '#8fad58', r()); c.beginPath(); c.moveTo(nx, ny); c.lineTo(nx + Math.cos(q - 0.33) * l, ny + Math.sin(q - 0.33) * l); c.lineTo(nx + Math.cos(q + 0.33) * l, ny + Math.sin(q + 0.33) * l); c.fill(); } x = nx; y = ny; } } });
    // thin climbing seed fern
    clip(c, 0, 768, 256, 768, () => { const r = rng(61); let x = 128; for (let i = 0; i < 30; i++) { const y = 1530 - i * 25, nx = 128 + Math.sin(i * 0.5) * 30; c.strokeStyle = '#5f5632'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, y - 26); c.stroke(); x = nx; const s = i % 2 ? 1 : -1, L = 72 + r() * 22, ex = x + s * L, ey = y - 30 + r() * 20; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y - 12); c.lineTo(ex, ey); c.stroke(); for (let k = 1; k < 8; k++) { const u = k / 8, px = x + (ex - x) * u, py = y - 12 + (ey - y + 12) * u; for (const e of [-1, 1]) { const l = 20 * (1 - u * 0.6); for (let q = 1; q <= 3; q++) { c.fillStyle = mix('#3f5c27', '#7a9444', r()); c.beginPath(); c.arc(px + s * q * 1.6, py + e * l * q / 3, 3.9 - q * 0.5, 0, 7); c.fill(); } } } } });
    // fresh Calamites shoot tip and young lycopsid top
    clip(c, 1536, 1536, 256, 512, () => { fan(c, 1536, 1536, 256, 512, 34, 8, 71, ['#6f8c3c', '#a3b65c'], { spread: 0.62, droop: 0.06, tip: 0.1 }); });
    clip(c, 1792, 1792, 256, 256, () => { shoot(c, 1920, 2046, 1920, 1830, 64, 4.6, 70, 72, G1); });
  });
}

/** Ground litter: shed strap leaves, needle leaves, bark flakes, fern scraps, charcoal. Four 512 px squares. */
export const LIT = { needles: [0, 0, 0.5, 0.5], flakes: [0.5, 0, 0.5, 0.5], straps: [0, 0.5, 0.5, 0.5], coal: [0.5, 0.5, 0.5, 0.5] } as Record<string, Rect>;
export function litterAtlas() {
  return atlas(1024, c => {
    const spot = (r: () => number) => { const a = r() * 6.28, d = Math.pow(r(), 0.6) * 222; return [256 + Math.cos(a) * d, 256 + Math.sin(a) * d]; };
    const needle = (r: () => number, ox: number, oy: number, n: number, len: number) => { for (let i = 0; i < n; i++) { const [x, y] = spot(r), a = r() * 6.28, l = len * (0.5 + r()); blade(c, ox + x - Math.cos(a) * l / 2, oy + y - Math.sin(a) * l / 2, ox + x + (r() - 0.5) * l * 0.4, oy + y + (r() - 0.5) * l * 0.4, ox + x + Math.cos(a) * l / 2, oy + y + Math.sin(a) * l / 2, 3.2 + r() * 2.4, mix(mix('#2a2119', '#54483a', r()), '#120e09', r() * 0.65)); } };
    clip(c, 0, 0, 512, 512, () => { const r = rng(1); needle(r, 0, 0, 210, 120); });
    clip(c, 512, 0, 512, 512, () => { const r = rng(2); needle(r, 512, 0, 70, 90); for (let i = 0; i < 46; i++) { const [x, y] = spot(r); const s = 10 + r() * 30, a = r() * 6.28; c.save(); c.translate(512 + x, y); c.rotate(a); c.fillStyle = mix('#241d15', '#54493a', r()); c.beginPath(); c.moveTo(-s, -s * 0.5); c.lineTo(s * 0.8, -s * (0.3 + r() * 0.3)); c.lineTo(s, s * 0.4); c.lineTo(-s * 0.7, s * (0.35 + r() * 0.3)); c.closePath(); c.fill(); c.clip(); for (let q = -6; q < 7; q++) for (let k = -8; k < 9; k++) { c.fillStyle = r() < 0.5 ? 'rgba(20,14,8,.34)' : 'rgba(150,132,96,.16)'; const X = (k + (q & 1) * 0.5) * 7, Y = q * 7; c.beginPath(); c.moveTo(X - 3, Y); c.lineTo(X, Y - 6); c.lineTo(X + 3, Y); c.lineTo(X, Y + 6); c.fill(); } c.restore(); } for (let i = 0; i < 26; i++) { const [x, y] = spot(r); c.strokeStyle = mix('#2c241a', '#5a4d38', r()); c.lineWidth = 3 + r() * 6; c.lineCap = 'round'; const a = r() * 6.28, l = 20 + r() * 50; c.beginPath(); c.moveTo(512 + x, y); c.lineTo(512 + x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } });
    clip(c, 0, 512, 512, 512, () => { const r = rng(3); for (let i = 0; i < 44; i++) { const [x, y] = spot(r), a = r() * 6.28, l = 130 + r() * 150; blade(c, x - Math.cos(a) * l / 2, 512 + y - Math.sin(a) * l / 2, x + (r() - 0.5) * 60, 512 + y + (r() - 0.5) * 60, x + Math.cos(a) * l / 2, 512 + y + Math.sin(a) * l / 2, 13 + r() * 11, mix(mix('#5c4d36', '#a39069', r()), '#1c150c', r() * 0.45), 0.6, '#4a3f2c'); } });
    clip(c, 512, 512, 512, 512, () => { const r = rng(4); for (let i = 0; i < 330; i++) { const [x, y] = spot(r); const s = 2 + r() ** 2 * 15; c.save(); c.translate(512 + x, 512 + y); c.rotate(r() * 6.28); const k = r(); c.fillStyle = mix('#0a0908', '#3c3833', k * k); c.fillRect(-s, -s * 0.6, s * 2, s * 1.2); c.fillStyle = 'rgba(120,118,115,.25)'; c.fillRect(-s, -s * 0.6, s * 2, s * 0.35); c.restore(); } needle(r, 512, 512, 24, 60); });
  });
}

/** A strip of distant forest, 64 m × 32 m, repeated around the horizon. */
export function bandTexture() {
  const W = 2048, Hh = 1024, px = W / 64; const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const c = cv.getContext('2d'); const r = rng(77); const wrap = (x: number, w: number, f: (x: number) => void) => { f(x); if (x - w < 0) f(x + W); if (x + w > W) f(x - W); };
  for (let layer = 0; layer < 3; layer++) { const n = [34, 26, 20][layer], k = [0.62, 0.8, 1][layer]; for (let i = 0; i < n; i++) { const x = r() * W, h = (9 + r() * r() * 17) * px * (0.8 + 0.2 * layer), w = (0.2 + r() * 0.28) * px; const col = mix('#3d3a2a', '#6b6650', r() * 0.7 + layer * 0.15); wrap(x, 130, X => { const g = c.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, mix(col, '#1c1a12', 0.5)); g.addColorStop(0.6, col); g.addColorStop(1, mix(col, '#cfc69c', 0.18)); c.fillStyle = g; c.fillRect(X - w / 2, Hh - h, w, h); });
      const q = r(), cols: [string, string] = [mix('#43552a', '#566e33', r()), mix('#6c8440', '#8ba052', k)]; const sd = Math.floor(r() * 1e6); if (q < 0.45) wrap(x, 90, X => { const rr = rng(sd); for (let j = 0; j < 46; j++) { const a = (rr() * 2 - 1) * 1.9 - Math.PI / 2, l = (0.5 + rr() * 0.8) * px, y = Hh - h + rr() * 2.2 * px; blade(c, X, y, X + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6 - 4, X + Math.cos(a) * l, y + Math.sin(a) * l + 9, 2.6, mix(cols[0], cols[1], rr())); } }); else if (q < 0.85) wrap(x, 150, X => { const rr = rng(sd); const go = (x0: number, y0: number, a: number, l: number, o: number) => { const ex = x0 + Math.sin(a) * l, ey = y0 - Math.cos(a) * l; c.strokeStyle = col; c.lineWidth = 1.2 + o * 1.3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(ex, ey); c.stroke(); if (!o) { shoot(c, ex, ey, ex + Math.sin(a) * 15, ey - Math.cos(a) * 15, 13, 2.2, 20, Math.floor(rr() * 1e5), cols); return; } go(ex, ey, a - 0.35 - rr() * 0.2, l * 0.84, o - 1); go(ex, ey, a + 0.35 + rr() * 0.2, l * 0.84, o - 1); }; go(X, Hh - h, (rr() - 0.5) * 0.2, 1.35 * px, 4); }); }
  }
  for (let i = 0; i < 260; i++) { const x = r() * W, h = (1 + r() * 2.6) * px, sd = Math.floor(r() * 1e6), dk = r(); wrap(x, 90, X => { const rr = rng(sd); for (let j = 0; j < 12; j++) { const a = (rr() * 2 - 1) * 1.15, l = h * (0.6 + rr() * 0.5); blade(c, X, Hh, X + Math.sin(a * 0.6) * l * 0.6, Hh - Math.cos(a) * l * 0.8, X + Math.sin(a) * l, Hh - Math.cos(a) * l * 0.8, 6 + rr() * 9, mix(mix('#37481f', '#637b38', rr()), '#1a2010', dk * 0.5)); } }); }
  const g = c.createLinearGradient(0, Hh - 1.6 * px, 0, Hh); g.addColorStop(0, 'rgba(30,34,18,0)'); g.addColorStop(0.5, 'rgba(30,34,18,1)'); c.fillStyle = g; c.fillRect(0, Hh - 1.6 * px, W, 1.6 * px);
  const im = c.getImageData(0, 0, W, Hh), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 160) { d[i] = 74; d[i + 1] = 86; d[i + 2] = 46; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, Hh); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
