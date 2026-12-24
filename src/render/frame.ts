// One moment of the fight packed into floats: enough to draw it, blend it with
// its neighbour, or play it back later from another angle.
import { type Match } from '../sim/match.ts';
import { type Fighter } from '../sim/fighter.ts';
import { type BodyPose } from './body.ts';
import { M } from './sculpt.ts';
import { sat, clamp, type V3, type Q4 } from '../core/math.ts';

const NB = 17, EX = 9, NM = 24, F = NB * 7 + EX + NM;
export const frameSize = (props: number) => F * 2 + props * 7;
export function pack(m: Match, o: Float32Array = new Float32Array(frameSize(m.arena.props.length))): Float32Array {
  let i = 0; for (const f of m.f) { for (const b of f.b) { o[i++] = b.p[0]; o[i++] = b.p[1]; o[i++] = b.p[2]; o[i++] = b.q[0]; o[i++] = b.q[1]; o[i++] = b.q[2]; o[i++] = b.q[3]; } o[i++] = f.jaw; o[i++] = f.lid; o[i++] = f.gaze[0]; o[i++] = f.gaze[1]; o[i++] = f.gaze[2]; const a = 6.283 * f.breath; o[i++] = (.5 - .5 * Math.cos(a)) * (.45 + .9 * f.breathRate); o[i++] = f.sweat; o[i++] = f.pain ? f.pain.k : 0; o[i++] = f.stun; muscles(f, o, i); i += NM; }
  for (const p of m.arena.props) { const b = p.body; o[i++] = b.p[0]; o[i++] = b.p[1]; o[i++] = b.p[2]; o[i++] = b.q[0]; o[i++] = b.q[1]; o[i++] = b.q[2]; o[i++] = b.q[3]; } return o;
}
/** Muscle bulge follows the torque each joint is really producing. */
function muscles(f: Fighter, o: Float32Array, at: number) {
  const J = f.J, n = (j: string, T: number) => sat(J[j].load / T), A = f.attack, hit = A && A.t < A.m.t[0] + A.m.t[1] + .05;
  for (const s of [0, 1]) { const L = s ? 'R' : 'L', b = at + s * 10, el = n('el' + L, 70), sh = n('sh' + L, 110), wr = n('wr' + L, 40), hp = n('hip' + L, 230), kn = n('kn' + L, 210), an = n('an' + L, 120), arm = hit && A!.m.limb === 'hand' && A!.i === s, ext = arm && A!.t > A!.m.t[0] ? 1 : 0;
    o[b + M.bicL] = clamp(.12 + .75 * el * (1 - ext) + .2 * f.block, 0, 1); o[b + M.triL] = clamp(.1 + .5 * el + .6 * ext, 0, 1); o[b + M.forL] = clamp(.2 + .6 * wr + .4 * (arm ? 1 : 0) + .3 * f.block, 0, 1); o[b + M.delL] = clamp(.15 + .85 * sh, 0, 1); o[b + M.pecL] = clamp(.1 + .65 * sh + .4 * ext, 0, 1); o[b + M.latL] = clamp(.1 + .7 * sh * (1 - ext * .5), 0, 1);
    o[b + M.quaL] = clamp(.12 + .8 * kn, 0, 1); o[b + M.hamL] = clamp(.08 + .5 * hp + .25 * kn, 0, 1); o[b + M.calL] = clamp(.12 + .85 * an, 0, 1); o[b + M.gluL] = clamp(.1 + .8 * hp, 0, 1); }
  const core = sat((J.waist.load + J.thorax.load) / 420); o[at + M.abs] = clamp(.12 + .75 * core + .5 * (f.pain && /belly|solar|liver|ribs/.test(f.pain.region) ? f.pain.k : 0), 0, 1); o[at + M.trap] = clamp(.12 + .5 * n('neck', 30) + .35 * core, 0, 1); o[at + M.neck] = clamp(.1 + .8 * n('neck', 28) + .3 * f.stagger, 0, 1); o[at + M.none] = 0;
}
export function blend(a: Float32Array, b: Float32Array, t: number, o: Float32Array, props: number) {
  for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * t; const fix = (i: number) => { let d = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3]; const s = d < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { o[i + j] = a[i + j] + (b[i + j] * s - a[i + j]) * t; l += o[i + j] ** 2; } l = 1 / Math.sqrt(l || 1); for (let j = 0; j < 4; j++) o[i + j] *= l; };
  for (const f of [0, 1]) for (let b2 = 0; b2 < NB; b2++) fix(f * F + b2 * 7 + 3); for (let p = 0; p < props; p++) fix(2 * F + p * 7 + 3); return o;
}
export const blankPose = (): BodyPose & { stun: number } => ({ p: Array.from({ length: NB }, () => [0, 0, 0] as V3), q: Array.from({ length: NB }, () => [0, 0, 0, 1] as Q4), jaw: 0, lid: 0, gaze: [0, 0, 1], breath: 0, mus: new Float32Array(NM), sweat: 0, pain: 0, stun: 0 });
export function readPose(f: Float32Array, who: number, P: BodyPose & { stun: number }) { let i = who * F; for (let b = 0; b < NB; b++) { const p = P.p[b], q = P.q[b]; p[0] = f[i++]; p[1] = f[i++]; p[2] = f[i++]; q[0] = f[i++]; q[1] = f[i++]; q[2] = f[i++]; q[3] = f[i++]; } P.jaw = f[i++]; P.lid = f[i++]; P.gaze = [f[i++], f[i++], f[i++]]; P.breath = f[i++]; P.sweat = f[i++]; P.pain = f[i++]; P.stun = f[i++]; for (let m = 0; m < NM; m++) P.mus[m] = f[i++]; return P; }
export function readProps(f: Float32Array, n: number, o: { p: number[]; q: number[] }[]) { for (let k = 0; k < n; k++) { const i = 2 * F + k * 7, s = o[k] ??= { p: [0, 0, 0], q: [0, 0, 0, 1] }; for (let j = 0; j < 3; j++) s.p[j] = f[i + j]; for (let j = 0; j < 4; j++) s.q[j] = f[i + 3 + j]; } return o; }
