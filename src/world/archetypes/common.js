import { U, SH, clamp, hash } from '../../core/math.js';
import { chair, cart, crate, bucket, vent } from '../props.js';

// Openings come in four sizes only. [width, height] in metres; widths in lattice units are w/U.
export const CLS = [[1.2, 2.1], [1.2, 2.7], [2.4, 3.0], [3.6, 4.8]];
export const S = (side, c0, c1, max, min = 0, sill = 0) => ({ side, c0, c1, max, min, sill });
// largest opening class fitting a height (in lattice units of the room)
export const fit = h => { const H = (h - 1) * U; return H >= 5.3 ? 3 : H >= 3.55 ? 2 : H >= 2.95 ? 1 : 0; };

// Long luminous strips are cut into short emitters for the baker
export function strip(b, x0, x1, y, z0, z1, dir = 'down', o = {}) {
  const lx = x1 - x0, lz = z1 - z0, n = Math.max(1, Math.ceil(Math.max(lx, lz) / (o.max || 4.8)));
  for (let i = 0; i < n; i++) {
    const a0 = lx > lz ? x0 + lx * i / n : x0, a1 = lx > lz ? x0 + lx * (i + 1) / n : x1, c0 = lx > lz ? z0 : z0 + lz * i / n, c1 = lx > lz ? z1 : z0 + lz * (i + 1) / n;
    b.light((a0 + a1) / 2, y, (c0 + c1) / 2, dir, (a1 - a0) / 2, (c1 - c0) / 2, o);
  }
}

// Fixture index -> circuit. At most one per room is failing; sometimes one is merely tired.
export function circuit(b, n) {
  const r = b.rng, flick = r.chance(b.room.flickP ?? .16) ? r.i(0, n - 1) : -1, dim = r.chance(.22) ? r.i(0, n - 1) : -1, off = b.mut.dead != null ? b.mut.dead % n : -1;
  if (flick >= 0) b.flick = { kind: r.pick(['tube', 'tube', 'slow', 'relay']), seed: r.i(0, 9999) };
  return i => { const o = {}; if (i === flick) o.grp = 1; if (i === dim) { o.k = .55; o.show = .6; } if (i === off) { o.off = 1; o.show = .012; } return o; };
}

export function tubes(b, x, y, z, len, axis, o = {}) {
  // bare fluorescent batten
  const h = len / 2, w = .045;
  b.box(x - (axis ? w * 1.3 : h), y + .05, z - (axis ? h : w * 1.3), x + (axis ? w * 1.3 : h), y + .12, z + (axis ? h : w * 1.3), 'paintgry', { col: 0 });
  b.light(x, y, z, 'down', axis ? w : h * .97, axis ? h * .97 : w, Object.assign({ show: 1.6 }, o));
  b.det(() => { for (const s of [-1, 1]) b.box(x - (axis ? w : .02) + (axis ? 0 : s * h * .98), y - .004, z - (axis ? .02 : w) + (axis ? s * h * .98 : 0), x + (axis ? w : .02) + (axis ? 0 : s * h * .98), y + .05, z + (axis ? .02 : w) + (axis ? s * h * .98 : 0), 'dull', { col: 0, occ: 0 }); });
}

// Recessed square or oblong diffusers. Returns the ceiling holes they need.
export function recessed(b, cells, y, depth = .1, opt = () => ({}), extra = {}) {
  return cells.map(([x, z, w, d], i) => {
    b.light(x, y + depth, z, 'down', w / 2, d / 2, Object.assign({}, extra, opt(i)));
    return [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  });
}

export function stairs(b, axis, sg, x0, x1, z0, z1, y0, y1, mat, o = {}) {
  // solid flight rising along +/- axis ('x' or 'z') over the whole rectangle
  const n = Math.round((y1 - y0) / .15), L = axis === 'z' ? z1 - z0 : x1 - x0, t = L / n, base = o.base ?? y0;
  for (let i = 0; i < n; i++) {
    const a = i * t, yb = i ? y0 + i * .15 - .001 : base, yt = y0 + (i + 1) * .15;
    const lo = sg > 0 ? a : 0, hi = sg > 0 ? L : L - a;
    if (axis === 'z') b.box(x0, yb, z0 + lo, x1, yt, z0 + hi, mat, { stair: 1 }); else b.box(x0 + lo, yb, z0, x0 + hi, yt, z1, mat, { stair: 1 });
  }
}

export function rail(b, p, q, side = 0) {
  b.pipe(p, q, .021, 'steel', { seg: 8 });
  const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.round(L / 1.8));
  b.det(() => { for (let i = 0; i <= n; i++) { const t = clamp(i / n, .03, .97), c = p.map((v, k) => v + (q[k] - v) * t); b.pipe([c[0], c[1] - .09, c[2]], [c[0], c[1], c[2]], .008, 'steel', { seg: 5 }); } });
}

// Room number: the count of lattice cells the room encloses. Nobody explains this.
export const roomNo = r => String(r.mut?.no ?? r.no ?? r.w * r.d * r.h);

// Signs beside openings, one vent, and now and then something left behind.
export function dress(b, o = {}) {
  const r = b.rng, room = b.room, ink = { mat: o.ink || 'ink' };
  for (const p of room.ports) {
    if (p.kind !== 'open' && p.kind !== 'door' || p.h < 2 || o.signs === 0) { r.f(); continue; }
    const to = p.sign || p.link?.room, go = r.f() < (p.kind === 'door' ? .95 : .6); if (!to || !go) continue;
    const sz = .15, no = roomNo(to), w = no.length * sz * .64, dir = p.side >= 2 ? -1 : 1, a = p.c + dir * (p.w / 2 + .32 + w / 2), y = p.sill + 2.16;
    if (a < b.T[3] + w / 2 + .1 || a > b.len(p.side) - .4 - w / 2 || !b.free(p.side, a - w / 2, a + w / 2, y - .5, y + .2, .1) || (b.taken || []).some(t => t[0] === p.side && a + w > t[1] && a - w < t[2])) continue;
    b.label(p.side, a, y, no, sz, ink);
    if (to.w) b.plan(p.side, a, y - .42, .32, to, p.link?.port?.side ?? 2, ink);
  }
  if (o.vent !== 0 && r.chance(.6)) { const s = r.i(0, 3), L = b.len(s), a = r.r(1.2, L - 1.2); if (b.H > 2.9 && !(b.taken || []).some(t => t[0] === s)) vent(b, s, a, Math.min(b.H - .95, 2.9)); }
  const list = b.mut.objects || (o.objects ?? (r.chance(o.litter ?? .12) ? [{ k: r.w({ chair: 5, cart: 1.2, crate: .8, bucket: .7 }), x: r.f(), z: r.f(), a: r.f() * 6.28 }] : []));
  for (const q of list) place(b, q);
}

export function place(b, q) {
  const x = q.ax ?? (SH + .7 + q.x * (b.W - 2 * SH - 1.4)), z = q.az ?? (SH + .7 + q.z * (b.D - 2 * SH - 1.4));
  for (const s of b.solids) if (s.col && s.cy + s.hy > .06 && s.cy - s.hy < 1.2 && Math.abs(x - s.cx) < s.hx + .5 && Math.abs(z - s.cz) < s.hz + .5) return false;
  for (const p of b.room.ports) { const c = b.at(p.side, p.c, 0, .3); if (Math.hypot(c[0] - x, c[2] - z) < 1.3 + p.w / 2) return false; }
  if (q.k === 'chair') chair(b, x, z, q.a); else if (q.k === 'cart') cart(b, x, z, q.a); else if (q.k === 'crate') { crate(b, x, z, q.a); } else bucket(b, x, z);
  return true;
}

export const theme = (b, k) => b.room.th?.[k];
export const wallMat = b => b.room.th.wall, floorMat = b => b.room.th.floor;
