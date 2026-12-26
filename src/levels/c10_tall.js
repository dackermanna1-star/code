// The Verge: the one who follows. It is never in a hurry and never does anything to her. It only walks when she does not look.
import { v3, clamp, lerp, sat, smooth, damp, wrapPi } from '../math.js';
import { H, line, over, TOP } from './c10_land.js';
const DEG = 180 / Math.PI, WALK = 'Walk_Slow', FAR = 34;
// the way it takes: [x, z]. Out of the field, over the verge, along the road, over the wall, down where she went down, and through the grass
export const FIRST = [98.2, -27]; // where it stands when one sees it for the first time: at the far end of a crossing
const WAY = [[125.6, -17], [127.6, -11.5], [130.2, -6], [133, -2.6], [136, -1.35], [140, -1.1], [150, -1.1], [156.4, -1.1], [157.6, -1.15], [160.1, -1.05], [169, -1.0], [186, -1.05], [193, -1.0], [196.4, -.5], [197.6, -.28], [200, -.7]];
const WAY2 = [[215.8, -.98], [218, -1.06], [224, -1.05], [232, -1.3], [240, -1.5]];
const track = W => { const S = [0]; for (let i = 1; i < W.length; i++) S.push(S[i - 1] + Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1])); return { len: S[S.length - 1], at(s) { let i = 0; while (i < W.length - 2 && S[i + 1] < s) i++; const u = sat((s - S[i]) / (S[i + 1] - S[i])), a = W[i], b = W[i + 1]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[0] - a[0], b[1] - a[1])]; }, of(x) { let i = 0; while (i < W.length - 2 && W[i + 1][0] < x) i++; return lerp(S[i], S[i + 1], sat((x - W[i][0]) / (W[i + 1][0] - W[i][0]))); } }; };
const A = track(WAY), B = track(WAY2);
// how high its feet are. Behind the wall it does not climb: it rises
const foot = (x, z) => x > 156.4 && x < 169 ? lerp(3.4, over(x), smooth(156.4, 157.7, x)) : H(x, z);

export function tall(L, S) {
  const g = L.g, P = g.player, s = S.tall = { ph: 0, s: 0, v: 0, un: 0, stir: 0, seen: 1, lim: 0, min: 3.3 };
  const n = s.n = L.thing({ x: FIRST[0], y: H(...FIRST), z: FIRST[1], clip: 'Idle', rate: 0, t: 1.3, bend: 7, stand: 1, far: 120, s: 1.5, tint: [.40, .41, .42, 1], yaw: .1 }), up = n.update; n.B = 0;
  // arms that hang to the knees; when it is as near as it goes it bows, and that is all it does
  n.pose = m => { const b = smooth(0, 1, n.B), w = sat(s.v * 1.2); m.arm('L', 7 + 14 * b, 6, 10, 1 - w * .55); m.arm('R', 2 + 8 * b, 7, 13, 1 - w * .55); m.add('spine1', 8 * b); m.add('spine2', 12 * b); m.add('chest', 9 * b); m.add('neck', 9 + 15 * b); m.add('head', 4 + 18 * b); };
  if (n.r) n.update = function (dt) { const M = up.call(this, dt); this.c = [this.x, this.y + .85 * this.s, this.z]; return M; };
  const put = () => { if (s.ph < 2) { const [x, z] = s.ph ? WAY[0] : FIRST; n.x = L.ox + x; n.z = z; n.y = L.oy + H(x, z); n.yaw = n.yw = s.ph ? .3 : .1; return; } const [x, z, yaw] = (s.ph > 3 ? B : A).at(s.s); n.x = L.ox + x; n.z = z; n.y = L.oy + foot(x, z); s.yaw = yaw; };
  s.x = () => n.x - L.ox;
  // ph 0: among the dead trees, far off. 1: nearer. 2: it follows. 3: over the wall. 4: beyond the drain. to: where on its way it stands
  s.set = (ph, x) => { s.ph = ph; s.s = x === undefined ? 0 : (ph > 3 ? B : A).of(x); s.v = s.un = 0; s.stir = 0; n.B = 0; n.clip = 'Idle'; n.rate = 0; n.head = [0, 0]; s.gy = 0; put(); n.yaw = n.yw = s.yaw ?? n.yaw; if (ph < 2) n.yaw = n.yw = ph ? .3 : .1; if (n.r) n.r.first = true; };
  // is she looking? It is enough that her face is turned its way
  const looks = () => { const d = n.x - P.x; return !P.dead && Math.abs(d) < FAR && (d * P.face > 0 || Math.abs(d) < .25); };
  L.ent({ tall: s, update(h) {
    if (s.ph < 2) { n.rate = 0; return; } const T = s.ph > 3 ? B : A; s.seen = looks(); if (s.seen) { if (!s.was && (s.v > .2 || n.B > .1)) g.snd('creak', { x: n.x, y: n.y + 2, z: n.z, v: .22, r: 24 }); s.was = 1; s.un = 0; s.v = 0; s.stir = 0; n.rate = 0; return; } // not a hair of it moves
    s.was = 0; s.un += h; if (s.un < .35) return; const D = Math.hypot(P.x - n.x, n.z), want = Math.min(s.lim, P.x - L.ox - s.min), to = want > WAY[0][0] || s.ph > 3 ? T.of(Math.max(want, (s.ph > 3 ? WAY2 : WAY)[0][0])) : 0, d = Math.max(0, to - s.s);
    s.stir = 1; s.v = damp(s.v, d < .03 ? 0 : Math.min((s.pace || 1.5) + .24 * Math.max(0, D - 7), 3.2, .3 + Math.max(0, P.vx) * sat(d * 3) + d * 1.6), d < .3 ? 6 : 2.6, h); if (s.v < .05 && d < .03) s.v = 0; s.s = Math.min(s.s + s.v * h, Math.max(s.s, to)); put(); n.B = damp(n.B, d < .1 && D < 5.5 ? 1 : 0, .8, h);
    n.yaw += clamp(wrapPi((s.v > .1 ? s.yaw : Math.atan2(P.x - n.x, .1 - n.z)) - n.yaw), -1.6 * h, 1.6 * h); n.clip = s.v > .08 ? WALK : 'Idle'; n.rate = s.v > .08 ? (n.natural ? s.v / n.natural(WALK) : 1) : .35;
    const t = clamp(wrapPi(Math.atan2(P.x - n.x, .1 - n.z) - n.yaw) * DEG, -74, 74) * smooth(9, 4, D); s.gy = damp(s.gy || 0, t, 1.1, h); n.head = [smooth(6, 2, D) * 16, s.gy];
    s.st = (s.st || 0) + s.v * h; if (s.st > 1.15) { s.st = 0; const x = s.x(), f = x > 156.9 && x < 169 ? 'step_metal' : 'thud'; g.snd(f, { x: n.x, y: n.y, z: n.z, v: f === 'thud' ? .30 : .5, r: 30 }); if (D < 16 && (x > 214 || x < 134) && Math.sin(s.s * 7.7) > .2) g.snd('twig', { x: n.x, y: n.y, z: n.z, v: .5 }); }
  } });
  // it is what she looks at, when it is in front of her and near
  L.look(104, 240, () => [n.x, n.y + 1.65 * n.s, n.z], { if: () => s.ph > 0 && !n.hide && (n.x - P.x) * P.face > 0 && Math.abs(n.x - P.x) < 26 });
  return s;
}
