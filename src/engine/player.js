// First-person body: walking, running, crouching, swimming, stairs, doorways between universes, tilted gravity.
import { THREE, V3, clamp, damp, lerp } from './core.js';
const _a = V3(),
  _b = V3(),
  _c = V3(),
  _f = V3(),
  _w = V3(),
  _m = new THREE.Matrix4(),
  _n = new THREE.Matrix4(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  I = new THREE.Matrix4();
export class Player {
  constructor(cam) {
    this.cam = cam;
    cam.matrixAutoUpdate = false;
    cam.matrixWorldAutoUpdate = false;
    Object.assign(this, {
      p: V3(),
      v: V3(),
      yaw: 0,
      pitch: 0,
      roll: 0,
      world: null,
      frame: 0,
      eye: 1.66,
      h: 1.66,
      r: 0.26,
      ground: true,
      step: 0,
      bob: 0,
      bobA: 0,
      swim: 0,
      lean: 0,
      speedK: 1,
      keys: {},
      vehicle: null,
      sm: 0,
      air: 0,
      surf: 'stone',
      fov: 68,
      crossed: [],
    });
  }
  F() {
    return this.world.frames?.[this.frame] || I;
  }
  spawn(world, x, y, z, yaw = 0, frame = 0) {
    this.world = world;
    this.frame = frame;
    this.p.set(x, y, z);
    this.v.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.sm = 0;
    this.vehicle = null;
    this.place();
  }
  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -1.5, 1.5);
  }
  col() {
    return this.world.cols?.[this.frame] || this.world.col;
  }
  floor(x, y, z, up = 0.42) {
    const w = this.world,
      a = w.ground(x, z, y + up, this.frame),
      b = this.col().top(x, z, this.r, y + up);
    return b > a ? ((this.onCol = true), b) : ((this.onCol = false), a);
  }
  eyeWorld(o = V3()) {
    return o.set(this.p.x, this.p.y + this.h + this.sm, this.p.z).applyMatrix4(this.F());
  }
  dir(o = V3()) {
    const c = Math.cos(this.pitch);
    return o.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c).transformDirection(this.F());
  }
  update(dt, hooks) {
    if (this.vehicle) {
      this.vehicle.drive(dt, this);
      this.place();
      return;
    }
    const k = this.keys,
      w = this.world,
      p = this.p,
      v = this.v;
    let mx = (k.right ? 1 : 0) - (k.left ? 1 : 0) + (k.ax || 0),
      mz = (k.back ? 1 : 0) - (k.fwd ? 1 : 0) + (k.az || 0);
    const l = Math.hypot(mx, mz);
    if (l > 1) {
      mx /= l;
      mz /= l;
    }
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      zone = w.zone?.(p, this.frame) || {},
      wl = zone.swim ? 1e9 : w.water(p.x, p.z, this.frame, p.y);
    const depth = wl == null ? 0 : wl - p.y;
    const swim = depth > 1.25;
    this.swim = damp(this.swim, swim ? 1 : 0, 6, dt);
    this.depth = depth;
    const g = zone.g ?? w.g ?? 9.8;
    const slow = depth > 0.25 && !swim ? clamp(1.15 - depth * 0.55, 0.45, 1) : 1,
      sp = (k.run ? 5.2 : 2.35) * (k.crouch ? 0.5 : 1) * slow * (swim ? 0.72 : 1) * (zone.speed || 1) * (w.speed || 1) * this.speedK;
    const tx = (mx * c + mz * s) * sp,
      tz = (-mx * s + mz * c) * sp,
      acc = swim ? 3 : this.ground ? 11 : 2.2;
    v.x = damp(v.x, tx, acc, dt);
    v.z = damp(v.z, tz, acc, dt);
    if (swim) {
      const up = (k.jump ? 1 : 0) - (k.crouch ? 1 : 0) + (l > 0.1 ? -mz * Math.sin(this.pitch) * Math.min(1, l) : 0),
        eyeUnder = wl - (p.y + this.h);
      let ty = up * 1.9;
      if (zone.swim) ty -= zone.sink ?? 0.0;
      else if (eyeUnder > -0.12 && up <= 0.05) ty += clamp(eyeUnder + 0.12, 0, 0.5) * 1.4;
      if (!zone.swim && eyeUnder < -0.12 && up > 0) ty = Math.min(ty, 0);
      v.y = damp(v.y, ty, 3.5, dt);
      this.ground = false;
    } else {
      v.y -= g * dt;
      if (this.ground && k.jump && !k.jumped) {
        v.y = Math.sqrt(2 * g * 0.5) * (w.jump || 1);
        this.ground = false;
        k.jumped = true;
        hooks.sound?.('jump');
      }
      if (!k.jump) k.jumped = false;
    }
    {
      const h0 = this.h;
      this.h = damp(this.h, swim && zone.h ? zone.h : k.crouch && !swim ? 0.95 : this.eye, swim ? 4 : 9, dt);
      if (swim) p.y += h0 - this.h;
    }
    // move in small steps so thin walls and doorways are never skipped
    const dist = Math.hypot(v.x, v.y, v.z) * dt,
      n = Math.min(24, Math.max(1, Math.ceil(dist / 0.11))),
      h = dt / n;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const ox = p.x,
        oy = p.y,
        oz = p.z;
      _a.set(p.x, p.y + this.h, p.z);
      p.x += v.x * h;
      p.z += v.z * h;
      const near = this.corridor();
      if (near) this.jamb(near);
      this.col().push(p, this.r, p.y + 0.4, p.y + this.h + 0.1, near && this.behind(near));
      if (near) this.jamb(near);
      w.clampPlayer?.(p, this.frame);
      let f = this.floor(p.x, p.y, p.z, this.ground ? 0.42 : swim && !zone.swim ? 0.5 : 0.2);
      const W = this.world;
      if (this.ground && !swim && f - oy > 0.02 && !this.onCol && W.slopeLimit) {
        const sl = (f - oy) / Math.max(1e-4, Math.hypot(p.x - ox, p.z - oz));
        if (sl > W.slopeLimit) {
          p.x = ox;
          p.z = oz;
          f = this.floor(p.x, p.y, p.z);
        }
      }
      p.y += v.y * h;
      if (p.y <= f + (this.ground && v.y <= 0 && !swim ? 0.32 : 0)) {
        if (!this.ground && v.y < -2.5) {
          hooks.land?.(clamp(-v.y / 9, 0, 1));
          this.sm -= clamp(-v.y * 0.02, 0, 0.16);
        }
        const d = p.y - f;
        if (this.ground && Math.abs(d) > 0.03) this.sm += clamp(d, -0.4, 0.4);
        p.y = f;
        if (v.y < 0) v.y = 0;
        this.ground = !swim;
        if (this.onCol !== undefined) this.floorKind = this.onCol ? 'object' : 'ground';
      } else this.ground = false;
      const ce = this.col().ceil(p.x, p.z, this.r, p.y + 1);
      if (p.y + this.h + 0.12 > ce && v.y > 0) {
        v.y = 0;
      }
      moved += Math.hypot(p.x - ox, p.z - oz);
      if (this.cross(_a, hooks)) break;
    }
    if (p.y < (this.world.floorY ?? -60)) this.world.fell?.(this);
    this.sm = damp(this.sm, 0, 12, dt);
    const sNow = moved / Math.max(dt, 1e-4);
    this.speed = sNow;
    if (this.ground && sNow > 0.3) {
      this.step += moved;
      const L = k.run ? 1.25 : 0.78;
      if (this.step > L) {
        this.step = 0;
        this.foot = !this.foot;
        hooks.step?.(clamp(sNow / 5, 0.25, 1), depth, this.foot);
      }
      this.bob += (moved * Math.PI) / (k.run ? 1.25 : 0.78);
    }
    this.bobA = damp(this.bobA, this.ground ? clamp(sNow / 4, 0, 1) : 0, 8, dt);
    this.lean = damp(this.lean, -mx * 0.006 * clamp(sNow / 4, 0, 1), 5, dt);
    this.place();
  }
  corridor() {
    // the opening we are standing in, if any: walls are ignored there and the jamb takes over
    const F = this.F();
    for (const s of this.world.portals) {
      if (s.open < 0.3 || !s.other) continue;
      _b.set(this.p.x, this.p.y + 0.6, this.p.z)
        .applyMatrix4(F)
        .applyMatrix4(s.inv);
      if (Math.abs(_b.x) < s.w / 2 + 0.1 && _b.z > -0.45 && _b.z < 0.45 && _b.y > -0.3 && _b.y < s.h) return s;
    }
    return null;
  }
  behind(s) {
    // whatever this world keeps on the far side of the opening does not exist for someone stepping through it
    if (s === this.lastS && s.skipN === this.world.col.list.length) return s.skipAll;
    this.lastS = s;
    const L = this.world.col.list,
      out = (s.skipAll = new Set(s.skip || []));
    s.skipN = L.length;
    const reach = s.w / 2 + this.r;
    for (const b of L) {
      if (b.moving) continue;
      _w.set(b.cx, b.cy, b.cz).applyMatrix4(s.inv);
      const R = Math.hypot(b.hx || b.r, b.hz || b.r);
      if (Math.abs(_w.x) > reach + R || Math.abs(_w.z) > 1 + R || _w.y - b.hy > s.h) continue;
      let z1 = -1e9;
      const c = b.c ?? 1,
        n = b.s ?? 0,
        hx = b.hx || b.r,
        hz = b.hz || b.r;
      for (const [i, j] of [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ]) {
        _w.set(b.cx + i * hx * c + j * hz * n, b.cy, b.cz - i * hx * n + j * hz * c).applyMatrix4(s.inv);
        z1 = Math.max(z1, _w.z * s.dir);
      }
      if (z1 < 0.13) out.add(b);
    }
    return out;
  }
  jamb(s) {
    const F = this.F();
    _b.set(this.p.x, this.p.y + 0.6, this.p.z)
      .applyMatrix4(F)
      .applyMatrix4(s.inv);
    if (_b.z > -0.28 && _b.z < 0.42) {
      const L = Math.max(0.02, s.w / 2 - this.r * 0.9),
        x = clamp(_b.x, -L, L);
      if (Math.abs(_b.x) < s.w / 2 + 0.1 && x !== _b.x) {
        _b.x = x;
        _b.applyMatrix4(s.mat).applyMatrix4(_n.copy(F).invert());
        this.p.x = _b.x;
        this.p.z = _b.z;
      }
    }
  }
  cross(from, hooks) {
    const F = this.F();
    for (const s of this.world.portals) {
      if (s.open < 0.3 || !s.other?.world?.ready) continue;
      const a = _c.copy(from).applyMatrix4(F).applyMatrix4(s.inv),
        b = _b
          .set(this.p.x, this.p.y + this.h, this.p.z)
          .applyMatrix4(F)
          .applyMatrix4(s.inv);
      const za = a.z * s.dir,
        zb = b.z * s.dir;
      if (za > 0 && zb <= 0 && za - zb < 1) {
        const t = za / (za - zb),
          x = lerp(a.x, b.x, t),
          y = lerp(a.y, b.y, t);
        if (Math.abs(x) < s.w / 2 && y > -0.5 && y < s.h + 0.2) {
          this.through(s);
          hooks.cross?.(s, s.other);
          return true;
        }
      }
    }
    return false;
  }
  through(s) {
    const o = s.other,
      F = this.F().clone(),
      T = o.mat.clone().multiply(s.inv).multiply(F),
      F2 = o.world.frames?.[o.frame || 0] || I,
      L = _n.copy(F2).invert().multiply(T);
    _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).transformDirection(L);
    this.yaw = Math.atan2(-_f.x, -_f.z);
    const sp = Math.hypot(this.v.x, this.v.z);
    _f.set(this.v.x, 0, this.v.z).normalize().transformDirection(L);
    this.v.x = _f.x * sp;
    this.v.z = _f.z * sp;
    this.p.applyMatrix4(L);
    this.world = o.world;
    this.frame = o.frame || 0;
  }
  place() {
    const cam = this.cam;
    if (this.vehicle?.camera) this.vehicle.camera(cam, this);
    else {
      const b = Math.sin(this.bob) * 0.5 + 0.5,
        sw = this.swim * Math.sin(performance.now() * 0.0012) * 0.02;
      _e.set(this.pitch + sw * 0.4, this.yaw, this.roll + this.lean + sw * 0.5);
      _m.makeRotationFromEuler(_e);
      const y = this.p.y + this.h + this.sm - b * 0.026 * this.bobA + sw;
      const sx = Math.sin(this.bob * 0.5) * 0.012 * this.bobA;
      _m.setPosition(this.p.x + Math.cos(this.yaw) * sx, y, this.p.z - Math.sin(this.yaw) * sx);
      cam.matrixWorld.copy(this.F()).multiply(_m);
    }
    cam.matrix.copy(cam.matrixWorld);
    cam.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  }
}
