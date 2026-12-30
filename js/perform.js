// Turns intentions into behaviour: where to stand, whom to look at, what to do with the hands.
import * as T from '../vendor/three.module.js';
import { at } from './world.js';
import { SEATS, MARKS, ROOMS } from './stage.js';
import { faceOf } from './mind/emotion.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), wait = ms => new Promise(r => setTimeout(r, ms)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), pick = a => a[Math.random() * a.length | 0];
const REACHY = { crossed: 1, hug: 1, neck: 1, brow: 1, mouth: 1, hip: 1, clasp: 1, chest: 1 };
/** Flat places a glass can be left. */
const REST = [[2.15, 2.05, .425], [2.85, 2.36, .425], [8.1, 3.2, .925], [8.75, 3.12, .925], [8.2, 1.2, .76], [9.0, 1.1, .76], [4.03, .70, .56]];

export class Actor {
  constructor(name, body, emo, S) {
    this.name = name; this.body = body; this.emo = emo; this.S = S; this.tone = null; this.toneT = 0; this.task = 0; this.busy = false; this.seat = null; this.attn = null; this.attnT = 0; this.idleT = rnd(3, 7); this.away = false; this.gone = false; this.glass = null; this.v = new T.Vector3(); this.driftT = rnd(4, 8); this.lastRoom = 0;
    body.onStep = p => S.audio.step(this.plan, p, name === 'lauren'); body.block = (b, dx, dz) => this.blocked(dx, dz); body.look.target = o => this.gazePoint(o);
  }
  get plan() { return { x: this.body.pos.x, y: -this.body.pos.z }; }
  get other() { return this.S.actors[this.name === 'adrian' ? 'lauren' : 'adrian']; }
  get room() { return ROOMS(this.plan); }
  get moving() { return !!this.body.path; }
  blocked(dx, dz) { for (const p of [...(this.pushy ? [] : [this.S.player.pos]), ...(this.other.away ? [] : [this.other.body.pos])]) { const x = p.x - this.body.pos.x, z = p.z - this.body.pos.z, l = Math.hypot(x, z); if (l < .72 && (x * dx + z * dz) / l > .45) { this.stuck = (this.stuck || 0) + 1 / 60; if (this.stuck > 1.1) { this.stuck = 0; this.reroute = true; } return true; } } this.stuck = 0; return false; }
  gazePoint(o) {
    const a = this.attn; if (a === 'player') return o.copy(this.S.player.cam.position); if (a === 'partner' && !this.other.away) return o.copy(this.other.body.headPos); if (a === 'glass' && this.glass) return o.copy(this.glass.position); if (a?.isVector3) return o.copy(a);
    const y = this.body.yaw + (this.aside || 0); return o.set(this.body.pos.x + Math.sin(y) * 2, a === 'down' ? .5 : 1.35, this.body.pos.z + Math.cos(y) * 2);
  }
  look(who, secs = 3) { this.attn = who === this.name ? 'down' : who === 'adrian' || who === 'lauren' ? 'partner' : who; this.attnT = secs; }
  // ---- walking and sitting
  async stand() { if (!this.seat) return; const s = this.seat; this.seat = null; this.S.taken[s] = null; await this.body.standUp(); }
  /** Returns true if the place was reached and nothing else was asked in the meantime. */
  async walk(p, face, speed) {
    const k = ++this.task; this.busy = true; await this.stand(); if (k !== this.task) return false; let ok = false; for (let tries = 0; tries < 4 && k === this.task && !ok; tries++) { const path = this.S.nav.path(this.plan, p, [...(this.pushy ? [] : [this.S.player.plan]), ...(this.other.away ? [] : [this.other.plan])].filter(q => dist(q, p) > .5)); if (!path.length) { ok = dist(this.plan, p) < .3; break; } this.reroute = false; const end = this.body.go(path.map(q => ({ x: q.x, z: -q.y })), speed ?? (.88 + this.emo.v.anger * .5 + this.emo.v.anxiety * .15)); const guard = setInterval(() => { if (this.reroute) this.body.stop(); }, 120); ok = await end; clearInterval(guard); } if (k !== this.task) return false; if (face) this.body.faceTo(at(face.x, face.y)); this.busy = false; return ok || dist(this.plan, p) < .6;
  }
  mark(n) { const m = MARKS[n]; return m && this.walk({ x: m[0], y: m[1] }, { x: m[2], y: m[3] }); }
  /** A sociable distance from somebody, on their visible side, not on top of the other host. */
  spot(who, want = 1.45) {
    const S = this.S, c = who === 'player' ? S.player.plan : this.other.plan, f = who === 'player' ? S.player.forward : null, me = this.plan, o = this.other.away ? null : this.other.plan, room = ROOMS(c), gap = 1.0 + clamp(this.emo.heat - .25) * 1.6; let best = null, bs = 1e9;
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, r = want + (i % 3) * .28, p = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; if (!S.nav.free(p) || ROOMS(p) !== room) continue; let s = dist(p, me) * .35 + Math.abs(r - want) * .8; if (f) s += (1 - (Math.cos(a) * f.x + Math.sin(a) * -f.z)) * .75; if (o && who === 'player') s += Math.max(0, gap - dist(p, o)) * 2.2; if (who === 'player' && !this.clear(p, c)) s += 2; if (s < bs) { bs = s; best = p; } } return best;
  }
  clear(a, b) { const n = Math.ceil(dist(a, b) / .15); let hits = 0; for (let i = 1; i < n; i++) if (!this.S.nav.free({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n })) hits++; return hits < 3; }
  async approach(who, want) { const p = this.spot(who, want), t = who === 'player' ? this.S.player.plan : this.other.plan; if (!p) return false; return this.walk(p, t); }
  async sit(kind) { const S = this.S, opts = Object.keys(SEATS).filter(k => k.startsWith(({ sofa: 'sofa', table: 'dining', stool: 'stool', armchair: 'armchair', lounge: 'lounge' })[kind] || kind) && !S.taken[k]); if (this.seat && this.seat.startsWith(kind)) return true; if (!opts.length) return false; const n = opts.sort((a, b) => dist(SEATS[a], this.plan) - dist(SEATS[b], this.plan))[0], s = SEATS[n]; S.taken[n] = this.name; const ok = await this.walk({ x: s.sx, y: s.sy }); if (!ok || S.taken[n] !== this.name) { if (S.taken[n] === this.name) S.taken[n] = null; return false; } const k = this.task; this.busy = true; this.seat = n; S.audio.sfx('sofa', { x: s.x, y: s.y, h: .5 }); await this.body.sitOn({ x: s.x, z: -s.y, h: s.h, yaw: s.yaw, foot: s.foot }); if (k === this.task) this.busy = false; return true; }
  // ---- objects
  take(glass) { this.glass = glass; glass.visible = true; this.body.hold('Right', glass); } release() { const g = this.body.drop('Right'); this.glass = null; return g; }
  async putDown() { if (!this.glass) return; const p = this.plan, r = REST.filter(r => !this.S.rest[r]).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0]; if (!r) return; if (Math.hypot(r[0] - p.x, r[1] - p.y) > .85) return; const g = this.release(); this.S.rest[r] = g; g.position.copy(at(r[0], r[1], r[2] + .118)); g.quaternion.identity(); this.S.audio.sfx('set', { x: r[0], y: r[1], h: r[2] }); this.reachTo(at(r[0], r[1], r[2] + .12), .9); }
  reachTo(p, secs = 1, side = 'Right') {
    if (p.isVector3) {   // nobody reaches behind their back, or across it
      const b = this.body, x = p.x - b.pos.x, z = p.z - b.pos.z, fwd = x * Math.sin(b.yaw) + z * Math.cos(b.yaw), left = x * Math.cos(b.yaw) - z * Math.sin(b.yaw); if (fwd < .08) return; if (!this.glass && !b.carried) side = left > .12 ? 'Left' : left < -.12 ? 'Right' : side;
    }
    const a = this.body.arms[side]; a.world = p.clone ? p.clone() : p; a.worldW = 1; clearTimeout(a.tm); a.tm = setTimeout(() => { a.world = null; }, secs * 1000); }
  sip() { const h = this.body.held.Right; if (!h) { this.gesture(this.emo.v.anxiety > .5 ? 'hug' : 'clasp', 4); return; } h.liftTo = 1; setTimeout(() => { if (this.body.held.Right === h) { h.liftTo = 0; this.glass?.setFill(this.glass.fill - .12); } }, rnd(1300, 1900)); }
  gesture(n, secs = 5) { this.body.posture(n === 'chest' ? 'chestHand' : n, secs); }
  async pour(whom) {
    const S = this.S, B = S.bottle; if (B.user && B.user !== this) return; B.user = this; try {
      if (whom === 'player' && !S.player.drink || !this.glass && whom === this.name) {   // first round, at the island
        if (!await this.mark('island')) return; this.look(at(8.4, 3.3, 1), 6); this.reachTo(B.position, 2.6, 'Left'); S.audio.sfx('pour', { x: 8.35, y: 3.35 }); await wait(2300); const mine = !this.glass; if (mine) { const g = S.glasses[this.name]; g.setFill(1); this.take(g); } const o = this.other; if (!o.away && !o.glass) { const g = S.glasses[o.name]; g.setFill(1); g.visible = true; g.position.copy(at(8.75, 3.12, .925 + .118)); o.wants = g; }
        if (whom === 'player' && !S.player.drink) { S.audio.sfx('pour', { x: 8.35, y: 3.35 }); await wait(1900); const g = S.glasses.player; g.setFill(1); g.visible = true; this.body.hold('Left', g); this.offering = g; if (await this.approach('player', .95)) { this.look('player', 6); this.reachTo(o => o, 0); S.offer(this, g); } else S.offer(this, g); }
      } else {   // topping up: carry the bottle over
        const g = whom === 'player' ? S.player.drink : S.actors[whom]?.glass; if (!g) return; if (!await this.mark('island')) return; this.body.hold('Left', B); B.position.y = 1; const who = whom === 'player' ? 'player' : whom === this.name ? null : 'partner'; if (who && !await this.approach(who, .85)) { this.dropBottle(); return; } S.audio.sfx('pour', { ...this.plan, h: 1.1 }); for (let i = 0; i < 12; i++) { await wait(140); g.setFill(Math.max(g.fill, i / 11)); } if (whom === 'player') S.onRefill?.(); await wait(400); await this.mark('island'); this.dropBottle();
      }
    } finally { if (B.user === this) B.user = null; if (this.body.held.Left?.obj === B) this.dropBottle(); }
  }
  dropBottle() { if (this.body.held.Left?.obj !== this.S.bottle) return; this.body.drop('Left'); const b = this.S.bottle; b.position.copy(b.home); b.quaternion.identity(); this.S.audio.sfx('set', { x: 8.35, y: 3.35 }); }
  async touch() { const o = this.other; if (o.away) return; if (dist(this.plan, o.plan) > .85 && !await this.approach('partner', .62)) return; this.look('partner', 4); const b = o.body.B.LeftArm.getWorldPosition(new T.Vector3()), c = o.body.B.RightArm.getWorldPosition(new T.Vector3()), n = b.distanceTo(this.body.pos) < c.distanceTo(this.body.pos) ? b : c; const side = this.glass ? 'Left' : 'Right'; this.reachTo(n.add(new T.Vector3(0, -.03, 0)), 2.4, side); await wait(500); const good = o.emo.v.affection + o.emo.v.vulnerability * .5 - o.emo.v.anger - o.emo.v.resentment * .4; if (good > .25) { o.body.postTo.tilt = -.6; setTimeout(() => { o.body.postTo.tilt = 0; }, 3500); o.emo.feel({ affection: .05, vulnerability: .06 }); } else { o.body.jolt = 1; o.stepAway(this.plan, .4); } }
  async stepAway(from, d = .5) { if (this.seat) { this.look('down', 3); return; } const p = this.plan, l = dist(p, from) || 1, q = { x: p.x + (p.x - from.x) / l * d, y: p.y + (p.y - from.y) / l * d }; if (this.S.nav.free(q)) await this.walk(q, from, .6); }
  // ---- one instruction from the script
  async do(cmd) {
    const S = this.S, [c, x] = cmd.trim().split(':'); if (this.gone) return; if (REACHY[c]) return this.gesture(c, rnd(4, 8)); switch (c) {
      case 'sip': return this.sip(); case 'pour': return this.pour(x || 'player'); case 'put_down': return this.putDown(); case 'stand': return this.stand(); case 'sit': return this.sit(x || 'sofa'); case 'go': if (x === 'player') return this.approach('player'); if (x === 'partner') return this.approach('partner', .9); if (x === 'hall' && ROOMS(S.player.plan) === 'the hallway') return this.approach('player', 1.3); return this.mark(x === 'sofa' || x === 'armchair' ? 'sofa' : x);
      case 'step_back': return this.stepAway(this.other.plan, .55); case 'touch': return this.touch(); case 'turn_away': { const a = this.body.yaw + 2.2; this.body.turnTo = a; this.look(null, 5); return; }
      case 'laugh': this.body.act_(this.body.m.tagged('laugh'), .8); this.body.jolt = .5; this.actHold = 2; return; case 'sigh': S.audio.breath(this.plan, 'sigh', this.name === 'adrian'); this.body.shrug = .5; this.body.postTo.slump = .8; return; case 'scoff': S.audio.breath(this.plan, 'scoff', this.name === 'adrian'); this.body.jolt = .4; return; case 'shrug': this.body.shrug = 1; return; case 'nod': this.body.nod = 1; return; case 'shake': this.body.shake = 1.1; return;
      case 'record': if (await this.mark('record')) S.record(x !== 'stop'); return; case 'take_letter': if (await this.mark('island')) { S.audio.sfx('paper', { x: 8.7, y: 3.46 }); if (S.world.parts.letter) S.world.parts.letter.visible = false; S.letterGone = true; } return;
      case 'bedroom': return this.hide(); case 'leave': return this.leave(); case 'show_out': this.showing = true; if (await this.mark('door')) { S.openDoor(); this.look('player', 20); } return;
    }
  }
  /** Through the bedroom door, which closes; and back out of it. */
  async hide() { const S = this.S, d = { x: 6.2, y: -2.84 }; if (!await this.mark('bedroom_door')) return; const k = ++this.task; this.busy = true; S.world.swing('bed', 1); S.audio.sfx('latch', d); this.reachTo(at(6.2, -2.55, 1.0), .7); await wait(420); await this.body.go([{ x: 6.95, z: 2.86 }], 1); if (k !== this.task && !this.away) this.task = k; this.vanish(); this.busy = false; S.world.swing('bed', 0); S.audio.sfx('shut', d); this.backAt = performance.now() + 28000; }
  async unhide() { if (!this.away || this.gone || this.coming) return; const S = this.S, d = { x: 6.2, y: -2.84 }; this.backAt = 0; this.coming = true; S.world.swing('bed', 1); S.audio.sfx('latch', d); await wait(650); this.coming = false; if (this.gone) return; this.appear({ x: 6.9, y: -2.86 }); const k = ++this.task; this.busy = true; await this.body.go([{ x: 5.75, z: 2.84 }], 1); S.world.swing('bed', 0); S.audio.sfx('shut', d); if (k === this.task) this.busy = false; }
  vanish() { this.away = true; this.body.root.visible = false; if (this.glass) this.glass.visible = false; } appear(p) { this.away = false; this.body.root.visible = true; if (this.glass) this.glass.visible = true; if (p) { this.body.pos.copy(at(p.x, p.y)); this.body.planted = false; } }
  async leave() {
    const S = this.S, case_ = this.name === 'lauren' && S.world.parts.suitcase; S.going = this.name; this.pushy = true;      // nobody blocks this door by standing in it: they come past you
    if (this.glass) await this.putDown(); if (this.glass) { const g = this.release(); g.visible = false; } if (!this.other.away && this.other.room === 'the hallway') this.other.stepAway({ x: 5.4, y: -2.6 }, .5); if (case_) { await this.mark('suitcase'); this.look(at(4.75, -.44, .5), 1.5); this.body.carry(case_, new T.Vector3(4.735, .555, .441)); S.audio.sfx('case', { x: 4.76, y: -.44 }); await wait(700); }
    await this.walk({ x: 5.42, y: -2.85 }, { x: 5.4, y: -5 }); S.openDoor(); await wait(700); this.look(null, 12); await this.walk({ x: 5.42, y: -4.5 }); await this.walk({ x: 7.05, y: -4.7 }); this.vanish(); if (case_) { this.body.carry(null); case_.visible = false; } this.pushy = false; this.gone = true; await wait(300); S.closeDoor(this.emo.v.anger > .6 ? 'slam' : 'shut'); S.onGone?.(this.name); }
  // ---- speech
  speak(l, dur) { this.tone = l.tone; this.toneT = dur / 1000 + 1.2; this.talk = dur / 1000; const to = l.to === 'self' ? 'down' : l.to === 'player' ? 'player' : 'partner'; this.look(to, dur / 1000 + .8); if (dur) { this.body.say(l.say, dur / 1000); const hot = /angry|sharp/.test(l.tone), m = this.body.m, quiet = /flat|tired|cold|soft|hurt|tender/.test(l.tone); this.body.act_(m.tagged(hot ? 'angry' : 'talk'), hot ? .85 : quiet ? .28 : .62, hot ? 1.05 : .9); if (l.say.length < 9) this.body.actTo *= .4; this.body.loud = hot ? 1.2 : quiet ? .8 : 1; }
    if (/nervous/.test(l.tone) && Math.random() < .35 && !l.do) this.gesture(pick(['neck', 'clasp', 'mouth']), rnd(2, 4)); const t = to === 'player' ? this.S.player.plan : to === 'partner' ? this.other.plan : null; if (t && !this.seat && !this.moving) { const e = Math.atan2(t.x - this.plan.x, -(t.y - this.plan.y)) - this.body.yaw, w = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); if (w > .75) this.body.faceTo(at(t.x, t.y)); } if (l.do) for (const c of l.do.split(',')) this.do(c); }
  shut() { this.body.hush(); this.talk = 0; this.body.actTo = 0; }
  hear(l, dur) { if (this.away) return; setTimeout(() => { if (!this.talk || this.talk <= 0) this.look(Math.random() < .82 ? (l.who === 'player' ? 'player' : 'partner') : l.to === 'player' && l.who !== 'player' ? 'player' : 'down', dur / 1000 + rnd(.3, 1.6)); }, rnd(120, 650)); if (/angry|sharp/.test(l.tone) && l.to !== 'player') this.body.jolt = Math.max(this.body.jolt, .5); }
  // ---- every frame
  update(dt) {
    const S = this.S, b = this.body, e = this.emo, v = e.v, sh = e.shown; e.update(dt); if (this.away) { if (this.backAt && performance.now() > this.backAt && !this.gone) { this.backAt = 0; this.unhide().then(() => this.approach('player')); } return; }
    if (this.toneT > 0) { this.toneT -= dt; if (this.toneT <= 0) this.tone = null; } if (this.talk > 0) { this.talk -= dt; if (this.talk <= 0) b.actTo = 0; } if (this.actHold > 0) { this.actHold -= dt; if (this.actHold <= 0) b.actTo = 0; }
    b.face = faceOf(e, this.tone, Math.min(1, this.toneT)); const p = b.postTo; p.tense = clamp(sh.anger * .8 + sh.anxiety * .55 + sh.frustration * .2); p.slump = clamp(sh.sadness * .8 + sh.vulnerability * .3 - sh.anger * .4); p.lean = this.talk > 0 && /sharp|angry|pleading|bright/.test(this.tone) ? .7 : -.1; b.breath.rate = .22 + v.anxiety * .12 + v.anger * .16; b.breath.amp = 1 + v.anger * .9 + v.sadness * .4; b.wander = clamp(sh.anxiety - .3) * .6; b.p.blush.value = clamp(.10 + v.embarrassment * .7 + v.anger * .45); b.p.wet.value = clamp((v.sadness - .55) * 2);
    // attention
    this.attnT -= dt; if (this.attnT <= 0 && !(this.talk > 0)) { const r = Math.random(), o = this.other, close = S.typing || S.player.staring === this.name; this.look(close ? 'player' : r < .40 ? 'player' : r < .62 && !o.away ? 'partner' : r < .72 && this.glass ? 'glass' : r < .86 ? 'down' : null, rnd(1.1, close ? 3 : 4)); if (this.attn === null) this.aside = rnd(-.9, .9); }
    const avoiding = this.attn === 'partner' && sh.embarrassment + sh.resentment * .5 > .4 || this.attn === 'player' && sh.embarrassment > .35; b.look.avoid += ((avoiding ? (this.name === 'adrian' ? .30 : -.30) : 0) - b.look.avoid) * Math.min(1, dt * 3);
    // hands and small business
    this.idleT -= dt; if (this.idleT <= 0) { this.idleT = rnd(5, 13) / (1 + v.anxiety * .8); if (!(this.talk > 0) && !this.busy) this.fidget(); } if (this.wants && !this.busy && !this.glass) { const g = this.wants; this.wants = null; this.mark('island_front').then(ok => { if (ok && !this.glass) { S.audio.sfx('set', { x: 8.75, y: 3.12 }); this.take(g); this.approach('player'); } }); }
    // keep the company of the guest
    this.driftT -= dt; if (this.driftT <= 0) { this.driftT = rnd(3.5, 7); this.drift(); }
  }
  fidget() { const s = this.emo.shown, r = Math.random(), b = this.body; if (this.glass && r < .42) return this.sip(); if (s.anger > .4 && r < .7) return this.gesture(pick(['crossed', 'hip']), rnd(5, 11)); if (s.anxiety > .3 && r < .75) return this.gesture(pick(this.name === 'adrian' ? ['neck', 'clasp', 'brow'] : ['hug', 'mouth', 'clasp']), rnd(3, 7)); if (s.sadness > .35 && r < .8) return this.gesture(this.seat ? 'lapHold' : 'hug', rnd(5, 10)); if (r < .85 && !this.seat) b.turnTo = b.yaw + rnd(-.25, .25); }
  drift() {
    const S = this.S; if (this.busy || this.talk > 0 || !S.live || S.leaving || S.going === this.name || this.showing || this.offering || this.wants) return; const pl = S.player.plan, me = this.plan, same = ROOMS(pl) === this.room, d = dist(pl, me); this.lastRoom = same ? 0 : this.lastRoom + 1; if (ROOMS(pl) === 'the landing') return;
    if (!same && this.lastRoom > (this.name === S.host ? 1 : 3) && (S.phase < 3 || this.name === S.host)) return void this.approach('player', 1.7); if (same && !this.seat) { if (d < .8) return void this.stepAway(pl, .45); if (S.player.seat && Math.random() < .45 && S.phase > 0) return void this.sit(ROOMS(pl) === 'the kitchen' ? 'table' : pick(['sofa', 'armchair', 'lounge'])); if (d > 3.1 && Math.random() < .5) return void this.approach('player', 1.8); const o = this.other; if (!o.away && this.emo.heat > .45 && dist(me, o.plan) < 1.05) return void this.stepAway(o.plan, .6); if (!this.clear(me, pl) && Math.random() < .4) return void this.approach('player', 1.6); if (Math.random() < .3) this.body.faceTo(at(pl.x, pl.y)); }
  }
}
