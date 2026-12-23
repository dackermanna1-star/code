import { MATERIALS } from './materials';
import { qrot, type NumArray, type Quat, type Vec3 } from './vec';

/** What an element looks like and how it collides. */
export const Shape = {
  /** Oriented hexahedron with optional taper/slant: stones, planks, beams, slabs. */
  Box: 0,
  /** Upright cylinder, radius = half[0], half height = half[1]. */
  Cyl: 1,
  /** Voronoi stone fragment. sub = fragment mesh. */
  Frag: 2,
  /** Broken timber: box whose ends may be splintered (see Flag.JagL / JagR). */
  Wood: 3,
  /** Scanned prop. sub = index into the prop table of the map. */
  Prop: 4,
  /** Broken piece of a scanned prop. sub = global piece index. */
  Piece: 5,
  /** Flat glass shard. sub = shard mesh. */
  Shard: 6,
  /** Mesh generated in code (torch, anvil, bell...). sub = GenMesh id. */
  Gen: 7,
} as const;
export type ShapeId = (typeof Shape)[keyof typeof Shape];

export const Flag = {
  /** Rests on bedrock; never falls. */
  Anchor: 1,
  /** Too small or thin to block light and smoke. */
  NoVoxel: 2,
  /** Broken ends of timber. */
  JagL: 4,
  JagR: 8,
  /** Decorative fixture held by its wall: joins the structure but carries nothing. */
  Fixture: 16,
  /** Does not collide while static (thin trim touching walls). */
  Ghost: 32,
  /** Stained or clear window pane; `sub` = glass design. */
  Pane: 64,
  /** Explodes when burnt or hit hard. */
  Explosive: 128,
  /** Exempt from debris clean-up. */
  Keep: 256,
} as const;

/** Face subdivision patterns: the smaller stones or books visible on one element. */
export const Pattern = {
  Single: 0,
  Pair: 1,
  Quad: 2,
  Tall: 3,
  Books: 4,
  /** Glows while it is part of the building. */
  Lit: 5,
  /** Glows wherever it goes until it is broken. */
  Lamp: 6,
  /** Silvered glass. */
  Mirror: 7,
} as const;

export interface ElementInit {
  pos: Vec3;
  quat?: Quat;
  half: Vec3;
  /** Symmetric taper, or one per end: x extent grows with z (tower wedges, walls meeting round towers). */
  taper?: number;
  taperL?: number;
  taperR?: number;
  /** x offset of each end growing with y (voussoirs, gables, cut stones). */
  slantL?: number;
  slantR?: number;
  shape?: ShapeId;
  sub?: number;
  mat: number;
  seed?: number;
  pattern?: number;
  flags?: number;
  /** Colour from the palette in tones.ts, 0 = as the material is. */
  tone?: number;
}

/**
 * Structure-of-arrays storage for every rigid part. For elements on the static body
 * `pos/quat` are world space; for elements on a dynamic body they are body-local.
 */
export class ElementStore {
  n = 0;
  readonly pos: Float32Array;
  readonly quat: Float32Array;
  readonly half: Float32Array;
  /** taperL, taperR, slantL, slantR */
  readonly shp: Float32Array;
  readonly shape: Uint8Array;
  readonly sub: Uint16Array;
  readonly mat: Uint8Array;
  readonly seed: Uint16Array;
  readonly pattern: Uint8Array;
  readonly tone: Uint8Array;
  readonly flags: Uint16Array;
  /** 0 = static castle, otherwise body slot. -1 = free slot. */
  readonly body: Int16Array;
  /** Group the generator put this element in (0 = structure). */
  readonly group: Int32Array;

  constructor(readonly cap: number) {
    this.pos = new Float32Array(cap * 3);
    this.quat = new Float32Array(cap * 4);
    this.half = new Float32Array(cap * 3);
    this.shp = new Float32Array(cap * 4);
    this.shape = new Uint8Array(cap);
    this.sub = new Uint16Array(cap);
    this.mat = new Uint8Array(cap);
    this.seed = new Uint16Array(cap);
    this.pattern = new Uint8Array(cap);
    this.tone = new Uint8Array(cap);
    this.flags = new Uint16Array(cap);
    this.body = new Int16Array(cap);
    this.group = new Int32Array(cap);
  }

  set(i: number, e: ElementInit): void {
    this.pos.set(e.pos, i * 3);
    this.quat.set(e.quat ?? [0, 0, 0, 1], i * 4);
    this.half.set(e.half, i * 3);
    this.shp[i * 4] = e.taperL ?? e.taper ?? 0;
    this.shp[i * 4 + 1] = e.taperR ?? e.taper ?? 0;
    this.shp[i * 4 + 2] = e.slantL ?? 0;
    this.shp[i * 4 + 3] = e.slantR ?? 0;
    this.shape[i] = e.shape ?? Shape.Box;
    this.sub[i] = e.sub ?? 0;
    this.mat[i] = e.mat;
    this.seed[i] = e.seed ?? 0;
    this.pattern[i] = e.pattern ?? 0;
    this.tone[i] = e.tone ?? 0;
    this.flags[i] = e.flags ?? 0;
    this.body[i] = 0;
    this.group[i] = 0;
  }
  add(e: ElementInit): number {
    if (this.n >= this.cap) throw new Error('ElementStore full');
    this.set(this.n, e);
    return this.n++;
  }

  /** Take over every record of another store with the same capacity. */
  copy(o: ElementStore): void {
    this.n = o.n;
    for (const k of [
      'pos',
      'quat',
      'half',
      'shp',
      'shape',
      'sub',
      'mat',
      'seed',
      'pattern',
      'tone',
      'flags',
      'body',
      'group',
    ] as const)
      (this[k] as Float32Array).set(o[k] as Float32Array);
  }

  hasShear(i: number): boolean {
    const s = this.shp,
      o = i * 4;
    return s[o] !== 0 || s[o + 1] !== 0 || s[o + 2] !== 0 || s[o + 3] !== 0;
  }

  /** Volume in m^3 (exact for boxes, cylinder for Cyl; fragments and props use their mesh volume elsewhere). */
  boxVolume(i: number): number {
    const h = this.half,
      v = 8 * h[i * 3]! * h[i * 3 + 1]! * h[i * 3 + 2]!;
    return this.shape[i] === Shape.Cyl ? v * 0.785 : v;
  }
  def(i: number) {
    return MATERIALS[this.mat[i]!]!;
  }
}

/** Local corner k (bit0: +x, bit1: +y, bit2: +z) of a tapered/slanted box. */
export function boxCorner(
  out: NumArray,
  o: number,
  h: ArrayLike<number>,
  ho: number,
  s: ArrayLike<number>,
  so: number,
  k: number,
): void {
  const sx = k & 1 ? 1 : -1,
    sy = k & 2 ? 1 : -1,
    sz = k & 4 ? 1 : -1;
  const r = k & 1;
  out[o] = sx * h[ho]! * (1 + s[so + r]! * sz) + s[so + 2 + r]! * sy;
  out[o + 1] = sy * h[ho + 1]!;
  out[o + 2] = sz * h[ho + 2]!;
}

/** Eight world (or body) space corners of element i, 24 numbers. */
export function elementCorners(e: ElementStore, i: number, out: NumArray): void {
  const c = [0, 0, 0],
    q = e.quat,
    p = e.pos;
  for (let k = 0; k < 8; k++) {
    boxCorner(c, 0, e.half, i * 3, e.shp, i * 4, k);
    qrot(out, k * 3, q[i * 4]!, q[i * 4 + 1]!, q[i * 4 + 2]!, q[i * 4 + 3]!, c[0]!, c[1]!, c[2]!);
    out[k * 3]! += p[i * 3]!;
    out[k * 3 + 1]! += p[i * 3 + 1]!;
    out[k * 3 + 2]! += p[i * 3 + 2]!;
  }
}

/** Corner indices of the six faces, counter-clockwise seen from outside: -x +x -y +y -z +z. */
export const BOX_FACES: readonly (readonly [number, number, number, number])[] = [
  [0, 4, 6, 2],
  [1, 3, 7, 5],
  [0, 1, 5, 4],
  [2, 6, 7, 3],
  [0, 2, 3, 1],
  [4, 5, 7, 6],
];

/**
 * Sub-stones of a patterned block in normalised local coordinates.
 * Returns [cx, cy, hx, hy] with the block spanning -1..1 on both axes. The element
 * shader draws the same joints, so what you see is what breaks apart.
 */
export function subStones(pattern: number, seed: number): [number, number, number, number][] {
  const r1 = ((seed & 255) / 255 - 0.5) * 0.5,
    r2 = (((seed >> 8) & 255) / 255 - 0.5) * 0.5;
  switch (pattern) {
    case Pattern.Pair:
      return [
        [(r1 - 1) / 2, 0, (r1 + 1) / 2, 1],
        [(r1 + 1) / 2, 0, (1 - r1) / 2, 1],
      ];
    case Pattern.Quad: {
      const a = r1 * 0.8 - 0.18,
        b = r2 * 0.8 + 0.18;
      return [
        [(a - 1) / 2, 0.5, (a + 1) / 2, 0.5],
        [(a + 1) / 2, 0.5, (1 - a) / 2, 0.5],
        [(b - 1) / 2, -0.5, (b + 1) / 2, 0.5],
        [(b + 1) / 2, -0.5, (1 - b) / 2, 0.5],
      ];
    }
    case Pattern.Tall: {
      const a = r1 * 0.6 - 0.1;
      return [
        [(a - 1) / 2, 0, (a + 1) / 2, 1],
        [(a + 1) / 2, 0.5, (1 - a) / 2, 0.5],
        [(a + 1) / 2, -0.5, (1 - a) / 2, 0.5],
      ];
    }
    default:
      return [];
  }
}
