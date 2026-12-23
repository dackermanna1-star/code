import { afterEach, describe, expect, it } from 'vitest';
import { Sim } from './harness';
import { ZS } from '../src/world/CityPlan';
import { WEIGHTS } from '../src/vehicle/weights';
import type { VehicleSim } from '../src/vehicle/VehicleSim';

const Z = ZS[10], X = -470, TRAIN = WEIGHTS[3].k;
describe('plow weight', async () => {
  const s = await Sim.make(false);
  afterEach(() => { for (const v of s.vs) v.destroy(); s.vs = []; s.wreck.clear(); });
  const hold = (p: VehicleSim, v: number) => { p.ctrl.throttle = p.speed < v ? 1 : 0; p.ctrl.steer = Math.max(-1, Math.min(1, (Math.PI / 2 - Math.max(-0.3, Math.min(0.3, (Z - p.pos.z) * 0.05)) - p.yaw) * 2)); };

  it('drives like the normal car', () => {
    const run = (k: number) => { const p = s.car('vandal', X, Z, Math.PI / 2); p.setHeft(k); p.ctrl.throttle = 1; let t = 0; while (p.kmh < 97 && t < 2000) { s.step(); t++; } const x = p.pos.x; p.ctrl.throttle = 0; p.ctrl.brake = 1; while (p.speed > 0.5 && t < 4000) { s.step(); t++; } const d = p.pos.x - x; p.destroy(); s.vs = []; return [t / 120, d]; };
    const a = run(1), b = run(TRAIN); expect(Math.abs(a[0] - b[0])).toBeLessThan(0.25); expect(Math.abs(a[1] - b[1])).toBeLessThan(1.5);
  });
  it('ploughs through a street of cars, where the normal car is stopped', () => {
    const run = (k: number) => { const p = s.car('vandal', X - 40, Z, Math.PI / 2, 30), npc = ['t_sedan', 't_suv', 't_box', 't_hatch', 't_van', 'cop_suv'].map((id, i) => s.car(id, X + i * 14, Z + (i % 2 ? 0.4 : -0.4), Math.PI / 2)); p.setHeft(k); let lo = 99; for (let i = 0; i < 600; i++) { hold(p, 30); s.step(); if (i > 30) lo = Math.min(lo, p.speed); for (const n of npc) { const y = n.com.y - s.ground.sample(n.com.x, n.com.y, n.com.z, {} as never).h; expect(Number.isFinite(y)).toBe(true); expect(y).toBeGreaterThan(0); if (Math.abs(n.pos.z - Z) < 9) expect(y).toBeLessThan(8); } } const r = { lo, crush: p.crush.max('front'), dead: p.dmg.engineDead, hurt: npc.filter(n => n.crush.total() > 0.04).length }; for (const v of s.vs) v.destroy(); s.vs = []; s.wreck.clear(); return r; };
    const a = run(1), b = run(TRAIN); expect(a.lo).toBeLessThan(12); expect(b.lo).toBeGreaterThan(26); expect(b.crush).toBeLessThan(0.1); expect(b.dead).toBe(false); expect(b.hurt).toBeGreaterThan(3);
  });
  it('still stops at a wall, without bouncing off a car caught in between', () => {
    s.pw.box(X + 14, 2, Z, 1, 4, 14); const wall = (k: number, car: boolean) => { const p = s.car('vandal', X - 20, Z, Math.PI / 2, 25); if (car) s.car('t_sedan', X, Z, Math.PI / 2); p.setHeft(k); let back = 0; for (let i = 0; i < 480; i++) { s.step(); back = Math.min(back, p.speed); } const r = { x: p.pos.x, back, crush: p.crush.max('front') }; for (const v of s.vs) v.destroy(); s.vs = []; s.wreck.clear(); return r; };
    const a = wall(1, false), b = wall(TRAIN, false), c = wall(TRAIN, true); expect(Math.abs(a.x - b.x)).toBeLessThan(0.3); expect(b.crush).toBeGreaterThan(0.4); expect(c.back).toBeGreaterThan(-3); expect(c.x).toBeLessThan(X + 13);
  });
  it('can be switched while moving', () => { const p = s.car('rs5', X + 60, Z, Math.PI / 2, 20); s.step(60); const v = p.speed, y = p.pos.y; p.setHeft(TRAIN); s.step(30); expect(Math.abs(p.speed - v)).toBeLessThan(0.6); expect(Math.abs(p.pos.y - y)).toBeLessThan(0.03); p.setHeft(1); s.step(30); expect(p.mass).toBe(p.spec.mass); expect(Math.abs(p.pos.y - y)).toBeLessThan(0.03); });
});
