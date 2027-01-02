// Damage routing. Tools and physics impacts call hit(); panels lose plaster, crack, shed cells; unsupported regions
// detach as chunks; assemblies lose parts and split; fragments shatter further or crumble into bits and dust.
import R from '@dimforge/rapier3d-simd-compat';
import { W, refreshFaces, colliders, EXT, trace, roomAt } from '../world/world.js';
import { paint, AT } from '../world/panels.js';
import { H, LEVELS, BX, BZ } from '../world/plan.js';
import { MATS, M, avgAlbedo, PHYS } from '../engine/materials.js';
import { Obj, fragment, P, CG, GRP, DYN } from '../world/objects.js';
import { GI } from '../engine/geometry.js';
import * as I from '../engine/instances.js';
import { bit, wakeBits } from './debris.js';
import * as FX from './particles.js';
import { solveWall, solveSlab, crushRow } from './structure.js';
import { Rng, clamp, qrot, qmul, qinv, hash3 } from '../engine/math.js';

const r = new Rng(5150);
export const Q = { maxPieces: 340, maxChunks: 90, scale: 1 };
export const DS = { pieces: [], chunks: new Set(), queue: [], slabDirty: new Map(), snd: null, air: [], shake: 0, stats: { cells: 0, mass: 0, parts: 0 }, fire: null, camera: [0, 0, 0], onWin: null, hitStop: 0, warn: new Map(), blastAt: null };
const sound = (k, x, y, z, g, sz, brk) => DS.snd?.(k, x, y, z, g, sz, brk);
const airSrc = (x, y, z, rad, smoke, dust, heat, push) => DS.air.push([x, y, z, rad, smoke, dust, heat, push]);
const later = (t, f) => DS.queue.push({ t, f });

// ---- panels ---------------------------------------------------------------------------------------------------
const finCol = (p, s) => avgAlbedo(s ? p.finB : p.finA); const tintOf = p => { const k = .75 + r.f() * .45; return [k, k, k]; };
const rawMat = p => p.core + 1;
function touched(p) { p.meshDirty = p.colDirty = p.faceDirty = true; W.dirtyPanels.add(p); }
W.dirtyPanels = new Set();
const H8 = new Float32Array(24);
/** Removes a cell and turns it into a rigid piece, or into bits when the budget is exhausted. */
function eject(p, c, v, spin = 4, frame) {
  p.hull(c, H8); const o = frame || { p: [p.x0, p.y0, p.z0], q: p.quat }; const cx = (H8[0] + H8[21]) / 2, cy = (H8[1] + H8[22]) / 2, cz = (H8[2] + H8[23]) / 2, w = qrot(o.q, cx, cy, cz); const x = w[0] + o.p[0], y = w[1] + o.p[1], z = w[2] + o.p[2]; DS.stats.cells++;
  const vol = Math.abs((H8[21] - H8[0]) * (H8[22] - H8[1]) * (H8[23] - H8[2])); DS.stats.mass += vol * p.phys.dens; const near = Math.hypot(x - DS.camera[0], y - DS.camera[1], z - DS.camera[2]); let ob = null;
  if (DS.pieces.length < Q.maxPieces * (near < 9 ? 1 : .6)) {
    const k = (c / p.S / p.nv) | 0, a = k === p.nw - 1, b = k === 0; for (let i = 0; i < 24; i++) H8[i] += i % 3 === 2 ? 0 : (r.f() - .5) * .012;
    ob = fragment(H8, o.p, o.q, rawMat(p), tintOf(p), { finA: a && !p.bare[0] && lossAt(p, 0, cx, cy) < .5 ? finCol(p, 0) : 0, finB: b && !p.bare[1] && lossAt(p, 1, cx, cy) < .5 ? finCol(p, 1) : 0, box: p.brick });
    if (ob) { ob.body.setLinvel({ x: v[0], y: v[1], z: v[2] }, true); ob.body.setAngvel({ x: r.r(-spin, spin), y: r.r(-spin, spin), z: r.r(-spin, spin) }, true); if (Math.hypot(...v) > 7) ob.body.enableCcd(true); DS.pieces.push(ob); ob.age = 0; }
  }
  const col = avgAlbedo(rawMat(p)), n = Math.round((ob ? 2 : 6) * Q.scale); for (let i = 0; i < n; i++) bit(x + r.r(-.08, .08), y + r.r(-.03, .03), z + r.r(-.08, .08), v[0] * r.r(.3, 1.2) + r.r(-.8, .8), v[1] * r.r(.3, 1.2) + r.r(-.5, 1.2), v[2] * r.r(.3, 1.2) + r.r(-.8, .8), ob ? r.r(.006, .018) : r.r(.012, .045), r.chance(.3) ? finCol(p, p.bare[0] ? 1 : 0) : col, r.chance(.25) ? 1 : 0);
  return ob;
}
const lossAt = (p, s, u, v) => { const a = s ? p.atlB : p.atlA, x = clamp(Math.floor(u * 16), 0, a.w - 1), y = clamp(Math.floor(v * 16), 0, a.h - 1); return AT.data[((a.y + y) * AT.N + a.x + x) * 4] / 255; };
function flakes(p, s, u, v, rad, n, vel) { // plaster / paint coming off a face
  const mat = MATS[s ? p.finB : p.finA], col = finCol(p, s), sg = s ? -1 : 1, white = [.66, .64, .59], sh = mat.phys.name === 'wood' ? 2 : mat.phys.name === 'ceramic' ? 1 : 1;
  for (let i = 0; i < n; i++) { const a = r.f() * 6.283, q = Math.sqrt(r.f()) * rad, lu = u + Math.cos(a) * q, lv = v + Math.sin(a) * q; if (lu < 0 || lv < 0 || lu > p.W || lv > p.H) continue; const w = p.toWorld(lu, lv, sg * (p.T / 2 + .01)), d = p.dirW(Math.cos(a) * .4, Math.sin(a) * .4, sg); const k = r.r(.2, 1) * vel; bit(w[0], w[1], w[2], d[0] * k, d[1] * k + r.r(-.2, .6), d[2] * k, r.r(.008, .034), r.chance(.55) ? col : white, sh); }
}
/** Damage a panel around a world point. pow: damage units at the centre, dir: world impulse direction. */
export function hitPanel(p, x, y, z, rad, pow, dir, type) {
  if (p.dead) return 0; const [u, v, n] = p.toLocal(x, y, z); if (u < -rad || v < -rad || u > p.W + rad || v > p.H + rad || Math.abs(n) > p.T / 2 + rad) return 0;
  const tough = p.phys.tough, blast = type === 'blast', side = n >= 0 ? 0 : 1, ld = p.dirL(...dir); let killed = 0; const rel = pow / tough;
  const d0 = Math.max(0, Math.abs(n) - p.T / 2), face = Math.max(.05, Math.sqrt(Math.max(0, rad * rad - d0 * d0)));
  // finishes first: plaster pops off in a wider area than the masonry breaks
  const pr = face * (blast ? 1.1 : type === 'pellet' ? 1.25 : 1.5), fs = MATS[side ? p.finB : p.finA].phys, soft = fs.name === 'wood' ? .45 : fs.name === 'plastic' ? .5 : 1; let lost = p.bare[side] ? 0 : paint(p, side, u, v, pr, Math.min(1.1, rel * 1.05 + .12) * soft, Math.min(1, rel * .8 + .25), 0); paint(p, side, u, v, pr * 2.1, 0, Math.min(.5, rel * .35), 0);
  if (blast) { paint(p, side, u, v, face * 1.05, 0, 0, Math.min(.8, .9 * (1 - d0 / rad))); }
  if (p.T < .2 && rel > .5 && !p.bare[side ^ 1]) { const q = paint(p, side ^ 1, u, v, pr * 1.15, Math.min(1, rel * .8), Math.min(1, rel * .7), 0); flakes(p, side ^ 1, u, v, pr, Math.min(26, q * .25) * Q.scale, 1.8 + rel); } else if (rel > .4) paint(p, side ^ 1, u, v, pr * 1.2, 0, rel * .3, 0);
  flakes(p, side, u, v, pr * .9, Math.min(blast ? 60 : 24, lost * .3 + (type === 'pellet' ? 3 : 2)) * Q.scale, blast ? 4 : 1.7);
  if (!p.earth) {
    const fresh = !p.cells; p.ensure(); const C = p.cells, S = p.S, V = p.nv; const j0 = p.brick ? clamp(Math.floor((v - rad) / p.rh), 0, V - 1) : p.find(p.vs, clamp(v - rad, 0, p.H)), j1 = p.brick ? clamp(Math.floor((v + rad) / p.rh), 0, V - 1) : p.find(p.vs, clamp(v + rad, 0, p.H)); const i0 = p.brick ? clamp(Math.floor((u - rad) / p.bw), 0, S - 1) : p.find(p.us, clamp(u - rad, 0, p.W)), i1 = p.brick ? clamp(Math.ceil((u + rad) / p.bw) + 1, 0, S - 1) : p.find(p.us, clamp(u + rad, 0, p.W));
    const kill = [];
    for (let k = 0; k < p.nw; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = i + S * (j + V * k); if (!C[c]) continue; const a = p.brick ? p.c0[c] : p.us[i], b = p.brick ? p.c1[c] : p.us[i + 1], e = p.brick ? j * p.rh : p.vs[j], f = p.brick ? e + p.rh : p.vs[j + 1], g0 = p.layerN(k), g1 = p.layerN(k + 1); const du = u - clamp(u, a, b), dv = v - clamp(v, e, f), dn = n - clamp(n, g0, g1), cu = u - (a + b) / 2, cv = v - (e + f) / 2; const d = Math.sqrt(du * du + dv * dv + dn * dn) * .6 + Math.sqrt(cu * cu + cv * cv + dn * dn) * .4; if (d > rad) continue;
      const q = 1 - d / rad; let dmg = rel * 255 * (blast ? q * (1.25 - .25 * q) : q) * (.72 + .56 * r.f()); if (p.nw > 1 && !blast) { const depth = side === 0 ? p.nw - 1 - k : k; let cover = 0; for (let t = 1; t <= depth; t++) { const cc = c + (side === 0 ? t : -t) * S * V; if (C[cc]) cover++; } dmg *= cover ? .30 ** cover : 1; } else if (p.nw > 1) { const depth = side === 0 ? p.nw - 1 - k : k; dmg *= .78 ** depth; }
      if (dmg < 3) continue; if (C[c] > dmg) C[c] -= dmg; else kill.push(c, q);
    }
    for (let t = 0; t < kill.length; t += 2) { const c = kill[t], q = kill[t + 1]; C[c] = 0; p.alive--; killed++; const k = blast ? pow / 60 * (.35 + q) : type === 'pellet' ? 2.6 : 2.2 + q * 1.6; let vv; if (blast) { p.hull(c, H8); const w = p.toWorld((H8[0] + H8[21]) / 2, (H8[1] + H8[22]) / 2, (H8[2] + H8[23]) / 2), dx = w[0] - x, dy = w[1] - y, dz = w[2] - z, l = Math.hypot(dx, dy, dz) || 1; const s = Math.min(13, k * 2.1 * r.r(.5, 1.2)); vv = [dx / l * s, dy / l * s + 1.2, dz / l * s]; } else { const bk = r.chance(.28) ? -.5 : 1; vv = [dir[0] * k * bk + r.r(-.7, .7), dir[1] * k * bk + r.r(-.2, .8), dir[2] * k * bk + r.r(-.7, .7)]; } eject(p, c, vv, blast ? 12 : 5); }
    if (killed) { const ph = p.phys; const am = Math.min(blast ? 9 : 5, 1.2 + killed * .22) * ph.dustAmt; FX.dust(x, y, z, p.dirW(0, 0, side ? -1 : 1).map(q => q * .7), blast ? am : am * .7, ph.dust, blast ? .5 : .2, blast ? 3 : 1.9, blast ? .55 : .2, blast ? 1 : .45); if (killed > 2) FX.dust(...p.toWorld(clamp(u, .1, p.W - .1), clamp(v, .1, p.H - .1), (side ? 1 : -1) * (p.T / 2 + .1)), p.dirW(0, 0, side ? 1 : -1), am * .7, ph.dust, .22, 1.5, blast ? .55 : .3, blast ? 1 : .6); airSrc(x, y, z, .7, 0, Math.min(blast ? 9 : 3, killed * (blast ? .28 : .14) * ph.dustAmt), 0, 0); W.wokeObjects?.(p); queueSolve(p, .03); }
    if (fresh || killed || lost) touched(p);
  } else if (lost) touched(p);
  const pc = PHYS[p.phys.name]; if (!blast) { FX.dust(x - dir[0] * .04, y - dir[1] * .04, z - dir[2] * .04, dir.map(q => -q * .6), type === 'pellet' ? 1 : 2, fs === PHYS.wood ? fs.dust : PHYS.plaster.dust, type === 'pellet' ? .09 : .14, .9, .3, .45); }
  return killed + lost * .02;
}
function queueSolve(p, t) { if (p.solveAt) return; p.solveAt = 1; later(t, () => { p.solveAt = 0; solve(p); }); }
function queueSlab(l, t) { if (l < 0 || l > LEVELS || DS.slabDirty.get(l)) return; DS.slabDirty.set(l, 1); later(t, () => { DS.slabDirty.set(l, 0); runSlab(l); }); }
/** Small pieces drop at once. A large area first groans, cracks along its edges and sheds dust, then lets go. */
function runSlab(l) {
  const m = solveSlab(l); let n = 0; for (const s of m.values()) n += s.size; if (!n) return; const area = n * .0625, w = DS.warn.get(l) || 0;
  if (area > 1.4 && P.time > w) { const t = .28 + Math.min(.9, area * .07) * r.r(.7, 1.2); DS.warn.set(l, P.time + t + .5); for (const [p, s] of m) strain(p, [...s], area); later(t, () => runSlab(l)); return; }
  for (const [p, s] of m) detach(p, [...s]);
}
const mid = (p, c) => { p.hull(c, H8); return [(H8[0] + H8[21]) / 2, (H8[1] + H8[22]) / 2]; }, nbq = [];
/** Cells of a doomed region that still touch sound material: [cell, direction, neighbour]. */
function seam(p, list) { const S = new Set(list), out = []; for (const c of list) for (let d = 0; d < 4; d++) for (const q of p.nb(c, d, nbq)) if (p.cells[q] && !S.has(q)) out.push([c, d, q]); return out; }
function strain(p, list, area) {
  const E = seam(p, list), at = E.length ? E : list.map(c => [c, 0, c]); let x = 0, y = 0, z = 0, n = 0; for (let i = 0; i < at.length; i += 1 + (at.length >> 5)) { const [u, v] = mid(p, at[i][0]), w = p.toWorld(u, v, p.slab ? -p.T / 2 - .02 : 0); x += w[0]; y += w[1]; z += w[2]; n++; for (const s of [0, 1]) if (!p.bare[s]) paint(p, s, u, v, r.r(.2, .42), s === 1 && p.slab ? r.r(0, .5) : r.r(0, .3), r.r(.5, 1), 0); if (r.chance(.6)) later(r.r(0, .5), () => { FX.dust(w[0], w[1], w[2], [0, -.9, 0], 1, p.phys.dust, r.r(.06, .2), .5, .4, .8); for (let k = 0; k < 4 * Q.scale; k++) bit(w[0] + r.r(-.15, .15), w[1], w[2] + r.r(-.15, .15), r.r(-.2, .2), r.r(-.6, 0), r.r(-.2, .2), r.r(.005, .026), r.chance(.5) ? p.phys.dust : finCol(p, 1), r.chance(.5) ? 1 : 0); }); }
  x /= n; y /= n; z /= n; sound('crack', x, y, z, Math.min(1.3, .5 + area * .12), 2 + area * .3); if (area > 2.2) sound('groan', x, y, z, Math.min(1.2, .4 + area * .07), 3); sound('dustfall', x, y, z, .5, 1); DS.shake = Math.max(DS.shake, Math.min(.35, area * .03)); touched(p);
}
function solve(p) {
  if (p.dead) return; if (p.slab) { queueSlab(p.level, .01); for (const q of W.walls) if (q.level === p.level && q.kind !== 'parapet' && (q.axis === 0 ? q.line >= p.x0 - .3 && q.line <= p.x0 + p.H + .3 && q.g1 > p.z0 && q.g0 < p.z0 + p.W : q.line >= p.z0 - .3 && q.line <= p.z0 + p.W + .3 && q.g1 > p.x0 && q.g0 < p.x0 + p.H)) queueWall(q); return; }
  const lost = solveWall(p); if (lost.length) { const area = lost.length * p.bw * (p.rh || .25) / p.nw; if (p.brick && area > 1.1 && !(P.time < p.strainAt)) { const t = r.r(.14, .4); p.strainAt = P.time + t + .4; strain(p, lost, area); later(t, () => solve(p)); return; } detach(p, lost); }
  const row = crushRow(p); if (row >= 0) { const c = []; for (let k = 0; k < p.nw; k++) for (let j = Math.max(0, row - 1); j <= Math.min(p.nv - 1, row + 2); j++) for (let i = 0; i < p.S; i++) { const q = i + p.S * (j + p.nv * k); if (p.cells[q]) c.push(q); } if (c.length) { const w = p.toWorld(p.W / 2, row * p.rh, 0); sound('crack', ...w, 1.2, 3); later(.35, () => { for (const q of c) if (p.cells[q]) { p.cells[q] = 0; p.alive--; eject(p, q, [r.r(-1.5, 1.5), r.r(-.5, .5), r.r(-1.5, 1.5)]); } touched(p); W.wokeObjects?.(p); queueSolve(p, .02); }); } }
  if (p.structural) queueSlab(p.level + 1, .12); for (const q of W.walls) if (q !== p && q.level === p.level + 1 && q.axis === p.axis && q.line === p.line && q.g1 > p.g0 && q.g0 < p.g1) queueWall(q);
}
function queueWall(q) { if (!q.dead && q.kind !== 'parapet') queueSolve(q, .10 + r.f() * .16); }
/** Groups unsupported cells into chunks and sets them falling. */
function detach(p, list) {
  const C = p.cells; const big = p.brick ? (p.nw > 1 ? .95 : 1.35) : p.slab ? 1.2 : 1.1, seen = new Map(), cu = c => p.brick ? (p.c0[c] + p.c1[c]) / 2 : (p.us[c % p.S] + p.us[c % p.S + 1]) / 2, cv = c => { const j = ((c / p.S) | 0) % p.nv; return p.brick ? (j + .5) * p.rh : (p.vs[j] + p.vs[j + 1]) / 2; }; const ou = r.f() * big, ov = r.f() * big; let sx = 0, sy = 0, sz = 0;
  for (const c of list) { if (!C[c]) continue; const u = cu(c) + ou + .22 * Math.sin(cv(c) * 7), v = cv(c) + ov + .22 * Math.sin(cu(c) * 6), k = Math.floor(u / big) * 1000 + Math.floor(v / big); let g = seen.get(k); if (!g) seen.set(k, g = []); g.push(c); C[c] = 0; p.alive--; }
  if (!seen.size) return; const groups = [...seen.values()], area = list.length * (p.slab ? .0625 : p.bw * (p.rh || .25) / p.nw);
  // a wall that lost its footing leans over as a whole: every section gets the velocity of one common rotation
  let low = 1e9, turn = 0; if (!p.slab && area > .9) { for (const c of list) low = Math.min(low, cv(c)); const b = DS.blastAt; turn = (b && P.time - b[3] < 1.5 ? -Math.sign(p.toLocal(b[0], b[1], b[2])[2] || 1) : r.sign()) * r.r(.35, .8); }
  for (const g of groups) { const w = p.toWorld(cu(g[0]), cv(g[0]), 0); sx += w[0]; sy += w[1]; sz += w[2]; if (g.length < (p.slab ? 2 : 4) || DS.chunks.size > Q.maxChunks) { for (const c of g) eject(p, c, [r.r(-.5, .5), r.r(-.6, 0), r.r(-.5, .5)], 3); } else if (p.slab) { const o = makeChunk(p, g, null, [0, 0, 0], [r.r(-.3, .3), r.r(-.15, .15), r.r(-.3, .3)]); if (hinges.length < 9 && g.length > 5 && r.chance(.7)) hingeTo(o, p, g); } else { let h = 0; for (const c of g) h += cv(c); h = Math.max(0, h / g.length - low); const v = p.dirW(0, 0, turn * h), a = p.dirW(turn, 0, 0); makeChunk(p, g, null, [v[0] + r.r(-.12, .12), 0, v[2] + r.r(-.12, .12)], [a[0] + r.r(-.2, .2), r.r(-.2, .2), a[2] + r.r(-.2, .2)]); } }
  const n = groups.length; sx /= n; sy /= n; sz /= n; sound('crack', sx, sy, sz, Math.min(1.6, .5 + area * .3), 2); if (area > .8) { sound('rumble', sx, sy, sz, Math.min(1.5, area * .25), 4); DS.shake = Math.max(DS.shake, Math.min(.8, area * .08)); } FX.dust(sx, sy, sz, [0, -.4, 0], Math.min(12, 2 + area * 2), p.phys.dust, .5, 1.2); airSrc(sx, sy, sz, 1, 0, Math.min(10, area * 2), 0, 0);
  // thin plaster rain along the break line
  for (let i = 0; i < Math.min(40, area * 8) * Q.scale; i++) { const c = list[(r.f() * list.length) | 0], w = p.toWorld(cu(c), cv(c), r.r(-1, 1) * p.T / 2); bit(w[0], w[1], w[2], r.r(-.4, .4), r.r(-1, 0), r.r(-.4, .4), r.r(.006, .03), r.chance(.5) ? p.phys.dust : finCol(p, 1), r.chance(.5) ? 1 : 0); }
  touched(p); W.wokeObjects?.(p); solveDependents(p);
}
function solveDependents(p) { if (p.slab) { solve(p); for (const o of W.hangers?.get(p) || []) o.wake(); } else { if (p.structural) queueSlab(p.level + 1, .15); for (const q of W.walls) if (q.level === p.level + 1 && q.axis === p.axis && q.line === p.line && q.g1 > p.g0 && q.g0 < p.g1) queueWall(q); } }

// ---- reinforcement: broken slab edges that stay connected swing down and dangle before the steel gives way -------------
const hinges = [];
function hingeTo(o, p, g) {
  const E = seam(p, g); if (E.length < 2) return; const by = [[], [], [], []]; for (const e of E) by[e[1]].push(e); const d = [0, 1, 2, 3].reduce((a, b) => by[b].length > by[a].length ? b : a), L = by[d]; if (L.length < 2) return; let edge = 0, a = 1e9, b = -1e9; for (const [c] of L) { p.hull(c, H8); const k = d < 2 ? 0 : 1, m = 1 - k; edge += d & 1 ? H8[21 + k] : H8[k]; a = Math.min(a, H8[m]); b = Math.max(b, H8[21 + m]); } edge /= L.length; if (b - a < .3) return;
  const js = []; for (const t of [a + .06, b - .06]) { const l = d < 2 ? [edge, t, -p.T / 2 + .02] : [t, edge, -p.T / 2 + .02], w = p.toWorld(...l), V = (x, y, z) => ({ x, y, z }); js.push(P.world.createImpulseJoint(R.JointData.spherical(V(...w), V(l[0] - o.ctr[0], l[1] - o.ctr[1], l[2] - o.ctr[2])), W.stat, o.body, true)); }
  o.body.setAngularDamping(1.1); o.ad = 1.1; hinges.push(o.hinge = { o, js, p, keep: L.map(e => e[2]), t: r.chance(.5) ? 1e9 : r.r(1.2, 7), chk: 0 });
}
function stepHinges(dt) {
  for (let i = hinges.length - 1; i >= 0; i--) { const h = hinges[i]; if (h.o.gone) { hinges.splice(i, 1); continue; } h.t -= dt; if ((h.chk -= dt) > 0 && h.t > 0) continue; h.chk = .2; let n = 0; for (const c of h.keep) if (h.p.cells[c]) n++; if (h.t > 0 && !h.p.dead && n * 2 >= h.keep.length) continue;
    hinges.splice(i, 1); for (const j of h.js) P.world.removeImpulseJoint(j, true); h.o.hinge = null; h.o.ad = .35; h.o.body.setAngularDamping(.3); h.o.body.lockRotations(false, true); h.o.body.wakeUp(); const t = h.o.body.translation(); sound('ping', t.x, t.y, t.z, .7, 1); sound('crack', t.x, t.y, t.z, .6, 1); }
}
export const resetDestruction = () => { hinges.length = 0; DS.warn.clear(); DS.blastAt = null; };

// ---- chunks: detached lattice regions with their real geometry --------------------------------------------------
function makeChunk(p, cells, frame, lv, av) {
  const mask = new Uint8Array(p.N); let u0 = 1e9, v0 = 1e9, n0 = 1e9, u1 = -1e9, v1 = -1e9, n1 = -1e9, vol = 0; for (const c of cells) { mask[c] = 255; p.hull(c, H8); u0 = Math.min(u0, H8[0], H8[6]); u1 = Math.max(u1, H8[3], H8[9]); v0 = Math.min(v0, H8[1], H8[4]); v1 = Math.max(v1, H8[7], H8[10]); n0 = Math.min(n0, H8[2]); n1 = Math.max(n1, H8[14]); vol += Math.abs((H8[21] - H8[0]) * (H8[22] - H8[1]) * (H8[23] - H8[2])); }
  const ctr = [(u0 + u1) / 2, (v0 + v1) / 2, (n0 + n1) / 2], f = frame || { p: [p.x0, p.y0, p.z0], q: p.quat }, w = qrot(f.q, ...ctr); const o = new Obj(w[0] + f.p[0], w[1] + f.p[1], w[2] + f.p[2], f.q, DYN, 'chunk'); o.panel = p; o.cells = cells; o.ctr = ctr; o.size = Math.hypot(u1 - u0, v1 - v0, n1 - n0) / 2; o.mass = vol * p.phys.dens; DS.stats.mass += frame ? 0 : o.mass; DS.stats.cells += frame ? 0 : cells.length;
  o.body.setBodyType(R.RigidBodyType.Dynamic, true); o.dynamic = true; let bx = p.boxes(mask); if (bx.length > 9) { bx.sort((a, b) => (b[3] - b[0]) * (b[4] - b[1]) - (a[3] - a[0]) * (a[4] - a[1])); bx = bx.slice(0, 9); } const bv = bx.reduce((a, b) => a + (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]), 0);
  o.hc = []; for (const b of bx) { const s = .006, h = [(b[3] - b[0]) / 2 - s, (b[4] - b[1]) / 2 - s, (b[5] - b[2]) / 2 - s].map(q => Math.max(q, .01)); const c = P.world.createCollider(R.ColliderDesc.cuboid(...h).setTranslation((b[0] + b[3]) / 2 - ctr[0], (b[1] + b[4]) / 2 - ctr[1], (b[2] + b[5]) / 2 - ctr[2]).setMass(Math.max(.1, o.mass * (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]) / bv)).setFriction(.85).setRestitution(.03).setCollisionGroups(CG.dyn).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(o.mass * 90), o.body); o.hc.push(c); P.owner.set(c.handle, o); }
  o.body.recomputeMassPropertiesFromColliders(); o.body.setAngularDamping(.3); o.body.setLinvel({ x: lv[0], y: lv[1], z: lv[2] }, true); o.body.setAngvel({ x: av[0], y: av[1], z: av[2] }, true); o.mesh = p.chunkMesh(mask); o.onGone = () => { o.mesh.free(); DS.chunks.delete(o); for (const c of o.hc) P.owner.delete(c.handle); }; o.birth = P.time || 0; DS.chunks.add(o); return o;
}
/** Breaks a chunk near a world point. */
export function breakChunk(o, x, y, z, energy, dir = [0, 0, 0]) {
  if (o.gone) return; const p = o.panel, t = o.body.translation(), q_ = o.body.rotation(), q = [q_.x, q_.y, q_.z, q_.w], c0 = qrot(q, ...o.ctr), frame = { p: [t.x - c0[0], t.y - c0[1], t.z - c0[2]], q }, lv = o.body.linvel(), av = o.body.angvel(); const li = qrot(qinv(q), x - frame.p[0], y - frame.p[1], z - frame.p[2]); const cells = o.cells, size = o.size; o.destroy(); sound(p.phys.snd, x, y, z, clamp(.35 + cells.length * .012 + energy * .2, .3, 1.2), size * 1.4, 1);
  const ang = r.f() * 3.14, loose = [], g = [[], [], []]; const uv = c => { p.hull(c, H8); return [(H8[0] + H8[21]) / 2, (H8[1] + H8[22]) / 2]; }; const rad = .16 + energy * .12, small = cells.length <= (p.slab ? 3 : 7);
  for (const c of cells) { const [u, v] = uv(c), d = Math.hypot(u - li[0], v - li[1]); if (small || d < rad * r.r(.6, 1.3)) loose.push(c); else { const s = (u - li[0]) * Math.cos(ang) + (v - li[1]) * Math.sin(ang), e = -(u - li[0]) * Math.sin(ang) + (v - li[1]) * Math.cos(ang); g[s > 0 ? 0 : e > 0 ? 1 : 2].push(c); } }
  const vel = (c, k) => [lv.x * .55 + dir[0] * k + r.r(-.8, .8), lv.y * .35 + dir[1] * k + r.r(0, .9), lv.z * .55 + dir[2] * k + r.r(-.8, .8)]; for (const c of loose) eject(p, c, vel(c, 1.6), 5, frame); for (const s of g) if (s.length) { if (s.length < (p.slab ? 2 : 4) || DS.chunks.size > Q.maxChunks) for (const c of s) eject(p, c, vel(c, .8), 4, frame); else makeChunk(p, s, frame, [lv.x * .7 + r.r(-.3, .3), lv.y * .4 + .2, lv.z * .7 + r.r(-.3, .3)], [av.x * .6 + r.r(-.6, .6), av.y * .6, av.z * .6 + r.r(-.6, .6)]); }
  FX.dust(x, y, z, [0, .5, 0], Math.min(7, 2 + cells.length * .12), p.phys.dust, .38, 1.8, cells.length < 14 ? .25 : .55, cells.length < 14 ? .5 : 1); airSrc(x, y + .2, z, .8, 0, Math.min(6, cells.length * .10), 0, 0);
}

// ---- assemblies ----------------------------------------------------------------------------------------------------
/** Splits a box-shaped part into material-appropriate convex fragments. */
function shatter(p, x, y, z, dir, k) {
  const o = p.obj, t = o.body.translation(), b = o.body.rotation(), bq = [b.x, b.y, b.z, b.w], off = qrot(bq, ...p.p), pos = [t.x + off[0], t.y + off[1], t.z + off[2]], q = qmul(bq, p.q), l = qrot(qinv(q), x - pos[0], y - pos[1], z - pos[2]), h = p.h, ax = [0, 1, 2].sort((a, c) => h[c] - h[a]), [A, B_, T] = ax, kind = p.phys.frag; const lv = o.dynamic ? o.body.linvel() : { x: 0, y: 0, z: 0 };
  const hx = clamp(l[A], -h[A] * .9, h[A] * .9), hy = clamp(l[B_], -h[B_] * .9, h[B_] * .9), polys = []; const a = h[A], c = h[B_];
  if (kind === 'splinter') { // split across the grain with long interlocking slivers
    const rows = clamp(Math.round(c * 2 / .07), 2, 5), e = []; for (let i = 0; i <= rows; i++) e.push(-c + 2 * c * i / rows); let cut = e.map(() => clamp(hx + r.r(-1, 1) * Math.min(.22, a * .45), -a * .95, a * .95)); const mid = a > .5; const cut2 = mid ? cut.map(v => clamp(v + r.sign() * r.r(.05, .4), -a * .97, a * .97)) : null;
    for (let i = 0; i < rows; i++) { const y0 = e[i], y1 = e[i + 1], m0 = Math.min(cut[i], cut2 ? cut2[i] : 9), m1 = Math.min(cut[i + 1], cut2 ? cut2[i + 1] : 9), n0 = Math.max(cut[i], cut2 ? cut2[i] : -9), n1 = Math.max(cut[i + 1], cut2 ? cut2[i + 1] : -9); polys.push([[-a, y0], [m0, y0], [m1, y1], [-a, y1]]); if (mid && Math.max(n0 - m0, n1 - m1) > .04) polys.push([[m0, y0], [n0, y0], [n1, y1], [m1, y1]]); polys.push([[mid ? n0 : m0, y0], [a, y0], [a, y1], [mid ? n1 : m1, y1]]); }
    if (rows > 2) { const merged = []; const halfL = polys.filter(q => q[0][0] === -a), halfR = polys.filter(q => q[1][0] === a), rest = polys.filter(q => q[0][0] !== -a && q[1][0] !== a); p.grp = [halfL, halfR]; for (const q of rest) merged.push(q); polys.length = 0; polys.push(...merged); }
  } else if (kind === 'shatter') { // radial + concentric cracks from the impact point
    const n = clamp(Math.round(7 + Math.max(a, c) * 5), 7, 13), rings = a > .25 ? [.10, .26, .6, 9] : a > .1 ? [.05, .14, 9] : [.04, 9], an = Array.from({ length: n }, (_, i) => (i + r.r(-.32, .32)) / n * 6.2832); const edge = t => { const dx = Math.cos(t), dy = Math.sin(t); let m = 9; if (dx > 1e-4) m = Math.min(m, (a - hx) / dx); if (dx < -1e-4) m = Math.min(m, (-a - hx) / dx); if (dy > 1e-4) m = Math.min(m, (c - hy) / dy); if (dy < -1e-4) m = Math.min(m, (-c - hy) / dy); return m; };
    for (let i = 0; i < n; i++) { const t0 = an[i], t1 = an[(i + 1) % n] + (i === n - 1 ? 6.2832 : 0), m0 = edge(t0), m1 = edge(t1); let p0 = 0, p1 = 0; for (const R_ of rings) { const q0 = Math.min(m0, R_ * r.r(.75, 1.3)), q1 = Math.min(m1, R_ * r.r(.75, 1.3)); if (q0 - p0 < .004 && q1 - p1 < .004) break; const pt = (t, d) => [hx + Math.cos(t) * d, hy + Math.sin(t) * d]; polys.push([pt(t0, p0), pt(t0, q0), pt(t1, q1), pt(t1, p1)]); if (q0 >= m0 && q1 >= m1) { const corner = [[a, c], [-a, c], [-a, -c], [a, -c]].find(C => { let g = Math.atan2(C[1] - hy, C[0] - hx); while (g < t0) g += 6.2832; return g < t1; }); if (corner) polys.push([pt(t0, q0), corner, corner, pt(t1, q1)]); break; } p0 = q0; p1 = q1; } }
  } else { const nx = clamp(Math.round(a * 2 / (.18 + a * .1)), 1, 4), ny = clamp(Math.round(c * 2 / (.18 + c * .1)), 1, 4), G_ = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) G_.push([-a + 2 * a * (i + (i % nx ? r.r(-.3, .3) : 0)) / nx, -c + 2 * c * (j + (j % ny ? r.r(-.3, .3) : 0)) / ny]); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const s = i + j * (nx + 1); polys.push([G_[s], G_[s + 1], G_[s + nx + 2], G_[s + nx + 1]]); } }
  const out = [], tint = p.tint, mat = p.mat, matF = kind === 'splinter' ? (r.chance(.0) ? M.rawWood : p.mat) : p.mat; const limit = kind === 'shatter' ? 34 : 18; if (polys.length > limit) polys.length = limit;
  const mk = (poly, tk = 1) => { const F = new Float32Array(24), pr = [poly[0], poly[1], poly[3], poly[2]]; for (let i = 0; i < 8; i++) { const c2 = pr[i & 3]; F[i * 3 + A] = c2[0]; F[i * 3 + B_] = c2[1]; F[i * 3 + T] = (i >> 2 ? 1 : -1) * h[T] * tk; } /* reorder so bit0=x bit1=y bit2=z extents hold */ return canon(F, T); };
  const launch = (ob, w = 1) => { if (!ob) return; const bt = ob.body.translation(), dx = bt.x - x, dy = bt.y - y, dz = bt.z - z, d = Math.hypot(dx, dy, dz) || 1, s = k * r.r(.4, 1.1) / (1 + d * 2); ob.body.setLinvel({ x: lv.x + dir[0] * s + dx / d * s * .4, y: lv.y + dir[1] * s + dy / d * s * .4 + r.r(0, .6), z: lv.z + dir[2] * s + dz / d * s * .4 }, true); const sp = 5 * w; ob.body.setAngvel({ x: r.r(-sp, sp), y: r.r(-sp, sp), z: r.r(-sp, sp) }, true); DS.pieces.push(ob); out.push(ob); };
  const near = DS.pieces.length < Q.maxPieces && !DS.lite, raw = p.raw ?? RAW[MATS[mat].name], opt = { burn: p.burn, raw: raw === undefined ? undefined : typeof raw === 'string' ? M[raw] : raw, axis: p.rawAx ?? T }, frame = p.pane && !o.dynamic && !DS.bare;
  if (p.grp) { for (const g of p.grp) { // each broken half keeps its ragged slivers on one body
      let ob = null; for (const poly of g) { const f = fragment(mk(poly), pos, q, matF, tint, opt); if (!f) continue; if (!ob) { ob = f; continue; } merge(ob, f); } if (ob) { ob.small = Math.max(...h) < .35; ob.body.recomputeMassPropertiesFromColliders(); launch(ob, .5); } } p.grp = null; }
  for (const poly of polys) { const w = Math.max(...poly.map(q => q[0])) - Math.min(...poly.map(q => q[0])), d = Math.max(...poly.map(q => q[1])) - Math.min(...poly.map(q => q[1])); const mx = (poly[0][0] + poly[2][0]) / 2, my = (poly[0][1] + poly[2][1]) / 2, L = [0, 0, 0]; L[A] = mx; L[B_] = my; const wp = qrot(q, ...L); if (w * d < 1e-4) continue; if (frame && w * d < .07 && Math.max(w, d) < .5 && poly.some(q => Math.abs(q[0]) > a - .003 || Math.abs(q[1]) > c - .003) && r.chance(.5)) { stick(o, fragment(mk(poly), pos, q, matF, tint, opt), bq, t); continue; } if (!near || Math.max(w, d) < .035) { bit(pos[0] + wp[0], pos[1] + wp[1], pos[2] + wp[2], lv.x + dir[0] * k * r.r(.2, .9) + r.r(-.6, .6), lv.y + r.r(0, 1.3), lv.z + dir[2] * k * r.r(.2, .9) + r.r(-.6, .6), clamp(Math.max(w, d) * .4, .006, .04), mul3(avgAlbedo(mat), tint), p.phys.bit); continue; } launch(fragment(mk(poly), pos, q, matF, tint, opt)); }
  return out;
}
const RAW = { paintWood: 'rawWood', veneer: 'ply', veneerLt: 'ply', laminate: 'ply', porcelain: 'ceramRaw', birch: 'rawWood' };
/** Leaves a shard of a broken pane wedged in its frame. */
function stick(o, f, bq, t) {
  if (!f) return; const p = f.parts[0], qi = qinv(bq), d = qrot(qi, f.p[0] - t.x, f.p[1] - t.y, f.p[2] - t.z); f.parts.length = 0; P.owner.delete(p.col.handle); P.world.removeCollider(p.col, false); p.col = null; P.objs.delete(f); P.world.removeRigidBody(f.body); f.gone = true;
  let host = null, m = 1e9; for (const q of o.parts) { if (q.phys.name === 'glass' || !q.alive) continue; const l = qrot(qinv(q.q), d[0] - q.p[0], d[1] - q.p[1], d[2] - q.p[2]), e = Math.hypot(...l.map((v, i) => Math.max(0, Math.abs(v) - q.h[i]))); if (e < m) { m = e; host = q; } }
  p.obj = o; p.p = d; p.q = qmul(qi, f.q); p.nc = true; p.hp = p.hp0 = 1.5; p.hull = new Float32Array(p.hull || 24); p.bonds = new Set(host ? [host] : []); if (host) (host.bonds ||= new Set()).add(p); I.setZone(p.id, o.zone); o.parts.push(p); o.place(p, [t.x, t.y, t.z], bq);
}
const mul3 = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
function canon(F, T) { // sort the 8 points so index bits match min/max sides on each axis
  const pts = []; for (let i = 0; i < 8; i++) pts.push([F[i * 3], F[i * 3 + 1], F[i * 3 + 2]]); const c = [0, 1, 2].map(a => { const v = pts.map(p => p[a]); return [Math.min(...v), Math.max(...v)]; }), ext = c.map(v => v[1] - v[0]), A = (T + 1) % 3, B = (T + 2) % 3, out = new Float32Array(24);
  for (const s of [0, 1]) { const q = pts.slice(s * 4, s * 4 + 4); const mx = q.reduce((a, p) => a + p[A], 0) / 4, my = q.reduce((a, p) => a + p[B], 0) / 4; q.sort((a, b) => Math.atan2(a[B] - my, a[A] - mx) - Math.atan2(b[B] - my, b[A] - mx)); let bs = 0, bd = 1e9; for (let i = 0; i < 4; i++) { const d = q[i][A] / (ext[A] || 1) + q[i][B] / (ext[B] || 1); if (d < bd) { bd = d; bs = i; } } const o = [q[bs], q[(bs + 1) % 4], q[(bs + 3) % 4], q[(bs + 2) % 4]]; for (let i = 0; i < 4; i++) { const idx = (i & 1 ? 1 << A : 0) | (i & 2 ? 1 << B : 0) | (s << T); out.set(o[i], idx * 3); } }
  return out;
}
function merge(a, f) { const p = f.parts[0], ta = a.p, qi = qinv(a.q), d = qrot(qi, f.p[0] - ta[0], f.p[1] - ta[1], f.p[2] - ta[2]); f.parts.length = 0; P.owner.delete(p.col.handle); P.world.removeCollider(p.col, false); p.col = null; P.objs.delete(f); P.world.removeRigidBody(f.body); f.gone = true; p.obj = a; p.p = d; if (p.hull) { const h = new Float32Array(24); h.set(p.hull); p.hull = h; } a.parts.push(p); a.size += .1; a.collide(p); }
/** Destroys one part with effects. Returns fragments. */
export function breakPart(p, x, y, z, dir, k) {
  if (!p.alive) return []; const o = p.obj, ph = p.phys, pos = o.partPos(p), big = Math.max(...p.h) * 2, vol = p.h[0] * p.h[1] * p.h[2] * 8; if (!o.parts[0]?.bonds && o.parts.length > 1) o.link(); DS.stats.parts++; DS.stats.mass += p.mass;
  const bitn = Math.round(clamp(2 + big * 9, 2, 16) * Q.scale * (ph.frag === 'bend' ? .2 : 1)), col = mul3(avgAlbedo(p.mat), p.tint); const fr = ph.frag === 'bend' || ph.frag === 'tear' && vol > 2e-5 ? null : big > .05 || p.geo === GI.hex ? null : []; let out = fr;
  for (let i = 0; i < bitn; i++) bit(x + r.r(-.1, .1), y + r.r(-.1, .1), z + r.r(-.1, .1), dir[0] * k * r.r(-.2, 1) + r.r(-1, 1), dir[1] * k * r.r(0, .8) + r.r(0, 1.8), dir[2] * k * r.r(-.2, 1) + r.r(-1, 1), r.r(.005, ph.bit === 2 ? .022 : .016), ph.name === 'glass' ? [.5, .6, .58] : ph.bit === 2 && r.chance(.6) ? [.55, .38, .2] : col, ph.bit);
  if (ph.dustAmt > .1) FX.dust(pos[0], pos[1], pos[2], dir.map(q => q * .5), 1 + big * 1.5, ph.dust, .12 + big * .1, 1, .35 * ph.dustAmt); sound(ph.snd, x, y, z, clamp(.45 + big * .5, .4, 1.3), big, 1);
  if (!out) { if (ph.frag === 'bend' || ph.frag === 'tear') { out = []; if (o.parts.length > 1) { const t = o.body.translation(), b = o.body.rotation(), v = o.dynamic ? o.body.linvel() : { x: 0, y: 0, z: 0 }; for (const q of o.parts) q.bonds?.delete(p); p.bonds = new Set(); p.hp = p.hp0; const ob = o.detach([p], [t.x, t.y, t.z], [b.x, b.y, b.z, b.w], v, { x: r.r(-3, 3), y: r.r(-3, 3), z: r.r(-3, 3) }); ob.body.applyImpulse({ x: dir[0] * k * p.mass * .5, y: dir[1] * k * p.mass * .5 + p.mass, z: dir[2] * k * p.mass * .5 }, true); dent(p); after(o, p); return [ob]; } p.hp = p.hp0; dent(p); return []; }
    if (p.geo === GI.hex && big < .12) out = []; else out = shatter(p, x, y, z, dir, k); }
  for (const q of o.parts) q.bonds?.delete(p); o.remove(p); after(o, p); return out;
}
function dent(p) { if (p.id < 0) return; const o = p.id * 32; for (let i = 0; i < 3; i++) if (p.h[i] > .03) { const s = r.r(.9, .99); I.D[o + 8 + i] *= s; } const a = r.r(-.10, .10), b = r.r(-.10, .10); p.q = qmul(p.q, [a, b, r.r(-.05, .05), 1].map((v, _, l) => v / Math.hypot(...l))); const t = p.obj.body.translation(), q = p.obj.body.rotation(); p.obj.place(p, [t.x, t.y, t.z], [q.x, q.y, q.z, q.w]); }
function after(o, p) { if (o.gone) return; W.onBroken?.(o, p); if (!o.parts.length) { o.destroy(); return; } for (const f of o.split()) { f.loose = true; } if (!o.gone && !o.dynamic && o.kind === 'prop') o.wake(); }
export function hitPart(p, x, y, z, pow, dir, k, type) {
  const o = p.obj; if (!p.alive || o.gone) return; p.hp -= pow; if (o.onHit) o.onHit(p, pow); const ph = p.phys;
  if (p.hp <= 0) { breakPart(p, x, y, z, dir, k); return true; }
  if (ph.frag === 'bend' && pow > p.hp0 * .12) dent(p); if (p.id >= 0 && ph.name === 'glass') { I.D[p.id * 32 + 19] = 1 - p.hp / p.hp0; I.touch(p.id); } if (!o.dynamic && !o.parts.some(q => q.anchor)) o.wake();
  const n = type === 'pellet' ? 2 : 4, col = mul3(avgAlbedo(p.mat), p.tint); for (let i = 0; i < n; i++) bit(x, y, z, -dir[0] * r.r(.3, 2) + r.r(-1, 1), r.r(0, 1.6), -dir[2] * r.r(.3, 2) + r.r(-1, 1), r.r(.004, .012), ph.bit === 2 ? [.55, .38, .2] : col, ph.bit); return false;
}

// ---- entry points ---------------------------------------------------------------------------------------------------
const closest = (p, x, y, z) => { const o = p.obj, t = o.body.translation(), b = o.body.rotation(), bq = [b.x, b.y, b.z, b.w], f = qrot(bq, ...p.p), q = qmul(bq, p.q), l = qrot(qinv(q), x - t.x - f[0], y - t.y - f[1], z - t.z - f[2]), c = l.map((v, i) => clamp(v, -p.h[i], p.h[i])), w = qrot(q, ...c); return [w[0] + t.x + f[0], w[1] + t.y + f[1], w[2] + t.z + f[2], Math.hypot(l[0] - c[0], l[1] - c[1], l[2] - c[2])]; };
/** Area damage at a surface point (melee, bullets). */
export function hit(x, y, z, dir, { rad = .2, pow = 100, imp = 60, type = 'sledge', owner = null }) {
  const panels = W.panels.filter(p => !p.dead && x > p.min[0] - rad && x < p.max[0] + rad && y > p.min[1] - rad && y < p.max[1] + rad && z > p.min[2] - rad && z < p.max[2] + rad); let solid = owner && !owner.parts && !owner.obj ? owner : null, res = 0;
  for (const p of panels) { const [u, v, n] = p.toLocal(x, y, z); if (p === solid || Math.abs(n) < p.T / 2 + rad * .6) res += hitPanel(p, x, y, z, rad, pow * (solid && p !== solid ? .4 : 1), dir, type); }
  const seen = new Set(); P.world.collidersWithAabbIntersectingAabb({ x, y, z }, { x: rad, y: rad, z: rad }, c => { const o = P.owner.get(c.handle); if (o && !(o.wall || o.slab)) seen.add(o); return true; });
  for (const o of seen) { if (o.kind === 'chunk') { const t = o.body.translation(); if (Math.hypot(t.x - x, t.y - y, t.z - z) < o.size + rad) { o.body.applyImpulseAtPoint({ x: dir[0] * imp, y: dir[1] * imp, z: dir[2] * imp }, { x, y, z }, true); if (pow > 40) breakChunk(o, x, y, z, pow / 90, dir); } continue; } if (!o.alive) continue; const c = closest(o, x, y, z), f = 1 - c[3] / rad; if (f <= 0) continue; const ob = o.obj; hitPart(o, x, y, z, pow * (owner === o ? 1 : f * .55), dir, imp / 14, type); if (!ob.gone && ob.dynamic) { const m = ob.body.mass(), J = imp * .8 * f * m / (m + (type === 'pellet' ? 1.6 : 5)); ob.body.applyImpulseAtPoint({ x: dir[0] * J, y: dir[1] * J, z: dir[2] * J }, { x, y, z }, true); } }
  for (const p of nearNC(x, y, z, rad)) hitPart(p, x, y, z, pow * .5, dir, imp / 14, type);
  wakeBits(x - rad * 2, y - rad * 2, z - rad * 2, x + rad * 2, y + rad * 2, z + rad * 2, pow > 60 ? 1.2 : 0); return res;
}
/** Parts without colliders (cloth, trims) still take damage. */
function nearNC(x, y, z, rad) { const out = []; for (const o of P.objs) { if (o.size < .01 || o.gone) continue; const t = o.r1; if (Math.abs(t[0] - x) > o.size + rad || Math.abs(t[1] - y) > o.size + rad || Math.abs(t[2] - z) > o.size + rad) continue; for (const p of o.parts) if (p.nc && closest(p, x, y, z)[3] < rad * .8) out.push(p); } return out; }
/** Explosion: occluded by solid walls, shaped by openings, drives gas and dust through the building. */
export function explode(x, y, z, rad, pow, o = {}) {
  const t0 = performance.now(); DS.shake = Math.max(DS.shake, clamp(pow / 260 * 3 / (1 + Math.hypot(x - DS.camera[0], y - DS.camera[1], z - DS.camera[2]) * .22), 0, 1.5)); sound('boom', x, y, z, 1.6 * (o.loud || 1), 5); FX.fireball(x, y, z, rad * .62); airSrc(x, y, z, .8, 10 * (o.smoke || 1), 7, 26, pow * .05); DS.flash = { x, y, z, t: 0, k: pow }; DS.blastAt = [x, y, z, P.time || 0];
  for (let i = 0; i < 46; i++) { const d = [r.r(-1, 1), r.r(-.4, 1), r.r(-1, 1)], l = Math.hypot(...d), s = r.r(4, 17); FX.spark(x, y, z, d[0] / l * s, d[1] / l * s, d[2] / l * s, [1, .6, .22], 22, .55, .007); } for (let i = 0; i < 14; i++) FX.ember(x, y, z, r.r(-3, 3), r.r(0, 4), r.r(-3, 3)); FX.dust(x, y, z, [0, .3, 0], 12, [.55, .52, .48], rad * .55, 5, .5);
  const ps = W.panels.filter(p => !p.dead && x > p.min[0] - rad && x < p.max[0] + rad && y > p.min[1] - rad && y < p.max[1] + rad && z > p.min[2] - rad && z < p.max[2] + rad).map(p => { const [u, v, n] = p.toLocal(x, y, z), du = u - clamp(u, 0, p.W), dv = v - clamp(v, 0, p.H), dn = Math.max(0, Math.abs(n) - p.T / 2); return [p, Math.hypot(du, dv, dn)]; }).filter(a => a[1] < rad).sort((a, b) => a[1] - b[1]);
  const before = ps.map(([p]) => { const l = p.toLocal(x, y, z), c = p.toWorld(clamp(l[0], .1, p.W - .1), clamp(l[1], .1, p.H - .1), Math.sign(l[2] || 1) * (p.T / 2 + .15)); return trace(x, y, z, c[0], c[1], c[2], true); });
  ps.forEach(([p, dist], i) => { const v = .25 + .75 * before[i], f = () => hitPanel(p, x, y, z, rad * (.72 + .28 * before[i]), pow * v, [0, 0, 0], 'blast'); if (i < 2) f(); else later(.006 + dist * .02, f); });
  const objs = []; const R2 = rad * 1.9; for (const ob of P.objs) { const t = ob.r1, d = Math.hypot(t[0] - x, t[1] - y, t[2] - z); if (d < R2 + ob.size) objs.push([ob, d]); }
  // every part in range, nearest first: the closest things take the energy and the break budget
  const jobs = []; let heavy = 0; for (const [ob, d] of objs) { if (ob.kind === 'chunk') { jobs.push([d, ob, null]); continue; } for (const p of ob.parts) { const c = closest(p, x, y, z); if (c[3] < R2) jobs.push([c[3], ob, p, c]); } } jobs.sort((a, b) => a[0] - b[0]);
  const push = ([d, ob, p, c]) => {
    if (ob.kind === 'chunk') { if (ob.gone) return; const k = Math.max(0, 1 - d / R2); ob.body.applyImpulse({ x: (ob.r1[0] - x) / (d + .1) * k * ob.mass * 5, y: k * ob.mass * 3, z: (ob.r1[2] - z) / (d + .1) * k * ob.mass * 5 }, true); if (k > .5 && heavy++ < 6) breakChunk(ob, x, y, z, 1.5); return; }
    if (!p.alive || p.obj.gone) return; const see = d < .42 ? 1 : trace(x, y, z, c[0] + (x - c[0]) * .06, c[1] + (y - c[1]) * .06 + .02, c[2] + (z - c[2]) * .06, true), f = (1 - d / R2) ** 1.5 * (.08 + .92 * see); if (f < .02) return; const l = Math.hypot(c[0] - x, c[1] - y, c[2] - z) || 1, dr = [(c[0] - x) / l, (c[1] - y) / l + .15, (c[2] - z) / l], gl_ = p.phys.name === 'glass' ? 6 : 1;
    if (heavy < 110 && hitPart(p, c[0], c[1], c[2], pow * f * .9 * gl_, dr, Math.min(11, pow / 24 * f + 1.5), 'blast')) { heavy++; return; } if (d < rad * .8 && p.alive && see > .3) { p.burn = Math.min(1, p.burn + .25 * f); if (p.id >= 0) { I.D[p.id * 32 + 15] = p.burn; I.touch(p.id); } } if (o.fire && see > .3 && d < rad && r.chance(.25)) DS.fire?.ignitePart(p, .6);
  };
  const shove = () => { for (const [ob] of objs) { if (ob.gone || !ob.dynamic || ob.kind === 'chunk') continue; const t = ob.body.translation(), l = Math.hypot(t.x - x, t.y - y, t.z - z) || .3, f = (1 - Math.min(1, l / R2)) * (.1 + .9 * trace(x, y, z, t.x, t.y + .05, t.z, true)), m = ob.body.mass(), k = Math.min(14, pow / 24 * f * clamp(ob.size * ob.size * 60 / m, .12, 1.5)) * m; if (k <= 0) continue; ob.body.applyImpulse({ x: (t.x - x) / l * k, y: ((t.y - y) / l + .35) * k, z: (t.z - z) / l * k }, true); ob.body.applyTorqueImpulse({ x: r.r(-1, 1) * k * .12 * ob.size, y: r.r(-1, 1) * k * .12 * ob.size, z: r.r(-1, 1) * k * .12 * ob.size }, true); } };
  let end = 0; for (let i = 0; i < jobs.length; i += 24) { const L = jobs.slice(i, i + 24), f = () => L.forEach(push); if (i) later(end = .003 + L[0][0] * .018, f); else f(); } later(end + .001, shove); // the pressure wave travels outwards over a few frames
  wakeBits(x - R2, y - R2, z - R2, x + R2, y + R2, z + R2, 5); DS.onExplode?.(x, y, z, rad, pow); return performance.now() - t0;
}
/** Physics contact reports: impact sounds, secondary breakage, floors overloaded by rubble. */
export function onContact(e, budget) {
  const a = P.owner.get(e.collider1()), b = P.owner.get(e.collider2()), fm = e.maxForceMagnitude(); if (!a && !b) return; const J = fm / 60; for (const [o, q] of [[a, b], [b, a]]) { if (!o) continue; const ob = o.kind === 'chunk' ? o : o.obj; if (!ob || !ob.dynamic || ob.gone) continue; const m = ob.kind === 'chunk' ? ob.mass : ob.body.mass(), dv = J / m, t = ob.body.translation(); const now = P.time; if (dv < .7) continue; const oq = q && (q.kind === 'chunk' ? q : q.obj), spd = o => o?.dynamic ? Math.hypot(o.r1[0] - o.r0[0], o.r1[1] - o.r0[1], o.r1[2] - o.r0[2]) * 60 : 0, sp = Math.max(spd(ob), spd(oq)); if (sp < .55) continue; const real = sp > 1.5;
    if (now - (ob.sndAt || -1) > .09) { ob.sndAt = now; const ph = o.kind === 'chunk' ? ob.panel.phys : o.phys; if (budget.snd-- > 0) sound(ph.snd, t.x, t.y, t.z, clamp(dv * .16 * (.5 + Math.min(1.3, Math.sqrt(m) * .12)), .03, 1.3), ob.size * 2, 0); if (m > 12 && dv > 1.5 && budget.fx-- > 0) { FX.dust(t.x, t.y - ob.size * .3, t.z, [0, .2, 0], clamp(m * .02, 1, 4), ph.dust, .2 + ob.size * .25, 1, .26, .7); DS.shake = Math.max(DS.shake, clamp(m * dv * .00009, 0, .3)); } }
    if (ob.kind === 'chunk') { if (real && dv > (ob.hinge ? 5 : 2.1) && now - ob.birth > .12 && budget.brk-- > 0) { later(0, () => breakChunk(ob, t.x + r.r(-.1, .1), t.y, t.z + r.r(-.1, .1), clamp(dv * .22, .3, 1.5))); if (q && q.slab && !q.earth && m * dv > 260) { const k = m * dv; later(0, () => hitPanel(q, t.x, q.max[1] + .02, t.z, clamp(.25 + k * .00022, .25, .75), clamp(k * .16, 30, 420), [0, -1, 0], 'impact')); } if (q && q.wall && m * dv > 200) later(0, () => hitPanel(q, t.x, t.y, t.z, .3, clamp(m * dv * .1, 20, 200), [0, 0, 0], 'impact')); } }
    else { const ph = o.phys, lim = ph.name === 'glass' || ph.name === 'ceramic' ? 2.2 : ph.name === 'plastic' ? 4.5 : ph.name === 'wood' || ph.name === 'board' ? 5.2 : ph.frag === 'chunk' ? 5.5 : 1e9; if (real && dv > lim && ob.size > .05 && budget.brk-- > 0) { const s = Math.min(1, (dv - lim) / lim + .6) * o.hp0; later(0, () => o.alive && hitPart(o, t.x, t.y - ob.size * .2, t.z, s * 1.1, [0, .2, 0], 1.6, 'impact')); } }
    if (q && q.alive && q.obj && !q.obj.dynamic && real && J > 22) { const k = J * .55; later(0, () => q.alive && hitPart(q, t.x, t.y, t.z, k, [0, -1, 0], 1.5, 'impact')); } }
}
/** Per-frame housekeeping: deferred solves, mesh / collider rebuild budget, piece lifetime. */
export function update(dt, time) {
  P.time = time; stepHinges(dt); const q = DS.queue; for (let i = 0; i < q.length; i++) { q[i].t -= dt; } const t0 = performance.now(); let n = 0; for (let i = 0; i < q.length;) { if (q[i].t <= 0 && (n < 2 || performance.now() - t0 < 5)) { const f = q[i].f; q.splice(i, 1); f(); n++; } else i++; }
  let k = 0; for (const p of W.dirtyPanels) { if (k && performance.now() - t0 > 7) break; if (p.meshDirty) p.buildMesh(); if (p.colDirty && p.cells) { colliders(p); wakeNear(p); } if (p.faceDirty && p.kind !== 'parapet') refreshFaces(p); p.faceDirty = false; W.shadowDirty = true; W.dirtyPanels.delete(p); k++; if (p.slab) wakeBits(p.min[0], p.min[1], p.min[2], p.max[0], p.max[1] + .25, p.max[2]); else if (p.cells) wakeBits(p.min[0] - .1, p.min[1], p.min[2] - .1, p.max[0] + .1, p.max[1] + .2, p.max[2] + .1); }
  const L = DS.pieces; let w = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.gone) continue; o.age += dt; if (o.body.isSleeping()) { o.rest = (o.rest || 0) + dt; if (o.rest > 1.2) continue; } else o.rest = 0; L[w++] = o; } L.length = w; // settled pieces leave the active budget but stay in the world
}
function wakeNear(p) { const c = { x: (p.min[0] + p.max[0]) / 2, y: (p.min[1] + p.max[1]) / 2, z: (p.min[2] + p.max[2]) / 2 }, h = { x: (p.max[0] - p.min[0]) / 2 + .1, y: (p.max[1] - p.min[1]) / 2 + .12, z: (p.max[2] - p.min[2]) / 2 + .1 }; const L = []; P.world.collidersWithAabbIntersectingAabb(c, h, k => { const o = P.owner.get(k.handle), b = o?.kind === 'chunk' ? o : o?.obj; if (b?.dynamic) L.push(b); return true; }); for (const b of L) b.body.wakeUp(); }
export function glassBit(x, y, z, n) { bit(x, y, z, n.x * r.r(0, 3) + r.r(-2, 2), n.y * r.r(0, 3) + r.r(-.5, 3), n.z * r.r(0, 3) + r.r(-2, 2), r.r(.006, .02), [.25, .4, .25], 3); }
