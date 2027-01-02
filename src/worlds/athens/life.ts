/** People, animals, sounds, footsteps, lamps and the anchors of the info points. */
import type { Shot, WorldConfig } from '../../core/Stage.ts';
import { actorIndex, type ActorOpts } from '../../kit/Actors.ts';
import type { Ctx } from './ctx.ts';
import { D, DRAIN_OPEN, H, SITE, rectD, roadness, world2 } from './site.ts';
import { PLANES } from './plants.ts';

/** Gaze direction helper: actors face +z at ry = 0. */
const to = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
export async function people(cx: Ctx) {
  const { s } = cx, idx = await actorIndex(), all = Object.keys(idx), ath = all.filter(n => n.startsWith('athens_')); const find = (re: RegExp, not = /^$/) => ath.find(n => re.test(n) && !not.test(n)); const any = (n: string) => n ?? 'athens_citizen';
  const citizen = any(find(/citizen|himation|elder|man/, /wom|work|craft/) ?? ath[0]), worker = any(find(/work|craft|exomis|labou?r|vendor|slave/) ?? citizen), woman = any(find(/wom|girl|female/) ?? citizen), archer = find(/archer|scyth|guard/) ?? null, rider = find(/rider|young|chlamys|youth/) ?? citizen;
  const beast = (re: RegExp) => all.find(n => re.test(n) && !/hellcreek|carbon/.test(n)); const T = ['#ffffff', '#e9dcc6', '#d8c6a6', '#c9b08a', '#b98f7c', '#a9b0a8', '#f4ecdc', '#c7a98e']; let n = 0; const A = (name: string, o: ActorOpts) => s.actors.add(name, { evidence: 'C', range: 105, tint: T[(n * 3 + 1) % T.length], s: 0.97 + ((n++ * 37) % 10) / 160, ...o });
  const list: [string, ActorOpts][] = [];
  const P = (name: string, x: number, z: number, tx: number, tz: number, o: Partial<ActorOpts> = {}) => list.push([name, { x, z, ry: to(x, z, tx, tz), ...o }]);
  // the damaged herms: a small crowd argues in front of them
  P(citizen, -0.4, 10.6, -2.3, 11.8, { clip: 'talk' }); P(citizen, 2.9, 11.9, 1.6, 14.4); P(woman, 4.3, 13.2, 1.6, 14.4); P(rider, 0.9, 11.6, 2.9, 11.9, { clip: 'talk' });
  { const [x, z] = world2(SITE.royal, -4.4, 9.4), [hx, hz] = world2(SITE.royal, -3.4, 7.3); P(citizen, x, z, hx, hz); } { const [x, z] = world2(SITE.royal, 1.3, 1.9), [qx, qz] = world2(SITE.royal, 2.3, 2.2); P(citizen, x, z, qx, qz, { clip: 'talk' }); P(citizen, qx, qz, x, z); }
  // market: sellers stand behind their boards, buyers in front
  const sell = (x: number, z: number, yaw: number, who: string, buyer: string | null) => { const [bx, bz] = world2({ x, z, yaw }, 0.15, -0.78), [cx2, cz] = world2({ x, z, yaw }, -0.25, 1.25); P(who, bx, bz, cx2, cz, { clip: 'sell' }); if (buyer) P(buyer, cx2, cz, bx, bz); };
  sell(30, 46, -62, woman, citizen); sell(33.5, 50.5, -55, woman, null); sell(25, 52, 120, worker, woman); sell(44, 62, -54, citizen, citizen); sell(-2.5, 51, 110, worker, null);
  // notice boards, council, shoemaker, carvers
  P(citizen, -29.2, 174.6, -32, 174.6, { clip: 'read' }); P(worker, -29.0, 177.9, -32, 177.9); { const t = SITE.tholos; P(archer ?? worker, t.x + 10.3, t.z - 1.6, t.x + 20, t.z); P(citizen, t.x + 5.6, t.z + 0.6, t.x - 3, t.z - 1, { clip: 'talk' }); }
  { const f = SITE.simon, [x, z] = world2(f, 4.0, 1.5), [bx, bz] = world2(f, 4.55, 1.5); P(worker, x, z, bx, bz, { clip: 'work' }); const [vx, vz] = world2(f, 2.2, 2.6); P(rider, vx, vz, x, z); } { const f = SITE.yard, [x, z] = world2(f, -3.6, 2.95), [bx, bz] = world2(f, -3.6, 1.9); P(worker, x, z, bx, bz, { clip: 'chisel' }); const [x2, z2] = world2(f, 1.0, 2.0), [q, w] = world2(f, 0.6, 1.1); P(worker, x2, z2, q, w, { clip: 'work' }); }
  { const f = SITE.newB, [x, z] = world2(f, -6.4, -4), [bx, bz] = world2(f, -9, -4); P(worker, x, z, bx, bz, { clip: 'dig' }); }
  for (const [name, o] of list) await A(name, o);
  // walkers
  await A(citizen, { x: -6, z: 2, path: [[-8, -2, 3], [6, 8], [26, 27], [48, 56, 6], [26, 27], [6, 8]], loop: true }); await A(woman, { x: 20, z: 40, path: [[-22, 48, 4], [-8, 46], [14, 44], [26, 48.5, 9]] }); await A(worker, { x: -30, z: 100, path: [[-31, 110, 2], [-27.5, 90], [-21, 60], [-16, 40, 5]] }); await A(citizen, { x: -40, z: 140, path: [[-36.5, 125], [-34, 141, 4], [-33.2, 158], [-29.3, 172, 12]] }); await A(citizen, { x: 60, z: 80, path: [[72, 92], [54, 70, 2], [34, 42], [12, 14, 6]] });
  // animals
  const dk = beast(/donkey|ass$/), dog = beast(/dog/), goat = beast(/goat/), ox = beast(/^ox|oxen|cattle|cow/), hen = beast(/hen|chicken|fowl|rooster/), dove = beast(/dove|pigeon/), sw = beast(/swift|swallow/); const B = (nm: string | undefined, o: ActorOpts) => nm ? s.actors.add(nm, { evidence: 'C', range: 90, ...o }) : null;
  await B(dk, { x: 10.5, z: 69.5, ry: 2.4, radius: 0.7 }); await B(dk, { x: 59.5, z: 64, ry: 0.8, radius: 0.7, tint: '#d8c8b8' }); await B(ox, { x: -96.6, z: 202.6, ry: 2.2, radius: 0.9 }); await B(dog, { x: 22, z: 55, path: [[22, 55, 6], [17, 62], [28, 66, 9], [38, 59, 4]], loop: true, radius: 0.25 }); await B(dog, { x: -17, z: 75, clip: 'idle', ry: 1, radius: 0.3 }); for (const [x, z] of [[17, 31.8], [18.2, 30.2], [16.2, 29.6]]) await B(goat, { x, z, ry: x * 2, clip: 'graze', radius: 0.35 });
  for (const [x, z] of [[-45.6, 166.5], [-46.4, 167.8], [-44.7, 168]]) await B(hen, { x, z, ry: x * 5, radius: 0.1 }); for (const [x, z] of [[15, 36.5], [15.6, 37], [14.4, 37.6], [13.9, 36.9]]) await B(dove, { x, z, ry: x * 9, radius: 0 }); for (let i = 0; i < 5; i++) { const cx2 = -40 + i * 16, cz = 40 + i * 22, R = 24 + i * 5; await B(sw, { x: cx2, z: cz, fly: 17 + i * 2.5, range: 220, path: Array.from({ length: 8 }, (_, k) => [cx2 + Math.cos(k * 0.785 + i) * R, cz + Math.sin(k * 0.785 + i) * R * 0.7]), loop: true }); }
}

const at = (x: number, h: number, z: number): [number, number, number] => [x, H(x, z) + h, z];
export const SOUNDS: WorldConfig['sounds'] = [
  { kind: 'wind', gain: 0.25 }, { kind: 'murmur', at: [33, 5, 52], range: 62, gain: 0.8, hours: [7, 19] }, { kind: 'murmur', at: [1, 1.5, 11], range: 24, gain: 0.5, hours: [7, 20] }, { kind: 'murmur', at: [20, 2.5, -34], range: 34, gain: 0.35, hours: [8, 20] },
  { kind: 'cicadas', at: [-16, 14, 64], range: 42, gain: 0.45, hours: [9.5, 19.5] }, { kind: 'cicadas', at: [44, 15, 94], range: 42, gain: 0.4, hours: [9.5, 19.5] }, { kind: 'leaves', at: [-16, 13, 66], range: 26, gain: 0.3 }, { kind: 'crickets', gain: 0.35, hours: [20, 5] },
  { kind: 'sparrows', at: [-20, 6, 30], range: 50, gain: 0.35, hours: [5.5, 19] }, { kind: 'swifts', at: [-50, 20, 90], range: 120, gain: 0.3, hours: [6, 20.5], every: [7, 18] }, { kind: 'doves', at: [-105, 27, 55], range: 40, gain: 0.3, hours: [6, 19], every: [9, 22] }, { kind: 'rooster', at: [-52, 9, 188], range: 120, gain: 0.3, hours: [5, 9], every: [22, 70] },
  { kind: 'chisel', at: [-50, 8, 175], range: 48, gain: 0.7, hours: [7, 18.5] }, { kind: 'hammer', at: [-37, 7, 155], range: 20, gain: 0.35, hours: [7, 18.5], every: [3, 9] }, { kind: 'hammer', at: [-80, 8, 99], range: 55, gain: 0.45, hours: [7, 18], every: [2, 6] }, { kind: 'water', at: [20, -1.8, -18], range: 15, gain: 0.35 }, { kind: 'dripping', at: [-25.6, 3.2, 86], range: 7, gain: 0.5 },
  { kind: 'donkey', at: [11, 3, 69], range: 90, gain: 0.4, hours: [6, 20], every: [45, 130] }, { kind: 'dog', at: [90, 6, 110], range: 160, gain: 0.25, every: [30, 90] }, { kind: 'goats', at: [17, 2, 31], range: 26, gain: 0.35, hours: [6, 20], every: [14, 45] }, { kind: 'flies', at: [25, 3.5, 52], range: 7, gain: 0.4, hours: [7, 19] },
];
/** Opening shots: the city below the Acropolis, the temple above the west side, then the visitor's own eye height among the herms. */
export const INTRO: Shot[] = [
  { from: [-60, 46, -40], to: [-28, 34, -14], look: [60, 12, 130], look2: [150, 40, 300], t: 6.5 }, { from: [10, 9, 100], to: [-4, 7.5, 84], look: [-90, 17, 60], look2: [-70, 14, 70], t: 6 }, { from: [-9, 3.4, -6], to: [0, 1.7, 0], look: [8, 1.6, 22], look2: [25, 6, 43], t: 5.5 },
];
/** Anchors for every label. */
export function points(cx: Ctx, got: { shield: readonly [number, number, number]; zeus: readonly [number, number, number]; tyr: readonly [number, number, number] }) {
  const { s } = cx; const W = (f: { x: number; z: number; yaw: number; y: number }, lx: number, h: number, lz: number): [number, number, number] => { const [x, z] = world2(f, lx, lz); return [x, f.y + h, z]; }; const S = SITE;
  s.point('panathenaic-way', at(3.2, 0.3, 4.2), 0.6); s.point('herms', at(1.6, 1.75, 14.4), 0.4); s.point('crossroads-enclosure', W(S.enclosure, 0, 1.35, 1.2), 0.5); s.point('royal-stoa', W(S.royal, 4.4, 0.35, 4.3), 0.6); s.point('stoa-poikile', W(S.poikile, -10, 1.7, 3.2), 0.5); s.point('pylos-shield', [...got.shield], 0.5);
  s.point('stoa-zeus', W(S.zeus, 0, 1.9, 7.2), 1); s.point('twelve-gods', W(S.twelve, 0, 1.25, -4.3), 0.7); s.point('post-sockets', at(21.2, 0.25, 24.9), 0.4); s.point('tyrannicides', [got.tyr[0], got.tyr[1] + 1.6, got.tyr[2]], 1); s.point('plane-trees', at(PLANES[0][0], 1.7, PLANES[0][1]), 0.5); s.point('market-stalls', at(33.5, 1.2, 50.5), 0.7);
  s.point('hephaisteion', W(S.heph, 1.29, 1.9, 10.4), 0.6); s.point('cult-statues', W(S.heph, 0, 1.7, -3.1), 1.1); s.point('casting-pit', at(-133, 0.5, 66), 1); s.point('old-bouleuterion', W(S.oldB, 0.3, 1.3, 0.1), 0.7); s.point('new-bouleuterion', W(S.newB, 7.4, 1.1, -1), 0.7); s.point('tholos', W({ ...S.tholos }, 0, 1.7, 4.4), 0.7); s.point('great-drain', [DRAIN_OPEN[0], 4.3, DRAIN_OPEN[1]], 0.6);
  s.point('boundary-stone', at(-35.35, 0.95, 147.15), 0.3); s.point('simon-shop', W(S.simon, S.simon.w / 2 - 1.0, 0.75, 1.5), 0.6); s.point('marble-yard', W(S.yard, 0.6, 0.8, 1.1), 0.6); s.point('south-stoa', W(S.south, 30, 1.6, 4.4), 0.7); s.point('eponymous-heroes', W(S.eponymoi, 0, 0.95, 1.6), 0.8); s.point('acropolis-view', at(66, 1.5, 88), 0.8);
}
export function footing(cx: Ctx) {
  const { s } = cx, S = SITE; s.defaultSurface = 'gravel'; const inB = (f: typeof S.royal, g = 0) => (x: number, y: number, z: number) => y > f.y - 0.4 && rectD(f, x, z) < g; s.footing('grass', (x, _y, z) => x < -62 && z < 120 && z > 20 && roadness(x, z) < 0.3 && rectD(S.heph, x, z) > 3); for (const f of [S.oldB, S.simon, S.yard, S.tholos, S.kitchen]) s.footing('dirt', inB(f)); s.footing('dirt', (x, y, z) => rectD(S.zeus, x, z) < -1 && y > S.zeus.y - 0.1); s.footing('dirt', (x, y, z) => rectD(S.royal, x, z) < -0.6 && y > 0.1); s.footing('dirt', (x, y, z) => rectD(S.poikile, x, z) < -0.6 && y > 0.6);
  s.footing('stone', (x, y, z) => y > S.heph.y - 1.2 && rectD(S.heph, x, z) < 1.2); s.footing('stone', (x, y, z) => { for (const f of [S.zeus, S.poikile]) { const d = rectD(f, x, z); if (d > -1 && d < 1.4 && y > f.y - 1) return true; } return false; }); s.footing('wood', (x, y, z) => rectD(S.oldB, x, z) < -0.6 && y > S.oldB.y + 0.25);
}
/** lamps, hearth smoke and the limits of the walk */
export function fires(cx: Ctx) { const { s } = cx; const T = SITE.tholos, O = SITE.oldB, K = SITE.kitchen; s.lamp([T.x - 2, T.y + 1.6, T.z + 1], { power: 3, nightOnly: true }); { const [x, z] = world2(O, 0.3, 0); s.lamp([x, O.y + 2, z], { power: 3, nightOnly: true }); } { const [x, z] = world2(SITE.heph, 0, -1.9); s.lamp([x, SITE.heph.y + 1.25, z], { power: 3, flame: 0.05 }); } { const [x, z] = world2(SITE.simon, SITE.simon.w / 2 - 1, 1.5); s.lamp([x, SITE.simon.y + 1.1, z], { power: 2, nightOnly: true }); }
  s.smoke([K.x, K.y + 3.6, K.z], 0.9, 7); s.smoke([-58, 12.5, 168], 0.8, 8); s.smoke([118, 9, 96], 0.9, 9); s.smoke([12.2, 2.6, 24], 0.5, 4); s.smoke([-6, 5, -74], 0.9, 8); void D; }
const WALK: [number, number][] = [[-16, -40], [2, -40], [3, -42], [50, -56], [54, -33], [52, -24], [60, -14], [92, 8], [92, 40], [97, 60], [110, 92], [124, 118], [140, 146], [133, 168], [96, 214], [52, 226], [6, 216], [-1, 222], [-34, 219], [-42, 214], [-62, 232], [-78, 228], [-98, 202], [-104, 196], [-76, 176], [-74, 150], [-80, 140], [-82, 120], [-128, 104], [-140, 92], [-142, 40], [-128, 30], [-92, 30], [-58, 40], [-50, 4], [-38, -14], [-34, -24], [-44, -38], [-38, -46], [-22, -30]];
/** Where the visitor may go: inside this outline (walls and slopes stop most people before they reach it). */
export const inside = (x: number, z: number) => { let c = false; for (let i = 0, j = WALK.length - 1; i < WALK.length; j = i++) { const [xi, zi] = WALK[i], [xj, zj] = WALK[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
