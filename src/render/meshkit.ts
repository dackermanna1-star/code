import * as THREE from 'three';

/** Texture array layers, in the order written by tools/fetch_textures.py */
export const LAY = {
  brickRed: 0, brickOrange: 1, brickDark: 2, brickTan: 3, brickPaint: 4, concrete: 5, concreteStain: 6, concreteDirty: 7, plaster: 8, asphaltCrack: 9,
  asphalt: 10, asphaltNew: 11, sidewalk: 12, concreteFloor: 13, grass: 14, dryGrass: 15, gravel: 16, corrugated: 17, corrugatedOld: 18, siding: 19,
  rust: 20, roofTar: 21, shingle: 22, wood: 23, container: 24, tile: 25, shutter: 26, cobble: 27, leather: 28, carpet: 29,
} as const;

export interface Mat { l: number; r?: number; m?: number; e?: number; c?: number | [number, number, number] }
const col = new THREE.Color();
class F32 {
  a: Float32Array; n = 0; constructor(c = 4096) { this.a = new Float32Array(c); }
  push(...v: number[]) { if (this.n + v.length > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + v.length)); b.set(this.a); this.a = b; } for (const x of v) this.a[this.n++] = x; }
  out() { return this.a.slice(0, this.n); }
}
/** Accumulates static geometry in the world-material vertex layout. Colours are stored sqrt-encoded in 8 bits. */
export class Geo {
  p = new F32(); nn = new F32(); uv = new F32(); c = new F32(); m = new F32(); idx: number[] = []; v = 0;
  /** current material: aMat + tint */
  mat: [number, number, number, number] = [5, 1, 0, 0]; tint: [number, number, number, number] = [0.8, 0.8, 0.8, 0];
  /** optional transform applied to positions/normals */
  private cy = 1; private sy = 0; private ox = 0; private oy = 0; private oz = 0;
  xf(x = 0, y = 0, z = 0, yaw = 0) { this.ox = x; this.oy = y; this.oz = z; this.cy = Math.cos(yaw); this.sy = Math.sin(yaw); return this; }
  use(m: Mat) {
    this.mat = [m.l, m.r ?? 1, m.m ?? 0, m.e ?? 0];
    if (m.c !== undefined) { if (Array.isArray(m.c)) this.tint = [m.c[0], m.c[1], m.c[2], 0]; else { col.set(m.c); this.tint = [col.r, col.g, col.b, 0]; } } else this.tint = [0.6, 0.6, 0.6, 0];
    return this;
  }
  facade(style: number, seed: number, w: number, h: number, tint: [number, number, number], store = false) { this.mat = [100 + style, seed, w, h]; this.tint = [...tint, store ? 1 : 0]; return this; }
  sign(emis: number, matte = 0, cut = 0) { this.mat = [200, emis, matte ? 0 : 1, cut]; this.tint = [1, 1, 1, 0]; return this; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) {
    this.p.push(x * this.cy + z * this.sy + this.ox, y + this.oy, -x * this.sy + z * this.cy + this.oz);
    this.nn.push(nx * this.cy + nz * this.sy, ny, -nx * this.sy + nz * this.cy); this.uv.push(u, v);
    this.c.push(Math.sqrt(this.tint[0]), Math.sqrt(this.tint[1]), Math.sqrt(this.tint[2]), this.tint[3]); this.m.push(...this.mat);
    return this.v++;
  }
  /** a,b,c,d counter-clockwise seen from the normal side; uv rect from (u0,v0) at a to (u1,v1) at c. */
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], u0: number, v0: number, u1: number, v1: number) {
    const i = this.vert(a[0], a[1], a[2], n[0], n[1], n[2], u0, v0); this.vert(b[0], b[1], b[2], n[0], n[1], n[2], u1, v0); this.vert(c[0], c[1], c[2], n[0], n[1], n[2], u1, v1); this.vert(d[0], d[1], d[2], n[0], n[1], n[2], u0, v1);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Vertical wall face. side: 0 N(-z) 1 E(+x) 2 S(+z) 3 W(-x). u runs left to right seen from outside. */
  wall(side: number, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, v0 = 0, u0 = 0) {
    const h = y1 - y0;
    if (side === 2) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], u0, v0, u0 + x1 - x0, v0 + h);
    else if (side === 0) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], u0, v0, u0 + x1 - x0, v0 + h);
    else if (side === 1) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], u0, v0, u0 + z1 - z0, v0 + h);
    else this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], u0, v0, u0 + z1 - z0, v0 + h);
  }
  top(x0: number, x1: number, z0: number, z1: number, y: number) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], x0, z1, x1, z0); }
  bottom(x0: number, x1: number, z0: number, z1: number, y: number) { this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], x0, z0, x1, z1); }
  /** Axis-aligned box in local space. faces mask: 1N 2E 4S 8W 16top 32bottom */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, faces = 31) {
    if (faces & 1) this.wall(0, x0, x1, z0, z1, y0, y1, y0); if (faces & 2) this.wall(1, x0, x1, z0, z1, y0, y1, y0); if (faces & 4) this.wall(2, x0, x1, z0, z1, y0, y1, y0); if (faces & 8) this.wall(3, x0, x1, z0, z1, y0, y1, y0);
    if (faces & 16) this.top(x0, x1, z0, z1, y1); if (faces & 32) this.bottom(x0, x1, z0, z1, y0);
  }
  cbox(x: number, y: number, z: number, w: number, h: number, d: number, faces = 63) { this.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, faces); }
  /** Beam between two points with square section. */
  beam(a: number[], b: number[], t: number, t2 = t) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, f = [dx / L, dy / L, dz / L];
    let s = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [f[2], 0, -f[0]]; const sl = Math.hypot(s[0], s[1], s[2]); s = s.map(q => q / sl);
    const u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    const P = (e: number[], i: number, j: number) => [e[0] + s[0] * i * t / 2 + u[0] * j * t2 / 2, e[1] + s[1] * i * t / 2 + u[1] * j * t2 / 2, e[2] + s[2] * i * t / 2 + u[2] * j * t2 / 2];
    const F = (i1: number, j1: number, i2: number, j2: number, n: number[]) => this.quad(P(a, i1, j1), P(a, i2, j2), P(b, i2, j2), P(b, i1, j1), n, 0, 0, t, L);
    F(1, -1, 1, 1, s); F(-1, 1, -1, -1, s.map(q => -q)); F(1, 1, -1, 1, u); F(-1, -1, 1, -1, u.map(q => -q));
  }
  /** Vertical-axis cylinder/cone frustum. */
  cyl(x: number, y0: number, y1: number, z: number, r0: number, r1: number, seg = 10, caps = 1) {
    const base = this.v, sl = (r0 - r1) / (y1 - y0 || 1);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, sl), u = (i / seg) * 6.283 * Math.max(r0, r1); this.vert(x + s * r0, y0, z + c * r0, s / l, sl / l, c / l, u, 0); this.vert(x + s * r1, y1, z + c * r1, s / l, sl / l, c / l, u, y1 - y0); }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; this.idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    for (const [on, y, r, n] of [[caps & 1, y1, r1, 1], [caps & 2, y0, r0, -1]] as const) if (on) { const c = this.vert(x, y, z, 0, n, 0, 0, 0); for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; this.vert(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0, n, 0, Math.sin(a) * r, Math.cos(a) * r); } for (let i = 0; i < seg; i++) n > 0 ? this.idx.push(c, c + 1 + i, c + 2 + i) : this.idx.push(c, c + 2 + i, c + 1 + i); }
  }
  /** Surface of revolution about Y through [radius, y] points. */
  lathe(x: number, y: number, z: number, pts: [number, number][], seg = 12) {
    const base = this.v, n = pts.length;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); for (let k = 0; k < n; k++) { const p = pts[Math.max(0, k - 1)], q = pts[Math.min(n - 1, k + 1)], dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1; this.vert(x + s * pts[k][0], y + pts[k][1], z + c * pts[k][0], (s * dy) / l, -dr / l, (c * dy) / l, (i / seg) * 6.283 * pts[k][0], pts[k][1]); } }
    for (let i = 0; i < seg; i++) for (let k = 0; k < n - 1; k++) { const a = base + i * n + k, b = a + n; this.idx.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  get empty() { return this.v === 0; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.out(), 3));
    const n = this.nn.out(), n8 = new Int8Array(this.v * 4); for (let i = 0; i < this.v; i++) for (let k = 0; k < 3; k++) n8[i * 4 + k] = Math.round(n[i * 3 + k] * 127);
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n8, 4), 3, 0, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.out(), 2));
    const c = this.c.out(), c8 = new Uint8Array(c.length); for (let i = 0; i < c.length; i++) c8[i] = Math.max(0, Math.min(255, Math.round(c[i] * 255)));
    g.setAttribute('aCol', new THREE.BufferAttribute(c8, 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.m.out(), 4));
    g.setIndex(this.v > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
/** Same idea for the ground material (type, half-width, length, layer). */
export class RoadGeo {
  p = new F32(); nn = new F32(); uv = new F32(); m = new F32(); idx: number[] = []; v = 0; info: [number, number, number, number] = [0, 0, 0, 0];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) { this.p.push(x, y, z); this.nn.push(nx, ny, nz); this.uv.push(u, v); this.m.push(...this.info); return this.v++; }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.out(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nn.out(), 3)); g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.out(), 2)); g.setAttribute('aRoad', new THREE.BufferAttribute(this.m.out(), 4));
    g.setIndex(this.v > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1)); g.computeBoundingSphere(); return g;
  }
}
