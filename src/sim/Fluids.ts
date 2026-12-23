import { Vector3 } from 'three';
import type { Ground } from '../world/Ground';
import { newHit } from '../world/Ground';
import type { VehicleSim } from '../vehicle/VehicleSim';
import type { EventBus } from '../core/events';
import { clamp, saturate } from '../core/math';

/** Three families are enough to look right: dark oils, bright coolant, and thin clear liquids (fuel, washer, water). */
export const enum Fl { Oil, Coolant, Thin }
/** What a mark on the road looks like. Mirrored in SpillMap's shader. */
export const enum Mark { Blob, Splat, Tread, Dust }
/** Floats per mark: x z y rot | halfW halfL born grow | oil coolant thin shape.seed | glass dirt - expiry */
export const MARK_W = 16;
export const MAX_MARKS = 5200, MAX_CELLS = 3400;
export const CELL = 0.11;
const AREA = CELL * CELL, R = Math.random, r2 = (a: number) => (R() - 0.5) * 2 * a;
/** Film depth (m) each fluid holds against the asphalt before it runs, and how much of the excess moves per tick. */
const HOLD = [0.0021, 0.0012, 0.0010], RUN = [0.3, 0.6, 0.68];
const NB: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 0.7], [1, -1, 0.7], [-1, 1, 0.7], [-1, -1, 0.7]];
/** Kept below 2^30 so the maps use fast integer keys. */
const key = (a: number, b: number) => (a + 10000) * 20000 + (b + 10000);
/** The pool update is spread over this many slices. */
const SLICES = 4;

/** A falling drop, announced so the renderer can show it on its way down. */
export interface Drop { kind: Fl; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number }
export interface Spring { x: number; y: number; z: number; kind: Fl; rate: number; left: number; spread: number }
interface Tank { seen: [number, number, number, number]; acc: [number, number, number, number]; leak: [number, number, number, number]; wheels: { x: number; z: number; l: [number, number, number]; d: number; on: boolean }[]; t: number }
/** Litres on board. Order: oil, coolant, fuel, washer. Fuel is capped well below a real tank so a puddle stays a puddle. */
const LITRES = [5, 8, 16, 3], KIND = [Fl.Oil, Fl.Coolant, Fl.Thin, Fl.Thin];

/**
 * Everything wet that ends up on the road. Still fluid lives in a sparse height field that runs downhill, fills the gutter and
 * stops at the kerb; everything that lands while moving becomes a permanent mark. Knows nothing about rendering.
 */
export class Fluids {
  marks = new Float32Array(MAX_MARKS * MARK_W); head = 0; count = 0;
  cellMarks = new Float32Array(MAX_CELLS * MARK_W); cellTop = 0;
  /** Bumped when the renderer has something new to draw. */
  version = 0; /** Marks are still growing until this moment. */ growing = 0; markLo = MAX_MARKS; markHi = -1; cellLo = MAX_CELLS; cellHi = -1;
  onDrop: (d: Drop) => void = () => {}; time = 0; /** 0..1 rain, washes thin fluids away */ rain = 0; amount = 1;
  springs: Spring[] = [];
  private map = new Map<number, number>(); private cx = new Int32Array(MAX_CELLS); private cz = new Int32Array(MAX_CELLS); private gy = new Float32Array(MAX_CELLS); private vol = new Float32Array(MAX_CELLS * 3); private shown = new Float32Array(MAX_CELLS * 3); private awake = new Uint8Array(MAX_CELLS); private used = new Uint8Array(MAX_CELLS); private free: number[] = [];
  private gCache = new Map<number, number>(); private hit = newHit(); private tanks = new WeakMap<VehicleSim, Tank>(); private share = new Float32Array(8); private slice = 0; private flowT = 0; private slowT = 0; private leakT = 0; private W = new Vector3();
  constructor(private ground: Ground, bus: EventBus) {
    ground.slickAt = (x, y, z) => this.slick(x, y, z);
    bus.on('propBreak', e => { if (e.type === 'hydrant') this.springs.push({ x: e.pos.x, y: e.pos.y - 0.2, z: e.pos.z, kind: Fl.Thin, rate: 0.75, left: 18, spread: 0.55 }); else if (e.type === 'gasPump') this.springs.push({ x: e.pos.x, y: e.pos.y - 0.5, z: e.pos.z, kind: Fl.Thin, rate: 0.35, left: 9, spread: 0.2 }); });
  }
  clear() {
    this.marks.fill(0); this.cellMarks.fill(0); this.head = this.count = this.cellTop = 0; this.map.clear(); this.gCache.clear(); this.used.fill(0); this.awake.fill(0); this.vol.fill(0); this.shown.fill(0); this.free.length = 0; this.springs.length = 0; this.tanks = new WeakMap(); this.growing = 0;
    this.markLo = 0; this.markHi = MAX_MARKS - 1; this.cellLo = 0; this.cellHi = MAX_CELLS - 1; this.version++;
  }
  /** Litres currently lying in pools, per kind. */
  pooled() { const o = [0, 0, 0]; for (let i = 0; i < this.cellTop; i++) if (this.used[i]) for (let k = 0; k < 3; k++) o[k] += this.vol[i * 3 + k] * AREA * 1000; return o; }
  get cells() { return this.map.size; }
  /** Weighted centre of the pools, used by tests and the camera. */
  centre() { let x = 0, y = 0, z = 0, w = 0; for (let i = 0; i < this.cellTop; i++) if (this.used[i]) { const v = this.vol[i * 3] + this.vol[i * 3 + 1] + this.vol[i * 3 + 2]; x += (this.cx[i] + 0.5) * CELL * v; z += (this.cz[i] + 0.5) * CELL * v; y += this.gy[i] * v; w += v; } return w ? { x: x / w, y: y / w, z: z / w } : null; }

  // ------------------------------------------------------------------ marks
  /** Lay one permanent mark. */
  mark(shape: Mark, x: number, y: number, z: number, rot: number, w: number, l: number, o: { oil?: number; coolant?: number; thin?: number; glass?: number; dirt?: number; at?: number; grow?: number; life?: number }) {
    const i = this.head, q = i * MARK_W, M = this.marks, t = o.at ?? this.time; this.head = (i + 1) % MAX_MARKS; this.count = Math.max(this.count, i + 1);
    M[q] = x; M[q + 1] = z; M[q + 2] = y; M[q + 3] = rot; M[q + 4] = w; M[q + 5] = l; M[q + 6] = t; M[q + 7] = o.grow ?? 0.1; M[q + 8] = o.oil ?? 0; M[q + 9] = o.coolant ?? 0; M[q + 10] = o.thin ?? 0; M[q + 11] = shape + R() * 0.98; M[q + 12] = o.glass ?? 0; M[q + 13] = o.dirt ?? 0; M[q + 14] = 0; M[q + 15] = o.life ? t + o.life : 0;
    this.markLo = Math.min(this.markLo, i); this.markHi = Math.max(this.markHi, i); this.growing = Math.max(this.growing, t + M[q + 7] + 0.05); this.version++;
  }
  /** Throw a drop of `ml` millilitres; it marks the road where the arc comes down. */
  squirt(kind: Fl, x: number, y: number, z: number, vx: number, vy: number, vz: number, ml: number, show = true) {
    let t = 0, px = x, py = y, pz = z; const dt = 0.03; for (; t < 2.4; t += dt) { px = x + vx * t; pz = z + vz * t; py = y + vy * t - 4.905 * t * t; const h = this.ground.sample(px, py + 0.4, pz, this.hit).h; if (py <= h) { py = h; break; } } if (t >= 2.4) return;
    const hv = Math.hypot(vx, vz), r = clamp(Math.sqrt((ml * 1e-6) / (Math.PI * 0.0011)), 0.02, 0.2); if (show) this.onDrop({ kind, x, y, z, vx, vy, vz, t, size: clamp(0.012 + ml * 0.0011, 0.014, 0.04) });
    this.drop(kind, px, py, pz, vx, vz, hv, r, this.time + t);
  }
  private drop(kind: Fl, x: number, y: number, z: number, vx: number, vz: number, hv: number, r: number, at: number) {
    const c = [0, 0, 0]; c[kind] = 1.05; const big = r > 0.055 && R() < 0.5; // big drops burst into a crown of satellites
    this.mark(big ? Mark.Splat : Mark.Blob, x, y, z, hv > 0.4 ? Math.atan2(vx, vz) : R() * 6.28, r * (big ? 2.5 : 1.55), r * (big ? 2.5 : 1.55) * (1 + Math.min(hv, 16) * 0.11), { oil: c[0], coolant: c[1], thin: c[2], at, grow: 0.12, life: kind === Fl.Thin ? 150 + R() * 60 : 0 });
  }

  // ------------------------------------------------------------------ pools
  private heightOf(a: number, b: number, y: number) {
    const k = key(a, b); let h = this.gCache.get(k); if (h !== undefined && Math.abs(h - y) < 1.5) return h; const x = (a + 0.5) * CELL, z = (b + 0.5) * CELL, s = this.ground.sample(x, y + 0.3, z, this.hit); h = s.h - (s.deck < 0 ? this.ground.crown(x, z) : 0) + (R() - 0.5) * 0.0032; // aggregate texture makes the edge wander
    if (this.gCache.size > 40000) this.gCache.clear(); this.gCache.set(k, h); return h;
  }
  private cell(a: number, b: number, y: number) {
    const k = key(a, b); let i = this.map.get(k); if (i !== undefined) return Math.abs(this.gy[i] - y) < 1.5 ? i : -1; i = this.free.pop(); if (i === undefined) { if (this.cellTop >= MAX_CELLS) return -1; i = this.cellTop++; }
    this.map.set(k, i); this.used[i] = 1; this.cx[i] = a; this.cz[i] = b; this.gy[i] = this.heightOf(a, b, y); for (let q = 0; q < 3; q++) this.vol[i * 3 + q] = this.shown[i * 3 + q] = 0;
    const m = i * MARK_W, M = this.cellMarks; M[m] = (a + 0.5) * CELL + r2(0.03); M[m + 1] = (b + 0.5) * CELL + r2(0.03); M[m + 2] = this.gy[i]; M[m + 3] = R() * 6.28; M[m + 4] = M[m + 5] = 0.2 + R() * 0.045; M[m + 6] = this.time; M[m + 7] = 0.9; M[m + 8] = M[m + 9] = M[m + 10] = 0; M[m + 11] = Mark.Blob + R() * 0.98; M[m + 12] = M[m + 13] = M[m + 14] = M[m + 15] = 0; return i;
  }
  /** Add litres to the pool under a point. */
  pour(kind: Fl, x: number, y: number, z: number, litres: number) { const i = this.cell(Math.floor(x / CELL), Math.floor(z / CELL), y); if (i < 0) return; this.vol[i * 3 + kind] += (litres * 0.001) / AREA; this.awake[i] = 1; }
  private release(i: number) { this.map.delete(key(this.cx[i], this.cz[i])); this.used[i] = 0; this.awake[i] = 0; this.free.push(i); const m = i * MARK_W; for (let q = 0; q < MARK_W; q++) this.cellMarks[m + q] = 0; this.touch(i); }
  private touch(i: number) { this.cellLo = Math.min(this.cellLo, i); this.cellHi = Math.max(this.cellHi, i); this.version++; }
  private show(i: number) {
    const o = i * 3, V = this.vol, D = V[o] + V[o + 1] + V[o + 2]; if (D <= 0) return; let far = false; const hold = (HOLD[0] * V[o] + HOLD[1] * V[o + 1] + HOLD[2] * V[o + 2]) / D, w = 0.62 * Math.sqrt(saturate(D / (hold * 0.9)));
    for (let k = 0; k < 3; k++) { const s = (V[o + k] / D) * w; if (Math.abs(s - this.shown[o + k]) > 0.025) far = true; } if (!far) return; for (let k = 0; k < 3; k++) this.cellMarks[i * MARK_W + 8 + k] = this.shown[o + k] = (V[o + k] / D) * w; this.touch(i);
  }
  /** One relaxation pass: every wet cell pushes what it cannot hold towards lower neighbours. */
  private flow() {
    const V = this.vol, d = this.share, top = this.cellTop; this.slice = (this.slice + 1) % SLICES;
    for (let i = this.slice; i < top; i += SLICES) {
      if (!this.awake[i]) continue; const o = i * 3, D = V[o] + V[o + 1] + V[o + 2]; if (D <= 0) { this.awake[i] = 0; continue; }
      const f0 = V[o] / D, f1 = V[o + 1] / D, f2 = V[o + 2] / D, hold = HOLD[0] * f0 + HOLD[1] * f1 + HOLD[2] * f2, spare = D - hold; if (spare < 3e-5) { this.awake[i] = 0; this.show(i); continue; }
      const s = this.gy[i] + D, a = this.cx[i], b = this.cz[i]; let sum = 0, mx = 0;
      for (let n = 0; n < 8; n++) { const q = NB[n], j = this.map.get(key(a + q[0], b + q[1])); let h: number; if (j !== undefined) { const p = j * 3; h = this.gy[j] + V[p] + V[p + 1] + V[p + 2]; } else h = this.heightOf(a + q[0], b + q[1], this.gy[i]) + 0.0004; const e = (s - h) * q[2]; d[n] = e > 0 ? e * e : 0; sum += d[n]; if (e > mx) mx = e; }
      if (sum <= 0) { this.awake[i] = 0; this.show(i); continue; } const mv = Math.min(spare, mx * 0.5) * (RUN[0] * f0 + RUN[1] * f1 + RUN[2] * f2); let gone = 0;
      for (let n = 0; n < 8; n++) { const w = (mv * d[n]) / sum; if (w < 4e-6) continue; const q = NB[n], known = this.map.has(key(a + q[0], b + q[1])); if (!known && w < 4.5e-5) continue; const g = this.heightOf(a + q[0], b + q[1], this.gy[i]); if (g < this.gy[i] - 0.5) { gone += w; continue; } const j = this.cell(a + q[0], b + q[1], this.gy[i]); if (j < 0) continue; const p = j * 3; V[p] += w * f0; V[p + 1] += w * f1; V[p + 2] += w * f2; this.awake[j] = 1; gone += w; }
      if (gone < 1e-6) { this.awake[i] = 0; this.show(i); continue; } const k = 1 - gone / D; V[o] *= k; V[o + 1] *= k; V[o + 2] *= k; this.show(i);
    }
  }
  /** Fraction of tyre grip lost at a point. */
  slick(x: number, y: number, z: number) {
    if (!this.map.size) return 0; const i = this.map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (i === undefined || Math.abs(this.gy[i] - y) > 1.2) return 0;
    const o = i * 3, V = this.vol, D = V[o] + V[o + 1] + V[o + 2]; return D < 1e-4 ? 0 : (saturate(D / 0.0009) * (0.62 * V[o] + 0.34 * V[o + 1] + 0.24 * V[o + 2])) / D;
  }

  // ------------------------------------------------------------------ vehicles
  private tank(v: VehicleSim) { let t = this.tanks.get(v); if (!t) { const L = v.dmg.levels; t = { seen: [L.oil, v.dmg.coolant, L.fuel, L.washer], acc: [0, 0, 0, 0], leak: [0, 0, 0, 0], wheels: v.wheels.map(() => ({ x: 0, z: 0, l: [0, 0, 0], d: 0, on: false })), t: 0 }; this.tanks.set(v, t); } return t; }
  /** Where each reservoir sits, in car space, following the crushed nose. */
  private source(v: VehicleSim, k: number, out: Vector3) { const d = v.spec.dims, zf = v.crush.zf - v.crush.avg('front'); if (k === 0) v.toWorld(-0.12, d.clear + 0.02, Math.min(d.WB / 2 - 0.1, zf - 0.55), out); else if (k === 1) v.toWorld(0.22, d.clear + 0.08, zf - 0.35, out); else if (k === 2) v.toWorld(0.36, d.clear + 0.05, -d.WB / 2 + 0.12, out); else v.toWorld(-d.W / 2 + 0.34, d.clear + 0.14, Math.min(d.WB / 2 + 0.42, zf - 0.2), out); }
  private leaks(v: VehicleSim, dt: number) {
    const D = v.dmg, T = this.tank(v), L = D.levels; if (v.dormant) D.drain(dt, 0); const now = [L.oil, D.coolant, L.fuel, L.washer], sev = [D.oil, D.leak / 0.09, D.fuelLeak, D.washer], sp = v.vel.length(), W = this.W;
    for (let k = 0; k < 4; k++) {
      if (now[k] > T.seen[k] + 0.02) { T.seen[k] = now[k]; T.leak[k] = 0; T.acc[k] = 0; continue; } // repaired
      const kind = KIND[k], fresh = sev[k] - T.leak[k]; let lost = Math.max(0, T.seen[k] - now[k]) * LITRES[k]; T.seen[k] = now[k]; T.leak[k] = Math.max(T.leak[k], sev[k]);
      if (fresh > 0.05 && now[k] > 0.05) { // the reservoir just split: it sprays before it drips
        this.source(v, k, W); const n = Math.round((8 + fresh * 34) * this.amount), out = Math.min(sp, 14); for (let i = 0; i < n; i++) { const a = R() * 6.28, s = 0.5 + R() * R() * (2.6 + out * 0.34), c = 0.25 + R() * 0.7; this.squirt(kind, W.x + r2(0.25), W.y + 0.12 + R() * 0.25, W.z + r2(0.25), v.vel.x * c + Math.cos(a) * s, 0.4 + R() * (1.2 + out * 0.17), v.vel.z * c + Math.sin(a) * s, 2 + R() * R() * 22, i % 2 === 0); } lost += 0.12 * n * 0.05;
      }
      if (lost <= 0) continue; T.acc[k] += lost * 1000; this.source(v, k, W); const rate = (lost * 1000) / dt;
      if (sp < 1.6) { const g = this.ground.sample(W.x, W.y + 0.4, W.z, this.hit).h, n = 3; for (let i = 0; i < n; i++) this.pour(kind, W.x + r2(0.09), g, W.z + r2(0.09), T.acc[k] / 1000 / n); T.acc[k] = 0; if (R() < dt * 14) this.onDrop({ kind, x: W.x + r2(0.05), y: W.y, z: W.z + r2(0.05), vx: v.vel.x, vy: 0, vz: v.vel.z, t: Math.sqrt(Math.max(0.01, (W.y - g) / 4.905)), size: 0.016 }); }
      else { const ml = Math.max(4 + R() * 6, rate / 26); let n = 0; while (T.acc[k] > ml && n++ < 4) { T.acc[k] -= ml; this.squirt(kind, W.x + r2(0.08) - v.vel.x * dt * R(), W.y, W.z + r2(0.08) - v.vel.z * dt * R(), v.vel.x * 0.92 + r2(0.4), 0, v.vel.z * 0.92 + r2(0.4), ml * (0.5 + R()), n === 1); } }
    }
  }
  /** Tyres pick fluid up in a pool and print it down the road. */
  private tracks(v: VehicleSim) {
    const T = this.tank(v), rot = Math.atan2(v.vel.x, v.vel.z), tw = v.spec.dims.tireW;
    v.wheels.forEach((w, n) => {
      const q = T.wheels[n], dx = w.wx - q.x, dz = w.wz - q.z, step = Math.hypot(dx, dz); if (!w.contact || v.dmg.wheels[n].off || step > 6) { q.x = w.wx; q.z = w.wz; q.on = false; return; } if (step < 0.05) return;
      const s = Math.max(1, Math.ceil(step / 0.07)), i0 = this.map.size; for (let k = 1; k <= s; k++) {
        const x = q.x + (dx * k) / s, z = q.z + (dz * k) / s; let inside = false; if (i0) for (const off of [-0.3, 0.3]) { const i = this.map.get(key(Math.floor((x + v.left.x * tw * off) / CELL), Math.floor((z + v.left.z * tw * off) / CELL))); if (i === undefined || Math.abs(this.gy[i] - w.wy) > 1) continue; const o = i * 3, D = this.vol[o] + this.vol[o + 1] + this.vol[o + 2]; if (D < 2e-4) continue; inside = true; for (let c = 0; c < 3; c++) { q.l[c] = Math.min(1, q.l[c] + (this.vol[o + c] / D) * 0.2); this.vol[o + c] *= 0.985; } this.show(i); }
        const L = q.l[0] + q.l[1] + q.l[2]; if (L < 0.05) { q.l[0] = q.l[1] = q.l[2] = 0; continue; } q.d += step / s; if (!inside && q.d > 0.19) { q.d = 0; const h = this.ground.sample(x, w.wy + 0.4, z, this.hit).h, wear = 0.85 + R() * 0.3; this.mark(Mark.Tread, x, h, z, rot, tw * 0.52, 0.215, { oil: q.l[0] * wear, coolant: q.l[1] * wear, thin: q.l[2] * wear, grow: 0.02, life: q.l[2] > L * 0.6 ? 70 : 0 }); } const e = Math.exp(-(step / s) / 5.5); for (let c = 0; c < 3; c++) q.l[c] *= e;
      } q.x = w.wx; q.z = w.wz;
    });
  }

  update(dt: number, vehicles: VehicleSim[], fx: number, fz: number) {
    this.time += dt; this.leakT += dt; this.flowT += dt; this.slowT += dt;
    if (this.leakT >= 1 / 30 - 1e-6) {
      const h = this.leakT; this.leakT = 0; for (const v of vehicles) { if (Math.hypot(v.pos.x - fx, v.pos.z - fz) > 110) continue; const D = v.dmg; if (D.leak > 0 || D.oil > 0 || D.fuelLeak > 0 || D.washer > 0) this.leaks(v, h); if (!v.dormant && (this.map.size || this.tanks.has(v))) this.tracks(v); }
      for (let i = this.springs.length - 1; i >= 0; i--) { const s = this.springs[i], q = Math.min(s.left, s.rate * h); s.left -= q; if (s.left <= 0) { this.springs.splice(i, 1); continue; } const a = R() * 6.28, r = Math.sqrt(R()) * s.spread, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; this.pour(s.kind, x, this.ground.sample(x, s.y + 0.5, z, this.hit).h, z, q); if (s.spread > 0.4 && R() < 0.35) { const b = R() * 6.28, d = 0.6 + R() * 2.6; this.drop(s.kind, s.x + Math.cos(b) * d, this.ground.sample(s.x + Math.cos(b) * d, s.y + 0.6, s.z + Math.sin(b) * d, this.hit).h, s.z + Math.sin(b) * d, 0, 0, 0, 0.03 + R() * 0.07, this.time); } }
    }
    if (this.flowT >= 0.1 / SLICES) { this.flowT = 0; if (this.map.size) this.flow(); }
    if (this.slowT >= 1) { // evaporation, wash-off and housekeeping
      const h = this.slowT; this.slowT = 0; const e = Math.exp(-h / 210), wash = Math.exp(-h * this.rain * 0.012); for (let i = 0; i < this.cellTop; i++) { if (!this.used[i]) continue; const o = i * 3; this.vol[o + 2] *= this.rain > 0.2 ? wash : e; this.vol[o + 1] *= wash; if (Math.hypot(this.cx[i] * CELL - fx, this.cz[i] * CELL - fz) > 260 || this.vol[o] + this.vol[o + 1] + this.vol[o + 2] < 6e-5) this.release(i); else if (!this.awake[i]) this.show(i); }
    }
  }
}
