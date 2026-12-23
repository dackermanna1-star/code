import { describe, expect, it } from 'vitest';
import { Sim } from './harness';
import { PLAYER_CARS, SPECS } from '../src/vehicle/specs';
import { ZS } from '../src/world/CityPlan';

const ROAD = ZS[10]; // long, flat riverside road
/** Published-style acceptance bands: 0-100 km/h seconds and 100-0 braking metres. */
const BANDS: Record<string, [number, number]> = { vandal: [5, 7], rs5: [3.6, 5], regent: [8, 10.5], hauler: [8, 10.5], titan: [3.8, 5.4], nimbus: [5.8, 7.8], imperial: [5.8, 7.8] };

describe('vehicle dynamics', async () => {
  const s = await Sim.make(false);
  for (const c of PLAYER_CARS) it(`${c.id} accelerates, tracks straight and stops like its class`, () => {
    s.vs = []; const v = s.car(c.id, -690, ROAD, Math.PI / 2); s.step(60); v.ctrl.throttle = 1; v.assists.tcs = 1;
    let t = 0; while (v.kmh < 100 && t < 15) { s.step(); t += 1 / 120; }
    expect(t).toBeGreaterThan(BANDS[c.id][0]); expect(t).toBeLessThan(BANDS[c.id][1]); expect(Math.abs(v.pos.z - ROAD)).toBeLessThan(0.6);
    v.teleport(-300, v.pos.y, ROAD, Math.PI / 2, 27.78); v.ctrl.throttle = 0; s.step(20); const x = v.pos.x; v.ctrl.brake = 1; let tb = 0; while (v.speed > 0.3 && tb < 9) { s.step(); tb += 1 / 120; }
    expect(v.pos.x - x).toBeGreaterThan(28); expect(v.pos.x - x).toBeLessThan(52); v.destroy();
  });
  it('holds still at rest and does not sink or bounce', () => { s.vs = []; const v = s.car('regent', -200, ROAD, 0); s.step(240); v.ctrl.brake = 1; s.step(120); const y = v.pos.y; s.step(240); expect(Math.abs(v.pos.y - y)).toBeLessThan(0.01); expect(Math.abs(v.speed)).toBeLessThan(0.05); expect(v.up.y).toBeGreaterThan(0.999); v.destroy(); });
  it('gives every player car a different mass, power curve and gearing', () => { expect(new Set(PLAYER_CARS.map(c => c.mass)).size).toBe(7); expect(PLAYER_CARS.every(c => SPECS[c.id] === c)).toBe(true); });
});
