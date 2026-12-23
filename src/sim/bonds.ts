import { BOX_FACES, elementCorners, Flag, Shape, type ElementStore } from '../shared/elements';
import { MATERIALS } from '../shared/materials';

/** Contact between two elements found geometrically. */
export interface Contact {
  area: number;
  nx: number;
  ny: number;
  nz: number;
  x: number;
  y: number;
  z: number;
}

const CA = new Float64Array(24),
  CB = new Float64Array(24);
const clipA = new Float64Array(64),
  clipB = new Float64Array(64);

/** World-space face normal (outward) and centre of face f of the box with corners c. */
function face(c: Float64Array, f: number, out: Float64Array): number {
  const q = BOX_FACES[f]!,
    a = q[0]! * 3,
    b = q[1]! * 3,
    d = q[2]! * 3,
    e = q[3]! * 3;
  const ux = c[d]! - c[a]!,
    uy = c[d + 1]! - c[a + 1]!,
    uz = c[d + 2]! - c[a + 2]!,
    vx = c[e]! - c[b]!,
    vy = c[e + 1]! - c[b + 1]!,
    vz = c[e + 2]! - c[b + 2]!;
  let nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-9) return 0;
  nx /= l;
  ny /= l;
  nz /= l;
  out[0] = nx;
  out[1] = ny;
  out[2] = nz;
  out[3] = (c[a]! + c[b]! + c[d]! + c[e]!) / 4;
  out[4] = (c[a + 1]! + c[b + 1]! + c[d + 1]! + c[e + 1]!) / 4;
  out[5] = (c[a + 2]! + c[b + 2]! + c[d + 2]! + c[e + 2]!) / 4;
  return l / 2;
}
const FA = new Float64Array(6),
  FB = new Float64Array(6);

/** Area shared by two faces that lie (almost) in one plane, clipped in the plane of the first. */
function faceOverlap(fa: number, fb: number, out: Contact): number {
  // 2D frame in face A.
  const q = BOX_FACES[fa]!,
    a = q[0]! * 3,
    b = q[1]! * 3;
  let ux = CA[b]! - CA[a]!,
    uy = CA[b + 1]! - CA[a + 1]!,
    uz = CA[b + 2]! - CA[a + 2]!;
  const ul = Math.hypot(ux, uy, uz);
  if (ul < 1e-6) return 0;
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const nx = FA[0]!,
    ny = FA[1]!,
    nz = FA[2]!,
    vx = ny * uz - nz * uy,
    vy = nz * ux - nx * uz,
    vz = nx * uy - ny * ux,
    ox = FA[3]!,
    oy = FA[4]!,
    oz = FA[5]!;
  const PA = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const p = q[k]! * 3,
      dx = CA[p]! - ox,
      dy = CA[p + 1]! - oy,
      dz = CA[p + 2]! - oz;
    PA[k * 2] = dx * ux + dy * uy + dz * uz;
    PA[k * 2 + 1] = dx * vx + dy * vy + dz * vz;
  }
  let n = 4,
    src = clipA,
    dst = clipB;
  const w = BOX_FACES[fb]!;
  // Opposite winding, so reverse it to keep both counter-clockwise.
  for (let k = 0; k < 4; k++) {
    const p = w[3 - k]! * 3,
      dx = CB[p]! - ox,
      dy = CB[p + 1]! - oy,
      dz = CB[p + 2]! - oz;
    src[k * 2] = dx * ux + dy * uy + dz * uz;
    src[k * 2 + 1] = dx * vx + dy * vy + dz * vz;
  }
  for (let e = 0; e < 4 && n > 2; e++) {
    const x0 = PA[e * 2]!,
      y0 = PA[e * 2 + 1]!,
      ex = PA[((e + 1) & 3) * 2]! - x0,
      ey = PA[((e + 1) & 3) * 2 + 1]! - y0;
    let m = 0;
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n,
        ax = src[k * 2]!,
        ay = src[k * 2 + 1]!,
        bx = src[j * 2]!,
        by = src[j * 2 + 1]!,
        da = ex * (ay - y0) - ey * (ax - x0),
        db = ex * (by - y0) - ey * (bx - x0);
      if (da >= 0) {
        dst[m * 2] = ax;
        dst[m * 2 + 1] = ay;
        m++;
      }
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        dst[m * 2] = ax + (bx - ax) * t;
        dst[m * 2 + 1] = ay + (by - ay) * t;
        m++;
      }
    }
    n = m;
    const s = src;
    src = dst;
    dst = s;
  }
  if (n < 3) return 0;
  let A = 0,
    cx = 0,
    cy = 0;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n,
      c = src[k * 2]! * src[j * 2 + 1]! - src[j * 2]! * src[k * 2 + 1]!;
    A += c;
    cx += (src[k * 2]! + src[j * 2]!) * c;
    cy += (src[k * 2 + 1]! + src[j * 2 + 1]!) * c;
  }
  A /= 2;
  if (A < 1e-5) return 0;
  cx /= 6 * A;
  cy /= 6 * A;
  out.area = A;
  out.nx = nx;
  out.ny = ny;
  out.nz = nz;
  out.x = ox + ux * cx + vx * cy;
  out.y = oy + uy * cx + vy * cy;
  out.z = oz + uz * cx + vz * cy;
  return A;
}

/** Separating axis test with a gap allowance; returns the axis of least overlap. */
function nearest(gap: number, axis: Float64Array): boolean {
  let best = 1e9;
  for (let s = 0; s < 2; s++)
    for (let f = 0; f < 6; f++) {
      if (!face(s ? CB : CA, f, FA)) continue;
      const X = FA[0]!,
        Y = FA[1]!,
        Z = FA[2]!,
        self = s ? CB : CA,
        other = s ? CA : CB;
      let hi = -1e9,
        lo = 1e9;
      for (let k = 0; k < 8; k++) {
        hi = Math.max(hi, self[k * 3]! * X + self[k * 3 + 1]! * Y + self[k * 3 + 2]! * Z);
        lo = Math.min(lo, other[k * 3]! * X + other[k * 3 + 1]! * Y + other[k * 3 + 2]! * Z);
      }
      const o = hi - lo;
      if (o < -gap) return false;
      if (o < best) {
        best = o;
        const g = s ? -1 : 1;
        axis[0] = X * g;
        axis[1] = Y * g;
        axis[2] = Z * g;
      }
    }
  return true;
}

const AX = new Float64Array(3),
  tmp: Contact = { area: 0, nx: 0, ny: 0, nz: 0, x: 0, y: 0, z: 0 };

/** Contact patch between elements a and b, or null. The normal points from a to b. */
export function contact(e: ElementStore, a: number, b: number): Contact | null {
  elementCorners(e, a, CA);
  elementCorners(e, b, CB);
  let best: Contact | null = null;
  const masonry = MATERIALS[e.mat[a]!]!.sound === 'stone' && MATERIALS[e.mat[b]!]!.sound === 'stone',
    tol = masonry ? 0.045 : 0.03;
  for (let i = 0; i < 6; i++) {
    if (!face(CA, i, FA)) continue;
    for (let j = 0; j < 6; j++) {
      if (!face(CB, j, FB) || FA[0]! * FB[0]! + FA[1]! * FB[1]! + FA[2]! * FB[2]! > -0.93) continue;
      const sep = (FB[3]! - FA[3]!) * FA[0]! + (FB[4]! - FA[4]!) * FA[1]! + (FB[5]! - FA[5]!) * FA[2]!;
      if (Math.abs(sep) > tol) continue;
      if (faceOverlap(i, j, tmp) > (best?.area ?? 0)) best = { ...tmp };
    }
  }
  const round = (e.shape[a] === Shape.Cyl ? 1 : 0) + (e.shape[b] === Shape.Cyl ? 1 : 0);
  if (best && best.area > 0.004) {
    if (round) best.area *= 0.785;
    return best;
  }
  // Pegged, embedded or hung parts: approximate the patch from the overlapping bounds.
  const loose = e.flags[a]! | e.flags[b]!,
    timber = MATERIALS[e.mat[a]!]!.fracture === 'wood' || MATERIALS[e.mat[b]!]!.fracture === 'wood',
    gap = loose & (Flag.Fixture | Flag.Pane) ? 0.1 : masonry ? 0.02 : timber ? 0.075 : 0.05;
  if (!nearest(gap, AX)) return best;
  const lo = [0, 0, 0],
    hi = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    for (let c = 0; c < 8; c++) {
      const p = CA[c * 3 + k]!,
        q = CB[c * 3 + k]!;
      a0 = Math.min(a0, p);
      a1 = Math.max(a1, p);
      b0 = Math.min(b0, q);
      b1 = Math.max(b1, q);
    }
    lo[k] = Math.max(a0, b0);
    hi[k] = Math.min(a1, b1);
    if (hi[k]! < lo[k]!) {
      const m = (hi[k]! + lo[k]!) / 2;
      lo[k] = hi[k] = m;
    }
  }
  const d = [0, 1, 2].map((k) => hi[k]! - lo[k]!),
    w = [Math.abs(AX[0]!), Math.abs(AX[1]!), Math.abs(AX[2]!)],
    area = d[1]! * d[2]! * w[0]! + d[0]! * d[2]! * w[1]! + d[0]! * d[1]! * w[2]!;
  const sect = (i: number): number => {
    const h = [e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!].sort((x, y) => x - y);
    return 4 * h[0]! * h[1]!;
  };
  if (masonry && area < 0.006) return best;
  const A = Math.max(masonry ? 0 : 0.0025, Math.min(area, sect(a), sect(b)));
  if (A <= (best?.area ?? 0)) return best;
  return {
    area: A,
    nx: AX[0]!,
    ny: AX[1]!,
    nz: AX[2]!,
    x: (lo[0]! + hi[0]!) / 2,
    y: (lo[1]! + hi[1]!) / 2,
    z: (lo[2]! + hi[2]!) / 2,
  };
}

/** World bounds of an element. */
export function elementBounds(e: ElementStore, i: number, out: Float32Array, o: number): void {
  elementCorners(e, i, CA);
  let x0 = 1e9,
    y0 = 1e9,
    z0 = 1e9,
    x1 = -1e9,
    y1 = -1e9,
    z1 = -1e9;
  for (let k = 0; k < 8; k++) {
    const x = CA[k * 3]!,
      y = CA[k * 3 + 1]!,
      z = CA[k * 3 + 2]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  out[o] = x0;
  out[o + 1] = y0;
  out[o + 2] = z0;
  out[o + 3] = x1;
  out[o + 4] = y1;
  out[o + 5] = z1;
}

/** Uniform hash grid over static elements. */
export class ElementGrid {
  private readonly cells = new Map<number, number[]>();
  readonly box: Float32Array;
  constructor(
    private readonly e: ElementStore,
    private readonly size = 1.5,
  ) {
    this.box = new Float32Array(e.cap * 6);
  }
  private each(o: number, pad: number, f: (key: number) => void): void {
    const b = this.box,
      s = this.size,
      x0 = Math.floor((b[o]! - pad) / s),
      y0 = Math.floor((b[o + 1]! - pad) / s),
      z0 = Math.floor((b[o + 2]! - pad) / s),
      x1 = Math.floor((b[o + 3]! + pad) / s),
      y1 = Math.floor((b[o + 4]! + pad) / s),
      z1 = Math.floor((b[o + 5]! + pad) / s);
    for (let z = z0; z <= z1; z++)
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) f((x + 512) * 1048576 + (y + 512) * 1024 + (z + 512));
  }
  add(i: number): void {
    elementBounds(this.e, i, this.box, i * 6);
    this.each(i * 6, 0, (k) => {
      const c = this.cells.get(k);
      if (c) c.push(i);
      else this.cells.set(k, [i]);
    });
  }
  remove(i: number): void {
    this.each(i * 6, 0, (k) => {
      const c = this.cells.get(k);
      if (!c) return;
      const j = c.indexOf(i);
      if (j >= 0) {
        c[j] = c[c.length - 1]!;
        c.pop();
      }
    });
  }
  private readonly seen = new Int32Array(65536).fill(-1);
  private stamp = 0;
  /** Visit every element whose bounds touch the box around i (or a sphere with `query`). */
  near(i: number, pad: number, f: (j: number) => void): void {
    const b = this.box,
      o = i * 6,
      t = ++this.stamp;
    this.each(o, pad, (k) => {
      const c = this.cells.get(k);
      if (c)
        for (const j of c) {
          if (j === i || this.seen[j] === t) continue;
          this.seen[j] = t;
          const q = j * 6;
          if (
            b[q]! <= b[o + 3]! + pad &&
            b[q + 3]! >= b[o]! - pad &&
            b[q + 1]! <= b[o + 4]! + pad &&
            b[q + 4]! >= b[o + 1]! - pad &&
            b[q + 2]! <= b[o + 5]! + pad &&
            b[q + 5]! >= b[o + 2]! - pad
          )
            f(j);
        }
    });
  }
  /** Elements whose bounds come within r of a point; passes the distance to the bounds. */
  sphere(x: number, y: number, z: number, r: number, f: (j: number, d: number) => void): void {
    const s = this.size,
      b = this.box,
      t = ++this.stamp,
      r2 = r * r;
    for (let k = Math.floor((z - r) / s); k <= Math.floor((z + r) / s); k++)
      for (let j = Math.floor((y - r) / s); j <= Math.floor((y + r) / s); j++)
        for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) {
          const c = this.cells.get((i + 512) * 1048576 + (j + 512) * 1024 + (k + 512));
          if (!c) continue;
          for (let m = c.length - 1; m >= 0; m--) {
            const e = c[m]!;
            if (this.seen[e] === t) continue;
            this.seen[e] = t;
            const q = e * 6,
              dx = Math.max(b[q]! - x, 0, x - b[q + 3]!),
              dy = Math.max(b[q + 1]! - y, 0, y - b[q + 4]!),
              dz = Math.max(b[q + 2]! - z, 0, z - b[q + 5]!),
              d2 = dx * dx + dy * dy + dz * dz;
            if (d2 <= r2) f(e, Math.sqrt(d2));
          }
        }
  }
}

/** Joints between elements, stored as arrays with per-element linked lists. */
export class BondGraph {
  n = 0;
  readonly a: Int32Array;
  readonly b: Int32Array;
  readonly alive: Uint8Array;
  /** Contact patch: area, normal (a to b), centre. */
  readonly area: Float32Array;
  readonly nor: Float32Array;
  readonly pt: Float32Array;
  /** Strength multiplier (as-built reinforcement), accumulated damage 0..1. */
  readonly gain: Float32Array;
  readonly dmg: Float32Array;
  /** Joint that cracked in tension: still carries compression. */
  readonly crack: Uint8Array;
  readonly head: Int32Array;
  private readonly next: Int32Array;
  private readonly free: number[] = [];

  constructor(
    readonly cap: number,
    elements: number,
  ) {
    this.a = new Int32Array(cap);
    this.b = new Int32Array(cap);
    this.alive = new Uint8Array(cap);
    this.area = new Float32Array(cap);
    this.nor = new Float32Array(cap * 3);
    this.pt = new Float32Array(cap * 3);
    this.gain = new Float32Array(cap).fill(1);
    this.dmg = new Float32Array(cap);
    this.crack = new Uint8Array(cap);
    this.head = new Int32Array(elements).fill(-1);
    this.next = new Int32Array(cap * 2);
  }
  add(a: number, b: number, c: Contact): number {
    const k = this.free.pop() ?? this.n++;
    if (k >= this.cap) {
      this.n = this.cap;
      return -1;
    }
    this.a[k] = a;
    this.b[k] = b;
    this.alive[k] = 1;
    this.area[k] = c.area;
    this.nor.set([c.nx, c.ny, c.nz], k * 3);
    this.pt.set([c.x, c.y, c.z], k * 3);
    this.gain[k] = 1;
    this.dmg[k] = 0;
    this.crack[k] = 0;
    this.next[k * 2] = this.head[a]!;
    this.head[a] = k * 2;
    this.next[k * 2 + 1] = this.head[b]!;
    this.head[b] = k * 2 + 1;
    return k;
  }
  /** Visit live bonds of an element. */
  each(i: number, f: (k: number, other: number) => void): void {
    for (let h = this.head[i]!; h >= 0;) {
      const k = h >> 1,
        nx = this.next[h]!;
      if (this.alive[k]) f(k, h & 1 ? this.a[k]! : this.b[k]!);
      h = nx;
    }
  }
  /** Iterate without a callback: start with `head[i]`, continue with `link(h)`. */
  link(h: number): number {
    return this.next[h]!;
  }
  break(k: number): void {
    this.alive[k] = 0;
  }
  /** Unlink every bond of an element that leaves the graph. */
  drop(i: number): void {
    for (let h = this.head[i]!; h >= 0;) {
      const k = h >> 1,
        nx = this.next[h]!,
        o = h & 1 ? this.a[k]! : this.b[k]!,
        target = h ^ 1;
      if (this.head[o] === target) this.head[o] = this.next[target]!;
      else
        for (let q = this.head[o]!; q >= 0; q = this.next[q]!)
          if (this.next[q] === target) {
            this.next[q] = this.next[target]!;
            break;
          }
      this.alive[k] = 0;
      this.free.push(k);
      h = nx;
    }
    this.head[i] = -1;
  }
}

/** Find all joints among a set of elements that are already in the grid. */
export function buildBonds(
  e: ElementStore,
  g: BondGraph,
  grid: ElementGrid,
  ids: Iterable<number>,
  only?: (j: number) => boolean,
): void {
  for (const i of ids)
    grid.near(i, 0.09, (j) => {
      if (j < i && (!only || only(j))) {
        const c = contact(e, i, j);
        if (c) g.add(i, j, c);
      }
    });
}
