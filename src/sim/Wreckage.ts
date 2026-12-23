import { Vector3 } from 'three';
import type { Ground } from '../world/Ground';
import type { EventBus, GameEvents } from '../core/events';
import type { VehicleSim } from '../vehicle/VehicleSim';
import type { PropSystem } from './PropSystem';
import { GR, RAPIER } from './PhysicsWorld';
import { clamp, saturate } from '../core/math';
import { Fluids, Mark } from './Fluids';
import { FRAGS, FT, Fragments, type FragName, type Wall } from './Fragments';

const R = Math.random, r2 = (a: number) => (R() - 0.5) * 2 * a, W = new Vector3(), L = new Vector3();
const SECT = 16;
type C3 = [number, number, number];
const BLACK: C3 = [0.022, 0.023, 0.025], CLEAR: C3 = [0.78, 0.86, 0.86], RED: C3 = [0.62, 0.02, 0.015], AMBER: C3 = [0.85, 0.3, 0.02], GREEN: C3 = [0.05, 0.55, 0.3], GREY: C3 = [0.42, 0.41, 0.39], WOOD: C3 = [0.44, 0.31, 0.18], DIRT: C3 = [0.13, 0.1, 0.07], STEEL: C3 = [0.5, 0.51, 0.53];
const vary = (c: C3, k = 0.15): C3 => { const f = 1 + r2(k); return [c[0] * f, c[1] * f, c[2] * f]; };
/** sRGB hex to the linear values the renderer works in. */
const linear = (hex: string): C3 => { const n = parseInt(hex.slice(1), 16), f = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)]; };

/** Decides what each crash leaves behind: which pieces, how many, how fast, and where they start. */
export class Wreckage {
  fluids: Fluids; frags: Fragments; private shed = new WeakMap<VehicleSim, number>(); private paint = new Map<string, C3>(); private glassN = 0;
  private rays: { x: number; z: number; w: (Wall | null)[] } = { x: 1e9, z: 0, w: [] }; private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  /** Barriers around a point, one per compass sector, so pieces rebound from walls instead of passing through. */
  private walled(p: { x: number; y: number; z: number }) {
    const q = this.rays; if (Math.hypot(p.x - q.x, p.z - q.z) < 0.7) return q.w; q.x = p.x; q.z = p.z; q.w = Array.from({ length: SECT }, (_, i) => { const a = ((i + 0.5) / SECT) * 6.2832, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }; this.ray.origin = { x: p.x, y: p.y + 0.12, z: p.z }; this.ray.dir = d; const h = this.props.pw.world.castRayAndGetNormal(this.ray, 11, true, undefined, GR.rayStatic); if (!h || Math.abs(h.normal.y) > 0.6 || h.timeOfImpact < 0.02) return null; const l = Math.hypot(h.normal.x, h.normal.z); return { x: p.x + d.x * h.timeOfImpact, z: p.z + d.z * h.timeOfImpact, nx: h.normal.x / l, nz: h.normal.z / l }; }); return q.w;
  }
  constructor(private ground: Ground, bus: EventBus, private props: PropSystem) {
    this.fluids = new Fluids(ground, bus); this.frags = new Fragments(ground, bus);
    bus.on('impact', e => this.impact(e)); bus.on('glassBreak', e => this.glass(e)); bus.on('partDetach', e => this.part(e)); bus.on('propBreak', e => this.prop(e)); bus.on('scrape', e => this.scrape(e));
    bus.on('tireBlow', e => { const v = e.vehicle, w = v.wheels[e.wheel]; if (Math.abs(v.speed) < 4) return; W.set(w.wx, w.wy + 0.12, w.wz); this.toss('rubber', 7, W, v.vel, { from: v.com, spread: 0.12, keep: [0.5, 0.95], out: 1.8, up: 1.8, col: BLACK, size: [0.5, 1.3] }); });
    // settled glass leaves fine grit around it, which is what makes the road glitter
    this.frags.onSettle = (t, x, y, z) => { if (t === FT.cube ? this.glassN++ % 7 === 0 : t === FT.clump || t === FT.shard) { const s = 0.14 + R() * 0.3; this.fluids.mark(Mark.Dust, x + r2(0.08), y, z + r2(0.08), R() * 6.28, s, s * (0.7 + R() * 0.6), { glass: 0.2 + R() * 0.25, grow: 0.25 }); } };
  }
  /** 0..1.3, from the graphics preset. */
  set amount(k: number) { this.frags.amount = k; this.fluids.amount = clamp(k, 0.4, 1.2); }
  clear() { this.fluids.clear(); this.frags.clear(); this.shed = new WeakMap(); }
  /** now = world time at the end of this step, shared with the replay recorder. */
  update(dt: number, now: number, vehicles: VehicleSim[], x: number, z: number) { this.fluids.time = this.frags.time = now - dt; this.props.yieldTo(vehicles); this.fluids.update(dt, vehicles, x, z); this.frags.update(dt, vehicles, x, z); }
  /** Run a small spill off screen while loading, so code and shaders are warm before the first real crash. Call clear() afterwards. */
  rehearse(x: number, y: number, z: number, now: number) {
    for (const t of FRAGS) for (let i = 0; i < 14; i++) this.frags.spawn(t.name, { x: x + r2(1), y: y + 0.5 + R(), z: z + r2(1), vx: r2(4), vy: R() * 4, vz: r2(4) });
    for (let i = 0; i < 12; i++) { this.fluids.squirt(i % 3, x, y + 0.4, z, r2(3), R() * 2, r2(3), 8, false); this.fluids.pour(i % 3, x + r2(0.3), y, z + r2(0.3), 0.15); } for (let i = 0; i < 260; i++) this.update(1 / 120, now, [], x, z);
  }
  private colour(v: VehicleSim): C3 { let c = this.paint.get(v.paint); if (!c) this.paint.set(v.paint, (c = linear(v.paint))); return c; }
  private n(x: number) { const k = x * this.frags.amount; return Math.floor(k) + (R() < k % 1 ? 1 : 0); }
  /** Scatter pieces around a point. keep = share of the car's own speed they carry on with. */
  private toss(name: FragName, count: number, at: Vector3, vel: { x: number; y: number; z: number }, o: { spread?: number; keep?: [number, number]; out?: number; up?: number; col?: C3 | (() => C3); size?: [number, number]; wall?: Wall | null; /** a point known to be in the open, usually the middle of the car */ from?: { x: number; y: number; z: number }; /** where the wreck as a whole is heading after the hit */ rest?: { x: number; z: number }; along?: { x: number; z: number } | null; tall?: number }) {
    const O = o.from ?? { x: at.x - vel.x * 0.04, y: at.y, z: at.z - vel.z * 0.04 }, walls = this.walled(O), rx = o.rest?.x ?? 0, rz = o.rest?.z ?? 0, [k0, k1] = o.keep ?? [0.3, 0.9], s = o.spread ?? 0.3, [s0, s1] = o.size ?? [0.7, 1.3]; for (let i = this.n(count); i > 0; i--) {
      const a = R() * 6.28, sp = (o.out ?? 2) * (0.15 + R() * R() * 1.5), k = k0 + (k1 - k0) * (o.rest ? R() ** 2.2 : R()), al = o.along ? r2(o.out ?? 2) * 1.3 : 0, c = typeof o.col === 'function' ? o.col() : vary(o.col ?? STEEL), x = at.x + r2(s), z = at.z + r2(s);
      const y = Math.max(at.y + r2(o.tall ?? s * 0.7), this.ground.heightAt(x, z) > at.y ? at.y : this.ground.heightAt(x, z) + 0.05); const vx = rx + (vel.x - rx) * k + Math.cos(a) * sp + (o.along ? o.along.x * al : 0), vz = rz + (vel.z - rz) * k + Math.sin(a) * sp + (o.along ? o.along.z * al : 0); this.frags.spawn(name, { x, y, z, vx, vy: Math.max(0, vel.y) * k + R() * (o.up ?? 2), vz, size: s0 + (s1 - s0) * R() * R(), r: c[0], g: c[1], b: c[2], wall: walls[Math.floor((((Math.atan2(x + vx * 0.4 - O.x, z + vz * 0.4 - O.z) / 6.2832) % 1) + 1) % 1 * SECT)] ?? o.wall, spin: 10 + sp * 5 });
    }
  }
  private far(p: Vector3, v: VehicleSim | null) { return !!v && !v.isPlayer && this.focus.distanceTo(p) > 85; }
  focus = new Vector3();

  private impact(e: GameEvents['impact']) {
    if (e.ebs < 1.6 || this.far(e.pos, e.vehicle)) return; const solid = e.material !== 'ground' && !e.other && e.prop < 0, wall: Wall | null = solid ? { x: e.pos.x, z: e.pos.z, nx: e.normal.x, nz: e.normal.z } : null, nl = Math.hypot(e.normal.x, e.normal.z); if (wall && nl < 0.5) { wall.nx = wall.nz = 0; } else if (wall) { wall.nx /= nl; wall.nz /= nl; }
    const along = nl > 0.3 ? { x: -e.normal.z / nl, z: e.normal.x / nl } : null; const A = e.vehicle, B = e.other, ma = A.spec.mass, mb = B?.spec.mass ?? 0, rest = B ? { x: (A.vel.x * ma + B.vel.x * mb) / (ma + mb), z: (A.vel.z * ma + B.vel.z * mb) / (ma + mb) } : solid ? { x: 0, z: 0 } : { x: A.vel.x * 0.7, z: A.vel.z * 0.7 }; this.body(A, e, wall, along, rest); if (B) this.body(B, e, wall, along, rest);
    const s = saturate((e.ebs - 3) / 14), g = this.ground.sample(e.pos.x, e.pos.y + 0.4, e.pos.z, this.hit).h;
    if (s > 0.05) for (let i = 0; i < 3 + s * 6; i++) { const a = R() * 6.28, d = R() * (0.4 + s * 1.3), q = 0.25 + R() * (0.35 + s * 0.6); this.fluids.mark(Mark.Dust, e.pos.x + Math.cos(a) * d + e.vehicle.vel.x * 0.03, g, e.pos.z + Math.sin(a) * d + e.vehicle.vel.z * 0.03, R() * 6.28, q, q * (0.6 + R() * 0.8), { dirt: 0.18 + s * 0.3 * R(), glass: s * 0.05, grow: 0.4 }); }
    if (e.material === 'concrete' && e.ebs > 3) { this.toss('stone', 8 + s * 34, e.pos, e.vehicle.vel, { from: e.vehicle.com, keep: [-0.12, 0.2], out: 1.5 + s * 3.5, up: 1 + s * 3, col: () => vary(GREY, 0.3), size: [0.3, 1.9], wall, spread: 0.35 }); }
    if (e.material === 'wood') this.toss('splinter', 6 + s * 26, e.pos, e.vehicle.vel, { from: e.vehicle.com, keep: [0.05, 0.5], out: 1.5 + s * 3, up: 1 + s * 3, col: () => vary(WOOD, 0.35), size: [0.4, 1.4] });
  }
  private hit = { h: 0, nx: 0, ny: 1, nz: 0, surf: 0, puddle: 0, deck: -1 } as never;
  /** What comes off one car at the point of contact. */
  private body(v: VehicleSim, e: GameEvents['impact'], wall: Wall | null, along: { x: number; z: number } | null, rest: { x: number; z: number }) {
    const k = saturate((e.ebs - 1.6) / 15), used = this.shed.get(v) ?? 0, f = 1 / (1 + used * 0.55); this.shed.set(v, used + k * 1.4); v.toLocal(e.pos.x, e.pos.y, e.pos.z, L); const d = v.spec.dims, front = L.z > d.WB * 0.32, rear = L.z < -d.WB * 0.32, col = this.colour(v), vel = v.vel, out = 1 + k * 5.5, up = 0.6 + k * 3.6;
    const at = W.copy(e.pos); at.y = Math.max(at.y, v.pos.y + 0.3); const base = { from: v.com, along, wall, rest, out, up, spread: 0.28 + k * 0.3 }, keep: [number, number] = [0.05, 0.8], paint = () => (R() < 0.8 ? vary(col, 0.06) : vary(BLACK));
    this.toss('clod', (6 + k * 34) * f, at, vel, { ...base, up: 0.6, out: 1 + k * 1.6, keep: [0.2, 0.95], col: () => vary(DIRT, 0.35), size: [0.5, 2.2] }); // dirt knocked out of the arches
    if (k > 0.03) this.toss('clip', (3 + k * 40) * f, at, vel, { ...base, keep, col: BLACK, size: [0.4, 1.5] });
    if (k > 0.05) this.toss('panel', (front || rear ? 3 + k * 30 : 2 + k * 14) * f, at, vel, { ...base, keep, col: paint, size: [0.25, 1.55] });
    if (k > 0.22 && (front || rear)) this.toss('chunk', k * 6 * f, at, vel, { ...base, keep, col: paint, size: [0.6, 1.35] });
    if (k > 0.12) { this.toss('bolt', (2 + k * 18) * f, at, vel, { ...base, keep, col: STEEL }); this.toss('slat', (front ? k * 17 : k * 7) * f, at, vel, { ...base, keep, col: () => (R() < 0.75 ? vary(BLACK) : [0.55, 0.56, 0.58]), size: [0.5, 1.5] }); }
    if (k > 0.3) { this.toss('sheet', k * 14 * f, at, vel, { ...base, keep, col: () => (R() < 0.55 ? vary(col, 0.08) : vary(STEEL, 0.2)), size: [0.5, 1.5] }); this.toss('bracket', k * 11 * f, at, vel, { ...base, keep, col: () => vary(R() < 0.5 ? BLACK : STEEL, 0.2), size: [0.6, 1.4] }); }
    if (k > 0.42 && front) { this.toss('fin', k * 10 * f, at, vel, { ...base, keep, col: STEEL, size: [0.5, 1.4] }); this.toss('hose', k * 3.4 * f, at, vel, { ...base, keep, col: BLACK, size: [0.7, 1.2] }); if (k > 0.6) this.toss('disc', 0.9 * f, at, vel, { ...base, keep, col: STEEL }); }
    if (k > 0.55 && !rear) this.toss('spring', 0.6 * f, at, vel, { ...base, keep, col: () => [0.05, 0.05, 0.055], size: [0.8, 1.1] });
  }
  private glass(e: GameEvents['glassBreak']) {
    if (this.far(e.pos, e.vehicle)) return; const p = e.pos, v = e.vel, S = Math.hypot(v.x, v.z), sz = e.size, from = e.vehicle?.com;
    if (e.kind === 'tempered') { this.toss('cube', 330 * sz, p, v, { from, spread: 0.42 * sz + 0.12, tall: 0.2, keep: [0.15, 0.95], out: 1.5 + S * 0.09, up: 1.4, col: () => vary([0.42, 0.62, 0.56], 0.2), size: [0.6, 1.6] }); this.toss('clump', 24 * sz, p, v, { from, spread: 0.35 * sz, tall: 0.2, keep: [0.2, 0.9], out: 1.2, up: 1, col: () => vary([0.42, 0.6, 0.55], 0.15), size: [0.5, 1.6] }); }
    else if (e.kind === 'laminated') { this.toss('cube', 130, p, v, { from, spread: 0.6, tall: 0.15, keep: [0.2, 1], out: 1.8, up: 1.4, col: CLEAR, size: [0.35, 0.9] }); this.toss('shard', 22, p, v, { from, spread: 0.5, tall: 0.12, keep: [0.2, 1], out: 1.6, up: 1.4, col: [0.5, 0.64, 0.6], size: [0.35, 1.2] }); }
    else if (e.kind === 'window') { this.toss('shard', 60 * sz, p, v, { from, spread: 0.7, tall: 0.9, keep: [0.05, 0.55], out: 2, up: 1.2, col: [0.45, 0.6, 0.56], size: [0.5, 2.4] }); this.toss('cube', 190 * sz, p, v, { from, spread: 0.7, tall: 0.9, keep: [0.05, 0.6], out: 2, up: 1.4, col: [0.45, 0.62, 0.57], size: [0.5, 1.3] }); }
    else { const h = e.kind === 'headlamp', c = () => (h ? (R() < 0.86 ? vary(CLEAR, 0.08) : vary(AMBER)) : R() < 0.75 ? vary(RED) : R() < 0.5 ? vary(AMBER) : vary(CLEAR)); this.toss('lens', h ? 17 : 21, p, v, { from, spread: 0.16, keep: [0.1, 0.95], out: 1.6 + S * 0.12, up: 2, col: c, size: [0.35, 1.5] }); this.toss('clip', 4, p, v, { from, spread: 0.14, keep: [0.1, 0.9], out: 1.6, up: 1.6, col: BLACK, size: [0.5, 1.2] }); if (h) this.toss('bowl', 1, p, v, { from, spread: 0.1, keep: [0.3, 0.9], out: 1.6, up: 2, col: [0.75, 0.76, 0.78] }); }
  }
  private part(e: GameEvents['partDetach']) {
    const v = e.vehicle, p = e.pos, q = e.part; if (this.far(p, v)) return; const col = this.colour(v), o = { from: v.com, spread: 0.45, keep: [0.2, 0.9] as [number, number], out: 2.4, up: 2.2 };
    if (q.startsWith('bumper')) { this.toss('panel', 9, p, v.vel, { ...o, col: () => vary(col, 0.06), size: [0.4, 1.5] }); this.toss('chunk', 2.5, p, v.vel, { ...o, col: () => vary(col, 0.06), size: [0.6, 1.4] }); this.toss('clip', 12, p, v.vel, { ...o, col: BLACK }); this.toss('bolt', 4, p, v.vel, { ...o }); if (R() < 0.8) this.frags.spawn('plate', { x: p.x, y: p.y, z: p.z, vx: v.vel.x * 0.6 + r2(2), vy: 1.5 + R() * 2, vz: v.vel.z * 0.6 + r2(2), r: 1, g: 1, b: 1, spin: 12 }); }
    else if (q.startsWith('wheel')) { this.toss('bolt', 9, p, v.vel, { ...o, size: [1, 1.5] }); this.toss('bracket', 4, p, v.vel, { ...o, col: STEEL }); this.toss('spring', 1.2, p, v.vel, { ...o, col: [0.05, 0.05, 0.055] }); this.toss('rubber', 4, p, v.vel, { ...o, col: BLACK }); this.toss('disc', 1.4, p, v.vel, { ...o, col: STEEL, size: [1.1, 1.6] }); this.toss('clod', 18, p, v.vel, { ...o, col: DIRT, size: [0.6, 2] }); }
    else if (q.startsWith('mirror')) { this.toss('shard', 9, p, v.vel, { ...o, spread: 0.1, col: [0.8, 0.82, 0.84], size: [0.3, 0.8] }); this.toss('clip', 5, p, v.vel, { ...o, spread: 0.1, col: BLACK }); }
    else { this.toss('clod', 20, p, v.vel, { ...o, col: DIRT, size: [0.6, 2] }); this.toss('bolt', 5, p, v.vel, o); this.toss('sheet', 2, p, v.vel, { ...o, col: () => vary(col, 0.06), size: [0.5, 1] }); }
  }
  private prop(e: GameEvents['propBreak']) {
    const t = e.type, p = e.pos, v = e.vel, S = Math.hypot(v.x, v.z), o = { spread: 0.5, keep: [0.1, 0.8] as [number, number], out: 1.5 + S * 0.15, up: 2.5 }; if (this.focus.distanceTo(p) > 85) return; const def = this.props.props[e.index]?.def;
    if (t === 'storeGlass' || t === 'busShelter') { for (let i = 0; i < 2; i++) this.glass({ vehicle: null, pos: W.set(p.x + r2(0.5), p.y + r2(0.4), p.z + r2(0.5)).clone(), vel: v, size: 1, kind: t === 'busShelter' ? 'tempered' : 'window' }); return; }
    if (def?.mat === 'wood') { this.toss('splinter', 34, p, v, { ...o, spread: 0.7, col: () => vary(t.startsWith('tree') ? [0.3, 0.22, 0.14] : t === 'barricade' ? [0.7, 0.68, 0.64] : WOOD, 0.35), size: [0.4, 1.8] }); return; }
    const base = p.y - (def?.hy ?? 0.5) + 0.12, low = W.set(p.x, base, p.z).clone(); this.toss('stone', 12, low, v, { ...o, spread: 0.2, keep: [0, 0.3], col: () => vary(GREY, 0.3), size: [0.4, 1.8] }); this.toss('bolt', 4, low, v, { ...o, spread: 0.15 });
    if (/lamp|Lamp|signal/.test(t)) { const top = W.set(p.x + v.x * 0.2, p.y + (def?.hy ?? 2) * 0.8, p.z + v.z * 0.2).clone(); this.toss('lens', 22, top, v, { ...o, spread: 0.3, out: 2.5, col: () => (t === 'signal' ? [RED, AMBER, GREEN][Math.floor(R() * 3)] : CLEAR), size: [0.6, 1.7] }); this.toss('clip', 8, top, v, { ...o, col: BLACK }); }
    else { this.toss('clip', 6, p, v, { ...o, col: () => vary([0.1, 0.12, 0.16], 0.4) }); this.toss('bracket', 3, p, v, { ...o, col: STEEL }); }
  }
  private scrape(e: GameEvents['scrape']) { if (R() > 0.3 * this.frags.amount || this.far(e.pos, e.vehicle)) return; const c = this.colour(e.vehicle), v = e.vehicle.vel, k = 0.4 + R() * 0.4; this.frags.spawn(R() < 0.7 ? 'clod' : 'clip', { x: e.pos.x, y: e.pos.y, z: e.pos.z, vx: v.x * k + r2(1), vy: R() * 1.5, vz: v.z * k + r2(1), size: 0.3 + R() * 0.7, r: c[0], g: c[1], b: c[2] }); }
}
