import { beforeEach, describe, expect, it } from 'vitest';
import { Sim } from './harness';
import { ZS } from '../src/world/CityPlan';
import { Fl } from '../src/sim/Fluids';
import { FRAGS, FRAG_N, FS, FT } from '../src/sim/Fragments';

const ROW = ZS[10], WALL = -200;
describe('crash aftermath', async () => {
  const s = await Sim.make(true); s.pw.box(WALL, 2, ROW, 0.5, 4, 14); const W = s.wreck.fluids, F = s.wreck.frags;
  const crash = (kmh: number, secs: number) => { const v = s.car('rs5', WALL - 8, ROW, Math.PI / 2, kmh / 3.6); s.step(60 + Math.round(960 / (kmh / 3.6))); v.ctrl.brake = 1; s.step(secs * 120); return v; };
  const each = (fn: (i: number, name: string) => void) => { for (let i = 0; i < FRAG_N; i++) if (F.state[i] !== FS.Free) fn(i, FRAGS[F.type(i)].name); };
  beforeEach(() => { for (const v of s.vs) v.destroy(); s.vs = []; s.wreck.clear(); });

  it('spills what the car actually lost', () => {
    const v = crash(70, 14), p = W.pooled(), lost = (1 - v.dmg.levels.oil) * 5; expect(v.dmg.oil).toBeGreaterThan(0); expect(lost).toBeGreaterThan(0.5);
    expect(p[Fl.Oil]).toBeGreaterThan(lost * 0.75); expect(p[Fl.Oil]).toBeLessThan(lost * 1.35); expect(p[Fl.Coolant]).toBeGreaterThan(1.5); const c = W.centre()!; expect(Math.hypot(c.x - v.pos.x, c.z - v.pos.z)).toBeLessThan(3);
  });
  it('leaves a parking bump clean', () => { crash(8, 3); expect(W.cells).toBe(0); expect(F.live).toBeLessThan(12); });
  it('runs downhill, and stops at the kerb', () => {
    const plan = s.plan; let best = { x: 0, z: 0, g: 0, dx: 0 }; for (let x = -690; x < 700; x += 7) for (const z of ZS) { const a = plan.baseHeight(x, z), b = plan.baseHeight(x + 4, z), g = Math.abs(b - a) / 4; if (g > best.g && g < 0.12) best = { x, z, g, dx: Math.sign(a - b) }; } expect(best.g).toBeGreaterThan(0.01);
    s.car('rs5', best.x, best.z + 40, 0); const y = s.ground.heightAt(best.x, best.z); for (let i = 0; i < 60; i++) { W.pour(Fl.Coolant, best.x, y, best.z, 0.06); s.step(12); } s.step(240); expect((W.centre()!.x - best.x) * best.dx).toBeGreaterThan(0.3);
    W.clear(); const b = plan.blocks.find(q => q.x0 < -100 && q.z0 > 100)!, x = (b.x0 + b.x1) / 2, z = b.z0 - 0.35; for (let i = 0; i < 50; i++) { W.pour(Fl.Thin, x, s.ground.heightAt(x, z), z, 0.08); s.step(12); } expect(W.centre()!.z).toBeLessThan(b.z0 + 0.05);
  });
  it('makes the road slippery, and lets tyres print fluid down the street', () => {
    const v = s.car('rs5', -178, ROW, Math.PI / 2, 0), y = s.ground.heightAt(-160, ROW); for (let k = 0; k < 40; k++) W.pour(Fl.Oil, -160 + (k % 5) * 0.2, y, ROW + (k / 40 - 0.5) * 2.4, 0.12); s.step(240); v.teleport(-170, v.pos.y, ROW, Math.PI / 2, 9);
    expect(s.ground.slickAt(-159.6, y, ROW)).toBeGreaterThan(0.4); expect(s.ground.slickAt(-159.6, y + 6, ROW)).toBe(0); expect(s.ground.slickAt(-150, y, ROW)).toBe(0); const n = W.count; s.step(200); expect(v.pos.x).toBeGreaterThan(-157); expect(W.count - n).toBeGreaterThan(20);
  });
  it('sheds more, harder: every piece comes to rest on the road', () => {
    const n = [35, 60, 95].map(k => { for (const v of s.vs) v.destroy(); s.vs = []; s.wreck.clear(); crash(k, 9); return F.live; }); expect(n[1]).toBeGreaterThan(n[0]); expect(n[2]).toBeGreaterThan(n[1]); expect(n[2]).toBeGreaterThan(300);
    let moving = 0, off = 0, through = 0; const kinds = new Set<string>(); each((i, k) => { kinds.add(k); if (F.state[i] === FS.Moving) moving++; const x = F.p[i * 3], y = F.p[i * 3 + 1], z = F.p[i * 3 + 2]; expect(Number.isFinite(x + y + z)).toBe(true); if (Math.abs(y - s.ground.sample(x, y + 0.3, z, {} as never).h) > 0.09) off++; if (x > WALL + 0.6 && Math.abs(z - ROW) < 6) through++; });
    expect(moving).toBe(0); expect(off).toBe(0); expect(through / n[2]).toBeLessThan(0.03); for (const k of ['shard', 'lens', 'panel', 'clip', 'bolt', 'sheet', 'clod']) expect(kinds.has(k), k).toBe(true);
  });
  it('breaks side windows into dice, and drives through them', () => {
    const v = s.car('regent', -170, ROW, Math.PI / 2, 0); s.step(30); v.dmg.shatter('glassFL'); s.step(360); let n = 0, x = 0, z = 0; each((i, k) => { if (k === 'cube') { n++; x += F.p[i * 3]; z += F.p[i * 3 + 2]; } }); expect(n).toBeGreaterThan(80); x /= n; z /= n; let crunch = 0; const off = s.bus.on('crunch', () => { crunch++; });
    const c = s.car('rs5', x - 9, z + 0.7, Math.PI / 2, 12); v.teleport(-100, v.pos.y, ROW + 3, 0); s.step(150); off(); void c; expect(crunch).toBeGreaterThan(0);
  });
  it('can be replayed: pieces retrace their flight', () => {
    crash(70, 6); const p = new Float32Array(3), q = new Float32Array(4); let far = 0, checked = 0; each(i => { const a = i * 3; expect(F.poseAt(i, F.born[i] - 0.01, p, q)).toBe(false); expect(F.poseAt(i, s.t + 1, p, q)).toBe(true); far = Math.max(far, Math.hypot(p[0] - F.p[a], p[1] - F.p[a + 1], p[2] - F.p[a + 2])); expect(Math.abs(Math.hypot(...q) - 1)).toBeLessThan(1e-3); checked++; }); expect(checked).toBeGreaterThan(100); expect(far).toBeLessThan(0.02);
  });
  it('starts clean after a reset', () => { crash(60, 2); s.wreck.clear(); expect(W.cells + F.live + W.count).toBe(0); expect(s.ground.slickAt(WALL - 3, 0, ROW)).toBe(0); });
  it('names every kind of piece once', () => { expect(Object.keys(FT).length).toBe(FRAGS.length); });
});
