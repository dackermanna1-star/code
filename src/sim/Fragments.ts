import type { Ground } from '../world/Ground';
import { newHit } from '../world/Ground';
import type { VehicleSim } from '../vehicle/VehicleSim';
import type { EventBus } from '../core/events';
import { clamp } from '../core/math';

/** Everything small a crash can shed. Half extents are for a size-1 piece; y is the thin axis. */
export interface FragType { name: string; cap: number; hx: number; hy: number; hz: number; bounce: number; mu: number; drag: number; sound: 'glass' | 'metal' | 'plastic' | null; light: number }
const F = (name: string, cap: number, hx: number, hy: number, hz: number, bounce: number, mu: number, drag: number, sound: FragType['sound'], light: number): FragType => ({ name, cap, hx, hy, hz, bounce, mu, drag, sound, light });
export const FRAGS = [
  F('cube', 2600, 0.0065, 0.0055, 0.0065, 0.34, 0.5, 0.25, 'glass', 0.5), // tempered glass breaks into dice
  F('clump', 260, 0.036, 0.0035, 0.03, 0.12, 0.6, 0.5, 'glass', 0.35), // dice still hanging together
  F('shard', 420, 0.05, 0.003, 0.034, 0.16, 0.5, 0.5, 'glass', 0.35), // annealed or laminated glass, mirror
  F('lens', 360, 0.034, 0.012, 0.026, 0.38, 0.4, 0.5, 'plastic', 0.6), // curved lamp cover
  F('panel', 280, 0.105, 0.016, 0.065, 0.3, 0.42, 1.0, 'plastic', 0.7), // painted bumper skin
  F('chunk', 90, 0.17, 0.034, 0.088, 0.26, 0.45, 0.8, 'plastic', 0.4), // corner of a bumper, ribs on the back
  F('clip', 360, 0.034, 0.01, 0.022, 0.4, 0.42, 0.5, 'plastic', 0.7), // black brackets, ducts, clips
  F('slat', 150, 0.15, 0.008, 0.013, 0.3, 0.4, 0.7, 'plastic', 0.6), // grille bars, trim strips
  F('sheet', 170, 0.1, 0.022, 0.07, 0.2, 0.5, 0.5, 'metal', 0.35), // torn, folded steel
  F('bracket', 150, 0.055, 0.02, 0.026, 0.22, 0.5, 0.15, 'metal', 0.2),
  F('bolt', 220, 0.021, 0.0085, 0.0085, 0.36, 0.4, 0.08, 'metal', 0.25),
  F('spring', 24, 0.13, 0.05, 0.05, 0.35, 0.35, 0.1, 'metal', 0.1),
  F('hose', 48, 0.12, 0.021, 0.055, 0.3, 0.7, 0.3, null, 0.3),
  F('fin', 80, 0.075, 0.012, 0.055, 0.15, 0.55, 0.5, 'metal', 0.4), // radiator core
  F('rubber', 120, 0.08, 0.009, 0.034, 0.42, 0.8, 0.4, null, 0.4),
  F('bowl', 44, 0.062, 0.026, 0.05, 0.36, 0.4, 0.5, 'plastic', 0.5), // chromed lamp reflector
  F('plate', 14, 0.152, 0.003, 0.076, 0.2, 0.45, 1.1, 'metal', 0.6),
  F('stone', 340, 0.024, 0.016, 0.02, 0.24, 0.65, 0.05, null, 0.2), // concrete, brick, asphalt
  F('splinter', 260, 0.085, 0.006, 0.009, 0.25, 0.55, 0.6, null, 0.5),
  F('disc', 28, 0.07, 0.014, 0.07, 0.3, 0.4, 0.05, 'metal', 0.08), // pulley
  F('clod', 340, 0.017, 0.01, 0.014, 0.06, 0.9, 0.1, null, 0.4), // road dirt shaken from the arches
] as const satisfies readonly FragType[];
export type FragName = (typeof FRAGS)[number]['name'];
export const FT = Object.fromEntries(FRAGS.map((f, i) => [f.name, i])) as Record<FragName, number>;
export const FRAG_OFF: number[] = []; let total = 0; for (const f of FRAGS) { FRAG_OFF.push(total); total += f.cap; }
export const FRAG_N = total;
/** Replay log: rows of time, position and rotation while a piece is moving. */
const LOG_ROWS = 40, LOG_W = 8, LOG_DT = 0.055, STEP = 1 / 60;
/** A piece may only come to rest on a side about as thin as its thinnest. */
const FLAT = FRAGS.map(f => Math.min(f.hx, f.hy, f.hz) * 1.35);
const R = Math.random, r2 = (a: number) => (R() - 0.5) * 2 * a;
export interface FragOpts { x: number; y: number; z: number; vx: number; vy: number; vz: number; size?: number; r?: number; g?: number; b?: number; spin?: number; /** keep the piece on this side of a wall */ wall?: Wall | null }
export interface Wall { x: number; z: number; nx: number; nz: number }
export const enum FS { Free, Moving, Resting }

/**
 * Thousands of small pieces without a physics engine: ballistic flight, bounce, tumble, slide, settle flat.
 * Pieces at rest cost nothing until a car drives through them. Fixed slots per type, oldest replaced first.
 */
export class Fragments {
  p = new Float32Array(FRAG_N * 3); pp = new Float32Array(FRAG_N * 3); q = new Float32Array(FRAG_N * 4); pq = new Float32Array(FRAG_N * 4); size = new Float32Array(FRAG_N); col = new Float32Array(FRAG_N * 3); state = new Uint8Array(FRAG_N); born = new Float64Array(FRAG_N);
  /** Slots changed since the renderer last looked. */
  dirty = new Uint8Array(FRAG_N); moving: number[] = []; live = 0; amount = 1; time = 0; alpha = 1;
  log = new Float32Array(FRAG_N * LOG_ROWS * LOG_W); logN = new Uint8Array(FRAG_N);
  /** A sprinkle of glass came to rest here. */
  onSettle: (type: number, x: number, y: number, z: number) => void = () => {};
  private v = new Float32Array(FRAG_N * 3); private w = new Float32Array(FRAG_N * 3); private gh = new Float32Array(FRAG_N); private gn = new Float32Array(FRAG_N * 2); private calm = new Float32Array(FRAG_N); private next = FRAGS.map(() => 0); private walls: (Wall | null)[] = Array.from({ length: FRAG_N }, () => null); private tick = 0; private acc = 0; private hit = newHit(); private pingT = 0; private crunchT = 0; private typeOf = new Uint8Array(FRAG_N);
  constructor(private ground: Ground, private bus: EventBus) { FRAGS.forEach((f, t) => this.typeOf.fill(t, FRAG_OFF[t], FRAG_OFF[t] + f.cap)); }
  clear() { this.state.fill(FS.Free); this.born.fill(0); this.kicked.fill(0); this.dirty.fill(1); this.moving.length = 0; this.live = 0; this.logN.fill(0); this.next.fill(0); this.acc = 0; }
  /** Position between the last two 60 Hz steps, given the position between physics steps. */
  blend(a: number) { return (this.acc + a / 120) / STEP; }
  type(i: number) { return this.typeOf[i]; }
  spawn(name: FragName, o: FragOpts) {
    const t = FT[name], f = FRAGS[t], i = FRAG_OFF[t] + this.next[t], a = i * 3, b = i * 4; this.next[t] = (this.next[t] + 1) % f.cap; if (this.state[i] === FS.Free) this.live++; if (this.state[i] !== FS.Moving) this.moving.push(i);
    this.state[i] = FS.Moving; this.dirty[i] = 1; this.born[i] = this.time; this.logN[i] = 0; this.calm[i] = 0; this.size[i] = o.size ?? 1; this.walls[i] = o.wall ?? null; this.p[a] = this.pp[a] = o.x; this.p[a + 1] = this.pp[a + 1] = o.y; this.p[a + 2] = this.pp[a + 2] = o.z; this.v[a] = o.vx; this.v[a + 1] = o.vy; this.v[a + 2] = o.vz;
    const s = o.spin ?? 14; this.w[a] = r2(s); this.w[a + 1] = r2(s); this.w[a + 2] = r2(s); let x = r2(1), y = r2(1), z = r2(1), w = r2(1); const l = Math.hypot(x, y, z, w) || 1; this.q[b] = this.pq[b] = x / l; this.q[b + 1] = this.pq[b + 1] = y / l; this.q[b + 2] = this.pq[b + 2] = z / l; this.q[b + 3] = this.pq[b + 3] = w / l;
    this.col[a] = o.r ?? 1; this.col[a + 1] = o.g ?? 1; this.col[a + 2] = o.b ?? 1; this.sense(i); this.record(i);
  }
  private sense(i: number) { const a = i * 3, h = this.ground.sample(this.p[a], this.p[a + 1] + 0.35, this.p[a + 2], this.hit); this.gh[i] = h.h + 0.002; this.gn[i * 2] = h.nx; this.gn[i * 2 + 1] = h.nz; }
  private record(i: number) { let n = this.logN[i]; if (n >= LOG_ROWS) n = LOG_ROWS - 1; else this.logN[i] = n + 1; const o = (i * LOG_ROWS + n) * LOG_W, a = i * 3, b = i * 4, L = this.log; L[o] = this.time; L[o + 1] = this.p[a]; L[o + 2] = this.p[a + 1]; L[o + 3] = this.p[a + 2]; L[o + 4] = this.q[b]; L[o + 5] = this.q[b + 1]; L[o + 6] = this.q[b + 2]; L[o + 7] = this.q[b + 3]; }

  /** Called every physics step; runs at 60 Hz. */
  update(dt: number, vehicles: VehicleSim[], fx: number, fz: number) {
    this.time += dt; this.acc += dt; this.pingT -= dt; this.crunchT -= dt; if (this.acc < STEP - 1e-6) return; this.acc -= STEP; this.tick++; if (!this.live) return; if (this.tick % 30 === 0) this.litter();
    const near = vehicles.filter(v => Math.hypot(v.pos.x - fx, v.pos.z - fz) < 90 && (Math.abs(v.speed) > 0.4 || v.lastHitT < 4)); if (this.tick % 2 === 0) for (const v of near) if (this.onLitter(v)) this.sweep(v);
    const M = this.moving; let n = 0; for (let k = 0; k < M.length; k++) { const i = M[k]; if (this.state[i] === FS.Moving && this.step(i, near)) M[n++] = i; } M.length = n;
  }
  private step(i: number, cars: VehicleSim[]) {
    const f = FRAGS[this.typeOf[i]], a = i * 3, b = i * 4, dt = STEP, P = this.p, V = this.v, W = this.w, Q = this.q, s = this.size[i]; for (let k = 0; k < 3; k++) this.pp[a + k] = P[a + k]; for (let k = 0; k < 4; k++) this.pq[b + k] = Q[b + k]; this.dirty[i] = 1;
    const dr = Math.exp(-f.drag * dt); V[a] *= dr; V[a + 1] = V[a + 1] * dr - 9.81 * dt; V[a + 2] *= dr; P[a] += V[a] * dt; P[a + 1] += V[a + 1] * dt; P[a + 2] += V[a + 2] * dt;
    // tumble
    { const x = Q[b], y = Q[b + 1], z = Q[b + 2], w = Q[b + 3], h = dt * 0.5, wx = W[a] * h, wy = W[a + 1] * h, wz = W[a + 2] * h, nx = x + wx * w + wy * z - wz * y, ny = y + wy * w + wz * x - wx * z, nz = z + wz * w + wx * y - wy * x, nw = w - wx * x - wy * y - wz * z, l = 1 / Math.hypot(nx, ny, nz, nw); Q[b] = nx * l; Q[b + 1] = ny * l; Q[b + 2] = nz * l; Q[b + 3] = nw * l; }
    const wall = this.walls[i]; if (wall) { const dx = P[a] - wall.x, dz = P[a + 2] - wall.z, d = dx * wall.nx + dz * wall.nz; if (d < 0.02 && dx * dx + dz * dz < 34) { P[a] += wall.nx * (0.02 - d); P[a + 2] += wall.nz * (0.02 - d); const vn = V[a] * wall.nx + V[a + 2] * wall.nz; if (vn < 0) { V[a] -= vn * wall.nx * 1.3; V[a + 2] -= vn * wall.nz * 1.3; } } }
    if (this.time - this.born[i] > 0.12) for (const c of cars) this.carHit(i, c);
    if ((this.tick + i) % 4 === 0) this.sense(i);
    const x = Q[b], y = Q[b + 1], z = Q[b + 2], w = Q[b + 3], ux = 2 * (x * y + w * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z - w * x), he = (Math.abs(ux) * f.hx + Math.abs(uy) * f.hy + Math.abs(uz) * f.hz) * s, g = this.gh[i], gx = this.gn[i * 2], gz = this.gn[i * 2 + 1];
    if (P[a + 1] - he < g) {
      const vy = V[a + 1]; P[a + 1] = g + he; const sp = Math.hypot(V[a], V[a + 2]);
      if (vy < -0.55) { V[a + 1] = -vy * f.bounce * (0.75 + R() * 0.5); const loss = Math.min(1, (f.mu * (1 + f.bounce) * -vy) / (sp + 1e-3)); const k = 1 - loss * 0.8; V[a] = V[a] * k + r2(-vy * 0.1); V[a + 2] = V[a + 2] * k + r2(-vy * 0.1); const roll = 0.45 / Math.max(he, 0.012); W[a] = W[a] * 0.5 + clamp(V[a + 2] * roll, -34, 34) * 0.6 + r2(3); W[a + 1] = W[a + 1] * 0.6 + r2(5); W[a + 2] = W[a + 2] * 0.5 - clamp(V[a] * roll, -34, 34) * 0.6 + r2(3); if (f.sound && vy < -1.4 && this.pingT <= 0 && s * f.hx > 0.006) { this.pingT = 0.035 + R() * 0.06; this.bus.emit('ping', { pos: { x: P[a], y: P[a + 1], z: P[a + 2] }, kind: f.sound, speed: -vy }); } }
      else {
        V[a + 1] = 0; const dv = f.mu * 9.81 * dt, k = sp > dv ? 1 - dv / sp : 0; V[a] *= k; V[a + 2] *= k; // slide, then lie down on the flattest side
        const lim = FLAT[this.typeOf[i]], ax = f.hx <= lim ? Math.abs(ux) : -1, ay = f.hy <= lim ? Math.abs(uy) : -1, az = f.hz <= lim ? Math.abs(uz) : -1; let wx: number, wy: number, wz: number, rest: number;
        if (ay >= ax && ay >= az) { const g1 = uy < 0 ? -1 : 1; wx = 2 * (x * y - w * z) * g1; wy = (1 - 2 * (x * x + z * z)) * g1; wz = 2 * (y * z + w * x) * g1; rest = f.hy; } else if (ax >= az) { const g1 = ux < 0 ? -1 : 1; wx = (1 - 2 * (y * y + z * z)) * g1; wy = 2 * (x * y + w * z) * g1; wz = 2 * (x * z - w * y) * g1; rest = f.hx; } else { const g1 = uz < 0 ? -1 : 1; wx = 2 * (x * z + w * y) * g1; wy = 2 * (y * z - w * x) * g1; wz = (1 - 2 * (x * x + y * y)) * g1; rest = f.hz; }
        const ny = Math.sqrt(Math.max(0, 1 - gx * gx - gz * gz)), cx = wy * gz - wz * ny, cy = wz * gx - wx * gz, cz = wx * ny - wy * gx, flat = Math.hypot(cx, cy, cz), kd = 0.8;
        W[a] = W[a] * kd + cx * 5.5; W[a + 1] = W[a + 1] * kd * 0.95 + cy * 5.5; W[a + 2] = W[a + 2] * kd + cz * 5.5; this.calm[i] += dt;
        if ((sp < 0.12 && flat < 0.05) || (this.calm[i] > 1.4 && sp < 0.4)) { if (flat > 0.002) { const an = Math.asin(Math.min(1, flat)), h = an * 0.5, si = Math.sin(h) / flat, ex = cx * si, ey = cy * si, ez = cz * si, ew = Math.cos(h); Q[b] = ew * x + ex * w + ey * z - ez * y; Q[b + 1] = ew * y - ex * z + ey * w + ez * x; Q[b + 2] = ew * z + ex * y - ey * x + ez * w; Q[b + 3] = ew * w - ex * x - ey * y - ez * z; } this.sense(i); P[a + 1] = this.gh[i] + rest * s; V[a] = V[a + 1] = V[a + 2] = 0; this.state[i] = FS.Resting; for (let k2 = 0; k2 < 3; k2++) this.pp[a + k2] = P[a + k2]; for (let k2 = 0; k2 < 4; k2++) this.pq[b + k2] = Q[b + k2]; this.record(i); this.onSettle(this.typeOf[i], P[a], this.gh[i], P[a + 2]); return false; }
      }
    } else if (P[a + 1] < g - 30 || this.time - this.born[i] > 14) { this.state[i] = FS.Free; this.live--; return false; }
    if (this.time - this.log[(i * LOG_ROWS + this.logN[i] - 1) * LOG_W] >= LOG_DT) this.record(i); return true;
  }
  /** Pieces bounce off bodywork instead of passing through it. */
  private carHit(i: number, c: VehicleSim) {
    const a = i * 3, P = this.p, dx = P[a] - c.pos.x, dy = P[a + 1] - c.pos.y, dz = P[a + 2] - c.pos.z; if (dx * dx + dz * dz > 12) return; const d = c.spec.dims, lx = dx * c.left.x + dy * c.left.y + dz * c.left.z, ly = dx * c.up.x + dy * c.up.y + dz * c.up.z, lz = dx * c.fwd.x + dy * c.fwd.y + dz * c.fwd.z, top = lz < d.WB * 0.3 && lz > -d.WB * 0.45 ? d.belt : d.hood; if (ly < 0.2 || ly > top) return;
    const zf = c.crush.zf - c.crush.avg('front'), zr = c.crush.zr + c.crush.avg('rear'), hw = d.W / 2 - 0.03; if (Math.abs(lx) > hw || lz > zf || lz < zr) return; const ex = hw - Math.abs(lx), ey = top - ly, ez = Math.min(zf - lz, lz - zr); let n = c.left, s = Math.sign(lx) || 1, e = ex; if (ey < e && ey < 0.3) { n = c.up; s = 1; e = ey; } if (ez < e) { n = c.fwd; s = lz > (zf + zr) / 2 ? 1 : -1; e = ez; }
    P[a] += n.x * s * e; P[a + 1] += n.y * s * e; P[a + 2] += n.z * s * e; const V = this.v, rx = V[a] - c.vel.x, ry = V[a + 1] - c.vel.y, rz = V[a + 2] - c.vel.z, vn = (rx * n.x + ry * n.y + rz * n.z) * s; if (vn < 0) { V[a] -= n.x * s * vn * 1.3; V[a + 1] -= n.y * s * vn * 1.3; V[a + 2] -= n.z * s * vn * 1.3; }
  }
  /** A moving car scatters what lies under its wheels and drags light pieces along in its wake. */
  private sweep(c: VehicleSim) {
    const S = Math.abs(c.speed); if (S < 1.2 || c.dormant) return; const P = this.p, d = c.spec.dims, tw = d.tireW / 2 + 0.03, px = c.pos.x, pz = c.pos.z, reach = d.L / 2 + 0.6, dt = STEP * 2, len = Math.max(0.16, S * dt * 0.6); let crunch = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < FRAG_N; i++) {
      if (this.state[i] !== FS.Resting) continue; const a = i * 3, dx = P[a] - px, dz = P[a + 2] - pz; if (dx > reach || dx < -reach || dz > reach || dz < -reach || Math.abs(P[a + 1] - c.pos.y) > 1) continue; const lx = dx * c.left.x + dz * c.left.z, lz = dx * c.fwd.x + dz * c.fwd.z, f = FRAGS[this.typeOf[i]]; if (Math.abs(lx) > d.W / 2 + 0.1) continue; let k = 0;
      for (const w of c.wheels) if (w.contact && Math.abs(lx - w.x) < tw && Math.abs(lz - w.z) < len) { k = 1; break; }
      if (k) { if (f.sound === 'glass' || f.sound === 'plastic') { crunch++; cx = P[a]; cy = P[a + 1]; cz = P[a + 2]; } if (R() < 0.45) continue; } // most glass is simply pressed into the road
      else if (S < 11 || R() > (S - 10) * 0.012 * f.light * dt * 60) continue;
      this.wake(i); const q = k ? 0.12 + R() * 0.4 : 0.1 + R() * 0.22, up = k ? 0.4 + R() * Math.min(2.6, S * 0.17) : 0.3 + R() * 0.9, side = r2(k ? 0.6 + S * 0.09 : 0.5 + S * 0.03); this.v[a] = c.vel.x * q + c.left.x * side; this.v[a + 1] = up; this.v[a + 2] = c.vel.z * q + c.left.z * side; for (let e = 0; e < 3; e++) this.w[a + e] = r2(20);
    }
    if (crunch && this.crunchT <= 0) { this.crunchT = 0.09; this.bus.emit('crunch', { pos: { x: cx, y: cy, z: cz }, amount: Math.min(1, crunch / 9), speed: S }); }
  }
  private wake(i: number) { this.state[i] = FS.Moving; this.moving.push(i); this.calm[i] = 0; this.walls[i] = null; this.logN[i] = 0; this.record(i); this.born[i] = Math.min(this.born[i], this.time - 0.2); this.kicked[i] = this.time; }
  /** 8 m squares that contain anything, so traffic elsewhere is never tested against the debris. */
  private hot = new Set<number>(); private cellOf(x: number, z: number) { return Math.floor(x / 8) * 4096 + Math.floor(z / 8); }
  private litter() { this.hot.clear(); for (let i = 0; i < FRAG_N; i++) if (this.state[i] !== FS.Free) this.hot.add(this.cellOf(this.p[i * 3], this.p[i * 3 + 2])); }
  private onLitter(c: VehicleSim) { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.hot.has(this.cellOf(c.pos.x + a * 8, c.pos.z + b * 8))) return true; return false; }
  private kicked = new Float64Array(FRAG_N);
  /** Pose at an earlier moment, for replays. Returns false if the piece did not exist yet. */
  poseAt(i: number, t: number, p: Float32Array, q: Float32Array) {
    if (this.state[i] === FS.Free || t < this.born[i]) return false; const n = this.logN[i], L = this.log, o = i * LOG_ROWS * LOG_W; let a = 0; if (t > L[o]) { let hi = n - 1; while (hi - a > 1) { const m = (a + hi) >> 1; if (L[o + m * LOG_W] <= t) a = m; else hi = m; } } const u = o + a * LOG_W, v = o + Math.min(a + 1, n - 1) * LOG_W, k = clamp((t - L[u]) / (L[v] - L[u] || 1), 0, 1);
    for (let e = 0; e < 3; e++) p[e] = L[u + 1 + e] + (L[v + 1 + e] - L[u + 1 + e]) * k; let dot = 0; for (let e = 0; e < 4; e++) dot += L[u + 4 + e] * L[v + 4 + e]; const sg = dot < 0 ? -1 : 1; let l = 0; for (let e = 0; e < 4; e++) { q[e] = L[u + 4 + e] * (1 - k) + L[v + 4 + e] * sg * k; l += q[e] * q[e]; } l = 1 / Math.sqrt(l || 1); for (let e = 0; e < 4; e++) q[e] *= l; return true;
  }
  /** True if this piece moved at or after t, so a replay has to pose it. */
  movedSince(i: number, t: number) { return this.state[i] !== FS.Free && (this.born[i] >= t || this.kicked[i] >= t || this.state[i] === FS.Moving || this.log[(i * LOG_ROWS + this.logN[i] - 1) * LOG_W] >= t); }
}
