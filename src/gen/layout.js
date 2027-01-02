// Level 0 layout generator. Pure functions of (seed, sector i, band k, revision); runs in workers.
// The plane is cut into bands along z; every band is cut into sectors at jittered positions (running-bond),
// so there is no visible world grid. A sector is subdivided into areas, each area gets an architectural zone.
// All tile coordinates are world integers in units of T (one 2ft ceiling tile). Metres only leave this file.
import { RNG, hash, vnoise, clamp, lerp } from '../core/rng.js';
import { ZONES, pickZone, ceilingFor } from './zones.js';
import { furnish } from './furnish.js';

export const T = 0.6;            // ceiling module, metres
export const CELL = 0.2;         // occupancy cell, metres (3 per tile)
const SX = 66, SZ = 60;

let SEED = 1990;
export function setSeed(s) { SEED = s | 0; planCache.clear(); coreCache.clear(); }
export const getSeed = () => SEED;

export const zLine = k => k * SZ + (hash(SEED, k, 11) % 17) - 8;
export const xLine = (i, k) => i * SX + ((k & 1) ? SX >> 1 : 0) + (hash(SEED, i, k, 12) % 19) - 9;
export function sectorRect(i, k) { return { x0: xLine(i, k), z0: zLine(k), x1: xLine(i + 1, k), z1: zLine(k + 1) }; }
export function sectorAt(tx, tz) {
  let k = Math.floor(tz / SZ); while (zLine(k) > tz) k--; while (zLine(k + 1) <= tz) k++;
  let i = Math.floor((tx - ((k & 1) ? SX >> 1 : 0)) / SX); while (xLine(i, k) > tx) i--; while (xLine(i + 1, k) <= tx) i++;
  return [i, k];
}
export const sectorKey = (i, k) => i + ',' + k;

// ------------------------------------------------------------------ plan: areas inside a sector
const planCache = new Map();
export function plan(i, k, rev = 0) {
  const key = i + ',' + k + ',' + rev;
  let p = planCache.get(key); if (p) return p;
  if (planCache.size > 200) planCache.clear();
  const R = sectorRect(i, k), r = new RNG(hash(SEED, i, k, rev, 1));
  const spawn = i === 0 && k === 0;
  const grain = spawn ? 'coarse' : r.w({ mono: 0.17, coarse: 0.43, medium: 0.29, fine: 0.11 });
  const min = { mono: 99, coarse: 20, medium: 13, fine: 8 }[grain];
  const areas = [], splits = [];
  const rec = (x0, z0, x1, z1, d) => {
    const w = x1 - x0, h = z1 - z0;
    const canX = w >= min * 2, canZ = h >= min * 2;
    if ((!canX && !canZ) || (d > 1 && r.b(0.16))) { areas.push({ x0, z0, x1, z1 }); return; }
    const ax = canX && (!canZ || w * r.f(0.7, 1.3) > h);
    if (ax) {
      const c = r.i(x0 + min, x1 - min);
      splits.push({ ax: 'z', p: c, a: z0, b: z1 }); rec(x0, z0, c, z1, d + 1); rec(c, z0, x1, z1, d + 1);
    } else {
      const c = r.i(z0 + min, z1 - min);
      splits.push({ ax: 'x', p: c, a: x0, b: x1 }); rec(x0, z0, x1, c, d + 1); rec(x0, c, x1, z1, d + 1);
    }
  };
  rec(R.x0, R.z0, R.x1, R.z1, 0);
  const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  areas.forEach((a, n) => {
    a.id = n;
    const mx = (a.x0 + a.x1) / 2, mz = (a.z0 + a.z1) / 2;
    const near = Math.hypot(mx - cx, mz - cz) < 24 && spawn;
    a.spawn = spawn && cx >= a.x0 && cx < a.x1 && cz >= a.z0 && cz < a.z1;
    a.zone = a.spawn ? 'classic' : pickZone(r, a);
    a.H = a.spawn ? 2.7 : ceilingFor(r, a);
    // slow fields: condition of the building varies over tens of metres
    const decay = vnoise(mx / 70, mz / 70, SEED ^ 31) * 0.75 + r.f(-0.15, 0.4) * r.f();
    a.decay = clamp(near ? decay * 0.5 : decay * decay * 1.35);
    a.damp = clamp((vnoise(mx / 90, mz / 90, SEED ^ 57) - 0.42) * 2.1 + r.f(-0.1, 0.15)) * (near ? 0.5 : 1);
    const dark = vnoise(mx / 60, mz / 60, SEED ^ 91);
    a.health = spawn ? (a.spawn ? 0.97 : 0.93) : clamp(1.08 - a.decay * 0.35 - (dark > 0.72 ? (dark - 0.72) * 4.5 : 0) - r.f() * 0.1);
    if (!spawn && r.b(0.075)) a.health = r.f() < 0.5 ? 0 : 0.07;      // the lights never came back on here
    // finishes
    a.wp = near ? 0 : +r.w({ 0: 0.56, 1: 0.13, 2: 0.12, 3: 0.06, 4: 0.09, 5: 0.04 });
    a.base = +r.w({ 0: 0.22, 1: 0.33, 2: 0.25, 3: 0.2 });
    a.floor = +r.w({ 0: 0.8, 1: 0.15, 2: a.zone === 'plain' || a.zone === 'offices' ? 0.12 : 0.02 });
    if (near) { a.floor = 0; a.base = 1; }
    a.ceil = r.b(0.72) ? 0 : 1;
    a.tint = clamp(r.gauss() * 0.3 + 0.5);
    a.th = a.zone === 'archways' ? r.pick([0.45, 0.6, 0.75]) : +r.w({ 0.16: 0.35, 0.2: 0.3, 0.3: 0.2, 0.45: 0.1, 0.6: 0.05 });
    const pat = r.pick([[4, 3], [4, 4], [5, 4], [4, 6], [5, 5], [6, 4], [3, 6], [6, 6]]);
    const rot = r.i(0, 1);
    a.lp = { sx: pat[rot], sz: pat[1 - rot], ox: r.i(0, 3), oz: r.i(0, 3), rot, kind: a.H > 4 ? 3 : +r.w({ 0: 0.6, 1: 0.14, 2: 0.26 }) };
    if (near) a.lp = { sx: 5, sz: 4, ox: 1, oz: 1, rot: 0, kind: 0 };
    if (a.H > 4) { a.lp.sx = r.i(4, 7); a.lp.sz = r.i(4, 7); }
  });
  p = { i, k, rev, ...R, areas, splits };
  planCache.set(key, p);
  return p;
}
const revs = new Map();
export function setRev(i, k, rev) { revs.set(i + ',' + k, rev); coreCache.delete(i + ',' + k); }
export const getRev = (i, k) => revs.get(i + ',' + k) || 0;
export function areaAt(tx, tz) {
  const [i, k] = sectorAt(tx, tz), p = plan(i, k, getRev(i, k));
  for (const a of p.areas) if (tx >= a.x0 && tx < a.x1 && tz >= a.z0 && tz < a.z1) return a;
  return p.areas[0];
}

// ------------------------------------------------------------------ builder
export class Builder {
  constructor(p) {
    this.p = p; this.W = p.x1 - p.x0; this.D = p.z1 - p.z0;
    this.walls = []; this.lights = []; this.props = []; this.switches = []; this.opens = [];
    this.H = new Float32Array((this.W + 2) * (this.D + 2));
  }
  Hat(tx, tz) { // ceiling height of a tile, one tile apron included
    const x = Math.floor(tx) - this.p.x0 + 1, z = Math.floor(tz) - this.p.z0 + 1;
    if (x < 0 || z < 0 || x >= this.W + 2 || z >= this.D + 2) return 2.7;
    return this.H[z * (this.W + 2) + x];
  }
  // free segment, tile units; o: {th(m), y0, y1(null = to ceiling), wp, base, decay, damp, arch}
  seg(x0, z0, x1, z1, o = {}) {
    const a = this.area || {};
    const L = Math.hypot(x1 - x0, z1 - z0) * T; if (L < 0.05) return null;
    const w = {
      ax: x0 * T, az: z0 * T, bx: x1 * T, bz: z1 * T, th: o.th ?? a.th ?? 0.2, y0: o.y0 ?? 0, y1: o.y1 ?? null,
      wp: o.wp ?? a.wp ?? 0, base: (o.y0 ?? 0) > 0 ? 0 : (o.base ?? a.base ?? 1), decay: o.decay ?? a.decay ?? 0.3, damp: o.damp ?? a.damp ?? 0,
      arch: o.arch || null, top: o.top || 0, trim: o.trim ?? 0,
    };
    this.walls.push(w); return w;
  }
  // wall along an axis with openings. ax='x': runs along x at z=p from a to b.
  line(ax, p, a, b, o = {}) {
    if (b - a < 0.2) return;
    const th = o.th ?? this.area?.th ?? 0.2, e = o.ext === false ? 0 : th / 2 / T;
    const put = (s, t, oo) => {
      if (t - s < 0.1) return;
      if (ax === 'x') this.seg(s, p, t, p, { ...o, ...oo, th }); else this.seg(p, s, p, t, { ...o, ...oo, th: th - 0.004 });
    };
    const ops = (o.ops || []).map(q => ({ ...q, s: q.c - q.w / 2, t: q.c + q.w / 2 })).filter(q => q.t > a + 0.3 && q.s < b - 0.3).sort((m, n) => m.s - n.s);
    let cur = a - e;
    for (const q of ops) {
      const s = Math.max(q.s, cur), t = Math.min(q.t, b + e);
      if (t - s < 0.5) continue;
      if (s - cur > 0.12) put(cur, s);
      if (q.win) { put(s, t, { y0: 0, y1: q.sill ?? 0.95 }); put(s, t, { y0: 2.1 }); this.glass(ax, p, s, t, q.sill ?? 0.95, 2.1, q.noglass); }
      else if (q.arch) put(s, t, { y0: 0, arch: { rise: q.rise ?? 0.6, spring: q.spring ?? 1.7 } });
      else if (q.top) put(s, t, { y0: q.top });
      if (q.door) this.door(ax, p, s, t, q, th);
      else if (q.top && !q.win && !q.arch && q.trim !== 0) this.frame(ax, p, s, t, q.top, th);
      this.opens.push({ x: ax === 'x' ? (s + t) / 2 : p, z: ax === 'x' ? p : (s + t) / 2, ax, w: t - s, top: q.top || q.arch ? 1 : 0 });
      cur = t;
    }
    if (b + e - cur > 0.12) put(cur, b + e);
  }
  frame(ax, p, s, t, top, th) { this.props.push({ t: 'doorframe', x: (ax === 'x' ? (s + t) / 2 : p) * T, y: 0, z: (ax === 'x' ? p : (s + t) / 2) * T, r: ax === 'x' ? 0 : Math.PI / 2, s: 1, sx: (t - s) * T / 0.9, sy: top / 2.1, sz: (th + 0.03) / 0.2, m: 1, fixed: 1 }); }
  door(ax, p, s, t, q, th) {
    this.frame(ax, p, s, t, q.top, th);
    const w = (t - s) * T, side = q.hinge ?? 1, open = q.open ?? 0;
    const hx = (ax === 'x' ? (side > 0 ? s : t) : p) * T, hz = (ax === 'x' ? p : (side > 0 ? s : t)) * T;
    this.props.push({ t: 'door', x: hx, y: 0.01, z: hz, r: (ax === 'x' ? 0 : -Math.PI / 2) + (side > 0 ? 0 : Math.PI), s: q.ds ?? 1, sx: (w - 0.03) / 0.86, hinge: 1, open, flip: side });
  }
  glass(ax, p, s, t, y0, y1, none) {
    const w = (t - s) * T, n = Math.max(1, Math.round(w / 1.2));
    for (let i = 0; i < n; i++) {
      const c = (s + (t - s) * (i + 0.5) / n);
      this.props.push({ t: none ? 'winframe' : 'window', x: (ax === 'x' ? c : p) * T, y: y0, z: (ax === 'x' ? p : c) * T, r: ax === 'x' ? 0 : Math.PI / 2, s: 1, sx: w / n / 1.2, sy: (y1 - y0) / 1.15, m: 1 });
    }
  }
  pillar(cx, cz, w, d, o = {}) { // tile units
    return this.seg(cx - w / 2, cz, cx + w / 2, cz, { ...o, th: d * T });
  }
  plat(x0, z0, x1, z1, h, o = {}) { // raised carpeted box
    return this.seg(x0, (z0 + z1) / 2, x1, (z0 + z1) / 2, { ...o, th: (z1 - z0) * T, y1: h, top: 1, base: 0 });
  }
  stairs(x, z, dir, w, H, o = {}) { // steps climbing straight into the ceiling
    const n = Math.ceil(H / 0.18), run = 0.28 / T;
    for (let s = 0; s < n; s++) {
      const a = s * run, h = Math.min(H + 0.3, (s + 1) * 0.18), b = a + run + 0.02;
      if (dir === 0) this.plat(x + a, z - w / 2, x + b, z + w / 2, h, o);
      else if (dir === 1) this.plat(x - b, z - w / 2, x - a, z + w / 2, h, o);
      else if (dir === 2) this.plat(x - w / 2, z + a, x + w / 2, z + b, h, o);
      else this.plat(x - w / 2, z - b, x + w / 2, z - a, h, o);
    }
  }
}

// openings for a run of wall [a,b] (tiles)
export function makeOpenings(r, a, b, style = {}) {
  const L = b - a, ops = [];
  if (L < 3) return ops;
  let n = style.n ?? (1 + Math.floor(L / r.i(14, 22)) + (r.b(0.3) ? 1 : 0));
  const slot = L / n;
  for (let q = 0; q < n; q++) {
    const kind = style.kind || r.w({ full: 0.44, header: 0.33, arch: 0.07, wide: 0.16 });
    let w = kind === 'wide' ? r.f(4, 9) : kind === 'header' ? r.pick([1.5, 1.6, 2, 3, 4]) : r.f(1.8, 4.5);
    w = Math.min(w, slot - 1.6, L - 2); if (w < 1.4) continue;
    const c = a + slot * q + 0.8 + w / 2 + r.f() * Math.max(0, slot - 1.6 - w);
    const o = { c, w };
    if (kind === 'header' || (kind === 'wide' && r.b(0.5))) o.top = w > 2.5 ? r.pick([2.1, 2.25, 2.35]) : 2.1;
    if (kind === 'arch') { o.arch = 1; o.w = Math.max(w, 2.2); o.spring = r.f(1.45, 1.75); o.rise = Math.min(0.85, o.w * T * 0.38); }
    ops.push(o);
  }
  return ops;
}

// boundary between two sectors: deterministic for both sides
function boundary(line, k, i, a, b) {
  const r = new RNG(hash(SEED, line, k, i, a, b, 77)), L = b - a;
  if (L < 4) return { open: false, ops: L > 2.9 ? [{ c: (a + b) / 2, w: 1.6, top: 2.1 }] : [], th: 0.2 };
  const th = r.pick([0.16, 0.2, 0.2, 0.3, 0.45]);
  if (r.b(0.15)) return { ops: [{ c: a + L * r.f(0.42, 0.58), w: L * r.f(0.55, 0.85) }], th };
  return { ops: makeOpenings(r, a, b, { n: Math.max(1, Math.round(L / 15) + r.i(0, 1)) }), th };
}

// ------------------------------------------------------------------ core layout (walls + lights, no furniture)
const coreCache = new Map();
export function core(i, k) {
  const key = i + ',' + k, hit = coreCache.get(key); if (hit) return hit;
  if (coreCache.size > 60) coreCache.clear();
  const rev = getRev(i, k), p = plan(i, k, rev), B = new Builder(p), r = new RNG(hash(SEED, i, k, rev, 2));
  for (let z = -1; z <= B.D; z++) for (let x = -1; x <= B.W; x++) {
    const inside = x >= 0 && z >= 0 && x < B.W && z < B.D;
    let H = 0;
    if (inside) { for (const a of p.areas) if (x + p.x0 >= a.x0 && x + p.x0 < a.x1 && z + p.z0 >= a.z0 && z + p.z0 < a.z1) { H = a.H; break; } }
    else H = areaAt(x + p.x0, z + p.z0).H;
    B.H[(z + 1) * (B.W + 2) + x + 1] = H;
  }
  // sector boundaries (this sector owns its north and west line)
  const nb = []; { // split the north line at the vertical lines of the band above
    const cuts = [p.x0, p.x1]; for (let q = i - 2; q <= i + 3; q++) { const x = xLine(q, k - 1); if (x > p.x0 && x < p.x1) cuts.push(x); }
    cuts.sort((a, b) => a - b); for (let q = 0; q < cuts.length - 1; q++) nb.push([cuts[q], cuts[q + 1]]);
  }
  for (const [a, b] of nb) { B.area = areaAt((a + b) / 2, p.z0 + 0.5); const s = boundary(1, k, 0, a, b); B.line('x', p.z0, a, b, { ops: s.ops, th: s.th }); }
  { B.area = areaAt(p.x0 + 0.5, (p.z0 + p.z1) / 2); const s = boundary(2, k, i, p.z0, p.z1); B.line('z', p.x0, p.z0, p.z1, { ops: s.ops, th: s.th }); }
  // splits between areas
  for (const s of p.splits) {
    const L = s.b - s.a, mid = (s.a + s.b) / 2;
    B.area = s.ax === 'x' ? areaAt(mid, s.p + 0.5) : areaAt(s.p + 0.5, mid);
    const th = r.pick([0.16, 0.2, 0.2, 0.3, 0.45, 0.6]);
    const kind = r.w({ wall: 0.66, open: 0.12, colon: 0.1, arches: 0.06, half: 0.06 });
    const at = (c, w, d) => s.ax === 'x' ? B.pillar(c, s.p, w, d) : B.pillar(s.p, c, d, w);
    if (kind === 'wall' || L < 7) B.line(s.ax, s.p, s.a, s.b, { ops: makeOpenings(r, s.a, s.b), th });
    else if (kind === 'colon') { const st = r.f(3.5, 6), w = r.f(0.8, 1.7); for (let c = s.a + st / 2; c < s.b; c += st) at(c, w, w); }
    else if (kind === 'arches') { const st = r.f(4.5, 6.5), n = Math.max(1, Math.floor(L / st)), ops = []; for (let q = 0; q < n; q++) ops.push({ c: s.a + (q + 0.5) * L / n, w: L / n - 1.4, arch: 1, spring: 1.6, rise: Math.min(0.85, (L / n - 1.4) * T * 0.4) }); B.line(s.ax, s.p, s.a, s.b, { ops, th: 0.45 }); }
    else if (kind === 'half') B.line(s.ax, s.p, s.a, s.b, { ops: makeOpenings(r, s.a, s.b, { kind: 'full' }), th: 0.2, y1: r.pick([1.05, 1.2, 1.5]), top: 2 });
    else { B.line(s.ax, s.p, s.a, s.a + r.f(1, 3), { th }); B.line(s.ax, s.p, s.b - r.f(1, 3), s.b, { th }); }
  }
  for (const a of p.areas) { B.area = a; const zr = new RNG(hash(SEED, i, k, rev, a.id, 3)); (ZONES[a.zone] || ZONES.plain)(B, a, zr); }
  B.area = null;
  // bulkheads where the ceiling height changes
  const HH = (x, z) => B.H[(z - p.z0 + 1) * (B.W + 2) + x - p.x0 + 1];
  const bulk = (ax) => {
    const o0 = ax === 'x' ? p.z0 : p.x0, o1 = ax === 'x' ? p.z1 : p.x1, u0 = ax === 'x' ? p.x0 : p.z0, u1 = ax === 'x' ? p.x1 : p.z1;
    for (let o = o0; o < o1; o++) {
      let st = null;
      for (let u = u0; u <= u1; u++) {
        let lo = 0, hi = 0;
        if (u < u1) { const A = ax === 'x' ? HH(u, o - 1) : HH(o - 1, u), C = ax === 'x' ? HH(u, o) : HH(o, u); lo = Math.min(A, C); hi = Math.max(A, C); }
        if (st && (lo !== st.lo || hi !== st.hi)) {
          if (st.hi - st.lo > 0.01) { B.area = ax === 'x' ? areaAt(st.u, o) : areaAt(o, st.u); B.line(ax, o, st.u, u, { th: 0.12, y0: st.lo - 0.02, y1: st.hi, base: 0, ext: false }); }
          st = null;
        }
        if (!st) st = { u, lo, hi };
      }
    }
  };
  bulk('x'); bulk('z'); B.area = null;
  // resolve wall heights
  for (const w of B.walls) if (w.y1 === null) {
    const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L; let h = 0;
    for (let s = 0.1; s < L; s += 0.3) for (const q of [-1, 1]) h = Math.max(h, B.Hat((w.ax + ux * s - uz * q * (w.th / 2 + 0.05)) / T, (w.az + uz * s + ux * q * (w.th / 2 + 0.05)) / T));
    w.y1 = h;
  }
  B.walls = B.walls.filter(w => w.y1 - w.y0 > 0.03);
  connect(B, r);
  B.walls.forEach((w, n) => w.id = n);
  placeLights(B, r);
  const out = { i, k, rev, x0: p.x0, z0: p.z0, x1: p.x1, z1: p.z1, W: B.W, D: B.D, H: B.H, areas: p.areas, walls: B.walls, lights: B.lights, tiles: B.tiles, props: B.props, opens: B.opens, B };
  coreCache.set(key, out);
  return out;
}

// ------------------------------------------------------------------ rasterisation helpers
// calls cb(cx, cz) for each 0.2 m cell covered by wall w; grid origin (ox,oz) metres, size nx,nz
export function rasterWall(w, ox, oz, nx, nz, cb, grow = 0) {
  const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L;
  const diag = Math.abs(ux) > 0.02 && Math.abs(uz) > 0.02, ht = Math.max(w.th / 2, diag ? 0.15 : 0.11) + grow;
  const x0 = Math.min(w.ax, w.bx) - ht, x1 = Math.max(w.ax, w.bx) + ht, z0 = Math.min(w.az, w.bz) - ht, z1 = Math.max(w.az, w.bz) + ht;
  const i0 = Math.max(0, Math.floor((x0 - ox) / CELL)), i1 = Math.min(nx - 1, Math.floor((x1 - ox) / CELL));
  const k0 = Math.max(0, Math.floor((z0 - oz) / CELL)), k1 = Math.min(nz - 1, Math.floor((z1 - oz) / CELL));
  for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
    const px = ox + (i + 0.5) * CELL - w.ax, pz = oz + (k + 0.5) * CELL - w.az, s = px * ux + pz * uz, d = Math.abs(-px * uz + pz * ux);
    if (s >= -grow - 0.001 && s <= L + grow + 0.001 && d <= ht) cb(i, k, s);
  }
}

function connect(B, r) {
  const p = B.p, nx = B.W * 3, nz = B.D * 3, ox = p.x0 * T, oz = p.z0 * T;
  for (let it = 0; it < 14; it++) {
    const blk = new Uint8Array(nx * nz), who = new Int16Array(nx * nz).fill(-1);
    B.walls.forEach((w, n) => { if (w.y0 < 1.75 && w.y1 > 0.5 && !w.arch) rasterWall(w, ox, oz, nx, nz, (i, k) => { blk[k * nx + i] = 1; who[k * nx + i] = n; }); });
    for (let i = 0; i < nx; i++) { blk[i] ||= 0; }
    const lab = new Int16Array(nx * nz), comps = [], q = new Int32Array(nx * nz);
    const free = (i, k) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, z = k + b; if (x >= 0 && z >= 0 && x < nx && z < nz && blk[z * nx + x]) return false; } return true; };
    const ok = new Uint8Array(nx * nz); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) ok[k * nx + i] = free(i, k) ? 1 : 0;
    for (let s = 0; s < nx * nz; s++) if (ok[s] && !lab[s]) {
      const id = comps.length + 1; let h = 0, t = 0, edge = 0; q[t++] = s; lab[s] = id;
      while (h < t) { const c = q[h++], x = c % nx, z = (c / nx) | 0; if (x < 1 || z < 1 || x > nx - 2 || z > nz - 2) edge++;
        if (x > 0 && ok[c - 1] && !lab[c - 1]) { lab[c - 1] = id; q[t++] = c - 1; } if (x < nx - 1 && ok[c + 1] && !lab[c + 1]) { lab[c + 1] = id; q[t++] = c + 1; }
        if (z > 0 && ok[c - nx] && !lab[c - nx]) { lab[c - nx] = id; q[t++] = c - nx; } if (z < nz - 1 && ok[c + nx] && !lab[c + nx]) { lab[c + nx] = id; q[t++] = c + nx; } }
      comps.push({ id, n: t, edge, seed: s });
    }
    comps.sort((a, b) => b.n - a.n);
    if (comps.length < 2) return;
    const main = comps[0].id;
    // sealed pockets below ~20 m2 stay sealed: something to find when a wall comes down
    const c = comps.slice(1).find(c => !B.sealed?.has(c.seed) && (c.edge > 2 || c.n > 500 || (c.n > 120 && hash(p.i, p.k, c.seed) % 3)));
    if (!c) return;
    // 0-1 BFS through walls to the main component
    const dist = new Int32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), dq = [[], []];
    for (let s = 0; s < nx * nz; s++) if (lab[s] === c.id) { dist[s] = 0; dq[0].push(s); }
    let end = -1, cost = 0; const buckets = [dq[0]];
    for (cost = 0; cost < 400 && end < 0; cost++) {
      const b = buckets[cost]; if (!b) continue;
      for (let h = 0; h < b.length; h++) {
        const s = b[h]; if (dist[s] !== cost) continue; if (lab[s] === main) { end = s; break; }
        const x = s % nx, z = (s / nx) | 0;
        for (const [nX, nZ] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
          if (nX < 2 || nZ < 2 || nX > nx - 3 || nZ > nz - 3) continue; const t = nZ * nx + nX, d = cost + (blk[t] ? 6 : 1);
          if (d < dist[t]) { dist[t] = d; from[t] = s; (buckets[d] ||= []).push(t); }
        }
      }
    }
    if (end < 0) { (B.sealed ||= new Set()).add(c.seed); continue; }
    const cutAt = new Map(); for (let s = end; s >= 0; s = from[s]) if (blk[s]) cutAt.set(who[s], s);
    if (!cutAt.size) { (B.sealed ||= new Set()).add(c.seed); continue; }
    const wid = r.pick([1.5, 1.6, 2.2, 3]) * T, top = r.b(0.6) ? 2.1 : 0;
    const list = [...cutAt.entries()].map(([n, s]) => [B.walls[n], s]);
    for (const [w, s] of list) cut(B, w, ox + (s % nx + 0.5) * CELL, oz + (((s / nx) | 0) + 0.5) * CELL, wid, top);
  }
}
function cut(B, w, x, z, wid, top) {
  const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L;
  const s = clamp((x - w.ax) * ux + (z - w.az) * uz, wid / 2, Math.max(wid / 2, L - wid / 2)), a = s - wid / 2, b = s + wid / 2;
  const n = B.walls.indexOf(w); if (n < 0) return; B.walls.splice(n, 1);
  const mk = (s, t, o) => { if (t - s > 0.1) B.walls.push({ ...w, ax: w.ax + ux * s, az: w.az + uz * s, bx: w.ax + ux * t, bz: w.az + uz * t, ...o }); };
  mk(0, a); mk(b, L); if (top && w.y1 > top + 0.1 && w.y0 < top) mk(Math.max(0, a), Math.min(L, b), { y0: top, base: 0 });
  B.opens.push({ x: (w.ax + ux * s) / T, z: (w.az + uz * s) / T, ax: Math.abs(ux) > 0.5 ? 'x' : 'z', w: wid / T, top: top ? 1 : 0 });
}

function placeLights(B, r) {
  const p = B.p, W = B.W, D = B.D; B.tiles = new Uint8Array(W * D);
  const nx = W * 3, nz = D * 3, solid = new Uint8Array(nx * nz);
  for (const w of B.walls) if (w.y1 > 2.05) rasterWall(w, p.x0 * T, p.z0 * T, nx, nz, (i, k) => { const H = B.H[(((k / 3) | 0) + 1) * (W + 2) + ((i / 3) | 0) + 1]; if (w.y1 > H - 0.15) solid[k * nx + i] = 1; });
  const cover = (x, z) => { let n = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) n += solid[((z - p.z0) * 3 + b) * nx + (x - p.x0) * 3 + a]; return n; };
  B.cover = cover;
  for (const a of p.areas) {
    const L = a.lp, tint = a.tint; let fl = 0;
    for (let z = a.z0; z < a.z1; z++) for (let x = a.x0; x < a.x1; x++) {
      const gx = ((x + L.ox) % L.sx + L.sx) % L.sx, gz = ((z + L.oz) % L.sz + L.sz) % L.sz; if (gx || gz) continue;
      const two = L.kind !== 1, x2 = x + (two && !L.rot ? 1 : 0), z2 = z + (two && L.rot ? 1 : 0);
      if (x2 >= a.x1 || z2 >= a.z1 || cover(x, z) > 1 || cover(x2, z2) > 1) continue;
      const R = new RNG(hash(SEED, x, z, 5)), local = vnoise(x / 9, z / 9, SEED ^ 17);
      let st = R.f() < a.health * (a.health > 0.5 ? 1 : 0.5 + local) ? 1 : 0;
      if (a.health < 0.9 && st && local < 0.28) st = 0;
      if (st && fl < 2 && R.b(0.004 + a.decay * 0.03)) { st = 2; fl++; }
      if (!st && R.b(0.04) && fl < 2 && a.health > 0.02) { st = 2; fl++; }
      const gone = !st && R.b(a.decay * 0.3) ? 1 : 0;      // empty housing, lens missing
      B.tiles[(z - p.z0) * W + x - p.x0] = 2; B.tiles[(z2 - p.z0) * W + x2 - p.x0] = 2;
      const tt = clamp(tint + R.gauss() * 0.22 + (R.b(0.06) ? 0.5 : 0));
      B.lights.push({ x: (x + x2 + 1) / 2 * T, z: (z + z2 + 1) / 2 * T, y: a.H, rot: L.rot, kind: L.kind, st, tint: tt, p: (L.kind === 1 ? 0.62 : 1) * (1 + Math.max(0, a.H - 2.7) * 0.42) * R.f(0.86, 1.08) * (a.zone === 'grandhall' ? 0.8 : 1), a: a.id, gone });
    }
    // decayed ceilings lose tiles, mostly in clusters
    if (a.decay > 0.3) for (let z = a.z0; z < a.z1; z++) for (let x = a.x0; x < a.x1; x++) {
      const t = (z - p.z0) * W + x - p.x0; if (B.tiles[t] || cover(x, z) > 5) continue;
      const q = vnoise(x / 4, z / 4, SEED ^ 71), R = hash(SEED, x, z, 6) / 4294967296;
      if (q > 0.72 && R < (a.decay - 0.3) * 1.1) B.tiles[t] = 1; else if (R < a.decay * 0.006) B.tiles[t] = 1;
    }
  }
}

// ------------------------------------------------------------------ full layout
export function layout(i, k, mut = 0) {
  const c = core(i, k);
  const props = c.props.map(q => ({ ...q })), r = new RNG(hash(SEED, i, k, c.rev, 4));
  const ctx = furnish(c, props, r, SEED);
  if (mut) { // one object is not what it was
    const m = new RNG(hash(SEED, i, k, mut, 9)), cand = props.filter(q => !q.m && !q.hinge && !q.fixed);
    if (cand.length) { const q = m.pick(cand); const mode = m.i(0, 2); if (mode === 0) q.r += Math.PI; else if (mode === 1) { q.x += m.f(-0.4, 0.4); q.r += m.f(-1, 1); } else q.s = (q.s * 31 + 7) | 0; }
  }
  return { i, k, rev: c.rev, x0: c.x0, z0: c.z0, x1: c.x1, z1: c.z1, W: c.W, D: c.D, H: c.H, areas: c.areas, walls: c.walls, lights: c.lights.map(l => ({ ...l })), tiles: c.tiles.slice(), props, opens: c.opens, puddles: ctx.puddles };
}
