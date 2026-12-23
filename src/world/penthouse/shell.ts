import { Flag, Pattern } from '../../shared/elements';
import { Mat, type MatId } from '../../shared/materials';
import { Tone } from '../../shared/tones';
import { yaw, type Vec3 } from '../../shared/vec';
import type { Builder, V2 } from '../builder';
import { along, FIX, light, SOFT, spot, WARM } from './kit';
import {
  CLEAR,
  CORNER,
  CORNERS,
  FACADE,
  FAN,
  GLASS,
  hollow,
  ISLAND,
  off,
  POOL,
  RINGS,
  ROOF,
  type Seg,
  SLAB,
  SPA,
  STAIRS,
  TERRACE,
  XS,
  Y44,
  Y45,
  Y46,
  ZS,
} from './plan';

type Finish = (x: number, z: number) => MatId | null;
const STEP = CORNER / RINGS;

/** Trapezoid between two lines of the façade path, `d0` and `d1` metres outside the glass. */
export function band(
  b: Builder,
  s: Seg,
  d0: number,
  d1: number,
  y: number,
  h: number,
  mat: MatId,
  opt: { tone?: number; flags?: number; pattern?: number } = {},
): number {
  const p0 = off(s.a, s.na, d0),
    q0 = off(s.b, s.nb, d0),
    p1 = off(s.a, s.na, d1),
    q1 = off(s.b, s.nb, d1),
    l0 = Math.hypot(q0[0] - p0[0], q0[1] - p0[1]),
    l1 = Math.hypot(q1[0] - p1[0], q1[1] - p1[1]),
    c: Vec3 = [(p0[0] + q0[0] + p1[0] + q1[0]) / 4, y - h / 2, (p0[1] + q0[1] + p1[1] + q1[1]) / 4],
    m: V2 = [(p1[0] + q1[0] - p0[0] - q0[0]) / 2, (p1[1] + q1[1] - p0[1] - q0[1]) / 2];
  return b.put({
    pos: c,
    quat: yaw(along(s.b[0] - s.a[0], s.b[1] - s.a[1])),
    half: [(l0 + l1) / 4 - 0.0008, h / 2, Math.hypot(...m) / 2 - 0.0008],
    taper: (l1 - l0) / (l1 + l0),
    mat,
    ...opt,
  });
}

/** Floor inside the glass line: rows of tiles in the middle, fans in the round corners. */
export function slab(b: Builder, y: number, finish: Finish, h = SLAB): void {
  const lay = (x0: number, x1: number, z0: number, z1: number): void => {
    const x = (x0 + x1) / 2,
      z = (z0 + z1) / 2,
      mat = finish(x, z);
    if (mat !== null) b.box([x, y - h / 2, z], [(x1 - x0) / 2 - 0.0008, h / 2, (z1 - z0) / 2 - 0.0008], mat);
  };
  const xs = XS,
    zs = ZS,
    X = xs[xs.length - 1]!,
    Z = zs[zs.length - 1]!;
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let k = 0; k + 1 < zs.length; k++) lay(xs[i]!, xs[i + 1]!, zs[k]!, zs[k + 1]!);
    for (let r = 0; r < RINGS; r++) {
      lay(xs[i]!, xs[i + 1]!, Z + r * STEP, Z + (r + 1) * STEP);
      lay(xs[i]!, xs[i + 1]!, -Z - (r + 1) * STEP, -Z - r * STEP);
    }
  }
  for (let r = 0; r < RINGS; r++)
    for (let k = 0; k + 1 < zs.length; k++) {
      lay(X + r * STEP, X + (r + 1) * STEP, zs[k]!, zs[k + 1]!);
      lay(-X - (r + 1) * STEP, -X - r * STEP, zs[k]!, zs[k + 1]!);
    }
  CORNERS.forEach(([cx, cz], q) => {
    // Quarter that points away from the middle.
    const a0 = [0, -Math.PI / 2, Math.PI, Math.PI / 2][q]!;
    for (let r = 0; r < RINGS; r++) {
      // Five wide wedges in the middle; they reach a little under the finer ring around them.
      const n = r ? FAN : FAN / 2,
        r0 = r * STEP,
        r1 = r0 + STEP + (r ? 0 : 0.017),
        w = Math.PI / 2 / n;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i + 0.5) * w,
          k = Math.cos(w / 2),
          half = Math.sin(w / 2),
          m = ((r0 + r1) / 2) * k,
          x = cx + Math.cos(a) * m,
          z = cz + Math.sin(a) * m,
          mat = finish(x, z);
        if (mat === null) continue;
        b.put({
          pos: [x, y - h / 2 - (r ? 0 : 0.0004), z],
          quat: yaw(along(Math.sin(a), -Math.cos(a))),
          half: [((r0 + r1) / 2) * half - 0.0008, h / 2, ((r1 - r0) * k) / 2 - 0.0008],
          taper: Math.min(0.985, (r1 - r0) / (r1 + r0)),
          mat,
        });
      }
    }
  });
}

/** Overhanging floor outside the glass with its thick white lip. */
export function terrace(b: Builder, y: number, has: (s: Seg) => boolean, mat: MatId = Mat.Terrace, rail = true): void {
  const mid = TERRACE * 0.5;
  for (const s of FACADE) {
    if (!has(s)) continue;
    band(b, s, 0.001, mid, y, SLAB, mat);
    band(b, s, mid + 0.001, TERRACE - 0.24, y, SLAB, mat);
    // Rounded edge: two bands, the lower one set back.
    band(b, s, TERRACE - 0.239, TERRACE, y + 0.02, SLAB + 0.09, Mat.Concrete, { tone: Tone.white });
    band(b, s, TERRACE - 0.23, TERRACE - 0.07, y - SLAB - 0.071, 0.07, Mat.Concrete, {
      tone: Tone.white,
      flags: Flag.Fixture,
    });
    if (rail) balustrade(b, s, y + 0.02, TERRACE - 0.12);
  }
  // Glass returns where a terrace ends.
  FACADE.forEach((s, k) => {
    const n = FACADE[(k + 1) % FACADE.length]!;
    if (!rail || has(s) === has(n)) return;
    const p = off(s.b, s.nb, 0.1),
      q = off(s.b, s.nb, TERRACE - 0.15),
      inward = has(s) ? -1 : 1;
    rail2(
      b,
      [p[0] + (s.b[0] - s.a[0]) * 0.05 * inward, p[1] + (s.b[1] - s.a[1]) * 0.05 * inward],
      [q[0] + (s.b[0] - s.a[0]) * 0.05 * inward, q[1] + (s.b[1] - s.a[1]) * 0.05 * inward],
      y,
      2,
    );
  });
}
/** Frameless glass panel with a slim handrail along a piece of the façade. */
export function balustrade(b: Builder, s: Seg, y: number, d: number): void {
  const p = off(s.a, s.na, d),
    q = off(s.b, s.nb, d);
  rail2(b, p, q, y, 1);
}
/** Glass balustrade between two points of a floor. */
export function rail2(b: Builder, p: V2, q: V2, y: number, n = 1, h = 1.08): void {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
    rot = yaw(along(q[0] - p[0], q[1] - p[1]));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      x = p[0] + (q[0] - p[0]) * t,
      z = p[1] + (q[1] - p[1]) * t;
    b.box([x, y + 0.04, z], [L / n / 2 - 0.004, 0.045, 0.028], Mat.Champagne, {
      quat: rot,
      flags: Flag.Fixture | Flag.NoVoxel,
    });
    b.box([x, y + 0.08 + (h - 0.1) / 2, z], [L / n / 2 - 0.008, (h - 0.1) / 2, 0.0085], Mat.Crystal, {
      quat: rot,
      flags: Flag.Fixture | Flag.Pane | Flag.NoVoxel,
      sub: 5,
    });
    b.box([x, y + h - 0.005, z], [L / n / 2 - 0.001, 0.016, 0.026], Mat.Champagne, {
      quat: rot,
      flags: Flag.Fixture | Flag.NoVoxel,
    });
  }
}

/**
 * Glass wall of one storey. `open` picks pieces whose sliding leaf stands open;
 * `tall` marks pieces that reach through two storeys and get a transom instead of a floor.
 */
export function glazing(
  b: Builder,
  y: number,
  o: { open?: Set<number>; has?: (s: Seg) => boolean; h?: number; plain?: boolean } = {},
): void {
  const h = o.h ?? CLEAR,
    metal = o.plain ? Mat.Steel : Mat.Champagne,
    tone = o.plain ? Tone.gunmetal : 0;
  FACADE.forEach((s, k) => {
    if (o.has && !o.has(s)) return;
    const rot = yaw(along(s.b[0] - s.a[0], s.b[1] - s.a[1])),
      mid = (d: number): V2 => {
        const p = off(s.a, s.na, d),
          q = off(s.b, s.nb, d);
        return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      };
    const gone = o.open?.has(s.k),
      c = mid(0),
      put = (d: number, yy: number, hy: number, hz: number, hx: number, mat: MatId, flags = 0): void => {
        const m = d === 0 ? c : mid(d);
        b.box([m[0], yy, m[1]], [hx, hy, hz], mat, {
          quat: rot,
          tone: mat === metal ? tone : 0,
          flags: Flag.Fixture | Flag.NoVoxel | flags,
        });
      };
    // Sill and head track.
    put(0, y + 0.02, 0.022, 0.05, s.len / 2, metal);
    if (!o.plain) put(0, y + h - 0.035, 0.035, 0.05, s.len / 2, metal);
    const pane = (d: number): void => {
      const m = d === 0 ? c : mid(d);
      b.box([m[0], y + 0.04 + (h - 0.11) / 2, m[1]], [s.len / 2 - 0.026, (h - 0.11) / 2, 0.01], Mat.Crystal, {
        quat: rot,
        flags: Flag.Fixture | Flag.Pane,
        sub: 5,
      });
    };
    if (!gone) pane(0);
    // An open leaf is parked behind its neighbour.
    if (o.open?.has(FACADE[(k + 1) % FACADE.length]!.k) && !gone) pane(-0.07);
    // Mullion at the start of the piece.
    const at = off(s.a, s.na, 0.01),
      n = s.na;
    b.box([at[0], y + h / 2, at[1]], [0.026, h / 2, 0.075], metal, {
      quat: yaw(along(n[1], -n[0])),
      tone,
      flags: Flag.Fixture | Flag.NoVoxel,
    });
  });
}

/** Round concrete columns in drums, slightly tapering towards the floor like chess pieces. */
export function column(b: Builder, x: number, z: number, y: number, h: number, r = 0.27, raw = false): void {
  const n = Math.max(2, Math.round(h / 1.07));
  for (let i = 0; i < n; i++)
    b.cyl([x, y + (h * (i + 0.5)) / n, z], r, h / n / 2, raw ? Mat.Concrete : Mat.Gypsum, {
      flags: raw && i === 0 && y === Y44 ? Flag.Anchor : 0,
    });
}
export const COLUMNS: V2[] = [
  [-13.0833, 11.0833],
  [-6.25, 11.0833],
  [6.25, 11.0833],
  [13.0833, 11.0833],
  [-13.0833, -11.0833],
  [-6.25, -11.0833],
  [0.6875, -11.0833],
  [6.25, -11.0833],
  [13.0833, -11.0833],
  [21.0833, 3],
  [21.0833, -3],
  [-21.0833, 3],
  [-21.0833, -3],
  [18.92, 8.92],
  [18.92, -8.92],
  [-18.92, 8.92],
  [-18.92, -8.92],
];

/** Lift shafts: reinforced walls from the ground plate to above the roof. */
export function core(b: Builder): void {
  const x1 = 2.75,
    z0 = -3.75,
    z1 = 0.75,
    t = 0.24;
  const run = (y: number, h: number, doors: boolean): void => {
    const rows = Math.round(h / 1.07),
      flags = y === Y44 ? Flag.Anchor : 0;
    for (let r = 0; r < rows; r++) {
      const yy = y + (h * (r + 0.5)) / rows,
        hy = h / rows / 2 - 0.0005,
        f = r === 0 ? flags : 0;
      // Long sides.
      for (const z of [z0 + t / 2, z1 - t / 2])
        for (let i = 0; i < 4; i++)
          b.box([-x1 + (i + 0.5) * 1.375, yy, z], [0.687, hy, t / 2], Mat.Concrete, { flags: f });
      // Short sides; lift doors open towards the foyer in the west... of the plan's x axis.
      for (const x of [-x1 + t / 2, x1 - t / 2])
        for (let i = 0; i < 3; i++) {
          const w = (z1 - z0 - 2 * t) / 3,
            z = z0 + t + (i + 0.5) * w;
          if (x < 0 && doors && i !== 1 && r < rows - 1) continue;
          b.box([x, yy, z], [t / 2, hy, w / 2 - 0.0005], Mat.Concrete, { flags: f });
        }
      // Wall between the shafts.
      for (let i = 0; i < 2; i++)
        b.box([-x1 + t + (i + 0.5) * 2.5, yy, (z0 + z1) / 2], [1.249, hy, 0.1], Mat.Concrete, { flags: f });
    }
  };
  run(Y44, Y45 - SLAB - Y44, false);
  run(Y45, CLEAR, true);
  run(Y46, CLEAR, true);
}

/** Water basin that hangs below the floor, with the hot tub beside it. */
export function basin(b: Builder): void {
  const { x0, x1, z0, z1, floor, wall: t } = POOL,
    base = 0.24;
  for (let i = 0; i < 7; i++)
    for (let k = 0; k < 3; k++) {
      const x = x0 + (i + 0.5) * STEP,
        z = z0 + (k + 0.5) * 1.5;
      b.box([x, floor - base / 2, z], [STEP / 2 - 0.0008, base / 2, 0.7492], Mat.Mosaic);
    }
  const side = (c: Vec3, half: Vec3): void => {
    b.box(c, half, Mat.Mosaic);
  };
  const h = 4.47 - floor,
    y = floor + h / 2;
  for (let i = 0; i < 7; i++)
    for (const z of [z0 + t / 2, z1 - t / 2]) side([x0 + (i + 0.5) * STEP, y, z], [STEP / 2 - 0.0008, h / 2, t / 2]);
  for (let k = 0; k < 3; k++)
    for (const x of [x0 + t / 2, x1 - t / 2]) {
      const a = k === 0 ? z0 + t : z0 + k * 1.5,
        e = k === 2 ? z1 - t : z0 + (k + 1) * 1.5;
      side([x, y, (a + e) / 2], [t / 2, h / 2, (e - a) / 2 - 0.0008]);
    }
  // Coping stones flush with the floor.
  for (let i = 0; i < 7; i++)
    for (const z of [z0 + t / 2, z1 - t / 2])
      b.box([x0 + (i + 0.5) * STEP, 4.485, z], [STEP / 2 - 0.001, 0.0145, t / 2 + 0.03], Mat.Calacatta, {
        flags: Flag.NoVoxel,
      });
  for (let k = 0; k < 3; k++)
    for (const x of [x0 + t / 2, x1 - t / 2])
      b.box([x, 4.485, z0 + (k + 0.5) * 1.5], [t / 2 + 0.03, 0.0145, 0.749], Mat.Calacatta, {
        flags: Flag.NoVoxel | Flag.Fixture,
      });
  // Lamps under water.
  for (let i = 0; i < 6; i++)
    for (const s of [1, -1]) {
      const z = s > 0 ? z1 - t - 0.012 : z0 + t + 0.012;
      b.box([x0 + 1.33 + i * 1.33, floor + 0.55, z], [0.09, 0.05, 0.012], Mat.Glow, {
        flags: FIX,
        pattern: Pattern.Lit,
        tone: Tone.daylight,
      });
    }
  // Piers down to the storey below.
  for (const x of [x0 + STEP * 1.5, x0 + STEP * 5.5])
    for (const z of [z0 + 0.75, z1 - 0.75])
      for (let i = 0; i < 2; i++)
        b.cyl([x, Y44 + 0.465 + i * 0.93, z], 0.24, 0.465, Mat.Concrete, { flags: i ? 0 : Flag.Anchor });

  b.pools.push(
    { x0: x0 + t, x1: x1 - t, z0: z0 + t, z1: z1 - t, floor, level: POOL.level },
    {
      x0: SPA.x0 + 0.22,
      x1: SPA.x1 - 0.22,
      z0: SPA.z0 + 0.1,
      z1: SPA.z1 - 0.22,
      floor: Y45,
      level: SPA.top - 0.055,
      fall: { x0: SPA.x0 + 0.24, x1: SPA.x1 - 0.24, z: SPA.z0 - 0.02, lip: SPA.top - 0.07 },
    },
  );
  // Hot tub: marble box with a slot through which it overflows.
  const { x0: a0, x1: a1, z0: c0, z1: c1, top } = SPA,
    hh = top - Y45,
    w = 0.22;
  for (let r = 0; r < 1; r++) {
    for (let i = 0; i < 2; i++) {
      const x = a0 + (i + 0.5) * STEP;
      b.box([x, Y45 + (hh - 0.07) / 2, c0 + w / 2], [STEP / 2 - 0.0008, (hh - 0.07) / 2, w / 2], Mat.Calacatta);
      b.box([x, Y45 + hh / 2, c1 - w / 2], [STEP / 2 - 0.0008, hh / 2, w / 2], Mat.Calacatta);
    }
    for (const x of [a0 + w / 2, a1 - w / 2])
      for (let k = 0; k < 2; k++) {
        const L = (c1 - c0 - 2 * w) / 2;
        b.box([x, Y45 + hh / 2, c0 + w + (k + 0.5) * L], [w / 2, hh / 2, L / 2 - 0.0008], Mat.Calacatta);
      }
  }
  b.box([(a0 + a1) / 2, Y45 + 0.2, (c0 + c1) / 2 + 0.6], [(a1 - a0) / 2 - w - 0.02, 0.2, 0.45], Mat.Mosaic, {
    flags: Flag.NoVoxel,
  });

  // Island with soil for the trees.
  const I = ISLAND;
  for (let r = 0; r < 2; r++) {
    const hy = (I.top - floor) / 4,
      yy = floor + hy + r * hy * 2;
    for (const z of [I.z0 + 0.08, I.z1 - 0.08])
      b.box([(I.x0 + I.x1) / 2, yy, z], [(I.x1 - I.x0) / 2, hy - 0.0005, 0.08], Mat.Calacatta);
    for (const x of [I.x0 + 0.08, I.x1 - 0.08])
      b.box([x, yy, (I.z0 + I.z1) / 2], [0.08, hy - 0.0005, (I.z1 - I.z0) / 2 - 0.161], Mat.Calacatta);
  }
  b.box(
    [(I.x0 + I.x1) / 2, floor + (I.top - 0.06 - floor) / 2, (I.z0 + I.z1) / 2],
    [(I.x1 - I.x0) / 2 - 0.165, (I.top - 0.06 - floor) / 2, (I.z1 - I.z0) / 2 - 0.165],
    Mat.Soil,
  );
}

/** Floating marble steps on steel arms that come out of the wall behind them. */
export function flight(
  b: Builder,
  s: { x: number; z: number; dir: number; y: number; width: number },
  wallZ: number,
): void {
  const { steps, run } = STAIRS,
    rise = (Y46 - Y45) / steps,
    side = Math.sign(s.z - wallZ),
    near = wallZ,
    far = s.z + (side * s.width) / 2;
  for (let i = 0; i < steps - 1; i++) {
    const x = s.x + s.dir * run * (i + 0.5),
      y = s.y + rise * (i + 1);
    b.box([x, y - 0.075, (near + far) / 2 - side * 0.12], [0.05, 0.035, Math.abs(far - near) / 2 + 0.02], Mat.Steel, {
      tone: Tone.gunmetal,
      flags: Flag.NoVoxel,
    });
    b.box(
      [x, y - 0.02, (near + far) / 2 + side * 0.005],
      [run / 2 + 0.012, 0.02, Math.abs(far - near) / 2 - 0.006],
      Mat.Calacatta,
      { flags: Flag.NoVoxel },
    );
    // Light under every step.
    b.box([x - s.dir * 0.06, y - 0.043, (near + far) / 2], [0.008, 0.003, Math.abs(far - near) / 2 - 0.14], Mat.Glow, {
      flags: FIX,
      pattern: Pattern.Lit,
      tone: Tone.warm,
    });
    if (i % 2 === 0) {
      const L = run * 2,
        slope = Math.atan2(rise, run) * s.dir;
      b.box([x + (s.dir * run) / 2, y + rise / 2 + 0.44, far - side * 0.02], [L / 2 - 0.006, 0.5, 0.008], Mat.Crystal, {
        flags: Flag.Fixture | Flag.Pane | Flag.NoVoxel,
        sub: 5,
      });
      b.box(
        [x + (s.dir * run) / 2, y + rise / 2 + 0.96, far - side * 0.02],
        [Math.hypot(L, rise * 2) / 2, 0.014, 0.024],
        Mat.Champagne,
        {
          quat: [0, 0, Math.sin(slope / 2), Math.cos(slope / 2)],
          flags: Flag.Fixture | Flag.NoVoxel,
        },
      );
    }
  }
}

/** Hidden strip of light along a ceiling edge. */
export function cove(b: Builder, a: V2, c: V2, y: number, tone: number = Tone.warm): void {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]),
    n = Math.max(1, Math.round(L / 2.4)),
    q = yaw(along(c[0] - a[0], c[1] - a[1]));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    b.box([a[0] + (c[0] - a[0]) * t, y - 0.012, a[1] + (c[1] - a[1]) * t], [L / n / 2 - 0.002, 0.008, 0.02], Mat.Glow, {
      quat: q,
      flags: FIX,
      pattern: Pattern.Lit,
      tone,
    });
  }
}

/** Everything that carries the building, its floors, glass and terraces. */
export function shell(
  b: Builder,
  floors: { f45: Finish; f46: Finish; roof: Finish },
  open45: Set<number>,
  open46: Set<number>,
): void {
  core(b);
  // Storey below: a building site.
  for (const [x, z] of COLUMNS) column(b, x, z, Y44, Y45 - SLAB - Y44, 0.3, true);
  for (const x of [-9.75, 9.75]) for (const z of [-3.75, 3]) column(b, x, z, Y44, Y45 - SLAB - Y44, 0.3, true);
  for (const x of [-15.75, -4.5, 4.5]) column(b, x, 4.4, Y44, Y45 - SLAB - Y44, 0.3, true);
  glazing(b, Y44, { plain: true });

  slab(b, Y45, floors.f45);
  terrace(b, Y45, () => true);
  basin(b);
  // Rooms of two storeys have columns and glass that go on past the floor above.
  for (const [x, z] of COLUMNS) {
    const two = hollow(x, z);
    column(b, x, z, Y45, two ? ROOF - SLAB - Y45 : CLEAR);
    if (!two) column(b, x, z, Y46, CLEAR);
  }
  glazing(b, Y45, { open: open45 });

  slab(b, Y46, floors.f46);
  const tall = (s: Seg): boolean => hollow(s.c[0] * 0.96, s.c[1] * 0.96);
  terrace(b, Y46, (s) => !tall(s));
  // Transom where the glass runs on.
  for (const s of FACADE)
    if (tall(s)) {
      band(b, s, -0.16, 0.1, Y46, SLAB, Mat.Concrete, { tone: Tone.white });
    }
  glazing(b, Y46, { open: open46 });
  flight(b, STAIRS.living, 0.75);
  flight(b, STAIRS.roof, -0.75);

  slab(b, ROOF, floors.roof);
  terrace(b, ROOF, () => true, Mat.Terrace);
}
/** Glass line pieces near a point, for doors that stand open. */
export function piecesAt(...at: V2[]): Set<number> {
  const out = new Set<number>();
  for (const [x, z] of at) {
    let best = 0,
      d = 1e9;
    for (const s of FACADE) {
      const q = Math.hypot(s.c[0] - x, s.c[1] - z);
      if (q < d) {
        d = q;
        best = s.k;
      }
    }
    out.add(best);
  }
  return out;
}
export { GLASS, light, SOFT, spot, WARM };
