// Trains: consists, kinematics, doors, and the loop you travel if you stay aboard.
import * as THREE from '../vendor/three.module.min.js';
export const CARL = 15.65, MOD = 22.86, DOORS = [-5.05, 0, 5.05];
const STATION = 80.01, VMAX = 13.2, ACC = 1.05, BRK = 1.12;
// id, line, zone, track offset, direction of travel along the zone axis, stock, destination sign chunk, side of the platform in car space
export const TRACKS = [
  { id: 'u2', line: '2', zone: 'S', off: 1.95, dir: 1, kind: 'B', sign: 's2u', front: 'front2', side: 1, plat: 'up', gap: [80, 130], first: 0, dest: '241 St' },
  { id: 'u1', line: '1', zone: 'S', off: 12.05, dir: 1, kind: 'A', sign: 's1u', side: -1, plat: 'up', gap: [55, 105], first: 6, dest: 'Van Cortlandt' },
  { id: 'd1', line: '1', zone: 'S', off: -12.05, dir: -1, kind: 'A', sign: 's1d', side: -1, plat: 'dn', gap: [60, 110], first: 48, dest: 'South Ferry' },
  { id: 'd2', line: '2', zone: 'S', off: -1.95, dir: -1, kind: 'B', sign: 's2d', front: 'front2', side: 1, plat: 'dn', gap: [80, 140], first: 78, dest: 'Flatbush Av' },
  { id: 'q7', line: '7', zone: 'F', off: -5.53, dir: 1, kind: 'B', sign: 's7q', front: 'front7', side: -1, plat: '7', gap: [45, 90], first: 20, dest: 'Flushing' },
  { id: 'h7', line: '7', zone: 'F', off: 5.53, dir: -1, kind: 'B', sign: 's7h', front: 'front7', side: -1, plat: '7', gap: [45, 95], first: 62, dest: '34 St-Hudson Yds' },
];
const SLOT = { A: { S: [0, 0] }, Bm: { 1: [1, 1], '-1': [3, 3] }, Bc: { 1: [2, 4], '-1': [4, 2] } };
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), rnd = (a, b) => a + Math.random() * (b - a);

export class Train {
  constructor(T, cars, mk, scene, ev) {
    Object.assign(this, { T, ev, s: -9999, v: 0, a: 0, open: 0, state: 'gone', wait: T.first, t: 0, ride: 0, brake: 0 }); const g = this.group = new THREE.Group(); scene.add(g); g.visible = false;
    g.rotation.y = T.zone === 'S' ? (T.dir > 0 ? 0 : Math.PI) : (T.dir > 0 ? -Math.PI / 2 : Math.PI / 2); g.position.y = T.zone === 'F' ? -9.10 : 0;
    this.door = { f: { value: new THREE.Vector4() }, r: { value: new THREE.Vector4() } }; this.inl = { value: 1 }; this.n = 10; this.cars = [];
    for (let k = 0; k < this.n; k++) {
      const type = T.kind === 'A' ? 'A' : k === 0 || k === this.n - 1 ? 'Bc' : 'Bm', rot = type === 'Bc' && k > 0, role = k === 0 ? 'front' : k === this.n - 1 ? 'rear' : 'mid', c = new THREE.Group();
      c.position.x = (4.5 - k) * CARL; if (rot) c.rotation.y = Math.PI; const slot = type === 'A' ? 0 : SLOT[type][T.side][rot ? 1 : 0];
      const lamp = role === 'front' ? [1, 0, 0, 0] : role === 'rear' ? (rot ? [0, 1, 0, 0] : [0, 0, 0, 1]) : [0, 0, 0, 0];
      for (const ch of cars[type]) {
        if (!['body', 'glass', 'dec', T.sign].includes(ch.n) && !(ch.n === T.front && role !== 'mid')) continue;
        const kind = ch.n === 'glass' ? 'glass' : ch.n === 'dec' ? 'dec' : 'body', m = new THREE.Mesh(ch.geo, mk(kind, `${T.id}|${role}|${rot}|${type}|${ch.n}`, { uQ: { value: new THREE.Vector4(...ch.c, ch.s) }, uUv: { value: new THREE.Vector3(1 / ch.u, 0, 0) }, uSlot: { value: slot }, uDoor: rot ? this.door.r : this.door.f, uLamp: { value: new THREE.Vector4(...lamp) }, uIn: this.inl, uCarProbe: { value: type === 'A' ? 0 : 1 }, uCarInv: { value: new THREE.Matrix4().makeRotationY(-(g.rotation.y + (rot ? Math.PI : 0))) } }));
        m.position.set(...ch.c); m.scale.setScalar(ch.s); m.updateMatrix(); m.matrixAutoUpdate = false; m.layers.set(kind === 'body' ? 0 : kind === 'dec' ? 1 : 2); if (kind !== 'body') m.renderOrder = kind === 'dec' ? 3 : 4; c.add(m);
      }
      g.add(c); this.cars.push(c);
    }
    this.place();
  }
  get axis() { return this.s * this.T.dir; }
  place() { const { T, group: g } = this; if (T.zone === 'S') g.position.set(this.axis, 0, T.off); else g.position.set(T.off, -9.10, this.axis); const o = ease(this.open), p = T.side > 0 ? [o, 0] : [0, o]; this.door.f.value.set(p[0], p[1], 0, 0); this.door.r.value.set(p[1], p[0], 0, 0); g.visible = this.state !== 'gone'; }
  extent(out, i) { const c = this.axis; if (this.state === 'gone') { out[i] = out[i + 1] = 1e4; } else { out[i] = c - 78.2; out[i + 1] = c + 78.2; } }
  standing() { this.state = 'dwell'; this.s = 0; this.v = 0; this.open = 1; this.t = 9; this.dwell = 21; this.said = 0; this.flags = { op: 1, ann: 1 }; }
  start() { this.state = 'in'; this.s = -310; this.v = VMAX; this.t = 0; this.brake = 0; this.flags = {}; this.ev('approach', this); }
  eta() { if (this.state === 'in') return Math.max(0, (-this.s - 78) / VMAX + 6); if (this.state === 'gone') return this.wait + 28; if (this.state === 'dwell') return 0; return 1e3; }
  update(dt, rider) {
    const st = this.state, f = this.flags; this.t += dt; this.brake = Math.max(0, this.brake - dt * 2);
    if (st === 'gone') { this.wait -= dt; if (this.wait <= 0) this.start(); }
    else if (st === 'in') {
      const d = -this.s, vt = Math.min(VMAX, Math.sqrt(Math.max(0, 2 * BRK * Math.max(d - .02, 0)))); const v0 = this.v; this.v = vt < this.v ? vt : Math.min(vt, this.v + ACC * dt); if (d < 1.2) this.v = Math.max(this.v, .12); this.a = (this.v - v0) / Math.max(dt, 1e-3);
      if (vt < VMAX) { this.brake = 1; if (!f.br) { f.br = 1; this.ev('brake', this); } }
      if (d < 34 && !f.sq) { f.sq = 1; this.ev('squeal', this); }
      this.s += this.v * dt; if (this.s >= -.02) { this.s = 0; this.v = 0; this.a = 0; this.state = 'dwell'; this.t = 0; this.dwell = rnd(24, 34); this.flags = {}; this.ev('stop', this); }
    } else if (st === 'dwell') {
      const T = this.dwell, t = this.t; if (t > .9 && !f.op) { f.op = 1; this.ev('open', this); } if (t > 2.6 && !f.ann) { f.ann = 1; this.ev('here', this); }
      if (t > T - 7.4 && !f.sc) { f.sc = 1; this.ev('standclear', this); } if (t > T - 4.0 && !f.ch) { f.ch = 1; this.ev('chime', this); } if (t > T - 3.1 && !f.cl) { f.cl = 1; this.ev('close', this); }
      this.open = f.cl ? 1 - (t - (T - 3.1)) / 1.7 : f.op ? (t - .9) / 1.5 : 0; this.open = Math.min(1, Math.max(0, this.open));
      if (t > T) { this.open = 0; this.state = 'out'; this.t = 0; this.flags = {}; this.ride = rider ? 1 : 0; this.rt = 0; this.ev('depart', this); }
    } else if (st === 'out') {
      this.a = this.v < VMAX ? ACC * Math.min(1, this.t / 1.2) : 0; this.v = Math.min(VMAX, this.v + this.a * dt); this.s += this.v * dt;
      if (this.ride) {                                                                  // aboard: run through tunnel, then come back round to Times Sq
        const p = this.s + rider; this.rt += dt; if (!f.nx && this.rt > 11) { f.nx = 1; this.ev('next', this); }
        if (p > STATION + 92) { if (this.rt > 34) { const k = Math.round((this.s + 330) / MOD); this.s -= k * MOD; this.state = 'in'; this.flags = {}; this.t = 0; this.brake = 0; } else this.s -= MOD; this.ev('jump', this); }
      } else if (this.s > 260) { this.state = 'gone'; this.wait = rnd(...this.T.gap); this.v = 0; this.ev('gone', this); }
    }
    this.place();
  }
  // world -> train-local (x forward along the train, z right)
  toLocal(p) { const T = this.T; if (T.zone === 'S') return [(p.x - this.axis) * T.dir, (p.z - T.off) * T.dir]; return T.dir > 0 ? [p.z - this.axis, -(p.x - T.off)] : [-(p.z - this.axis), p.x - T.off]; }
  toWorld(lx, lz, o) { const T = this.T; if (T.zone === 'S') { o.x = this.axis + lx * T.dir; o.z = T.off + lz * T.dir; } else if (T.dir > 0) { o.z = this.axis + lx; o.x = T.off - lz; } else { o.z = this.axis - lx; o.x = T.off + lz; } o.y = (T.zone === 'F' ? -9.10 : 0) + .02; return o; }
  // brushing the edge of an open doorway slides you into it
  assist(lx, lz, dt) { if (this.state !== 'dwell' || this.open < .8 || lz * this.T.side < .7) return 0; const k = Math.round(4.5 - lx / CARL), u = lx - (4.5 - k) * CARL; for (const d of DOORS) { const e = u - d, a = Math.abs(e); if (a > .38 && a < .95) return -Math.sign(e) * Math.min(a - .36, 1.1 * dt); } return 0; }
  walk(lx, lz) {
    const k = Math.round(4.5 - lx / CARL); if (k < 0 || k > 9) return false; const u = lx - (4.5 - k) * CARL, A_ = this.T.kind === 'A', az = Math.abs(lz), fr = A_ || k === 0 ? 5.98 : 7.32, re = A_ || k === 9 ? 5.98 : 7.32;
    if (u > fr || u < -re) return false; for (const x of A_ ? [-5.05, -2.5, 0, 2.5, 5.05] : DOORS) if (Math.hypot(u - x, lz) < .2) return false;
    if (az <= .50) return true; for (const d of DOORS) { if (Math.abs(u - d) < .62 && az < 1.0) return true; if (Math.abs(u - d) < .44 && az < 1.52 && this.open > .8 && this.state === 'dwell' && lz * this.T.side > 0) return true; } return false;
  }
}
