import { describe, expect, it } from 'vitest';
import { Sim } from './harness';
import { ZS } from '../src/world/CityPlan';

const ROW = ZS[10], WALL = -200;
describe('crash model', async () => {
  const s = await Sim.make(true); const wall = s.pw.box(WALL, 2, ROW, 0.5, 4, 14); void wall;
  const clear = () => { for (const v of s.vs) v.destroy(); s.vs = []; };
  const hit = (kmh: number) => { clear(); const v = s.car('rs5', WALL - 8, ROW, Math.PI / 2, kmh / 3.6); s.step(90 + Math.round(960 / (kmh / 3.6))); return v; };
  it('crushes more the harder the hit, and barely marks at walking pace', () => {
    const c = [12, 30, 56, 100].map(k => { const v = hit(k); return { avg: v.crush.avg('front'), hp: v.dmg.health, rear: v.crush.max('rear') }; });
    expect(c[0].avg).toBeLessThan(0.05); for (let i = 1; i < 4; i++) { expect(c[i].avg).toBeGreaterThan(c[i - 1].avg); expect(c[i].hp).toBeLessThanOrEqual(c[i - 1].hp); }
    expect(c[2].avg).toBeGreaterThan(0.2); expect(c[3].avg).toBeLessThan(1.4); expect(c[3].rear).toBeLessThan(0.05);
  });
  it('keeps damage and adds to it on the next crash', () => { const v = hit(50), a = v.crush.avg('front'); v.teleport(WALL - 8, v.pos.y, ROW, Math.PI / 2, 14); s.step(160); expect(v.crush.avg('front')).toBeGreaterThan(a); });
  it('damages only the side that was struck', () => { clear(); const a = s.car('cop_sedan', -100, ROW, Math.PI / 2, 17), b = s.car('regent', -90, ROW, 0, 0); s.step(150); const l = b.crush.max('left'), r = b.crush.max('right'); expect(Math.max(l, r)).toBeGreaterThan(0.12); expect(Math.min(l, r)).toBeLessThan(0.06); expect(a.crush.avg('front')).toBeGreaterThan(0.02); });
  it('spins the car on an offset hit', () => { clear(); s.pw.box(WALL - 3, 2, ROW + 30.4, 0.5, 4, 0.9); const v = s.car('rs5', WALL - 12, ROW, Math.PI / 2, 18); v.teleport(WALL - 12, v.pos.y, ROW + 6.2, Math.PI / 2, 18); s.pw.box(WALL - 3, 2, ROW + 7.6, 0.5, 4, 0.9); s.step(150); expect(Math.abs(v.yaw - Math.PI / 2)).toBeGreaterThan(0.12); });
  it('knocks a street lamp over at speed', () => { clear(); s.props.resetAll(); const broke: string[] = []; s.bus.on('propBreak', e => { broke.push(e.type); }); const lamp = s.props.props.find(p => p.type === 'lamp' && p.x > -100 && p.x < 0 && Math.abs(p.z - (ROW - 8.7)) < 1.2)!; const v = s.car('vandal', lamp.x - 9, lamp.z, Math.PI / 2, 25); s.step(120); expect(broke).toContain('lamp'); expect(v.crush.max('front')).toBeGreaterThan(0.05); expect(v.speed).toBeGreaterThan(5); });
});
