import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/game/Simulation';
import { SPECS } from '../src/vehicle/specs';
import { defaults, ACTIONS } from '../src/game/Save';

describe('city, traffic and police', async () => {
  const S = await Simulation.create();
  it('has a connected road network with signals', () => { const seen = new Set([0]), q = [0]; while (q.length) for (const e of S.plan.nodes[q.pop()!].edges) { const E = S.plan.edges[typeof e === 'number' ? e : (e as { id: number }).id]; for (const n of [E.a, E.b]) if (!seen.has(n)) { seen.add(n); q.push(n); } } const used = S.plan.nodes.filter(n => n.edges.length).length; expect(seen.size).toBe(used); expect(S.plan.nodes.filter(n => n.signal).length).toBeGreaterThan(20); });
  it('drives 20 s of traffic without pile-ups', () => {
    S.law = false; const p = S.make(SPECS.vandal, -124.8, 0.5, 60, 0); p.isPlayer = true; p.ctrl.handbrake = 1; S.player = p; S.traffic.target = 40; S.traffic.populate(p.pos.x, p.pos.z, 25);
    let hard = 0; const off = S.bus.on('impact', e => { if (e.speed > 3) hard++; }); let moving = 0;
    for (let f = 0; f < 1200; f++) { S.step(); S.step(); S.traffic.move(1 / 60); S.sync(); if (f === 900) moving = S.traffic.cars.filter(c => c.v > 1).length; }
    expect(S.traffic.cars.length).toBeGreaterThan(20); expect(moving).toBeGreaterThan(8); expect(hard).toBeLessThan(3); void off;
  });
  it('sends police that find and arrest a parked suspect', () => {
    let state = ''; S.bus.on('pursuitState', e => { state = e.state; }); S.startPursuit(2); let near = 1e9;
    for (let f = 0; f < 60 * 45 && state !== 'busted'; f++) { S.step(); S.step(); S.traffic.move(1 / 60); S.sync(); near = Math.min(near, S.police.nearest); }
    expect(near).toBeLessThan(15); expect(state).toBe('busted');
  });
});
describe('settings', () => { it('binds every action to a key, with no key used twice', () => { const k = defaults().settings.keys; for (const a of Object.keys(ACTIONS)) expect(k[a as keyof typeof k].length, a).toBeGreaterThan(0); const all = Object.values(k).flat(); expect(new Set(all).size).toBe(all.length); }); });
