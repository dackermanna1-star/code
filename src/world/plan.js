// Drawing board for levels with a proper floor plan: rooms, corridors, doors in known walls, and a frame
// of reference per wall, so that furniture is placed the same way round whichever side the door is on.
import { OPEN, WALL, DOOR, ARCH, T } from './level.js';

const PI = Math.PI, YAW = [0, PI, PI / 2, -PI / 2]; // sides: 0 wall at z0 (the room lies towards +z), 1 at z1, 2 at x0, 3 at x1
export class Plan {
  constructor(L) { this.L = L; this.R = L.R; this.rooms = []; this.halls = []; this.floor = 0; }
  span(r, s) { return s < 2 ? r.x1 - r.x0 : r.z1 - r.z0; }
  // the k-th wall edge of side s, counted along the frame's u axis
  edge(r, s, k) { return s === 0 ? [0, r.x0 + k, r.z0] : s === 1 ? [0, r.x1 - 1 - k, r.z1] : s === 2 ? [1, r.x0, r.z1 - 1 - k] : [1, r.x1, r.z0 + k]; }
  get(e) { const L = this.L; return e[0] ? L.ev[L.vi(e[1], e[2])] : L.eh[L.hi(e[1], e[2])]; }
  set(e, t) { const L = this.L; if (e[0]) L.ev[L.vi(e[1], e[2])] = t; else L.eh[L.hi(e[1], e[2])] = t; }
  // cell on the far side of an edge
  beyond(r, s, k) { const c = s === 0 ? [r.x0 + k, r.z0 - 1] : s === 1 ? [r.x1 - 1 - k, r.z1] : s === 2 ? [r.x0 - 1, r.z1 - 1 - k] : [r.x1, r.z0 + k]; return c[0] < 0 || c[1] < 0 || c[0] >= this.L.nx || c[1] >= this.L.nz ? -1 : this.L.ci(...c); }
  room(x0, z0, x1, z1, kind, o = {}) {
    const L = this.L, r = { x0, z0, x1, z1, w: x1 - x0, h: z1 - z0, kind, mood: 'lit', id: this.rooms.length + this.halls.length + 1, ...o }; this.rooms.push(r); for (let s = 0; s < 4; s++) for (let k = 0; k < this.span(r, s); k++) { const e = this.edge(r, s, k); if (this.get(e) === OPEN) this.set(e, WALL); } this.fill(r, (c) => { L.zone[c] = r.id & 255; }); return r;
  }
  hall(x0, z0, x1, z1, o = {}) { const L = this.L, r = { x0, z0, x1, z1, w: x1 - x0, h: z1 - z0, kind: 'hall', mood: 'lit', id: this.rooms.length + this.halls.length + 1, ...o }; this.halls.push(r); this.fill(r, (c) => { L.zone[c] = r.id & 255; }); return r; }
  fill(r, fn) { for (let i = r.x0; i < r.x1; i++) for (let j = r.z0; j < r.z1; j++) fn(this.L.ci(i, j)); }
  // an opening in side s at cell k; spec as in Level.opening
  door(r, s, k, spec = null, type = DOOR) { const n = (spec && spec.span) || 1, L = this.L; for (let q = 0; q < n; q++) { const e = this.edge(r, s, k + q); this.set(e, type); if (spec) L.spec.set((e[0] ? 'v' : 'h') + e[1] + ',' + e[2], spec); } return spec; }
  arch(r, s, k, spec) { return this.door(r, s, k, spec, ARCH); }
  solidWall(r, s, k, n = 1) { for (let q = 0; q < n; q++) { if (k + q < 0 || k + q >= this.span(r, s) || this.get(this.edge(r, s, k + q)) !== WALL) return false; } return true; }
  // which sign of the opening angle swings a leaf in side s into the room, for a hinge at the low (1) or high (-1) coordinate
  into(s, hinge) { return s === 0 || s === 3 ? -hinge : hinge; }
  // hinge on the side of the door that has the smaller (near = true) u
  hinge(s, near) { return (s === 0 || s === 3) === near ? 1 : -1; }
  frame(r, s) { return new Frame(this.L, r, s); }
}
// u along the wall, v into the room, both in metres from the corner; yl = 0 looks away from the wall
export class Frame {
  constructor(L, r, s) {
    const c = L.cs, b = (this.yaw = YAW[s]); this.L = L; this.r = r; this.s = s; this.U = (s < 2 ? r.x1 - r.x0 : r.z1 - r.z0) * c; this.V = (s < 2 ? r.z1 - r.z0 : r.x1 - r.x0) * c; this.flip = false;
    this.ox = (s === 0 || s === 2 ? r.x0 : r.x1) * c; this.oz = (s === 0 || s === 3 ? r.z0 : r.z1) * c; this.ux = Math.round(Math.cos(b)); this.uz = Math.round(-Math.sin(b)); this.vx = Math.round(Math.sin(b)); this.vz = Math.round(Math.cos(b));
  }
  at(u, v) { if (this.flip) u = this.U - u; return [this.ox + this.ux * u + this.vx * v, this.oz + this.uz * u + this.vz * v]; }
  turn(yl) { return this.yaw + (this.flip ? -yl : yl); }
  // axis-aligned box from local coordinates
  aabb(u0, y0, v0, u1, y1, v1) { const a = this.at(u0, v0), b = this.at(u1, v1); return [Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1])]; }
  put(F, type, u, v, yl = 0, o = {}) { const [x, z] = this.at(u, v), d = F.dim(type); if (o.take !== 0) F.take(x, z, o.take || Math.max(d.w, d.d) / 2); return F.put(type, x, z, this.turn(yl), o); }
  // flat on the wall of a side: wall 0 behind the frame, 1 opposite, 2 at u = 0, 3 at u = U
  hang(F, type, wall, a, y, o = {}) { const e = T / 2 + 0.002, d = F.dim(type), q = wall === 0 ? [a, e, 0] : wall === 1 ? [a, this.V - e, PI] : wall === 2 ? [e, a, PI / 2] : [this.U - e, a, -PI / 2], [x, z] = this.at(q[0], q[1]); (F.high || (F.high = [])).push([x, z, d.w / 2]); return F.put(type, x, z, this.turn(q[2]), { y, ...o }); }
  spot(wall, a, off = 0) { const e = T / 2 + off, q = wall === 0 ? [a, e, 0] : wall === 1 ? [a, this.V - e, PI] : wall === 2 ? [e, a, PI / 2] : [this.U - e, a, -PI / 2], [x, z] = this.at(q[0], q[1]), yaw = this.turn(q[2]); return { x, z, yaw, out: [Math.round(Math.sin(yaw)), Math.round(Math.cos(yaw))], along: [Math.round(Math.cos(yaw)), Math.round(-Math.sin(yaw))] }; }
}
// builds with a wall spot {x, z, out, along}: u sideways, d away from the wall
export function onWall(w) { return { box: (u0, u1, y0, y1, d0, d1) => { const X = (u, d) => w.x + w.along[0] * u + w.out[0] * d, Z = (u, d) => w.z + w.along[1] * u + w.out[1] * d, xs = [X(u0, d0), X(u1, d1)], zs = [Z(u0, d0), Z(u1, d1)]; return [Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs)]; }, at: (u, d) => [w.x + w.along[0] * u + w.out[0] * d, w.z + w.along[1] * u + w.out[1] * d] }; }
