// Placement kit shared by every level: spots along walls and on floors using the props' real sizes,
// things on top of things, and small scenes that suggest somebody was here before.
import { PROPS } from './props.js';
import { WALL } from './level.js';
import { clamp } from '../core/math.js';

const PI = Math.PI;
export class Furnish {
  constructor(L) { this.L = L; this.R = L.R; this.used = []; }
  dim(t) { const d = PROPS[t]; if (!d) throw new Error('no prop ' + t); return { w: d.max[0] - d.min[0], d: d.max[2] - d.min[2], h: d.max[1], z0: d.min[2], z1: d.max[2] }; }
  hits(x, z, r) { return this.used.some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + r); }
  take(x, z, r) { this.used.push([x, z, r]); }
  okay(x, z, r, far = 3.2) { const L = this.L, p = { x, z }; return L.inside(x, z, r + 0.2) && !L.collide(p, r, 0.1, 2.5) && !this.hits(x, z, r) && Math.hypot(x - L.start.x, z - L.start.z) > far; }
  put(type, x, z, yaw = 0, o = {}) { if (!PROPS[type]) return null; const p = { type, x, y: o.y || 0, z, yaw, ...o }; this.L.props.push(p); return p; }
  // on top of an already placed prop, at a local offset
  on(p, type, u = 0, v = 0, yaw = 0, o = {}) { if (!p || !PROPS[p.type]) return null; let h = 0; for (const b of PROPS[p.type].boxes) if (u > b[0] - 0.02 && u < b[3] + 0.02 && v > b[2] - 0.02 && v < b[5] + 0.02) h = Math.max(h, b[4]); h = h || PROPS[p.type].max[1]; const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return this.put(type, p.x + u * c + v * s, p.z - u * s + v * c, p.yaw + yaw, { y: p.y + (o.h ?? h) + 0.003, ...o }); }
  // free stretch of wall in room r (cells x0..x1, z0..z1); yaw faces into the room
  wall(r, width, depth, o = {}) {
    const L = this.L, R = this.R, cs = L.cs, T2 = L.theme.wallT ? L.theme.wallT / 2 : 0.1;
    for (let t = 0; t < (o.tries || 40); t++) {
      const vert = R() < 0.5, neg = R() < 0.5, i = R.int(r.x0, r.x1 - 1), j = R.int(r.z0, r.z1 - 1); let e, x, z, yaw; const off = T2 + depth / 2 + (o.gap ?? 0.025), sl = R.range(-0.5, 0.5) * Math.max(0, cs - 0.1 - Math.min(width, cs));
      if (vert) { e = neg ? L.ev[L.vi(i, j)] : L.ev[L.vi(i + 1, j)]; x = neg ? i * cs + off : (i + 1) * cs - off; z = (j + 0.5) * cs + sl; yaw = neg ? PI / 2 : -PI / 2; }
      else { e = neg ? L.eh[L.hi(i, j)] : L.eh[L.hi(i, j + 1)]; z = neg ? j * cs + off : (j + 1) * cs - off; x = (i + 0.5) * cs + sl; yaw = neg ? 0 : PI; }
      if (e !== WALL) continue; const along = vert ? [0, 1] : [1, 0];
      if (width > cs) { let ok = true; for (let k = -Math.ceil((width / 2 - cs / 2) / cs); k <= Math.ceil((width / 2 - cs / 2) / cs); k++) { const a = vert ? i : i + k, b = vert ? j + k : j; if (a < r.x0 || b < r.z0 || a >= r.x1 || b >= r.z1) { ok = false; break; } const q = vert ? L.ev[L.vi(neg ? i : i + 1, b)] : L.eh[L.hi(a, neg ? j : j + 1)]; if (q !== WALL) { ok = false; break; } } if (!ok) continue; }
      if (!o.high) { const rr = Math.max(depth, width) / 2; if (this.hits(x, z, rr) || Math.hypot(x - L.start.x, z - L.start.z) < (o.far ?? 2.6) || L.collide({ x, z }, Math.min(width, depth) / 2 - 0.02, 0.05, 2.5)) continue; let bad = false; for (const s of [-0.45, 0.45]) if (L.collide({ x: x + along[0] * s * width, z: z + along[1] * s * width }, Math.min(0.1, depth / 2 - 0.01), 0.05, 2.5)) bad = true; if (bad) continue; }
      else if ((this.high || (this.high = [])).some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + width / 2)) continue;
      return { x, z, yaw, along, out: [Math.sin(yaw), Math.cos(yaw)], width, depth };
    }
    return null;
  }
  floor(r, rad) { const cs = this.L.cs, R = this.R; for (let t = 0; t < 40; t++) { const x = R.range(r.x0 * cs + rad + 0.2, r.x1 * cs - rad - 0.2), z = R.range(r.z0 * cs + rad + 0.2, r.z1 * cs - rad - 0.2); if (this.okay(x, z, rad)) return { x, z }; } return null; }
  // one prop against a wall
  against(type, r, o = {}) { const d = this.dim(type), w = this.wall(r, d.w + (o.pad || 0), d.d, o); if (!w) return null; this.take(w.x, w.z, Math.max(d.w, d.d) / 2); const p = this.put(type, w.x, w.z, w.yaw + (o.turn ? this.R.range(-o.turn, o.turn) : 0), o); p.spot = w; return p; }
  // wall-mounted props have their back at z = 0
  hang(type, r, y, o = {}) { const d = this.dim(type), w = this.wall(r, d.w + 0.06, 0, { high: true, gap: 0.002, ...o }); if (!w) return null; (this.high || (this.high = [])).push([w.x, w.z, d.w / 2]); return this.put(type, w.x, w.z, w.yaw, { y, ...o }); }
  free(type, r, o = {}) { const d = this.dim(type), rad = Math.hypot(d.w, d.d) / 2, f = this.floor(r, rad + (o.pad || 0)); if (!f) return null; this.take(f.x, f.z, rad + (o.pad || 0)); return this.put(type, f.x, f.z, o.yaw ?? this.R.range(0, PI * 2), o); }
  scene(name, r) { const f = SCENES[name]; return f ? f(this, r, this.R) : null; }
}

// small arrangements; F = kit, r = room, R = random
export const SCENES = {
  chairs(F, r, R) { const f = F.floor(r, 1); if (!f) return; F.take(f.x, f.z, 1.1); const n = R.int(1, 5), a0 = R.range(0, 6.28), t = R.pick(['chair', 'chair', 'monobloc', 'offchair']); for (let k = 0; k < n; k++) { const a = a0 + (k * 6.28) / n, q = n > 1 ? 0.78 : 0; F.put(t, f.x + Math.cos(a) * q, f.z + Math.sin(a) * q, n > 1 && R() < 0.8 ? Math.atan2(-Math.cos(a), -Math.sin(a)) : R.range(0, 6.28), R() < 0.18 ? { tipped: 1, y: 0.28 } : {}); } },
  meeting(F, r, R) { const w = F.wall(r, 1.2, 0.95); if (!w) return SCENES.chairs(F, r, R); F.take(w.x, w.z, 0.7); F.put('projscreen', w.x, w.z, w.yaw); for (let a = 0; a < 3; a++) for (let b = -1; b <= 1; b++) { if (R() < 0.2) continue; const x = w.x + w.out[0] * (1.9 + a * 0.95) + w.along[0] * b * 0.8, z = w.z + w.out[1] * (1.9 + a * 0.95) + w.along[1] * b * 0.8; if (!F.okay(x, z, 0.3)) continue; F.take(x, z, 0.3); F.put('chair', x, z, w.yaw + PI + R.range(-0.12, 0.12), R() < 0.08 ? { tipped: 1, y: 0.28 } : {}); } },
  boxes(F, r, R) { const w = F.wall(r, 1.9, 0.6); if (!w) return; F.take(w.x, w.z, 1); const n = R.int(2, 4); for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * 0.5, x = w.x + w.along[0] * s + w.out[0] * R.range(0, 0.1), z = w.z + w.along[1] * s + w.out[1] * R.range(0, 0.1), y = w.yaw + PI / 2 + R.range(-0.18, 0.18); const p = F.put('carton', x, z, y); if (R() < 0.55) { const q = F.on(p, 'carton', R.range(-0.03, 0.03), R.range(-0.05, 0.05), R.range(-0.25, 0.25)); if (R() < 0.35) F.on(q, 'carton', 0, 0, R.range(-0.3, 0.3)); } } },
  cabinets(F, r, R) { const p = F.against('drawers', r); if (p && R() < 0.4) F.on(p, R.pick(['carton', 'plant', 'boombox']), R.range(-0.2, 0.2), 0, R.range(-0.3, 0.3)); },
  desk(F, r, R) { const f = F.floor(r, 1.35); if (!f) return; F.take(f.x, f.z, 1.4); const a = (R.int(0, 3) * PI) / 2 + R.range(-0.1, 0.1), p = F.put('desk', f.x, f.z, a); F.put('offchair', f.x - Math.sin(a) * 0.95, f.z - Math.cos(a) * 0.95, a + R.range(-0.7, 0.7)); F.on(p, R.pick(['laptop', 'tvsmall', 'desklamp']), R.range(-0.2, 0.2), 0, PI + R.range(-0.3, 0.3)); if (R() < 0.6) F.on(p, R.pick(['plant', 'desklamp', 'carton']), 0.68, 0, R.range(0, 6)); },
  smalldesk(F, r, R) { const p = F.against('sdesk', r); if (!p) return; const o = p.spot.out; F.put('chair', p.x + o[0] * 0.6, p.z + o[1] * 0.6, p.yaw + PI + R.range(-0.4, 0.4)); if (R() < 0.5) F.on(p, R.pick(['desklamp', 'laptop']), 0, 0, 0); },
  tv(F, r, R) { const w = F.wall(r, 0.9, 0.55); if (!w) return; F.take(w.x, w.z, 0.7); const n = F.put(R() < 0.6 ? 'nightstand' : 'crate1', w.x, w.z, w.yaw); F.on(n, 'tv', 0, 0, 0, { glow: 1 }); const k = R.int(1, 3), t = R.pick(['armchair', 'chair', 'monobloc']); for (let i = 0; i < k; i++) { const s = (i - (k - 1) / 2) * 1.05, x = w.x + w.out[0] * 2.1 + w.along[0] * s, z = w.z + w.out[1] * 2.1 + w.along[1] * s; if (!F.okay(x, z, 0.45)) continue; F.take(x, z, 0.45); F.put(t, x, z, w.yaw + PI + R.range(-0.15, 0.15)); } },
  sofa(F, r, R) { const p = F.against(R() < 0.5 ? 'sofa' : 'sofa2', r); if (!p) return; const o = p.spot.out, x = p.x + o[0] * 1.25, z = p.z + o[1] * 1.25; if (F.okay(x, z, 0.7)) { F.take(x, z, 0.8); const t = F.put('coffeetable', x, z, p.yaw); if (R() < 0.6) F.on(t, R.pick(['vase1', 'boombox', 'plant']), R.range(-0.3, 0.3), 0, R.range(-0.4, 0.4)); } },
  sign(F, r, R) { const f = F.floor(r, 0.5); if (!f) return; F.take(f.x, f.z, 0.5); F.put('wetsign', f.x, f.z, R.range(0, 6.28), R() < 0.3 ? { tipped: 1, y: 0.15 } : {}); F.L.decor.push({ type: 'puddle', x: f.x + 0.6, z: f.z + 0.3, r: R.range(0.8, 1.6) }); },
  trash(F, r, R) { const w = F.wall(r, 1.3, 0.6); if (!w) return; F.take(w.x, w.z, 0.7); F.put('bin', w.x - w.along[0] * 0.35, w.z - w.along[1] * 0.35, R.range(0, 6.28)); for (let k = 0; k < R.int(1, 2); k++) F.put('trashbag', w.x + w.along[0] * (0.25 + k * 0.45), w.z + w.along[1] * (0.25 + k * 0.45), R.range(0, 6.28)); },
  crates(F, r, R) { const w = F.wall(r, 1.7, 0.85); if (!w) return; F.take(w.x, w.z, 0.95); const p = F.put('woodmil', w.x - w.along[0] * 0.2, w.z - w.along[1] * 0.2, w.yaw + R.range(-0.06, 0.06)); if (R() < 0.6) F.on(p, 'milcrate', R.range(-0.15, 0.15), 0, R.range(-0.15, 0.15)); },
  cache(F, r, R) { const w = F.wall(r, 1.5, 0.75); if (!w) return; F.take(w.x, w.z, 0.9); const p = F.put('milcrate', w.x, w.z, w.yaw + R.range(-0.1, 0.1), { use: 'cache' }); F.on(p, 'ammobox', -0.2, 0, 0.2); F.put('ammobox', w.x + w.along[0] * 0.65, w.z + w.along[1] * 0.65, R.range(0, 6), { use: 'ammo' }); if (R() < 0.5) F.on(p, 'radio', 0.18, 0, 0); if (R() < 0.6) F.put('medbox', w.x - w.along[0] * 0.75, w.z - w.along[1] * 0.75, R.range(0, 6), { use: 'med' }); return p; },
  coffee(F, r, R) { F.against('coffeecart', r); void R; },
  board(F, r, R) { const p = F.against('chalkboard', r, { turn: 0.15 }); void R; return p; },
  phone(F, r) { return F.hang('payphone', r, 1.32, { use: 'phone' }); },
  shelf(F, r, R) { const p = F.against('bookshelf', r); void R; return p; },
  plants(F, r, R) { const p = F.against('sidetable', r); if (p) F.on(p, R.pick(['plant', 'vase1', 'vase3']), 0, 0, 0); },
  bags(F, r, R) { const w = F.wall(r, 1.6, 0.6); if (!w) return; F.take(w.x, w.z, 0.8); const n = R.int(2, 4); for (let k = 0; k < n; k++) F.put('trashbag', w.x + w.along[0] * (k - (n - 1) / 2) * 0.48, w.z + w.along[1] * (k - (n - 1) / 2) * 0.48, R.range(0, 6.28)); },
  wheelchair(F, r) { return F.free('wheelchair', r); },
  drums(F, r, R) { const w = F.wall(r, 1.9, 0.95); if (!w) return; F.take(w.x, w.z, 1); const n = R.int(2, 4); for (let k = 0; k < n; k++) F.put(R() < 0.34 ? 'drum3' : R() < 0.5 ? 'drum1' : 'drum2', w.x + w.along[0] * (k - (n - 1) / 2) * 0.66 + w.out[0] * R.range(0, 0.14), w.z + w.along[1] * (k - (n - 1) / 2) * 0.66 + w.out[1] * R.range(0, 0.14), R.range(0, 6.28)); },
  gas(F, r, R) { const w = F.wall(r, 1.1, 0.5); if (!w) return; F.take(w.x, w.z, 0.6); for (let k = 0; k < R.int(1, 3); k++) F.put('propane', w.x + w.along[0] * (k - 0.5) * 0.42, w.z + w.along[1] * (k - 0.5) * 0.42, R.range(0, 6)); },
  tools(F, r, R) { const p = F.against(R() < 0.5 ? 'toolcart' : 'toolchest', r); if (p && R() < 0.5) F.on(p, R.pick(['vice', 'jerry', 'radio']), 0, 0, 0); },
};
export { clamp };
