// The two reference shots, rebuilt: st=1 hard light on pale concrete, st=2 the cold cavern light.
import { Level } from '../src/game.js'; import { REF } from '../src/poses.js'; import { v3 } from '../src/math.js';
export function studio(g, ox, oy) {
  const L = new Level(g, 'Studio', ox, oy, 60), k = L.k; k.wet = 0; L.line([[-9, 0], [60, 0]]); k.mat('concPale', { c: [.118, .128, .118], d: .25, g: .15 }); k.floor(-9, 60, -2.30, 8, 0); k.mat('blackM'); k.wall(-9, 60, -3, 12, -2.45, .3, []); L.check(1, 0); L.env(0, { rain: 0, wet: 0, wind: 0, fogA: [.002, .003, .003], fogB: [.002, .003, .003], fogP: [90, .002, .01, 0], ambLo: [.115, .125, .118], ambHi: [.085, .105, .112], exposure: 1.15, haze: .1, motes: 0, hero: 0, grain: .01, vig: .2 }); L.cam(0, { d: 6 });
  const key = L.spot([10 + 1.22 * 9, 1.42 * 9, .16 * 9], [10, .6, 0], 34, 15, 690, [1, .965, .86], { vol: 0, soft: .0015, inn: .7, pri: 9, spec: .8 }); globalThis.KEY = key; L.npc({ x: 10.9, y: 0, z: 0, yaw: .7, clip: 'Idle', far: 40, bend: 4 }); return L;
}
// camera and pose of a fitted view; the image is k times the reference scale, W x H reference pixels round the principal point
export function setRef(n, H) { const g = globalThis.g, r = REF['r' + n], c = r.cam, P = g.player, x = P.x, y = P.y; g.camF = q => { q.eye = [x, y + .75 + c.d * Math.sin(c.pitch), c.d * Math.cos(c.pitch)]; q.at = [x, y + .75, 0]; q.fov = 2 * Math.atan(H / 2 / (c.s * c.d)); q.roll = 0; q.dof = 0; }; P.st = 'scene'; P.sceneYaw = r.yaw; P.scenePlant = 0; P.sceneHips = 'free'; P.scene = h => { for (const b in r.q) h.r.set(h.p, b, r.q[b]); h.p.h = [0, -r.drop, 0]; }; }
globalThis.setRef = setRef;
globalThis.REF2 = () => { const g = globalThis.g; globalThis.KEY.k = 0; globalThis.KEY.I = 0; g.lights.push({ type: 1, p: [g.player.x + 1.4, 4.2, .6], r: 9, c: [.72, .90, 1], I: 7.5, spec: .8, wrap: .15 }, { type: 1, p: [g.player.x - 3.4, 2.2, 3.4], r: 9, c: [.70, .86, .95], I: 3.2, spec: .3, wrap: .5 }); };
