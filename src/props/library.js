// Compiles the catalogue into batch geometry plus everything physics and destruction need to know about each piece.
import { CATALOG, buildProp } from './catalog.js';
import { META } from './meta.js';
import { makePatterns } from './fracture.js';

// density-like weights, loudness family, fracture pattern, how readily it burns (0 = never), heat given off, smoke
export const CLS = {
  wood: { w: 0.6, pat: 'plank', burn: 1, fuel: 30, heat: 1, smoke: 0.8, snd: 'wood' }, metal: { w: 1.3, pat: null, burn: 0, fuel: 0, heat: 0, smoke: 0, snd: 'metal' },
  plastic: { w: 0.9, pat: 'block', burn: 0.55, fuel: 20, heat: 0.9, smoke: 2, snd: 'plastic' }, glass: { w: 2, pat: 'glass', burn: 0, fuel: 0, heat: 0, smoke: 0, snd: 'glass' },
  fabric: { w: 0.25, pat: 'block', burn: 1.6, fuel: 24, heat: 1.1, smoke: 1.4, snd: 'soft' }, foam: { w: 0.2, pat: 'block', burn: 1.8, fuel: 26, heat: 1.2, smoke: 1.8, snd: 'soft' },
  card: { w: 0.3, pat: 'plate', burn: 2.2, fuel: 9, heat: 1, smoke: 0.7, snd: 'card' }, paper: { w: 0.3, pat: null, burn: 3, fuel: 3, heat: 0.7, smoke: 0.4, snd: 'paper' },
  gypsum: { w: 1, pat: 'drywall', burn: 0, fuel: 0, heat: 0, smoke: 0, snd: 'gypsum' }, tile: { w: 0.4, pat: 'plate', burn: 0.3, fuel: 10, heat: 0.35, smoke: 0.8, snd: 'tile' },
  ceramic: { w: 2, pat: 'block', burn: 0, fuel: 0, heat: 0, smoke: 0, snd: 'glass' }, leaf: { w: 0.1, pat: null, burn: 1.6, fuel: 5, heat: 0.7, smoke: 0.7, snd: 'paper' },
  bulb: { w: 0.5, pat: 'glass', burn: 0, fuel: 0, heat: 0, smoke: 0, snd: 'glass' }, lens: { w: 0.5, pat: 'glass', burn: 0.4, fuel: 6, heat: 0.5, smoke: 1.5, snd: 'plastic' }, pane: { w: 2, pat: 'glass', burn: 0, fuel: 0, heat: 0, smoke: 0, snd: 'glass' },
};

function shapeOf(lo, c, h) { // box when vertices sit at the corners of the bounds, otherwise a convex hull of the coarse mesh
  const P = lo.p, d = Math.hypot(...h) * 0.3; let box = true;
  for (let k = 0; k < 8 && box; k++) { const x = c[0] + (k & 1 ? h[0] : -h[0]), y = c[1] + (k & 2 ? h[1] : -h[1]), z = c[2] + (k & 4 ? h[2] : -h[2]); let m = 1e9; for (let i = 0; i < P.length; i += 3) m = Math.min(m, Math.hypot(P[i] - x, P[i + 1] - y, P[i + 2] - z)); if (m > d) box = false; }
  if (box) return null; const n = P.length / 3, st = Math.max(1, Math.ceil(n / 90)), pts = []; for (let i = 0; i < n; i += st) pts.push(P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]); return new Float32Array(pts);
}
function look(g) { // dominant material layer and colour of a piece
  const t = new Map(); for (let i = 0; i < g.m.length; i += 4) { const k = g.m[i]; const e = t.get(k) || [0, 0, 0, 0, 0, 0]; const j = i / 4 * 3; e[0]++; e[1] += g.c[j]; e[2] += g.c[j + 1]; e[3] += g.c[j + 2]; e[4] = g.m[i + 1]; e[5] = g.m[i + 3]; t.set(k, e); }
  let b = null, L = 0; for (const [k, e] of t) if (!b || e[0] > b[0]) { b = e; L = k; } return { lay: L, col: [b[1] / b[0], b[2] / b[0], b[3] / b[0]], tint: b[4], metal: b[5] };
}

export async function buildLibrary(batch, tick = async () => {}) {
  const lib = {}, names = Object.keys(CATALOG); let n = 0;
  for (const name of names) {
    const D = CATALOG[name], vs = []; for (let v = 0; v < (D.variants || 1); v++) {
      const ps = buildProp(name, v), order = [...ps.filter(p => p.cls !== 'pane'), ...ps.filter(p => p.cls === 'pane')], ids = batch.addProp(order), M = META[name]; let wsum = 0; const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      const pieces = order.map((p, i) => {
        const b = p.hi.bounds(), c = [0, 1, 2].map(k => (b[k] + b[k + 3]) / 2), h = [0, 1, 2].map(k => Math.max(0.002, (b[k + 3] - b[k]) / 2)), K = CLS[p.cls] || CLS.plastic, w = Math.pow(h[0] * h[1] * h[2] * 8, 0.8) * K.w + 1e-5; wsum += w; for (let k = 0; k < 3; k++) { B[k] = Math.min(B[k], b[k]); B[k + 3] = Math.max(B[k + 3], b[k + 3]); }
        return { cls: p.cls, K, hp: p.hp, geo: ids.pieces[i], c, h, w, mover: p.mover, screen: p.screen, hull: shapeOf(p.lo, c, h), ...look(p.lo) };
      });
      const mass = M ? M[3] : 10; for (const p of pieces) p.mass = mass * p.w / wsum;
      vs.push({ name, v, full: ids.full, pieces, mass, box: B, c: [0, 1, 2].map(k => (B[k] + B[k + 3]) / 2), h: [0, 1, 2].map(k => (B[k + 3] - B[k]) / 2), lamp: D.lamp, fuel: D.fuel, movers: pieces.some(p => p.mover) });
    }
    lib[name] = vs; if (++n % 12 === 0) await tick(n / names.length);
  }
  const P = makePatterns(), pats = {}; for (const k in P) pats[k] = P[k].map(list => list.map(p => ({ geo: batch.add(p.g, null), c: p.c, h: p.h, pts: p.pts })));
  return { lib, pats };
}
