// One infected: senses, decisions, motion-matched locomotion, attacks, injuries, ragdoll and getting back up.
import { Character } from './character.js';
import { B } from '../anim/clips.js';
import { qrot, qirot, qmulInvA, qbasis, qnlerp } from '../anim/quat.js';
import { clamp, damp, wrap, lerp, rng, approach } from '../core/math.js';

export const TYPES = {
  shambler: {
    db: 'shambler',
    ids: ['z_tee', 'z_red', 'z_argyle', 'z_pink', 'z_f8', 'z_suit', 'z_scrubs'],
    hp: 100,
    speed: 1.05,
    chase: 1.35,
    dmg: 12,
    sight: 1,
    turn: 1.3,
    xp: 1,
  },
  drunk: { db: 'drunk', ids: ['z_argyle', 'z_red', 'z_f5', 'z_tee', 'z_pink'], hp: 90, speed: 0.95, chase: 1.45, dmg: 11, sight: 0.8, turn: 1.2 },
  dragger: { db: 'dragger', ids: ['z_f8', 'z_scrubs', 'z_red', 'z_tee'], hp: 95, speed: 0.7, chase: 0.95, dmg: 13, sight: 0.9, turn: 1.1, dragging: true },
  runner: {
    db: 'runner',
    ids: ['z_f5', 'z_scrubs', 'z_tee', 'z_pink'],
    hp: 75,
    speed: 1.3,
    chase: 3.7,
    dmg: 10,
    sight: 1.35,
    turn: 2.6,
    pitch: 1.18,
    lurks: true,
  },
  screamer: { db: 'drunk', ids: ['z_f5'], hp: 70, speed: 1, chase: 1.5, dmg: 8, sight: 1.4, turn: 1.4, pitch: 1.3, scream: true, tint: [1.05, 0.95, 0.95] },
  soldier: {
    db: 'shambler',
    ids: ['z_soldier'],
    hp: 165,
    speed: 1.05,
    chase: 1.45,
    dmg: 17,
    sight: 1,
    turn: 1.2,
    pitch: 0.82,
    armoured: { head: 0.34, torso: 0.42 },
    strength: 1,
  },
  fire: {
    db: 'dragger',
    ids: ['z_fire'],
    hp: 210,
    speed: 0.75,
    chase: 1.05,
    dmg: 19,
    sight: 0.8,
    turn: 1,
    pitch: 0.76,
    armoured: { head: 0.4, torso: 0.38, larm: 0.6, rarm: 0.6 },
    strength: 2,
  },
  guard: { db: 'shambler', ids: ['z_guard'], hp: 125, speed: 1, chase: 1.4, dmg: 13, sight: 1.1, turn: 1.3, pitch: 0.9, armoured: { torso: 0.7 } },
};
const SWINGS = [
  { c: 'hook_r', a: 12, hit: 33, b: 50, h: B.rhand },
  { c: 'hook_l', a: 14, hit: 34, b: 52, h: B.lhand },
  { c: 'backfist_r', a: 10, hit: 28, b: 46, h: B.rhand },
  { c: 'cross_r', a: 4, hit: 19, b: 36, h: B.rhand },
];
const T = new Float32Array(4),
  S = {},
  CP = { x: 0, y: 0, z: 0 };
let uid = 1;

export class Zombie extends Character {
  constructor(g, type, o) {
    const t = TYPES[type],
      id = o.id || rng.pick(t.ids),
      v = 0.9 + rng.next() * 0.16;
    super(g, id, g.db[t.db], { ...o, tint: (t.tint || [1, 1, 1]).map(c => c * v), anim: { hl: 0.16, every: 0.22, start: rng.int(g.db[t.db].N) } });
    Object.assign(this, {
      uid: uid++,
      type: t,
      kind: type,
      isZombie: true,
      hp: t.hp * (o.hpK || 1),
      maxHp: t.hp * (o.hpK || 1),
      state: o.state || 'idle',
      stT: 0,
      aware: false,
      detect: 0,
      think: rng.next() * 0.2,
      goal: null,
      path: null,
      pathI: 0,
      voice: 1 + rng.next() * 6,
      pitch: (t.pitch || 1) * (0.92 + rng.next() * 0.16),
      kx: 0,
      kz: 0,
      legs: { l: 46, r: 46 },
      atkCd: 0,
      grabCd: 2 + rng.next() * 5,
      speedK: 0.88 + rng.next() * 0.24,
      tr: new Float32Array(12),
      last: null,
      lostT: 0,
      flank: rng.next() < 0.3 ? (rng.chance(0.5) ? 1 : -1) : 0,
      wetFeet: 0,
      dragging: t.dragging,
      home: { x: this.x, y: this.y, z: this.z },
      calm: rng.next(),
      wantYaw: this.yaw,
      node: -1,
      bias: (rng.next() - 0.5) * 0.8,
    });
    this.mesh.mat.uniforms.uBloody.value = 0.12 + rng.next() * 0.4;
    this.mesh.mat.uniforms.uWet.value = 0.25;
    this.reachW = 0;
    this.bodyR = 0.26;
    this.stale = true;
  }
  armour(zone) {
    const a = this.type.armoured;
    return a ? a[zone] : 0;
  }
  get dead() {
    return this.state === 'dead';
  }
  get down() {
    return this.state === 'down' || this.state === 'getup';
  }
  say(n, vol = 0.8, o = {}) {
    if (this.voiceV && n !== 'z_death' && n !== 'z_pain' && n !== 'z_scream' && this.g.time < this.voiceEnd) return;
    const h = this.head();
    this.g.audio.stop(this.voiceV, 0.05);
    this.voiceV = this.g.audio.play(n, { x: h.x, y: h.y, z: h.z, vol, rate: this.pitch, ref: 1.7, ...o });
    this.voiceEnd = this.g.time + 1.4;
  }
  set(st) {
    this.state = st;
    this.stT = 0;
  }
  // Out of sight the skeleton is not animated, so its joints are out of date (or were never set at all).
  head() {
    return this.stale ? { x: this.x, y: this.y + (this.crawler ? 0.4 : 1.58), z: this.z } : this.joint(B.head);
  }
  joint(b, out) {
    this.freshen();
    return super.joint(b, out);
  }
  freshen() {
    if (this.stale) {
      this.stale = false;
      this.pose(1 / 60);
    }
  }

  // ── senses ──
  sense(dt) {
    const g = this.g,
      p = g.player;
    if (p.hp <= 0) {
      this.detect = 0;
      if (this.aware) {
        this.aware = false;
        this.set('wander');
      }
      return;
    }
    const dx = p.x - this.x,
      dz = p.z - this.z,
      dy = p.y - this.y,
      d = Math.hypot(dx, dz),
      a = Math.abs(wrap(Math.atan2(dx, dz) - this.yaw));
    let seen = 0;
    if (d < 24 && Math.abs(dy) < 5.6) {
      const vis = g.playerVis,
        range = (this.aware ? 1.7 : 1) * this.type.sight * (3.2 + 13 * vis),
        cone = this.aware ? 1.9 : 1.05;
      if ((a < cone && d < range) || d < (p.crouch && p.speed < 1.3 ? 0.8 : 1.5)) {
        const h = this.head(),
          b = p.joint(p.crouch ? B.chest : B.head);
        if (g.world.los(h.x, h.y + 0.08, h.z, b.x, b.y, b.z) || g.world.los(h.x, h.y + 0.08, h.z, p.x, p.y + 0.8, p.z))
          seen = d < 1.5 ? 6 : lerp(2.4, 0.5, d / range) * (a < 0.5 ? 1.3 : 0.8);
      }
    }
    this.sees = seen > 0;
    if (seen) {
      this.detect = Math.min(1.2, this.detect + seen * dt);
      this.last = { x: p.x, y: p.y, z: p.z, vx: p.vx, vz: p.vz };
      this.lostT = 0;
    } else {
      this.detect = Math.max(0, this.detect - dt * 0.22);
      this.lostT += dt;
    }
    if (!this.aware && this.detect >= 1) this.alert();
    else if (!this.aware && this.detect > 0.35 && (this.state === 'idle' || this.state === 'wander' || this.state === 'eat')) {
      this.goal = { ...this.last };
      this.path = null;
      this.set('investigate');
      if (rng.chance(0.5)) this.say('z_idle', 0.7);
    }
  }
  hear(x, y, z, loud, kind, src) {
    if (this.dead || this.state === 'grab' || this.down) return;
    if (this.state === 'mimic' || this.state === 'playdead') {
      if ((loud > 20 && rng.chance(0.4)) || Math.hypot(x - this.x, z - this.z) < 2) this.wake();
      return;
    }
    if (this.aware && this.sees) return;
    const e = 0.12 + loud * 0.02;
    this.goal = { x: x + rng.gauss() * e * 2, y, z: z + rng.gauss() * e * 2 };
    this.path = null;
    if (kind === 'gun' && src?.isPlayer && loud > 20) this.detect = Math.max(this.detect, 0.5);
    if (this.state !== 'chase' && this.state !== 'attack' && this.state !== 'stagger') {
      if (this.state !== 'investigate') {
        this.reactT = 0.15 + rng.next() * 0.55;
        if (rng.chance(0.6)) this.say(kind === 'gun' ? 'z_alert' : 'z_idle', 0.8);
      }
      this.set('investigate');
      this.hurry = kind === 'gun' || kind === 'glass';
    }
  }
  alert(quiet) {
    if (this.dead) return;
    const was = this.aware;
    this.aware = true;
    this.detect = 1.2;
    this.lostT = 0;
    const p = this.g.player;
    this.last = { x: p.x, y: p.y, z: p.z, vx: 0, vz: 0 };
    if (['idle', 'wander', 'investigate', 'search', 'eat', 'lurk', 'mimic'].includes(this.state)) this.set('chase');
    if (!was) {
      this.g.hud.spotted?.(this);
      if (!quiet) this.say('z_alert', 1);
      if (this.type.scream) this.doScream();
      else this.g.zombies.rally(this, 6.5);
    }
  }
  doScream() {
    this.set('scream');
    this.say('z_scream', 1.4, { ref: 4, wet: 2 });
    this.g.noise(this.x, this.y, this.z, 32, 'scream', this);
    this.g.director?.screamed(this);
    this.g.cam.shake(0.12);
  }
  wake() {
    if (this.state === 'playdead') {
      this.anim.act.rate = 0.95 + rng.next() * 0.4;
      this.set('getup');
      this.say('z_idle', 0.8);
    } else if (this.state === 'mimic') {
      this.set('idle');
      this.anim.rate = 1;
      this.alert();
      this.g.audio.sting(0.8);
    }
  }

  // ── one frame ──
  update(dt) {
    const g = this.g;
    this.stT += dt;
    if (this.state === 'dead' || this.state === 'down') return this.updateRag(dt);
    this.atkCd -= dt;
    this.grabCd -= dt;
    this.think -= dt;
    const p = g.player,
      dx = p.x - this.x,
      dz = p.z - this.z,
      d = (this.dist = Math.hypot(dx, dz)),
      far = d > 20 || !this.onScreen;
    if (this.state === 'mimic' || this.state === 'playdead') {
      const near = d < (this.state === 'mimic' ? 2.6 : 2.3) && Math.abs(p.y - this.y) < 1.5;
      const away = Math.cos(wrap(g.cam.yaw - Math.atan2(-dx, -dz))) < 0.35;
      if (near && (away ? this.stT > 0 : d < 1.4) && g.world.los(this.x, this.y + 1, this.z, p.x, p.y + 1.2, p.z)) {
        this.near = (this.near || 0) + dt;
        if (this.near > 0.35 + this.calm * 0.8) this.wake();
      }
      if (this.state === 'mimic' || this.state === 'playdead') {
        if (!this.posed) {
          this.posed = true;
          this.anim.rate = 0;
          this.ik = 0;
          this.anim.update(1 / 60, null);
          this.pose(1 / 60);
          this.ik = this.state === 'mimic' ? 1 : 0;
        }
        return;
      }
    }
    if (this.think <= 0) {
      const h = this.aware ? 0.14 : 0.22;
      this.sense(h);
      this.decide(h);
      this.think = h * (0.85 + rng.next() * 0.3);
    }
    const sp = this.steer(dt),
      ty = this.wantYaw;
    this.locomote(dt, sp, ty, far);
    this.act(dt, d, dx, dz);
    this.animate(dt, far, d);
    this.chatter(dt, d);
  }
  decide(dt) {
    const g = this.g,
      p = g.player;
    switch (this.state) {
      case 'idle':
        if (this.stT > 4 + this.calm * 14 && rng.chance(0.25)) {
          this.goal = null;
          this.path = null;
          this.set('wander');
        }
        break;
      case 'eat':
        if (this.stT > 40) this.set('wander');
        break;
      case 'wander':
        if (!this.path) {
          const h = rng.chance(0.35) ? this.home : this,
            n = g.nav.randomNear(h.x, h.y, h.z, 7, rng);
          if (n >= 0) this.setPath(n);
          else this.set('idle');
        } else if (this.arrived) {
          this.path = null;
          if (rng.chance(0.6)) this.set('idle');
        }
        break;
      case 'investigate':
        if (!this.path && this.goal) {
          const n = g.nav.node(this.goal.x, this.goal.y, this.goal.z);
          if (n >= 0) this.setPath(n);
          else {
            this.goal = null;
            this.set('search');
          }
        }
        if (this.arrived || this.stT > 26) {
          this.path = null;
          this.set('search');
          this.looks = 0;
        }
        break;
      case 'search':
        if (!this.path || this.arrived) {
          this.path = null;
          if (this.waitT > 0) {
            this.waitT -= dt;
            break;
          }
          if ((this.looks = (this.looks || 0) + 1) > 4) {
            this.aware = false;
            this.hurry = false;
            this.set('wander');
            break;
          }
          this.waitT = 0.8 + rng.next() * 2;
          this.wantYaw = this.yaw + rng.gauss() * 2.2;
          const c =
              this.last && this.lostT < 25 ? { x: this.last.x + (this.last.vx || 0) * 1.5, y: this.last.y, z: this.last.z + (this.last.vz || 0) * 1.5 } : this,
            n = g.nav.randomNear(c.x, c.y, c.z, 5 + this.looks, rng);
          if (n >= 0) this.setPath(n);
        }
        break;
      case 'chase':
        if (this.lostT > 5.5) {
          this.goal = this.last;
          this.path = null;
          if (this.type.lurks && rng.chance(0.7)) this.startLurk();
          else this.set('investigate');
        } else if (this.type.scream && this.sees && this.dist > 5 && this.screamCd !== undefined && g.time > this.screamCd) this.doScream();
        break;
      case 'lurk':
        if ((this.sees && this.dist < 6.5) || this.stT > 45) {
          this.alert(true);
          this.set('chase');
          if (this.stT > 45) this.set('search');
          else this.say('z_attack', 1);
        }
        break;
    }
    if (this.aware && p.hp > 0 && this.state === 'search' && this.sees) this.set('chase');
  }
  setPath(n) {
    const g = this.g,
      s = g.nav.node(this.x, this.y, this.z);
    this.path = g.nav.path(s, n);
    this.pathI = 0;
    this.arrived = !this.path;
    this.stuckT = 0;
  }
  startLurk() {
    const g = this.g,
      p = g.player;
    for (let i = 0; i < 10; i++) {
      const n = g.nav.randomNear(this.last.x, this.last.y, this.last.z, 9, rng);
      if (n < 0) continue;
      const nv = g.nav;
      if (Math.hypot(nv.x[n] - p.x, nv.z[n] - p.z) > 4 && !g.world.los(nv.x[n], nv.y[n] + 1.4, nv.z[n], p.x, p.y + 1.4, p.z)) {
        this.setPath(n);
        this.set('lurk');
        return;
      }
    }
    this.set('investigate');
  }

  // chooses a direction (wantYaw) and speed for this frame
  steer(dt) {
    const g = this.g,
      t = this.type,
      p = g.player,
      nav = g.nav;
    let sp = 0;
    const leg = Math.min(this.legs.l, this.legs.r) < 10 ? 0.72 : 1,
      sK = this.speedK * leg * (g.diff?.speed ?? 1);
    const toward = (x, z) => {
      this.wantYaw = Math.atan2(x - this.x, z - this.z);
    };
    switch (this.state) {
      case 'chase':
      case 'attack': {
        const direct = this.dist < 7 && Math.abs(p.y - this.y) < 0.8 && this.sees && this.clearTo(p);
        if (this.state === 'attack') {
          toward(p.x, p.z);
          return this.dist > 0.95 ? t.speed * 0.7 * sK : 0;
        }
        if (direct) {
          toward(p.x + (p.vx || 0) * 0.35, p.z + (p.vz || 0) * 0.35);
          if (this.flank && this.dist > 2.6 && g.zombies.near(this, 2.2) > 1) this.wantYaw += this.flank * 0.75;
          return this.dist < 0.85 || (this.dist < 4 && !this.crawler && g.zombies.queued(this))
            ? 0
            : (this.crawler ? 0.8 : t.chase) * sK * (this.dist < 3 && t.chase < 2 ? 1.12 : 1);
        }
        const n = nav.node(this.x, this.y, this.z);
        if (n >= 0 && nav.dist[n] < 1e8) {
          nav.steer(n, S);
          let x = S.x,
            z = S.z;
          if (this.dist > 6) {
            const a = Math.atan2(x - this.x, z - this.z);
            x += Math.cos(a) * this.bias;
            z -= Math.sin(a) * this.bias;
          }
          toward(x, z);
          this.block = g.doors.ahead(this, x, z);
        } else if (this.last) toward(this.last.x, this.last.z);
        if (this.block && this.state === 'chase') {
          this.set('bang');
          return 0;
        }
        sp = (this.crawler ? 0.8 : t.chase) * sK;
        break;
      }
      case 'investigate':
      case 'wander':
      case 'search':
      case 'lurk':
        if (this.reactT > 0) {
          this.reactT -= dt;
          if (this.goal) toward(this.goal.x, this.goal.z);
          return 0;
        }
        if (this.path && this.pathI < this.path.length) {
          while (
            this.pathI < this.path.length - 1 &&
            (Math.hypot(nav.x[this.path[this.pathI]] - this.x, nav.z[this.path[this.pathI]] - this.z) < 0.55 ||
              (this.pathI + 1 < this.path.length && nav.clear((this.node = nav.node(this.x, this.y, this.z)), this.path[this.pathI + 1])))
          )
            this.pathI++;
          const n = this.path[this.pathI];
          toward(nav.x[n], nav.z[n]);
          this.arrived = this.pathI >= this.path.length - 1 && Math.hypot(nav.x[n] - this.x, nav.z[n] - this.z) < 0.6;
          const moved = Math.hypot(this.x - (this.ox ?? this.x), this.z - (this.oz ?? this.z));
          this.stuckT = moved < dt * 0.15 ? (this.stuckT || 0) + dt : 0;
          this.ox = this.x;
          this.oz = this.z;
          if (this.stuckT > 2.5) this.arrived = true;
          const door = g.doors.ahead(this, nav.x[n], nav.z[n]);
          if (door) {
            if (this.state === 'investigate' && this.hurry) {
              this.block = door;
              this.resume = 'investigate';
              this.set('bang');
              return 0;
            }
            this.arrived = true;
          }
          sp = this.arrived
            ? 0
            : (this.state === 'lurk' || (this.hurry && this.state === 'investigate')
                ? lerp(t.speed, t.chase, 0.6)
                : t.speed * (this.state === 'wander' ? 0.8 : 1)) * sK;
        }
        break;
      case 'bang':
        if (!this.block || !this.block.closed) {
          this.block = null;
          this.set(this.aware ? 'chase' : this.resume || 'investigate');
          break;
        }
        toward(this.block.x, this.block.z);
        if (this.atkCd <= 0) {
          this.atkCd = 1.1 + rng.next() * 0.8;
          this.swing(() => this.block?.hit?.(this.type.strength ? 26 : 13, this));
        }
        break;
      case 'scream':
        toward(p.x, p.z);
        if (this.stT > 2.1) {
          this.screamCd = g.time + 24;
          this.set('chase');
        }
        break;
      case 'stagger':
        if (this.stT > this.stagLen) {
          this.set(this.aware ? 'chase' : 'search');
          this.anim.db = this.baseDb();
          this.anim.idx = -1;
          this.anim.force = true;
        }
        break;
      case 'grab':
        toward(p.x, p.z);
        break;
      case 'getup':
        if (!this.anim.act) this.afterGetup();
        break;
    }
    return sp;
  }
  clearTo(p) {
    const n = this.g.nav,
      a = n.node(this.x, this.y, this.z),
      b = n.node(p.x, p.y, p.z);
    return a >= 0 && b >= 0 && n.clear(a, b);
  }
  baseDb() {
    const g = this.g;
    return this.crawler ? g.db.crawl : Math.min(this.legs.l, this.legs.r) < 10 ? g.db.dragger : g.db[this.type.db];
  }

  locomote(dt, sp, want, far) {
    const g = this.g,
      tr = this.tr,
      st = this.state;
    let vx, vz;
    const da = wrap(want - this.yaw);
    if (st === 'stagger') {
      const c = Math.cos(this.yaw),
        s = Math.sin(this.yaw);
      vx = this.kx * c - this.kz * s;
      vz = this.kx * s + this.kz * c;
    }
    const turnHl = 0.34 / this.type.turn;
    for (let k = 0; k < 3; k++) {
      const t = (k + 1) / 3,
        a = st === 'stagger' ? 0 : da * (1 - Math.pow(2, -t / turnHl));
      if (st === 'stagger') {
        tr[k * 2] = vx * t * 0.7;
        tr[k * 2 + 1] = vz * t * 0.7;
      } else {
        const m = da * (1 - Math.pow(2, (-t * 0.5) / turnHl));
        tr[k * 2] = Math.sin(m) * sp * t;
        tr[k * 2 + 1] = Math.cos(m) * sp * t;
      }
      tr[6 + k * 2] = Math.sin(a);
      tr[7 + k * 2] = Math.cos(a);
    }
    if (st === 'grab' || st === 'eat') {
      this.anim.update(dt, tr);
    } else {
      this.anim.every = this.crawler ? 9 : far ? 0.4 : 0.18;
      this.anim.rate = this.crawler ? (sp > 0 ? 1.7 : 0.12) : 1;
      this.anim.update(dt, tr);
      const rm = this.anim.rm,
        c = Math.cos(this.yaw),
        s = Math.sin(this.yaw);
      let mx = rm[0] * c + rm[1] * s,
        mz = -rm[0] * s + rm[1] * c;
      if (!this.anim.act && st !== 'stagger') {
        const v = Math.hypot(mx, mz) / Math.max(dt, 1e-4),
          lim = sp < 0.05 ? 0.25 : Math.max(sp * 1.25, 0.5);
        if (v > lim) {
          mx *= lim / v;
          mz *= lim / v;
        }
      }
      this.x += mx;
      this.z += mz;
      this.yaw += rm[2];
      if (!this.anim.act && st !== 'stagger') this.yaw += clamp(wrap(want - this.yaw), -1, 1) * Math.min(1, dt * this.type.turn * (sp > 0.05 ? 1.5 : 0.8));
    }
    if (this.kx || this.kz) {
      this.x += this.kx * dt;
      this.z += this.kz * dt;
      const k = Math.exp(-dt * 4.2);
      this.kx *= k;
      this.kz *= k;
      if (Math.abs(this.kx) + Math.abs(this.kz) < 0.05) this.kx = this.kz = 0;
    }
    if (st !== 'grab') g.zombies.separate(this, dt);
    CP.x = this.x;
    CP.y = this.y;
    CP.z = this.z;
    g.world.resolve(CP, this.bodyR, this.crawler ? 0.4 : 1.7);
    this.x = CP.x;
    this.z = CP.z;
    const gr = g.world.ground(this.x, this.y, this.z, 0.5);
    if (gr.y > this.y - 0.7) {
      this.y += (gr.y - this.y) * damp(0.05, dt);
      this.vy = 0;
    } else if (gr.y > -1e8) {
      this.vy -= 9.8 * dt;
      this.y = Math.max(gr.y, this.y + this.vy * dt);
      if (this.y - gr.y > 0.9 && this.vy < -2) this.knockdown(0, 0, 1);
    }
    this.surf = gr.surf;
    this.room = g.view.roomAt(this.x, this.y + 1, this.z, this.room);
    this.mesh.room(this.room);
  }
  onStep(f, x, z) {
    if (this.dist < 18 && this.state !== 'mimic') this.g.fx.footstep(this, f, x, z, this.type.chase > 2 && this.state === 'chase' ? 0.7 : 0.42);
  }

  // ── attacks ──
  swing(fn, heavy) {
    const s = rng.pick(SWINGS),
      fast = this.type.chase > 2 ? 1.25 : 1,
      r = (0.82 + rng.next() * 0.18) * fast;
    this.anim.layer(s.c, { from: s.a, to: s.b, rate: r, in: 0.16, out: 0.3, w: 0.95, events: [[s.hit - 3, () => fn(s)]] });
  }
  act(dt, d) {
    const g = this.g,
      p = g.player;
    if (this.state === 'grab') return this.grabTick(dt, p);
    if ((this.state !== 'chase' && this.state !== 'attack') || p.hp <= 0) return;
    const lvl = Math.abs(p.y - this.y) < 0.9,
      face = Math.abs(wrap(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw));
    if (this.state === 'attack') {
      if (this.stT > this.atkLen) this.set('chase');
      return;
    }
    if (!lvl || this.atkCd > 0) return;
    if (this.crawler) {
      if (d < 1.0) {
        this.atkCd = 1.5 + rng.next();
        this.say('z_attack', 0.9);
        this.pendT = 0.45;
      }
      return;
    }
    if (d < 1.45 && face < 0.7 && p.state !== 'grabbed' && g.zombies.tokens(this)) {
      if (this.grabCd <= 0 && d < 1.25 && p.iframes <= 0 && p.state !== 'vault' && !g.noGrab) {
        this.grabCd = 9 + rng.next() * 9;
        this.set('attack');
        this.atkLen = 0.5;
        this.lungeT = 0.42;
        this.say('z_attack', 1);
        return;
      }
      this.set('attack');
      this.atkLen = 1.15 / (this.type.chase > 2 ? 1.3 : 1);
      this.atkCd = this.atkLen + 0.35 + rng.next() * 1.1;
      this.say('z_attack', 0.9);
      this.swing(s => {
        if (this.state === 'attack' && !this.dead) this.strike(s);
      });
    }
  }
  strike(s) {
    const p = this.g.player,
      d = Math.hypot(p.x - this.x, p.z - this.z),
      a = Math.abs(wrap(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw));
    this.g.audio.play('whoosh', { x: this.x, y: this.y + 1.2, z: this.z, vol: 0.3, rate: 0.8 });
    if (d < 1.28 && a < 0.95 && Math.abs(p.y - this.y) < 1) {
      const dx = (p.x - this.x) / (d || 1),
        dz = (p.z - this.z) / (d || 1);
      if (p.hurt(this.type.dmg * (0.8 + rng.next() * 0.4), dx, dz, this)) this.g.audio.play('flesh', { x: p.x, y: p.y + 1.2, z: p.z, vol: 0.7 });
    }
  }
  grabTick(dt, p) {
    if (p.state !== 'grabbed' || p.grabber !== this) {
      this.set('chase');
      return;
    }
    const a = Math.atan2(p.x - this.x, p.z - this.z),
      k = damp(0.05, dt),
      tx = p.x - Math.sin(a) * 0.62,
      tz = p.z - Math.cos(a) * 0.62;
    this.x += (tx - this.x) * k;
    this.z += (tz - this.z) * k;
    this.yaw += wrap(a - this.yaw) * k;
    this.biteT = (this.biteT ?? 0.9) - dt;
    if (this.biteT <= 0) {
      this.biteT = 1.05;
      p.hurt(7 + this.type.dmg * 0.25, Math.sin(a) * 0.3, Math.cos(a) * 0.3, this, 'bite');
      this.say('z_attack', 0.9);
      this.g.audio.play('gore', { x: p.x, y: p.y + 1.5, z: p.z, vol: 0.5 });
    }
  }
  release() {
    if (this.state === 'grab') this.set('chase');
  }

  // ── being hurt ──
  damage(d, i) {
    const g = this.g;
    this.freshen();
    if (this.dead) {
      if (this.rag) g.physics.impulse(this.rag, i.bone, i.dir[0] * 16 * i.force, i.dir[1] * 16 * i.force + 3, i.dir[2] * 16 * i.force, i.at.x, i.at.y, i.at.z);
      return;
    }
    if (this.state === 'mimic' || this.state === 'playdead') {
      this.anim.rate = 1;
      if (this.state === 'playdead') this.anim.act = null;
      this.set('idle');
    }
    this.hp -= d;
    const u = this.mesh.mat.uniforms.uBloody;
    u.value = Math.min(0.42, u.value + Math.min(d, 90) * 0.0016);
    this.flinch(i.bone, ...i.dir, i.kind === 'bullet' ? 5 + d * 0.05 : 7 + d * 0.09);
    if (!this.aware && !i.silent) this.alert(true);
    if (i.zone === 'lleg') this.legs.l -= d;
    if (i.zone === 'rleg') this.legs.r -= d;
    const leg = Math.min(this.legs.l, this.legs.r);
    this.anim.layers.forEach(l => {
      if (i.force > 0.8) l.done = true;
    });
    if (this.state === 'grab' && i.force > 0.4) {
      const p = g.player;
      p.state = 'move';
      p.grabber = null;
      p.iframes = 0.5;
      this.set('chase');
    }
    if (this.hp <= 0) return this.die(i);
    if (leg <= -12 && !this.crawler) {
      this.crawler = true;
      this.bodyR = 0.3;
      return this.knockdown(i.dir[0], i.dir[2], i.force, i);
    }
    if (leg < 10 && !this.limp) {
      this.limp = true;
      this.dragging = true;
      this.anim.db = this.baseDb();
      this.anim.idx = -1;
      this.anim.force = true;
    }
    if (rng.chance(0.7)) this.say('z_pain', 0.9);
    if (this.state === 'down' || this.state === 'getup') {
      if (this.rag) g.physics.impulse(this.rag, i.bone, i.dir[0] * 20 * i.force, 8, i.dir[2] * 20 * i.force);
      return;
    }
    const res = this.type.strength ? 0.55 : 1;
    if (
      (i.heavy && rng.chance(0.75 * res)) ||
      (i.kind !== 'bullet' && i.force > 1.6 && res === 1) ||
      (i.zone.endsWith('leg') && d > 26 && rng.chance(0.35 * res))
    )
      return this.knockdown(i.dir[0], i.dir[2], i.force, i);
    const push = i.force * res * (i.zone === 'head' ? 1.15 : 1);
    this.stagger(i.dir[0], i.dir[2], push * (i.kind === 'bullet' ? 0.9 : 1.9), i.kind === 'bullet' ? 0.34 : 0.72);
  }
  stagger(dx, dz, v, len) {
    const l = Math.hypot(dx, dz) || 1;
    if (this.crawler) {
      this.kx = (dx / l) * v * 0.4;
      this.kz = (dz / l) * v * 0.4;
      return;
    }
    this.kx = (dx / l) * v;
    this.kz = (dz / l) * v;
    this.atkCd = Math.max(this.atkCd, 0.5 + len * 0.6);
    if (this.anim.act) this.anim.act = null;
    this.stagLen = len;
    if (this.state !== 'stagger' || len > 0.5) {
      this.set('stagger');
      this.anim.db = this.g.db.player;
      this.anim.idx = -1;
      this.anim.force = true;
    }
  }
  shoved(dx, dz, from, k = 1) {
    if (this.dead || this.down) return;
    if (this.state === 'grab') this.set('chase');
    this.flinch(B.chest, dx, 0.1, dz, 9);
    if (!this.aware) this.alert(true);
    this.grabCd = Math.max(this.grabCd, 4);
    if (!this.type.strength && rng.chance(0.18 * k)) this.knockdown(dx, dz, 1.1 * k);
    else this.stagger(dx, dz, 2.7 * k * (this.type.strength ? 0.6 : 1), 0.85);
    this.say('z_pain', 0.6);
  }
  startRag(dx, dz, f, i) {
    const g = this.g;
    this.freshen();
    this.anim.layers.length = 0;
    const P = this.rig.P,
      push = 0.55 + 1.45 * f,
      bend = rng.next();
    this.rag = g.physics.createRagdoll(
      this.rig,
      (b, o) => {
        this.jointVel(b, o);
        const h = clamp((P[b * 3 + 1] - this.y) / 1.35, 0, 1.15);
        o[0] += dx * push * h;
        o[2] += dz * push * h;
      },
      { legs: bend < 0.3 ? 0.12 : 0.5 + bend * 0.7, hold: 0.36 + rng.next() * 0.34 },
    );
    if (i?.at) g.physics.impulse(this.rag, i.bone, i.dir[0] * 13 * f, i.dir[1] * 13 * f + 2, i.dir[2] * 13 * f, i.at.x, i.at.y, i.at.z);
    this.landed = false;
    this.fallV = 0;
  }
  knockdown(dx, dz, f = 1, i) {
    if (this.state === 'grab') this.g.player.grabber = null;
    this.startRag(dx, dz, f, i);
    this.set('down');
    this.downFor = 0.7 + rng.next() * 1.4;
    if (this.g.player.state === 'grabbed' && !this.g.player.grabber) this.g.player.state = 'move';
  }
  die(i) {
    const g = this.g;
    if (this.state === 'grab' && g.player.grabber === this) {
      g.player.state = 'move';
      g.player.grabber = null;
      g.player.iframes = 0.6;
    }
    if (!this.rag) this.startRag(i.dir[0], i.dir[2], i.force * (i.zone === 'head' ? 0.6 : 0.9), i);
    else g.physics.impulse(this.rag, i.bone, i.dir[0] * 20, 6, i.dir[2] * 20);
    this.set('dead');
    this.aware = false;
    if (!i.silent) this.say('z_death', i.zone === 'head' && i.kind === 'bullet' ? 0.25 : 0.9);
    g.zombies.onDeath(this, i);
    this.searchable = true;
  }
  updateRag(dt) {
    const g = this.g;
    if (this.dead && this.mesh.frozen) return;
    if (this.rag) {
      g.physics.poseRagdoll(this.rag, dt);
      const P = this.rig.P;
      this.x = P[0];
      this.z = P[2];
      this.y = Math.max(g.world.ground(P[0], P[1] + 0.3, P[2]).y, P[1] - 1);
      this.applyRagLook();
      const sp = this.rag.speed;
      if (!this.landed && this.rag.t > 0.12 && P[B.chest * 3 + 1] - this.y < 0.42) {
        this.landed = true;
        g.audio.play('bodyfall', { x: this.x, y: this.y, z: this.z, vol: 0.75 });
        g.noise(this.x, this.y, this.z, 6, 'fall');
        for (let i = 0; i < 3; i++)
          g.particles.smoke(this.x + rng.gauss() * 0.4, this.y + 0.06, this.z + rng.gauss() * 0.4, { s: 0.1, s1: 0.6, a: 0.13, life: 1.2 });
      }
      if (this.wetT === undefined && this.dead && this.rag.t > 0.5) {
        this.wetT = 1;
      }
      if (this.dead && sp > 0.5 && rng.chance(dt * 6)) g.decals.drip(P[B.chest * 3], this.y + 0.3, P[B.chest * 3 + 2], 0.1);
      this.mesh.commit();
    }
    this.room = g.view.roomAt(this.x, this.y + 1, this.z, this.room);
    this.mesh.room(this.room);
    if (this.dead) {
      if (!this.pooled && this.rag && this.rag.still > 0.25) {
        this.pooled = true;
        const c = this.joint(rng.chance(0.5) ? B.chest : B.head);
        g.decals.pool(c.x, c.y, c.z, 0.9 + rng.next() * 0.7);
      }
      if (this.rag && (this.rag.still > 1.2 || this.rag.t > 9)) {
        g.physics.removeRagdoll(this.rag);
        this.rag = null;
        this.mesh.freeze();
      }
    } else if (this.rag && ((this.rag.still > 0.1 && this.stT > this.downFor) || this.stT > 5)) this.getUp();
  }
  applyRagLook() {
    const R = this.rig;
    R.curl('l', 0.55);
    R.curl('r', 0.5);
    R.setL(22, [Math.cos(0.16), Math.sin(0.16), 0, 0]);
    R.extras();
  }
  // stand back up from wherever the ragdoll came to rest
  getUp() {
    const g = this.g,
      R = this.rig;
    if (this.rag) {
      g.physics.removeRagdoll(this.rag);
      this.rag = null;
    }
    qrot(T, 0, R.G, B.chest * 4, 0, 0, 1);
    const face = T[1] > 0 ? 'getup_back' : rng.pick(['getup_front', 'getup_front2']),
      c = g.clips.by[face];
    const pos = new Float32Array(3),
      rot = new Float32Array(88);
    g.clips.sample(c, 0, 0, pos, rot);
    qrot(T, 0, R.G, 0, 0, 1, 0);
    const ra = Math.atan2(T[0], T[2]);
    qrot(T, 0, rot, 0, 0, 1, 0);
    const ca = Math.atan2(T[0], T[2]);
    this.yaw = wrap(ra - ca);
    this.adoptPose();
    this.set('getup');
    if (this.crawler) {
      this.anim.db = g.db.crawl;
      this.anim.idx = -1;
      this.anim.force = true;
      this.anim.chl = 0.4;
      this.ik = 0;
      this.afterGetup();
      return;
    }
    this.ik = 0;
    this.anim.play(face, { rate: 1.15 + rng.next() * 0.35, hl: 0.28 });
    this.say('z_idle', 0.7);
    this.wantYaw = this.yaw;
  }
  // copies the current world pose into the animator so the next clip blends out of it
  adoptPose() {
    const R = this.rig,
      a = this.anim,
      P = R.P,
      d = this.def,
      O = d.off,
      y = this.yaw,
      q = new Float32Array([Math.cos(y / 2), 0, Math.sin(y / 2), 0]);
    a.rot.set(R.L.subarray(0, 88));
    qmulInvA(a.rot, 0, q, 0, R.G, 0);
    qrot(T, 0, R.G, 0, (O[42] + O[54]) / 2, (O[43] + O[55]) / 2, (O[44] + O[56]) / 2);
    const m = [P[0] + T[0] - this.x, P[1] + T[1] - this.y, P[2] + T[2] - this.z];
    qirot(T, 0, q, 0, ...m);
    a.pos[0] = T[0] / d.leg;
    a.pos[1] = T[1] / d.leg;
    a.pos[2] = T[2] / d.leg;
    a.lr.set(a.rot);
    a.lp.set(a.pos);
    a.act = null;
  }
  afterGetup() {
    this.ik = this.crawler ? 0 : 1;
    this.anim.db = this.baseDb();
    this.anim.idx = -1;
    this.anim.force = true;
    this.anim.chl = 0.35;
    this.set(this.aware ? 'chase' : 'search');
    this.atkCd = Math.max(this.atkCd, 0.5);
  }

  // ── pose ──
  animate(dt, far, d) {
    const g = this.g,
      p = g.player,
      R = this.rig;
    if (this.pendT > 0) {
      this.pendT -= dt;
      if (this.pendT <= 0 && this.dist < 1.15 && p.hp > 0 && Math.abs(p.y - this.y) < 0.8)
        p.hurt(this.type.dmg * 0.7, (p.x - this.x) / this.dist, (p.z - this.z) / this.dist, this);
    }
    if (this.lungeT > 0) {
      this.lungeT -= dt;
      const s = Math.sin(this.yaw),
        c = Math.cos(this.yaw);
      if (this.dist > 0.7) {
        this.x += s * dt * 2.6;
        this.z += c * dt * 2.6;
      }
      if (this.dist < 1.02 && p.iframes <= 0 && p.hp > 0 && p.state !== 'grabbed' && p.state !== 'vault' && p.state !== 'dodge') {
        this.lungeT = 0;
        this.set('grab');
        this.biteT = 0.95;
        p.grabbedBy(this);
      }
    }
    if (!this.onScreen && d > 9) {
      this.stale = this.jump = true;
      return;
    }
    this.stale = false;
    const st = this.state,
      wantReach = st === 'grab' ? 1 : this.lungeT > 0 ? 0.95 : st === 'chase' && !this.crawler && this.kind !== 'runner' ? clamp(1.7 - d * 0.32, 0, 0.72) : 0;
    this.reachW += (wantReach - this.reachW) * damp(0.14, dt);
    if (st !== 'getup' && !this.crawler) this.ik = far ? 0 : approach(this.ik, 1, dt * 2);
    this.pose(dt, {
      upper: () => {
        if (st === 'eat') this.lookAt(this.x + Math.sin(this.yaw) * 0.6, this.y, this.z + Math.cos(this.yaw) * 0.6, 0.5);
        else if (this.aware && d < 14 && st !== 'getup' && st !== 'stagger') {
          const h = p.joint(B.head);
          this.lookAt(h.x, h.y - 0.02, h.z, 0.85, 1.3, 0.8);
        } else if (this.detect > 0.3 && this.last) this.lookAt(this.last.x, this.last.y + 1.4, this.last.z, 0.6);
        if (st === 'scream') R.turn(B.head, [Math.cos(0.22), -Math.sin(0.22) * Math.cos(this.yaw), 0, Math.sin(0.22) * Math.sin(this.yaw)], []);
      },
      arms: () => {
        if (this.reachW < 0.02) return;
        const P = R.P,
          q = p.rig.P,
          n = [q[B.chest * 3] - P[B.chest * 3], 0, q[B.chest * 3 + 2] - P[B.chest * 3 + 2]],
          l = Math.hypot(n[0], n[2]) || 1;
        n[0] /= l;
        n[2] /= l;
        const rr = [-n[2], 0, n[0]],
          L = this.def.armLen,
          w = Math.sin(g.time * 3 + this.uid) * 0.03;
        for (const s of [1, -1]) {
          const sh = (s > 0 ? B.rarm : B.larm) * 3;
          let t;
          if (st === 'grab') {
            const a = (s > 0 ? B.larm : B.rarm) * 3;
            t = [q[a] - n[0] * 0.02, q[a + 1] + 0.05, q[a + 2] - n[2] * 0.02];
          } else {
            const r = Math.min(l - 0.1, L * 0.92);
            t = [P[sh] + n[0] * r - rr[0] * s * 0.07, P[sh + 1] - 0.04 + w * s + (s > 0 ? 0.05 : -0.03), P[sh + 2] + n[2] * r - rr[2] * s * 0.07];
          }
          const X = n.map(v => -v * s),
            Y = [0, 1, 0],
            Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
          const a = s > 0 ? B.rarm : B.larm;
          R.limb(a, a + 1, a + 2, t[0], t[1], t[2], rr[0] * s, -0.8, rr[2] * s, this.reachW);
          qnlerp(R.G, (a + 2) * 4, R.G, (a + 2) * 4, qbasis(...X, ...Y, ...Z), 0, this.reachW * 0.8);
        }
      },
      fingers: () => {
        const c = this.reachW > 0.3 ? 0.35 : 0.55;
        R.curl('l', [0.3, c, c * 1.2, c * 1.3, c * 1.1]);
        R.curl('r', [0.3, c * 1.1, c, c * 1.2, c * 1.4]);
        const j = st === 'grab' || this.voiceEnd > g.time ? 0.22 + 0.12 * Math.sin(g.time * 19 + this.uid) : 0.08;
        R.setL(22, [Math.cos(j / 2), Math.sin(j / 2), 0, 0]);
      },
    });
  }
  chatter(dt, d) {
    this.voice -= dt;
    if (this.voice <= 0) {
      const c = this.state === 'chase';
      this.voice = (c ? 2.2 : 6) + rng.next() * (c ? 3.5 : 11);
      if (d < 22 && this.state !== 'lurk')
        this.say(this.state === 'eat' ? 'z_eat' : c ? rng.pick(['z_idle', 'z_attack', 'z_alert']) : 'z_idle', c ? 0.85 : 0.55);
    }
    if (this.voiceV) {
      const P = this.rig.P,
        h = B.head * 3;
      this.moveT = (this.moveT || 0) - dt;
      if (this.moveT < 0) {
        this.moveT = 0.1;
        this.g.audio.move(this.voiceV, P[h], P[h + 1], P[h + 2]);
      }
    }
  }
}
