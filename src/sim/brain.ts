// Opponent AI. It only sees what a person would see, after a human reaction
// delay, and only acts through the same pad a player uses.
import { Rng, clamp, sat, sub, mul, dot } from '../core/math.ts';
import { type Fighter, type Pad, emptyPad, type Attack } from './fighter.ts';
import { type Button } from './moves.ts';
import { P } from './anatomy.ts';

type Key = { b: Button; up?: 1; down?: 1; fwd?: 1; back?: 1 };
const K: Record<string, Key> = {
  jab: { b: 'lp' }, cross: { b: 'rp' }, hook: { b: 'lp', fwd: 1 }, rhook: { b: 'rp', fwd: 1 }, over: { b: 'rp', back: 1 }, upper: { b: 'lp', up: 1 }, rupper: { b: 'rp', up: 1 }, bjab: { b: 'lp', down: 1 }, bcross: { b: 'rp', down: 1 }, liver: { b: 'lp', down: 1, fwd: 1 },
  teep: { b: 'lk' }, round: { b: 'rk' }, high: { b: 'rk', up: 1 }, low: { b: 'rk', down: 1 }, calf: { b: 'lk', down: 1 }, lhigh: { b: 'lk', up: 1 }, knee: { b: 'rk', fwd: 1 }, lknee: { b: 'lk', fwd: 1 } };
const COMBOS: [string[], number, number][] = [ // sequence, ideal opening range, weight
  [['jab'], 1.02, 3], [['jab', 'jab'], 1.02, 2], [['jab', 'cross'], 1.0, 4], [['jab', 'cross', 'hook'], .95, 3], [['cross', 'hook'], .95, 2], [['jab', 'cross', 'low'], 1.0, 2], [['hook', 'liver'], .85, 2], [['jab', 'over'], 1.0, 1.4], [['bjab', 'over'], .95, 1.2], [['upper', 'cross'], .8, 1.2], [['rupper', 'hook'], .8, 1.3],
  [['low'], 1.12, 2.4], [['calf'], 1.12, 1.8], [['teep'], 1.12, 2], [['round'], 1.12, 1.6], [['high'], 1.08, .8], [['lhigh'], 1.05, .5], [['jab', 'cross', 'high'], 1.0, .7], [['bcross', 'hook'], .9, 1.4], [['knee'], .72, 1.6], [['jab', 'rhook', 'liver'], .9, 1.2], [['liver', 'hook', 'cross'], .84, 1.4]];
export interface Style { aggression: number; kicks: number; grapple: number; body: number }
export const STYLES: Style[] = [{ aggression: .55, kicks: .55, grapple: .5, body: 1 }, { aggression: .6, kicks: 1.5, grapple: .4, body: .9 }, { aggression: .7, kicks: .6, grapple: 2.4, body: 1.1 }, { aggression: .75, kicks: .9, grapple: .3, body: 1.2 }];

/** What separates an easy night from a hard one. */
interface Skill {
  react: number;      // seconds before it answers a strike it has seen
  guard: number;      // chance of answering at all
  parry: number; slip: number; counter: number;
  pace: number;       // pause between its own attacks (1 = relentless)
  combo: number;      // longest combination
  give: number;       // share of its real power that it uses on a person
  speed: number;      // how sharply it moves
  mercy: number;      // seconds it stands off after hurting you or watching you get up
  tell: number;       // how much its first strike is telegraphed to a person
  mash: number;       // how fast it fights out of a clinch or off the floor
}
export const SKILL: Skill[] = [
  { react: .44, guard: .12, parry: 0, slip: .05, counter: 0, pace: 2.6, combo: 2, give: .44, speed: .84, mercy: 1.8, mash: .5, tell: 1.9 },
  { react: .36, guard: .24, parry: .05, slip: .15, counter: .12, pace: 1.6, combo: 3, give: .68, speed: .94, mercy: .8, mash: .38, tell: 1.5 },
  { react: .3, guard: .36, parry: .12, slip: .28, counter: .34, pace: 1.35, combo: 4, give: .74, speed: 1, mercy: .3, mash: .28, tell: 1.2 },
  { react: .2, guard: .64, parry: .28, slip: .34, counter: .62, pace: 1, combo: 4, give: 1, speed: 1.03, mercy: 0, mash: .2, tell: 1 }];

export class Brain {
  private rest = 0; private S: Skill; private out = 0; private feint = 0; private struck = 9;
  private plan: string[] = []; private wait = .8; private seen: Attack | null = null; private seenT = 0; private answer = ''; private hold = 0; private strafe = 0; private strafeT = 0; private wantGap = 1.3; private mash = 0; private poke = 0;
  constructor(public f: Fighter, public level: number, public style: Style, public rng: Rng, person = false) { this.S = SKILL[level]; if (person) { f.give = this.S.give; f.tell = this.S.tell; f.build = { ...f.build, speed: f.build.speed * this.S.speed }; } }
  think(dt: number): Pad {
    const p = emptyPad(), { f, rng, style, S } = this, o = f.foe, L = this.level, g = f.gap, tired = f.stamina < 28;
    if (f.mode !== 'stand') { if ((this.mash -= dt) < 0) { this.mash = S.mash; p.press.push('lp'); } return p; }
    if (f.clinch) return this.inClinch(p, dt);
    if (o.mode !== 'stand') { this.plan = []; this.wait = .5; this.rest = S.mercy; p.fwd = g < 1.7 ? -1 : 0; return p; }
    // --- see it coming
    const T = f.threat();
    if (T && T.a !== this.seen) { this.seen = T.a; this.seenT = S.react + rng.range(-.04, .04) + (f.stun > .2 ? .12 : 0) - (T.a.m.t[0] > .15 ? .03 : 0); const sk = S.guard - (tired ? .12 : 0) - .1 * (f.hurt.eyeL || 0 + (f.hurt.eyeR || 0) > 50 ? 1 : 0); this.answer = rng.chance(sk) ? (rng.chance(S.parry) ? 'parry' : rng.chance(S.slip) && f.stamina > 25 && T.a.m.limb === 'hand' ? 'slip' : 'block') : ''; }
    if (T && T.a === this.seen && this.answer && T.a.t > this.seenT * .55) {
      if (this.answer === 'block') { this.hold = .28 + rng.next() * .15; if (T.a.m.aim === 'body' || T.a.m.aim === 'liver') p.down = true; } else if (this.answer === 'parry' && T.eta < .13) { this.hold = .15; this.answer = ''; } else if (this.answer === 'slip' && T.eta < .16 && !f.attack) { p.press.push('dodge'); this.answer = ''; if (rng.chance(S.counter)) { this.plan = [rng.pick(['cross', 'hook', 'liver', 'rhook'])]; this.wait = .12; } }
    }
    if (this.hold > 0) { this.hold -= dt; p.block = true; if (this.seen?.m.aim === 'liver' || this.seen?.m.aim === 'body') p.down = true; if (this.hold <= 0 && rng.chance(S.counter)) { this.plan = [...rng.pick([['cross'], ['hook'], ['jab', 'cross'], ['low'], ['liver', 'hook']])]; this.wait = .02; } return p; }
    // --- instinct: a clean shot gets an answer. Cover up, step off, or fire straight back.
    const hitNow = f.hitT < this.struck; this.struck = f.hitT; if (hitNow && f.stagger < .5 && this.hold <= 0) { const x = rng.next(); if (x < S.guard * .7) { this.hold = rng.range(.2, .42); this.plan = []; } else if (x < S.guard * .7 + S.counter * .35) { this.plan = [...rng.pick([['cross'], ['hook', 'cross'], ['jab', 'cross'], ['rhook']])].slice(0, S.combo); this.wait = rng.range(.04, .1); } else if (x < S.guard * .7 + S.counter * .35 + .15) this.out = .3; }
    // theirs just sailed past: punish it
    if (f.edge > .1 && !this.plan.length && f.edge < .75 - S.react * .5 && g < 1.35 && rng.chance(S.counter * .25)) { this.plan = [...rng.pick([['cross'], ['cross', 'hook'], ['rhook'], ['liver', 'hook'], ['low']])].slice(0, S.combo); this.wait = 0; }
    if (this.feint > 0 && (this.feint -= dt) <= 0) { p.block = true; this.wait = rng.range(.06, .14); return p; } // pull the jab back: made you look
    // --- footwork
    if ((this.strafeT -= dt) < 0) { this.strafeT = rng.range(.5, 1.6); this.strafe = rng.chance(.55) ? rng.pick([-1, 1]) : 0; this.wantGap = rng.range(1.08, 1.34) + (tired ? .25 : 0) - .1 * style.aggression; }
    const back = mul(f.f, -1), room = f.world.raycast(f.com, back, 2), hurt = o.stun > .35 || o.stagger > .55;
    const target = this.plan.length ? .9 : hurt ? .95 : this.wantGap; p.fwd = clamp((g - target) * 5, -1, 1); if (Math.abs(p.fwd) < .2) p.fwd = 0; if ((this.out -= dt) > 0 && !this.plan.length) p.fwd = -1; if (room < .75 && p.fwd < 0) { p.fwd = 0; this.strafe ||= rng.pick([-1, 1]); } p.lat = this.plan.length ? 0 : this.strafe; const sd = f.world.raycast(f.com, mul(f.l, this.strafe || 1), 1); if (sd < .8) this.strafe = -this.strafe;
    if (f.stagger > .5 || f.stun > .5) { p.block = L > 1 || rng.chance(.4); p.fwd = -1; this.plan = []; return p; }
    // --- offence
    if (this.plan.length) {
      const a = f.attack, ok = !a || a.t > a.m.t[0] + a.m.t[1]; if ((this.wait -= dt) < 0 && ok && g < 1.22) { const id = this.plan.shift()!, k = K[id]; p.press.push(k.b); p.up = !!k.up; p.down = !!k.down; p.fwd = k.fwd ? 1 : k.back ? -1 : 0; p.lat = 0; this.wait = rng.range(.0, .07) + (3 - L) * .045; if (!this.plan.length) { if (rng.chance(.45)) this.strafeT = 0; if (rng.chance(.25 + .1 * L)) this.out = rng.range(.2, .45); } } else if (this.wait < -1.2) this.plan = [];
    } else if ((this.rest -= dt) > 0 || hurt && S.mercy > .5 && !this.pressing()) { if (g < 1.5) p.fwd = -.7; this.poke = .3; // lets you gather yourself
    } else if ((this.poke -= dt) < 0) {
      this.poke = rng.range(.18, .55) * S.pace * (tired ? 2.2 : 1) / (.6 + style.aggression) * (hurt ? .3 : 1);
      if (o.attack && o.attack.t > o.attack.m.t[0] + o.attack.m.t[1] && rng.chance(S.counter)) this.plan = [rng.pick(['cross', 'hook', 'low', 'rhook'])]; else if (g < 1.5) {
        if (g < .85 && rng.chance(.07 * style.grapple)) { p.press.push('grab'); return p; }
        const list = COMBOS.map(([s, r, w]) => { let q = w * Math.exp(-(((g - r) / .22) ** 2)); if (s.some(x => K[x].b[1] === 'k')) q *= style.kicks * (f.legPower < .7 ? .4 : 1); if (s.some(x => /liver|b(jab|cross)/.test(x))) q *= style.body; if (hurt) q *= s.length; if (tired && s.length > 1) q *= .3; if (s.some(x => /high/.test(x)) && o.stun > .2) q *= 2.5; return q; }), sum = list.reduce((a, b) => a + b, 0); let r = rng.next() * sum, i = 0; while (i < list.length - 1 && (r -= list[i]) > 0) i++; this.plan = [...COMBOS[i][0]].slice(0, S.combo); this.wait = 0; if (g > .85 && g < 1.3 && this.plan.length > 1 && !hurt && rng.chance(.07 * L)) { p.press.push('lp'); this.feint = .03; this.wait = .2; }
      }
    }
    void dot; void sub; void sat; void P; return p;
  }
  /** Easier opponents admire their work instead of finishing you off. */
  private pressing() { return this.rng.chance(.004); }
  private inClinch(p: Pad, dt: number): Pad {
    const { f, rng } = this, c = f.clinch!; if ((this.mash -= dt) > 0) return p;
    if (!c.holder) { this.mash = this.S.mash * .8 + rng.next() * .1; p.press.push('lp'); return p; }
    this.mash = rng.range(.35, .6); if (c.t > .7 && rng.chance(.3 * this.style.grapple)) { p.press.push('grab'); p.lat = rng.pick([-1, 0, 1]); } else p.press.push(rng.pick(['rk', 'rk', 'lk', 'rp', 'lp'] as Button[])); return p;
  }
}
