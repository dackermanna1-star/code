// A fighter: 17 rigid segments, 16 torque-limited joints and the nervous system
// that drives them. Weight is carried through the planted feet (virtual leg
// force between hips and soles, limited by friction), balance is kept by
// stepping to the capture point, and every reaction to being hit is the body's
// own momentum plus muscles that go slack and then fight back.
import {
  type V3, type Q4, add, sub, mul, mad, dot, cross, len, dist, norm, lerp3, clampLen, clamp, sat, lerp, smooth, damp, wrapPi,
  qmul, qconj, qrot, qyaw, qypr, qaxis, qslerp, qlog, qframe, Rng
} from '../core/math.ts';
import { World, Body, Joint, Pull } from '../core/physics.ts';
import { P, NP, REST, COM, buildRig, muscleOf, type Build, type Rig } from './anatomy.ts';
import { MOVES, type Move, type Button, resolve, chain } from './moves.ts';

export type Mode = 'stand' | 'fall' | 'down' | 'rise' | 'out';
export type Dodge = 'slipL' | 'slipR' | 'duck' | 'pull' | 'dash' | 'back' | 'stepL' | 'stepR';

/** What a player, pad or AI is asking for. Directions are relative to the opponent. */
export interface Pad {
  fwd: number; lat: number; up: boolean; down: boolean; block: boolean;
  press: (Button | 'punch' | 'kick' | 'dodge' | 'grab' | 'taunt')[];
}
export const emptyPad = (): Pad => ({ fwd: 0, lat: 0, up: false, down: false, block: false, press: [] });

export interface Attack { m: Move; i: number; t: number; hand: V3; aim: V3; dir: V3; landed: boolean; touched: number; from: V3; whooshed: boolean; low: boolean; chase: number; edge: boolean; linked: boolean }
export interface Foot { planted: boolean; t: number; dur: number; from: V3; to: V3; yaw: number; fromYaw: number; lift: number; grounded: boolean; slide: number; air: number; spot: V3; heel: number; fresh: boolean }
export type Region = 'chin' | 'jawL' | 'jawR' | 'mouth' | 'nose' | 'eyeL' | 'eyeR' | 'cheekL' | 'cheekR' | 'templeL' | 'templeR' | 'forehead' | 'skull' | 'neck' |
  'sternum' | 'ribsL' | 'ribsR' | 'solar' | 'liver' | 'belly' | 'groin' | 'back' | 'kidneys' | 'armL' | 'armR' | 'handL' | 'handR' | 'thighL' | 'thighR' | 'shinL' | 'shinR' | 'footL' | 'footR';
export interface Wound { kind: 'bruise' | 'cut' | 'scrape'; part: number; p: V3; dir: V3; size: number; sev: number; region: Region; at: number; bleed: number }
export type FightEvent = { type: string; who: number; p?: V3; v?: V3; k: number; region?: Region; part?: number; by?: number; name?: string; tag?: string; mat?: number };

const UP: V3 = [0, 1, 0];
const GUARD_YAW = -0.6;

export class Fighter {
  rig: Rig; b: Body[]; J: Record<string, Joint>; k: number;
  hp: Pull[] = []; fp: Pull[] = []; ep: Pull[] = []; kp: Pull[] = []; grip: Pull[] = [];
  foe!: Fighter; events: FightEvent[] = [];
  mode: Mode = 'stand'; modeT = 0;
  yaw = 0; side: 1 | -1 = 1; anchor: V3 = [0, 0, 0]; vT: V3 = [0, 0, 0];
  feet: Foot[] = []; attack: Attack | null = null; queue: { id: string; easy?: 'punch' | 'kick'; dir?: { up: boolean; down: boolean; back: boolean }; age: number } | null = null; private retract = [0, 0]; private string = 0; private stringT = 0; private lastEasy = '';
  /** A helping hand for people: steps in to reach, holds inputs longer, guards high and low, finishes throws. */
  assist = false; give = 1; hardy = 1; tell = 1; // tell: how plainly the first strike of a string is wound up
  private holdT = 0;
  dodge: { type: Dodge; t: number } | null = null; block = 0; parryT = 9; parry: { i: number; t: number } | null = null; parried = 0;
  clinch: { t: number; holder: boolean; hold: number } | null = null; reach = 0; thrown = 0; throwing: { t: number; dir: number; trip: boolean } | null = null; struggle = 0;
  // condition
  stamina = 100; vital = 100; trauma = 0; stun = 0; stagger = 0; conscious = 1; koT = 0; downs = 0; downT = 0; riseT = 0; riseDur = 1; fence = 0; count = 0;
  relax = new Float64Array(6);                             // core, neck, armL, armR, legL, legR
  hurt: Record<string, number> = {};                       // accumulated trauma by region
  pain: { region: Region; t: number; k: number } | null = null;
  wounds: Wound[] = []; bloodLoss = 0; sweat = 0; broken: Record<string, boolean> = {};
  // expression, read by the renderer and the audio
  breath = 0; breathRate = 0.3; effort = 0; blink = 0; blinkT = 2; jaw = 0; gaze: V3 = [0, 0, 1]; flail = 0; winded = 0; lastGrunt = -9; tension = 0;
  time = 0; com: V3 = [0, 0, 0]; vc: V3 = [0, 0, 0]; support = 1; bal = 1; legPower = 1; lowT = 0; hitsLanded = 0; thrownCount = 0; dealt = 0; best = 0; safeT = 0;
  private prevRel: Record<string, Q4> = {}; private prevGoal: V3[] = [[0, 0, 0], [0, 0, 0]]; private goal: V3[] = [[0, 0, 0], [0, 0, 0]]; private sway = 0; private riseFrom: { p: V3; q: Q4; c: Q4 } | null = null;
  private fallDir: V3 = [0, 0, 1]; tiltT = 0; private slip = 0; private wobble = 0; private steady = 0;

  constructor(public idx: number, public world: World, public build: Build, public rng: Rng) {
    this.rig = buildRig(world, build, idx); this.b = this.rig.bodies; this.J = this.rig.j; this.k = this.rig.k; this.side = build.southpaw ? -1 : 1;
    const k = this.k, rel = (p: V3, part: number): V3 => mul(sub(p, COM[part]), k), X = (v: V3, s: number): V3 => [v[0] * s, v[1], v[2]];
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, o = i * 3, mk = (b: Body, lb: V3, react: Body | null, lr: V3) => { const p = new Pull(b, lb); p.react = react; p.lr = lr; world.pulls.push(p); return p; };
      this.hp.push(mk(this.b[P.haL + o], [0, 0, 0], this.b[P.chest], rel(X(REST.shoulder, s), P.chest)));
      this.ep.push(mk(this.b[P.faL + o], rel(X(REST.elbow, s), P.faL + o), this.b[P.chest], rel(X(REST.shoulder, s), P.chest)));
      this.fp.push(mk(this.b[P.ftL + o], rel(X(REST.ankle, s), P.ftL + o), this.b[P.pelvis], rel(X(REST.hip, s), P.pelvis)));
      this.kp.push(mk(this.b[P.shL + o], rel(X(REST.knee, s), P.shL + o), this.b[P.pelvis], rel(X(REST.hip, s), P.pelvis)));
      const g = new Pull(this.b[P.haL + o], [0, 0, 0]); g.kp = 5200; g.kd = 170; world.pulls.push(g); this.grip.push(g);
      this.feet.push({ planted: true, t: 0, dur: .25, from: [0, 0, 0], to: [0, 0, 0], yaw: 0, fromYaw: 0, lift: .05, grounded: true, slide: 0, air: 0, spot: [0, 0, 0], heel: 0, fresh: true });
    }
  }
  /** Lead limb index (0 = left). */
  get lead() { return this.side > 0 ? 0 : 1; }
  get f(): V3 { return [Math.sin(this.yaw), 0, Math.cos(this.yaw)]; }
  get l(): V3 { return [Math.cos(this.yaw), 0, -Math.sin(this.yaw)]; }
  get gap() { const d = sub(this.foe.com, this.com); return Math.hypot(d[0], d[2]); }
  get head() { return this.b[P.head]; }
  get active() { return this.mode === 'stand' && this.stun < .8 && !this.thrown; }
  get airborne() { return this.support < .05; }
  emit(e: Partial<FightEvent> & { type: string }) { this.events.push({ who: this.idx, k: 1, ...e }); }
  ankle(i: number): V3 { return this.b[P.ftL + i * 3].toWorld(this.fp[i].lb); }
  hipPos(i: number): V3 { return this.b[P.pelvis].toWorld(this.fp[i].lr); }
  shoulder(i: number): V3 { return this.b[P.chest].toWorld(this.hp[i].lr); }

  /** Puts the fighter on their feet at a spot, in stance. */
  place(at: V3, yaw: number) {
    this.yaw = yaw; this.anchor = [at[0], 0, at[2]]; this.vT = [0, 0, 0]; const Q = qyaw(yaw);
    for (let i = 0; i < NP; i++) { const c = mul(COM[i], this.k), r = qrot(Q, c), B = this.b[i]; B.p = [at[0] + r[0], r[1] + .005, at[2] + r[2]]; B.q = [...Q] as Q4; B.v = [0, 0, 0]; B.w = [0, 0, 0]; }
    for (const j of this.rig.joints) j.reset(); this.prevRel = {};
    for (const i of [0, 1]) { const f = this.feet[i]; f.planted = true; f.fresh = true; f.yaw = yaw; f.to = this.ankle(i); }
    this.setMode('stand'); this.attack = null; this.queue = null; this.dodge = null; this.clinch = null; this.thrown = 0; this.throwing = null; this.stagger = this.stun = 0; this.conscious = 1; this.pain = null; this.relax.fill(0); this.rec = { t: [0, 0, 0], tv: [0, 0, 0], h: [0, 0, 0], hv: [0, 0, 0], w: 0, wv: 0, d: 0, dv: 0 }; this.flail = 0; this.safeT = 0; this.tiltT = 0; this.fence = 0;
    for (const p of [...this.hp, ...this.fp, ...this.ep, ...this.kp, ...this.grip]) p.on = false; this.sense(0);
  }
  setMode(m: Mode) { if (m !== this.mode) { this.mode = m; this.modeT = 0; } }

  // ------------------------------------------------------------------ senses
  private sense(dt: number) {
    let c: V3 = [0, 0, 0], v: V3 = [0, 0, 0], M = 0; for (const b of this.b) { c = mad(c, b.p, b.mass); v = mad(v, b.v, b.mass); M += b.mass; } this.com = mul(c, 1 / M); this.vc = mul(v, 1 / M);
    for (const i of [0, 1]) {
      const F = this.feet[i], b = this.b[P.ftL + i * 3], r = .03 * this.k; let lo = 9; for (const z of [-.105, .11]) for (const x of [-.03, .03]) lo = Math.min(lo, b.toWorld([x * this.k, -.01 * this.k, z * this.k])[1] - r);
      const was = F.grounded; F.grounded = lo < .014; F.slide = F.grounded ? Math.hypot(b.v[0], b.v[2]) : 0;
      if (!was && F.grounded && F.air > .06) this.emit({ type: 'step', p: b.p, k: clamp(-b.v[1] * .5 + .25 + Math.hypot(this.vc[0], this.vc[2]) * .15, .15, 1) }); F.air = F.grounded ? 0 : F.air + dt;
    }
  }

  // ------------------------------------------------------------------ intent
  /** Turns pad input into actions. Returns nothing; everything is buffered for 150 ms like an arcade fighter. */
  command(pad: Pad, dt: number) {
    const dir = { up: pad.up, down: pad.down, fwd: pad.fwd > .3, back: pad.fwd < -.3 };
    if (this.queue && (this.queue.age += dt) > (this.queue.easy ? .38 : .17)) this.queue = null; if (!this.attack && (this.stringT += dt) > .5) this.string = 0;
    const wasBlock = this.block > .05, can = this.active && !this.throwing;
    this.parryT += dt; const wantBlock = pad.block && can && !(this.attack && this.attack.t > this.attack.m.t[0]);
    if (wantBlock && !wasBlock) this.parryT = 0; if (wantBlock && this.attack) this.attack = null;
    this.block = damp(this.block, wantBlock ? 1 : 0, wantBlock ? 26 : 12, dt); const low = this.assist && wantBlock ? this.threat() : null, guardLow = !!low && (low.a.m.aim === 'body' || low.a.m.aim === 'liver');
    if (this.assist && this.clinch?.holder && !this.throwing) { if (pad.press.length) this.holdT = 0; else if ((this.holdT += dt) > .5) { this.startThrow(pad); this.holdT = 0; } } else this.holdT = 0;
    for (const p of pad.press) {
      if (this.mode === 'down' || this.mode === 'rise') { this.riseT += .05; continue; }
      if (this.clinch && !this.clinch.holder) { this.struggle += .16 * (.6 + .4 * this.stamina / 100); continue; }
      if (p === 'taunt' || !can) continue;
      if (p === 'dodge') this.tryDodge(pad); else if (p === 'grab') { if (this.clinch?.holder) this.startThrow(pad); else if (!this.attack && this.reach <= 0) { this.reach = .5; this.spend(4); this.emit({ type: 'effort', k: .3 }); } }
      else if (p === 'punch' || p === 'kick') this.queue = { id: '', easy: p, dir, age: 0 }; else this.queue = { id: resolve(p, dir, this.gap, !!this.clinch), age: 0 };
    }
    // footwork
    let sp = this.mode === 'stand' ? this.legPower * (.72 + .28 * this.stamina / 100) * this.build.speed : 0; if (this.block > .5) sp *= .55; if (pad.down) sp *= .6; if (this.stun > .3) sp *= .5; if (this.attack) sp *= .35;
    let vf = pad.fwd * (pad.fwd > 0 ? 2.15 : 2.0) * sp, vl = pad.lat * 1.7 * sp; const g = this.gap;
    if (vf > 0) vf *= sat((g - (this.clinch || this.reach > 0 ? .34 : .56)) / .12); if (this.foe.mode !== 'stand' && vf > 0) vf *= sat((g - .8) / .2);
    const A = this.attack; if (A && A.t < A.m.t[0] + A.m.t[1]) { const need = g - A.m.range * this.k; vf += clamp(need / .1, -.35, 1) * (1.1 + A.m.lunge * .9) * (this.foe.dodge && A.t > A.m.t[0] * .4 ? .25 : 1); } // committed: it cannot chase someone who is already leaving
    if (A && A.chase > 0) { A.chase -= dt; if (g > A.m.range * this.k + .13) { A.t = Math.min(A.t, -.01); vf = Math.max(vf, 2.7); } else A.chase = 0; } // step into range first, then let it go
    if (A && A.t < 0) A.from = this.b[(A.m.limb === 'hand' ? P.haL : P.ftL) + A.i * 3].p.slice() as V3;
    if (this.reach > 0) vf += 2.9 * sat((g - .42) / .2);
    if (this.dodge) {
      const D = this.dodge, e = smooth(D.t / .05) * (1 - smooth((D.t - .2) / .12));
      if (D.type === 'dash') vf += 3.0 * e; if (D.type === 'back') vf -= 3.0 * e; if (D.type === 'pull') vf -= 1.9 * e; if (D.type === 'stepL') vl += 2.7 * e; if (D.type === 'stepR') vl -= 2.7 * e; if (D.type === 'slipL') vl += .5 * e; if (D.type === 'slipR') vl -= .5 * e;
      if ((D.t += dt) > .4) this.dodge = null;
    }
    if (this.clinch) { const want = .46, e = g - want; vf = clamp(e * 7, -1.4, 1.6) + (this.clinch.holder ? pad.fwd * .7 : pad.fwd * .4); vl *= .5; }
    if (this.stun > .3 && this.mode === 'stand') vl += .9 * sat(this.stun) * Math.sin(this.sway * 3.3) * (1 - .5 * this.block); // legs that will not go where they are told
    const w = add(clampLen(add(mul(this.f, vf), mul(this.l, vl)), 3.2), this.mode === 'stand' ? this.reel : [0, 0, 0]); this.vT = [damp(this.vT[0], w[0], 20, dt), 0, damp(this.vT[2], w[2], 20, dt)];
    if ((pad.down || guardLow) && !this.attack && !this.dodge) this.crouch = damp(this.crouch, 1, 14, dt); else this.crouch = damp(this.crouch, 0, 12, dt);
    if (this.queue && can && this.reach <= 0) {
      const a = this.attack, q = this.queue, last = this.lastEasy === q.easy ? this.string : 0, id = q.easy ? chain(q.easy, q.dir!, this.gap, !!this.clinch, last) : q.id;
      if (this.parried <= 0 && this.free(a, id)) { this.queue = null; if (q.easy) { this.string = last + 1; this.lastEasy = q.easy; this.stringT = 0; } this.startAttack(id); }
    }
  }
  /** Flinch: how far trunk and head are knocked off line, as damped springs that hits kick and muscle pulls back. */
  rec = { t: [0, 0, 0] as V3, tv: [0, 0, 0] as V3, h: [0, 0, 0] as V3, hv: [0, 0, 0] as V3, w: 0, wv: 0, d: 0, dv: 0 };
  recoil(dir: V3, p: V3, X: number, head: boolean, leg: boolean, blocked: boolean) {
    const R = this.rec, a = sat(X / 24) * (blocked ? .3 : 1), d = norm(flat2(dir), mul(this.f, -1)), C = this.b[P.chest].p, up = clamp(-dir[1], -1, 1); if (leg) { R.dv += 1.9 * a; R.wv += Math.sign(dot(d, this.l) || 1) * 3 * a; R.tv = mad(R.tv, d, -4.5 * a); return; } // the knee gives and the trunk tips over it
    const front = -dot(d, this.f), r = flat2(sub(p, C)), tq = clamp((r[2] * d[0] - r[0] * d[2]) / .14, -1.2, 1.2);
    if (head) { R.hv = mad(R.hv, d, 19 * a); R.tv = mad(R.tv, d, 10 * a); R.wv += tq * 9 * a + dot(d, this.l) * -2 * a; if (up < -.4) R.hv = mad(R.hv, this.f, -9 * a); }
    else { R.tv = mad(R.tv, d, front > .3 ? -8.5 * a : 6 * a); R.hv = mad(R.hv, d, front > .3 ? -8 * a : 3 * a); R.wv += tq * 6 * a; R.dv += 1.1 * a; } // folds round a body shot
  }
  /** Stepping feet do not hook each other's shins; a kick, or a fallen body, still meets everything. */
  /** A foot in the air skims if it brushes the floor; only a planted one grips. */
  private soles() { const up = this.mode === 'stand' && !this.throwing; for (const s of this.rig.shapes) { const q = s.part % NP; if (q === P.ftL || q === P.ftR) s.mu = up && !this.feet[q === P.ftL ? 0 : 1].planted ? .12 : 1.05; } }
  private feetPass() { const l = this.mode === 'stand' && !this.throwing && !(this.attack?.m.limb === 'foot'); for (const s of this.rig.shapes) { const q = s.part % NP; if (q === P.shL || q === P.shR || q === P.ftL || q === P.ftR) s.light = l; } }
  private recover(dt: number) {
    const R = this.rec, z = 1 - .35 * sat(this.stun), w = 11.5 * z, c = 2 * .52 * w, sp = (x: V3, v: V3, w: number, c: number, m: number): [V3, V3] => { v = mad(v, add(mul(x, -w * w), mul(v, -c)), dt); x = clampLen(mad(x, v, dt), m); return [x, v]; };
    [R.t, R.tv] = sp(R.t, R.tv, w, c, .62); [R.h, R.hv] = sp(R.h, R.hv, 15 * z, 2 * .5 * 15 * z, .95); R.wv += (-w * w * R.w - c * R.wv) * dt; R.w = clamp(R.w + R.wv * dt, -.8, .8); R.dv += (-90 * R.d - 11 * R.dv) * dt; R.d = clamp(R.d + R.dv * dt, -.03, .16);
  }
  // ------------------------------------------------------------------ nerves: what a body does before anyone decides anything
  /** How keyed up it is (an exchange sharpens reactions), the flinch itself, hands flying up after a shot, being driven back, and the opening left by a miss. */
  alert = 0; flinch = 0; cover = 0; reel: V3 = [0, 0, 0]; edge = 0; hitT = 9; private seen: Attack | null = null; private seeT = 0; private duckedT = 9; private flinchSide = 0; private flinchLow = 0;
  private reflex(dt: number) {
    const T = this.threat(), a = T?.a ?? null, tired = 1 - this.stamina / 100; this.alert = Math.max(0, this.alert - .45 * dt); this.edge = Math.max(0, this.edge - dt); this.cover = Math.max(0, this.cover - dt); this.hitT += dt; this.duckedT = this.dodge ? 0 : this.duckedT + dt; this.reel = mul(this.reel, Math.exp(-5 * dt));
    if (a && a !== this.seen) { this.seen = a; this.seeT = 0; this.alert = Math.min(1, this.alert + .3); }
    if (a && a.t > 0) this.seeT += dt; const lat = lerp(.17, .075, this.alert) * (1 + .8 * sat(this.stun) + .3 * tired), busy = this.attack && this.attack.t > 0, on = a && this.seeT > lat && a.t < a.m.t[0] + a.m.t[1] + .03 && !busy && this.calm < .3 && !this.clinch ? 1 - .5 * this.block : 0;
    if (on && a) { this.flinchSide = Math.sign(dot(sub(a.hand, this.head.p), this.l)) || 1; this.flinchLow = /body|liver/.test(a.m.aim) ? 1 : /thigh|calf/.test(a.m.aim) ? 2 : 0; } this.flinch = damp(this.flinch, on, on ? 26 : 6.5, dt);
    // it went past while we were moving our head: that is the moment to answer
    const m = this.seen; if (m && this.foe.attack === m && m.t > m.m.t[0] + m.m.t[1] + .05 && !(m.touched & 2) && this.duckedT < .16 && this.edge <= 0 && this.gap < 1.45) { this.seen = null; this.opening(); }
  }
  /** Theirs missed or was knocked aside; for a moment ours is quicker and they never see it coming. */
  opening() { this.edge = .75; this.alert = 1; this.emit({ type: 'evade', p: this.head.p, k: .6 }); }
  /** Knocked back or off a leg: real steps, taken in a hurry. */
  jolt(d: V3, X: number, region: Region, blocked: boolean) {
    this.hitT = 0; this.alert = Math.min(1, this.alert + .4); const leg = /^(thigh|shin|foot)/.test(region), head = !leg && !/ribs|liver|solar|belly|sternum|groin|back|kidneys|arm|hand/.test(region); if (X < 4) return;
    this.reel = clampLen(mad(this.reel, d, Math.min(1.7, X * .055) * (blocked ? .4 : leg ? .35 : 1)), 1.9); if (blocked) return; if (head) this.cover = Math.max(this.cover, .28 + X * .014);
    if (this.attack && X > 11 && !leg && this.attack.t < this.attack.m.t[0] + this.attack.m.t[1] * .4) this.attack = null; // beaten to the punch
    if (leg && X > 8 && !this.attack) { const i = region.endsWith('R') ? 1 : 0, F = this.feet; if (F[i].planted && F[1 - i].planted) { const a = this.ankle(i), g = F[i]; g.planted = false; g.t = 0; g.dur = .2; g.lift = .05 * this.k; g.from = a; g.fromYaw = f_yaw(this.b[P.ftL + i * 3]); g.to = mad(this.home(i), d, .12); g.to[1] = a[1]; this.fp[i].goal = a; } }
  }
  private tilt(v: V3, q: Q4, k: number, w = 0): Q4 { const a = len(v) * k, y = qaxis([0, 1, 0], w); return a < .002 ? qmul(y, q) : qmul(qmul(qaxis(norm([v[2], 0, -v[0]]), a), y), q); }
  private offT = 0; private own = 0; // the pace it set itself lately, so that being thrown can be told from dashing
  crouch = 0; calm = 0;                                    // 1 = off guard: arms down, standing tall
  private tryDodge(p: Pad) {
    if (this.dodge && this.dodge.t < .24) return; if (this.attack && this.attack.t > this.attack.m.t[0] * .6 && this.attack.t < this.attack.m.t[0] + this.attack.m.t[1]) return;
    this.attack = null; this.spend(5);
    const type: Dodge = p.down ? 'duck' : p.fwd > .3 ? (this.gap > 1.15 ? 'dash' : (this.side > 0 ? 'slipR' : 'slipL')) : p.fwd < -.3 ? (this.gap < 1.05 ? 'pull' : 'back') : p.lat > .3 ? 'stepL' : p.lat < -.3 ? 'stepR' : this.slipSide();
    this.dodge = { type, t: 0 }; this.emit({ type: 'dodge', p: this.b[P.chest].p, k: .5 });
  }
  /** With no direction held, slip off the line of whatever is coming. */
  private slipSide(): Dodge {
    const T = this.threat(); if (T) { const m = T.a.m, late = T.eta < .2; if (m.limb === 'foot' && m.aim !== 'head' || m.aim === 'liver' || m.path === 'upper') return m.path === 'upper' ? 'pull' : 'back'; if (m.limb === 'foot') return 'pull'; if (m.path === 'hook' || m.path === 'over') return late ? 'pull' : 'duck'; // nobody drops faster than gravity: late, lean out of it
      const s = dot(sub(this.foe.b[P.haL + T.a.i * 3].p, this.head.p), this.l); return s > 0 ? 'slipR' : 'slipL'; }
    return this.rng.chance(.5) ? 'slipL' : 'slipR';
  }
  spend(c: number) { this.stamina = Math.max(0, this.stamina - .52 * c / this.build.engine); this.effort = Math.min(1, this.effort + c * .03); }
  /** The next strike may leave as soon as its own limb is ready: the other hand almost at once, the same one after it is back. */
  free(a: Attack | null, id: string) {
    if (!a) return true; const m = MOVES[id], same = (m.side === 'lead' ? this.lead : 1 - this.lead) === a.i && m.limb === a.m.limb, foot = a.m.limb === 'foot';
    return a.t > a.m.t[0] + a.m.t[1] + a.m.t[2] * (foot ? (a.landed ? .42 : .55) : same ? (a.landed ? .5 : .62) : m.limb === 'foot' ? .3 : a.landed ? .1 : .24);
  }
  private startAttack(id: string) {
    const prev = this.attack, m = MOVES[id], i = m.side === 'lead' ? this.lead : 1 - this.lead; if (prev?.m.limb === 'hand') this.retract[prev.i] = .2; if (this.stamina < 3) this.stagger = Math.min(1, this.stagger + .05);
    if (m.limb === 'foot' && (!this.feet[1 - i].grounded || !this.feet[1 - i].planted)) { this.feet[1 - i].planted = true; this.feet[1 - i].fresh = true; }
    const low = this.foe.mode !== 'stand' && this.foe.com[1] < .6;
    this.attack = { m, i, t: 0, hand: this.b[(m.limb === 'hand' ? P.haL : P.ftL) + i * 3].p.slice() as V3, aim: this.aimPoint(m), dir: this.f, landed: false, touched: 0, from: [0, 0, 0], whooshed: false, low, chase: 0, edge: this.edge > 0, linked: !!prev }; this.edge = 0; const short = this.gap - m.range * this.k - .05; if (!this.clinch) { if (this.assist && short > .04 && short < .85) { this.attack.t = -.01; this.attack.chase = clamp(short / 1.5 + .12, 0, .5); } else if (m.limb === 'foot') this.attack.t = -clamp(short / 2.4, 0, .2); }
    if (prev && prev.m.limb === 'hand' && (prev.i !== i || m.limb === 'foot') && this.attack.t >= 0) this.attack.t = m.t[0] * (m.limb === 'hand' ? .5 : .3); // the last strike already wound the hips up for this one
    if (this.attack.edge && this.attack.t >= 0) this.attack.t = Math.max(this.attack.t, m.t[0] * .6); // already loaded from the slip
    this.attack.from = this.attack.hand; this.dodge = null; this.spend(m.cost); this.thrownCount++;
  }
  private startThrow(p: Pad) {
    if (this.throwing) return; this.spend(12); this.throwing = { t: 0, dir: p.lat !== 0 ? Math.sign(p.lat) : this.side, trip: p.down };
    this.emit({ type: 'grunt', p: this.head.p, k: .9 });
  }
  aimPoint(m: Move): V3 {
    const o = this.foe, k = o.k, B = o.b; if (o.mode !== 'stand' && o.com[1] < .55 * k && m.limb === 'foot') return B[P.chest].p.slice() as V3;
    switch (m.aim) {
      case 'head': return o.head.toWorld([0, .012 * k, .05 * k]); case 'chin': return o.head.toWorld([0, -.05 * k, .06 * k]);
      case 'body': return add(o.b[P.belly].toWorld([0, .1 * k, .06 * k]), [0, 0, 0]);
      case 'liver': { const s = this.lead ? 1 : -1; return o.b[P.chest].toWorld([s * .11 * k, -.12 * k, .05 * k]); }
      case 'thigh': return o.b[P.thL + o.lead * 3].toWorld([0, -.04 * k, 0]); case 'calf': return o.b[P.shL + o.lead * 3].toWorld([0, .04 * k, 0]);
    }
  }
  /** The opponent's strike that is about to arrive, with an estimate of when. */
  threat(): { a: Attack; eta: number; p: V3 } | null {
    const a = this.foe.attack; if (!a || this.foe.mode !== 'stand') return null; const T = a.m.t[0] + a.m.t[1]; if (a.t > T + .05) return null;
    if (this.gap > a.m.range * this.foe.k + .4) return null; return { a, eta: Math.max(0, T - a.t - .025), p: a.aim };
  }

  // ------------------------------------------------------------------ update
  update(pad: Pad, dt: number) {
    this.time += dt; this.modeT += dt; this.sense(dt); this.condition(dt); this.reflex(dt); this.command(pad, dt);
    const d = sub(this.foe.com, this.com), want = Math.atan2(d[0], d[2]); let turn = this.mode === 'stand' ? 7 : this.mode === 'rise' ? 3 : 0; if (this.stun > .3) turn *= .4; if (this.attack && this.attack.t > this.attack.m.t[0]) turn *= .25; if (this.throwing) turn = 0;
    this.yaw = wrapPi(this.yaw + clamp(wrapPi(want - this.yaw), -turn * dt, turn * dt));
    this.grapple(dt);
    for (const p of [...this.hp, ...this.ep, ...this.fp, ...this.kp]) p.on = false;
    this.feetPass(); this.soles(); switch (this.mode) { case 'stand': this.standing(dt, pad); break; case 'fall': this.falling(dt); break; case 'down': this.grounded(dt); break; case 'rise': this.rising(dt); break; case 'out': this.limp(dt); }
    this.express(dt);
  }

  private condition(dt: number) {
    const H = this.hurt, h = (r: Region) => H[r] ?? 0;
    for (let i = 0; i < 6; i++) this.relax[i] *= Math.exp(-dt / .17);
    this.stagger = Math.max(0, this.stagger - dt * (this.stagger > .5 ? 1.15 : 1.7)); this.stun = Math.max(0, this.stun - dt * (.42 + .1 * this.build.chin)); this.trauma = Math.max(0, this.trauma - dt * .0035);
    this.parried = Math.max(0, this.parried - dt); this.struggle = Math.max(0, this.struggle - dt * .55); this.winded = Math.max(0, this.winded - dt * .3);
    const ribs = sat((h('ribsL') + h('ribsR') + h('solar') + h('liver')) / 160), rest = this.attack || this.dodge ? .25 : len(this.vT) > .4 ? .7 : 1;
    this.stamina = Math.min(100 - 30 * ribs - 14 * sat(this.bloodLoss), this.stamina + dt * 9 * this.build.engine * rest * (1 - .55 * ribs) * (this.winded > .2 ? .25 : 1) * (this.block > .5 ? .7 : 1)); if (this.stamina < 0) this.stamina = 0;
    const L = this.lead, th = (i: number) => sat((h(i ? 'thighR' : 'thighL') + .8 * h(i ? 'shinR' : 'shinL')) / 95);
    this.legPower = clamp(1 - .38 * th(L) - .25 * th(1 - L), .45, 1);
    for (const w of this.wounds) if (w.bleed > 0) { this.bloodLoss += w.bleed * dt * .0016; w.bleed = Math.max(0, w.bleed - dt * .006); }
    if (this.pain && (this.pain.t -= dt) < 0) this.pain = null; this.sweat = Math.min(1, this.sweat + dt * (.004 + this.effort * .02));
    this.effort = Math.max(0, this.effort - dt * .25); const tired = 1 - this.stamina / 100; this.breathRate = damp(this.breathRate, .28 + .62 * tired + .15 * this.effort, .8, dt);
    const pb = this.breath; if (this.winded < .55) this.breath = (this.breath + this.breathRate * dt) % 1; if (pb < .45 && this.breath >= .45) this.emit({ type: 'exhale', p: this.head.p, k: .25 + .75 * tired }); if (this.breath < pb) this.emit({ type: 'inhale', p: this.head.p, k: .2 + .8 * tired });
  }

  /** Muscle tone of a joint group after fatigue, injury and being hit. */
  private drive(dt: number, name: string, rel: Q4, tone = 1, ff = 1, group = 0) {
    const J = this.J[name], [T, kp, kd] = muscleOf(name), prev = this.prevRel[name] ?? rel; this.prevRel[name] = rel;
    const w = clampLen(mul(qlog(qmul(rel, qconj(prev))), ff / dt), 38), t = Math.max(.02, tone * (1 - this.relax[group]) * (.72 + .28 * this.stamina / 100)), s = this.rig.mass / 84;
    J.target = rel; J.wt = qrot(J.a.q, w); J.maxT = T * t * this.build.power * s; J.kp = kp * Math.min(1.1, t) * s; J.kd = kd * Math.sqrt(Math.min(1, t)) * s;
  }
  private twoBone(root: V3, tip: V3, l1: number, l2: number, pole: V3): { q1: Q4; q2: Q4; mid: V3; flex: number; tip: V3 } {
    let d = sub(tip, root), L = len(d); const mx = (l1 + l2) * .996, mn = Math.abs(l1 - l2) + .05; const n = norm(d, [0, -1, 0]); L = clamp(L, mn, mx); d = mul(n, L); const T = add(root, d);
    const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s = Math.sqrt(1 - c * c); let p = mad(pole, n, -dot(pole, n)); p = norm(p, [0, 0, 1]);
    const mid = add(root, add(mul(n, l1 * c), mul(p, l1 * s))), flex = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), -1, 1));
    return { q1: qframe(sub(root, mid), p), q2: qframe(sub(mid, T), p), mid, flex, tip: T };
  }
  private arm(dt: number, i: number, tip: V3, pole: V3, tone: number, roll = 0, elbowAt?: V3) {
    const S = this.shoulder(i), L = i ? 'R' : 'L', chest = this.b[P.chest], u = this.rig.upper, f = this.rig.fore + .055 * this.k; let q1: Q4, flex: number;
    if (elbowAt) { const d = norm(sub(elbowAt, S)); q1 = qframe(mul(d, -1), mul(norm(sub(tip, elbowAt)), 1)); flex = 2.35; }
    else { const r = this.twoBone(S, tip, u, f, pole); flex = r.flex; q1 = qframe(sub(S, r.mid), mul(norm(pole), -1)); }
    this.drive(dt, 'sh' + L, qmul(qconj(chest.q), q1), tone, 1, 2 + i); this.drive(dt, 'el' + L, qaxis([1, 0, 0], -flex), tone, 1, 2 + i);
    this.drive(dt, 'wr' + L, qaxis([0, 1, 0], roll * (i ? -1 : 1)), Math.max(tone, .4), 0, 2 + i);
    if (tone > 1.12) { const w = this.J['wr' + L]; w.maxT = 240; w.kp = 900; w.kd = 16; } // a trained fist locks the wrist before it lands
  }
  private leg(dt: number, i: number, ankle: V3, pole: V3, footQ: Q4, tone: number, rootOff: V3 = [0, 0, 0], kneeAt?: V3) {
    const L = i ? 'R' : 'L', H = add(this.hipPos(i), rootOff), pel = this.b[P.pelvis], shin = this.b[P.shL + i * 3]; let q1: Q4, flex: number;
    if (kneeAt) { q1 = qframe(mul(norm(sub(kneeAt, H)), -1), pole); flex = 2.1; } else { const r = this.twoBone(H, ankle, this.rig.thigh, this.rig.shin, pole); q1 = r.q1; flex = r.flex; }
    this.drive(dt, 'hip' + L, qmul(qconj(pel.q), q1), tone, 1, 4 + i); this.drive(dt, 'kn' + L, qaxis([1, 0, 0], flex), tone, 1, 4 + i); this.drive(dt, 'an' + L, qmul(qconj(shin.q), footQ), Math.min(1, tone + .15), 0, 4 + i);
  }
  private spine(dt: number, chestQ: Q4, headQ: Q4, tone: number, neck = 1) {
    const B = this.b, pq = B[P.pelvis].q, mid = qslerp(pq, chestQ, .5); this.drive(dt, 'waist', qmul(qconj(pq), mid), tone); this.drive(dt, 'thorax', qmul(qconj(B[P.belly].q), chestQ), tone);
    const nm = qslerp(B[P.chest].q, headQ, .45); this.drive(dt, 'neck', qmul(qconj(B[P.chest].q), nm), neck, .5, 1); this.drive(dt, 'head', qmul(qconj(B[P.neck].q), headQ), neck, .5, 1);
  }
  private torqueTo(b: Body, q: Q4, kp: number, kd: number, max: number, wT: V3 = [0, 0, 0]) { const e = qlog(qmul(q, qconj(b.q))); b.addTorque(clampLen(sub(mul(e, kp), mul(sub(b.w, wT), kd)), max)); }

  private home(i: number, wide = 0): V3 {
    const s = i ? -1 : 1, isLead = i === this.lead, k = this.k, z = (isLead ? .2 : -.24) * k, x = s * (isLead ? .1 : .135) * k * (1 + wide);
    return add(this.anchor, add(mul(this.f, z), mul(this.l, x)));
  }
  private footYaw(i: number) { return this.yaw + (i === this.lead ? -.22 : -.75) * this.side; }

  /** Fighters glide: the lead foot stays in front, the rear foot behind, and they never cross. */
  private inStance(i: number, to: V3, room: number): V3 {
    const o = 1 - i, q = this.feet[o].planted ? this.ankle(o) : this.feet[o].to, d = dot(flat2(sub(to, q)), this.f), k = this.k, s = i ? -1 : 1, w = dot(flat2(sub(to, q)), this.l) * s; let p = to;
    if (i === this.lead) { if (d < room * k) p = mad(p, this.f, room * k - d); } else if (d > -room * k) p = mad(p, this.f, -room * k - d);
    if (w < room * .55 * k) p = mad(p, this.l, (room * .55 * k - w) * s); return p;
  }
  /** Capture-point stepping: keeps the feet under a body that may just have been shoved. */
  private footwork(dt: number, busy: number) {
    const w0 = Math.sqrt(9.81 / Math.max(.5, this.com[1])), xi: V3 = [this.com[0] + (this.vc[0] - this.vT[0] * .85) / w0, 0, this.com[2] + (this.vc[2] - this.vT[2] * .85) / w0], F = this.feet, a = this.ankle(0), b = this.ankle(1);
    const ab = flat2(sub(b, a)), L2 = dot(ab, ab) + 1e-6, t = clamp(dot(flat2(sub(xi, a)), ab) / L2, 0, 1), c: V3 = [a[0] + ab[0] * t, 0, a[2] + ab[2] * t], out = sub(xi, c), over = Math.max(0, len(out) - .1), sp = len(this.vT);
    this.flail = damp(this.flail, sat((over - .1) * 3 + Math.max(0, this.stagger - .45)), 9, dt);
    // a planted foot owns its spot on the floor: it can be dragged by a hard shove, not lifted by the hips
    for (const i of [0, 1]) if (F[i].planted && i !== busy) {
      const q = this.fp[i], p = i ? b : a, g = F[i]; if (g.fresh) { g.spot = [p[0], 0, p[2]]; g.fresh = false; } const sl = flat2(sub(p, g.spot)), L = len(sl); if (L > .1) g.spot = mad(g.spot, sl, 1 - .1 / L);
      q.on = true; q.kp = 5200; q.kd = 230; q.gv = [0, 0, 0]; q.maxF = (busy >= 0 ? (g.grounded ? 900 : 2600) : g.grounded ? 460 : 1300) * (1 - .8 * sat(this.stagger)) * (1 - .92 * sat((over - .16) / .16)); q.goal = [g.spot[0], (.078 + .11 * g.heel) * this.k, g.spot[2]];
      if (g.air > .14 && busy < 0) { g.planted = false; g.t = 0; g.dur = .16; g.lift = .01; g.from = p; g.fromYaw = f_yaw(this.b[P.ftL + i * 3]); g.to = this.home(i); g.to[1] = p[1]; q.goal = p.slice() as V3; }
    }
    this.slip = over; const aloft = !F[0].grounded && !F[1].grounded, swinging = !F[0].planted || !F[1].planted, A = this.attack && this.attack.chase > 0 ? null : this.attack, driving = !!A && A.m.limb === 'hand' && A.t < A.m.t[0] + A.m.t[1] + .06, loose = this.stagger > .35 || this.stun > .4, room = loose ? 0 : over > .07 ? .16 : .27;
    for (const i of [0, 1]) {
      const f = F[i], lead = .1 + .035 * sat((sp - 1) / 1); if (f.planted || i === busy) continue; f.t += dt * (aloft ? 1.5 : 1); const s = f.t / f.dur;
      if (s < .75) { const h = this.home(i), tgt = over > .07 ? add(this.stepSpot(i, xi), mul(this.vT, .05)) : add(h, mul(this.vT, lead)), q = room ? this.inStance(i, tgt, room) : tgt; f.to = [damp(f.to[0], q[0], 14, dt), f.to[1], damp(f.to[2], q[2], 14, dt)]; }
      const hp = this.hipPos(i), leg = (this.rig.thigh + this.rig.shin) * .97, rch = Math.sqrt(Math.max(.04, leg * leg - (hp[1] - .08 * this.k) ** 2)), off = flat2(sub(f.to, hp)); if (len(off) > rch) { const q = add(hp, clampLen(off, rch)); f.to = [q[0], f.to[1], q[2]]; } // only land where the leg can reach
      const e = smooth(s), g = lerp3(f.from, f.to, e); g[1] = .085 * this.k + f.lift * Math.sin(Math.PI * Math.min(1, s)) - (s > 1 ? .02 : 0); if (aloft && s > .4) g[1] = .05 * this.k; // nothing under us: reach for the floor
      const pl = this.fp[i], pg = pl.goal; pl.on = true; pl.kp = 2600; pl.kd = 170; pl.maxF = 750 * this.legPower * (1 - .5 * this.stagger); pl.gv = clampLen(mul(sub(g, pg), 1 / dt), 7); pl.goal = g;
      if (s > .95 && (f.grounded || s > 2.6) || s > .6 && f.grounded && !F[1 - i].planted && 1 - i !== busy) { f.planted = true; f.fresh = true; f.yaw = this.footYaw(i); }
    }
    if (busy >= 0) return; // the standing foot stays put; if balance goes, the kicking leg comes down early (see kickLeg)
    const glide = sp > .5 && sp < 3 && !A && !this.dodge && over < .12 && F.every(f => f.planted || f.t / f.dur > .62); // push-step: the second foot follows before the first has quite settled
    if (swinging && !glide && !(over > .16 && F.every(f => f.planted || f.t / f.dur > .7))) return;
    let pick = -1, best = 0; const urgent = over > .035;
    for (const i of [0, 1]) {
      if (i === busy || !F[i].planted) continue; if (driving && i !== this.lead && over < .2 && L2 < (.82 * this.k) ** 2) continue; /* the back foot drives the punch, so it stays */ const p = i ? b : a, h = add(this.home(i), mul(this.vT, .11)), e = Math.hypot(h[0] - p[0], h[2] - p[2]), dirGain = dot(norm(flat2(urgent ? out : this.vT), [0, 0, 0]), flat2(sub(p, this.com))) * (urgent ? 1.6 : sp > .2 ? .5 : 0), ye = Math.abs(wrapPi(this.footYaw(i) - f_yaw(this.b[P.ftL + i * 3])));
      const score = e + dirGain + ye * .1, lim = urgent ? -1 : sp > .25 ? .085 : .15; if ((urgent || e > lim || ye > .6) && (pick < 0 || score > best)) { pick = i; best = score; }
    }
    if (pick < 0) return; const f = F[pick], p = pick ? b : a; f.planted = false; f.t = 0; f.from = p; f.fromYaw = f_yaw(this.b[P.ftL + pick * 3]); f.to = urgent ? this.stepSpot(pick, xi) : add(this.home(pick), mul(this.vT, .11 + .035 * sat((sp - 1) / 1))); if (room) f.to = this.inStance(pick, f.to, room); f.to[1] = p[1]; this.fp[pick].goal = p.slice() as V3;
    const D = Math.hypot(f.to[0] - p[0], f.to[2] - p[2]), hurry = urgent ? clamp(over * 2.2, 0, .5) : clamp(sp / 4, 0, .4); f.dur = clamp(.125 + D * .18, .125, .28) * (1 - hurry * .55) / clamp(.55 + .45 * this.legPower, .5, 1); f.lift = (.02 + D * .055 + (this.stun > .3 ? this.rng.range(0, .05) : 0)) * this.k;
    if (this.stun > .25) { f.to[0] += this.rng.gauss() * .07 * this.stun; f.to[2] += this.rng.gauss() * .07 * this.stun; }
  }
  private stepSpot(i: number, xi: V3): V3 { const h = sub(this.home(i, .15), this.anchor), p = i ? this.ankle(1) : this.ankle(0), t = add(xi, mul(h, .72)), d = clampLen(flat2(sub(t, p)), .62 * this.k); return [p[0] + d[0], p[1], p[2] + d[2]]; }

  /** Carries the body on the planted feet: hips are pushed up and along, the soles are pushed down and back. */
  private carry(dt: number, height: number, shift: V3, scale: number, lean = 1) {
    const M = this.rig.mass, F = this.feet, g = 9.81, w: number[] = [0, 0], a = [this.ankle(0), this.ankle(1)];
    const tgt = add(this.anchor, shift); const ok = [0, 1].map(i => F[i].planted && F[i].grounded ? 1 : 0); this.support = (ok[0] + ok[1]) ? 1 : 0; if (!this.support) return;
    if (ok[0] && ok[1]) { const ab = flat2(sub(a[1], a[0])), t = clamp(dot(flat2(sub(tgt, a[0])), ab) / (dot(ab, ab) + 1e-5), .08, .92); w[0] = 1 - t; w[1] = t; } else { w[0] = ok[0]; w[1] = ok[1]; }
    const pel = this.b[P.pelvis], ex = sub(tgt, this.com), A = clampLen([ex[0] * 50 + (this.vT[0] - this.vc[0]) * 17, 0, ex[2] * 50 + (this.vT[2] - this.vc[2]) * 17], (this.attack || this.dodge ? 17 : 13) * this.legPower * scale * lean);
    const up = clamp(g + (height - pel.p[1]) * 130 - pel.v[1] * 23, 0, g * (1.75 + .3 * this.legPower)) * Math.min(1, scale * 1.15), f: V3 = [A[0] * M, up * M, A[2] * M];
    pel.addForce(mul(f, .62)); this.b[P.chest].addForce(mul(f, .38));
    for (const i of [0, 1]) if (w[i]) this.b[P.ftL + i * 3].addForceAt(mul(f, -w[i]), this.b[P.ftL + i * 3].toWorld([0, -.02, (F[i].planted ? .0 : 0) * this.k]));
  }

  // ------------------------------------------------------------------ on the feet
  private standing(dt: number, pad: Pad) {
    const { k, side, f, l } = this, B = this.b, pel = B[P.pelvis], chest = B[P.chest], A = this.attack; this.sway += dt; const st = this.stagger, sn = this.stun; this.wobble = damp(this.wobble, sn, 3, dt);
    // anchor follows intent, and is dragged along by a body that got knocked back
    this.anchor = mad(this.anchor, this.vT, dt); const lag = flat2(sub(this.com, this.anchor)), L = len(lag), leash = .1 + .02 * len(this.vT); if (L > leash) this.anchor = mad(this.anchor, lag, (L - leash) / L);
    if (len(this.vT) < .15 && !A) { const m = mul(add(this.ankle(0), this.ankle(1)), .5); this.anchor = [damp(this.anchor[0], m[0], 2.5, dt), 0, damp(this.anchor[2], m[2], 2.5, dt)]; }
    // --- pose synthesis
    let yaw = lerp(GUARD_YAW, -.18, this.calm), twist = 0, lean = .1 - .06 * this.calm, roll = 0, dip = .085 * (1 - .65 * this.calm) + .14 * this.crouch + .035 * this.block, sh = 0, latSh = 0; lean += .22 * this.crouch + .07 * this.block;
    const tired = 1 - this.stamina / 100; lean += .1 * tired; dip += .03 * tired;
    // alive on their feet: a light bounce, weight drifting between the legs, never quite the same twice
    const still = (1 - this.calm) * (A || this.dodge || this.clinch ? .15 : 1) * (1 - .6 * this.block), beat = this.sway * (9.4 + .8 * this.idx) + Math.sin(this.sway * .9 + this.idx) * 1.3, live = still * (1 - .65 * tired) * (1 - sat(st + sn));
    dip += .03 * live * (.5 - .5 * Math.cos(beat)) + .006 * still * Math.sin(this.sway * 2.3); sh += .03 * still * Math.sin(this.sway * 1.55 + this.idx * 2); latSh += .022 * still * Math.sin(this.sway * 1.13 + 1); roll += .035 * still * Math.sin(this.sway * 1.35 + this.idx * 2); yaw += .05 * still * Math.sin(this.sway * 1.9 + 2 * this.idx);
    if (this.dodge) { const D = this.dodge, e = smooth(D.t / .085) * (1 - smooth((D.t - .22) / .17)), s = D.type === 'slipL' ? -1 : D.type === 'slipR' ? 1 : 0; roll += s * side * .5 * e; latSh -= s * .1 * e; yaw += -s * side * .3 * e; if (s) { dip += .07 * e; lean += .14 * e; } if (D.type === 'duck') { dip += .27 * e; lean += .42 * e; } if (D.type === 'pull') { lean -= .5 * e; sh -= .1 * e; } }
    const pn = this.pain; if (pn) { const e = sat(pn.t * 2.5) * pn.k; if (['liver', 'solar', 'ribsL', 'ribsR', 'belly', 'groin', 'sternum'].includes(pn.region)) { lean += .34 * e; dip += .08 * e; roll += (pn.region === 'liver' || pn.region === 'ribsR' ? 1 : pn.region === 'ribsL' ? -1 : 0) * .16 * e * side; } else if (pn.region.startsWith('thigh') || pn.region.startsWith('shin')) { const s = pn.region.endsWith('L') ? 1 : -1; latSh -= s * .07 * e; roll += s * .1 * e * side; } }
    if (sn > .05) { const s = this.sway; roll += .16 * sn * Math.sin(s * 3.1); lean += .14 * sn * Math.sin(s * 2.3 + 1); yaw += .2 * sn * Math.sin(s * 1.7); dip += sn * (.09 + .07 * Math.sin(s * 6.4)); }
    if (this.flinch > .02 && !this.dodge) { const e = this.flinch; if (this.flinchLow === 1) { lean += .13 * e; dip += .035 * e; sh -= .05 * e; } else if (this.flinchLow === 2) { sh -= .04 * e; dip += .015 * e; } else { lean -= .17 * e; sh -= .055 * e; roll += this.flinchSide * side * .13 * e; latSh -= this.flinchSide * .035 * e; dip += .02 * e; } }
    lean += .16 * this.flail * Math.sign(-dot(this.vc, f)) ;
    let yawV = 0, strikeT = -1;
    if (A) {
      const [w, h, r] = A.m.t, sp = (A.m.limb === 'hand' ? 1.16 : 1.18) * this.build.speed * (.8 + .2 * this.stamina / 100) * (1 - .25 * sat(sn)); A.t += dt * sp / (A.t >= 0 && A.t < w && !A.linked ? this.tell : 1); const T = A.t;
      const ph = (t: number, a: number, b: number, c: number) => t < w ? lerp(a, b, smooth(t / w)) : t < w + h ? lerp(b, c, Math.pow(sat((t - w) / h), 1.25)) : lerp(c, a, smooth((t - w - h - .03) / (r * .9)));
      const hipT = T + (A.m.limb === 'hand' ? .055 : .035); yaw = A.m.limb === 'foot' && T > w + h ? lerp(A.m.yaw[1], GUARD_YAW, smooth((T - w - h - .02) / (r * .76))) : ph(hipT, GUARD_YAW, A.m.yaw[0], A.m.yaw[1]); twist = ph(T + .012, 0, A.m.twist[0], A.m.twist[1]); lean = lean * .4 + ph(T, .06, A.m.lean[0], A.m.lean[1]); roll = roll * .5 + ph(T, 0, A.m.roll[0], A.m.roll[1]); dip = dip * .45 + ph(T, .045, A.m.dip[0] + .02, A.m.dip[1] + .02); sh += ph(T, 0, A.m.shift[0], A.m.shift[1]);
      if (hipT > w && hipT < w + h) yawV = (A.m.yaw[1] - A.m.yaw[0]) / h * side * .8; strikeT = T; if (T > w + h + r) { this.attack = null; }
      // eyes on the target until the strike is committed; after that it can only be adjusted a little
      const track = T < w ? (this.foe.dodge ? 12 : 26) : T < w + h ? (this.foe.dodge ? 1.5 : 7) : 0, want = mad(this.aimPoint(A.m), sub(this.foe.b[A.m.aim === 'thigh' || A.m.aim === 'calf' ? P.pelvis : P.head].v, [0, 0, 0]), clamp(w + h - T, 0, .12) * .55); A.aim = lerp3(A.aim, want, 1 - Math.exp(-track * dt));
    }
    if (this.throwing) { const t = this.throwing; yaw += smooth(t.t / .42) * 2.3 * -t.dir * side; dip += .13 * smooth(t.t / .16) * (1 - smooth((t.t - .22) / .3)); lean += .38 * smooth((t.t - .16) / .3); }
    this.recover(dt); const rc = this.rec, pelQ = this.tilt(rc.t, qypr(this.yaw + yaw * side, lean * .42, roll * side * .45), .3, rc.w * .35), chQ = this.tilt(rc.t, qypr(this.yaw + (yaw + twist) * side, lean + .06 + .018 * Math.sin(this.breath * 6.283) * (1 + 2 * tired), roll * side), 1, rc.w);
    // --- balance
    const up = qrot(pel.q, UP), tilt = Math.acos(clamp(up[1], -1, 1)), chUp = qrot(chest.q, UP)[1]; this.own = Math.max(len(this.vT), this.own - 5 * dt); const rush = Math.max(0, len(flat2(this.vc)) - this.own) + Math.max(0, -dot(flat2(this.vc), this.vT)) / Math.max(1, len(this.vT)) * .5, base = clamp(1 - .62 * st - .38 * sn - .75 * sat((rush - 1.7) / 1.3), .12, 1) * (this.thrown ? .1 : 1) * clamp(1.15 - this.relax[0] * .5, .4, 1);
    this.bal = damp(this.bal, base, base < this.bal ? 40 : 5, dt);
    const kick = A && A.m.limb === 'foot' && A.t >= 0 ? A.i : -1; let height = (.985 - dip - rc.d - (kick >= 0 ? .03 : 0)) * k; let shift = add(mul(f, sh), mul(l, latSh));
    if (kick >= 0 && strikeT >= 0) { const [w, h, r] = A!.m.t, e = smooth(strikeT / (w * .8)) * (1 - smooth((strikeT - w - h - r * .45) / (r * .5))), s = sub(this.ankle(1 - kick), this.anchor); shift = add(shift, mul(flat2(s), (A!.m.path === 'push' ? .3 : A!.m.path === 'knee' ? .45 : .74) * e)); }
    // a leg only reaches so far: sink the hips over a long stance instead of pulling a foot off the floor
    const R = (this.rig.thigh + this.rig.shin) * .985; for (const i of [0, 1]) if (i !== kick && this.feet[i].planted) { const h = this.hipPos(i), d = len(flat2(sub(h, this.feet[i].spot))), y = (.078 + .11 * this.feet[i].heel) * k + Math.sqrt(Math.max(.2, R * R - d * d)) + (pel.p[1] - h[1]); height = Math.min(height, Math.max(y, .8 * k)); }
    this.carry(dt, height, shift, this.bal); this.footwork(dt, kick);
    this.offT = this.support ? 0 : this.offT + dt; const sup = 1 - .75 * sat((this.offT - .12) / .2), lim = (kick >= 0 ? 760 : 470) * this.bal * sup; // a quick step may leave the floor for a moment without losing the hips
    this.torqueTo(pel, pelQ, 2100, 210, Math.max(lim, 720 * this.bal * this.bal * sup), [0, yawV, 0]); this.torqueTo(chest, chQ, 900, 85, lim * .75, [0, yawV * 1.15, 0]);
    // --- head
    const T = this.threat(), hq = this.tilt(rc.h, this.lookQ(T, st), 1, rc.w * 1.1); this.spine(dt, chQ, hq, .95 * (1 - .35 * sn), (this.block > .4 ? 1.35 : 1) * (1 - .55 * sat(sn + st * .5)) * (T && T.eta < .16 ? 1.2 : .85));
    // --- legs
    for (const i of [0, 1]) if (i !== kick) {
      const F = this.feet[i], pole = add(mul(qrot(qyaw(this.footYaw(i)), [0, 0, 1]), 1), mul(l, (i ? -1 : 1) * .18)), tip = F.planted ? lerp3(this.ankle(i), this.fp[i].goal, .7) : this.fp[i].goal, turn = A && A.m.limb === 'hand' && F.planted && (A.m.side === 'rear' ? i !== this.lead : i === this.lead && A.m.path !== 'straight') ? clamp((yaw - GUARD_YAW) * (A.m.side === 'rear' ? .85 : 1.1), -1, 1) : 0, heel = (i !== this.lead && F.planted ? .2 : 0) + Math.min(.42, Math.abs(turn) * .5); let fy = F.planted ? F.yaw : F.fromYaw + wrapPi(this.footYaw(i) - F.fromYaw) * sat(F.t / F.dur);
      F.heel = F.planted ? heel : 0; if (turn) { fy += turn * side; B[P.ftL + i * 3].addTorque([0, clamp(wrapPi(fy - f_yaw(B[P.ftL + i * 3])) * 150 - B[P.ftL + i * 3].w[1] * 6, -70, 70), 0]); }
      if (kick >= 0 && F.planted) { fy = this.footYaw(i) + (yaw - GUARD_YAW) * side * .75; F.yaw = fy; B[P.ftL + i * 3].addTorque([0, clamp(wrapPi(fy - f_yaw(B[P.ftL + i * 3])) * 260 - B[P.ftL + i * 3].w[1] * 9, -130, 130), 0]); }
      this.leg(dt, i, tip, pole, qypr(fy, heel + (F.planted ? 0 : -.1), 0), this.bal * .9 + .1, [0, clamp(height - pel.p[1], -.1, .14), 0]);
    }
    if (kick >= 0) this.kickLeg(dt, A!); this.arms(dt, T, strikeT);
    // --- did we lose it?
    this.steady = kick >= 0 ? .8 : Math.max(0, this.steady - dt); const low = pel.p[1] < .56 * k || (this.steady > 0 && st < .6 ? pel.p[1] < .66 * k && chUp < .1 : chUp < .22 || tilt > 1.15); this.tiltT = low ? this.tiltT + dt : 0; if (this.tiltT > .09 || this.thrown > 0 && this.thrown < .02) this.goDown();
    if (this.thrown > 0) this.thrown = Math.max(0, this.thrown - dt);
  }
  private lookQ(T: ReturnType<Fighter['threat']>, st: number): Q4 {
    const h = this.head.p, o = this.foe.mode === 'stand' ? this.foe.head.p : this.foe.com, d = norm(sub(o, h)); let y = Math.atan2(d[0], d[2]), p = -Math.asin(clamp(d[1], -.8, .8)) + .17; const cy = f_yaw(this.b[P.chest]); y = cy + clamp(wrapPi(y - cy), -1.25, 1.25); let r = 0;
    // flinch: tuck and turn away from a strike we can see coming
    if (T && T.eta < .13 && this.stun < .5) { const s = Math.sign(dot(sub(T.a.hand, h), this.l)) || 1; const e = (1 - T.eta / .13) * (T.a.m.aim === 'head' || T.a.m.aim === 'chin' ? 1 : .3); y -= s * .3 * e; p += .22 * e; r += s * .12 * e; }
    if (this.block > .3) p += .16 * this.block; if (this.stun > .1) { r += .22 * this.stun * Math.sin(this.sway * 2.7); p += .2 * this.stun; } p += .1 * (1 - this.stamina / 100) - .1 * st; return qypr(y, p, r);
  }

  /** Both arms: striking, guarding, intercepting, holding, flailing for balance, covering what hurts. */
  private arms(dt: number, T: ReturnType<Fighter['threat']>, strikeT: number) {
    const { k, f, l } = this, A = this.attack, H = this.head.p, C = this.b[P.chest].p, chestQ = this.b[P.chest].q, tired = 1 - this.stamina / 100;
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, isLead = i === this.lead, lat = mul(l, s), blk = this.block; const Hn: V3 = lerp3(H, add(C, [0, .33 * k, 0]), .4);
      let g = add(Hn, add(mul(f, (isLead ? .29 : .17) * k), add(mul(lat, (isLead ? .125 : .11) * k), [0, (isLead ? -.14 : -.15) * k - .1 * tired, 0]))), pole: V3 = add([0, -1, 0], add(mul(lat, .42), mul(f, -.12))), tone = .55 + .25 * blk, kp = 700, kd = 55, F = 150, roll = .5;
      if (!A && this.calm < .5) { const q = this.sway * 3.1 + i * 2.2, z = (1 - blk) * k; g = add(g, add(mul(f, .022 * z * Math.sin(q)), add(mul(lat, .012 * z * Math.sin(q * .7 + 1)), [0, .016 * z * Math.cos(q * 1.3), 0]))); }
      { const e = Math.max(this.flinch * .6, sat(this.cover * 6) * .75) * (1 - blk) * (1 - .6 * sat(this.stun)); if (e > .02 && !(A && A.i === i)) { const lo = this.flinchLow === 1 && this.cover <= 0; g = lerp3(g, add(Hn, lo ? add(mul(f, .17 * k), add(mul(lat, .1 * k), [0, -.24 * k, 0])) : add(mul(f, .17 * k), add(mul(lat, .08 * k), [0, .0 * k, 0]))), e); kp = lerp(kp, 1500, e); kd = lerp(kd, 90, e); F = lerp(F, 340, e); tone += .2 * e; } }
      if ((this.retract[i] -= dt) > 0) { kp = 2300; kd = 115; F = 480; tone = .9; } // snaps straight back to the chin
      if (blk > .02) { const gb = this.crouch > .4 ? add(Hn, add(mul(f, .16 * k), add(mul(lat, .1 * k), [0, -.12 * k, 0]))) : add(Hn, add(mul(f, .165 * k), add(mul(lat, .075 * k), [0, .005 * k, 0]))); g = lerp3(g, gb, blk); kp = lerp(kp, 1700, blk); kd = lerp(kd, 95, blk); F = lerp(F, 420, blk); pole = add([0, -1, 0], add(mul(lat, .12), mul(f, .05))); roll = 1.2; }
      if (this.calm > .02) { const q = this.calm; g = lerp3(g, add(C, add(mul(lat, .27 * k), add(mul(f, .05 * k), [0, -.43 * k, 0]))), q); pole = lerp3(pole, add(mul(lat, .5), add(mul(f, -.8), [0, -.2, 0])), q); kp = lerp(kp, 260, q); kd = lerp(kd, 30, q); F = lerp(F, 70, q); tone = lerp(tone, .3, q); roll = lerp(roll, 0, q); }
      const p = this.pain; if (p && blk < .5) { const e = sat(p.t * 2) * p.k * .85, near = (r: string) => (r.endsWith('L') ? i === 0 : r.endsWith('R') ? i === 1 : r === 'liver' ? i === 1 : i !== this.lead); if (/liver|ribs|solar|belly/.test(p.region) && near(p.region)) g = lerp3(g, add(C, add(mul(f, .17 * k), add(mul(lat, .1 * k), [0, -.17 * k, 0]))), e); else if (/eye|nose|mouth|cheek|jaw|chin|temple/.test(p.region) && near(p.region)) g = lerp3(g, add(H, add(mul(f, .13 * k), mul(lat, .05 * k))), e); }
      // meet the strike: put the forearm on the line between fist and target
      if (T && blk > .25 && T.eta < .3 && !(T.a.m.aim === 'thigh' || T.a.m.aim === 'calf')) {
        const from = this.foe.b[(T.a.m.limb === 'hand' ? P.haL : P.ftL) + T.a.i * 3].p, d = sub(from, T.p), sd = dot(d, l), curved = T.a.m.path === 'hook' || T.a.m.path === 'round' || T.a.m.path === 'over' || T.a.m.path === 'elbow', mine = curved ? (T.a.i === 0 ? i === 1 : i === 0) : (Math.abs(sd) < .05 ? !isLead : sd > 0 ? i === 0 : i === 1);
        const n = curved ? norm(add(mul(lat, 1), mul(f, .5))) : norm(d, f), q = mad(T.p, n, (T.a.m.limb === 'foot' ? .15 : .115) * k), e = blk * sat((.3 - T.eta) / .1); if (mine) { g = lerp3(g, add(q, [0, (T.a.m.aim === 'body' || T.a.m.aim === 'liver' ? .1 : .055) * k, 0]), e * .92); kp = 2800; kd = 125; F = 650; tone = 1.05; } else if (T.a.m.limb === 'foot') { g = lerp3(g, mad(q, lat, .05), .6 * e); kp = 2200; F = 500; }
      }
      const R = this.parry; if (R && R.i === i) { const from = this.foe.b[P.faL + (T ? T.a.i : 0) * 3].p; const e = smooth(R.t / .06) * (1 - smooth((R.t - .14) / .12)); g = lerp3(g, add(from, mul(lat, -.12)), e); kp = 3200; kd = 130; F = 600; tone = 1.1; }
      if (this.flail > .05 && !(A && A.i === i && A.m.limb === 'hand')) { const w = this.sway * 11 + i * 2.4; g = lerp3(g, add(C, add(mul(lat, (.46 + .06 * Math.sin(w)) * k), add(mul(f, (.12 + .16 * Math.cos(w)) * k), [0, (.12 + .15 * Math.sin(w)) * k, 0]))), .85 * this.flail); pole = add([0, -1, 0], mul(lat, .8)); }
      // reach for a wall we are about to hit
      const v = flat2(this.vc), sp = len(v); if (sp > .9 && !A) { const d = norm(v), r = this.world.raycast(C, d, .75); if (r < .75 && dot(d, lat) > -.25) { g = lerp3(g, mad(C, d, Math.max(.2, r - .06)), .8); F = 380; } }
      if (this.reach > 0 || this.clinch?.holder) { const t = this.foe.b[P.neck].p, ch = this.foe.b[P.chest]; g = isLead ? add(t, add(mul(f, .06), mul(lat, .05))) : ch.toWorld([s * -.15 * k, -.02, .03]); g = mad(g, f, .02); kp = 2600; kd = 130; F = 520; tone = 1; pole = add([0, -1, 0], mul(lat, .6)); } else if (this.clinch) { const ch = this.foe.b[P.chest]; g = add(ch.p, add(mul(lat, .16 * k), [0, .02 + .06 * Math.sin(this.sway * 9 + i) * sat(this.struggle), 0])); kp = 1500; kd = 90; F = 260 + 200 * sat(this.struggle); }
      if (this.throwing) { kp = 4200; kd = 170; F = 820; tone = 1.1; }
      let el: V3 | undefined;
      if (A && A.m.limb === 'hand' && A.t >= 0) {
        const [w, h, r] = A.m.t, me = A.i === i;
        if (me) {
          const S = this.shoulder(i); if (A.m.path === 'elbow') { const e = this.elbowPath(A, i, strikeT); if (e) { el = e.p; const q = this.ep[i], bd = this.arm_frc(A); if (strikeT > w * .5 && strikeT < w + h + .03) { q.on = true; q.kp = 3400; q.kd = 150; q.maxF = bd; q.goal = e.p; q.gv = e.v; } g = add(C, add(mul(f, .2 * k), add(mul(lat, -.02), [0, .16 * k, 0]))); tone = 1.1; F = 120; } }
          else if (strikeT < w + h + .035) {
            const q = this.handPath(A, i, strikeT, g); const e2 = this.handPath(A, i, strikeT + dt, g); g = q.p; pole = q.pole; const striking = strikeT > w; kp = striking ? 4200 : 1800; kd = striking ? 175 : 110; F = striking ? this.arm_frc(A) : 330; tone = striking ? 1.15 * A.m.firm : .9; roll = A.m.path === 'upper' ? -1.2 : A.m.path === 'hook' ? .4 : lerp(.3, 1.45, sat((strikeT - w) / h)); this.gvOverride = mul(sub(e2.p, q.p), 1 / dt);
            if (striking && !A.whooshed && strikeT > w + h * .45) { A.whooshed = true; this.emit({ type: 'whoosh', p: this.b[P.haL + i * 3].p, k: sat(A.m.force / 720) * (.6 + .4 * this.stamina / 100) }); }
            // cannot reach past a straight arm
            const d = sub(g, S), L = len(d), mx = (this.rig.upper + this.rig.fore + .05 * k) * .995; if (L > mx) { g = mad(S, d, mx / L); this.gvOverride = clampLen(this.gvOverride, 11); }
          } else { const e = smooth((strikeT - w - h - .035) / (r * .55)); g = lerp3(this.b[P.haL + i * 3].p, g, .35 + .65 * e); kp = 1500; kd = 85; F = 380; tone = .9; }
          A.hand = this.b[P.haL + i * 3].p;
        } else { g = lerp3(g, add(Hn, add(mul(f, .14 * k), add(mul(lat, .1 * k), [0, -.05 * k, 0]))), .8); }
      }
      const inj = this.broken[i ? 'handR' : 'handL'] ? .72 : 1, off = this.relax[2 + i], tn = tone * inj * (1 - .4 * this.stun), hp = this.hp[i], held = this.grip[i].on;
      hp.on = !held && !el; hp.kp = kp; hp.kd = kd; hp.maxF = F * (1 - .8 * off) * (1 - .5 * this.stun) * (.72 + .28 * this.stamina / 100) * inj * this.build.power * this.rig.mass / 84; const gv = this.gvOverride ?? clampLen(mul(sub(g, this.prevGoal[i]), 1 / dt), 9); this.gvOverride = null; hp.gv = clampLen(gv, 17); hp.goal = g; this.prevGoal[i] = g; this.goal[i] = g;
      this.arm(dt, i, g, pole, tn, roll, el);
    }
    void chestQ;
  }
  private gvOverride: V3 | null = null;
  private arm_frc(A: Attack) { return A.m.force * 1.3 * (this.parried > 0 ? .2 : 1); }
  private handPath(A: Attack, i: number, t: number, guard: V3): { p: V3; pole: V3 } {
    const { f, l, k } = this, s = i ? -1 : 1, lat = mul(l, s), [w, h] = A.m.t, S = this.shoulder(i), aim = A.aim, C = this.b[P.chest].p; let load: V3, ctl: V3 | null = null, end: V3, pole: V3; const dir = norm(sub(aim, S), f), th = A.m.through;
    switch (A.m.path) {
      case 'hook': load = add(C, add(mul(lat, .3 * k), add(mul(f, .16 * k), [0, (A.m.aim === 'liver' ? -.12 : .13) * k, 0]))); ctl = add(aim, add(mul(lat, .36 * k), mul(f, -.1 * k))); end = add(aim, add(mul(lat, -th), mul(f, .03))); pole = add(mul(lat, 1), [0, A.m.aim === 'liver' ? -.5 : .35, 0]); if (A.m.aim === 'liver') pole = mad(pole, f, -.3); break;
      case 'upper': load = add(C, add(mul(lat, .14 * k), add(mul(f, .17 * k), [0, -.16 * k, 0]))); ctl = add(aim, add(mul(f, -.08 * k), [0, -.38 * k, 0])); end = add(aim, add(mul(f, .05), [0, th, 0])); pole = add([0, -1, 0], add(mul(f, -.6), mul(lat, .2))); break;
      case 'over': load = add(this.head.p, add(mul(lat, .24 * k), add(mul(f, .04), [0, .02 * k, 0]))); ctl = add(aim, add(mul(lat, .24 * k), add(mul(f, -.16 * k), [0, .24 * k, 0]))); end = add(aim, add(mul(f, th * .8), add(mul(lat, -.05), [0, -.09 * k, 0]))); pole = add(mul(lat, 1), [0, .55, 0]); break;
      default: load = add(guard, mul(dir, -.07 * k)); end = mad(aim, dir, th); pole = add([0, -1, 0], mul(lat, .55)); if (A.m.side === 'rear' && A.m.aim !== 'body') ctl = add(lerp3(load, end, .5), add(mul(lat, .07 * k), [0, .06 * k, 0])); // over and outside the lead hand
    }
    if (t < w) { const e = smooth(t / w); return { p: lerp3(A.from, load, e), pole }; }
    const x = sat((t - w) / h), e = Math.pow(x, 1.55), a = load; if (!ctl) return { p: lerp3(a, end, e), pole };
    const u = 1 - e; return { p: [0, 1, 2].map(n => u * u * a[n] + 2 * u * e * ctl![n] + e * e * end[n]) as V3, pole };
  }
  private elbowPath(A: Attack, i: number, t: number): { p: V3; v: V3 } | null {
    const { f, l, k } = this, s = i ? -1 : 1, lat = mul(l, s), [w, h] = A.m.t; if (t > w + h + .1) return null; const S = this.shoulder(i), load = add(S, add(mul(lat, .26 * k), add(mul(f, .02), [0, .1 * k, 0]))), ctl = add(A.aim, add(mul(lat, .27 * k), add(mul(f, -.12 * k), [0, .17 * k, 0]))), end = add(A.aim, add(mul(lat, -A.m.through), mul(f, .05)));
    const at = (t: number): V3 => { if (t < w) return lerp3(this.b[P.faL + i * 3].toWorld(this.ep[i].lb), load, smooth(t / w)); const e = Math.pow(sat((t - w) / h), 1.4), u = 1 - e; return [0, 1, 2].map(n => u * u * load[n] + 2 * u * e * ctl[n] + e * e * end[n]) as V3; }; const p = at(t), q = at(t + .008); return { p, v: clampLen(mul(sub(q, p), 125), 9) };
  }
  private kickLeg(dt: number, A: Attack) {
    const { f, l, k } = this, i = A.i, s = i ? -1 : 1, lat = mul(l, s), [w, h, r] = A.m.t, t = A.t, F = this.feet[i], H = this.hipPos(i), aim = A.aim, th = A.m.through; F.planted = false; F.t = F.dur; let g: V3, v: V3 = [0, 0, 0], pole: V3, knee: V3 | undefined;
    const end = w + h + .03, power = this.legPower * (1 - .7 * this.relax[4 + i]) * this.build.power * this.rig.mass / 84 * (.7 + .3 * this.stamina / 100) * (this.parried > 0 ? .3 : 1);
    const at = (t: number): V3 => {
      const x = sat((t - w) / h);
      if (A.m.path === 'push') { const ch = add(H, add(mul(f, .34 * k), [0, -.12 * k, 0])); if (t < w) return lerp3(A.from, ch, smooth(t / w)); return lerp3(ch, mad(aim, norm(sub(aim, H)), th), Math.pow(x, 1.4)); }
      if (A.m.path === 'knee') { const ch = add(H, add(mul(f, .22 * k), [0, -.32 * k, 0])); if (t < w) return lerp3(this.b[P.shL + i * 3].toWorld(this.kp[i].lb), ch, smooth(t / w)); return lerp3(ch, add(aim, mul(norm(add(f, [0, .35, 0])), th)), Math.pow(x, 1.4)); }
      const hd = A.m.aim === 'head' ? .09 * k : 0, hi = aim[1] + hd, ch: V3 = add(H, add(mul(lat, .36 * k), add(mul(f, -.02), [0, clamp((hi - H[1]) * .5 - .22 + hd, -.62, .22) * k, 0]))); if (t < w) return lerp3(A.from, ch, smooth(t / w));
      const c = add(aim, add(mul(lat, .55 * k), add(mul(f, -.1 * k), [0, hd, 0]))), e = add(aim, add(mul(lat, -th), add(mul(f, .06), [0, hd * .3, 0]))), q = Math.pow(x, 1.45), u = 1 - q; return [0, 1, 2].map(n => u * u * ch[n] + 2 * u * q * c[n] + q * q * e[n]) as V3;
    };
    if (t < end) { g = at(t); v = clampLen(mul(sub(at(t + dt), g), 1.15 / dt), 19); } else { const e = smooth((t - end) / (r * .62)), hm = this.home(i), fold = add(H, add(mul(lat, .26 * k), add(mul(f, .16 * k), [0, -.42 * k, 0]))), back = lerp3(fold, [hm[0], .09 * k, hm[2]], smooth((e - .35) / .65)); g = lerp3(A.m.path === 'knee' ? this.b[P.shL + i * 3].toWorld(this.kp[i].lb) : this.ankle(i), back, .55 + .45 * e); if (t > end + r * .3 && A.m.path === 'knee') g = [hm[0], .09 * k, hm[2]]; const late = t > end + r * .72; if (late || t > end + .04 && this.slip > .2) { this.attack = null; const a = this.ankle(i); F.from = a; F.to = [hm[0], a[1], hm[2]]; F.t = .02; F.dur = late ? .22 : .17; F.lift = .0; F.fromYaw = f_yaw(this.b[P.ftL + i * 3]); this.fp[i].goal = a; } }
    const isKnee = A.m.path === 'knee' && t < end + r * .3, P_ = isKnee ? this.kp[i] : this.fp[i], strike = t > w * .75; P_.on = true; P_.goal = g; P_.gv = v; P_.kp = strike ? 3600 : 2400; P_.kd = strike ? 230 : 160; P_.maxF = (t < end ? (strike ? A.m.force * 1.25 : 800) : 520) * power;
    const sw = sat((t - w * .6) / h); pole = A.m.path === 'round' ? norm(add(mul(f, .75), add(mul(lat, lerp(.55, -.85, sw)), [0, .35, 0]))) : norm(add(f, [0, .45, 0])); if (isKnee) knee = g;
    if (strike && !A.whooshed && t > w + h * .4) { A.whooshed = true; this.emit({ type: 'whoosh', p: this.b[P.ftL + i * 3].p, k: .75 + .25 * sat(A.m.force / 1100) }); } A.hand = this.b[P.ftL + i * 3].p;
    const shinQ = this.b[P.shL + i * 3].q, point = A.m.path === 'push' ? -.15 : .75; this.leg(dt, i, g, pole, t < end ? qmul(shinQ, qaxis([1, 0, 0], point)) : qypr(this.footYaw(i), 0, 0), 1.1 * power + .1, [0, 0, 0], knee);
  }

  // ------------------------------------------------------------------ grappling
  private grapple(dt: number) {
    const o = this.foe;
    if (this.reach > 0) {
      this.reach -= dt; if (this.mode !== 'stand' || this.stagger > .5) this.reach = 0;
      if (!this.clinch && this.reach < .4 && o.mode === 'stand' && this.gap < 1.02) {
        let n = 0; for (const i of [0, 1]) { const h = this.b[P.haL + i * 3].p; if (dist(h, o.b[P.neck].p) < .29 || dist(h, o.b[P.chest].p) < .33 || dist(h, o.shoulder(0)) < .22 || dist(h, o.shoulder(1)) < .22 || dist(h, o.b[P.uaL].p) < .17 || dist(h, o.b[P.uaR].p) < .17) n++; }
        if (n && !(o.dodge && o.dodge.t < .25)) { this.reach = 0; const hold = .55 + .45 * this.stamina / 100; this.clinch = { t: 0, holder: true, hold }; o.clinch = { t: 0, holder: false, hold }; o.attack = null; o.struggle = 0; this.attack = null; this.emit({ type: 'grab', p: o.b[P.chest].p, k: .7 });
          for (const i of [0, 1]) { const g = this.grip[i], tg = i === this.lead ? o.b[P.neck] : o.b[P.chest]; g.on = true; g.anchor = tg; g.la = i === this.lead ? [0, .0, -.05 * this.k] : [(i ? -1 : 1) * -.155 * this.k, -.03, .0]; g.maxF = 700; } }
      }
    }
    const c = this.clinch; if (!c) { for (const g of this.grip) g.on = false; return; } c.t += dt; if (!c.holder) return;
    c.hold -= dt * (.12 + .2 * (1 - this.stamina / 100)) + dt * o.struggle * .95; this.stamina = Math.max(0, this.stamina - dt * 3); for (const [i, g] of this.grip.entries()) { const punching = this.attack && this.attack.m.limb === 'hand' && this.attack.i === i; g.on = !punching; g.maxF = 720 * sat(c.hold * 2 + .3); }
    const release = (why: string) => { this.clinch = null; o.clinch = null; this.throwing = null; for (const g of this.grip) g.on = false; this.emit({ type: 'release', p: o.b[P.chest].p, k: .4, name: why }); };
    const th = this.throwing;
    if (th) {
      th.t += dt; const M = o.rig.mass, side = mul(this.l, th.dir), op = o.b[P.pelvis], oc = o.b[P.chest], me = this.b[P.pelvis];
      if (th.t > .12) { o.thrown = Math.max(o.thrown, .25); o.stagger = 1; }
      if (th.t > .14 && th.t < .4) { const up = th.trip ? 4 : 13.5, F: V3 = add([0, M * up, 0], add(mul(side, M * 6), mul(this.f, -M * 4))); op.addForce(mul(F, .7)); oc.addForce(mul(F, .3)); me.addForce(mul(F, -.55)); const ax = norm(cross(UP, side)); op.addTorque(mul(ax, -M * 1.2)); oc.addTorque(mul(ax, M * 3.4)); }
      if (th.t >= .4 && th.t < .56) { const F: V3 = add(mul(side, M * 13), [0, -M * 7, 0]); oc.addForce(mul(F, .6)); op.addForce(mul(F, .4)); me.addForce(mul(F, -.35)); }
      if (th.t > .56) { release('throw'); o.goDown(); o.safeT = 0; this.emit({ type: 'throw', p: o.com, k: 1 }); this.stagger = .1; }
      return;
    }
    if (c.hold <= 0 || c.t > 4.5 || this.mode !== 'stand' || o.mode !== 'stand' || this.gap > 1.0 || this.stagger > .75) { const broke = o.struggle > .3; release('break'); if (broke && o.mode === 'stand') { this.b[P.chest].impulse(mul(o.f, 34), this.b[P.chest].p); o.b[P.chest].impulse(mul(o.f, -20), o.b[P.chest].p); this.stagger = Math.max(this.stagger, .35); } }
  }

  // ------------------------------------------------------------------ falling, lying, rising
  goDown() {
    if (this.mode === 'fall' || this.mode === 'down' || this.mode === 'out') return; this.setMode('fall'); this.attack = null; this.dodge = null; this.block = 0; this.reach = 0; this.thrown = 0; this.lowT = 0; const v = flat2(this.vc); this.fallDir = norm(len(v) > .25 ? v : flat2(qrot(this.b[P.chest].q, UP)), mul(this.f, -1)); this.emit({ type: 'topple', p: this.com, k: .7 });
  }
  private pose(dt: number, lean: number, hips: number, knees: number, tone: number, neck: number) {
    const id: Q4 = qaxis([1, 0, 0], lean * .5); this.drive(dt, 'waist', id, tone, 0); this.drive(dt, 'thorax', id, tone, 0); this.drive(dt, 'neck', qaxis([1, 0, 0], .18), neck, 0, 1); this.drive(dt, 'head', qaxis([1, 0, 0], .16), neck, 0, 1);
    for (const i of [0, 1]) { const L = i ? 'R' : 'L', d = i === this.lead ? 1.15 : .85; this.drive(dt, 'hip' + L, qmul(qaxis([1, 0, 0], -hips * d), qaxis([0, 0, 1], (i ? -1 : 1) * .12)), tone, 0, 4 + i); this.drive(dt, 'kn' + L, qaxis([1, 0, 0], knees * d), tone, 0, 4 + i); this.drive(dt, 'an' + L, qaxis([1, 0, 0], .25), tone, 0, 4 + i); }
  }
  private falling(dt: number) {
    // brace: tuck the chin, get the hands between the body and the floor
    const aware = this.conscious * (1 - .6 * sat(this.stun)), C = this.b[P.chest].p; this.pose(dt, .5, .65, .8, .16 + .26 * aware, .25 + .65 * aware);
    for (const i of [0, 1]) { const s = i ? -1 : 1, S = this.shoulder(i), g: V3 = add([C[0], .04, C[2]], add(mul(this.fallDir, .34), mul(this.l, s * .27))); this.arm(dt, i, g, add(mul(this.l, s), [0, .3, 0]), .2 + .5 * aware); const h = this.hp[i]; h.on = aware > .4 && S[1] < 1.3; h.goal = g; h.gv = [0, 0, 0]; h.kp = 500; h.kd = 45; h.maxF = 190 * aware; }
    const slow = len(this.vc) < .55 && this.com[1] < .5; this.lowT = slow ? this.lowT + dt : 0; if (this.lowT > .18 || this.modeT > 2.2) { this.downs++; this.setMode(this.conscious < .3 ? 'out' : 'down'); this.downT = .45 + 1.5 * sat(this.trauma * .8 + this.stun * .5) + (100 - this.vital) * .009; this.riseT = 0; this.emit({ type: 'down', p: this.com, k: 1 }); }
  }
  private grounded(dt: number) {
    this.riseT += dt; const w = Math.sin(this.time * 2.6 + this.idx), t = .1 + .1 * sat(this.riseT); this.pose(dt, .7 + .1 * w, .8 + .15 * w, 1.1, t, .35);
    for (const i of [0, 1]) { const p = this.pain, head = !p || /eye|nose|chin|jaw|mouth|cheek|temple|skull|fore/.test(p.region), g = head ? this.head.toWorld([(i ? -1 : 1) * .07, 0, .12]) : this.b[P.belly].toWorld([(i ? -1 : 1) * .08, .05, .13]); this.arm(dt, i, g, [0, 0, 1], i === this.lead ? .22 : .32); }
    if (this.conscious < .3) { this.setMode('out'); return; } if (this.riseT > this.downT && this.vital > 0) { this.setMode('rise'); this.riseDur = 1.15 + .9 * (1 - this.vital / 100) + .5 * this.stun; this.riseFrom = { p: this.b[P.pelvis].p.slice() as V3, q: this.b[P.pelvis].q.slice() as Q4, c: this.b[P.chest].q.slice() as Q4 }; this.anchor = flat2(this.com); this.emit({ type: 'grunt', p: this.head.p, k: .6 }); }
  }
  /** Sit up, get the feet underneath, drive up through the legs. */
  private rising(dt: number) {
    const { k } = this, t = sat(this.modeT / this.riseDur), pel = this.b[P.pelvis], chest = this.b[P.chest], R = this.riseFrom!, M = this.rig.mass; this.anchor = [damp(this.anchor[0], this.com[0], 3, dt), 0, damp(this.anchor[2], this.com[2], 3, dt)];
    const crouchQ = qypr(this.yaw + GUARD_YAW * this.side, .55, 0), standQ = qypr(this.yaw + GUARD_YAW * this.side, .1, 0), foldQ = qypr(this.yaw + GUARD_YAW * this.side, .95, 0), e1 = smooth(t / .45), e2 = smooth((t - .45) / .55), pq = qslerp(qslerp(R.q, crouchQ, e1), standQ, e2), cq = qslerp(qslerp(R.c, foldQ, e1), standQ, e2);
    const hgt = lerp(lerp(Math.max(.16, R.p[1]), .42 * k, e1), .9 * k, e2), a = clamp(9.81 + (hgt - pel.p[1]) * 90 - pel.v[1] * 15, 0, 17), F: V3 = [(this.anchor[0] - pel.p[0]) * M * 14 - pel.v[0] * M * 5, a * M, (this.anchor[2] - pel.p[2]) * M * 14 - pel.v[2] * M * 5]; const s = .55 + .45 * smooth(this.modeT / .3);
    pel.addForce(mul(F, .6 * s)); chest.addForce(mul(F, .4 * s)); this.torqueTo(pel, pq, 620, 75, 260 * s); this.torqueTo(chest, cq, 520, 60, 230 * s);
    this.spine(dt, cq, qslerp(this.head.q, this.lookQ(null, 0), .4 + .6 * e2), .8, .8);
    for (const i of [0, 1]) { const h = this.home(i), g: V3 = [h[0], .09 * k + .06 * Math.sin(Math.PI * e1), h[2]], P_ = this.fp[i], F2 = this.feet[i]; P_.on = t < .96; P_.goal = lerp3(this.ankle(i), g, .25 + .75 * e1); P_.gv = [0, 0, 0]; P_.kp = 900; P_.kd = 90; P_.maxF = 330; F2.planted = true; F2.yaw = this.footYaw(i); this.leg(dt, i, g, add(this.f, mul(this.l, (i ? -1 : 1) * .35)), qypr(F2.yaw, 0, 0), .55 + .45 * e2);
      const S = this.shoulder(i), hand: V3 = t < .5 ? [S[0] + this.f[0] * .12 + this.l[0] * (i ? -.16 : .16), .05, S[2] + this.f[2] * .12 + this.l[2] * (i ? -.16 : .16)] : add(this.b[P.chest].p, add(mul(this.f, .28), add(mul(this.l, (i ? -1 : 1) * .12), [0, .2, 0]))); this.arm(dt, i, hand, add([0, -1, 0], mul(this.l, (i ? -1 : 1) * .7)), .6); }
    if (t >= 1) { const up = qrot(pel.q, UP)[1]; if (up > .8 && pel.p[1] > .74 * k) { for (const i of [0, 1]) { this.feet[i].planted = true; this.feet[i].fresh = true; } this.setMode('stand'); this.bal = .55; this.safeT = .5; this.tiltT = -.35; this.stagger = Math.max(this.stagger, .15); this.emit({ type: 'up', k: 1 }); } else if (this.modeT > this.riseDur + 1.4) { this.setMode('down'); this.downT = .4; this.riseT = 0; } }
  }
  /** Unconscious. The brief rigid "fencing" arm is what a real concussive knockout looks like. */
  private limp(dt: number) {
    this.fence = Math.max(0, this.fence - dt * .55); const f = smooth(this.fence); this.pose(dt, .05, .12, .12, .025 + .02 * f, .04);
    for (const i of [0, 1]) { const S = this.shoulder(i), q = this.b[P.chest].q, g = i === this.lead ? add(S, qrot(q, [0, .25, .5])) : add(S, qrot(q, [0, .1, .16])); this.arm(dt, i, g, [0, -1, 0], .03 + .3 * f); }
  }

  /** Eyelids, jaw, gaze and muscle tension for the renderer. */
  private express(dt: number) {
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = this.rng.range(1.6, 5); this.blink = 1; } const T = this.threat(), out = this.mode === 'out', wince = this.pain ? sat(this.pain.t * 3) * .5 : 0, fl = T && T.eta < .07 ? .85 : 0; let c = Math.max(this.blink, wince, fl, this.stagger > .6 ? .8 : 0, .3 * this.stun); if (out) c = .86; this.lid = damp(this.lid, c, 34, dt); this.blink = Math.max(0, this.blink - dt * 9);
    const tired = 1 - this.stamina / 100, ex = Math.max(0, Math.sin(this.breath * 6.283)), j = out ? .55 : Math.max(.75 * tired * (.45 + .55 * ex), this.stagger * .8, this.attack && this.attack.t > this.attack.m.t[0] ? .28 : 0, this.broken.jaw ? .3 : 0); this.jaw = damp(this.jaw, j, 14, dt);
    const h = this.head, o = this.foe.head.p; this.gaze = out ? [.1, .5, 1] : norm(h.toLocal(o), [0, 0, 1]); let s = 0; for (const J of this.rig.joints) s += J.load; this.tension = damp(this.tension, sat(s / 2600), 10, dt);
  }
  lid = 0;
}
const flat2 = (a: V3): V3 => [a[0], 0, a[2]];
/** Heading of a body's forward axis. */
export const f_yaw = (b: Body) => { const z = qrot(b.q, [0, 0, 1]); return Math.atan2(z[0], z[2]); };
