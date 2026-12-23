import { Flag, Pattern, Shape } from '../../shared/elements';
import { Mat, type MatId } from '../../shared/materials';
import { Tone } from '../../shared/tones';
import { axisAngle, qmul, yaw, type Quat, type Vec3 } from '../../shared/vec';
import type { Builder, V2 } from '../builder';
import { GEN, Gen } from '../../shared/gen';
import { props } from '../../shared/props';
import type { GroupKind, LightDef } from '../types';

export interface Look {
  tone?: number;
  pattern?: number;
  flags?: number;
  quat?: Quat;
  sub?: number;
}
const TAU = Math.PI * 2;

/** Rotation that turns +x into direction (dx, dz). */
export const along = (dx: number, dz: number): number => Math.atan2(-dz, dx);

/**
 * Local frame for one piece of furniture: origin on the floor, +z faces the front.
 * Everything is described by centre and full size, which reads like a drawing.
 */
export class Frame {
  readonly q: Quat;
  readonly at: (x: number, y: number, z: number) => Vec3;
  constructor(
    readonly b: Builder,
    readonly o: Vec3,
    readonly rot: number,
  ) {
    this.q = yaw(rot);
    this.at = b.local(o, rot);
  }
  box(c: Vec3, size: Vec3, mat: MatId, l: Look = {}): number {
    return this.b.box(this.at(...c), [size[0] / 2, size[1] / 2, size[2] / 2], mat, {
      ...l,
      quat: l.quat ? qmul(this.q, l.quat) : this.q,
      flags: (l.flags ?? 0) | Flag.NoVoxel,
    });
  }
  /** Standing cylinder: centre, radius, height. */
  cyl(c: Vec3, r: number, h: number, mat: MatId, l: Look = {}): number {
    return this.b.cyl(this.at(...c), r, h / 2, mat, {
      ...l,
      quat: l.quat ? qmul(this.q, l.quat) : this.q,
      flags: (l.flags ?? 0) | Flag.NoVoxel,
    });
  }
  /** Rod between two points. */
  rod(p: Vec3, q: Vec3, r: number, mat: MatId, l: Look = {}): number {
    const a = this.at(...p),
      b = this.at(...q),
      d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      L = Math.hypot(...d);
    return this.b.cyl([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r, L / 2, mat, {
      ...l,
      quat: upTo([d[0] / L, d[1] / L, d[2] / L]),
      flags: (l.flags ?? 0) | Flag.NoVoxel,
    });
  }
  /** Generated or scanned object standing at a point of this frame. */
  gen(id: string, c: Vec3, rot = 0, l: Look & { scale?: number } = {}): number {
    return this.b.gen(id, this.at(...c), { rot: this.rot + rot, ...l });
  }
  prop(id: string, c: Vec3, rot = 0, l: Look & { scale?: number } = {}): number {
    const p = this.at(...c);
    return this.b.prop(id, p[0], p[1], p[2], this.rot + rot, l);
  }
  /**
   * Stand an object, scanned or generated, on a surface at height c[1]. Outside of a piece of
   * furniture it is a body of its own.
   */
  set(id: string, c: Vec3, rot = 0, l: Look & { scale?: number } = {}): number {
    if (props().index.has(id)) return this.prop(id, [c[0], c[1] + 0.001, c[2]], rot, l);
    const k = Gen[id];
    if (k === undefined) throw new Error(`unknown object ${id}`);
    const p = this.at(c[0], c[1] + 0.001 + GEN[k]!.half[1] * (l.scale ?? 1), c[2]);
    return this.b.gen(id, p, { rot: this.rot + rot, loose: true, ...l });
  }
  /** The same, but fixed to the building. */
  fix(id: string, c: Vec3, rot = 0, l: Look & { scale?: number } = {}): number {
    const k = Gen[id]!,
      p = this.at(c[0], c[1] + GEN[k]!.half[1] * (l.scale ?? 1), c[2]);
    return this.b.gen(id, p, { rot: this.rot + rot, ...l, flags: (l.flags ?? 0) | Flag.Fixture });
  }
  /** Frame on top of this one. */
  sub(c: Vec3, rot = 0): Frame {
    return new Frame(this.b, this.at(...c), this.rot + rot);
  }
  body(kind: GroupKind, f: () => void): void {
    this.b.body(kind, f);
  }
  /** Single part that lies around loose. */
  bit(f: () => void): void {
    this.b.body('prop', f);
  }
}
/** Rotation that turns +y into a unit vector. */
export function upTo(d: Vec3): Quat {
  const c = d[1];
  if (c < -0.9999) return axisAngle(1, 0, 0, Math.PI);
  const s = Math.hypot(d[0], d[2]);
  return s < 1e-6 ? [0, 0, 0, 1] : axisAngle(d[2] / s, 0, -d[0] / s, Math.acos(Math.min(1, c)));
}
export const tilt = (x: number, y: number, z: number): Quat =>
  qmul(axisAngle(0, 1, 0, y), qmul(axisAngle(1, 0, 0, x), axisAngle(0, 0, 1, z)));

export interface Bulb {
  color?: Vec3;
  power?: number;
  radius?: number;
  offset?: Vec3;
}
export const WARM: Vec3 = [1, 0.74, 0.46],
  SOFT: Vec3 = [1, 0.84, 0.66],
  COOL: Vec3 = [0.8, 0.92, 1];
/** Attach a light to an element. */
export function light(b: Builder, elem: number, o: Bulb = {}): void {
  b.lights.push({
    kind: 'electric',
    elem,
    offset: o.offset ?? [0, 0, 0],
    color: o.color ?? WARM,
    intensity: o.power ?? 5,
    radius: o.radius ?? 7,
    flame: 0,
  } satisfies LightDef);
}

/** Recessed lamp in a ceiling whose underside is at `y`. */
export function spot(b: Builder, x: number, y: number, z: number, r = 0.055): number {
  b.cyl([x, y - 0.004, z], r + 0.014, 0.004, Mat.Champagne, { flags: FIX });
  return b.cyl([x, y - 0.007, z], r, 0.004, Mat.Glow, { flags: FIX, pattern: Pattern.Lit, tone: Tone.warm });
}
/** Trim that hangs on its neighbour and carries nothing. */
export const FIX = Flag.Fixture | Flag.Ghost | Flag.NoVoxel;
/** Held by its neighbour like FIX, but solid to the touch. */
export const HANG = Flag.Fixture | Flag.NoVoxel;

export interface Opening {
  /** Distance from the start of the wall to the middle, width, height of the opening; `sill` = height above the floor. */
  at: number;
  w: number;
  h: number;
  sill?: number;
}
export interface WallSpec {
  a: V2;
  b: V2;
  y: number;
  h: number;
  t?: number;
  mat?: MatId;
  tone?: number;
  /** Finish of single sides instead of paint: left of the direction a -> b, and right of it. */
  left?: Panels;
  right?: Panels;
  open?: Opening[];
  /** Size of the boards. */
  w?: number;
  course?: number;
  flags?: number;
  /** Leave out skirting boards. */
  bare?: boolean;
}
export interface Panels {
  mat: MatId;
  tone?: number;
  w?: number;
  h?: number;
  t?: number;
  /** Thin metal strips between the panels. */
  strip?: number;
  /** Only this stretch along the wall. */
  from?: number;
  to?: number;
}

/** Drywall between two points: boards three courses high with openings and skirting. */
export function wall(b: Builder, s: WallSpec): void {
  const d: V2 = [s.b[0] - s.a[0], s.b[1] - s.a[1]],
    L = Math.hypot(...d),
    u: V2 = [d[0] / L, d[1] / L],
    rot = along(...u),
    q = yaw(rot),
    t = s.t ?? 0.2,
    open = [...(s.open ?? [])].sort((p, o) => p.at - o.at),
    at = (l: number, y: number, side: number): Vec3 => [
      s.a[0] + u[0] * l - u[1] * side,
      y,
      s.a[1] + u[1] * l + u[0] * side,
    ];
  // Heights where something changes.
  const ys = new Set([0, s.h]);
  for (const o of open) {
    ys.add(o.sill ?? 0);
    ys.add(Math.min(s.h, (o.sill ?? 0) + o.h));
  }
  const cuts = [...ys].sort((p, o) => p - o),
    course = s.course ?? 1.07;
  const rows: [number, number][] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const y0 = cuts[i]!,
      y1 = cuts[i + 1]!,
      n = Math.max(1, Math.round((y1 - y0) / course));
    for (let k = 0; k < n; k++) rows.push([y0 + ((y1 - y0) * k) / n, y0 + ((y1 - y0) * (k + 1)) / n]);
  }
  const spans = (y0: number, y1: number, from = 0, to = L): [number, number][] => {
    let out: [number, number][] = [[from, to]];
    for (const o of open) {
      const lo = o.sill ?? 0;
      if (y1 <= lo + 0.01 || y0 >= lo + o.h - 0.01) continue;
      out = out.flatMap(([p, r]): [number, number][] => [
        [p, Math.min(r, o.at - o.w / 2)],
        [Math.max(p, o.at + o.w / 2), r],
      ]);
    }
    return out.filter(([p, r]) => r - p > 0.04);
  };
  const W = s.w ?? 1.2;
  rows.forEach(([y0, y1], r) => {
    for (const [p0, p1] of spans(y0, y1)) {
      const n = Math.max(1, Math.round((p1 - p0) / W)),
        shift = r % 2 && n > 1 ? 0.5 : 0;
      let p = p0;
      for (let k = 0; k < n + (shift ? 1 : 0); k++) {
        const e = Math.min(p1, p0 + ((p1 - p0) * (k + 1 - shift)) / n);
        if (e - p < 0.03) continue;
        b.box(
          at((p + e) / 2, s.y + (y0 + y1) / 2, 0),
          [(e - p) / 2 - 0.001, (y1 - y0) / 2 - 0.001, t / 2],
          s.mat ?? Mat.Gypsum,
          {
            quat: q,
            tone: s.tone,
            flags: s.flags,
          },
        );
        p = e;
      }
    }
  });
  for (const [side, f] of [
    [-1, s.left],
    [1, s.right],
  ] as const) {
    if (f) clad(b, at, spans, q, s, t, side, f, L);
    if (s.bare) continue;
    for (const [p0, p1] of spans(0, 0.1)) {
      if (f && (f.from ?? 0) <= p0 + 0.05 && (f.to ?? L) >= p1 - 0.05) continue;
      const n = Math.max(1, Math.round((p1 - p0) / 2.6));
      for (let k = 0; k < n; k++)
        b.box(
          at(p0 + ((p1 - p0) * (k + 0.5)) / n, s.y + 0.05, side * (t / 2 + 0.007)),
          [(p1 - p0) / n / 2 - 0.001, 0.05, 0.007],
          Mat.Lacquer,
          {
            quat: q,
            tone: Tone.white,
            flags: FIX,
          },
        );
    }
  }
}
function clad(
  b: Builder,
  at: (l: number, y: number, side: number) => Vec3,
  spans: (y0: number, y1: number, from?: number, to?: number) => [number, number][],
  q: Quat,
  s: WallSpec,
  t: number,
  side: number,
  f: Panels,
  L: number,
): void {
  const T = f.t ?? 0.024,
    ph = f.h ?? 1.6,
    n = Math.max(1, Math.round(s.h / ph));
  const cuts = new Set<number>();
  for (let k = 0; k <= n; k++) cuts.add((s.h * k) / n);
  for (const o of s.open ?? []) {
    if (o.sill) cuts.add(o.sill);
    cuts.add(Math.min(s.h, (o.sill ?? 0) + o.h));
  }
  const ys = [...cuts].sort((p, o) => p - o).filter((y, i, a) => !i || y - a[i - 1]! > 0.05);
  for (let r = 0; r + 1 < ys.length; r++) {
    const y0 = ys[r]!,
      y1 = ys[r + 1]!;
    for (const [p0, p1] of spans(y0, y1, f.from ?? 0, f.to ?? L)) {
      const m = Math.max(1, Math.round((p1 - p0) / (f.w ?? 1.2)));
      for (let k = 0; k < m; k++) {
        const w = (p1 - p0) / m;
        b.box(
          at(p0 + w * (k + 0.5), s.y + (y0 + y1) / 2, side * (t / 2 + T / 2)),
          [w / 2 - (f.strip ? f.strip / 2 : 0.0008), (y1 - y0) / 2 - 0.0008, T / 2],
          f.mat,
          {
            quat: side < 0 ? qmul(q, yaw(Math.PI)) : q,
            tone: f.tone,
            flags: Flag.Fixture | Flag.NoVoxel,
          },
        );
        if (f.strip && k + 1 < m)
          b.box(
            at(p0 + w * (k + 1), s.y + (y0 + y1) / 2, side * (t / 2 + T / 2 + 0.002)),
            [f.strip / 2, (y1 - y0) / 2, T / 2],
            Mat.Champagne,
            {
              quat: q,
              flags: FIX,
            },
          );
      }
    }
  }
}

/** Flush door leaf with frame and lever handles. `hinge` on the floor, `dir` along the closed leaf. */
export function door(
  b: Builder,
  hinge: Vec3,
  dir: V2,
  w: number,
  h: number,
  name: string,
  swing: 1 | -1,
  mat: MatId = Mat.Oakwood,
  opt: { tone?: number; frame?: boolean; t?: number } = {},
): void {
  const rot = along(...dir),
    at = b.local(hinge, rot),
    q = yaw(rot),
    t = opt.t ?? 0.2;
  if (opt.frame !== false)
    for (const s of [1, -1]) {
      const z = s * (t / 2 + 0.006);
      for (const x of [-0.035, w + 0.035])
        b.box(at(x, h / 2 + 0.03, z), [0.035, h / 2 + 0.03, 0.008], Mat.Lacquer, {
          quat: q,
          tone: Tone.white,
          flags: FIX,
        });
      b.box(at(w / 2, h + 0.035, z), [w / 2, 0.035, 0.008], Mat.Lacquer, { quat: q, tone: Tone.white, flags: FIX });
    }
  const g = b.body('door', () => {
    b.box(at(w / 2, h / 2 + 0.004, 0), [w / 2 - 0.006, h / 2 - 0.006, 0.022], mat, { quat: q, tone: opt.tone });
    for (const s of [1, -1]) {
      b.cyl(at(w - 0.07, h * 0.45, s * 0.028), 0.024, 0.006, Mat.Champagne, {
        quat: qmul(q, axisAngle(1, 0, 0, Math.PI / 2)),
        flags: LOOSE,
      });
      b.box(at(w - 0.12, h * 0.45, s * 0.05), [0.062, 0.009, 0.007], Mat.Champagne, { quat: q, flags: LOOSE });
    }
  });
  b.doors.push({
    group: g.id,
    hinge,
    min: swing > 0 ? 0 : -1.75,
    max: swing > 0 ? 1.75 : 0,
    centre: at(w / 2, h * 0.45, 0),
    name,
  });
}
/** Little parts of movable things. */
export const LOOSE = Flag.NoVoxel;
export const ring = (n: number, f: (a: number, i: number) => void, a0 = 0): void => {
  for (let i = 0; i < n; i++) f(a0 + (i / n) * TAU, i);
};
export { Shape };
