// Every loose thing in the store lives here as struct-of-arrays data.
//   DORMANT: rendered from a static instance chunk, no rigid body; a fixed collider is streamed in only near activity
//   AWAKE:   full Rapier rigid body, rendered from the per-archetype "loose" mesh
// Knocking something out queues support checks so whatever stood on it falls too.
import * as THREE from 'three';
import { W } from '../config.js';
import { MATS, MAT_LIST } from './products.js';
import { qrot } from '../util.js';
export const DORMANT = 0,
  AWAKE = 1,
  GONE = 2,
  STATIC = 3;
const CH = 12,
  CX = Math.ceil((W.x1 - W.x0) / CH),
  CZ = Math.ceil((W.z1 - W.z0) / CH);
const GX = 96,
  GY = 12,
  GZ = 72,
  TX = 48,
  TZ = 36;
const v3 = [0, 0, 0];

export class Items {
  constructor(cap, archs) {
    this.n = 0;
    this.cap = cap;
    this.archs = archs;
    this.types = [];
    this.typeId = {};
    const F = (k) => new Float32Array(cap * k);
    this.type = new Uint16Array(cap);
    this.pos = F(3);
    this.rot = F(4);
    this.half = F(3);
    this.st = new Uint8Array(cap);
    this.anch = new Uint8Array(cap);
    this.layer = new Uint16Array(cap);
    this.seed = F(1);
    this.temp = F(1).fill(20);
    this.fuel = F(1).fill(1);
    this.char = F(1);
    this.glow = F(1);
    this.wet = F(1);
    this.dent = F(1);
    this.burning = new Uint8Array(cap);
    this.collapsed = new Uint8Array(cap);
    this.mesh = new Int32Array(cap).fill(-1);
    this.slot = new Int32Array(cap);
    this.meshes = [];
    this.loose = {};
    this.cells = Array.from({ length: GX * GY * GZ }, () => []);
    this.tiles = Array.from({ length: TX * TZ }, () => ({ items: [], on: false, t: 0 }));
    this.body = new Map();
    this.cols = new Map();
    this.h2i = new Map();
    this.awake = [];
    this.queue = [];
    this.pendingWake = [];
    this.maxAwake = 300;
    this.time = 0;
    this.events = [];
  }
  defType(id, d) {
    d.id = id;
    d.matDef = MATS[d.mat];
    d.matId = MAT_LIST.indexOf(d.mat);
    d.half = d.dims.map((v) => v / 2);
    this.typeId[id] = this.types.push(d) - 1;
    return this.typeId[id];
  }
  add(id, x, y, z, yaw = 0, o = {}) {
    const i = this.n++;
    if (i >= this.cap) throw new Error('item capacity');
    const t = typeof id === 'number' ? id : this.typeId[id],
      d = this.types[t];
    if (!d) throw new Error('no type ' + id);
    this.type[i] = t;
    this.pos.set([x, y, z], i * 3);
    if (o.q) this.rot.set(o.q, i * 4);
    else this.rot.set([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], i * 4);
    this.half.set(o.half || d.half, i * 3);
    this.layer[i] = (o.layer ?? d.layer) + 256 * (o.cell === undefined ? 0 : o.cell + 1);
    this.seed[i] = o.seed ?? (i * 0.61803398875) % 1;
    this.st[i] = o.static ? STATIC : DORMANT;
    this.anch[i] = o.anchored || o.static ? 1 : 0;
    return i;
  }
  addStatic(x, y, z, hx, hy, hz, yaw = 0) {
    return this.add('static', x, y, z, yaw, { half: [hx, hy, hz], static: true });
  }
  aabb(i, o = [0, 0, 0]) {
    const p = i * 4,
      x = this.rot[p],
      y = this.rot[p + 1],
      z = this.rot[p + 2],
      w = this.rot[p + 3],
      h = this.half,
      k = i * 3,
      a = h[k],
      b = h[k + 1],
      c = h[k + 2];
    o[0] = Math.abs(1 - 2 * (y * y + z * z)) * a + Math.abs(2 * (x * y - w * z)) * b + Math.abs(2 * (x * z + w * y)) * c;
    o[1] = Math.abs(2 * (x * y + w * z)) * a + Math.abs(1 - 2 * (x * x + z * z)) * b + Math.abs(2 * (y * z - w * x)) * c;
    o[2] = Math.abs(2 * (x * z - w * y)) * a + Math.abs(2 * (y * z + w * x)) * b + Math.abs(1 - 2 * (x * x + y * y)) * c;
    return o;
  }
  // --- spatial grid (1 m cells) -------------------------------------------------------------------------
  cellRange(x, y, z, a, b, c, f) {
    const x0 = Math.max(0, Math.floor(x - a - W.x0)),
      x1 = Math.min(GX - 1, Math.floor(x + a - W.x0)),
      y0 = Math.max(0, Math.floor(y - b)),
      y1 = Math.min(GY - 1, Math.floor(y + b)),
      z0 = Math.max(0, Math.floor(z - c - W.z0)),
      z1 = Math.min(GZ - 1, Math.floor(z + c - W.z0));
    for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) f(this.cells[i + GX * (j + GY * k)]);
  }
  gridAdd(i) {
    const e = this.aabb(i, [0, 0, 0]),
      p = this.pos,
      k = i * 3;
    this.cellRange(p[k], p[k + 1], p[k + 2], e[0] - 0.002, e[1] - 0.002, e[2] - 0.002, (c) => c.push(i));
  }
  gridRemove(i) {
    const e = this.aabb(i, [0, 0, 0]),
      p = this.pos,
      k = i * 3;
    this.cellRange(p[k], p[k + 1], p[k + 2], e[0] - 0.002, e[1] - 0.002, e[2] - 0.002, (c) => {
      const q = c.indexOf(i);
      if (q >= 0) {
        c[q] = c[c.length - 1];
        c.pop();
      }
    });
  }
  // unique items whose AABB overlaps the box; reuses a stamp array instead of a Set
  query(x, y, z, a, b, c, f) {
    this.stamp = this.stamp || new Uint32Array(this.cap);
    const s = (this.sid = (this.sid || 0) + 1),
      e = v3;
    this.cellRange(x, y, z, a, b, c, (cell) => {
      for (let q = cell.length - 1; q >= 0; q--) {
        const i = cell[q];
        if (this.stamp[i] === s) continue;
        this.stamp[i] = s;
        this.aabb(i, e);
        const k = i * 3;
        if (Math.abs(this.pos[k] - x) < e[0] + a && Math.abs(this.pos[k + 1] - y) < e[1] + b && Math.abs(this.pos[k + 2] - z) < e[2] + c) f(i);
      }
    });
  }
  tileOf(x, z) {
    const a = Math.min(TX - 1, Math.max(0, Math.floor((x - W.x0) / 2))),
      b = Math.min(TZ - 1, Math.max(0, Math.floor((z - W.z0) / 2)));
    return this.tiles[a + TX * b];
  }

  // --- rendering ------------------------------------------------------------------------------------------
  finalize(mkMesh) {
    this.mkMesh = mkMesh;
    const groups = new Map();
    for (let i = 0; i < this.n; i++) {
      this.gridAdd(i);
      const d = this.types[this.type[i]];
      if (this.st[i] === STATIC && !d.arch) continue;
      const k = i * 3;
      this.tileOf(this.pos[k], this.pos[k + 2]).items.push(i);
      const c =
        Math.min(CX - 1, Math.max(0, Math.floor((this.pos[k] - W.x0) / CH))) +
        CX * Math.min(CZ - 1, Math.max(0, Math.floor((this.pos[k + 2] - W.z0) / CH)));
      const key = d.arch + ':' + c;
      (groups.get(key) || groups.set(key, []).get(key)).push(i);
    }
    for (const [key, ids] of groups) {
      const m = this.newMesh(key.split(':')[0], ids.length);
      m.chunk = true;
      for (const i of ids) this.place(i, m);
      m.fit(this);
    }
  }
  settle() {
    // drop anything the stocking pass left hovering onto whatever is beneath it
    const e = [0, 0, 0],
      f = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.st[i] !== DORMANT || this.anch[i] || this.supported(i)) continue;
      this.aabb(i, e);
      const k = i * 3,
        x = this.pos[k],
        z = this.pos[k + 2],
        base = this.pos[k + 1] - e[1];
      let top = 0;
      this.query(x, base / 2, z, Math.min(e[0], 0.1), base / 2, Math.min(e[2], 0.1), (j) => {
        if (j === i) return;
        this.aabb(j, f);
        const t = this.pos[j * 3 + 1] + f[1];
        if (t < base + 0.05 && t > top) top = t;
      });
      this.gridRemove(i);
      this.pos[k + 1] = top + e[1] + 0.002;
      this.gridAdd(i);
      this.write(i);
      n++;
    }
    return n;
  }
  newMesh(arch, cap) {
    const m = new InstMesh(this.archs[arch], cap);
    m.id = this.meshes.push(m) - 1;
    this.mkMesh(m);
    return m;
  }
  place(i, m) {
    this.mesh[i] = m.id;
    this.slot[i] = m.count++;
    this.write(i);
    this.writeState(i);
  }
  write(i) {
    const m = this.meshes[this.mesh[i]];
    if (!m) return;
    const s = this.slot[i] * 4,
      k = i * 3,
      r = i * 4;
    m.A[s] = this.pos[k];
    m.A[s + 1] = this.pos[k + 1];
    m.A[s + 2] = this.pos[k + 2];
    m.A[s + 3] = this.layer[i];
    m.Q[s] = this.rot[r];
    m.Q[s + 1] = this.rot[r + 1];
    m.Q[s + 2] = this.rot[r + 2];
    m.Q[s + 3] = this.rot[r + 3];
    const g = this.st[i] === GONE ? 0 : 1;
    m.D[s] = this.half[k] * g;
    m.D[s + 1] = this.half[k + 1] * g;
    m.D[s + 2] = this.half[k + 2] * g;
    m.D[s + 3] = this.seed[i];
    m.dirty(this.slot[i]);
  }
  writeState(i) {
    const m = this.meshes[this.mesh[i]];
    if (!m) return;
    const s = this.slot[i] * 4;
    m.S[s] = Math.min(255, this.char[i] * 255);
    m.S[s + 1] = Math.min(255, this.glow[i] * 255);
    m.S[s + 2] = Math.min(255, this.wet[i] * 255);
    m.S[s + 3] = Math.min(255, (this.collapsed[i] ? 0.75 : this.dent[i]) * 255 + this.char[i] * 60);
    m.sdirty(this.slot[i]);
  }
  toLoose(i) {
    const d = this.types[this.type[i]],
      old = this.meshes[this.mesh[i]];
    if (old && !old.chunk) return;
    if (old) {
      const s = this.slot[i] * 4;
      old.D[s] = old.D[s + 1] = old.D[s + 2] = 0;
      old.dirty(this.slot[i]);
    }
    let L = this.loose[d.arch];
    if (!L || L.count >= L.cap) {
      const nl = this.newMesh(d.arch, 192);
      nl.isLoose = true;
      this.loose[d.arch] = L = nl;
    }
    this.place(i, L);
  }

  // --- physics --------------------------------------------------------------------------------------------
  bindPhysics(R, world) {
    this.R = R;
    this.world = world;
    for (let i = 0; i < this.n; i++) if (this.st[i] === STATIC) this.addFixed(i);
  }
  colDescs(i) {
    const R = this.R,
      d = this.types[this.type[i]],
      a = this.archs[d.arch] || {},
      k = i * 3,
      h = this.half,
      out = [];
    const sc = this.collapsed[i] ? null : a.col;
    if (sc) {
      const sx = h[k] / d.half[0],
        sy = h[k + 1] / d.half[1],
        sz = h[k + 2] / d.half[2];
      for (const [x, y, z, p, q, r] of sc) out.push(R.ColliderDesc.cuboid(p * sx, q * sy, r * sz).setTranslation(x * sx, y * sy, z * sz));
    } else if (a.round && !this.collapsed[i]) out.push(R.ColliderDesc.cylinder(h[k + 1], Math.min(h[k], h[k + 2]) * 0.97));
    else out.push(R.ColliderDesc.cuboid(h[k], h[k + 1], h[k + 2]));
    for (const c of out) {
      c.setFriction(a.lowFriction ? 0.08 : d.mat === 'plastic' || d.mat === 'snack' ? 0.45 : 0.62);
      c.setRestitution(d.mat === 'rubber' ? 0.45 : 0.04);
      if (a.lowFriction) c.setFrictionCombineRule(R.CoefficientCombineRule.Min);
    }
    return out;
  }
  addFixed(i) {
    if (this.cols.has(i)) return;
    const k = i * 3,
      r = i * 4,
      q = { x: this.rot[r], y: this.rot[r + 1], z: this.rot[r + 2], w: this.rot[r + 3] },
      hs = [];
    for (const c of this.colDescs(i)) {
      const t = c.translation;
      qrot(q.x, q.y, q.z, q.w, t.x, t.y, t.z, v3);
      c.setTranslation(this.pos[k] + v3[0], this.pos[k + 1] + v3[1], this.pos[k + 2] + v3[2]).setRotation(q);
      const col = this.world.createCollider(c);
      this.h2i.set(col.handle, i);
      hs.push(col);
    }
    this.cols.set(i, hs);
  }
  dropFixed(i) {
    const hs = this.cols.get(i);
    if (!hs) return;
    for (const c of hs) {
      this.h2i.delete(c.handle);
      this.world.removeCollider(c, true);
    }
    this.cols.delete(i);
  }
  mass(i) {
    return this.types[this.type[i]].mass * (0.25 + 0.75 * this.fuel[i]);
  }
  wake(i, vel, spin) {
    if (this.st[i] === AWAKE) {
      const b = this.body.get(i);
      if (vel) b.applyImpulse({ x: vel[0] * b.mass(), y: vel[1] * b.mass(), z: vel[2] * b.mass() }, true);
      return b;
    }
    if (this.st[i] !== DORMANT) return null;
    this.dropFixed(i);
    this.gridRemove(i);
    const R = this.R,
      k = i * 3,
      r = i * 4,
      t = this.tileOf(this.pos[k], this.pos[k + 2]).items,
      q = t.indexOf(i);
    if (q >= 0) {
      t[q] = t[t.length - 1];
      t.pop();
    }
    const b = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(this.pos[k], this.pos[k + 1], this.pos[k + 2])
        .setRotation({ x: this.rot[r], y: this.rot[r + 1], z: this.rot[r + 2], w: this.rot[r + 3] })
        .setLinearDamping(0.04)
        .setAngularDamping(this.archs[this.types[this.type[i]].arch].lowFriction ? 1.2 : 0.25),
    );
    const ds = this.colDescs(i),
      m = this.mass(i) / ds.length;
    for (const c of ds) {
      c.setMass(m);
      c.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(this.mass(i) * 30 + 12);
      this.h2i.set(this.world.createCollider(c, b).handle, i);
    }
    if (vel) b.setLinvel({ x: vel[0], y: vel[1], z: vel[2] }, true);
    if (spin) b.setAngvel({ x: spin[0], y: spin[1], z: spin[2] }, true);
    this.st[i] = AWAKE;
    this.anch[i] = 0;
    this.body.set(i, b);
    this.awake.push(i);
    b.idle = 0;
    this.toLoose(i);
    this.gridAdd(i);
    this.queue.push(i, this.time + 0.03);
    return b;
  }
  dropBody(i) {
    const b = this.body.get(i);
    if (!b) return;
    for (let c = 0; c < b.numColliders(); c++) this.h2i.delete(b.collider(c).handle);
    this.world.removeRigidBody(b);
    this.body.delete(i);
    const q = this.awake.indexOf(i);
    if (q >= 0) {
      this.awake[q] = this.awake[this.awake.length - 1];
      this.awake.pop();
    }
  }
  sleep(i) {
    if (this.st[i] !== AWAKE) return;
    this.changed = 1;
    this.dropBody(i);
    this.st[i] = DORMANT;
    const k = i * 3,
      t = this.tileOf(this.pos[k], this.pos[k + 2]);
    t.items.push(i);
    if (t.on) this.addFixed(i);
  }
  remove(i) {
    if (this.st[i] === GONE) return;
    const was = this.st[i];
    this.gridRemove(i);
    if (was === AWAKE) this.dropBody(i);
    else {
      this.dropFixed(i);
      const k = i * 3,
        t = this.tileOf(this.pos[k], this.pos[k + 2]).items,
        q = t.indexOf(i);
      if (q >= 0) {
        t[q] = t[t.length - 1];
        t.pop();
      }
    }
    this.st[i] = GONE;
    this.burning[i] = 0;
    this.write(i);
    this.above(i);
  }
  // runtime additions (thrown flares): registered like stock, then woken by the caller
  spawn(id, x, y, z) {
    if (this.n >= this.cap) return -1;
    const i = this.add(id, x, y, z);
    return this.enlist(i);
  }
  revive(i, x, y, z) {
    this.pos.set([x, y, z], i * 3);
    this.st[i] = DORMANT;
    this.char[i] = this.glow[i] = this.wet[i] = 0;
    this.temp[i] = 20;
    this.write(i);
    this.writeState(i);
    return this.enlist(i);
  }
  enlist(i) {
    const k = i * 3;
    this.gridAdd(i);
    this.tileOf(this.pos[k], this.pos[k + 2]).items.push(i);
    return i;
  }
  // resize after burning through: swaps the collider, keeps the base where it was
  reshape(i, sx, sy, sz) {
    const k = i * 3;
    this.above(i);
    const awake = this.st[i] === AWAKE;
    const oldh = this.half[k + 1];
    this.gridRemove(i);
    this.half[k] *= sx;
    this.half[k + 1] *= sy;
    this.half[k + 2] *= sz;
    this.collapsed[i] = 1;
    if (awake) {
      const b = this.body.get(i);
      while (b.numColliders()) {
        const c = b.collider(0);
        this.h2i.delete(c.handle);
        this.world.removeCollider(c, false);
      }
      const c = this.colDescs(i)[0];
      c.setMass(this.mass(i));
      c.setActiveEvents(this.R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(200);
      this.h2i.set(this.world.createCollider(c, b).handle, i);
      b.wakeUp();
    } else {
      this.pos[k + 1] -= oldh - this.half[k + 1];
      const had = this.cols.has(i);
      this.dropFixed(i);
      if (had) this.addFixed(i);
    }
    this.gridAdd(i);
    this.write(i);
    this.writeState(i);
  }
  above(i) {
    // queue everything resting on i for a support test
    const e = this.aabb(i, [0, 0, 0]),
      k = i * 3,
      top = this.pos[k + 1] + e[1];
    this.query(this.pos[k], top + 0.03, this.pos[k + 2], e[0] - 0.01, 0.05, e[2] - 0.01, (j) => {
      if (j !== i && this.st[j] === DORMANT && !this.anch[j]) this.pendingWake.push(j, this.time + 0.02);
    });
  }
  supported(j) {
    const e = this.aabb(j, [0, 0, 0]),
      k = j * 3,
      y0 = this.pos[k + 1] - e[1];
    if (y0 < 0.03) return true;
    let area = 0;
    const f = [0, 0, 0];
    const x = this.pos[k],
      z = this.pos[k + 2];
    this.query(x, y0 - 0.02, z, e[0] - 0.005, 0.045, e[2] - 0.005, (i) => {
      if (i === j || (this.st[i] !== DORMANT && this.st[i] !== STATIC)) return;
      this.aabb(i, f);
      const q = i * 3;
      if (Math.abs(this.pos[q + 1] + f[1] - y0) > 0.06) return;
      const ox = Math.min(x + e[0], this.pos[q] + f[0]) - Math.max(x - e[0], this.pos[q] - f[0]),
        oz = Math.min(z + e[2], this.pos[q + 2] + f[2]) - Math.max(z - e[2], this.pos[q + 2] - f[2]);
      if (ox > 0 && oz > 0) area += ox * oz;
    });
    return area > e[0] * e[2] * 4 * 0.34;
  }

  update(dt, px, pz) {
    this.time += dt;
    const now = this.time;
    // 1. stream colliders around the player and every moving body
    const need = (x, z, r) => {
      for (let b = Math.floor((z - r - W.z0) / 2); b <= Math.floor((z + r - W.z0) / 2); b++)
        for (let a = Math.floor((x - r - W.x0) / 2); a <= Math.floor((x + r - W.x0) / 2); a++) {
          if (a < 0 || b < 0 || a >= TX || b >= TZ) continue;
          const t = this.tiles[a + TX * b];
          t.t = now;
          if (!t.on) {
            t.on = true;
            this.onTiles = this.onTiles || new Set();
            this.onTiles.add(t);
            for (const i of t.items) this.addFixed(i);
          }
        }
    };
    need(px, pz, 2.6);
    for (const i of this.awake) {
      const b = this.body.get(i),
        v = b.linvel(),
        k = i * 3,
        r = Math.max(this.half[k], this.half[k + 2]) + 0.35;
      need(this.pos[k], this.pos[k + 2], r);
      const s = Math.hypot(v.x, v.z);
      if (s > 1.5) {
        need(this.pos[k] + v.x * 0.12, this.pos[k + 2] + v.z * 0.12, r);
        need(this.pos[k] + v.x * 0.28, this.pos[k + 2] + v.z * 0.28, r);
      }
    }
    if (this.onTiles)
      for (const t of this.onTiles)
        if (now - t.t > 2.5) {
          t.on = false;
          this.onTiles.delete(t);
          for (const i of t.items) this.dropFixed(i);
        }
    // 2. moving bodies push dormant neighbours into motion just before contact, so momentum transfers naturally
    const e = [0, 0, 0];
    for (let q = this.awake.length - 1; q >= 0 && this.awake.length < this.maxAwake; q--) {
      const i = this.awake[q],
        b = this.body.get(i),
        v = b.linvel(),
        s = Math.hypot(v.x, v.y, v.z);
      if (s < 0.7) continue;
      const m = b.mass(),
        k = i * 3;
      this.aabb(i, e);
      const lx = v.x * dt * 2,
        ly = v.y * dt * 2,
        lz = v.z * dt * 2;
      this.query(
        this.pos[k] + lx / 2,
        this.pos[k + 1] + ly / 2,
        this.pos[k + 2] + lz / 2,
        e[0] + Math.abs(lx) / 2,
        e[1] + Math.abs(ly) / 2,
        e[2] + Math.abs(lz) / 2,
        (j) => {
          if (j === i || this.st[j] !== DORMANT || this.anch[j]) return;
          const dy = this.pos[j * 3 + 1] - this.pos[k + 1];
          if (dy < -e[1] * 0.6 && Math.abs(v.y) > Math.hypot(v.x, v.z)) {
            if (m * s * s < this.mass(j) * 9) return;
          }
          if (m * s > this.mass(j) * 0.55 && this.awake.length < this.maxAwake) this.wake(j);
        },
      );
    }
    // 3. support loss propagates upward
    let budget = 28;
    for (let q = 0; q < this.queue.length; q += 2)
      if (this.queue[q + 1] <= now) {
        const i = this.queue[q];
        this.queue.splice(q, 2);
        q -= 2;
        if (this.st[i] !== GONE) this.above(i);
      }
    if (this.pendingWake.length) {
      const later = [];
      const pw = this.pendingWake;
      this.pendingWake = [];
      for (let q = 0; q < pw.length; q += 2) {
        const j = pw[q];
        if (this.st[j] !== DORMANT || this.anch[j]) continue;
        if (pw[q + 1] > now || budget <= 0 || this.awake.length >= this.maxAwake) {
          later.push(j, pw[q + 1]);
          continue;
        }
        if (!this.supported(j)) {
          budget--;
          this.wake(j);
        }
      }
      this.pendingWake.push(...later);
    }
  }
  sync(dt) {
    // after the physics step: copy transforms, put settled bodies back to sleep
    for (let q = this.awake.length - 1; q >= 0; q--) {
      const i = this.awake[q],
        b = this.body.get(i),
        p = b.translation(),
        r = b.rotation(),
        k = i * 3,
        w = i * 4;
      const moved = Math.abs(p.x - this.pos[k]) + Math.abs(p.y - this.pos[k + 1]) + Math.abs(p.z - this.pos[k + 2]) > 1e-4;
      if (moved || !b.isSleeping()) {
        this.gridRemove(i);
        this.pos[k] = p.x;
        this.pos[k + 1] = p.y;
        this.pos[k + 2] = p.z;
        this.rot[w] = r.x;
        this.rot[w + 1] = r.y;
        this.rot[w + 2] = r.z;
        this.rot[w + 3] = r.w;
        if (p.y < -3) {
          this.remove(i);
          continue;
        }
        this.gridAdd(i);
        this.write(i);
      }
      const v = b.linvel(),
        a = b.angvel(),
        slow = v.x * v.x + v.y * v.y + v.z * v.z < 0.004 && a.x * a.x + a.y * a.y + a.z * a.z < 0.02;
      b.idle = slow ? (b.idle || 0) + dt : 0;
      const crowd = this.awake.length > this.maxAwake * 0.8;
      if (i !== this.held && !b.keep && (b.isSleeping() || b.idle > (crowd ? 0.25 : 0.9))) this.sleep(i);
    }
  }
  flush() {
    for (const m of this.meshes) m.flush();
  }

  // ray vs oriented boxes through the grid
  raycast(ox, oy, oz, dx, dy, dz, max, skip = -1) {
    let best = max,
      hit = -1,
      N = null;
    const s = (this.sid2 = (this.sid2 || 0) + 1);
    this.stamp2 = this.stamp2 || new Uint32Array(this.cap);
    let cx = Math.floor(ox - W.x0),
      cy = Math.floor(oy),
      cz = Math.floor(oz - W.z0);
    const sx = Math.sign(dx),
      sy = Math.sign(dy),
      sz = Math.sign(dz),
      ix = 1 / (dx || 1e-9),
      iy = 1 / (dy || 1e-9),
      iz = 1 / (dz || 1e-9);
    let tx = ((sx > 0 ? cx + 1 : cx) + W.x0 - ox) * ix,
      ty = ((sy > 0 ? cy + 1 : cy) - oy) * iy,
      tz = ((sz > 0 ? cz + 1 : cz) + W.z0 - oz) * iz,
      t = 0;
    const o = [0, 0, 0],
      d = [0, 0, 0];
    for (let g = 0; g < 200 && t < best; g++) {
      if (cx >= 0 && cy >= 0 && cz >= 0 && cx < GX && cy < GY && cz < GZ)
        for (const i of this.cells[cx + GX * (cy + GY * cz)]) {
          if (this.stamp2[i] === s || i === skip) continue;
          this.stamp2[i] = s;
          const k = i * 3,
            r = i * 4;
          qrot(-this.rot[r], -this.rot[r + 1], -this.rot[r + 2], this.rot[r + 3], ox - this.pos[k], oy - this.pos[k + 1], oz - this.pos[k + 2], o);
          qrot(-this.rot[r], -this.rot[r + 1], -this.rot[r + 2], this.rot[r + 3], dx, dy, dz, d);
          let a = 0,
            b = best,
            ax = 0,
            sg = 1;
          for (let q = 0; q < 3 && a <= b; q++) {
            const inv = 1 / (d[q] || 1e-9);
            let u = (-this.half[k + q] - o[q]) * inv,
              v = (this.half[k + q] - o[q]) * inv,
              f = -1;
            if (u > v) {
              const w = u;
              u = v;
              v = w;
              f = 1;
            }
            if (u > a) {
              a = u;
              ax = q;
              sg = f;
            }
            if (v < b) b = v;
          }
          if (a <= b && a > 1e-4 && a < best) {
            best = a;
            hit = i;
            N = [ax, sg];
          }
        }
      if (tx < ty && tx < tz) {
        t = tx;
        tx += Math.abs(ix);
        cx += sx;
      } else if (ty < tz) {
        t = ty;
        ty += Math.abs(iy);
        cy += sy;
      } else {
        t = tz;
        tz += Math.abs(iz);
        cz += sz;
      }
    }
    if (hit < 0) {
      if (dy < 0) {
        const f = -oy / dy;
        if (f < max) return { i: -1, t: f, x: ox + dx * f, y: 0, z: oz + dz * f, n: [0, 1, 0] };
      }
      return null;
    }
    const r = hit * 4,
      n = [0, 0, 0];
    n[N[0]] = N[1];
    qrot(this.rot[r], this.rot[r + 1], this.rot[r + 2], this.rot[r + 3], n[0], n[1], n[2], n);
    if (dy < 0 && -oy / dy < best) {
      const f = -oy / dy;
      return { i: -1, t: f, x: ox + dx * f, y: 0, z: oz + dz * f, n: [0, 1, 0] };
    }
    return { i: hit, t: best, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best, n };
  }
}
class InstMesh {
  // one draw call's worth of instances
  constructor(arch, cap) {
    this.arch = arch;
    this.cap = cap;
    this.count = 0;
    this.A = new Float32Array(cap * 4);
    this.Q = new Float32Array(cap * 4);
    this.D = new Float32Array(cap * 4);
    this.S = new Uint8Array(cap * 4);
    this.lo = 1e9;
    this.hi = -1;
    this.slo = 1e9;
    this.shi = -1;
    const mk = (a, n) => {
      const b = new THREE.InstancedBufferAttribute(a, 4, n);
      b.setUsage(THREE.DynamicDrawUsage);
      return b;
    };
    this.at = { iA: mk(this.A, false), iQ: mk(this.Q, false), iD: mk(this.D, false), iS: mk(this.S, true) };
    this.near = this.inst(arch.near);
    this.far = arch.far === arch.near ? this.near : this.inst(arch.far);
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.box = new THREE.Box3();
  }
  inst(src) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = src.index;
    for (const k of ['position', 'normal', 'uv', 'bev', 'col', 'mr']) g.setAttribute(k, src.getAttribute(k));
    for (const k in this.at) g.setAttribute(k, this.at[k]);
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return g;
  }
  dirty(s) {
    if (s < this.lo) this.lo = s;
    if (s > this.hi) this.hi = s;
  }
  sdirty(s) {
    if (s < this.slo) this.slo = s;
    if (s > this.shi) this.shi = s;
  }
  fit(items) {
    const b = this.box.makeEmpty(),
      v = new THREE.Vector3();
    for (let s = 0; s < this.count; s++) {
      const r = Math.hypot(this.D[s * 4], this.D[s * 4 + 1], this.D[s * 4 + 2]);
      v.set(this.A[s * 4], this.A[s * 4 + 1], this.A[s * 4 + 2]);
      b.expandByPoint(v.clone().addScalar(r));
      b.expandByPoint(v.addScalar(-r));
    }
    b.getBoundingSphere(this.sphere);
  }
  flush() {
    this.near.instanceCount = this.far.instanceCount = this.count;
    if (this.hi >= 0) {
      for (const k of ['iA', 'iQ', 'iD']) {
        const a = this.at[k];
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4);
        a.needsUpdate = true;
      }
      this.lo = 1e9;
      this.hi = -1;
    }
    if (this.shi >= 0) {
      const a = this.at.iS;
      a.clearUpdateRanges();
      a.addUpdateRange(this.slo * 4, (this.shi - this.slo + 1) * 4);
      a.needsUpdate = true;
      this.slo = 1e9;
      this.shi = -1;
    }
  }
}
