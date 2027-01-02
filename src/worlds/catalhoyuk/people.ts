/**
 * People at work and animals (dossier §7). Who does what is not split by sex: the skeletons show much the same work and diet for everybody.
 * Actor names are looked up in the asset index, so that a missing body is left out instead of being replaced by a wrong one.
 */
import type { Stage } from '../../core/Stage.ts';
import { actorIndex, type ActorOpts } from '../../kit/Actors.ts';
import { H, roofAt } from './houses.ts';
import { ground } from './terrain.ts';

export async function buildPeople(s: Stage) {
  const idx = await actorIndex(), names = Object.keys(idx); const own = names.filter(n => /^catal/.test(n));
  /** first listed name that exists; otherwise another person of this world */
  const pick = (want: string[], n = 0) => want.find(w => idx[w]) ?? (own.length && want[0].startsWith('catal') ? own.filter(o => !/child|girl|boy/.test(o))[n % Math.max(1, own.filter(o => !/child|girl|boy/.test(o)).length)] : undefined); const clip = (n: string, want: string[]) => want.find(c => idx[n].clips.includes(c)) ?? 'idle';
  const jobs: Promise<unknown>[] = []; const add = (want: string[], clips: string[], o: ActorOpts, n = 0) => { const k = pick(want, n); if (k) jobs.push(s.actors.add(k, { evidence: 'C', range: 90, clip: clip(k, clips), ...o })); };
  const M = ['catal_man', 'catal_man_a'], W = ['catal_woman', 'catal_woman_a'], E = ['catal_elder', 'catal_man_b', 'catal_man'], Y = ['catal_youth', 'catal_woman_b', 'catal_woman'], C = ['catal_child', 'catal_girl', 'catal_boy']; const roof = (x: number, z: number, ry: number, c = {}) => ({ x, z, y: roofAt(x, z), ry, ...c }); const room = (h: string, x: number, z: number, ry: number, up = 0) => ({ x, z, y: H[h].floorY + up, ry, range: 16 });
  const kids = C.some(c => idx[c]);
  // roofs
  add(W, ['spread', 'kneel', 'grind', 'work', 'sit'], roof(-3.3, 0.35, Math.PI)); add(M, ['knap', 'sit', 'kneel'], roof(10.55, 7.35, Math.PI)); if (kids) { add(C, ['sit', 'kneel', 'idle'], roof(9.6, 6.35, 1.35)); add(C, [], { ...roof(5.2, -1.2, 0), path: [[4.6, -1.0, 3], [8.4, -0.6, 2], [7.6, -2.9, 4], [4.4, -2.4, 1]], loop: true, speed: 1.1 }); }
  add(W, ['weave', 'coil', 'sit', 'kneel'], roof(6.55, 13.85, Math.PI), 1); add(E, ['talk', 'sit', 'idle'], roof(7.9, 13.5, -1.9), 1);
  // inside the houses
  add(Y, ['plaster', 'smooth', 'kneel', 'work'], room('B77', 1.05, 9.55, 2.9)); add(W, ['grind'], { ...room('B52', 5.05, 21.95, -2.7), phase: 2 }); add(E, ['cook', 'kneel', 'sit', 'talk'], room('B59', -15.15 - 0.55, 29.15, -0.5));
  // ground
  add(M, ['tend', 'kneel', 'sit', 'idle'], { x: 6.45, z: 5.35, y: ground(6.45, 5.35), ry: -2.2 }, 1); add(M, ['mould', 'kneel', 'work', 'dig'], { x: -4.4, z: 7.0 - 0.1, y: ground(-4.4, 6.9), ry: Math.PI }, 2); add(Y, ['carry', 'walk'], { x: 2, z: 28.6, path: [[9.5, 28.5, 5], [3.5, 28.35], [-1.6, 25.6], [-4.3, 23.7, 4], [-6.3, 22.4, 8]], speed: 0.95 }); add(W, ['carry', 'walk'], { x: -11, z: -40, path: [[-11.9, -18, 4], [-9.9, -32], [-12.6, -50], [-11.2, -72], [-9.8, -92], [-10.2, -126, 9]], speed: 1.0, range: 200 }, 1);
  add(M, ['lean', 'talk', 'idle'], { x: -8.6, z: -95.2, ry: -1.4, range: 180 }, 1);
  // flock in the pen: hairy sheep and goats
  const sheep = names.find(n => /^(catal_)?sheep/.test(n)), goat = names.find(n => /^(catal_)?goat/.test(n)), dog = names.find(n => /^(catal_)?dog/.test(n)), crane = names.find(n => /crane/.test(n)), duck = names.find(n => /^(mallard|duck)/.test(n)); const beast = (n: string | undefined, o: ActorOpts) => { if (n) jobs.push(s.actors.add(n, { evidence: 'B', range: 170, ...o })); };
  ([[-17, -97.6, 0.4], [-15.9, -95, 2.2], [-14.6, -97.3, 4.1], [-13.2, -95.7, 1.1], [-12.4, -97.4, 5.2], [-16.2, -96.6, 3.3]] as const).forEach(([x, z, ry], i) => beast(i % 3 === 2 ? goat ?? sheep : sheep ?? goat, { x, z, ry, clip: i % 2 ? 'graze' : 'idle', radius: 0.35, phase: i * 1.7, tint: ['#ffffff', '#e0cdb0', '#c8b094'][i % 3] }));
  beast(dog, { x: 5.1, z: 3.2, y: ground(5.1, 3.2), ry: 1.2, clip: 'lie', radius: 0.3, range: 60 }); for (let i = 0; i < 2; i++) beast(crane, { x: -64 + i * 3.4, z: -163 + i * 1.7, ry: 1 + i, range: 320, clip: i ? 'feed' : 'idle', radius: 0.2 }); for (let i = 0; i < 2; i++) beast(duck, { x: -24 + i * 1.6, z: -174.5 + i, y: -13.96, ry: 2 + i, range: 90, radius: 0 });
  await Promise.all(jobs);
}
