// Pre-computed fracture patterns of a unit box. An object breaks by scaling a pattern to its exact size, so the
// pieces first appear in the shape of the intact part and then come apart.
import { RNG } from '../core/rng.js';
import { G } from './geo.js';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]);

function boxPoly() { const v = (x, y, z) => [x - 0.5, y - 0.5, z - 0.5]; return [
  { n: [0, 1, 0], t: 1, p: [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)] }, { n: [0, -1, 0], t: 2, p: [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)] },
  { n: [1, 0, 0], t: 3, p: [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)] }, { n: [-1, 0, 0], t: 3, p: [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)] },
  { n: [0, 0, 1], t: 3, p: [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)] }, { n: [0, 0, -1], t: 3, p: [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)] }]; }
function clip(poly, n, d) { // keep dot(n,x) <= d
  const out = [], cap = [];
  for (const f of poly) { const q = []; for (let i = 0; i < f.p.length; i++) { const a = f.p[i], b = f.p[(i + 1) % f.p.length], da = dot(n, a) - d, db = dot(n, b) - d; if (da <= 0) q.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db), c = a.map((v, k) => v + (b[k] - v) * t); q.push(c); cap.push(c); } } if (q.length > 2) out.push({ n: f.n, t: f.t, p: q }); }
  if (cap.length > 2) { const c = [0, 1, 2].map(k => cap.reduce((s, v) => s + v[k], 0) / cap.length), u = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0], ul = Math.hypot(...u), U = u.map(v => v / ul), V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]]; const s = cap.map(p => ({ p, a: Math.atan2(dot(sub(p, c), V), dot(sub(p, c), U)) })).sort((a, b) => a.a - b.a).map(v => v.p), un = s.filter((p, i) => Math.hypot(...sub(p, s[(i + 1) % s.length])) > 1e-5); if (un.length > 2) out.push({ n, t: 4, p: un }); }
  return out;
}
function voronoi(seeds, metric) { // metric scales space so cells elongate
  const out = [];
  seeds.forEach((s, i) => { let P = boxPoly(); seeds.forEach((q, j) => { if (i === j || !P.length) return; const n = sub(q, s).map((v, k) => v * metric[k] * metric[k]), m = s.map((v, k) => (v + q[k]) / 2), l = Math.hypot(...n); P = clip(P, n.map(v => v / l), dot(n, m) / l); }); if (P.length > 3) out.push(P); });
  return out;
}
function toPiece(poly, drywall) {
  const g = new G(), pts = []; let b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const f of poly) for (const p of f.p) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[k]); b[k + 3] = Math.max(b[k + 3], p[k]); }
  const c = [0, 1, 2].map(k => (b[k] + b[k + 3]) / 2), h = [0, 1, 2].map(k => (b[k + 3] - b[k]) / 2);
  for (const f of poly) { const code = drywall ? (f.t === 1 ? 21 : f.t === 2 ? 22 : 11) : f.t === 4 ? 23 : 20; g.mat(code, f.t === 4 && !drywall ? [1, 1, 1] : [1, 1, 1], { t: 1 }); const id = f.p.map(p => { const q = sub(p, c); pts.push(...q); return g.v(q, f.n, [0, 0]); }); for (let i = 1; i < id.length - 1; i++) g.tri(id[0], id[i], id[i + 1]); }
  return { g, c, h, pts: new Float32Array(pts) };
}
export function makePatterns() {
  const r = new RNG(77), P = { plate: [], plank: [], block: [], glass: [], drywall: [] };
  const sd = (n, f) => Array.from({ length: n }, (_, i) => f(i)), u = () => r.f() - 0.5;
  for (let k = 0; k < 2; k++) P.plate.push(voronoi(sd(7, () => [u(), 0, u()]), [1, 0.01, 1]).map(p => toPiece(p)));
  for (let k = 0; k < 3; k++) P.drywall.push(voronoi(sd(6 + k * 2, () => [u(), 0, u()]), [1, 0.01, 1]).map(p => toPiece(p, true)));
  for (let k = 0; k < 3; k++) P.plank.push(voronoi(sd(6, i => [(i % 2 ? 0.25 : -0.25) + u() * 0.3, u() * 0.9, u() * 0.9]), [0.35, 0.8, 1]).map(p => toPiece(p))); // long splinters along x
  for (let k = 0; k < 2; k++) P.block.push(voronoi(sd(6, () => [u(), u(), u()]), [1, 1, 1]).map(p => toPiece(p)));
  for (let k = 0; k < 2; k++) { const cx = u() * 0.4, cz = u() * 0.4; P.glass.push(voronoi(sd(15, i => { const ring = i < 5 ? 0.1 : 0.34, a = i * 2.4 + u(); return [Math.max(-0.5, Math.min(0.5, cx + Math.cos(a) * ring * (1 + u() * 0.5))), 0, Math.max(-0.5, Math.min(0.5, cz + Math.sin(a) * ring * (1 + u() * 0.5)))]; }), [1, 0.01, 1]).map(p => toPiece(p))); }
  return P;
}
