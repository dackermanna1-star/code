// The survivor: input to motion, stance, weapon handling, melee, injuries and being grabbed.
import { Character } from './character.js';
import { B } from '../anim/clips.js';
import { BELOW } from '../anim/rig.js';
import { qbasis, qmul, qrot, qnlerp, axis } from '../anim/quat.js';
import { clamp, damp, lerp, wrap, smooth, spring, rng } from '../core/math.js';
import { PistolModel, MeleeModel, MELEE, PISTOL } from '../combat/arms.js';

const T = new Float32Array(4),
  HQ = new Float32Array(4),
  Y2 = (4 * 0.69314718) / 2;
const SPEED = { walk: 1.45, jog: 2.9, sprint: 4.6, crouch: 1.15, aim: 1.3, creep: 0.85 };
// melee moves: clip, first and last frame, contact frame, mirrored, playback rate
const MOVES = {
  two1: { clip: 'bat_swing', a: 11, b: 47, hit: 26, rate: 1.45, dir: 1 },
  two2: { clip: 'bat_swing', a: 13, b: 45, hit: 26, rate: 1.5, mir: 1, dir: -1 },
  one1: { clip: 'hook_r', a: 21, b: 47, hit: 33, rate: 1.15, dir: 1 },
  one2: { clip: 'backfist_r', a: 17, b: 44, hit: 28, rate: 1.15, dir: -1 },
  heavy: { clip: 'chop', a: 2, b: 34, hit: 19, rate: 1.3, dir: 0, heavy: 1 },
  down: { clip: 'chop', a: 4, b: 36, hit: 22, rate: 1.25, dir: 0, down: 1 },
  fist1: { clip: 'cross_r', a: 10, b: 34, hit: 19, rate: 1.2, dir: 1 },
  fist2: { clip: 'hook_l', a: 20, b: 46, hit: 32, rate: 1.2, dir: -1 },
};

export class Player extends Character {
  constructor(g, o) {
    super(g, 'player', g.db.player, { ...o, anim: { hl: 0.11, every: 0.1 }, cycles: true, radius: 0.27 });
    Object.assign(this, {
      isPlayer: true,
      hp: 100,
      stam: 100,
      bleed: 0,
      vx: 0,
      vz: 0,
      ax: 0,
      az: 0,
      sx: this.x,
      sz: this.z,
      syaw: this.yaw,
      wyaw: 0,
      leanX: 0,
      leanXv: 0,
      leanZ: 0,
      leanZv: 0,
      state: 'move',
      aimW: 0,
      aimT: 0,
      crouch: false,
      crouchW: 0,
      weapon: 'pistol',
      melee: null,
      lamp: true,
      lampW: 1,
      recoil: { z: 0, vz: 0, p: 0, vp: 0 },
      fireT: 0,
      reloadT: -1,
      healT: -1,
      iframes: 0,
      combo: 0,
      steps: 0,
      stillT: 0,
      exert: 0,
      noiseT: 0,
      wetFeet: 0,
      drawn: 1,
      handL: 0,
    });
    this.pistol = new PistolModel(g);
    this.meleeModels = {};
    this.aimDir = [0, 0, 1];
    this.aimPt = [0, 0, 0];
    this.tr = new Float32Array(12);
    this.curl = { r: 0.5, l: 0.35 };
    this.breath = 0;
  }
  respawn(s) {
    if (this.rag) {
      this.g.physics.removeRagdoll(this.rag);
      this.rag = null;
    }
    Object.assign(this, {
      x: s.x,
      y: s.y,
      z: s.z,
      sx: s.x,
      sz: s.z,
      yaw: s.yaw,
      syaw: s.yaw,
      wyaw: 0,
      leanX: 0,
      leanXv: 0,
      leanZ: 0,
      leanZv: 0,
      vx: 0,
      vz: 0,
      ax: 0,
      az: 0,
      vy: 0,
      hp: 100,
      stam: 100,
      bleed: 0,
      state: 'move',
      crouch: false,
      weapon: 'pistol',
      reloadT: -1,
      healT: -1,
      inspectT: 0,
      exert: 0,
      grabber: null,
      pooled: false,
      lamp: true,
      combo: 0,
      useClub: false,
      stealthT: false,
      charging: false,
      magGone: false,
      slideLock: false,
      air: false,
      iframes: 0,
      wetFeet: 0,
    });
    this.setMelee(null);
    this.anim.act = null;
    this.anim.layers.length = 0;
    this.anim.idx = -1;
    this.anim.force = this.jump = true;
    this.mesh.first = true;
    const u = this.mesh.mat.uniforms;
    u.uBloody.value = 0;
    u.uWn.value = 0;
    this.mesh.wi = 0;
    this.room = this.g.view.roomAt(s.x, s.y + 1, s.z);
  }
  // hold the weapon up and turn it over
  inspect(w) {
    if (this.state !== 'move' || this.reloadT >= 0 || this.healT >= 0) return;
    if (w) this.equip(w);
    this.inspectT = this.inspectT > 0 ? 0 : 5;
    if (this.inspectT) {
      this.drawn = 1;
      const i = this.g.inv,
        m = i.meleeState;
      this.g.hud.toast(this.armed ? `${i.mag} in the magazine, ${i.count('ammo')} loose` : m ? `Good for about ${m.hp} more hits` : 'Nothing in hand');
    }
  }
  gearMeshes() {
    const o = [];
    for (const m of [this.pistol.m, this.pistol.sup, this.pistol.laser, this.pistol.spare, ...Object.values(this.meleeModels).map(m => m.m)])
      if (m.visible) for (const p of m.parts) if (!p.hide) o.push(p.sh);
    return o;
  }
  get armed() {
    return this.weapon === 'pistol' && this.g.inv.has('pistol');
  }
  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
  setMelee(id) {
    this.melee = id;
    for (const k in this.meleeModels) this.meleeModels[k].visible = false;
    if (id && !this.meleeModels[id]) this.meleeModels[id] = new MeleeModel(this.g, id);
  }
  get club() {
    return this.melee ? this.meleeModels[this.melee] : null;
  }

  update(dt, inp, cam) {
    const g = this.g;
    this.iframes -= dt;
    this.fireT -= dt;
    this.aimT -= dt;
    this.noiseT -= dt;
    const alive = this.hp > 0;
    if (!alive) return this.updateDead(dt);
    const act = g.mode === 'play' && this.state !== 'grabbed' && this.state !== 'vault' && this.state !== 'busy';
    let [ix, iz] = act ? inp.axis() : [0, 0];
    const mag = Math.hypot(ix, iz),
      cy = cam.yaw,
      wx = ix * Math.cos(cy) + iz * Math.sin(cy),
      wz = -ix * Math.sin(cy) + iz * Math.cos(cy);
    if (act) this.actions(dt, inp, cam, mag, wx, wz);
    const aiming = (this.aiming = act && this.armed && this.state === 'move' && this.reloadT < 0 && this.healT < 0 && inp.held('aim'));
    if (aiming) this.aimT = 0.25;
    const face = aiming || this.aimT > 0;
    // stamina, fatigue
    const wantSprint = act && inp.held('sprint') && mag > 0.4 && !aiming && this.healT < 0 && this.state === 'move';
    if (wantSprint && this.stam > (this.sprinting ? 0 : 12)) {
      if (this.crouch) this.setCrouch(false);
      this.sprinting = true;
    } else this.sprinting = false;
    if (this.sprinting && this.speed > 3) {
      this.stam -= dt * 9.5;
      this.exert = Math.min(1, this.exert + dt * 0.1);
      this.restT = 0.9;
    } else {
      this.restT = (this.restT || 0) - dt;
      if (this.restT < 0) this.stam = Math.min(this.maxStam(), this.stam + dt * (this.crouch || this.speed < 0.2 ? 19 : 12));
      this.exert = Math.max(0, this.exert - dt * 0.07);
    }
    this.stam = clamp(this.stam, 0, 100);
    let sp = aiming
      ? this.crouch
        ? SPEED.creep
        : SPEED.aim
      : this.crouch
        ? SPEED.crouch
        : this.sprinting
          ? SPEED.sprint
          : inp.held('walk') || this.healT >= 0
            ? SPEED.walk
            : SPEED.jog;
    if (this.reloadT >= 0) sp = Math.min(sp, 2);
    if (this.state === 'melee') sp = this.lunge || 0.5;
    if (this.hp < 30) sp *= 0.86;
    if (this.stam < 4 && this.sprinting) sp = SPEED.jog;
    const slow = g.zombies?.crowd(this) || 0;
    sp *= 1 - 0.45 * slow;
    let gx = wx * sp,
      gz = wz * sp;
    if (this.state === 'melee') {
      gx = Math.sin(this.syaw) * sp;
      gz = Math.cos(this.syaw) * sp;
    }
    if (this.state === 'dodge') {
      const k = 1 - this.dodgeT / 0.42;
      gx = this.dodgeX * lerp(5.4, 1.4, k);
      gz = this.dodgeZ * lerp(5.4, 1.4, k);
      this.dodgeT -= dt;
      if (this.dodgeT <= 0) this.state = 'move';
    }
    // facing
    let want = this.syaw;
    if (this.state === 'melee') want = this.meleeYaw;
    else if (this.state === 'grabbed') want = Math.atan2(this.grabber.x - this.x, this.grabber.z - this.z);
    else if (face) want = cam.yaw;
    else if (this.state === 'dodge') want = this.syaw;
    else if (mag > 0.1) want = Math.atan2(wx, wz);
    else if (this.lookYaw !== undefined) want = this.lookYaw;
    // turning back on himself costs speed: brake, come round, drive off again
    if (!face && this.state === 'move') {
      const k = 1 - 0.6 * smooth(1, 2.4, Math.abs(wrap(want - this.syaw)));
      gx *= k;
      gz *= k;
    }
    const hl = this.state === 'dodge' ? 0.045 : mag > 0.05 ? (this.sprinting ? 0.2 : 0.15) : 0.12,
      px = this.sx,
      pz = this.sz,
      pvx = this.vx,
      pvz = this.vz,
      pyaw = this.syaw;
    if (this.state !== 'vault') {
      const o = springMove(this, gx, gz, hl, dt);
      this.sx = o.x;
      this.sz = o.z;
      this.collide(dt);
    }
    const yh = face ? 0.07 : this.state === 'melee' ? 0.05 : this.sprinting ? 0.17 : 0.13;
    this.steer(want, yh, face ? 16 : this.state === 'melee' ? 20 : 8.5, dt);
    const an = this.anim,
      lc = an.loco,
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      [fl, fr] = this.feet;
    this.crouchW += ((this.crouch ? 1 : 0) - this.crouchW) * damp(0.1, dt);
    lc.vx = this.vx * c - this.vz * s;
    lc.vz = this.vx * s + this.vz * c;
    lc.crouch = this.crouchW;
    lc.down[0] = fl.down;
    lc.down[1] = fr.down;
    lc.trail = Math.sign((fr.ax - fl.ax) * this.vx + (fr.az - fl.az) * this.vz);
    // a sidestep is one burst, better served by the recorded quick steps than by a cycle
    const cycles = this.state !== 'dodge';
    if (cycles !== an.cycles) {
      an.cycles = cycles;
      an.idx = -1;
      an.force = true;
    }
    if (!cycles) this.trajectory(gx, gz, hl, want, yh);
    an.update(dt * (this.hitstop > 0 ? 0.06 : 1), this.tr);
    this.hitstop = Math.max(0, (this.hitstop || 0) - dt);
    if (this.state === 'vault') this.updateVault(dt);
    else this.follow(dt, face, this.sx - px, this.sz - pz, wrap(this.syaw - pyaw));
    this.balance(dt, pvx, pvz);
    this.updateGround(dt);
    this.updateTimers(dt);
    this.aimAt(cam);
    this.animate(dt, cam, aiming);
    if (this.state === 'melee') this.meleeTick(dt);
    if (this.bleed > 0) this.bleedTick(dt);
    this.lampTick(dt, cam);
    this.room = g.view.roomAt(this.x, this.y + 1, this.z, this.room);
    this.mesh.room(this.room);
    this.stillT = this.speed < 0.15 ? this.stillT + dt : 0;
  }
  maxStam() {
    return 100 - (this.hp < 40 ? 25 : 0);
  }
  // turns the body with weight: it has to get going and slow down again
  steer(want, hl, max, dt) {
    const y = Y2 / hl,
      e = Math.exp(-y * dt),
      a = wrap(this.syaw - want),
      j = this.wyaw + a * y,
      was = this.wyaw,
      gain = max * 11 * dt; // turning speeds up over a few frames; slowing down is left to the spring
    let w = clamp(e * (was - j * y * dt), -max, max);
    if (Math.abs(w) > Math.abs(was)) w = clamp(w, was - gain, was + gain);
    this.syaw += Math.abs(w - was) < 1e-5 && Math.abs(a) < 1e-4 ? -a : ((w + was) / 2) * dt;
    this.wyaw = w;
  }
  // where the body is about to be, for motion matching, in the body's own frame
  trajectory(gx, gz, hl, want, yh) {
    const tr = this.tr,
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    for (let k = 0; k < 3; k++) {
      const t = (k + 1) / 3,
        o = springMove(this, gx, gz, hl, t, true),
        dx = o.x - this.x,
        dz = o.z - this.z,
        a = this.syaw + wrap(want - this.syaw) * (1 - Math.pow(2, -t / yh)) - this.yaw;
      tr[k * 2] = dx * c - dz * s;
      tr[k * 2 + 1] = dx * s + dz * c;
      tr[6 + k * 2] = Math.sin(a);
      tr[7 + k * 2] = Math.cos(a);
    }
  }
  // The body goes where the simulation goes (sx, sz moved by mx, mz; syaw by my). Only during one-shot moves does the recording carry it, and what
  // difference that leaves is worked off gently.
  follow(dt, face, mx, mz, my) {
    const rm = this.anim.rm,
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      free = this.anim.onLoco;
    this.x += free ? mx : rm[0] * c + rm[1] * s;
    this.z += free ? mz : rm[1] * c - rm[0] * s;
    this.yaw += free ? my : rm[2];
    const k = damp(0.09, dt);
    let dx = (this.x - this.sx) * (1 - k),
      dz = (this.z - this.sz) * (1 - k);
    const m = Math.min(1, 0.14 / (Math.hypot(dx, dz) || 1));
    dx *= m;
    dz *= m;
    this.x = this.sx + dx;
    this.z = this.sz + dz;
    const ym = face ? 0.22 : 0.5;
    this.yaw = this.syaw + clamp(wrap(this.yaw - this.syaw) * (1 - damp(face ? 0.05 : 0.08, dt)), -ym, ym);
  }
  // lean into speeding up, braking and cornering
  balance(dt, pvx, pvz) {
    const k = this.state === 'move' ? 0.042 / Math.max(dt, 1e-3) : 0,
      ax = (this.vx - pvx) * k,
      az = (this.vz - pvz) * k,
      m = Math.min(1, 0.2 / (Math.hypot(ax, az) || 1)) * (1 - 0.6 * this.aimW);
    spring(this, 'leanX', 'leanXv', ax * m, 0.11, dt);
    spring(this, 'leanZ', 'leanZv', az * m, 0.11, dt);
  }
  collide(dt) {
    const W = this.g.world,
      p = CP;
    p.x = this.sx;
    p.y = this.y;
    p.z = this.sz;
    const h = W.resolve(p, this.radius, this.crouch ? 1.1 : 1.7);
    if (h) {
      const vn = this.vx * h.nx + this.vz * h.nz;
      if (vn < 0) {
        this.vx -= h.nx * vn;
        this.vz -= h.nz * vn;
      }
      this.touch = h.c;
    } else this.touch = null;
    this.sx = p.x;
    this.sz = p.z;
    this.g.zombies?.separate(this, dt);
  }
  updateGround(dt) {
    if (this.state === 'vault') return;
    const gr = this.g.world.ground(this.sx, this.y, this.sz, 0.5);
    if (gr.y > this.y - 0.62) {
      if (this.air) {
        const v = -this.vy;
        this.air = false;
        if (v > 5) {
          this.hurt((v - 5) * 14, 0, 0, null, 'fall');
          this.landT = 0.4;
        }
        this.g.audio.play('thud', { x: this.x, y: this.y, z: this.z, vol: 0.5 });
      }
      this.vy = 0;
      this.y += (gr.y - this.y) * damp(0.028, dt);
      this.surf = gr.surf;
    } else {
      this.air = true;
      this.vy -= 9.8 * dt;
      this.y = Math.max(gr.y, this.y + this.vy * dt);
    }
  }
  onStep(f, x, z) {
    const sp = this.speed;
    if (sp < 0.25 || this.state === 'vault') return;
    const g = this.g,
      k = this.crouch ? 0.16 : sp < 1.8 ? 0.32 : sp < 3.6 ? 0.62 : 0.95;
    g.fx.footstep(this, f, x, z, k);
    if (this.noiseT <= 0) {
      this.noiseT = 0.2;
      const r = this.crouch ? 1.6 : sp < 1.8 ? 3.2 : sp < 3.6 ? 7.5 : 12.5;
      g.noise(this.x, this.y, this.z, r * (f.surf === 'glass' || g.fx.onGlass(x, this.y, z) ? 1.8 : 1), 'step', this);
    }
  }

  // ── discrete actions ──
  actions(dt, inp, cam, mag, wx, wz) {
    const g = this.g;
    if (this.state !== 'move') {
      if (this.state === 'melee' && inp.pressed('fire')) this.queued = true;
      return;
    }
    const busy = this.reloadT >= 0 || this.healT >= 0;
    if (inp.pressed('crouch')) this.setCrouch(!this.crouch);
    if (inp.pressed('light')) {
      this.lamp = !this.lamp;
      g.audio.play('switch', { vol: 0.35 });
    }
    if (inp.pressed('shoulder')) cam.side *= -1;
    if (inp.pressed('swap') || inp.wheel) this.swap();
    if (inp.pressed('slot1') && g.inv.has('pistol')) this.equip('pistol');
    if (inp.pressed('slot2')) this.equip('melee');
    if (inp.pressed('dodge') && !busy) {
      if (mag > 0.3 && this.tryVault(wx, wz)) return;
      if (this.stam > 14) this.dodge(mag > 0.2 ? wx : -Math.sin(this.syaw), mag > 0.2 ? wz : -Math.cos(this.syaw));
      return;
    }
    if (inp.pressed('reload') && this.armed && !busy) this.reload();
    if (inp.pressed('heal') && !busy) this.heal();
    if (inp.pressed('shove') && !busy && this.stam > 10) return this.shove();
    if (inp.pressed('throw') && !busy) g.throwItem?.(this, cam);
    if (this.armed) {
      if (inp.held('aim') || this.aimW > 0.6) {
        if (inp.pressed('fire') && !busy) this.fire(cam);
      } else if (inp.pressed('fire') && !busy) this.startMelee();
    } else {
      if (inp.pressed('fire')) {
        this.pressT = 0;
        this.charging = true;
      }
      if (this.charging) {
        this.pressT += dt;
        if (inp.released('fire') || !inp.held('fire')) {
          this.charging = false;
          if (!busy) this.startMelee();
        } else if (this.pressT > 0.28) {
          this.charging = false;
          if (!busy) this.startMelee(true);
        }
      }
    }
  }
  setCrouch(v) {
    if (!v && this.g.world.overlap(this.sx, this.y, this.sz, 0.2, 1.7)) return;
    this.crouch = v;
    this.g.audio.play('cloth', { vol: 0.25 });
  }
  swap() {
    this.equip(this.weapon === 'pistol' ? 'melee' : 'pistol');
  }
  equip(w) {
    if (w === this.weapon || (w === 'pistol' && !this.g.inv.has('pistol'))) return;
    this.weapon = w;
    this.reloadT = -1;
    this.drawn = 0;
    this.g.audio.play('equip', { vol: 0.4 });
  }
  dodge(x, z) {
    this.state = 'dodge';
    this.dodgeT = 0.42;
    this.dodgeX = x;
    this.dodgeZ = z;
    this.iframes = 0.3;
    this.stam -= 14;
    this.restT = 0.7;
    if (this.crouch) this.setCrouch(false);
    this.g.audio.play('cloth', { vol: 0.5 });
    this.g.audio.play('breath', { vol: 0.22 });
    this.anim.timer = 0;
  }
  tryVault(wx, wz) {
    const W = this.g.world,
      l = Math.hypot(wx, wz),
      dx = wx / l,
      dz = wz / l;
    const h = W.ray(this.sx, this.y + 0.5, this.sz, dx, 0, dz, 1.15, { skip: c => c.slab || c.y1 - this.y > 1.28 || c.y1 - this.y < 0.42 });
    if (!h) return false;
    const top = h.c.y1 - this.y;
    if (W.ray(this.sx, this.y + 1.45, this.sz, dx, 0, dz, h.t + 1.6)) return false; // blocked above
    let far = 0;
    for (let d = h.t + 0.1; d < h.t + 1.75; d += 0.1) {
      const x = this.sx + dx * d,
        z = this.sz + dz * d;
      if (!W.overlap(x, this.y, z, 0.26, 1.6)) {
        far = d;
        break;
      }
    }
    if (!far) return false;
    const ex = this.sx + dx * (far + 0.25),
      ez = this.sz + dz * (far + 0.25),
      gy = W.ground(ex, this.y, ez, 0.5).y;
    if (gy < this.y - 1.2) return false;
    const mid = (h.t + far - 0.1) / 2;
    this.state = 'vault';
    this.crouch = false;
    const c = this.g.clips.by.vault,
      D = [];
    const o = [0, 0, 0];
    let q = 0;
    for (let f = 0; f < c.n; f++) {
      D.push(q);
      this.g.clips.root(c, f, f + 1, 0, o);
      q += Math.hypot(o[0], o[1]);
    }
    const len = Math.max(1.7, far + 0.7),
      k = len / D[c.n - 1];
    this.vaultD = { D, x0: this.sx, z0: this.sz, dx, dz, k, shift: mid - D[19] * k, y0: this.y, y1: gy, top, near: h.t + Math.min(0.16, (far - h.t) * 0.3) };
    this.syaw = Math.atan2(dx, dz);
    this.anim.play('vault', {
      rate: 1.18,
      hl: 0.09,
      move: 0,
      turn: 0,
      onEnd: () => {
        this.state = 'move';
        this.sx = this.x;
        this.sz = this.z;
        this.vx = dx * 2.2;
        this.vz = dz * 2.2;
      },
    });
    this.g.audio.play('cloth', { vol: 0.6 });
    this.g.audio.play('thud', { vol: 0.35, delay: 0.25, x: this.x, y: this.y, z: this.z });
    this.g.noise(this.x, this.y, this.z, 7, 'vault', this);
    this.stam -= 6;
    return true;
  }
  updateVault(dt) {
    const v = this.vaultD,
      f = Math.min(v.D.length - 1, this.anim.f),
      i = Math.floor(f),
      D = lerp(v.D[i], v.D[Math.min(v.D.length - 1, i + 1)], f - i),
      s = Math.max(0, D * v.k + v.shift * smooth(0, 12, f));
    this.x = v.x0 + v.dx * s;
    this.z = v.z0 + v.dz * s;
    this.y = lerp(v.y0, v.y1, smooth(16, 32, f));
    this.sx = this.x;
    this.sz = this.z;
    this.yaw += wrap(this.syaw - this.yaw) * damp(0.04, dt);
    this.lift = (v.top - 0.84) * smooth(4, 14, f) * (1 - smooth(22, 34, f));
    this.lean = smooth(5, 15, f) * (1 - smooth(20, 31, f));
  }
  // One hand on the obstacle, body tipped over it, legs swinging past on the other side.
  vaultLean() {
    const R = this.rig,
      P = R.P,
      v = this.vaultD,
      w = this.lean,
      q = (this.vq ||= new Float32Array(4)),
      t = [0, 0, 0],
      px = P[0],
      py = P[1],
      pz = P[2];
    qmul(q, 0, axis(v.dz, 0, -v.dx, 0.42 * w), 0, axis(v.dx, 0, v.dz, -0.62 * w), 0);
    for (let i = 0; i < 22; i++) {
      qrot(t, 0, q, 0, P[i * 3] - px, P[i * 3 + 1] - py, P[i * 3 + 2] - pz);
      P[i * 3] = px + t[0];
      P[i * 3 + 1] = py + t[1] + this.lift - 0.1 * w;
      P[i * 3 + 2] = pz + t[2];
      R.pre(i, q);
    }
  }
  vaultHand() {
    const v = this.vaultD,
      f = this.anim.f,
      w = smooth(3, 9, f) * (1 - smooth(19, 25, f));
    if (w < 0.01) return;
    const lx = v.dz,
      lz = -v.dx,
      n = v.near;
    const at = [v.x0 + v.dx * n + lx * 0.3, v.y0 + v.top + 0.035, v.z0 + v.dz * n + lz * 0.3];
    this.reach(B.larm, B.lfore, B.lhand, at, handL([v.dx * 0.9, -0.1, v.dz * 0.9], [0, 1, 0], [-lx, 0, -lz]), [0.05, -0.02, 0], [lx, 0.2, lz], w);
  }

  // ── pistol ──
  reload() {
    const g = this.g,
      i = g.inv;
    if (!this.armed || i.mag >= i.magSize() || i.count('ammo') <= 0) return;
    this.reloadEmpty = i.mag === 0;
    this.reloadT = 0;
    this.reloadLen = this.reloadEmpty ? 2.25 : 1.85;
    this.reloadStage = 0;
    this.setAim = false;
  }
  tickReload(dt) {
    if (this.reloadT < 0) return;
    this.reloadT += dt * (this.g.inv.up?.grip ? 1.18 : 1);
    const t = this.reloadT,
      g = this.g,
      i = g.inv,
      p = this.pistol,
      at = { x: this.x, y: this.y + 1.2, z: this.z, vol: 0.5 };
    if (this.reloadStage === 0 && t > 0.32) {
      this.reloadStage = 1;
      g.audio.play('magout', at);
      const w = p.point([-0.02, -0.12, 0]);
      g.fx.dropMag(w, p.q, this);
      this.magGone = true;
    }
    if (this.reloadStage === 1 && t > 1.12) {
      this.reloadStage = 2;
      g.audio.play('magin', at);
      this.magGone = false;
      const n = Math.min(i.magSize() - i.mag, i.count('ammo'));
      i.take('ammo', n);
      i.mag += n;
    }
    if (this.reloadStage === 2 && t > 1.62 && this.reloadEmpty) {
      this.reloadStage = 3;
      g.audio.play('rack', at);
      this.slideLock = false;
    }
    if (t >= this.reloadLen) {
      this.reloadT = -1;
      this.slideLock = false;
    }
    for (const q of p.m.parts)
      if (q.n === 'pistol_mag') {
        q.hide = this.magGone;
        q.mesh.visible = q.sh.visible = p.visible && !q.hide;
      }
  }
  fire(cam) {
    const g = this.g,
      i = g.inv;
    if (this.fireT > 0) return;
    const W = PISTOL;
    if (i.mag <= 0) {
      this.fireT = 0.3;
      g.audio.play('dry', { x: this.x, y: this.y + 1.3, z: this.z, vol: 0.5 });
      if (i.count('ammo') > 0) this.reload();
      else g.hud.toast('No 9 mm rounds');
      return;
    }
    i.mag--;
    this.fireT = 60 / W.rpm;
    this.slideV = 1;
    const sup = i.up?.suppressor && i.supHp > 0,
      mz = this.pistol.point(sup ? [0.312, 0.062, 0] : W.muzzle),
      sp = this.spread();
    if (sup) {
      i.supHp--;
      if (i.supHp <= 0) g.hud.toast('Suppressor worn out');
    }
    const F = cam.f,
      C = cam.cam.position;
    const aim = g.combat.aimPoint(C, F, sp);
    let dx = aim[0] - mz[0],
      dy = aim[1] - mz[1],
      dz = aim[2] - mz[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    g.combat.bullet(mz, [dx, dy, dz], { dmg: W.dmg * (i.up?.barrel ? 1.15 : 1), from: this, origin: [this.x, this.y + 1.35, this.z] });
    g.fx.muzzle(mz, [dx, dy, dz], sup, this.room);
    g.fx.shell(this.pistol.point(W.eject), this.pistol.q, this);
    if (sup) {
      g.audio.play('pistol', { x: mz[0], y: mz[1], z: mz[2], vol: 0.22, rate: 1.7, wet: 0.3 });
      g.audio.play('slide', { x: mz[0], y: mz[1], z: mz[2], vol: 0.4 });
    } else g.audio.play('pistol', { x: mz[0], y: mz[1], z: mz[2], vol: 1, ref: 3.2, wet: 1.7 });
    g.noise(this.x, this.y, this.z, sup ? 11 : W.noise, 'gun', this);
    const k = W.recoil * (i.up?.grip ? 0.72 : 1) * (this.crouch ? 0.85 : 1);
    this.recoil.vz -= 1.5 * k;
    this.recoil.vp += 9.5 * k;
    cam.kick(0.034 * k * (1 + rng.next() * 0.3), rng.gauss() * 0.01 * k);
    cam.shake(0.16);
    this.bloom = Math.min(1, (this.bloom || 0) + 0.38);
    this.aimT = 0.6;
    if (i.mag === 0) this.slideLock = true;
    this.stillAim = 0;
    g.stats.shots++;
  }
  spread() {
    const i = this.g.inv;
    return (
      (PISTOL.spread * (1 - 0.55 * (this.stillAim || 0)) +
        this.speed * 0.006 +
        (this.bloom || 0) * 0.022 +
        (1 - this.stam / 100) * 0.006 +
        this.exert * 0.005) *
        (i.up?.laser ? 0.62 : 1) *
        (this.crouch ? 0.75 : 1) +
      (1 - this.aimW) * 0.05
    );
  }

  // ── healing ──
  heal() {
    const i = this.g.inv;
    if (this.hp >= 100 && !this.bleed) return this.g.hud.toast('Not hurt');
    const it = i.has('medkit') && this.hp < 55 ? 'medkit' : i.has('bandage') ? 'bandage' : i.has('medkit') ? 'medkit' : i.has('pills') ? 'pills' : null;
    if (!it) return this.g.hud.toast('Nothing to treat wounds with');
    this.healItem = it;
    this.healT = 0;
    this.healLen = it === 'pills' ? 1.1 : it === 'medkit' ? 3.4 : 2.4;
    this.g.audio.play('cloth', { vol: 0.5 });
  }
  tickHeal(dt) {
    if (this.healT < 0) return;
    this.healT += dt;
    if (this.healT > this.healLen) {
      const it = this.healItem,
        i = this.g.inv;
      i.take(it, 1);
      this.hp = Math.min(100, this.hp + (it === 'medkit' ? 70 : it === 'bandage' ? 34 : 15));
      this.bleed = it === 'pills' ? this.bleed : 0;
      this.healT = -1;
      this.mesh.mat.uniforms.uBloody.value *= 0.5;
      this.g.audio.play('equip', { vol: 0.3 });
      this.g.hud.dirty = true;
    }
  }
  updateTimers(dt) {
    this.tickReload(dt);
    this.tickHeal(dt);
    this.bloom = Math.max(0, (this.bloom || 0) - dt * 2.4);
    this.stillAim = this.aiming && this.speed < 0.4 ? Math.min(1, (this.stillAim || 0) + dt * 1.1) : 0;
    const r = this.recoil,
      n = 2,
      h = dt / n;
    for (let q = 0; q < n; q++) {
      r.vz += (-r.z * 420 - r.vz * 26) * h;
      r.z += r.vz * h;
      r.vp += (-r.p * 260 - r.vp * 20) * h;
      r.p += r.vp * h;
    }
    this.slideV = Math.max(0, (this.slideV || 0) - dt * 11);
    this.pistol.slide = this.slideLock ? 1 : Math.min(1, this.slideV * 1.4);
    this.drawn = Math.min(1, this.drawn + dt * 3.2);
    this.breath += dt * (1.5 + this.exert * 5 + (this.hp < 40 ? 1 : 0));
    const bp = Math.sin(this.breath);
    if (this.exert > 0.35 && bp > 0.95 && (this.lastBreath || 0) < this.breath - 4) {
      this.lastBreath = this.breath;
      this.g.audio.play('breath', { vol: 0.12 + 0.25 * this.exert });
    }
  }

  // ── melee ──
  startMelee(heavy) {
    const g = this.g,
      w = this.melee ? MELEE[this.melee] : null,
      tgt = g.combat.meleeTarget(this, g.cam.yaw, 2.5);
    const cost = (w ? w.stam : 7) * (heavy ? 1.6 : 1);
    if (this.stam < 5) {
      g.audio.play('breath', { vol: 0.3 });
      return;
    }
    this.stam = Math.max(0, this.stam - cost);
    this.restT = 0.8;
    if (this.weapon === 'pistol' && w) {
      this.useClub = true;
    }
    if (tgt?.stealth) {
      return this.stealthKill(tgt.z);
    }
    const down = tgt && tgt.down,
      two = w?.two;
    let key = down ? 'down' : heavy && w ? 'heavy' : w ? (two ? 'two' : 'one') + ((this.combo % 2) + 1) : 'fist' + ((this.combo % 2) + 1);
    const m = MOVES[key];
    this.combo++;
    this.move_ = m;
    this.state = 'melee';
    this.target = tgt?.z || null;
    this.hitSet = new Set();
    this.swungAt = false;
    this.queued = false;
    this.worldHit = false;
    this.meleeYaw = tgt ? Math.atan2(tgt.z.x - this.sx, tgt.z.z - this.sz) : g.cam.yaw;
    const tired = this.stam < 15 ? 0.8 : 1,
      rate = m.rate * (w ? w.speed : 1.1) * tired * (heavy ? 0.92 : 1);
    const reach = (w ? w.reach : 0.55) + 0.35,
      d = tgt ? Math.hypot(tgt.z.x - this.sx, tgt.z.z - this.sz) : 0,
      tc = (m.hit - m.a) / 30 / rate;
    this.lunge = tgt && d > reach ? clamp(((d - reach) / tc) * 1.25, 0, 3.4) : tgt ? 0.15 : 0.9;
    this.tipPrev = null;
    this.anim.play(m.clip, {
      from: m.a,
      to: m.b,
      rate,
      mir: m.mir || 0,
      hl: 0.085,
      move: 0,
      turn: 0.6,
      events: [
        [m.hit - 5, () => g.audio.play('whoosh', { x: this.x, y: this.y + 1.3, z: this.z, vol: 0.5, rate: heavy ? 0.8 : 1.05 })],
        [m.hit + 2, () => this.meleeAssist()],
        [
          m.hit + 5,
          () => {
            this.lunge = 0.1;
          },
        ],
        [
          Math.min(m.b - 5, m.hit + 11),
          () => {
            if (this.queued && this.stam > 6) {
              this.state = 'move';
              this.startMelee();
            }
          },
        ],
      ],
      onEnd: () => {
        if (this.state === 'melee') {
          this.state = 'move';
          this.useClub = false;
          if (!this.queued) this.combo = 0;
        }
      },
    });
  }
  meleeTick() {
    // sweep the weapon through the air and hit what it actually touches
    const m = this.move_,
      a = this.anim.act;
    if (!a || !m || this.stealthT) return;
    const f = this.anim.f;
    if (f < m.hit - 5 || f > m.hit + 5) {
      this.tipPrev = null;
      return;
    }
    const w = this.melee ? this.club : null,
      pts = [];
    if (w) for (const k of [0.35, 0.7, 1]) pts.push(w.point([0, w.d.grip[1] + (w.d.tip - w.d.grip[1]) * k, 0]));
    else pts.push(Object.values(this.joint(m.dir > 0 ? B.rhand : B.lhand)));
    if (this.tipPrev)
      pts.forEach((p, i) => {
        const q = this.tipPrev[i],
          dx = p[0] - q[0],
          dy = p[1] - q[1],
          dz = p[2] - q[2],
          l = Math.hypot(dx, dy, dz);
        if (l < 0.004) return;
        for (const z of this.g.zombies.list) {
          if (z.dead || this.hitSet.has(z)) continue;
          const h = z.rayHit(q[0], q[1], q[2], dx / l, dy / l, dz / l, l, 0.055);
          if (h) this.meleeHit(z, h, [dx / l, dy / l, dz / l]);
        }
      });
    this.tipPrev = pts;
  }
  meleeAssist() {
    const m = this.move_;
    if (!this.hitSet.size && this.target && !this.target.dead) {
      const z = this.target,
        w = this.melee ? MELEE[this.melee] : null,
        d = Math.hypot(z.x - this.x, z.z - this.z);
      if (d < (w ? w.reach : 0.6) + 0.72) {
        const b = z.down || z.crawler ? B.head : m.heavy ? B.head : rng.chance(0.55) ? B.head : B.chest,
          p = z.joint(b),
          o = this.joint(B.neck),
          dx = p.x - o.x,
          dy = p.y + 0.05 - o.y,
          dz = p.z - o.z,
          l = Math.hypot(dx, dy, dz) || 1,
          h = z.rayHit(o.x, o.y, o.z, dx / l, dy / l, dz / l, 3, 0.05);
        if (h) {
          const s = m.dir,
            c = Math.cos(this.yaw),
            n = Math.sin(this.yaw);
          this.meleeHit(z, h, m.dir ? [c * s * 0.8 + n * 0.6, 0, -n * s * 0.8 + c * 0.6] : [n * 0.4, -0.9, c * 0.4]);
        }
      }
    }
    if (!this.hitSet.size) this.worldStrike();
  }
  worldStrike() {
    const g = this.g,
      w = this.melee ? MELEE[this.melee] : null,
      sy = Math.sin(this.syaw),
      cy = Math.cos(this.syaw),
      h = g.world.ray(this.x, this.y + 1.15, this.z, sy, -0.12, cy, (w ? w.reach : 0.5) + 0.35, { precise: true });
    if (h) {
      g.combat.strikeWorld(h, w, [sy, 0, cy], this);
      this.hitstop = 0.05;
      g.cam.shake(0.2);
    }
  }
  meleeHit(z, h, dir) {
    const w = this.melee ? MELEE[this.melee] : null,
      m = this.move_;
    this.hitSet.add(z);
    this.g.combat.melee(z, h, dir, w, { heavy: m.heavy, down: m.down, from: this });
    this.hitstop = m.heavy ? 0.1 : 0.065;
    this.g.cam.shake(m.heavy ? 0.42 : 0.26);
    if (!m.heavy && this.hitSet.size > 1) return;
  }
  stealthKill(z) {
    const g = this.g;
    this.state = 'melee';
    this.stealthT = true;
    this.move_ = MOVES.down;
    this.target = z;
    this.meleeYaw = Math.atan2(z.x - this.sx, z.z - this.sz);
    this.lunge = clamp((Math.hypot(z.x - this.sx, z.z - this.sz) - 0.75) / 0.4, 0, 2.5);
    z.freeze = 1;
    this.anim.play('chop', {
      from: 6,
      to: 36,
      rate: 1.25,
      hl: 0.09,
      move: 0,
      turn: 0,
      events: [
        [
          19,
          () => {
            const p = z.joint(B.head);
            g.combat.execute(z, p, this);
            this.hitstop = 0.09;
            g.cam.shake(0.3);
          },
        ],
      ],
      onEnd: () => {
        this.state = 'move';
        this.stealthT = false;
        this.useClub = false;
      },
    });
  }
  shove() {
    const g = this.g;
    this.stam -= 10;
    this.restT = 0.6;
    this.shoveT = 0.42;
    this.state = 'melee';
    this.move_ = null;
    const t = g.combat.meleeTarget(this, g.cam.yaw, 1.9);
    this.meleeYaw = t ? Math.atan2(t.z.x - this.sx, t.z.z - this.sz) : g.cam.yaw;
    this.lunge = 1.6;
    g.audio.play('whoosh', { vol: 0.3, rate: 0.8 });
    this.shoveHit = false;
  }
  tickShove(dt) {
    if (!(this.shoveT > 0)) return;
    this.shoveT -= dt;
    if (!this.shoveHit && this.shoveT < 0.24) {
      this.shoveHit = true;
      this.lunge = 0.2;
      const s = Math.sin(this.syaw),
        c = Math.cos(this.syaw);
      let n = 0;
      for (const z of this.g.zombies.list) {
        if (z.dead || z.down) continue;
        const dx = z.x - this.x,
          dz = z.z - this.z,
          d = Math.hypot(dx, dz);
        if (d < 1.35 && (dx * s + dz * c) / d > 0.35 && Math.abs(z.y - this.y) < 1) {
          z.shoved(dx / d, dz / d, this);
          n++;
        }
      }
      if (n) {
        this.g.audio.play('thud', { x: this.x, y: this.y + 1, z: this.z, vol: 0.6 });
        this.g.cam.shake(0.2);
        this.hitstop = 0.04;
      }
    }
    if (this.shoveT <= 0) {
      this.state = 'move';
    }
  }

  // ── injuries ──
  hurt(d, dx, dz, by, kind) {
    if (this.hp <= 0 || (this.iframes > 0 && kind !== 'fall' && kind !== 'bite') || this.g.god) return false;
    const g = this.g;
    this.hp -= d * (g.diff?.dmg ?? 1);
    g.fxHurt(d);
    g.cam.shake(0.25 + d * 0.012);
    if (by) {
      this.flinch(rng.chance(0.5) ? B.chest : B.head, dx, 0.1, dz, 4 + d * 0.15);
      const c = this.joint(B.chest);
      g.particles.blood(c.x, c.y, c.z, dx, 0.2, dz, 0.5, this.y);
      g.decals.spatter(c.x, c.y, c.z, dx, -0.1, dz, 0.5);
      const u = this.mesh.mat.uniforms.uBloody;
      u.value = Math.min(0.55, u.value + d * 0.006);
      if (d > 13 && rng.chance(0.34)) this.bleed = Math.max(this.bleed, 26);
    }
    if (this.healT >= 0 && d > 6) this.healT = -1;
    if (this.reloadT >= 0 && d > 12) {
      this.reloadT = -1;
      this.magGone = false;
    }
    g.audio.play('p_hurt', { vol: 0.7 });
    if (this.hp <= 0) this.die(dx, dz, by);
    return true;
  }
  bleedTick(dt) {
    this.bleed -= dt;
    this.hp -= dt * 0.9 * (this.g.god ? 0 : 1);
    this.dripT = (this.dripT || 0) - dt;
    if (this.dripT < 0) {
      this.dripT = 0.5 + rng.next() * 0.6;
      this.g.decals.drip(this.x + rng.gauss() * 0.15, this.y + 0.4, this.z + rng.gauss() * 0.15, 0.06);
      this.g.trail?.(this.x, this.y, this.z);
    }
    if (this.hp <= 0) this.die(0, 0, null);
  }
  die(dx, dz, by) {
    this.hp = 0;
    const g = this.g;
    if (this.grabber) {
      this.grabber.release?.();
      this.grabber = null;
    }
    this.state = 'dead';
    this.deadT = 0;
    this.rag = g.physics.createRagdoll(this.rig, (b, o) => {
      this.jointVel(b, o);
      o[0] += (dx || 0) * 1.4;
      o[2] += (dz || 0) * 1.4;
    });
    this.aiming = false;
    g.onPlayerDeath(by);
  }
  updateDead(dt) {
    this.deadT += dt;
    if (this.rag) {
      this.g.physics.poseRagdoll(this.rag, dt);
      this.rig.curl('l', 0.5);
      this.rig.curl('r', 0.5);
      this.rig.extras();
      this.mesh.commit();
      this.pistol.attach(this.rig, this.room);
      this.club?.attach(this.rig, this.room);
      if (this.deadT > 3 && !this.pooled) {
        this.pooled = true;
        const p = this.joint(B.chest);
        this.g.decals.pool(p.x, p.y, p.z, 1.3);
      }
    }
    this.lampTick(dt, this.g.cam);
  }
  grabbedBy(z) {
    this.state = 'grabbed';
    this.grabber = z;
    this.grab = 0.32;
    this.grabT = 0;
    this.reloadT = this.healT = -1;
    this.magGone = false;
    this.anim.stop();
    this.crouch = false;
    this.g.cam.shake(0.4);
    this.g.audio.sting(0.7);
  }
  tickGrab(dt, inp) {
    if (this.state !== 'grabbed') return;
    const z = this.grabber;
    this.grabT += dt;
    if (!z || z.dead || z.state !== 'grab') {
      this.state = 'move';
      this.grabber = null;
      return;
    }
    this.grab -= dt * (0.2 + (z.type?.strength || 0) * 0.08 + (this.stam < 20 ? 0.08 : 0));
    if (inp.pressed('use') || inp.pressed('fire') || inp.pressed('shove') || inp.pressed('dodge')) {
      this.grab += 0.115;
      this.g.audio.play('cloth', { vol: 0.5 });
      this.flinch(B.chest, rng.gauss(), 0, rng.gauss(), 3);
      this.g.cam.shake(0.1);
    }
    this.grab = Math.max(0, this.grab);
    if (this.grab >= 1) {
      this.state = 'move';
      this.grabber = null;
      this.iframes = 0.7;
      this.stam = Math.max(0, this.stam - 12);
      const dx = z.x - this.x,
        dz = z.z - this.z,
        d = Math.hypot(dx, dz) || 1;
      z.shoved(dx / d, dz / d, this, 1.4);
      this.g.cam.shake(0.35);
    }
  }

  // ── pose ──
  aimAt(cam) {
    const C = cam.cam.position,
      F = cam.f,
      h = this.g.combat ? this.g.combat.look(C, F) : 20;
    this.lookDist = h;
    const x = C.x + F[0] * h,
      y = C.y + F[1] * h,
      z = C.z + F[2] * h;
    this.aimPt[0] = x;
    this.aimPt[1] = y;
    this.aimPt[2] = z;
  }
  animate(dt, cam, aiming) {
    const R = this.rig,
      P = R.P,
      k = this.def.scale;
    this.tickShove(dt);
    const rel = this.reloadT >= 0,
      heal = this.healT >= 0;
    this.aimW += ((aiming || (this.aimT > 0 && this.armed && this.state === 'move') ? 1 : 0) - this.aimW) * damp(aiming ? 0.065 : 0.09, dt);
    this.relW = (this.relW || 0) + ((rel ? 1 : 0) - (this.relW || 0)) * damp(0.07, dt);
    this.healW = (this.healW || 0) + ((heal ? 1 : 0) - (this.healW || 0)) * damp(0.09, dt);
    const up = Math.max(this.aimW, this.relW * 0.55), // how far the torso squares up
      hold = Math.max(this.aimW, this.relW), // how far the arms follow the weapon
      gunOut = this.armed && !this.useClub;
    this.extraDrop = this.crouchW * 0.17 + (this.landT > 0 ? (0.18 * this.landT) / 0.4 : 0);
    this.landT = Math.max(0, (this.landT || 0) - dt);
    if (this.state !== 'vault') this.lift = 0;
    this.ik = this.state === 'vault' ? 0 : 1;
    const br = Math.sin(this.breath) * (0.008 + 0.022 * this.exert);
    let F, r, U, S;
    const basis = () => {
      S = [(P[B.larm * 3] + P[B.rarm * 3]) / 2, (P[B.larm * 3 + 1] + P[B.rarm * 3 + 1]) / 2, (P[B.larm * 3 + 2] + P[B.rarm * 3 + 2]) / 2];
      const ey = S[1] + 0.16;
      let x = this.aimPt[0] - S[0],
        y = this.aimPt[1] - ey,
        z = this.aimPt[2] - S[2];
      const l = Math.hypot(x, y, z);
      if (l < 0.9) {
        x = cam.f[0];
        y = cam.f[1];
        z = cam.f[2];
      } else {
        x /= l;
        y /= l;
        z /= l;
      }
      F = [x, y, z];
      const h = Math.hypot(x, z) || 1;
      r = [-z / h, 0, x / h];
      U = [r[1] * z - r[2] * y, r[2] * x - r[0] * z, r[0] * y - r[1] * x];
    };
    this.pose(dt, {
      upper: () => {
        this.tilt(this.leanX, this.leanZ);
        const flat = -0.2 * this.crouchW; // low through the knees rather than bent over
        R.turn(B.spine, axis(Math.cos(this.yaw), 0, -Math.sin(this.yaw), flat), BELOW.spine);
        R.turn(B.spine1, axis(Math.cos(this.yaw), 0, -Math.sin(this.yaw), flat * 0.6 - br), BELOW.spine1);
        if (this.state === 'vault') this.vaultLean();
        basis();
        if (up > 0.01) {
          qrot(T, 0, R.G, B.chest * 4, 0, 0, 1);
          const d = clamp(wrap(Math.atan2(F[0], F[2]) - 0.1 - Math.atan2(T[0], T[2])), -1.4, 1.4) * up,
            p = -Math.asin(clamp(F[1], -0.9, 0.9)) * 0.42 * this.aimW + 0.05 * up;
          const cy = Math.cos(cam.yaw),
            sy = Math.sin(cam.yaw);
          for (const [j, b, w] of [
            [B.spine, BELOW.spine, 0.3],
            [B.spine1, BELOW.spine1, 0.35],
            [B.chest, BELOW.chest, 0.35],
          ]) {
            R.turn(j, axis(0, 1, 0, d * w), b);
            R.turn(j, axis(cy, 0, -sy, p * w), b);
          }
        }
        if (this.state !== 'vault') {
          if (this.lookTarget) this.lookAt(this.lookTarget.x, this.lookTarget.y, this.lookTarget.z, 1);
          else this.lookAt(P[15] + cam.f[0] * 6, P[16] + cam.f[1] * 6 + (this.relW > 0.3 ? -2.4 : 0), P[17] + cam.f[2] * 6, 0.55 + 0.45 * this.aimW);
        }
      },
      arms: () => {
        basis();
        const club = this.club,
          w = this.aimW * (1 - this.relW);
        const sh = this.shoveT > 0 ? Math.sin(Math.PI * clamp(1 - this.shoveT / 0.42, 0, 1)) : 0;
        if (gunOut && up > 0.01) {
          const rc = this.recoil,
            tilt = rc.p * 0.05,
            rt = this.relW,
            c = Math.cos(tilt),
            s = Math.sin(tilt),
            f = F.map((v, i) => v * c + U[i] * s),
            u = U.map((v, i) => v * c - F[i] * s);
          const sway = 1 - 0.6 * (this.stillAim || 0),
            sx = (Math.sin(this.breath * 0.8) * 0.003 + Math.sin(this.breath * 0.31) * 0.004) * sway,
            sy2 = br * 0.5 * sway;
          const fw = lerp(lerp(0.26, 0.475, w), 0.3, rt) * k + rc.z * 0.05,
            uu = lerp(lerp(-0.2, 0.145, w), -0.085, rt) * k + sy2,
            rr = lerp(0.03, 0.055, rt) + sx; // gun hand
          const ro = rt * 0.55,
            f2 = rt > 0.01 ? norm(f.map((v, i) => v + u[i] * 0.55 * rt - r[i] * 0.5 * rt)) : f,
            u2 = rt > 0.01 ? norm(u.map((v, i) => v + r[i] * ro)) : u;
          const hq = handR(f2, u2),
            pt = S.map((v, i) => v + F[i] * fw + U[i] * uu + r[i] * rr);
          this.reach(B.rarm, B.rfore, B.rhand, pt, hq, [-0.075 * k, -0.03 * k, 0], [r[0] * 0.45 - U[0], -1, r[2] * 0.45 - U[2]], hold);
          let lt = pt.map((v, i) => v - r[i] * 0.03 + f2[i] * 0.012 - u2[i] * 0.022),
            lq = handL(f2, u2, r),
            lw = hold;
          if (this.reloadT >= 0) {
            const t = this.reloadT,
              hip = [P[0] - r[0] * 0.17 + F[0] * 0.06, P[1] + 0.04, P[2] - r[2] * 0.17 + F[2] * 0.06],
              well = pt.map((v, i) => v - u2[i] * 0.085 - f2[i] * 0.02),
              key = [
                [0, lt],
                [0.3, well.map((v, i) => v - u2[i] * 0.02)],
                [0.72, hip],
                [1.0, well.map((v, i) => v - u2[i] * 0.1)],
                [1.12, well],
                [1.3, lt],
                ...(this.reloadEmpty
                  ? [
                      [1.52, pt.map((v, i) => v + u2[i] * 0.07 + f2[i] * 0.05)],
                      [1.66, pt.map((v, i) => v + u2[i] * 0.07 - f2[i] * 0.03)],
                    ]
                  : []),
                [this.reloadLen, lt],
              ];
            let q = 0;
            while (q < key.length - 2 && t > key[q + 1][0]) q++;
            const a = smooth(key[q][0], key[q + 1][0], t);
            lt = key[q][1].map((v, i) => lerp(v, key[q + 1][1][i], a));
            this.spareOn = t > 0.72 && t < 1.12;
          } else this.spareOn = false;
          this.reach(B.larm, B.lfore, B.lhand, lt, lq, [0.075 * k, -0.03 * k, 0], [-r[0] * 0.6 - U[0], -1, -r[2] * 0.6 - U[2]], lw);
        } else this.spareOn = false;
        this.inspectArms(dt, S, F, U, r, k);
        if (this.healW > 0.02) {
          const a = Math.sin(this.breath * 5) * 0.05,
            m = [0, 1, 2].map(i => S[i] + F[i] * 0.26 + U[i] * -0.2 - r[i] * 0.02),
            hq = handR(norm([-r[0] + F[0] * 0.3, -0.1, -r[2] + F[2] * 0.3]), [F[0], 0.3, F[2]]),
            lq = handL(norm([F[0] * 0.5 + r[0] * 0.8, 0.25, F[2] * 0.5 + r[2] * 0.8]), [0, 1, 0], r);
          this.reach(
            B.larm,
            B.lfore,
            B.lhand,
            m.map((v, i) => v + r[i] * 0.1),
            lq,
            [0.07, 0, 0],
            [-r[0] - U[0], -1, -r[2] - U[2]],
            this.healW,
          );
          const fa = R.P,
            i1 = B.lfore * 3,
            i2 = B.lhand * 3;
          const on = [0, 1, 2].map(i => fa[i1 + i] * 0.35 + fa[i2 + i] * 0.65 + F[i] * 0.05 + U[i] * a);
          this.reach(B.rarm, B.rfore, B.rhand, on, hq, [-0.07, -0.02, 0], [r[0] - U[0], -1, r[2] - U[2]], this.healW);
        }
        if (sh > 0.01) {
          const o = [0, 1, 2].map(i => S[i] + F[i] * (0.25 + 0.3 * sh) + (i === 1 ? -0.06 : 0));
          const up1 = [0, 1, 0],
            fl = norm([F[0], 0, F[2]]);
          const rq = palmOut(fl, up1, r, 1),
            lq = palmOut(fl, up1, r, -1);
          this.reach(
            B.rarm,
            B.rfore,
            B.rhand,
            o.map((v, i) => v + r[i] * 0.15),
            rq,
            [-0.05, 0, 0],
            [r[0], -1, r[2]],
            sh,
          );
          this.reach(
            B.larm,
            B.lfore,
            B.lhand,
            o.map((v, i) => v - r[i] * 0.15),
            lq,
            [0.05, 0, 0],
            [-r[0], -1, -r[2]],
            sh,
          );
        }
        if (this.state === 'grabbed' && this.grabber) {
          const z = this.grabber.rig.P,
            c = [z[B.chest * 3], z[B.chest * 3 + 1] + 0.06, z[B.chest * 3 + 2]],
            n = norm([c[0] - S[0], 0, c[2] - S[2]]),
            rr = [-n[2], 0, n[0]],
            g = this.grab * 0.1;
          for (const s of [1, -1])
            this.reach(
              s > 0 ? B.rarm : B.larm,
              s > 0 ? B.rfore : B.lfore,
              s > 0 ? B.rhand : B.lhand,
              [c[0] - n[0] * (0.14 - g) + rr[0] * 0.13 * s, c[1] + 0.02, c[2] - n[2] * (0.14 - g) + rr[2] * 0.13 * s],
              palmOut(n, [0, 1, 0], rr, s),
              [-0.05 * s, 0, 0],
              [rr[0] * s, -1, rr[2] * s],
              0.9,
            );
        }
        if (this.state === 'vault') this.vaultHand();
        this.clubArms(club, r);
      },
      late: () => this.placeWeapons(gunOut),
      fingers: () => {
        const grip = (gunOut || this.club?.visible) && this.healW < 0.35;
        R.curl('r', grip ? [0.75, this.aimW > 0.5 && gunOut ? 0.55 : 1.25, 1.35, 1.35, 1.35] : 0.4, 0.6);
        const lt = this.club?.visible && this.twoHand ? 1.3 : gunOut && (this.aimW > 0.4 || this.spareOn) ? 0.95 : this.relW > 0.4 ? 0.6 : 0.35;
        R.curl('l', lt, Math.min(0.7, lt));
      },
    });
  }
  reach(a, b, c, pt, q, palm, hint, w) {
    const R = this.rig;
    qrot(T, 0, q, 0, palm[0], palm[1], palm[2]);
    // the elbow leaves its animated direction as gradually as the hand does
    const P = R.P,
      e = [0, 1, 2].map(i => P[b * 3 + i] - (P[a * 3 + i] + P[c * 3 + i]) / 2),
      k = Math.min(1, w) / Math.hypot(...hint),
      m = (1 - Math.min(1, w)) / (Math.hypot(...e) || 1),
      [hx, hy, hz] = hint.map((v, i) => v * k + e[i] * m);
    R.limb(a, b, c, pt[0] - T[0], pt[1] - T[1], pt[2] - T[2], hx, hy, hz, w);
    qnlerp(R.G, c * 4, R.G, c * 4, q, 0, Math.min(1, w));
  }
  // turn whatever is in hand over in front of the chest: one side, then the other
  inspectArms(dt, S, F, U, r, k) {
    if (this.inspectT > 0) {
      this.inspectT -= dt;
      if (this.state !== 'move' || this.aiming || this.speed > 1.9 || this.reloadT >= 0 || this.healT >= 0) this.inspectT = 0;
    }
    this.inspW = (this.inspW || 0) + ((this.inspectT > 0 ? 1 : 0) - (this.inspW || 0)) * damp(0.12, dt);
    const w = this.inspW;
    if (w < 0.01 || (!this.drawn && !this.armed)) return;
    const t = 5 - Math.max(0, this.inspectT),
      turn = smooth(1.9, 2.7, t) - smooth(4.2, 4.9, t) * 0.6,
      gun = this.armed,
      wob = Math.sin(t * 2.1) * 0.05;
    const side = lerp(-0.92, 0.72, turn),
      f = norm([0, 1, 2].map(i => F[i] * 0.42 + r[i] * side + U[i] * (0.34 + wob))),
      u = norm([0, 1, 2].map(i => U[i] * 0.86 - F[i] * lerp(0.45, 0.3, turn) + r[i] * lerp(-0.18, 0.3, turn)));
    const at = [0, 1, 2].map(i => S[i] + F[i] * 0.33 * k + U[i] * (gun ? -0.1 : -0.2) * k + r[i] * lerp(0.1, 0.02, turn)),
      q = handR(f, u);
    this.reach(B.rarm, B.rfore, B.rhand, at, q, [-0.075 * k, -0.03 * k, 0], [r[0] * 0.8, -1, r[2] * 0.8], w);
    if (gun) {
      const l = [0, 1, 2].map(i => at[i] + f[i] * 0.11 - u[i] * 0.05 - F[i] * 0.02);
      this.reach(
        B.larm,
        B.lfore,
        B.lhand,
        l,
        handL(norm([0, 1, 2].map(i => r[i] * 0.8 + U[i] * 0.4)), norm(F.map(v => -v)), r),
        [0.07 * k, -0.02 * k, 0],
        [-r[0], -1, -r[2]],
        w * 0.9,
      );
    }
  }
  // two-handed clubs: the left hand follows the handle
  clubArms(club) {
    this.twoHand = false;
    if (!club || !(this.weapon === 'melee' || this.useClub) || !club.d.two) return;
    const w =
      this.state === 'melee' && this.move_
        ? smooth(0, 0.1, this.anim.act ? (this.anim.f - this.move_.a) / 30 : 0) * (1 - smooth(this.move_.hit + 14, this.move_.b, this.anim.f))
        : 0;
    if (w < 0.02) return;
    this.twoHand = true;
    club.attach(this.rig, this.room);
    const o = club.point(club.d.off),
      d = club.dir2 || (club.dir2 = [0, 0, 0]);
    qrot(HQ, 0, club.q, 0, 0, 1, 0);
    d[0] = HQ[0];
    d[1] = HQ[1];
    d[2] = HQ[2];
    const R = this.rig,
      G = R.G;
    qrot(T, 0, G, B.rhand * 4, -1, 0, 0);
    const f = [T[0], T[1], T[2]];
    const Z = d,
      X = norm(cross(cross(Z, f), Z)),
      Yv = cross(Z, X);
    this.reach(B.larm, B.lfore, B.lhand, o, qbasis(...X, ...Yv, ...Z), [0.078, -0.03, 0], [-Math.cos(this.yaw), -1, Math.sin(this.yaw)], w * 0.9);
  }
  placeWeapons(gunOut) {
    const p = this.pistol,
      i = this.g.inv;
    p.supOn = i.up?.suppressor && i.supHp > 0;
    p.laserOn = i.up?.laser;
    const has = i.has('pistol');
    p.visible = has;
    const R = this.rig;
    if (gunOut) p.attach(R, this.room);
    else if (has) this.holster(p, B.rthigh, [-0.115, -0.1, 0.02], qbasis(0, -1, 0, 0, 0, 1, -1, 0, 0));
    if (this.spareOn) {
      p.spare.visible = p.visible;
      qrot(T, 0, R.G, B.lhand * 4, 0.08, -0.03, 0);
      const h = B.lhand * 3;
      p.spare.set(R.P[h] + T[0], R.P[h + 1] + T[1], R.P[h + 2] + T[2], p.q, 1, this.room);
    } else p.spare.visible = false;
    for (const id in this.meleeModels) {
      const m = this.meleeModels[id],
        on = id === this.melee;
      m.visible = on;
      if (!on) continue;
      if ((this.weapon === 'melee' || this.useClub) && this.healW < 0.35) m.attach(R, this.room, 0);
      else this.holster(m, B.chest, [-0.02, -0.06, -0.185], BACK, m.d.grip);
    }
  }
  holster(m, b, at, q, piv) {
    const R = this.rig,
      G = R.G;
    const o = new Float32Array(4);
    qrot(T, 0, G, b * 4, ...at);
    const x = R.P[b * 3] + T[0],
      y = R.P[b * 3 + 1] + T[1],
      z = R.P[b * 3 + 2] + T[2];
    mul(o, G, b * 4, q);
    if (m.place) m.place(x, y, z, o, this.room);
    else {
      qrot(T, 0, o, 0, 0, ((m.d.tip + m.d.off[1]) / 2) * -1, 0);
      m.pos[0] = x + T[0];
      m.pos[1] = y + T[1];
      m.pos[2] = z + T[2];
      m.q.set(o);
      m.m.set(m.pos[0], m.pos[1], m.pos[2], o, 1, this.room);
    }
  }
  lampTick(dt, cam) {
    this.lampW += ((this.lamp && this.g.inv.has('torch') ? 1 : 0) - this.lampW) * damp(0.02, dt);
    const R = this.rig;
    qrot(T, 0, R.G, B.chest * 4, 0.13, 0.06, 0.14);
    const c = B.chest * 3,
      x = R.P[c] + T[0],
      y = R.P[c + 1] + T[1],
      z = R.P[c + 2] + T[2];
    let dx = this.aimPt[0] - x,
      dy = this.aimPt[1] - y,
      dz = this.aimPt[2] - z;
    const l = Math.hypot(dx, dy, dz) || 1;
    qrot(T, 0, R.G, B.chest * 4, 0, 0, 1);
    const dead = this.hp <= 0,
      w = dead ? 0 : 1;
    const L = (this.lampDir ||= [0, 0, 1]);
    const k = damp(0.05, dt),
      n = norm([lerp(T[0], dx / l, w), lerp(T[1], dy / l, w), lerp(T[2], dz / l, w)]);
    for (let i = 0; i < 3; i++) L[i] += (n[i] - L[i]) * k;
    this.lampPos = [x, y, z];
  }
}
const CP = { x: 0, y: 0, z: 0 },
  BACK = (() => {
    const a = Math.sin(0.32),
      b = Math.cos(0.32);
    return qbasis(0, 0, 1, a, -b, 0, b, a, 0);
  })();
const norm = a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mul = (o, a, ai, b) => {
  const aw = a[ai],
    ax = a[ai + 1],
    ay = a[ai + 2],
    az = a[ai + 3],
    [bw, bx, by, bz] = b;
  o[0] = aw * bw - ax * bx - ay * by - az * bz;
  o[1] = aw * bx + ax * bw + ay * bz - az * by;
  o[2] = aw * by - ax * bz + ay * bw + az * bx;
  o[3] = aw * bz + ax * by - ay * bx + az * bw;
};
const handR = (f, u) => {
  const X = [-f[0], -f[1], -f[2]],
    Y = norm(cross(u, X)),
    Z = cross(X, Y);
  return qbasis(...X, ...Y, ...Z);
};
const handL = (f, u, r) => {
  const X = norm([f[0] * 0.82 + r[0] * 0.45 - u[0] * 0.22, f[1] * 0.82 + r[1] * 0.45 - u[1] * 0.22, f[2] * 0.82 + r[2] * 0.45 - u[2] * 0.22]),
    Y = norm(cross(u, X)),
    Z = cross(X, Y);
  return qbasis(...X, ...Y, ...Z);
};
// open palm facing direction f, fingers up; s = +1 right hand, −1 left
const palmOut = (f, u, r, s) => {
  const X = u.map(v => -v * s),
    Y = f.map(v => -v),
    Z = cross(X, Y);
  return qbasis(...X, ...Y, ...Z);
};
// critically damped velocity spring; o carries position, velocity and acceleration
const SM = { x: 0, z: 0 };
function springMove(o, gx, gz, hl, dt, peek) {
  const y = Y2 / hl,
    e = Math.exp(-y * dt);
  for (const [p, v, a, g] of [
    ['sx', 'vx', 'ax', gx],
    ['sz', 'vz', 'az', gz],
  ]) {
    const j0 = o[v] - g,
      j1 = o[a] + j0 * y,
      x = e * (-j1 / (y * y) + (-j0 - j1 * dt) / y) + j1 / (y * y) + j0 / y + g * dt + o[p];
    if (!peek) {
      o[v] = e * (j0 + j1 * dt) + g;
      o[a] = e * (o[a] - j1 * y * dt);
    }
    SM[p[1]] = x;
  }
  return SM;
}
