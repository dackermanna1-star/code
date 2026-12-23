import { ElementStore, Flag, Pattern, Shape, type ElementInit } from '../shared/elements';
import { GEN, Gen } from '../shared/gen';
import { Mat, PROP_MATERIAL, type MatId } from '../shared/materials';
import { props } from '../shared/props';
import { Rng } from '../shared/rng';
import { axisAngle, basisQuat, qmul, qrotv, v3, yaw, type Quat, type Vec3 } from '../shared/vec';
import type {
  ClothDef,
  DoorDef,
  GroupDef,
  GroupKind,
  HoleDef,
  PoolDef,
  LightDef,
  RoomDef,
  WindowDef,
  WorldDef,
} from './types';

export type V2 = [number, number];

export interface Opening {
  /** Centre along the wall (metres from its start). */
  u: number;
  /** Sill height above the wall base; for circles the centre height. */
  y: number;
  /** Clear width; for circles the diameter. */
  w: number;
  /** Height of the straight sides. Unused for circles. */
  h?: number;
  kind: 'rect' | 'round' | 'pointed' | 'circle';
  /** Stained/leaded glazing design, or omitted for an open hole. */
  glass?: number;
  mullion?: boolean;
  bars?: boolean;
  trim?: MatId;
}

export interface WallSpec {
  a: V2;
  b: V2;
  y: number;
  h: number;
  t: number;
  course?: number;
  len?: number;
  leaves?: 1 | 2;
  mat?: MatId;
  trim?: MatId;
  /** Extra length beyond each end for even / odd courses (interlocking corners). */
  extA?: [number, number];
  extB?: [number, number];
  /** Dress the wall ends with quoins. */
  quoinA?: boolean;
  quoinB?: boolean;
  openings?: Opening[];
  /** Gable: pitch angle; the wall narrows symmetrically above `h`. */
  gable?: { pitch: number; inset?: number };
  /** Ends that die into a round tower (centre and outer radius). */
  curveA?: Round;
  curveB?: Round;
  plain?: boolean;
}

export interface Round {
  c: V2;
  r: number;
}

/** Area left open in floors: a rectangle [x0,x1,z0,z1] or a round tower. */
export type Cut = [number, number, number, number] | Round;

export interface RingSpec {
  c: V2;
  r: number;
  t: number;
  y: number;
  h: number;
  course?: number;
  len?: number;
  mat?: MatId;
  openings?: { a: number; y: number; w: number; h: number }[];
}

interface Seg {
  l0: number;
  l1: number;
  r0: number;
  r1: number;
  jambL: boolean;
  jambR: boolean;
  endL: boolean;
  endR: boolean;
  curveL: boolean;
  curveR: boolean;
}

const TAU = Math.PI * 2;

/** Emits castle parts as elements. Everything visible and breakable goes through here. */
export class Builder {
  readonly e: ElementStore;
  readonly rng: Rng;
  readonly groups: GroupDef[] = [];
  readonly lights: LightDef[] = [];
  readonly cloths: ClothDef[] = [];
  readonly windows: WindowDef[] = [];
  readonly rooms: RoomDef[] = [];
  readonly doors: DoorDef[] = [];
  readonly holes: HoleDef[] = [];
  readonly pools: PoolDef[] = [];
  private group = 0;

  constructor(cap: number, seed: number) {
    this.e = new ElementStore(cap);
    this.rng = new Rng(seed);
  }

  put(init: ElementInit): number {
    const i = this.e.add({ ...init, seed: init.seed ?? this.rng.int(65536) });
    this.e.group[i] = this.group;
    return i;
  }

  /** The finished building, and where the player starts. */
  world(pos: Vec3, yaw: number): WorldDef {
    const { e: store, groups, lights, cloths, windows, rooms, doors, holes, pools } = this;
    return { store, groups, lights, cloths, windows, rooms, doors, holes, pools, spawn: { pos, yaw } };
  }

  /** Everything emitted by `f` becomes one movable, initially resting body. */
  body(kind: GroupKind, f: () => void): GroupDef {
    if (this.group) throw new Error('nested group');
    const id = this.groups.length + 1,
      first = this.e.n;
    this.group = id;
    f();
    this.group = 0;
    const g: GroupDef = { id, kind, first, count: this.e.n - first };
    this.groups.push(g);
    return g;
  }

  // ---------------------------------------------------------------- timber

  /** Straight timber or bar from p0 to p1; `w` across (horizontal), `h` along `up`. */
  beam(
    p0: Vec3,
    p1: Vec3,
    w: number,
    h: number,
    mat: MatId,
    opt: { up?: Vec3; segs?: number; flags?: number; shape?: 'cyl' } = {},
  ): number[] {
    const d = v3.sub(p1, p0),
      L = v3.len(d),
      x = v3.scale(d, 1 / L);
    const up = opt.up ?? (Math.abs(x[1]) > 0.95 ? ([0, 0, 1] as Vec3) : ([0, 1, 0] as Vec3));
    const z = v3.norm(v3.cross(x, up)),
      y = v3.cross(z, x);
    const n = opt.segs ?? 1,
      out: number[] = [];
    for (let i = 0; i < n; i++) {
      const c = v3.addScaled(p0, x, (L * (i + 0.5)) / n);
      if (opt.shape === 'cyl')
        out.push(
          this.put({
            pos: c,
            quat: basisQuat(v3.scale(y, 1), x, v3.scale(z, -1)),
            half: [w / 2, L / n / 2, w / 2],
            shape: Shape.Cyl,
            mat,
            flags: opt.flags,
          }),
        );
      else
        out.push(
          this.put({ pos: c, quat: basisQuat(x, y, z), half: [L / n / 2, h / 2, w / 2], mat, flags: opt.flags }),
        );
    }
    return out;
  }

  /** Axis-aligned box (rotated by `yawA` around +Y). */
  box(
    c: Vec3,
    half: Vec3,
    mat: MatId,
    opt: {
      yaw?: number;
      quat?: Quat;
      pattern?: number;
      flags?: number;
      seed?: number;
      sub?: number;
      tone?: number;
    } = {},
  ): number {
    return this.put({
      pos: c,
      quat: opt.quat ?? (opt.yaw ? yaw(opt.yaw) : undefined),
      half,
      mat,
      pattern: opt.pattern,
      flags: opt.flags,
      seed: opt.seed,
      sub: opt.sub,
      tone: opt.tone,
    });
  }

  cyl(
    c: Vec3,
    r: number,
    hy: number,
    mat: MatId,
    opt: { quat?: Quat; flags?: number; pattern?: number; tone?: number } = {},
  ): number {
    return this.put({ ...opt, pos: c, half: [r, hy, r], shape: Shape.Cyl, mat });
  }

  /** Scanned prop standing on `y` (or centred when `centre`). */
  prop(
    id: string,
    x: number,
    y: number,
    z: number,
    rot = 0,
    opt: { centre?: boolean; quat?: Quat; flags?: number; loose?: boolean; tone?: number; scale?: number } = {},
  ): number {
    const table = props(),
      k = table.index.get(id);
    if (k === undefined) throw new Error(`unknown prop ${id}`);
    const p = table.list[k]!,
      s = opt.scale ?? 1,
      half: Vec3 = [p.half[0] * s, p.half[1] * s, p.half[2] * s];
    const init: ElementInit = {
      pos: [x, opt.centre ? y : y + half[1], z],
      quat: opt.quat ?? yaw(rot),
      half,
      shape: Shape.Prop,
      sub: k,
      mat: PROP_MATERIAL[p.mat]!,
      tone: opt.tone,
      flags: (opt.flags ?? 0) | Flag.NoVoxel,
    };
    if (opt.loose === false || this.group) return this.put(init);
    let i = 0;
    this.body('prop', () => {
      i = this.put(init);
    });
    return i;
  }

  /** Code-generated prop. */
  gen(
    id: string,
    pos: Vec3,
    opt: {
      rot?: number;
      quat?: Quat;
      flags?: number;
      loose?: boolean;
      tone?: number;
      pattern?: number;
      scale?: number;
    } = {},
  ): number {
    const k = Gen[id];
    if (k === undefined) throw new Error(`unknown object ${id}`);
    const g = GEN[k]!,
      s = opt.scale ?? 1;
    const init: ElementInit = {
      pos,
      quat: opt.quat ?? yaw(opt.rot ?? 0),
      half: [g.half[0] * s, g.half[1] * s, g.half[2] * s],
      shape: Shape.Gen,
      sub: k,
      mat: g.mat,
      tone: opt.tone,
      pattern: opt.pattern,
      flags: (opt.flags ?? 0) | Flag.NoVoxel,
    };
    if (!opt.loose || this.group) return this.put(init);
    let i = 0;
    this.body('prop', () => {
      i = this.put(init);
    });
    return i;
  }

  /** Parts of [s, e] on a strip b0..b1 that are not removed by the cuts. */
  private spans(
    s: number,
    e: number,
    b0: number,
    b1: number,
    along: 'x' | 'z',
    cuts: readonly Cut[] = [],
  ): [number, number][] {
    let out: [number, number][] = [[s, e]];
    for (const c of cuts) {
      let lo: number, hi: number;
      if (Array.isArray(c)) {
        const [a0, a1, k0, k1] = along === 'x' ? c : [c[2], c[3], c[0], c[1]];
        if (b1 <= k0! + 0.02 || b0 >= k1! - 0.02) continue;
        lo = a0!;
        hi = a1!;
      } else {
        const ca = along === 'x' ? c.c[0] : c.c[1],
          cb = along === 'x' ? c.c[1] : c.c[0];
        const d = Math.max(0, cb - b1, b0 - cb);
        if (d >= c.r) continue;
        const h = Math.sqrt(c.r * c.r - d * d);
        lo = ca - h;
        hi = ca + h;
      }
      out = out
        .flatMap(
          ([p, q]) =>
            [
              [p, Math.min(q, lo)],
              [Math.max(p, hi), q],
            ] as [number, number][],
        )
        .filter(([p, q]) => q - p > 0.12);
    }
    return out;
  }

  /** Parallel boards covering a rectangle; `along` is the board direction. */
  boards(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    along: 'x' | 'z',
    opt: { w?: number; len?: number; t?: number; mat?: MatId; cuts?: Cut[]; flags?: number } = {},
  ): void {
    const w = opt.w ?? 0.36,
      t = opt.t ?? 0.07,
      L = opt.len ?? 2.6,
      mat = opt.mat ?? Mat.Plank;
    const [a0, a1, b0, b1] = along === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    const rows = Math.max(1, Math.round((b1 - b0) / w)),
      rw = (b1 - b0) / rows;
    for (let r = 0; r < rows; r++) {
      const b = b0 + (r + 0.5) * rw;
      for (const [s, e] of this.spans(a0, a1, b - rw / 2, b + rw / 2, along, opt.cuts)) {
        const n = Math.max(1, Math.round((e - s) / L)),
          off = r % 2 && n > 1 ? 0.5 : 0;
        let p = s;
        for (let i = 0; i < n + (off ? 1 : 0); i++) {
          const q = Math.min(e, off ? s + ((e - s) * (i + 0.5)) / n : s + ((e - s) * (i + 1)) / n);
          if (q - p < 0.05) continue;
          const c: Vec3 = along === 'x' ? [(p + q) / 2, top - t / 2, b] : [b, top - t / 2, (p + q) / 2];
          this.box(c, [(q - p) / 2 - 0.002, t / 2, rw / 2 - 0.003], mat, {
            yaw: along === 'x' ? 0 : -Math.PI / 2,
            flags: opt.flags,
          });
          p = q;
        }
      }
    }
  }

  /** Joists under a boarded floor, spanning along `span`. */
  joists(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    span: 'x' | 'z',
    opt: { gap?: number; w?: number; h?: number; segs?: number; cuts?: Cut[] } = {},
  ): void {
    const gap = opt.gap ?? 1.25,
      w = opt.w ?? 0.22,
      h = opt.h ?? 0.28,
      y = top - h / 2;
    const [a0, a1, b0, b1] = span === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    const n = Math.max(2, Math.round((b1 - b0) / gap) + 1);
    for (let i = 0; i < n; i++) {
      const b = b0 + w / 2 + 0.05 + ((b1 - b0 - w - 0.1) * i) / (n - 1);
      for (const [s, e] of this.spans(a0, a1, b - w / 2, b + w / 2, span, opt.cuts)) {
        const segs = Math.max(1, Math.round((e - s) / 2.6));
        if (span === 'x') this.beam([s, y, b], [e, y, b], w, h, Mat.Oak, { segs: opt.segs ?? segs });
        else this.beam([b, y, s], [b, y, e], w, h, Mat.Oak, { segs: opt.segs ?? segs });
      }
    }
  }

  // --------------------------------------------------------------- masonry

  private stonePattern(plain?: boolean): number {
    if (plain) return Pattern.Single;
    const r = this.rng.next();
    return r < 0.34 ? Pattern.Single : r < 0.6 ? Pattern.Pair : r < 0.82 ? Pattern.Quad : Pattern.Tall;
  }

  /** Joint positions for a run of stones, chosen to avoid lining up with the course below. */
  private joints(l: number, r: number, len: number, below: number[]): number[] {
    const n = Math.max(1, Math.round((r - l) / len));
    let best: number[] = [],
      score = -1;
    for (let k = 0; k < (n > 1 ? 7 : 1); k++) {
      const w = Array.from({ length: n }, () => 1 + this.rng.jitter(0.32));
      if (n > 1 && k & 1) w[0]! *= 0.6;
      const s = w.reduce((a, b) => a + b, 0),
        j = [l];
      let p = l;
      for (let i = 0; i < n; i++) {
        p += (w[i]! / s) * (r - l);
        j.push(p);
      }
      j[n] = r;
      let m = 9;
      for (let i = 1; i < n; i++) for (const b of below) m = Math.min(m, Math.abs(j[i]! - b));
      if (m > score) {
        score = m;
        best = j;
      }
    }
    return best;
  }

  /** A straight wall laid course by course, cut around its openings. */
  wall(s: WallSpec): void {
    const dx = s.b[0] - s.a[0],
      dz = s.b[1] - s.a[1],
      L = Math.hypot(dx, dz),
      d: V2 = [dx / L, dz / L],
      n: V2 = [-d[1], d[0]];
    const q = yaw(Math.atan2(-d[1], d[0]));
    const nc = Math.max(1, Math.round(s.h / (s.course ?? 0.5))),
      ch = s.h / nc;
    const len = s.len ?? 1,
      mat = s.mat ?? Mat.Limestone,
      trim = s.trim ?? Mat.Sandstone;
    const at = (u: number, y: number, w: number): Vec3 => [
      s.a[0] + d[0] * u + n[0] * w,
      s.y + y,
      s.a[1] + d[1] * u + n[1] * w,
    ];
    const ops = (s.openings ?? []).map((o) => this.prepareOpening(o, ch)).sort((a, b) => a.o.u - b.o.u);
    const below: [number[], number[]] = [[], []];
    /** Position along the wall where it meets a round tower, at depth w. */
    const meet = (r: Round, w: number, side: 1 | -1): number => {
      const rx = r.c[0] - s.a[0],
        rz = r.c[1] - s.a[1],
        uc = rx * d[0] + rz * d[1],
        wc = rx * n[0] + rz * n[1];
      return uc + side * Math.sqrt(Math.max(0, r.r * r.r - (w - wc) ** 2));
    };
    const gab = s.gable,
      tan = gab ? Math.tan(gab.pitch) : 0;
    const gc = gab ? Math.ceil(((L / 2 + (gab.inset ?? 0)) * tan) / ch - 0.05) : 0;

    for (let k = 0; k < nc + gc; k++) {
      const y0 = k * ch,
        y1 = y0 + ch,
        par = k & 1;
      let l0 = -(s.extA?.[par] ?? 0),
        r0 = L + (s.extB?.[par] ?? 0),
        l1 = l0,
        r1 = r0;
      if (k >= nc) {
        const g0 = (y0 - s.h) / tan - (gab!.inset ?? 0),
          g1 = (y1 - s.h) / tan - (gab!.inset ?? 0);
        l0 = Math.min(g0, L / 2 - 0.02);
        l1 = Math.min(g1, L / 2 - 0.02);
        r0 = L - l0;
        r1 = L - l1;
      }
      if (s.curveA) l0 = l1 = meet(s.curveA, 0, 1);
      if (s.curveB) r0 = r1 = meet(s.curveB, 0, -1);
      let segs: Seg[] = [
        {
          l0,
          l1,
          r0,
          r1,
          jambL: false,
          jambR: false,
          endL: !!s.quoinA && k < nc,
          endR: !!s.quoinB && k < nc,
          curveL: !!s.curveA,
          curveR: !!s.curveB,
        },
      ];
      for (const { o, half, bottom, top } of ops) {
        if (y1 <= bottom + 0.02 || y0 >= top + ch - 0.02) continue;
        let e0: number,
          e1: number,
          straight = false;
        if (y0 >= top - 0.02) {
          // Course directly above a square opening: one spanning lintel.
          if (o.kind !== 'rect') continue;
          e0 = e1 = o.w / 2 + Math.min(0.42, o.w * 0.3 + 0.12);
          this.put({ pos: at(o.u, (y0 + y1) / 2, 0), quat: q, half: [e0, ch / 2, s.t / 2 + 0.015], mat: trim });
        } else {
          e0 = half(y0 + 1e-3);
          e1 = half(y1 - 1e-3);
          straight = Math.abs(e0 - e1) < 1e-4 && o.kind !== 'circle';
        }
        segs = segs.flatMap((g) => {
          if (o.u + Math.max(e0, e1) <= Math.min(g.l0, g.l1) || o.u - Math.max(e0, e1) >= Math.max(g.r0, g.r1))
            return [g];
          return [
            { ...g, r0: o.u - e0, r1: o.u - e1, jambR: straight, endR: false, curveR: false },
            { ...g, l0: o.u + e0, l1: o.u + e1, jambL: straight, endL: false, curveL: false },
          ];
        });
      }
      const header = s.leaves === 2 && k % 3 === 1;
      const leaves = s.leaves === 2 && !header ? 2 : 1;
      for (let f = 0; f < leaves; f++) {
        const hz = s.t / 2 / leaves,
          w = leaves === 2 ? (f ? hz : -hz) : 0;
        const js: number[] = [];
        for (const g of segs) {
          if (Math.min(g.r0 - g.l0, g.r1 - g.l1) < 0.03 && Math.max(g.r0 - g.l0, g.r1 - g.l1) < 0.12) continue;
          let L0 = g.l0,
            L1 = g.l1,
            R0 = g.r0,
            R1 = g.r1,
            bevL = 0,
            bevR = 0;
          // Stones that meet a round tower are cut to its curve: different length on each face.
          if (g.curveL) {
            const p = meet(s.curveA!, w - hz, 1),
              r = meet(s.curveA!, w + hz, 1);
            L0 = L1 = (p + r) / 2;
            bevL = (r - p) / 2;
          }
          if (g.curveR) {
            const p = meet(s.curveB!, w - hz, -1),
              r = meet(s.curveB!, w + hz, -1);
            R0 = R1 = (p + r) / 2;
            bevR = (r - p) / 2;
          }
          const emit = (
            a0: number,
            a1: number,
            b0: number,
            b1: number,
            m: MatId,
            pat: number,
            proud = 0,
            tl = 0,
            tr = 0,
          ): void => {
            const ml = (a0 + a1) / 2,
              mr = (b0 + b1) / 2,
              hx = (mr - ml) / 2;
            if (hx < 0.01) return;
            this.put({
              pos: at((ml + mr) / 2, (y0 + y1) / 2, w),
              quat: q,
              half: [hx, ch / 2, hz + proud],
              taperL: -tl / hx,
              taperR: tr / hx,
              slantL: (a1 - a0) / 2,
              slantR: (b1 - b0) / 2,
              mat: m,
              pattern: pat,
            });
          };
          // Dressed stones at jambs and corners, long-and-short work.
          const dress = (corner: boolean): number =>
            (corner ? (par ? 0.62 : 0.98) : par ? 0.36 : 0.6) * Math.min(1, len);
          const mid = (R0 + R1) / 2 - (L0 + L1) / 2;
          if (!s.plain && (g.jambL || g.endL) && mid > 1.1) {
            const w0 = dress(g.endL);
            emit(L0, L1, L0 + w0, L0 + w0, trim, 0, 0.012);
            L0 = L1 = L0 + w0;
            js.push(L0);
          }
          if (!s.plain && (g.jambR || g.endR) && mid > 2) {
            const w0 = dress(g.endR);
            emit(R0 - w0, R0 - w0, R0, R1, trim, 0, 0.012);
            R0 = R1 = R0 - w0;
            js.push(R0);
          }
          const j = this.joints((L0 + L1) / 2, (R0 + R1) / 2, header ? len * 0.72 : len, below[f]!);
          for (let i = 0; i + 1 < j.length; i++) {
            const first = i === 0,
              last = i + 2 === j.length;
            const cut = (first && (L0 !== L1 || bevL)) || (last && (R0 !== R1 || bevR));
            emit(
              first ? L0 : j[i]!,
              first ? L1 : j[i]!,
              last ? R0 : j[i + 1]!,
              last ? R1 : j[i + 1]!,
              mat,
              this.stonePattern(s.plain || !!cut || j[i + 1]! - j[i]! < 0.6),
              0,
              first ? bevL : 0,
              last ? bevR : 0,
            );
          }
          js.push(...j);
        }
        below[f] = js;
        if (leaves === 1) below[1] = js;
      }
    }
    for (const p of ops) {
      this.holes.push({
        pos: at(p.o.u, (p.bottom + p.top) / 2, 0),
        quat: q,
        half: [p.o.w / 2, (p.top - p.bottom) / 2, s.t / 2 + 0.3],
      });
      this.dressOpening(p, s, at, q, trim);
    }
  }

  /** Works out ring thickness so arch crowns land exactly on a course line. */
  private prepareOpening(o: Opening, ch: number) {
    const w2 = o.w / 2;
    const snap = (v: number) => Math.round(v / ch) * ch;
    if (o.kind === 'circle') {
      const yc = snap(o.y),
        R = Math.ceil((w2 + 0.24) / ch) * ch;
      return {
        o,
        bottom: yc - R,
        top: yc + R,
        spring: yc,
        ring: R - w2,
        R: w2,
        half: (y: number) => Math.sqrt(Math.max(0, R * R - (y - yc) ** 2)),
      };
    }
    const bottom = snap(o.y),
      spring = snap(o.y + (o.h ?? 2));
    if (o.kind === 'rect') return { o, bottom, top: spring, spring, ring: 0, R: 0, half: () => w2 };
    if (o.kind === 'round') {
      const top = Math.ceil((spring + w2 + 0.24) / ch - 1e-6) * ch,
        ro = top - spring;
      return {
        o,
        bottom,
        top,
        spring,
        ring: ro - w2,
        R: w2,
        half: (y: number) => (y < spring ? w2 : Math.sqrt(Math.max(0, ro * ro - (y - spring) ** 2))),
      };
    }
    const R = o.w,
      off = R - w2;
    let H = Math.ceil(Math.sqrt((R + 0.2) ** 2 - off * off) / ch - 1e-6) * ch;
    let ro = Math.hypot(H, off);
    if (ro - R > 0.62) {
      H -= ch;
      ro = Math.hypot(H, off);
    }
    return {
      o,
      bottom,
      top: spring + H,
      spring,
      ring: Math.max(0.12, ro - R),
      R,
      half: (y: number) => (y < spring ? w2 : Math.max(0, Math.sqrt(Math.max(0, ro * ro - (y - spring) ** 2)) - off)),
    };
  }

  /** Voussoirs, glazing and bars of one opening. */
  private dressOpening(
    p: ReturnType<Builder['prepareOpening']>,
    s: WallSpec,
    at: (u: number, y: number, w: number) => Vec3,
    q: Quat,
    trim: MatId,
  ): void {
    const { o, ring, spring, R } = p,
      hz = s.t / 2 + 0.035;
    const stone = (cu: number, r: number, a0: number, a1: number, extra = 0): void => {
      const am = (a0 + a1) / 2,
        k = Math.tan((a1 - a0) / 2),
        rm = r + ring / 2;
      this.put({
        pos: at(cu + Math.cos(am) * rm, spring + Math.sin(am) * rm, 0),
        quat: qmul(q, axisAngle(0, 0, 1, am - Math.PI / 2)),
        half: [k * rm, ring / 2, hz + extra],
        slantL: (-k * ring) / 2,
        slantR: (k * ring) / 2,
        mat: o.trim ?? trim,
      });
    };
    let top = spring;
    if (o.kind === 'round' || o.kind === 'circle') {
      const span = o.kind === 'round' ? Math.PI : TAU;
      let n = Math.max(5, Math.round((span * (R + ring / 2)) / 0.42));
      if (o.kind === 'round' && !(n & 1)) n++;
      for (let i = 0; i < n; i++)
        stone(o.u, R, (span * i) / n, (span * (i + 1)) / n, o.kind === 'round' && i === n >> 1 ? 0.03 : 0);
      top = spring + R;
    } else if (o.kind === 'pointed') {
      const off = R - o.w / 2,
        max = Math.acos(off / (R + ring * 0.5)),
        n = Math.max(3, Math.round((max * (R + ring / 2)) / 0.38));
      for (let i = 0; i < n; i++) {
        stone(o.u - off, R, (max * i) / n, (max * (i + 1)) / n);
        stone(o.u + off, R, Math.PI - (max * (i + 1)) / n, Math.PI - (max * i) / n, 0.012);
      }
      top = spring + Math.sqrt(R * R - off * off);
      this.put({
        pos: at(o.u, top + ring * 0.55, 0),
        quat: q,
        half: [0.13, ring * 0.62, hz + 0.03],
        slantL: -0.04,
        slantR: 0.04,
        mat: o.trim ?? trim,
      });
    }
    if (o.kind !== 'circle' && o.y > 0.6) {
      // Projecting sill.
      this.put({
        pos: at(o.u, p.bottom + 0.05, 0),
        quat: q,
        half: [o.w / 2 - 0.004, 0.05, s.t / 2 + 0.07],
        mat: o.trim ?? trim,
      });
    }
    const y0 = o.kind === 'circle' ? spring - R : p.bottom + (o.y > 0.6 ? 0.1 : 0),
      H = top - y0;
    if (o.glass !== undefined) {
      const cols = o.w > 2 ? 4 : o.w > 0.95 ? 2 : 1,
        rows = Math.max(2, Math.round(H / 0.95));
      const c = at(o.u, y0 + H / 2, 0),
        id = this.windows.length;
      const first = this.e.n;
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          this.put({
            pos: at(o.u - o.w / 2 + ((i + 0.5) * o.w) / cols, y0 + ((j + 0.5) * H) / rows, 0),
            quat: q,
            half: [o.w / cols / 2, H / rows / 2, 0.012],
            mat: Mat.Glass,
            sub: o.glass,
            seed: i | (j << 4) | (cols << 8) | (rows << 12),
            flags: Flag.Pane | Flag.Fixture,
          });
        }
      this.windows.push({
        id,
        centre: c,
        quat: q,
        half: [o.w / 2, H / 2],
        design: o.glass,
        first,
        count: this.e.n - first,
        shape: o.kind,
      });
      if (o.kind !== 'circle')
        for (let j = 1; j < rows; j++)
          this.beam(
            at(o.u - o.w / 2 - 0.05, y0 + (j * H) / rows, 0),
            at(o.u + o.w / 2 + 0.05, y0 + (j * H) / rows, 0),
            0.05,
            0.03,
            Mat.Iron,
            { flags: Flag.NoVoxel | Flag.Fixture },
          );
    }
    if (o.mullion) {
      const n = Math.max(1, Math.round((spring - y0) / 1.2)),
        hh = (top - 0.05 - y0) / n;
      for (let i = 0; i < n; i++)
        this.put({
          pos: at(o.u, y0 + (i + 0.5) * hh, 0),
          quat: q,
          half: [0.065, hh / 2, 0.11],
          mat: o.trim ?? trim,
          flags: Flag.NoVoxel,
        });
    }
    if (o.kind === 'circle' && o.glass !== undefined) {
      // Radial tracery and an inner ring.
      const spokes = 12,
        ri = R * 0.34;
      for (let i = 0; i < spokes; i++) {
        const a = (TAU * i) / spokes,
          m = (R + ri) / 2 + 0.02;
        this.put({
          pos: at(o.u + Math.cos(a) * m, spring + Math.sin(a) * m, 0),
          quat: qmul(q, axisAngle(0, 0, 1, a)),
          half: [(R - ri) / 2 + 0.03, 0.045, 0.1],
          mat: trim,
          flags: Flag.NoVoxel,
        });
        const b = a + Math.PI / spokes,
          k = Math.tan(Math.PI / spokes) * ri;
        this.put({
          pos: at(o.u + Math.cos(b) * ri, spring + Math.sin(b) * ri, 0),
          quat: qmul(q, axisAngle(0, 0, 1, b - Math.PI / 2)),
          half: [k + 0.02, 0.05, 0.11],
          mat: trim,
          flags: Flag.NoVoxel,
        });
      }
    }
    if (o.bars)
      for (let i = 1; i <= 3; i++)
        this.beam(
          at(o.u - o.w / 2 + (i * o.w) / 4, y0 - 0.05, 0),
          at(o.u - o.w / 2 + (i * o.w) / 4, top + 0.05, 0),
          0.035,
          0.035,
          Mat.Iron,
          { flags: Flag.NoVoxel | Flag.Fixture },
        );
  }

  /** Round tower wall made of wedge stones. */
  ring(s: RingSpec): void {
    const nc = Math.round(s.h / (s.course ?? 0.5)),
      ch = s.h / nc,
      rm = s.r - s.t / 2,
      len = s.len ?? 1.05,
      mat = s.mat ?? Mat.Limestone;
    for (const o of s.openings ?? [])
      this.holes.push({
        pos: [s.c[0] + Math.cos(o.a) * rm, s.y + o.y + o.h / 2, s.c[1] + Math.sin(o.a) * rm],
        quat: basisQuat([Math.sin(o.a), 0, -Math.cos(o.a)], [0, 1, 0], [Math.cos(o.a), 0, Math.sin(o.a)]),
        half: [o.w / 2, o.h / 2, s.t / 2 + 0.3],
      });
    let below: number[] = [];
    for (let k = 0; k < nc; k++) {
      const y0 = k * ch,
        y1 = y0 + ch;
      const cuts: [number, number, boolean][] = [];
      for (const o of s.openings ?? []) {
        const b = Math.round(o.y / ch) * ch,
          t = Math.round((o.y + o.h) / ch) * ch;
        const a = ((o.a % TAU) + TAU) % TAU;
        if (y0 >= b - 0.01 && y1 <= t + 0.01) cuts.push([a - o.w / 2 / rm, a + o.w / 2 / rm, true]);
        else if (Math.abs(y0 - t) < 0.01) {
          const e = (o.w / 2 + 0.34) / rm;
          this.wedge(s, a - e, a + e, y0, y1, Mat.Sandstone, 0, 0.015);
          cuts.push([a - e, a + e, false]);
        }
      }
      cuts.sort((p, r) => p[0] - r[0]);
      const spans: [number, number, boolean][] = cuts.length
        ? cuts.map((c, i) => [c[1], i + 1 < cuts.length ? cuts[i + 1]![0] : cuts[0]![0] + TAU, c[2]])
        : [[this.rng.next() * 0.3 + (k & 1 ? 0.15 : 0), 0, false]];
      const js: number[] = [];
      for (const [a0, a1r, jamb] of spans) {
        const a1 = cuts.length ? a1r : a0 + TAU;
        const j = this.joints(a0 * rm, a1 * rm, len, below);
        for (let i = 0; i + 1 < j.length; i++)
          this.wedge(
            s,
            j[i]! / rm,
            j[i + 1]! / rm,
            y0,
            y1,
            jamb && (i === 0 || i + 2 === j.length) ? Mat.Sandstone : mat,
            this.stonePattern(),
          );
        js.push(...j);
      }
      below = js;
    }
  }

  /** One wedge stone of a ring between two angles. */
  wedge(
    s: { c: V2; r: number; t: number; y: number },
    a0: number,
    a1: number,
    y0: number,
    y1: number,
    mat: MatId,
    pattern = 0,
    proud = 0,
  ): number {
    const am = (a0 + a1) / 2,
      rm = s.r - s.t / 2,
      c = Math.cos(am),
      z = Math.sin(am);
    return this.put({
      pos: [s.c[0] + c * rm, s.y + (y0 + y1) / 2, s.c[1] + z * rm],
      quat: basisQuat([z, 0, -c], [0, 1, 0], [c, 0, z]),
      half: [Math.tan((a1 - a0) / 2) * rm, (y1 - y0) / 2, s.t / 2 + proud],
      taper: s.t / 2 / rm,
      mat,
      pattern,
    });
  }

  /** Parapet and merlons along a straight wall top. `side` = +1/-1 selects the face. */
  battlement(a: V2, b: V2, y: number, side: 1 | -1, wallT: number, opt: { gapAt?: number[] } = {}): void {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
      n: V2 = [-d[1], d[0]];
    const t = 0.46,
      off = side * (wallT / 2 - t / 2 + 0.06);
    const P = (u: number): V2 => [a[0] + d[0] * u + n[0] * off, a[1] + d[1] * u + n[1] * off];
    const q = yaw(Math.atan2(-d[1], d[0]));
    this.wall({ a: P(0), b: P(L), y, h: 0.84, t, course: 0.42, len: 1.15, mat: Mat.Limestone, plain: true });
    const pitch = 2.05,
      cnt = Math.max(1, Math.round(L / pitch)),
      step = L / cnt,
      mw = step * 0.6;
    for (let i = 0; i < cnt; i++) {
      const u = (i + 0.5) * step,
        p = P(u);
      if (opt.gapAt?.some((g) => Math.abs(g - u) < step * 0.5)) continue;
      const split = this.rng.range(0.35, 0.65);
      for (const [lo, hi] of [
        [0, split],
        [split, 1],
      ] as const)
        this.put({
          pos: [p[0] + d[0] * mw * ((lo + hi) / 2 - 0.5), y + 0.84 + 0.26, p[1] + d[1] * mw * ((lo + hi) / 2 - 0.5)],
          quat: q,
          half: [(mw * (hi - lo)) / 2, 0.26, t / 2],
          mat: Mat.Limestone,
        });
      this.put({
        pos: [p[0], y + 0.84 + 0.52 + 0.21, p[1]],
        quat: q,
        half: [mw / 2, 0.21, t / 2],
        mat: Mat.Limestone,
        pattern: Pattern.Pair,
      });
      this.put({
        pos: [p[0], y + 0.84 + 0.94 + 0.06, p[1]],
        quat: q,
        half: [mw / 2 + 0.05, 0.06, t / 2 + 0.06],
        mat: Mat.Sandstone,
      });
    }
  }

  ringBattlement(c: V2, r: number, y: number, opt: { skip?: (a: number) => boolean } = {}): void {
    const s = { c, r: r + 0.06, t: 0.46, y },
      n = Math.round((TAU * r) / 2.05);
    const m = n * 2;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < m; i++) {
        const a = ((i + (k & 1) * 0.5) * TAU) / m;
        if (!opt.skip?.(a + Math.PI / m)) this.wedge(s, a, a + TAU / m, k * 0.42, (k + 1) * 0.42, Mat.Limestone);
      }
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        w = (TAU / n) * 0.6;
      if (opt.skip?.(a + w / 2)) continue;
      this.wedge(s, a, a + w * 0.5, 0.84, 1.36, Mat.Limestone);
      this.wedge(s, a + w * 0.5, a + w, 0.84, 1.36, Mat.Limestone);
      this.wedge(s, a, a + w, 1.36, 1.78, Mat.Limestone, Pattern.Pair);
      this.wedge({ ...s, r: s.r + 0.06, t: s.t + 0.12 }, a - 0.012, a + w + 0.012, 1.78, 1.9, Mat.Sandstone);
    }
  }

  /** Flagstones. Rows of random widths; anchored because they lie on earth. */
  flags(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    opt: { size?: number; t?: number; mat?: MatId; anchor?: boolean; skip?: (x: number, z: number) => boolean } = {},
  ): void {
    const size = opt.size ?? 1.1,
      t = opt.t ?? 0.24,
      mat = opt.mat ?? Mat.Slab;
    const rows = Math.round((z1 - z0) / size),
      rh = (z1 - z0) / rows;
    let below: number[] = [];
    for (let r = 0; r < rows; r++) {
      const j = this.joints(x0, x1, size * 1.12, below);
      below = j;
      for (let i = 0; i + 1 < j.length; i++) {
        const cx = (j[i]! + j[i + 1]!) / 2,
          cz = z0 + (r + 0.5) * rh;
        if (opt.skip?.(cx, cz)) continue;
        this.box([cx, top - t / 2, cz], [(j[i + 1]! - j[i]!) / 2, t / 2, rh / 2], mat, {
          flags: opt.anchor === false ? 0 : Flag.Anchor,
        });
      }
    }
  }

  /** Barrel vault along z between x0 and x1, springing at y. */
  vault(x0: number, x1: number, z0: number, z1: number, y: number, t: number, mat: MatId = Mat.Limestone): void {
    const r = (x1 - x0) / 2,
      cx = (x0 + x1) / 2,
      n = Math.round((Math.PI * (r + t / 2)) / 0.55) | 1,
      m = Math.max(1, Math.round((z1 - z0) / 1.05));
    for (let i = 0; i < n; i++) {
      const a0 = (Math.PI * i) / n,
        a1 = (Math.PI * (i + 1)) / n,
        am = (a0 + a1) / 2,
        k = Math.tan((a1 - a0) / 2),
        rm = r + t / 2;
      const j = this.joints(z0, z1, (z1 - z0) / m, i & 1 ? [z0 + (z1 - z0) / 2] : []);
      for (let s = 0; s + 1 < j.length; s++) {
        // local x tangent, y radial, z along the vault
        this.put({
          pos: [cx + Math.cos(am) * rm, y + Math.sin(am) * rm, (j[s]! + j[s + 1]!) / 2],
          quat: axisAngle(0, 0, 1, am - Math.PI / 2),
          half: [k * rm, t / 2, (j[s + 1]! - j[s]!) / 2],
          slantL: (-k * t) / 2,
          slantR: (k * t) / 2,
          mat,
        });
      }
    }
  }

  /** Solid stone steps cantilevered from a wall. `dir` = climbing direction, `side` = from wall outwards. */
  wallStairs(p: Vec3, dir: V2, side: V2, n: number, rise: number, run: number, width: number): void {
    const q = yaw(Math.atan2(-side[1], side[0]));
    for (let i = 0; i < n; i++) {
      const y = p[1] + (i + 1) * rise,
        u = (i + 0.5) * run;
      // Tail of each step is built 0.35 m into the wall.
      this.box(
        [
          p[0] + dir[0] * u + side[0] * (width / 2 - 0.17),
          y - rise * 0.62,
          p[2] + dir[1] * u + side[1] * (width / 2 - 0.17),
        ],
        [width / 2 + 0.17, rise * 0.62, run / 2 + 0.03],
        Mat.Sandstone,
        { quat: q },
      );
    }
  }

  /** Straight timber stair: two stringers and plank treads. `p` is the middle of the foot. */
  timberStairs(p: Vec3, dir: V2, n: number, rise: number, run: number, width: number): void {
    const s: V2 = [-dir[1], dir[0]],
      q = yaw(Math.atan2(-s[1], s[0])),
      H = n * rise,
      L = n * run;
    for (const g of [1, -1] as const) {
      const o = g * (width / 2 - 0.05);
      this.beam(
        [p[0] + s[0] * o + dir[0] * 0.02, p[1] + 0.05, p[2] + s[1] * o + dir[1] * 0.02],
        [p[0] + s[0] * o + dir[0] * L, p[1] + H - 0.14, p[2] + s[1] * o + dir[1] * L],
        0.08,
        0.26,
        Mat.Oak,
        { segs: n > 9 ? 2 : 1 },
      );
    }
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * run;
      this.box(
        [p[0] + dir[0] * u, p[1] + (i + 1) * rise - 0.03, p[2] + dir[1] * u],
        [width / 2, 0.03, run / 2 + 0.025],
        Mat.Plank,
        { quat: q },
      );
    }
  }

  /** Stair winding round a tower. Newel stair unless `open`. */
  spiral(
    c: V2,
    rIn: number,
    rOut: number,
    y0: number,
    steps: number,
    rise: number,
    perTurn: number,
    a0: number,
    sgn: 1 | -1,
    open = false,
  ): void {
    const da = TAU / perTurn;
    for (let i = 0; i < steps; i++) {
      const a = a0 + sgn * i * da,
        rm = (rIn + rOut) / 2,
        h = (rOut - rIn) / 2 + 0.12,
        cs = Math.cos(a),
        sn = Math.sin(a);
      const hx = Math.tan(da / 2) * rm * 1.12;
      this.put({
        pos: [c[0] + cs * rm, y0 + (i + 1) * rise - rise * 0.52, c[1] + sn * rm],
        quat: basisQuat([sn, 0, -cs], [0, 1, 0], [cs, 0, sn]),
        half: [hx, rise * 0.52, h],
        taper: Math.min(0.92, h / rm),
        mat: Mat.Sandstone,
      });
    }
    if (open) return;
    const H = steps * rise + 1,
      n = Math.round(H / 0.9);
    for (let i = 0; i < n; i++)
      this.cyl([c[0], y0 - 0.2 + ((i + 0.5) * H) / n, c[1]], rIn + 0.04, H / n / 2, Mat.Limestone);
  }

  // ----------------------------------------------------------------- roofs

  /**
   * Pitched slate roof on rafters with trusses. `cx,cz` centre, ridge along z.
   * Panels rest on rafters, rafters on the walls and ridge, trusses tie the walls.
   */
  gableRoof(
    cx: number,
    z0: number,
    z1: number,
    halfSpan: number,
    eaves: number,
    pitch: number,
    opt: { bay?: number; trussEvery?: number; brace?: number; overE?: number; overW?: number; gableT?: number } = {},
  ): void {
    const bay = opt.bay ?? 1.6,
      n = Math.round((z1 - z0) / bay),
      bz = (z1 - z0) / n;
    const cs = Math.cos(pitch),
      sn = Math.sin(pitch),
      tan = sn / cs,
      ridge = eaves + 0.12 + halfSpan * tan;
    const every = opt.trussEvery ?? 2,
      T = 0.1,
      gt = opt.gableT ?? 0;
    for (const g of [1, -1] as const) {
      const over = (g > 0 ? opt.overE : opt.overW) ?? 0.45;
      const slope = (halfSpan + over) / cs,
        rows = Math.max(2, Math.round(slope / 1.5)),
        ph = slope / rows;
      const N: Vec3 = [g * sn, cs, 0],
        D: Vec3 = [g * cs, -sn, 0],
        X = v3.cross(N, D),
        q = basisQuat(X, N, D);
      for (let i = 0; i < n; i++)
        for (let r = 0; r < rows; r++) {
          const s = (r + 0.5) * ph;
          const p: Vec3 = [
            cx + D[0] * s + (N[0] * T) / 2,
            ridge + D[1] * s + (N[1] * T) / 2 + (r & 1 ? 0.012 : 0),
            z0 + (i + 0.5) * bz,
          ];
          this.put({ pos: p, quat: q, half: [bz / 2, T / 2, ph / 2 + 0.03], mat: Mat.Slate });
        }
      for (let i = 0; i <= n; i++) {
        const z = Math.min(z1 - 0.09, Math.max(z0 + 0.09, z0 + i * bz));
        const a: Vec3 = [cx + N[0] * -0.1, ridge + N[1] * -0.1, z],
          b = v3.addScaled(a, D, slope - 0.12);
        this.beam(a, b, 0.17, 0.2, Mat.Oak, { up: N, segs: 2 });
      }
    }
    this.beam([cx, ridge - 0.32, z0 + gt], [cx, ridge - 0.32, z1 - gt], 0.16, 0.3, Mat.Oak, {
      segs: Math.max(2, Math.round((z1 - z0) / 3.2)),
    });
    // Ridge cap stones.
    for (let i = 0; i < n; i++)
      this.box([cx, ridge + 0.1, z0 + (i + 0.5) * bz], [0.17, 0.09, bz / 2 - 0.005], Mat.Darkstone, {
        flags: Flag.NoVoxel,
      });
    const tieY = eaves + 0.17;
    for (let i = every; i < n; i += every) {
      const z = z0 + i * bz,
        hs = halfSpan - 0.35;
      this.beam([cx - hs, tieY, z], [cx + hs, tieY, z], 0.26, 0.32, Mat.Oak, { segs: 3 });
      const top = ridge - 0.47;
      this.beam([cx, tieY + 0.16, z], [cx, top, z], 0.22, 0.22, Mat.Oak);
      for (const g of [1, -1] as const) {
        const f = 0.55,
          px = halfSpan * f,
          py = ridge - px * tan - 0.3;
        this.beam([cx + g * 0.1, tieY + 0.5, z], [cx + g * px, py, z], 0.16, 0.18, Mat.Oak);
        if (opt.brace) {
          // Arched brace from a stone corbel to the tie beam.
          const wx = halfSpan - 1.0,
            by = eaves - opt.brace;
          this.beam(
            [cx + g * (wx - 0.02), by, z],
            [cx + g * (wx - opt.brace * 0.52), eaves - opt.brace * 0.28, z],
            0.2,
            0.24,
            Mat.Oak,
          );
          this.beam(
            [cx + g * (wx - opt.brace * 0.47), eaves - opt.brace * 0.33, z],
            [cx + g * (wx - opt.brace * 1.25), eaves + 0.03, z],
            0.2,
            0.24,
            Mat.Oak,
          );
          this.box([cx + g * (wx - 0.13), by - 0.18, z], [0.18, 0.2, 0.2], Mat.Sandstone);
        }
      }
    }
  }

  /** Conical slate roof on a round tower. */
  coneRoof(c: V2, r: number, y: number, h: number, sides = 14): void {
    const R = r + 0.5,
      H = h * (R / r),
      slope = Math.hypot(R, H),
      rows = Math.max(3, Math.round(slope / 1.55)),
      k = Math.tan(Math.PI / sides);
    const apex = y + H - 0.35,
      T = 0.09;
    for (let i = 0; i < sides; i++) {
      const a = (TAU * (i + 0.5)) / sides,
        o: Vec3 = [Math.cos(a), 0, Math.sin(a)];
      const up = v3.norm([-o[0] * R, H, -o[2] * R]),
        N = v3.norm([o[0] * H, R, o[2] * H]),
        X = v3.cross(up, N),
        q = basisQuat(X, up, N);
      for (let j = 0; j < rows; j++) {
        const f0 = (j + (j ? 0 : 0.06)) / rows,
          f1 = (j + 1) / rows,
          fm = (f0 + f1) / 2;
        const p: Vec3 = [
          c[0] + o[0] * R * fm + N[0] * (T / 2 + (j & 1) * 0.012),
          apex - H * fm + (N[1] * T) / 2,
          c[1] + o[2] * R * fm + N[2] * (T / 2 + (j & 1) * 0.012),
        ];
        const w = k * R;
        this.put({
          pos: p,
          quat: q,
          half: [w * fm, (slope * (f1 - f0)) / 2 + 0.02, T / 2],
          slantL: (w * (f1 - f0)) / 2,
          slantR: (-w * (f1 - f0)) / 2,
          mat: Mat.Slate,
        });
      }
      const b = (TAU * i) / sides,
        e: Vec3 = [Math.cos(b), 0, Math.sin(b)],
        w1 = R / Math.cos(Math.PI / sides) - 0.12;
      const top: Vec3 = [c[0] + e[0] * 0.14, apex - 0.42, c[1] + e[2] * 0.14],
        bot: Vec3 = [c[0] + e[0] * w1, apex - H * (w1 / (R / Math.cos(Math.PI / sides))) - 0.14, c[1] + e[2] * w1];
      this.beam(top, bot, 0.12, 0.15, Mat.Oak, { segs: 2 });
    }
    this.beam([c[0], apex - 1.6, c[1]], [c[0], apex + 0.5, c[1]], 0.2, 0.2, Mat.Oak);
    // Wall plate, deep enough to reach from the masonry to the underside of the rafters.
    const w1 = R / Math.cos(Math.PI / sides) - 0.12,
      y0 = apex - 0.42,
      y1 = apex - H * (w1 / (R / Math.cos(Math.PI / sides))) - 0.14,
      rr = r - 0.3,
      under = y0 + ((rr - 0.14) / (w1 - 0.14)) * (y1 - y0) - 0.075 * Math.hypot(1, (y0 - y1) / (w1 - 0.14)),
      hp = Math.max(0.12, under - y);
    for (let i = 0; i < sides; i++) {
      const a0 = (TAU * i) / sides,
        a1 = (TAU * (i + 1)) / sides;
      this.beam(
        [c[0] + Math.cos(a0) * rr, y + hp / 2, c[1] + Math.sin(a0) * rr],
        [c[0] + Math.cos(a1) * rr, y + hp / 2, c[1] + Math.sin(a1) * rr],
        0.22,
        hp,
        Mat.Oak,
      );
    }
    this.cyl([c[0], apex + 0.62, c[1]], 0.09, 0.14, Mat.Brass, { flags: Flag.NoVoxel });
    this.beam([c[0], apex + 0.74, c[1]], [c[0], apex + 1.7, c[1]], 0.035, 0.035, Mat.Iron, { flags: Flag.NoVoxel });
  }

  /** Boards filling a disc, optionally only the half facing `dir`. */
  discDeck(c: V2, r: number, top: number, dir?: number, depth = 0): void {
    const w = 0.36,
      a = dir ?? 0,
      ux = Math.cos(a),
      uz = Math.sin(a),
      px = -uz,
      pz = ux;
    const s0 = dir === undefined ? -r : -depth,
      n = Math.round((r - s0) / w),
      rw = (r - s0) / n;
    const q = yaw(Math.atan2(-pz, px));
    for (let i = 0; i < n; i++) {
      const s = s0 + (i + 0.5) * rw,
        e = Math.min(Math.abs(s) + rw / 2, r),
        ch = Math.sqrt(Math.max(0, r * r - e * e)) + 0.02;
      if (ch < 0.2) continue;
      const m = ch > 1.3 ? 2 : 1;
      for (let j = 0; j < m; j++) {
        const t = m === 1 ? 0 : (j - 0.5) * ch;
        this.box(
          [c[0] + ux * s + px * t, top - 0.035, c[1] + uz * s + pz * t],
          [ch / m - 0.002, 0.035, rw / 2 - 0.003],
          Mat.Plank,
          { quat: q },
        );
      }
    }
    // Joists run across the boards, from wall to wall or to the trimmer along the open edge.
    const y = top - 0.07 - 0.12;
    const P = (s: number, t: number): Vec3 => [c[0] + ux * s + px * t, y, c[1] + uz * s + pz * t];
    for (const f of [-0.58, 0, 0.58]) {
      const t = f * r,
        ext = Math.sqrt(r * r - t * t) + 0.02;
      this.beam(P(dir === undefined ? -ext : -depth + 0.24, t), P(ext, t), 0.2, 0.24, Mat.Oak, { segs: 2 });
    }
    if (dir !== undefined) {
      const e = Math.sqrt(r * r - depth * depth) + 0.02;
      this.beam(P(-depth + 0.12, -e), P(-depth + 0.12, e), 0.24, 0.24, Mat.Oak, { segs: 2 });
    }
  }

  /** Slate lean-to roof between a high and a low edge, both along z. */
  leanTo(xHi: number, yHi: number, xLo: number, yLo: number, z0: number, z1: number, mat: MatId = Mat.Slate): void {
    const g = Math.sign(xLo - xHi) as 1 | -1,
      run = Math.abs(xLo - xHi),
      drop = yHi - yLo,
      len = Math.hypot(run, drop),
      cs = run / len,
      sn = drop / len;
    const N: Vec3 = [g * sn, cs, 0],
      D: Vec3 = [g * cs, -sn, 0],
      q = basisQuat(v3.cross(N, D), N, D);
    const n = Math.round((z1 - z0) / 1.6),
      bz = (z1 - z0) / n,
      rows = Math.max(2, Math.round(len / 1.5)),
      ph = len / rows,
      T = 0.1;
    for (let i = 0; i < n; i++)
      for (let r = 0; r < rows; r++) {
        const s = (r + 0.5) * ph;
        this.put({
          pos: [xHi + D[0] * s + (N[0] * T) / 2, yHi + D[1] * s + (N[1] * T) / 2, z0 + (i + 0.5) * bz],
          quat: q,
          half: [bz / 2, T / 2, ph / 2 + 0.02],
          mat,
        });
      }
    for (let i = 0; i <= n; i++) {
      const z = Math.min(z1 - 0.08, Math.max(z0 + 0.08, z0 + i * bz));
      const a: Vec3 = [xHi - N[0] * 0.09, yHi - N[1] * 0.09, z];
      this.beam(a, v3.addScaled(a, D, len - 0.08), 0.13, 0.18, Mat.Oak, { up: N });
    }
  }

  // ------------------------------------------------------------- fixtures

  torch(p: Vec3, out: V2, opt: { intensity?: number } = {}): number {
    const i = this.gen('torch', [p[0] + out[0] * 0.17, p[1], p[2] + out[1] * 0.17], {
      rot: Math.atan2(out[0], out[1]),
      flags: Flag.Fixture | Flag.Ghost,
    });
    this.lights.push({
      kind: 'torch',
      elem: i,
      offset: [0, 0.42, 0.1],
      color: [1, 0.58, 0.27],
      intensity: 14 * (opt.intensity ?? 1),
      radius: 9,
      flame: 0.3,
    });
    return i;
  }

  cloth(pos: Vec3, out: V2, w: number, h: number, design: number, kind: ClothDef['kind']): void {
    this.cloths.push({ pos, out, w, h, design, kind });
    // The rod it hangs from is a real element so losing the wall drops the cloth.
    const s: V2 = [-out[1], out[0]];
    if (kind === 'banner' || kind === 'tapestry' || kind === 'curtain') {
      const slim = kind === 'curtain',
        t = slim ? 0.022 : 0.045;
      const rod = this.beam(
        [pos[0] - s[0] * (w / 2 + 0.12), pos[1] + 0.03, pos[2] - s[1] * (w / 2 + 0.12)],
        [pos[0] + s[0] * (w / 2 + 0.12), pos[1] + 0.03, pos[2] + s[1] * (w / 2 + 0.12)],
        t,
        t,
        slim ? Mat.Champagne : Mat.Oak,
        { flags: Flag.NoVoxel | Flag.Fixture | Flag.Ghost },
      );
      this.cloths[this.cloths.length - 1]!.elem = rod[0]!;
    }
  }

  room(name: RoomDef['name'], lo: Vec3, hi: Vec3, kind: RoomDef['kind']): void {
    this.rooms.push({ name, lo, hi, kind });
  }

  /** Transform helper for furniture built in a local frame. */
  local(origin: Vec3, rot: number): (x: number, y: number, z: number) => Vec3 {
    const q = yaw(rot);
    return (x, y, z) => v3.add(origin, qrotv(q, [x, y, z]));
  }
}
