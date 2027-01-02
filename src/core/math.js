// Small, allocation-light maths used everywhere. No DOM, so it runs in Node tests.

export const U = 0.6;    // the lattice. Every dimension in the facility is a multiple of it.
export const SH = 0.3;   // half of every wall. Two rooms meet back to back: 0.6 m.

export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export function hash(...v) {
  let h = 0x9e3779b9;
  for (let x of v) {
    if (typeof x === 'string') { let s = 7; for (let i = 0; i < x.length; i++) s = Math.imul(s ^ x.charCodeAt(i), 0x01000193); x = s; }
    h ^= x | 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

export class RNG {
  constructor(seed) { this.s = seed >>> 0; }
  f() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  r(a, b) { return a + (b - a) * this.f(); }
  i(a, b) { return a + Math.floor(this.f() * (b - a + 1)); }
  chance(p) { return this.f() < p; }
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  // weighted pick from {key: weight}
  w(o) {
    let t = 0; for (const k in o) t += Math.max(0, o[k]);
    let x = this.f() * t, last = null;
    for (const k in o) { if (o[k] <= 0) continue; last = k; if ((x -= o[k]) < 0) return k; }
    return last;
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.i(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}

// ---- 4x4 matrices, column-major ------------------------------------------------
export function mul(o, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
  }
  return o;
}
export const ident = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function perspective(o, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  o.fill(0);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far);
  return o;
}

// view matrix from position, yaw (0 looks down -Z, positive turns right), pitch, roll
export function viewMatrix(o, p, yaw, pitch, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // forward = (sy*cp, sp, -cy*cp), right = (cy,0,sy)
  let rx = cy, ry = 0, rz = sy;
  const fx = sy * cp, fy = sp, fz = -cy * cp;
  let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const a = rx * c + ux * s, b = ry * c + uy * s, d = rz * c + uz * s;
    ux = ux * c - rx * s; uy = uy * c - ry * s; uz = uz * c - rz * s; rx = a; ry = b; rz = d;
  }
  o[0] = rx; o[4] = ry; o[8] = rz; o[12] = -(rx * p[0] + ry * p[1] + rz * p[2]);
  o[1] = ux; o[5] = uy; o[9] = uz; o[13] = -(ux * p[0] + uy * p[1] + uz * p[2]);
  o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * p[0] + fy * p[1] + fz * p[2];
  o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1;
  return o;
}

// ---- rigid transforms limited to yaw + translation --------------------------------
// x' = c*x + s*z + tx ; y' = y + ty ; z' = -s*x + c*z + tz
export const XID = { c: 1, s: 0, x: 0, y: 0, z: 0 };
export const xmul = (a, b) => ({
  c: a.c * b.c - a.s * b.s, s: a.c * b.s + a.s * b.c,
  x: a.c * b.x + a.s * b.z + a.x, y: a.y + b.y, z: -a.s * b.x + a.c * b.z + a.z,
});
export const xinv = a => ({ c: a.c, s: -a.s, x: -(a.c * a.x - a.s * a.z), y: -a.y, z: -(a.s * a.x + a.c * a.z) });
export const xpt = (a, p) => [a.c * p[0] + a.s * p[2] + a.x, p[1] + a.y, -a.s * p[0] + a.c * p[2] + a.z];
export const xdir = (a, p) => [a.c * p[0] + a.s * p[2], p[1], -a.s * p[0] + a.c * p[2]];
export function xmat(o, a) {
  o[0] = a.c; o[1] = 0; o[2] = -a.s; o[3] = 0;
  o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0;
  o[8] = a.s; o[9] = 0; o[10] = a.c; o[11] = 0;
  o[12] = a.x; o[13] = a.y; o[14] = a.z; o[15] = 1;
  return o;
}
// yaw (our convention) change caused by a transform: a direction with yaw y becomes yaw y + xyaw
export const xyaw = a => Math.atan2(-a.s, a.c);

// Outward normals of the four sides: -Z, +X, +Z, -X
export const SN = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Portal plane centre in room-local metres
export function portCentre(room, p) {
  const W = room.w * U, D = room.d * U;
  return p.side === 0 ? [p.c, p.sill, 0] : p.side === 1 ? [W, p.sill, p.c] : p.side === 2 ? [p.c, p.sill, D] : [0, p.sill, p.c];
}
// Transform taking room B's local space into room A's, joined through pa (in A) and pb (in B).
export function portalXform(A, pa, B, pb) {
  const nA = SN[pa.side], nB = SN[pb.side], v = [-nB[0], -nB[1]];
  const c = v[0] * nA[0] + v[1] * nA[1], s = v[1] * nA[0] - v[0] * nA[1];
  const a = portCentre(A, pa), b = portCentre(B, pb);
  return { c, s, x: a[0] - (c * b[0] + s * b[2]), y: a[1] - b[1], z: a[2] - (-s * b[0] + c * b[2]) };
}

// Quarter turn (-Z -> +X -> +Z -> -X) of a position on the wall of a w x d footprint.
export const turnPort = (side, c, w, d) => ({ side: (side + 1) & 3, c: side & 1 ? d - c : c });
