// Every movable or breakable thing. An object is a set of attached pieces sharing one pose; damage detaches pieces,
// detached pieces fracture into shards that fit together exactly where the piece was.
import { RNG, hash, clamp } from '../core/rng.js';
import { packTint } from '../render/batch.js';
const PI = Math.PI, HASH = 2;
// colour families per object type [r,g,b] multipliers, picked by seed
const TINTS = { sofa: [[1, 1, 1], [0.8, 0.95, 0.8], [1.25, 0.9, 0.7]], armchair: [[1, 1, 1], [0.7, 0.9, 0.75], [1.2, 0.75, 0.6]], officechair: [[1, 1, 1], [0.5, 0.62, 0.7], [1, 0.5, 0.3], [0.45, 0.45, 0.4]], stackchair: [[1, 1, 1], [0.5, 1.3, 1.6], [1.3, 1.9, 3], [0.35, 0.6, 1]], filing4: [[1, 1, 1], [0.85, 0.9, 0.8], [0.55, 0.52, 0.5], [1.1, 1, 0.8]], filing2: [[1, 1, 1], [0.6, 0.58, 0.52], [1.1, 1, 0.8]], partition: [[1, 1, 1], [0.8, 0.9, 0.95]], binder: [[1, 1, 1], [1.9, 0.5, 0.3], [0.5, 0.9, 0.5], [0.3, 0.3, 0.3]], crate: [[1, 1, 1], [0.5, 1, 1.9], [1.5, 1.4, 1.2]], mug: [[1, 1, 1], [0.8, 0.5, 0.35], [0.5, 0.65, 0.8]], suitcase: [[1, 1, 1], [0.5, 0.7, 0.6], [0.5, 0.45, 0.45]], toolbox: [[1, 1, 1], [0.35, 1, 2.4]], woodchair: [[1, 1, 1], [0.62, 0.55, 0.48], [1.15, 1.1, 1]] };
const FRAGILE = { tv: 1, monitor: 1, clock: 1, frame: 1 };
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qrot = (q, x, y, z) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; };
export const qinv = q => [-q[0], -q[1], -q[2], q[3]];
// rotations that map pattern axes (x long, y thin) onto a piece whose [long, thin] axes are the given indices
const AXQ = {}; { const S = Math.SQRT1_2; AXQ['01'] = [0, 0, 0, 1]; AXQ['21'] = [0, -S, 0, S]; AXQ['02'] = [S, 0, 0, S]; AXQ['12'] = qmul([S, 0, 0, S], [0, S, 0, S]); AXQ['10'] = [0, 0, S, S]; AXQ['20'] = qmul([0, 0, S, S], [0, S, 0, S]); }

class Obj {
  constructor() { this.px = this.py = this.pz = 0; this.qx = this.qy = this.qz = 0; this.qw = 1; this.sx = this.sy = this.sz = 1; this.inst = []; this.body = null; this.att = 0; this.burn = 0; this.heat = 0; this.glow = 1; this.aux = 0; this.still = 0; this.cell = ''; this.dead = false; }
}

export class Objects {
  constructor(g) { this.g = g; this.all = new Set(); this.hash = new Map(); this.live = new Set(); this.frags = []; this.nFrag = 0; this.bodies = 0; this.id = 1; this.rng = new RNG(31); this.maxBodies = g.q.bodies; this.maxFrags = g.q.frags; this.queue = []; this.burning = new Set(); this.screens = new Set(); }
  key(x, z) { return Math.floor(x / HASH) + ',' + Math.floor(z / HASH); }
  link(o) { const k = this.key(o.px, o.pz); if (k === o.cell) return; if (o.cell) this.hash.get(o.cell)?.delete(o); let s = this.hash.get(k); if (!s) this.hash.set(k, s = new Set()); s.add(o); o.cell = k; }
  *near(x, z, r) { const a0 = Math.floor((x - r - 1) / HASH), a1 = Math.floor((x + r + 1) / HASH), b0 = Math.floor((z - r - 1) / HASH), b1 = Math.floor((z + r + 1) / HASH); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const s = this.hash.get(a + ',' + b); if (s) for (const o of [...s]) if (!o.dead) yield o; } }
  quat(o) { return [o.qx, o.qy, o.qz, o.qw]; }
  center(o) { if (o.frag) return [o.px, o.py, o.pz]; let n = 0, c = [0, 0, 0]; for (let i = 0; i < o.e.pieces.length; i++) if (o.att >> i & 1) { const p = o.e.pieces[i], w = p.mass; c[0] += p.c[0] * w; c[1] += p.c[1] * w; c[2] += p.c[2] * w; n += w; } const r = qrot(this.quat(o), c[0] / n * o.sx, c[1] / n * o.sy, c[2] / n * o.sz); return [o.px + r[0], o.py + r[1], o.pz + r[2]]; }
  radius(o) { return o.frag ? Math.hypot(...o.frag.h) : Math.hypot(o.e.h[0] * o.sx, o.e.h[1] * o.sy, o.e.h[2] * o.sz); }
  massOf(o) { if (o.frag) return o.mass; let m = 0; for (let i = 0; i < o.e.pieces.length; i++) if (o.att >> i & 1) m += o.e.pieces[i].mass; return Math.max(0.01, m) * (o.full ? 1.6 : 1); }

  // ------------------------------------------------------------ creation
  spawn(d, s) {
    const vs = this.g.lib[d.t]; if (!vs) return null; const v = d.t.startsWith('door') || d.t === 'bookshelf' ? (d.s >>> 0) % vs.length : d.v ?? (hash(d.s | 0, 3) % vs.length), e = vs[v], o = new Obj(); o.id = this.id++; o.t = d.t; o.e = e; o.s = d.s | 0; o.d = d; o.px = d.x; o.py = d.y; o.pz = d.z; o.sx = d.sx || 1; o.sy = d.sy || 1; o.sz = d.sz || 1; o.r0 = d.r || 0; o.m = d.m || 0; o.fixed = d.fixed || 0;
    if (d.q) { const [a, b, c] = d.q, q = qmul(qmul([0, Math.sin(b / 2), 0, Math.cos(b / 2)], [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]), [0, 0, Math.sin(c / 2), Math.cos(c / 2)]); [o.qx, o.qy, o.qz, o.qw] = q; } else { o.qy = Math.sin(o.r0 / 2); o.qw = Math.cos(o.r0 / 2); }
    o.att = (1 << e.pieces.length) - 1; o.hp = Float32Array.from(e.pieces, p => p.hp); if (e.movers) { o.open = new Float32Array(e.pieces.length); o.want = new Float32Array(e.pieces.length); }
    const h = hash(o.s, 9), T = TINTS[d.t], f = k => 0.92 + ((h >> (k * 5)) & 31) / 31 * 0.16, c = T ? T[h % T.length] : [1, 1, 1]; o.tint = [c[0] * f(0), c[1] * f(0), c[2] * f(1)]; o.seed = (h % 997) / 997; o.aux = d.aux ?? 0; o.glow = d.glow ?? (d.on ? 1 : 0); o.on = d.on || 0; o.full = d.full || 0; o.dust = d.dust ?? 1;
    if (d.up) { const q = qmul(this.quat(o), [0, 0, 0, 1]); [o.qx, o.qy, o.qz, o.qw] = q; }
    if (d.hinge) { o.hinge = 1; o.ang = d.open ? (typeof d.open === 'number' && d.open !== 1 ? d.open : 1.45) : 0; o.ang0 = 0; const q = qmul(this.quat(o), [0, Math.sin(-o.ang / 2), 0, Math.cos(-o.ang / 2)]); [o.qx, o.qy, o.qz, o.qw] = q; }
    o.sec = s; s?.objs.add(o); this.all.add(o); this.link(o); this.build(o); if (o.on && e.pieces.some(p => p.screen)) this.screens.add(o); if (d.awake) this.queue.push(o); return o;
  }
  // (re)create render instances for the current set of pieces
  build(o) {
    const B = this.g.batch; for (const q of o.inst) B.release(q.i); o.inst.length = 0; const add = (geo, p) => { if (geo < 0) return; const i = B.alloc(geo); if (i >= 0) o.inst.push({ i, p }); };
    if (o.frag) add(o.frag.geo, -1); else { const P = o.e.pieces; let solid = 0, have = 0; P.forEach((p, i) => { if (p.cls !== 'pane') { solid |= 1 << i; } }); have = o.att & solid; o.split = have !== solid || (o.open && o.open.some(v => v > 0.001)); if (!o.split) { add(o.e.full, -1); P.forEach((p, i) => { if (p.cls === 'pane' && o.att >> i & 1) add(p.geo, i); }); } else P.forEach((p, i) => { if (o.att >> i & 1) add(p.geo, i); }); }
    this.look(o); this.pose(o);
  }
  look(o) { const B = this.g.batch, t = packTint(...o.tint); for (const q of o.inst) B.setData(q.i, t, o.burn, o.aux, o.glow, o.seed, o.heat, o.dust); }
  pose(o) {
    const B = this.g.batch; for (const q of o.inst) { const p = q.p >= 0 && o.open ? o.e.pieces[q.p] : null; if (p && p.mover && o.open[q.p] > 0.0005) { const m = p.mover, a = o.open[q.p]; let lx = 0, ly = 0, lz = 0, lq = null; if (m.k === 'slide') lz = m.d * a; else if (m.k === 'hinge') { const t = (m.a || 1.9) * a; lq = [0, Math.sin(t / 2), 0, Math.cos(t / 2)]; const r = qrot(lq, m.px, 0, m.pz); lx = m.px - r[0]; lz = m.pz - r[2]; } else { const t = (m.a || 1.4) * a; lq = [Math.sin(t / 2), 0, 0, Math.cos(t / 2)]; const r = qrot(lq, 0, m.py, m.pz); ly = m.py - r[1]; lz = m.pz - r[2]; }
        const Q = this.quat(o), r = qrot(Q, lx * o.sx, ly * o.sy, lz * o.sz), R = lq ? qmul(Q, lq) : Q; B.set(q.i, o.px + r[0], o.py + r[1], o.pz + r[2], R[0], R[1], R[2], R[3], o.sx, o.sy, o.sz); }
      else B.set(q.i, o.px, o.py, o.pz, o.qx, o.qy, o.qz, o.qw, o.sx, o.sy, o.sz); }
  }
  kill(o) { if (o.dead) return; o.dead = true; this.sleepBody(o); for (const q of o.inst) this.g.batch.release(q.i); o.inst.length = 0; this.hash.get(o.cell)?.delete(o); o.sec?.objs.delete(o); this.all.delete(o); this.live.delete(o); this.burning.delete(o); this.screens.delete(o); if (o.frag) this.nFrag--; }
  // ------------------------------------------------------------ rigid bodies
  ensure(o, awake) {
    if (o.body || o.dead) { if (awake && o.body) o.body.wakeUp(); return o.body; } if (o.fixed && !awake) return null; const P = this.g.phys; if (this.bodies > this.maxBodies && !awake) return null; if (o.m && !awake) return null;
    const parts = []; let mass = this.massOf(o);
    if (o.frag) parts.push({ h: o.frag.h, c: [0, 0, 0], m: o.mass, hull: o.frag.hull });
    else { const list = []; for (let i = 0; i < o.e.pieces.length; i++) if (o.att >> i & 1) list.push(i); const core = list.filter(i => !o.e.pieces[i].mover), use = core.length ? core.concat(list.filter(i => o.e.pieces[i].mover && o.open[i] > 0.3)) : list, k = mass / use.reduce((a, i) => a + o.e.pieces[i].mass, 0);
      for (const i of use) { const p = o.e.pieces[i]; let off = 0; if (p.mover?.k === 'slide' && o.open) off = p.mover.d * o.open[i]; let hull = p.hull; if (hull && (o.sx !== 1 || o.sy !== 1 || o.sz !== 1)) { hull = hull.slice(); for (let j = 0; j < hull.length; j += 3) { hull[j] *= o.sx; hull[j + 1] *= o.sy; hull[j + 2] *= o.sz; } } parts.push({ h: [p.h[0] * o.sx, p.h[1] * o.sy, p.h[2] * o.sz], c: [p.c[0] * o.sx, p.c[1] * o.sy, (p.c[2] + off) * o.sz], m: p.mass * k, hull }); } }
    const big = this.radius(o); o.body = P.body(o, parts, { small: o.frag && big < 0.16, loud: o.frag && big > 0.07, mass, ccd: mass > 2 && big < 0.5, ang: o.t === 'officechair' ? 0.5 : 0.25, re: o.frag && (o.frag.cls === 'glass' || o.frag.cls === 'pane') ? 0.2 : o.e && (o.e.pieces[0].cls === 'metal' || o.e.pieces[0].cls === 'plastic') ? 0.16 : 0.06 }); this.bodies++;
    if (o.hinge && !o.torn) { P.hinge(o, [o.px, o.py, o.pz], [0, 0, 0], { min: -2.4, max: 0.02 }); o.body.setAngularDamping(2.2); }
    if (!awake) o.body.sleep(); this.live.add(o); o.still = 0; return o.body;
  }
  sleepBody(o) { if (!o.body) return; this.g.phys.unhinge(o); this.g.phys.remove(o.body); o.body = null; this.bodies--; this.live.delete(o); if (this.g.hold === o) this.g.hold = null; }
  /** free something that hung on a wall or ceiling, or tear a door off */
  loosen(o) { if (o.m || o.fixed) { o.m = 0; o.fixed = 0; } if (o.hinge && !o.torn) { o.torn = 1; if (o.body) { this.g.phys.unhinge(o); o.body.setAngularDamping(0.25); } } }
  push(o, ix, iy, iz, p) { const b = this.ensure(o, true); if (!b) return; if (p) b.applyImpulseAtPoint({ x: ix, y: iy, z: iz }, { x: p[0], y: p[1], z: p[2] }, true); else b.applyImpulse({ x: ix, y: iy, z: iz }, true); }

  // ------------------------------------------------------------ damage
  /** amount at world point p; spread in metres; v = push velocity of debris */
  damage(o, amount, p, v = null, spread = 0.25) {
    if (o.dead || amount <= 0) return; o.touched = true; if (o.sec) o.sec.touched = true;
    if (o.frag) { o.hpF = (o.hpF ?? 6 * o.frag.K.w * 10) - amount; if (o.hpF <= 0 && o.depth < 1 && Math.max(...o.frag.h) > 0.13 && o.frag.pat) this.shatter(o, 0, v, p); return; }
    const P = o.e.pieces, q = qinv(this.quat(o)), l = p ? qrot(q, p[0] - o.px, p[1] - o.py, p[2] - o.pz) : null; let out = 0, over = 0, best = 1e9; const ds = [];
    for (let i = 0; i < P.length; i++) if (o.att >> i & 1) { let d = 0; if (l) { const e = P[i]; d = Math.hypot(Math.max(0, Math.abs(l[0] / o.sx - e.c[0]) - e.h[0]), Math.max(0, Math.abs(l[1] / o.sy - e.c[1]) - e.h[1]), Math.max(0, Math.abs(l[2] / o.sz - e.c[2]) - e.h[2])); } ds[i] = d; best = Math.min(best, d); }
    for (let i = 0; i < P.length; i++) if (o.att >> i & 1) { const k = Math.exp(-(ds[i] - best) / spread * 1.5); o.hp[i] -= amount * k * (P[i].cls === 'pane' || P[i].cls === 'bulb' || P[i].screen ? 1.6 : 1); if (o.hp[i] <= 0) { out |= 1 << i; if (o.hp[i] < -P[i].hp * 0.8) over |= 1 << i; } }
    if (!out) { if (amount > 1) this.g.audio?.hit(o, amount, p); return; } this.breakOff(o, out, over, v, p);
  }
  breakOff(o, out, over, v, p) {
    const P = o.e.pieces; if (o.lamp) this.g.world.lampHit(o, out); const q = this.quat(o); this.loosenIf(o, out);
    let rest = o.att & ~out; const split = []; if (out & 1 && rest) { for (let i = 0; i < P.length; i++) if (rest >> i & 1) split.push(i); rest = 0; } // the carcass went: the remainder comes apart
    const vel = o.body ? o.body.linvel() : { x: 0, y: 0, z: 0 }, ang = o.body ? o.body.angvel() : { x: 0, y: 0, z: 0 };
    const mk = i => { const n = this.derive(o, 1 << i); n.hp[i] = Math.max(1, P[i].hp * 0.7); return n; };
    const list = []; for (let i = 0; i < P.length; i++) if (out >> i & 1) list.push([i, over >> i & 1]); for (const i of split) list.push([i, 0]);
    const B = this.g.phys; if (rest) { o.att = rest; const b = o.body; if (b) { this.sleepBody(o); this.ensure(o, true); o.body?.setLinvel(vel, true); o.body?.setAngvel(ang, true); } this.build(o); }
    for (const [i, hard] of list) { const c = P[i], frag = c.K.pat && (hard || c.hp < 12 || P.length === 1 || c.cls === 'pane' || c.cls === 'glass' || c.cls === 'tile'); if (c.screen) this.g.fx?.crt(o, c); if (frag) { this.shatter(o, i, v, p, vel, ang); continue; } if (!c.K.pat && P.length === 1) { this.crumple(o, i, v, p); return; } const n = mk(i), b = this.ensure(n, true); if (b) { const r = qrot(q, c.c[0] * o.sx, c.c[1] * o.sy, c.c[2] * o.sz), L = Math.hypot(...r) + 0.1; b.setLinvel({ x: vel.x + (v ? v[0] * 0.6 : 0) + r[0] / L * 0.5, y: vel.y + (v ? v[1] * 0.6 : 0) + 0.3, z: vel.z + (v ? v[2] * 0.6 : 0) + r[2] / L * 0.5 }, true); b.setAngvel({ x: ang.x + this.rng.f(-3, 3), y: ang.y + this.rng.f(-3, 3), z: ang.z + this.rng.f(-3, 3) }, true); } }
    this.g.audio?.smash(o, list.map(l => P[l[0]].cls), p || this.center(o)); if (!rest) this.kill(o);
  }
  loosenIf(o, out) { if (o.m || o.hinge || o.fixed) { if (o.lamp && !(out & 1)) return; if (o.t === 'window' && !(out & 1)) return; this.loosen(o); } }
  derive(o, att) { const n = new Obj(); n.id = this.id++; n.t = o.t; n.e = o.e; n.s = o.s; n.d = o.d; for (const k of ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'qw', 'sx', 'sy', 'sz', 'aux', 'burn', 'heat', 'seed', 'dust', 'r0']) n[k] = o[k]; n.tint = o.tint; n.glow = 0; n.att = att; n.hp = o.hp.slice(); n.part = 1; n.touched = true; if (o.open) { n.open = new Float32Array(o.open.length); n.want = new Float32Array(o.open.length); for (let i = 0; i < o.open.length; i++) if (att >> i & 1 && o.open[i] > 0.02 && o.e.pieces[i].mover.k === 'slide') { const r = qrot(this.quat(o), 0, 0, o.e.pieces[i].mover.d * o.open[i] * o.sz); n.px += r[0]; n.py += r[1]; n.pz += r[2]; } } n.sec = o.sec; o.sec?.objs.add(n); this.all.add(n); this.link(n); this.build(n); return n; }
  /** sheet metal does not shatter: it buckles */
  crumple(o, i, v, p) { const r = this.rng, a = o.e.pieces[i].h, k = a.indexOf(Math.max(...a)), f = [1, 1, 1].map((_, j) => j === k ? r.f(0.72, 0.9) : r.f(0.85, 1)); o.crush = (o.crush || 0) + 1; if (o.crush < 4) { o.sx *= f[0]; o.sy *= f[1]; o.sz *= f[2]; } o.hp[i] = o.e.pieces[i].hp * 1.5; const b = o.body && o.body.linvel(), w = o.body && o.body.angvel(); this.sleepBody(o); this.ensure(o, true); if (o.body && b) { o.body.setLinvel(b, true); o.body.setAngvel(w, true); } this.pose(o); this.g.audio?.hit(o, 40, p || this.center(o)); }
  /** replace piece i of o (or a fragment) by shards */
  shatter(o, i, v, hit, vel, ang) {
    const r = this.rng, fr = o.frag, pc = fr ? null : o.e.pieces[i], K = fr ? fr.K : pc.K, cls = fr ? fr.cls : pc.cls, h = fr ? fr.h : [pc.h[0] * o.sx, pc.h[1] * o.sy, pc.h[2] * o.sz], c0 = fr ? [0, 0, 0] : [pc.c[0] * o.sx, pc.c[1] * o.sy, pc.c[2] * o.sz]; let pat = fr ? fr.pat : K.pat; const Q = this.quat(o); vel ||= o.body ? o.body.linvel() : { x: 0, y: 0, z: 0 }; ang ||= { x: 0, y: 0, z: 0 };
    if (pat === 'plank' && Math.min(h[0], h[1], h[2]) > 0.1) pat = 'block'; if (pat === 'plank' && [...h].sort((a, b) => a - b)[1] > 0.2) pat = 'plate'; const pane = cls === 'pane', set = this.g.pats[pane ? 'shard' : pat], list = set[r.i(0, set.length - 1)];
    const ax = [0, 1, 2], thin = ax.reduce((a, b) => h[b] < h[a] ? b : a), long = ax.filter(a => a !== thin).reduce((a, b) => h[b] > h[a] ? b : a), P = AXQ['' + long + thin], dims = [h[long] * 2, h[thin] * 2, h[3 - long - thin] * 2], qq = qmul(Q, P);
    const lay = fr ? fr.lay : pc.lay > 16 && pc.lay !== 17 ? 0 : pc.lay === 14 || pc.lay === 15 || pc.lay === 9 ? 7 : pc.lay, col = fr ? o.tint : (cls === 'bulb' ? [0.8, 0.79, 0.72] : cls === 'lens' ? [0.66, 0.64, 0.55] : pc.col.map((x, k) => x * (pc.tint ? o.tint[k] * o.tint[k] * 0 + o.tint[k] : 1))), depth = (o.depth || 0) + 1, maxd = Math.max(...dims); let n = 0;
    const cap = this.nFrag > this.maxFrags * 0.9 ? 0.35 : maxd < 0.14 ? 0.5 : 1;
    for (const p of list) { const H = [p.h[0] * dims[0], p.h[1] * dims[1], p.h[2] * dims[2]], big = Math.max(...H); if (big < 0.012 || r.f() > cap) continue; const l = qrot(P, p.c[0] * dims[0], p.c[1] * dims[1], p.c[2] * dims[2]), w = qrot(Q, l[0] + c0[0], l[1] + c0[1], l[2] + c0[2]), x = o.px + w[0], y = o.py + w[1], z = o.pz + w[2]; let hull = null; if (big > 0.06 && !(p.h[1] * dims[1] < 0.004)) { hull = new Float32Array(p.pts.length); for (let k = 0; k < hull.length; k += 3) { hull[k] = p.pts[k] * dims[0]; hull[k + 1] = p.pts[k + 1] * dims[1]; hull[k + 2] = p.pts[k + 2] * dims[2]; } }
      const f = this.fragment({ geo: p.geo, h: H, dims, hull, K, cls, lay, pat: pat === 'glass' ? null : 'block', x, y, z, q: qq, tint: col, aux: lay, burn: o.burn, heat: o.heat, depth, sec: o.sec }); if (!f) continue; n++; const b = f.body; if (!b) continue; const rx = x - (hit ? hit[0] : o.px), ry = y - (hit ? hit[1] : o.py), rz = z - (hit ? hit[2] : o.pz), L = Math.hypot(rx, ry, rz) + 0.06, e = (pane ? 1.6 : 0.9) * r.f(0.4, 1.3);
      b.setLinvel({ x: vel.x + (v ? v[0] * r.f(0.5, 1.1) : 0) + rx / L * e, y: vel.y + (v ? v[1] * r.f(0.5, 1.1) : 0) + ry / L * e + 0.25, z: vel.z + (v ? v[2] * r.f(0.5, 1.1) : 0) + rz / L * e }, true); b.setAngvel({ x: ang.x + r.f(-6, 6), y: ang.y + r.f(-6, 6), z: ang.z + r.f(-6, 6) }, true); }
    const C = [o.px, o.py, o.pz]; const w = qrot(Q, ...c0); this.g.fx?.shards(C[0] + w[0], C[1] + w[1], C[2] + w[2], maxd, cls, col, v); if (fr) { this.g.audio?.smash(o, [cls], C); this.kill(o); } return n;
  }
  /** a panel that broke long before anyone came: shards lie where they fell */
  shatterStill(o) { const r = this.rng, pc = o.e.pieces[0], list = this.g.pats.plate[r.i(0, this.g.pats.plate.length - 1)], sp = r.f(1, 1.6); for (const p of list) { const a = r.f(-0.5, 0.5), q = qmul(this.quat(o), [0, Math.sin(a / 2), 0, Math.cos(a / 2)]), w = qrot(this.quat(o), p.c[0] * 0.595 * sp, 0, p.c[2] * 0.595 * sp); this.fragment({ geo: p.geo, h: [p.h[0] * 0.595, 0.008, p.h[2] * 0.595], dims: [0.595, 0.016, 0.595], hull: null, K: pc.K, cls: 'tile', lay: 16, pat: 'block', x: o.px + w[0], y: 0.009, z: o.pz + w[2], q, tint: [1, 1, 1], aux: 16, sec: o.sec, still: true }); } this.kill(o); }
  fragment(f) {
    if (this.nFrag >= this.maxFrags) this.recycle(40); const o = new Obj(); o.id = this.id++; o.t = 'frag'; o.px = f.x; o.py = f.y; o.pz = f.z;[o.qx, o.qy, o.qz, o.qw] = f.q; [o.sx, o.sy, o.sz] = f.dims; o.frag = { geo: f.geo, h: f.h, hull: f.hull, K: f.K, cls: f.cls, lay: f.lay, pat: f.pat }; o.mass = Math.max(0.006, f.h[0] * f.h[1] * f.h[2] * 8 * 620 * Math.min(2, f.K.w + 0.25)); o.tint = f.tint; o.aux = f.aux; o.burn = f.burn || 0; o.heat = f.heat || 0; o.seed = this.rng.f(); o.dust = 0.3; o.depth = f.depth || 1; o.glow = 0; o.touched = true; o.sec = f.sec || this.g.world.sectorOf(f.x, f.z); o.sec?.objs.add(o); if (o.sec) o.sec.touched = true; this.all.add(o); this.nFrag++; this.link(o); this.build(o); this.frags.push(o); if (!f.still && this.bodies < this.maxBodies * 1.25) this.ensure(o, true); else { o.py = Math.max(0.01, f.h[1]); this.pose(o); } return o;
  }
  recycle(n) { const c = this.g.cam, L = this.frags = this.frags.filter(o => !o.dead); L.sort((a, b) => (Math.hypot(...b.frag.h) * 0.2 + 1 / (1 + Math.hypot(b.px - c.x, b.pz - c.z))) - (Math.hypot(...a.frag.h) * 0.2 + 1 / (1 + Math.hypot(a.px - c.x, a.pz - c.z)))); while (n-- && L.length) this.kill(L.pop()); }

  // ------------------------------------------------------------ per frame
  sync() { // read back awake bodies
    const r = []; for (const o of this.live) { const b = o.body; if (b.isSleeping()) { o.still++; continue; } o.still = 0; const t = b.translation(), q = b.rotation(); o.px = t.x; o.py = t.y; o.pz = t.z; o.qx = q.x; o.qy = q.y; o.qz = q.z; o.qw = q.w; if (t.y < -4 || !isFinite(t.y)) { r.push(o); continue; } this.link(o); this.pose(o); } for (const o of r) this.kill(o);
  }
  manage(px, pz, t) { // who deserves a body
    if (this.queue.length) { let n = 24; const rest = []; for (const o of this.queue) { if (o.dead) continue; if (n > 0 && o.sec?.body) { this.ensure(o, true); n--; } else rest.push(o); } this.queue = rest; }
    if (t < (this.next || 0)) return; this.next = t + 0.2; const R = 15, list = []; for (const o of this.near(px, pz, R)) { if (o.body || o.m || o.fixed) continue; const d = Math.hypot(o.px - px, o.pz - pz); if (o.frag ? d < 1.5 : d < R) list.push([d, o]); } list.sort((a, b) => a[0] - b[0]); let n = 40; for (const [, o] of list) { if (n-- <= 0) break; this.ensure(o, false); }
    for (const o of [...this.live]) { if (o.still < 3) continue; const d = Math.hypot(o.px - px, o.pz - pz); if (o.frag ? (d > 3.2 && o.still > 20) : d > R + 4) { this.sleepBody(o); const s = this.g.world.sectorOf(o.px, o.pz); if (s && s !== o.sec) { o.sec?.objs.delete(o); o.sec = s; s.objs.add(o); } } }
  }
  animate(dt) { for (const o of this.anim || []) { let busy = false; for (let i = 0; i < o.open.length; i++) { const d = o.want[i] - o.open[i]; if (Math.abs(d) > 0.001) { o.open[i] += clamp(d * 6, -2.4, 2.4) * dt; if (Math.abs(o.want[i] - o.open[i]) < 0.004) o.open[i] = o.want[i]; busy = true; } } if (o.dead) { this.anim.delete(o); continue; } if (!o.split || o.open.every(v => v < 0.001)) this.build(o); else this.pose(o); if (!busy) { this.anim.delete(o); if (o.body) { const s = o.body.isSleeping(); this.sleepBody(o); this.ensure(o, !s); } } } }
  toggle(o, i) { const shut = o.want[i] < 0.5; o.want[i] = shut ? 1 : 0; (this.anim ||= new Set()).add(o); this.g.audio?.drawer(o, i, shut); o.touched = true; if (o.sec) o.sec.touched = true; }

  // ------------------------------------------------------------ picking: ray against oriented boxes of pieces
  pick(ox, oy, oz, dx, dy, dz, max) {
    let best = null, bt = max; for (const o of this.near(ox + dx * max / 2, oz + dz * max / 2, max / 2 + 1)) {
      if (o.frag && Math.max(...o.frag.h) < 0.03) continue; const q = qinv(this.quat(o)), a = qrot(q, ox - o.px, oy - o.py, oz - o.pz), d = qrot(q, dx, dy, dz); const test = (c, h, i) => { let t0 = 0, t1 = bt; for (let k = 0; k < 3; k++) { const m = 0.008, n = (c[k] - h[k] - m - a[k]) / d[k], f = (c[k] + h[k] + m - a[k]) / d[k]; t0 = Math.max(t0, Math.min(n, f)); t1 = Math.min(t1, Math.max(n, f)); } if (t0 < t1 && t0 < bt) { bt = t0; best = { o, i, t: t0 }; } };
      if (o.frag) test([0, 0, 0], o.frag.h, -1); else o.e.pieces.forEach((p, i) => { if (!(o.att >> i & 1)) return; const s = [o.sx, o.sy, o.sz], off = p.mover?.k === 'slide' && o.open ? p.mover.d * o.open[i] : 0; test([p.c[0] * s[0], p.c[1] * s[1], (p.c[2] + off) * s[2]], [p.h[0] * s[0], p.h[1] * s[1], p.h[2] * s[2]], i); });
    }
    if (best) { best.x = ox + dx * best.t; best.y = oy + dy * best.t; best.z = oz + dz * best.t; } return best;
  }
  // ------------------------------------------------------------ persistence
  save(o) { const r = { px: o.px, py: o.py, pz: o.pz, qx: o.qx, qy: o.qy, qz: o.qz, qw: o.qw, sx: o.sx, sy: o.sy, sz: o.sz, tint: o.tint, aux: o.aux, burn: o.burn, seed: o.seed, glow: o.glow, on: o.on, dust: o.dust, m: o.m, fixed: o.fixed, full: o.full }; if (o.frag) return { ...r, frag: o.frag, mass: o.mass, depth: o.depth }; return { ...r, t: o.t, v: o.e.v, s: o.s, d: o.d, r0: o.r0, att: o.att, hp: o.hp, open: o.open, hinge: o.hinge, torn: o.torn, part: o.part, lampI: o.lampI }; }
  restore(r, s) { const o = new Obj(); o.id = this.id++; Object.assign(o, r); o.burn = Math.min(1, o.burn); if (r.frag) { o.t = 'frag'; this.nFrag++; this.frags.push(o); } else { o.e = this.g.lib[r.t][r.v]; if (o.open) o.want = o.open.slice(); } o.touched = true; o.sec = s; s.objs.add(o); this.all.add(o); this.link(o); this.build(o); if (o.on && o.e?.pieces.some(p => p.screen)) this.screens.add(o); return o; }
}
