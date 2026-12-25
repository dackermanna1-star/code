// Turns contact impulses into trauma. Nothing here is scripted per move: the same
// cross does different things depending on where it lands, how fast the fist was
// moving, what stood behind it and how far it spun the head.
import { type V3, sub, mul, len, clamp, sat, norm, qirot } from '../core/math.ts';
import { type Touch, type Shape } from '../core/physics.ts';
import { P } from './anatomy.ts';
import { Fighter, type Region } from './fighter.ts';

/** Vulnerability: [vital damage, stamina drain, pain, bleeds, bone near the surface] */
const REG: Record<Region, [number, number, number, number, number]> = {
  chin: [1.25, .4, .7, .35, .8], jawL: [1.15, .4, .7, .2, .8], jawR: [1.15, .4, .7, .2, .8], mouth: [.95, .3, .8, 1.0, .7], nose: [.95, .4, 1.0, 1.15, .9],
  eyeL: [1.0, .3, .9, 1.1, 1], eyeR: [1.0, .3, .9, 1.1, 1], cheekL: [.95, .3, .6, .7, .9], cheekR: [.95, .3, .6, .7, .9], templeL: [1.35, .4, .6, .3, 1], templeR: [1.35, .4, .6, .3, 1],
  forehead: [.55, .2, .3, .6, 1], skull: [.7, .2, .4, .25, 1], neck: [.9, .7, .8, 0, .2], sternum: [.45, .8, .5, 0, .5], ribsL: [.6, 1.1, .9, 0, .6], ribsR: [.6, 1.1, .9, 0, .6],
  solar: [.75, 1.9, 1.2, 0, .1], liver: [.95, 2.2, 1.5, 0, .3], belly: [.45, 1.3, .7, 0, 0], groin: [.5, 1.2, 1.2, 0, 0], back: [.35, .5, .4, 0, .4], kidneys: [.7, 1.3, 1.0, 0, .2],
  armL: [.08, .2, .25, 0, .4], armR: [.08, .2, .25, 0, .4], handL: [.05, .1, .3, .1, .9], handR: [.05, .1, .3, .1, .9], thighL: [.32, .5, .8, 0, .1], thighR: [.32, .5, .8, 0, .1],
  shinL: [.22, .3, .9, .2, 1], shinR: [.22, .3, .9, .2, 1], footL: [.05, .1, .3, 0, .6], footR: [.05, .1, .3, 0, .6]
};
export const REGION_NAME: Partial<Record<Region, string>> = { chin: 'chin', jawL: 'jaw', jawR: 'jaw', mouth: 'mouth', nose: 'nose', eyeL: 'left eye', eyeR: 'right eye', cheekL: 'cheek', cheekR: 'cheek', templeL: 'temple', templeR: 'temple', forehead: 'forehead', skull: 'skull', neck: 'neck', sternum: 'chest', ribsL: 'ribs', ribsR: 'ribs', solar: 'solar plexus', liver: 'liver', belly: 'gut', kidneys: 'kidneys', thighL: 'thigh', thighR: 'thigh', shinL: 'shin', shinR: 'shin' };

export function regionOf(f: Fighter, part: number, local: V3): Region {
  const k = f.k, x = local[0] / k, y = local[1] / k, z = local[2] / k, L = x > 0;
  switch (part) {
    case P.head:
      if (z < -.01) return Math.abs(x) > .055 && y > -.04 ? (L ? 'templeL' : 'templeR') : 'skull'; if (y > .058) return 'forehead';
      if (y > .008) return Math.abs(x) > .062 ? (L ? 'templeL' : 'templeR') : Math.abs(x) < .013 ? 'nose' : L ? 'eyeL' : 'eyeR';
      if (y > -.032) return Math.abs(x) < .02 ? 'nose' : L ? 'cheekL' : 'cheekR'; if (Math.abs(x) > .038) return L ? 'jawL' : 'jawR'; return y > -.066 ? 'mouth' : 'chin';
    case P.neck: return 'neck';
    case P.chest: if (z < -.03) return y < -.06 ? 'kidneys' : 'back'; if (y > -.02) return 'sternum'; if (Math.abs(x) < .045) return 'solar'; return x < 0 && y < -.05 ? 'liver' : L ? 'ribsL' : 'ribsR';
    case P.belly: return z < -.04 ? 'kidneys' : y > .03 && x < -.05 ? 'liver' : y > .04 ? 'solar' : 'belly';
    case P.pelvis: return y < -.04 && Math.abs(x) < .06 && z > .03 ? 'groin' : z < -.02 ? 'back' : 'belly';
  }
  const R = part >= 11 ? part >= 14 : part >= 8, s = R ? 'R' : 'L', n = part >= 11 ? (part - 11) % 3 : (part - 5) % 3;
  return ((part >= 11 ? ['thigh', 'shin', 'foot'] : ['arm', 'arm', 'hand'])[n] + s) as Region;
}
const isHead = (p: number) => p === P.head;
const LIMB = (p: number) => p >= 5;
const groupOf = (p: number) => p <= 2 ? 0 : p <= 4 ? 1 : p <= 7 ? 2 : p <= 10 ? 3 : p <= 13 ? 4 : 5;

export interface Hit { by: number; to: number; region: Region; J: number; v: number; spin: number; dmg: number; p: V3; dir: V3; move: string; blocked: boolean; ko: boolean; counter: boolean }

export class Injury {
  private spin0 = new Map<number, V3>(); hits: Hit[] = [];
  constructor(private f: [Fighter, Fighter]) { }

  touch(t: Touch, tick: number) {
    const A = t.sa, B = t.sb;
    if (!this.spin0.has(t.key)) { const v = [A, B].find(s => s && isHead(s.part) && s.body.tag >= 0); if (v) this.spin0.set(t.key, v.body.w.slice() as V3); }
    if (t.sent || (t.t < .024 && t.last >= tick - 1)) return; // integrate the first 24 ms of contact
    t.sent = true;
    const s0 = this.spin0.get(t.key); this.spin0.delete(t.key);
    if (A && A.body.tag >= 0 && A.body.tag < 2 && A.body.tag === B.body.tag) return; // an arm brushing its own ribs is not an impact
    if (A && A.body.tag >= 0 && A.body.tag < 2 && B.body.tag < 2 && A.body.tag !== B.body.tag) this.bodyToBody(t, A, B, s0); else this.bodyToWorld(t, A, B, s0);
  }

  private bodyToBody(t: Touch, A: Shape, B: Shape, s0?: V3) {
    const fa = this.f[A.body.tag], fb = this.f[B.body.tag], striking = (f: Fighter, part: number) => { const a = f.attack; if (!a) return false; const o = (a.m.limb === 'hand' ? 5 : 11) + a.i * 3; return part >= o && part < o + 3 && a.t > a.m.t[0] * .8 && a.t < a.m.t[0] + a.m.t[1] + .1; };
    const sa = striking(fa, A.part), sb = striking(fb, B.part); let by: Fighter, to: Fighter, bs: Shape, ts: Shape, dir: V3;
    if (sa && (!sb || LIMB(A.part) && !LIMB(B.part))) { by = fa; to = fb; bs = A; ts = B; dir = t.n; } else if (sb) { by = fb; to = fa; bs = B; ts = A; dir = [-t.n[0], -t.n[1], -t.n[2]]; }
    else { if (t.vn > 1.4) fa.emit({ type: 'bump', p: t.p, k: sat(t.J / 40), part: B.part }); return; }
    if (t.vn < .9 && t.J < 4) return;
    const at = by.attack!, limb0 = LIMB(ts.part) ? 1 : 2, first = !(at.touched & limb0), local = ts.body.toLocal(t.p), region = regionOf(to, ts.part, local), limb = LIMB(ts.part), kick = at.m.limb === 'foot';
    // glancing contact transfers little; the first solid touch of a strike is the one that counts
    const solid = clamp(t.vn / Math.max(1, len(t.vrel)), .25, 1), J = t.J * (.45 + .55 * solid) * (first ? 1 : .45);
    const spin = s0 ? len(sub(ts.body.w, s0)) : 0, blocked = limb && (ts.part <= 10 || region.startsWith('shin')) && to.block > .3, counter = (!!to.attack || at.edge) && !limb;
    at.landed = true; at.touched |= limb0; if (first && (!limb || kick || J > 9)) at.t = Math.max(at.t, at.m.t[0] + at.m.t[1]); // it landed: ride through, then bring it back
    if (first && !limb) by.hitsLanded++;
    const hit = this.wound(to, by, ts, local, region, J, t.vn, spin, dir, kick, blocked, counter, at.m.id, t.p); if (hit) this.hits.push(hit);
    // skulls and elbows are harder than hands
    if (at.m.limb === 'hand' && at.m.path !== 'elbow' && bs.part % 3 === 1) { const bone = REG[region][4], r = (at.i ? 'handR' : 'handL') as Region, load = J * bone * (region === 'forehead' || region === 'skull' ? 1.7 : region.startsWith('arm') ? .8 : .7); by.hurt[r] = (by.hurt[r] ?? 0) + load * .32; if (!by.broken[r] && by.hurt[r] > 125 && by.rng.chance(.05)) { by.broken[r] = true; by.emit({ type: 'break', p: t.p, k: .7, region: r, name: 'hand' }); by.pain = { region: r, t: .8, k: .5 }; } if (load > 6) by.wounds.push({ kind: 'scrape', part: bs.part, p: bs.body.toLocal(t.p), dir: [0, 1, 0], size: .018, sev: sat(load / 30), region: r, at: by.time, bleed: 0 }); }
    if (region.startsWith('shin') && kick) { const r = (at.i ? 'shinR' : 'shinL') as Region; by.hurt[r] = (by.hurt[r] ?? 0) + J * .45; by.pain = { region: r, t: .5, k: .6 }; }
  }

  private wound(to: Fighter, by: Fighter | null, ts: Shape, local: V3, region: Region, J: number, v: number, spin: number, dir: V3, kick: boolean, blocked: boolean, counter: boolean, move: string, p: V3): Hit | null {
    const R = REG[region], head = isHead(ts.part), rng = to.rng, X = Math.min(48, Math.max(0, J - 2.2)) , q = blocked ? .35 : 1, help = (by ? by.give : 1) / to.hardy * (to.assist && to.block > .6 && !blocked ? .4 : 1), fresh = by?.attack?.edge && !blocked ? 1.22 : 1, unseen = (head && !blocked && (counter || to.stun > .3) ? 1.25 : 1) * fresh;
    let dmg = X * .125 * R[0] * unseen / to.build.chin * help; to.vital = Math.max(0, to.vital - dmg); if (by) { by.dealt += dmg; by.best = Math.max(by.best, J); }
    to.stamina = Math.max(0, to.stamina - X * .5 * R[1] * q * help); to.hurt[region] = (to.hurt[region] ?? 0) + X * (region.startsWith('thigh') ? .62 : 1.1) * (blocked ? .6 : 1); const H = to.hurt[region];
    // --- local muscle response: the struck segment goes slack, then recovers
    const g = groupOf(ts.part), slack = sat(J / 26); to.relax[g] = Math.max(to.relax[g], slack * (g === 1 ? .8 : g === 0 ? .55 : blocked ? .3 : .75)); if (head) to.relax[0] = Math.max(to.relax[0], slack * .4);
    to.stagger = clamp(to.stagger + (head ? .021 : ts.part <= 2 ? .015 : region.startsWith('thigh') || region.startsWith('shin') ? .013 : .006) * X * (blocked ? .6 : 1), 0, 1);
    if (by && to.mode === 'stand') { // the body gives with the blow: head and trunk rock, and the weight goes back a step
      to.jolt(norm([dir[0], 0, dir[2]]), X, region, blocked); to.recoil(dir, p, X, head, /thigh|shin|calf/.test(region), blocked); const push = X * (blocked ? .25 : .5), d: V3 = [dir[0], 0, dir[2]]; to.b[P.chest].impulse(mul(d, push * .55), to.b[P.chest].p); to.b[P.pelvis].impulse(mul(d, push * .45), to.b[P.pelvis].p);
    }
    // --- the brain cares about rotation, not force
    let ko = false;
    if (head) {
      const dose = Math.max(0, spin - 9) / 34 * (region === 'chin' || region.startsWith('jaw') || region.startsWith('temple') ? 1.15 : .85) * unseen / to.build.chin * (blocked ? .5 : 1) * Math.min(1.1, help); to.trauma = Math.min(2, to.trauma + dose * .13 + X * .0018);
      const acute = dose + to.trauma * .5 + to.stun * .22 + (1 - to.stamina / 100) * .1; to.stun = Math.min(1.25, to.stun + dose * .62);
      if (dose > .22 && acute > 1.62 + .5 * to.vital / 100 && by) ko = true; else if (dose > .22 && acute > 1.12) { to.relax[4] = to.relax[5] = to.relax[0] = 1; to.stagger = 1; to.stun = Math.max(to.stun, .75); to.tiltT = .05; to.emit({ type: 'wobble', p, k: sat(acute - .5) }); }
    } else if ((region === 'liver' || region === 'solar') && X * R[2] > 13 && !blocked) { to.winded = Math.min(1, to.winded + X * .045); if (H > 38 && X > 11 && rng.chance(.3 + H * .004)) { to.relax[4] = to.relax[5] = 1; to.relax[0] = .8; to.stagger = 1; to.goDown(); to.emit({ type: 'wobble', p, k: .7, region }); } }
    if (to.vital <= 0) ko = true;
    if (J > 5) to.pain = { region, t: clamp(X * R[2] * .045, .15, 1.5), k: sat(X * R[2] / 22) }; if (to.stagger > .5 && to.attack && to.attack.t < to.attack.m.t[0] + to.attack.m.t[1] * .5) to.attack = null;
    // --- skin
    const L = to.wounds, face = head && !/skull/.test(region), add = (kind: 'bruise' | 'cut' | 'scrape', size: number, sev: number, bleed = 0) => {
      const near = L.find(w => w.kind === kind && w.part === ts.part && len(sub(w.p, local)) < (kind === 'cut' ? .022 : .038)); const d = qirot(ts.body.q, dir);
      if (near) { near.sev = Math.min(1, near.sev + sev * .55); near.size = Math.min(near.size * 1.12, kind === 'cut' ? .05 : .11); near.bleed = Math.min(1, near.bleed + bleed * .6); }
      else { if (L.filter(w => w.part === ts.part).length > 13) { const i = L.findIndex(w => w.part === ts.part && w.kind !== 'cut'); if (i >= 0) L.splice(i, 1); } const a = rng.range(-.5, .5) + (/eye|fore/.test(region) ? 0 : rng.range(-.7, .7)); L.push({ kind, part: ts.part, p: local, dir: kind === 'cut' ? norm([Math.cos(a), Math.sin(a), d[2] * .1]) : d, size, sev, region, at: to.time, bleed }); }
    };
    if (X > 2 && region[0] !== 'h') add('bruise', (head ? .026 : .04) + .0011 * X + (kick ? .018 : 0), sat(X / 34) * (blocked ? .6 : 1)); if (kick && X > 4 && !head) add('scrape', .05, sat(X / 40));
    if (face && X > 4.5) { const sharp = move.includes('elbow') ? 2.6 : 1, pc = sat((X - 4) * .02 * R[3] * R[4] * sharp + (H > 25 ? .13 * R[3] : 0)); if (rng.chance(pc)) { const sev = clamp(.25 + X * .018 * sharp + H * .003, .2, 1); add('cut', .014 + .016 * sev, sev, sev); to.emit({ type: 'cut', p, k: sev, region, v: dir }); } }
    if (face && /nose|mouth/.test(region) && H > 14 && X > 3) to.emit({ type: 'spray', p, k: sat(X / 25), region, v: dir });
    if (region === 'nose' && H > 42 && !to.broken.nose) { to.broken.nose = true; to.emit({ type: 'break', p, k: .8, region, name: 'nose' }); add('cut', .018, .8, 1); }
    if (/jaw|chin/.test(region) && H > 72 && X > 12 && !to.broken.jaw && rng.chance(.35)) { to.broken.jaw = true; to.emit({ type: 'break', p, k: 1, region, name: 'jaw' }); } if (/ribs|liver/.test(region) && H > 62 && X > 11 && !to.broken.ribs && rng.chance(.4)) { to.broken.ribs = true; to.emit({ type: 'break', p, k: 1, region, name: 'rib' }); }
    if (ko && to.conscious > .3) { to.conscious = to.vital <= 0 && !head ? .5 : 0; to.fence = head ? 1.15 : 0; to.relax.fill(1); to.goDown(); if (to.vital > 0) to.vital = Math.min(to.vital, 6); to.emit({ type: 'ko', p, k: 1, region, by: by?.idx }); }
    to.emit({ type: 'impact', p, v: dir, k: sat(J / 30), region, part: ts.part, by: by?.idx ?? -1, name: move, tag: blocked ? 'block' : head ? 'head' : ts.part <= 2 ? 'body' : 'limb' });
    return by ? { by: by.idx, to: to.idx, region, J, v, spin, dmg, p, dir, move, blocked, ko, counter } : null;
  }

  private bodyToWorld(t: Touch, A: Shape | null, B: Shape, s0?: V3) {
    const f = B.body.tag >= 0 && B.body.tag < 2 ? this.f[B.body.tag] : A && A.body.tag >= 0 && A.body.tag < 2 ? this.f[A.body.tag] : null, s = f ? (B.body.tag < 2 ? B : A!) : B, floor = Math.abs(t.n[1]) > .7, mat = A ? (A.body.im || A.half ? 3 : 1) : t.key % 1 === 0 ? (floor ? 0 : 1) : 0;
    if (!f) { if (t.vn > .7) this.f[0].events.push({ type: 'prop', who: 2, p: t.p, k: sat(t.J / 40), mat: 3 }); return; }
    const foot = s.part === P.ftL || s.part === P.ftR; if (foot && floor) return; if (t.vn < .8) return;
    f.emit({ type: 'slam', p: t.p, k: sat(t.J / (s.part <= 2 ? 90 : 30)), part: s.part, mat, v: t.n });
    if (t.vn > 1.6 && (isHead(s.part) || s.part <= 2) && f.safeT <= 0) { const local = s.body.toLocal(t.p), region = regionOf(f, s.part, local), J = isHead(s.part) ? t.J * .7 : t.J * .17, spin = s0 ? len(sub(s.body.w, s0)) * .5 : 0; if (f.mode !== 'out') this.wound(f, null, s, local, region, Math.min(J, 24), t.vn, spin, t.n, false, false, false, 'floor', t.p); }
  }
}
