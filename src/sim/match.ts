import { World } from '../core/physics.ts';
import { Rng, sub, len } from '../core/math.ts';
import { Fighter, emptyPad, type Pad, type FightEvent } from './fighter.ts';
import { ROSTER, P, type Build } from './anatomy.ts';
import { Injury, type Hit } from './injury.ts';
import { buildArena, type Arena, type ArenaId } from './arena.ts';

export const DT = 1 / 120;
export type Phase = 'intro' | 'fight' | 'break' | 'over';
export interface MatchOpts { a: number; b: number; arena: ArenaId; seed?: number; rounds?: number; roundTime?: number; practice?: boolean }

export class Match {
  world = new World(); f: [Fighter, Fighter]; arena: Arena; injury: Injury; rng: Rng; opts: Required<MatchOpts>;
  phase: Phase = 'intro'; phaseT = 0; round = 1; clock: number; time = 0; winner = -1; how = ''; events: FightEvent[] = []; hits: Hit[] = [];
  constructor(o: MatchOpts) {
    this.opts = { seed: 1, rounds: 3, roundTime: 60, practice: false, ...o }; this.rng = new Rng(this.opts.seed); this.clock = this.opts.roundTime;
    const A: Build = ROSTER[o.a], b = ROSTER[o.b], B: Build = o.a === o.b ? { ...b, look: { ...b.look, shorts: b.look.trim, trim: b.look.shorts } } : b; this.f = [new Fighter(0, this.world, A, new Rng(this.opts.seed * 7 + 1)), new Fighter(1, this.world, B, new Rng(this.opts.seed * 13 + 5))]; this.f[0].foe = this.f[1]; this.f[1].foe = this.f[0];
    this.arena = buildArena(this.world, o.arena); this.injury = new Injury(this.f);
    this.world.filter = (a, b) => {
      const x = a.body.tag, y = b.body.tag; if (x !== y) return true; if (x === 2) return true; if (x < 0) return false;
      // within one body: arms against the trunk, legs against each other
      const [p, q] = a.part < b.part ? [a.part, b.part] : [b.part, a.part]; if (p === P.chest || p === P.belly) return q === 6 || q === 7 || q === 9 || q === 10; if (p === P.head) return q === 7 || q === 10;
      if (p >= 11 && q >= 14 && p < 14) return p - 11 === q - 14; return p === 7 && q === 10 || p === 6 && q === 9;
    };
    this.placeAll();
  }
  placeAll() { this.f[0].calm = this.f[1].calm = this.opts.practice ? 0 : 1; this.f[0].place([-.75, 0, .25], Math.PI / 2); this.f[1].place([.75, 0, .25], -Math.PI / 2); }

  step(pads: [Pad, Pad]) {
    this.time += DT; this.phaseT += DT; this.hits.length = 0; const free = this.phase === 'fight' || this.opts.practice && this.phase !== 'over', none = emptyPad();
    for (const i of [0, 1]) { const f = this.f[i]; f.safeT = Math.max(0, f.safeT - DT); const rest = !this.opts.practice && (this.phase === 'intro' && this.phaseT < 1.15 || this.phase === 'break' || this.phase === 'over' && this.phaseT > .9); f.calm += ((rest ? 1 : 0) - f.calm) * (1 - Math.exp(-(rest ? 4 : 9) * DT)); }
    const order = this.world.tick & 1 ? [1, 0] : [0, 1]; for (const i of order) this.f[i].update(free ? pads[i] : none, DT);
    this.world.step(DT); for (const t of this.world.touches.values()) this.injury.touch(t, this.world.tick);
    for (const f of this.f) { this.parry(f); this.events.push(...f.events); f.events.length = 0; } this.hits.push(...this.injury.hits); this.injury.hits.length = 0;
    this.referee();
  }
  /** A guard raised in the last instant before impact turns into a deflection. */
  private parry(d: Fighter) {
    const T = d.threat(); if (d.parry) { d.parry.t += DT; if (d.parry.t > .3) d.parry = null; } if (!T || d.parryT > .19 || d.mode !== 'stand' || T.a.landed || T.eta > .17 || d.foe.parried > 0) return;
    const o = d.foe, kick = T.a.m.limb === 'foot', part = (kick ? P.shL : P.faL) + T.a.i * 3, arm = o.b[part]; if (len(sub(arm.p, d.b[P.chest].p)) > .62) return;
    const s = (arm.p[0] - d.head.p[0]) * d.l[0] + (arm.p[2] - d.head.p[2]) * d.l[2], hand = s > 0 ? 0 : 1, l = d.l, out = s > 0 ? 1 : -1; d.parry = { i: hand, t: 0 }; const J = kick ? 26 : 13;
    arm.impulse([l[0] * out * J, -J * .25, l[2] * out * J], arm.p); d.b[P.faL + hand * 3].impulse([-l[0] * out * J * .35, 0, -l[2] * out * J * .35], d.b[P.faL + hand * 3].p);
    o.parried = .5; o.stagger = Math.min(1, o.stagger + .32); o.attack!.t = Math.max(o.attack!.t, o.attack!.m.t[0] + o.attack!.m.t[1] + .02); o.attack!.landed = true; d.stamina = Math.min(100, d.stamina + 6); d.parryT = 9; d.emit({ type: 'parry', p: arm.p, k: 1 }); d.opening();
  }

  private referee() {
    const [a, b] = this.f;
    if (this.opts.practice) { if (this.phase === 'intro' && this.phaseT > .6) this.go('fight'); for (const f of this.f) if (f.mode === 'out' && f.modeT > 2.5) { f.conscious = 1; f.vital = 100; f.stun = f.trauma = 0; f.setMode('down'); f.downT = .3; f.riseT = 0; } return; }
    if (this.phase === 'intro') { if (this.phaseT > 2.2) { this.go('fight'); this.events.push({ type: 'bell', who: -1, k: 1 }); } return; }
    if (this.phase === 'fight') {
      this.clock -= DT;
      for (const f of this.f) {
        if (f.mode === 'down' || f.mode === 'out' || f.mode === 'rise') { const c = f.count; f.count += DT * .9; if (Math.floor(f.count) > Math.floor(c) && f.count >= 1) this.events.push({ type: 'count', who: f.idx, k: Math.floor(f.count) }); } else if (f.mode === 'stand') f.count = 0;
        const out = f.mode === 'out' && f.modeT > 1.6; if (out || f.count >= 10) { this.finish(1 - f.idx, f.conscious < .3 ? 'Knockout' : f.vital <= 0 ? 'Cannot continue' : 'Counted out'); return; }
      }
      if (this.clock <= 0 && a.mode === 'stand' && b.mode === 'stand') { this.events.push({ type: 'bell', who: -1, k: 2 }); if (this.round >= this.opts.rounds) { const s = a.dealt - b.dealt; this.finish(s >= 0 ? 0 : 1, 'Decision'); } else this.go('break'); }
      return;
    }
    if (this.phase === 'break' && this.phaseT > 4) { this.round++; this.clock = this.opts.roundTime; for (const f of this.f) { f.stamina = Math.min(100, f.stamina + 45); f.stun = 0; f.vital = Math.min(100, f.vital + 9); f.trauma *= .85; f.count = 0; for (const w of f.wounds) w.bleed *= .35; } this.placeAll(); this.go('intro'); }
  }
  private go(p: Phase) { this.phase = p; this.phaseT = 0; }
  private finish(w: number, how: string) { this.winner = w; this.how = how; this.go('over'); this.events.push({ type: 'end', who: w, k: 1, name: how }); }
}
