// Structural integrity. Walls: multi-source cost search from supported cells (corbelling / arching limits per
// material). Slabs: two-way span check plus cantilever limits. Anything without a load path detaches.
import { W, slabSolid, SLX, SLZ, roomAt } from '../world/world.js';
import { H, LEVELS, BX, BZ, gi } from '../world/plan.js';

const LIM = { brick: 7, silicate: 7, gypsum: 5, concrete: 9 }, HANG = { brick: 3, silicate: 3, gypsum: 2, concrete: 1 };
const nbs = [];
const wallPanel = (ax, x, y, z) => { const g = ax ? gi(Math.floor(x * 2) + 4, Math.floor((y + 2.8) / .56), Math.round(z * 2) + 4) : gi(Math.round(x * 2) + 4, Math.floor((y + 2.8) / .56), Math.floor(z * 2) + 4), p = W.wallAt[ax][g]; return p >= 0 ? W.panels[p] : null; };
/** Is there something solid holding the wall's base at distance u along it? */
function based(p, u) {
  if (p.level < 0) return true; const A = p.axis, x = A === 0 ? p.line : p.a0 + u, z = A === 0 ? p.a0 + u : p.line, y = p.y0;
  const q = wallPanel(A === 0 ? 0 : 1, x, y - .5, z); if (q && q !== p && (p.kind === 'ext' || q.structural) && q.solid(u + p.a0 - q.a0, q.H - .03)) return true;
  const e = p.T / 2 + .1; return A === 0 ? slabSolid(p.level, x - e, z) || slabSolid(p.level, x + e, z) : slabSolid(p.level, x, z - e) || slabSolid(p.level, x, z + e);
}
/** Returns cells of a wall that have lost their load path. */
export function solveWall(p) {
  p.ensure(); const { cells: C, S, nv: V, nw, N } = p, cost = new Uint8Array(N).fill(255), lim = LIM[p.phys.name] || 7, hang = HANG[p.phys.name] || 2, B = Array.from({ length: lim + 4 }, () => []);
  for (let i = 0; i < S; i++) { const c = i, u = p.brick ? (p.c0[c] + p.c1[c]) / 2 : (p.us[i] + p.us[i + 1]) / 2; let ok = -1; for (let k = 0; k < nw; k++) { const q = c + S * V * k; if (C[q]) { if (ok < 0) ok = based(p, u) ? 1 : 0; if (ok) { cost[q] = 0; B[0].push(q); } } } }
  // masonry bonded into a perpendicular wall gives weak side support
  for (const e of [0, 1]) { const u = e ? p.W + .1 : -.1, A = p.axis; for (let j = 0; j < V; j++) { const y = p.y0 + (p.brick ? (j + .5) * p.rh : (p.vs[j] + p.vs[j + 1]) / 2), x = A === 0 ? p.line : p.a0 + u, z = A === 0 ? p.a0 + u : p.line; const q = wallPanel(A === 0 ? 1 : 0, x, y, z); if (!q || q === p) continue; const qu = (A === 0 ? x : z) - q.a0; if (!(q.solid(qu - .16, y - q.y0) || q.solid(qu + .16, y - q.y0))) continue; for (let k = 0; k < nw; k++) for (const i of e ? [S - 1, S - 2] : [0]) { const c = i + S * (j + V * k); if (C[c] && cost[c] > 3) { cost[c] = 3; B[3].push(c); break; } } } }
  for (let d = 0; d <= lim; d++) for (const c of B[d]) { if (cost[c] !== d) continue; for (let q = 0; q < 6; q++) { const w = d + (q === 3 ? 0 : q === 2 ? hang : 1); if (w > lim) continue; for (const n of p.nb(c, q, nbs)) if (C[n] && cost[n] > w) { cost[n] = w; (w === d ? B[d] : B[w]).push(n); } } }
  const out = []; for (let c = 0; c < N; c++) if (C[c] && cost[c] === 255) out.push(c); return out;
}
/** Load-bearing masonry crushes when too little of a course is left to carry the storeys above. */
export function crushRow(p) {
  if (!p.structural || !p.cells || p.kind === 'parapet' || p.slab) return -1; const above = LEVELS - p.level; if (above < 1) return -1; const { cells: C, S, nv: V, nw } = p; let worst = 1, row = -1;
  for (let j = 0; j < V; j++) { let a = 0, t = 0; for (let k = 0; k < nw; k++) for (let i = 0; i < S; i++) { const c = i + S * (j + V * k); if (p.isOpening(c)) continue; t++; if (C[c]) a++; } if (t && a && a / t < worst) { worst = a / t; row = j; } }
  return worst < .11 + .022 * above ? row : -1;
}
const AL = new Uint8Array(SLX * SLZ), SU = new Uint8Array(SLX * SLZ), OK = new Uint8Array(SLX * SLZ), best = [new Uint8Array(SLX * SLZ), new Uint8Array(SLX * SLZ)];
/** Returns Map(panel -> cells) of slab cells at a level that can no longer span. */
export function solveSlab(l) {
  const g = W.slabGrid[l + 1], cc = W.slabCell[l + 1], out = new Map(); if (l < 0) return out; SU.fill(0); OK.fill(0);
  for (let i = 0; i < AL.length; i++) { const p = g[i]; AL[i] = p >= 0 && (!W.panels[p].cells || W.panels[p].cells[cc[i]] > 0) ? 1 : 0; }
  for (const p of W.walls) { // bearing lines: structural walls directly below
    if (p.level !== l - 1 || !p.structural || p.kind === 'parapet') continue; const n = Math.round((p.g1 - p.g0) * 4); for (let t = 0; t < n; t++) { const w = p.g0 + (t + .5) / 4; if (!p.solid(w - p.a0, (p.kind === 'ext' ? H - .24 : p.H - .03))) continue; const L = Math.round(p.line * 4), s = Math.floor(w * 4); for (const e of [-1, 0]) { const a = L + e; if (p.axis === 0) { if (a >= 0 && a < SLX) SU[a + s * SLX] = 1; } else if (a >= 0 && a < SLZ) SU[s + a * SLX] = 1; } }
  }
  const scan = (n, m, at) => { for (let b = 0; b < m; b++) { let d = 99; const L = new Uint8Array(n); for (let a = 0; a < n; a++) { const q = at(a, b); d = !AL[q] ? 99 : SU[q] ? 0 : Math.min(99, d + 1); L[a] = d; } d = 99; for (let a = n - 1; a >= 0; a--) { const q = at(a, b); d = !AL[q] ? 99 : SU[q] ? 0 : Math.min(99, d + 1); if (AL[q] && (L[a] + d <= 27 || Math.min(L[a], d) <= 5)) OK[q] = 1; } } };
  scan(SLX, SLZ, (a, b) => a + b * SLX); scan(SLZ, SLX, (a, b) => b + a * SLX);
  for (let pass = 0; pass < 2; pass++) { const add = []; for (let k = 0; k < SLZ; k++) for (let i = 0; i < SLX; i++) { const q = i + k * SLX; if (!AL[q] || OK[q]) continue; if ((i > 0 && OK[q - 1]) || (i < SLX - 1 && OK[q + 1]) || (k > 0 && OK[q - SLX]) || (k < SLZ - 1 && OK[q + SLX])) add.push(q); } for (const q of add) OK[q] = 1; }
  for (let q = 0; q < AL.length; q++) if (AL[q] && !OK[q]) { const p = W.panels[g[q]]; p.ensure(); let s = out.get(p); if (!s) out.set(p, s = new Set()); s.add(cc[q]); } return out;
}
