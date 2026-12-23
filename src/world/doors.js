// Swing doors, the pawn shop shutter and the sliding bookcase. Each one is a collider, a navigation gate and a movable mesh.
import * as THREE from 'three';
import { clamp, smooth, rng } from '../core/math.js';

export class Doors {
  constructor(g) {
    this.g = g;
    this.list = [];
    for (const d of g.view.L.doors) this.list.push(new Door(g, d));
    this.shutter = new Shutter(g, g.view.L.pois.shutter);
    this.list.push(this.shutter);
    this.secret = new Slider(g, g.view.dynProps.secret, g.view.L.pois.secret);
    this.list.push(this.secret);
  }
  update(dt) {
    for (const d of this.list) d.update(dt);
  }
  reset() {
    for (const d of this.list) d.reset();
  }
  save() {
    return this.list.map(d => [d.lock === Infinity ? null : (d.lock ?? null), d.to, Math.round(d.hp || 0), d.planks || 0]);
  }
  load(s) {
    this.list.forEach((d, i) => s[i] && d.restore(...s[i]));
  }
  // closed door directly in the way of a walker heading for (x,z)
  ahead(w, x, z) {
    const dx = x - w.x,
      dz = z - w.z,
      l = Math.hypot(dx, dz) || 1;
    for (const d of this.list) {
      if (!d.closed || d.secret || Math.abs(d.y - w.y) > 0.8) continue;
      const ex = d.x - w.x,
        ez = d.z - w.z,
        D = Math.hypot(ex, ez);
      if (D < d.w / 2 + 0.75 && (ex * dx + ez * dz) / (l * (D || 1)) > 0.1) {
        const off = d.axis === 'z' ? Math.abs(ez) : Math.abs(ex);
        if (off < 0.85) return d;
      }
    }
    return null;
  }
}
class Base {
  // o: axis, x, z, y, w, h
  init(g, o) {
    this.g = g;
    Object.assign(this, { axis: o.axis, x: o.x, z: o.z, y: o.y, w: o.w, h: o.h });
    const A =
      o.axis === 'z' ? [o.x - o.w / 2 - 0.1, o.x + o.w / 2 + 0.1, o.z - 0.42, o.z + 0.42] : [o.x - 0.42, o.x + 0.42, o.z - o.w / 2 - 0.1, o.z + o.w / 2 + 0.1];
    this.gate = g.nav.addGate(...A, o.y, 0);
  }
  blockWith(thick) {
    const z = this.axis === 'z',
      c = this.g.world.add({
        x: this.x,
        z: this.z,
        hx: z ? this.w / 2 : thick / 2,
        hz: z ? thick / 2 : this.w / 2,
        yaw: 0,
        y0: this.y,
        y1: this.y + this.h,
        surf: 'metal',
        door: this,
        off: 0,
      });
    this.g.physics.addCollider(c);
    this.col = c;
    return c;
  }
  setBlocked(b) {
    this.closed = b;
    if (this.col.off === (b ? 0 : 1)) return;
    this.col.off = b ? 0 : 1;
    if (b) this.g.physics.addCollider(this.col);
    else this.g.physics.removeCollider(this.col);
    this.g.nav.setGate(this.gate, b ? (this.lock ? Infinity : this.cost || 12) : 0);
    this.g.pl.sunDirty = true;
  }
}
class Door extends Base {
  constructor(g, d) {
    super();
    this.init(g, d);
    this.label = d.label;
    this.lock = d.lock;
    this.id = d.id;
    this.hp = d.lock ? 260 : 110;
    this.a = 0;
    this.to = 0;
    this.v = 0;
    const n = d.double ? 2 : 1,
      lw = (d.w - 0.02 * n) / n;
    this.leaves = [];
    for (let i = 0; i < n; i++) {
      const s = i ? -1 : 1,
        parts = [g.dyn.box(lw, d.h - 0.03, 0.046, d.mat, { at: [(s * lw) / 2, (d.h - 0.03) / 2 + 0.012, 0] })];
      for (const f of [1, -1]) {
        parts.push(g.dyn.box(lw * 0.72, 0.05, 0.05, 'steel', { at: [s * lw * 0.5, 1.02, f * 0.055] }));
        parts.push(g.dyn.box(lw * 0.92, 0.22, 0.006, 'steel', { at: [(s * lw) / 2, 0.16, f * 0.026] }));
      }
      this.leaves.push({ m: g.dyn.group(parts), s, off: -s * (d.w / 2 - 0.01) });
    }
    this.def = d;
    this.base = d.axis === 'z' ? 0 : Math.PI / 2;
    this.blockWith(0.08);
    this.closed = !d.open;
    this.g.nav.setGate(this.gate, this.lock ? Infinity : 12);
    if (d.open) {
      this.to = this.a = 1.6;
      this.setBlocked(false);
    }
    this.place();
  }
  reset() {
    this.restore(this.def.lock ?? null, this.def.open ? 1.6 : 0, this.def.lock ? 260 : 110);
  }
  restore(lock, to, hp) {
    this.lock = lock || undefined;
    this.hp = hp;
    this.to = this.a = to;
    this.v = 0;
    this.setBlocked(!to);
    this.g.nav.setGate(this.gate, to ? 0 : this.lock ? Infinity : 12);
    this.place();
  }
  get verb() {
    return this.lock ? (this.canUnlock() ? 'Unlock' : 'Locked') : this.closed ? 'Open' : 'Close';
  }
  canUnlock() {
    const i = this.g.inv;
    return this.lock === 'pry' ? i.meleeState?.id === 'crowbar' : i.has(this.lock);
  }
  use(from) {
    const g = this.g,
      p = { x: this.x, y: this.y + 1, z: this.z };
    if (this.lock) {
      if (!this.canUnlock()) {
        g.audio.play('hitmetal', { ...p, vol: 0.3, rate: 1.4 });
        g.hud.toast(
          this.lock === 'pry'
            ? 'Jammed. Something to pry with would do it.'
            : this.lock === 'key_maint'
              ? 'Locked. Needs the maintenance key.'
              : 'Locked. Needs a security card.',
        );
        return;
      }
      g.audio.play(this.lock === 'pry' ? 'creak' : 'click', { ...p, vol: 0.8 });
      if (this.lock === 'pry') g.noise(p.x, p.y, p.z, 10, 'door', from);
      this.lock = null;
      g.nav.setGate(this.gate, 12);
    }
    if (this.closed) {
      const side = this.axis === 'z' ? from.z - this.z : from.x - this.x;
      this.to = (side > 0 ? 1 : -1) * 1.62;
      this.v = Math.sign(this.to) * 1.5;
      this.setBlocked(false);
    } else {
      const c = this.col;
      if (Math.abs(from.x - c.x) < c.hx + 0.3 && Math.abs(from.z - c.z) < c.hz + 0.3) return;
      this.to = 0;
    }
    g.audio.play('door', { ...p, vol: from.isPlayer && from.crouch ? 0.25 : 0.55 });
    if (from.isPlayer) g.noise(p.x, p.y, p.z, from.crouch ? 2.5 : 5, 'door', from);
  }
  hit(d, z) {
    this.hp -= d;
    this.shake = 0.3;
    const g = this.g;
    g.audio.play('doorbang', { x: this.x, y: this.y + 1.2, z: this.z, vol: 0.9, wet: 1.5 });
    g.noise(this.x, this.y, this.z, 12, 'bang', z);
    if (this.hp <= 0) {
      this.lock = null;
      const side = this.axis === 'z' ? z.z - this.z : z.x - this.x;
      this.to = (side > 0 ? 1 : -1) * 1.75;
      this.v = Math.sign(this.to) * 7;
      this.setBlocked(false);
      this.hp = 60;
    }
  }
  struck(w, from) {
    if (this.lock && w?.breach) {
      this.hp -= 70;
      this.shake = 0.3;
      if (this.hp <= 0) {
        this.lock = null;
        this.g.hud.toast('The lock gives');
        this.use(from);
      }
    }
  }
  update(dt) {
    this.shake = Math.max(0, (this.shake || 0) - dt);
    if (Math.abs(this.a - this.to) < 1e-3 && Math.abs(this.v) < 1e-3 && !this.shake) return;
    this.v += ((this.to - this.a) * 26 - this.v * 8) * dt;
    this.a += this.v * dt;
    if (Math.abs(this.a - this.to) < 0.004 && Math.abs(this.v) < 0.01) {
      this.a = this.to;
      this.v = 0;
      if (this.to === 0) this.setBlocked(true);
      this.g.pl.sunDirty = true;
    }
    this.place();
  }
  place() {
    const c = Math.cos(this.base),
      s = Math.sin(this.base),
      sh = this.shake ? Math.sin(this.shake * 90) * 0.02 * this.shake * 3 : 0;
    for (const l of this.leaves) {
      const a = this.base + (this.a + sh) * l.s;
      l.m.set(
        this.x + c * l.off,
        this.y,
        this.z - s * l.off,
        [Math.cos(a / 2), 0, Math.sin(a / 2), 0],
        1,
        this.g.view.roomAt(this.x, this.y + 1, this.z + (this.axis === 'z' ? 0.3 : 0)),
      );
    }
  }
}
class Shutter extends Base {
  constructor(g, o) {
    super();
    this.init(g, o);
    this.label = 'Shutter';
    this.shutter = true;
    this.hp = 420;
    this.maxHp = 420;
    this.cost = 26;
    this.o = 1;
    this.to = 1;
    const n = 3,
      w = this.w / n;
    this.mesh = [];
    for (let i = 0; i < n; i++) {
      const m = g.dyn.prop(i === 1 ? 'shutter_graffiti' : 'shutter');
      this.mesh.push({ m, dx: (i - 1) * w });
      m.sc = [w / 1.08, this.h / 2.4, 0.45];
    }
    this.blockWith(0.12);
    this.closed = true;
    this.col.off = 0;
    this.setBlocked(false);
    this.planks = 0;
    this.place();
  }
  reset() {
    this.restore(null, 1, this.maxHp, 0);
  }
  restore(lock, to, hp, planks) {
    this.to = this.o = to;
    this.hp = hp;
    this.planks = planks;
    this.moving = this.broken = false;
    this.setBlocked(to === 0);
    this.place();
  }
  get verb() {
    return this.to > 0.5 ? 'Lower shutter' : 'Raise shutter';
  }
  use(from) {
    const g = this.g;
    if (this.moving) return;
    if (this.to > 0.5) {
      if (Math.hypot(from.x - this.x, from.z - this.z) < 0.5) return;
    }
    this.to = this.to > 0.5 ? 0 : 1;
    this.moving = true;
    this.snd = g.audio.play('shutter', { x: this.x, y: this.y + 1.5, z: this.z, vol: 1, ref: 2.4 });
    g.noise(this.x, this.y, this.z, 15, 'shutter', from);
    if (this.to === 0) this.setBlocked(true);
  }
  hit(d, z) {
    const g = this.g;
    this.hp -= d * (this.planks ? 0.45 : 1);
    this.shake = 0.35;
    g.audio.play('doorbang', { x: this.x, y: this.y + 1.2, z: this.z, vol: 1, wet: 1.3 });
    if (g.player.y > 4 && Math.hypot(g.player.x - this.x, g.player.z - this.z) < 14) g.cam.shake(0.12);
    if (this.planks && rng.chance(0.12)) {
      this.planks--;
      g.hud.toast('A plank splits');
    }
    if (this.hp <= 0) {
      this.to = 1;
      this.moving = true;
      this.planks = 0;
      this.broken = true;
      this.setBlocked(false);
      g.audio.play('metalfall', { x: this.x, y: this.y + 1, z: this.z, vol: 1 });
      g.hud.toast('The shutter is down');
    }
  }
  repair() {
    this.hp = Math.min(this.maxHp, this.hp + 160);
    this.broken = false;
  }
  update(dt) {
    this.shake = Math.max(0, (this.shake || 0) - dt);
    if (!this.moving && !this.shake) return;
    if (this.moving) {
      const v = dt / (this.broken ? 0.5 : 1.7);
      this.o = clamp(this.o + Math.sign(this.to - this.o) * v, 0, 1);
      if (Math.abs(this.o - this.to) < 1e-3) {
        this.o = this.to;
        this.moving = false;
        this.setBlocked(this.to === 0);
        this.g.cam.shake(0.05);
      }
    }
    this.place();
  }
  place() {
    const sh = this.shake ? Math.sin(this.shake * 80) * 0.03 * this.shake * 3 : 0;
    for (const { m, dx } of this.mesh) {
      m.m.compose(new THREE.Vector3(this.x + dx, this.y + this.o * (this.h - 0.12), this.z + sh), new THREE.Quaternion(), new THREE.Vector3(...m.sc));
      m.room = this.g.view.roomAt(this.x, this.y + 1, this.z + 0.4);
      m.visible = true;
    }
  }
}
class Slider extends Base {
  // bookcase in front of Theo's den
  constructor(g, p, poi) {
    super();
    this.secret = true;
    this.init(g, { axis: 'z', x: p.x, z: p.z, y: p.y, w: 1.24, h: 2.26 });
    this.p = p;
    this.slide = poi.slide;
    this.label = 'Bookcase';
    this.m = g.dyn.prop('bookshelf');
    this.blockWith(0.64);
    this.lock = 1;
    this.closed = true;
    g.nav.setGate(this.gate, Infinity);
    this.o = this.to = 0;
    this.place();
  }
  get verb() {
    return 'Push';
  }
  reset() {
    this.restore(1, 0);
  }
  restore(lock, to) {
    this.o = this.to = to;
    this.lock = to ? null : 1;
    this.closed = !to;
    this.g.nav.setGate(this.gate, to ? 0 : Infinity);
    this.g.world.move(this.col, this.x + (to ? SLIDE[0] : 0), this.z + (to ? SLIDE[1] : 0), 0);
    this.g.physics.moveCollider(this.col);
    this.place();
  }
  use() {
    if (this.to) return;
    this.to = 1;
    this.lock = null;
    this.g.audio.play('step_drag', { x: this.x, y: this.y + 1, z: this.z, vol: 1, rate: 0.6 });
    this.g.audio.play('creak', { x: this.x, y: this.y + 1, z: this.z, vol: 0.6 });
    this.g.noise(this.x, this.y, this.z, 6, 'door');
  }
  update(dt) {
    if (this.o === this.to) return;
    this.o = Math.min(1, this.o + dt / 2.2);
    this.place();
    if (this.o >= 1) {
      this.g.world.move(this.col, this.x + SLIDE[0], this.z + SLIDE[1], 0);
      this.g.physics.moveCollider(this.col);
      this.closed = false;
      this.g.nav.setGate(this.gate, 0);
    }
  }
  place() {
    const e = smooth(0, 0.5, this.o),
      f = smooth(0.45, 1, this.o);
    this.m.set(this.x + SLIDE[0] * f, this.y, this.z + SLIDE[1] * e, undefined, 1, this.g.view.roomAt(this.x, this.y + 1, this.z - 0.5));
  }
}
const SLIDE = [1.25, 1.05]; // pushed back through the wall, then aside
