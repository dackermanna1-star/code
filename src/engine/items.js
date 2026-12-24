// Pick-up-able objects: small rigid bodies that sleep, float, roll, and can be carried into another universe.
import { THREE, V3, clamp, loadModel, damp } from './core.js';
import { rayBox } from './world.js';
const _p = V3(),
  _r = V3(),
  _v = V3(),
  _n = V3(),
  _q = new THREE.Quaternion(),
  UP = V3(0, 1, 0);
export class Item {
  constructor(o) {
    Object.assign(this, { s: 1, v: 0, ...o });
    this.q = new THREE.Quaternion().setFromAxisAngle(UP, o.ry || 0);
    this.vel = V3();
    this.w = V3();
    this.sleep = true;
    this.pos = V3(...o.p);
  }
  async init(world) {
    this.world = world;
    const M = this.prims ? null : await loadModel(this.m),
      pr = this.prims || M.variants[this.v].prims,
      b = new THREE.Box3();
    pr.forEach(p => {
      b.expandByPoint(V3(...p.mn));
      b.expandByPoint(V3(...p.mx));
    });
    const c = b.getCenter(V3()),
      h = b.getSize(V3()).multiplyScalar(this.s / 2);
    if (!this.half) {
      this.half = h;
      this.off = c.multiplyScalar(this.s);
      this.pos.add(this.off.clone().applyQuaternion(this.q));
      this.round = /apple|lime|lemon|pomeg|football|coconut|ball/.test(this.m) && !/american/.test(this.m);
      this.rad = Math.max(h.x, h.y, h.z);
    }
    const g = (this.g = new THREE.Group());
    for (const p of pr) {
      const m = new THREE.Mesh(p.geo, p.mat?.(world) || world.itemMaterial?.(p.info, this) || world.matFor(p.info, this.m));
      m.scale.setScalar(this.s);
      m.position.copy(this.off).multiplyScalar(-1);
      m.castShadow = true;
      m.receiveShadow = true;
      m.renderOrder = p.info.glass ? 20 : 0;
      g.add(m);
    }
    this.box = V3().copy(this.half);
    if (this.frame) this.flip(world.HC);
    world.scene.add(g);
    world.items.push(this);
    this.sync();
    return this;
  }
  flip(h) {
    const p = this.pos,
      v = this.vel,
      a = this.w,
      q = this.q;
    p.set(-p.x, h - p.y, p.z);
    v.set(-v.x, -v.y, v.z);
    a.set(-a.x, -a.y, a.z);
    q.set(-q.y, q.x, q.w, -q.z);
  }
  leave() {
    const w = this.world;
    w.scene.remove(this.g);
    w.items.splice(w.items.indexOf(this), 1);
    this.world = null;
  }
  sync() {
    this.g.position.copy(this.pos);
    this.g.quaternion.copy(this.q);
    this.g.updateMatrixWorld(true);
  }
  hit(o, d) {
    const r = Math.max(0.05, this.half.x),
      y = Math.max(0.05, this.half.y),
      z = Math.max(0.05, this.half.z);
    _p.copy(o).sub(this.pos).applyQuaternion(_q.copy(this.q).invert());
    _r.copy(d).applyQuaternion(_q);
    return rayBox(_p, _r, 0, 0, 0, r, y, z, 1, 0);
  }
  step(dt, hooks) {
    if (this.held || this.sleep) return;
    const w = this.world,
      fr = w.itemFrame?.(this.pos) || 0,
      col = w.cols?.[fr] || w.col;
    if (fr) this.flip(w.HC);
    const g = w.gAt?.(this.pos) ?? w.g ?? 9.8,
      n = 3,
      h = dt / n;
    const inv = 1,
      hx = this.half.x,
      hy = this.half.y,
      hz = this.half.z,
      I = ((hx * hx + hy * hy + hz * hz) * 0.8) / 1.5 + 1e-4;
    for (let it = 0; it < n; it++) {
      const wl = w.water(this.pos.x, this.pos.z, fr, this.pos.y),
        sub = wl == null ? 0 : clamp((wl - this.pos.y + hy) / (2 * hy), 0, 1);
      this.vel.y += (-g + sub * g * (this.fl ? 2.4 : /metal|Drill|Camera|clock|vase|shell|drill/.test(this.m) ? 0.7 : 1.6)) * h;
      if (sub > 0) {
        const k = Math.exp(-h * 2.6 * sub);
        this.vel.multiplyScalar(k);
        this.w.multiplyScalar(k);
        if (this.fl) {
          _n.copy(UP).applyQuaternion(this.q);
          _v.crossVectors(_n, UP);
          this.w.addScaledVector(_v, h * 14);
        }
      }
      this.pos.addScaledVector(this.vel, h);
      const wl2 = this.w.length();
      if (wl2 > 1e-4) {
        _q.setFromAxisAngle(_v.copy(this.w).divideScalar(wl2), wl2 * h);
        this.q.premultiply(_q).normalize();
      }
      w.bound?.(this);
      // walls
      const R = this.round ? this.rad : Math.min(hx, hz) * 0.9 + 0.01;
      _p.copy(this.pos);
      col.push(_p, R, this.pos.y - hy * 0.5, this.pos.y + hy * 0.5);
      const dx = _p.x - this.pos.x,
        dz = _p.z - this.pos.z,
        dl = Math.hypot(dx, dz);
      if (dl > 1e-5) {
        this.pos.x = _p.x;
        this.pos.z = _p.z;
        const vn = (this.vel.x * dx + this.vel.z * dz) / dl;
        if (vn < 0) {
          this.vel.x -= (dx / dl) * vn * 1.35;
          this.vel.z -= (dz / dl) * vn * 1.35;
          if (vn < -1) hooks.knock?.(this, -vn);
        }
      }
      const cs = this.round ? [[0, 0, 0]] : CORN;
      let touch = 0;
      for (const c of cs) {
        if (this.round) _r.set(0, -this.rad, 0);
        else _r.set(c[0] * hx, c[1] * hy, c[2] * hz).applyQuaternion(this.q);
        _p.copy(this.pos).add(_r);
        const top = Math.max(w.ground(_p.x, _p.z, this.pos.y + 0.06, fr), col.top(_p.x, _p.z, 0.01, Math.max(this.pos.y, _p.y + 0.06))),
          d = top - _p.y;
        if (d <= 0) continue;
        touch++;
        _n.copy(UP);
        _v.crossVectors(this.w, _r).add(this.vel);
        const vn = _v.dot(_n),
          rn = V3().crossVectors(_r, _n),
          km = inv + rn.dot(rn) / I;
        const e = vn < -1 ? (this.round ? 0.5 : 0.18) : 0;
        if (vn < -0.9) hooks.knock?.(this, -vn);
        let j = (-(1 + e) * vn + d * 12) / km / (this.round ? 1 : 2);
        if (j > 0) {
          this.vel.addScaledVector(_n, j);
          this.w.addScaledVector(rn, j / I);
          const tx = _v.x,
            tz = _v.z,
            tl = Math.hypot(tx, tz);
          if (tl > 1e-4) {
            const T = V3(-tx / tl, 0, -tz / tl),
              rt = V3().crossVectors(_r, T),
              kt = inv + rt.dot(rt) / I,
              jt = Math.min(tl / kt, j * 0.6 + 0.002);
            this.vel.addScaledVector(T, jt);
            this.w.addScaledVector(rt, jt / I);
          }
        }
        this.pos.y += d * 0.22;
      }
      if (touch) {
        this.vel.multiplyScalar(1 - h * (this.round ? 0.5 : 1.5));
        this.w.multiplyScalar(1 - h * (this.round ? 0.8 : 4));
      }
    }
    if (this.vel.lengthSq() + this.w.lengthSq() * 0.02 < 0.012 && !this.fl && !this.drift) {
      this.still = (this.still || 0) + dt;
      if (this.still > 0.5) {
        this.sleep = true;
        this.vel.set(0, 0, 0);
        this.w.set(0, 0, 0);
      }
    } else this.still = 0;
    if (this.pos.y < (w.floorY ?? -60)) {
      this.sleep = true;
    }
    if (fr) this.flip(w.HC);
    this.sync();
    w.shadowDirty = true;
  }
}
const CORN = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORN.push([x, y, z]);
