import props from '../shared/props.json';
import { Flag, Pattern } from '../shared/elements';
import { Mat, type MatId } from '../shared/materials';
import { axisAngle, qmul, yaw, type Quat, type Vec3 } from '../shared/vec';
import type { Builder } from './builder';
import type { LightDef } from './types';

/** Local frame helper: parts are described around the origin with +z facing the front. */
function frame(b: Builder, o: Vec3, rot: number) {
  const at = b.local(o, rot),
    q = yaw(rot);
  return {
    at,
    q,
    box: (
      x: number,
      y: number,
      z: number,
      hx: number,
      hy: number,
      hz: number,
      mat: MatId,
      opt: { quat?: Quat; pattern?: number; flags?: number } = {},
    ): number =>
      b.box(at(x, y, z), [hx, hy, hz], mat, {
        quat: opt.quat ? qmul(q, opt.quat) : q,
        pattern: opt.pattern,
        flags: (opt.flags ?? 0) | Flag.NoVoxel,
      }),
  };
}

const CANDLE: Pick<LightDef, 'kind' | 'color' | 'intensity' | 'radius' | 'flame'> = {
  kind: 'candle',
  color: [1, 0.64, 0.33],
  intensity: 1.5,
  radius: 4.5,
  flame: 0.045,
};

export function table(b: Builder, o: Vec3, rot: number, L: number, W = 0.95, H = 0.78): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot);
    for (let i = 0; i < 3; i++)
      f.box(0, H - 0.03, (i - 1) * (W / 3), L / 2 - (i === 1 ? 0 : 0.02), 0.03, W / 6 - 0.002, Mat.Furniture);
    for (const s of [1, -1]) {
      const x = s * (L / 2 - 0.42);
      f.box(x, H - 0.1, 0, 0.045, 0.04, W / 2 - 0.06, Mat.Furniture);
      for (const g of [1, -1]) f.box(x, (H - 0.14) / 2, g * (W / 2 - 0.2), 0.04, (H - 0.14) / 2, 0.055, Mat.Furniture);
      f.box(x, 0.18, 0, 0.03, 0.04, W / 2 - 0.255, Mat.Furniture);
    }
    f.box(0, 0.2, 0, L / 2 - 0.47, 0.045, 0.022, Mat.Furniture);
  });
}

export function bench(b: Builder, o: Vec3, rot: number, L: number): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot);
    f.box(0, 0.44, 0, L / 2, 0.025, 0.15, Mat.Furniture);
    for (const s of [1, -1]) f.box(s * (L / 2 - 0.22), 0.2075, 0, 0.03, 0.2075, 0.13, Mat.Furniture);
    f.box(0, 0.33, 0, L / 2 - 0.25, 0.04, 0.018, Mat.Furniture);
  });
}

export function chair(b: Builder, o: Vec3, rot: number, grand = false): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot),
      w = grand ? 0.36 : 0.23,
      d = grand ? 0.3 : 0.21,
      h = grand ? 0.5 : 0.45,
      top = grand ? 1.75 : 1.02,
      t = grand ? 0.045 : 0.024;
    for (const s of [1, -1]) {
      f.box(s * (w - t), top / 2, -d + t, t, top / 2, t, Mat.Furniture);
      f.box(s * (w - t), (grand ? 0.86 : h) / 2, d - t, t, (grand ? 0.86 : h) / 2, t, Mat.Furniture);
      if (grand) f.box(s * (w - t), 0.88, 0.01, 0.06, 0.025, d, Mat.Furniture);
      f.box(s * (w - t), h - 0.07, 0, t * 0.7, 0.035, d - 2 * t, Mat.Furniture);
    }
    f.box(0, h + 0.015, 0.005, w - (grand ? 2 * t : 0), 0.018, d - (grand ? 0 : 0.005), Mat.Furniture);
    if (grand) {
      f.box(0, h + 0.065, 0.02, w - 0.1, 0.035, d - 0.05, Mat.Velvet);
      f.box(0, 1.02, -d + t + 0.012, w - 2 * t, 0.42, 0.03, Mat.Velvet);
      f.box(0, 1.56, -d + t, w - 2 * t, 0.11, 0.03, Mat.Furniture);
      f.box(0, top + 0.06, -d + t, w + 0.02, 0.06, 0.05, Mat.Brass);
      for (const s of [1, -1]) f.box(s * (w - t), top + 0.2, -d + t, 0.035, 0.08, 0.035, Mat.Brass);
    } else for (let i = 0; i < 2; i++) f.box(0, 0.68 + i * 0.24, -d + t, w - 2 * t, 0.045, 0.012, Mat.Furniture);
  });
}

export function bookshelf(b: Builder, o: Vec3, rot: number, w: number, h: number, shelves = 5): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot),
      d = 0.17,
      t = 0.022,
      gap = (h - 0.08) / shelves;
    for (const s of [1, -1]) f.box(s * (w / 2 - t), h / 2, 0, t, h / 2, d, Mat.Furniture);
    f.box(0, h / 2, -d + 0.01, w / 2 - 2 * t, h / 2, 0.01, Mat.Furniture);
    f.box(0, h + 0.03, 0.01, w / 2 + 0.03, 0.03, d + 0.03, Mat.Furniture);
    for (let i = 0; i < shelves; i++) {
      const y = 0.06 + i * gap;
      f.box(0, y, 0.01, w / 2 - 2 * t, 0.018, d - 0.01, Mat.Furniture);
      // Runs of books with gaps between them.
      let x = -w / 2 + 2 * t + 0.01;
      const end = w / 2 - 2 * t - 0.01;
      while (x < end - 0.12) {
        const L = Math.min(end - x, b.rng.range(0.24, 0.52));
        if (b.rng.chance(0.86)) {
          const hh = Math.min(gap / 2 - 0.035, b.rng.range(0.12, 0.17));
          f.box(x + L / 2, y + 0.019 + hh, 0.03, L / 2 - 0.004, hh, 0.115, Mat.Books, { pattern: Pattern.Books });
        }
        x += L + (b.rng.chance(0.3) ? 0.07 : 0);
      }
    }
  });
}

/** Open shelf with pots and jars. */
const PROP_RADIUS = (id: string): number => {
  const h = props.props.find((p) => p.id === id)!.half;
  return Math.hypot(h[0]!, h[2]!) * 0.9;
};

export function pantry(b: Builder, o: Vec3, rot: number, w: number, h: number, shelves = 4): void {
  const f = frame(b, o, rot),
    d = 0.2,
    gap = (h - 0.1) / shelves;
  b.body('furniture', () => {
    for (const s of [1, -1]) f.box(s * (w / 2 - 0.025), h / 2, 0, 0.025, h / 2, d, Mat.Plank);
    for (let i = 0; i <= shelves; i++) f.box(0, 0.06 + i * gap, 0, w / 2 - 0.05, 0.02, d, Mat.Plank);
    f.box(0, h * 0.5, -d + 0.01, 0.05, h / 2 - 0.02, 0.01, Mat.Plank);
  });
  const kinds = ['vaseA', 'vaseB', 'jug', 'urn', 'jug', 'pot', 'gobletA', 'candlestick'] as const;
  for (let i = 0; i < shelves; i++)
    for (let x = -w / 2 + 0.08; ;) {
      const k = b.rng.pick(kinds),
        r = PROP_RADIUS(k);
      x += r + 0.015;
      if (x > w / 2 - 0.08 - r) break;
      if (b.rng.chance(0.82) && !(k === 'urn' && gap < 0.5)) {
        const p = f.at(x, 0.0815 + i * gap, 0);
        b.prop(k, p[0], p[1], p[2], b.rng.range(0, 6.28));
      }
      x += r + b.rng.range(0.01, 0.12);
    }
}

export function crate(b: Builder, o: Vec3, rot: number, s = 0.42): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot),
      t = 0.018,
      h = s * 0.86;
    f.box(0, t, 0, s - 2 * t, t, s - 2 * t, Mat.Plank);
    for (const g of [1, -1]) {
      for (let i = 0; i < 2; i++) {
        const y = h * (0.5 + i);
        f.box(0, y, g * (s - t), s, h / 2 - 0.003, t, Mat.Plank);
        f.box(g * (s - t), y, 0, t, h / 2 - 0.003, s - 2 * t, Mat.Plank);
      }
    }
    for (let i = 0; i < 3; i++) f.box((i - 1) * ((2 * s) / 3), 2 * h + t, 0, s / 3 - 0.004, t, s, Mat.Plank);
    for (const g of [1, -1]) f.box(g * (s - 0.08), 2 * h + 3 * t, 0, 0.05, t, s - 0.03, Mat.Oak);
  });
}

export function pew(b: Builder, o: Vec3, rot: number, L: number): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot);
    f.box(0, 0.44, 0.03, L / 2 - 0.06, 0.022, 0.2, Mat.Furniture);
    f.box(0, 0.72, -0.19, L / 2 - 0.06, 0.2, 0.018, Mat.Furniture);
    for (const s of [1, -1]) f.box(s * (L / 2 - 0.03), 0.49, 0, 0.03, 0.49, 0.24, Mat.Furniture);
    f.box(0, 0.22, 0.0, L / 2 - 0.06, 0.05, 0.018, Mat.Furniture);
  });
}

export function hayBale(b: Builder, o: Vec3, rot: number): void {
  b.body('furniture', () => {
    frame(b, o, rot).box(0, 0.25, 0, 0.5, 0.25, 0.28, Mat.Straw);
  });
}

export function cart(b: Builder, o: Vec3, rot: number, load = true): void {
  b.body('furniture', () => {
    const f = frame(b, o, rot),
      y = 0.62;
    for (let i = 0; i < 4; i++) f.box((i - 1.5) * 0.29, y, 0, 0.143, 0.022, 1.05, Mat.Plank);
    for (const s of [1, -1]) {
      f.box(s * 0.5, y - 0.07, 0.28, 0.04, 0.05, 1.5, Mat.Oak);
      f.box(s * 0.6, y + 0.24, 0, 0.018, 0.2, 1.05, Mat.Plank);
      b.gen('wheel', f.at(s * 0.76, 0.58, -0.05), { quat: qmul(f.q, yaw(Math.PI / 2)) });
    }
    f.box(0, y - 0.04, -0.05, 0.72, 0.035, 0.035, Mat.Oak, { flags: Flag.Ghost });
    f.box(0, y + 0.22, -1.03, 0.58, 0.18, 0.018, Mat.Plank);
    f.box(0, 0.3, 1.3, 0.035, 0.29, 0.035, Mat.Oak);
    f.box(0, y - 0.02, 1.3, 0.5, 0.03, 0.04, Mat.Oak);
  });
  if (load)
    for (let i = 0; i < 3; i++) {
      const f = frame(b, o, rot);
      hayBale(b, f.at(0, 0.65 + (i === 2 ? 0.51 : 0), i === 2 ? 0 : (i - 0.5) * 1.06), rot + (i === 2 ? 0.2 : 0));
    }
}

export function ladder(b: Builder, foot: Vec3, rot: number, L: number, lean: number): void {
  b.body('furniture', () => {
    const f = frame(b, foot, rot),
      t = axisAngle(1, 0, 0, -lean),
      c = Math.cos(lean),
      s = Math.sin(lean);
    for (const g of [1, -1]) f.box(g * 0.2, (L / 2) * c + 0.02, (-L / 2) * s, 0.028, L / 2, 0.03, Mat.Oak, { quat: t });
    const n = Math.floor(L / 0.34);
    for (let i = 1; i < n; i++) {
      const u = i * 0.34;
      f.box(0, u * c + 0.02, -u * s, 0.18, 0.018, 0.018, Mat.Oak, { quat: t });
    }
  });
}

/** Shallow tray of iron shot. */
export function shotTray(b: Builder, o: Vec3): void {
  const f = frame(b, o, 0),
    w = 0.225,
    d = 0.15;
  b.body('furniture', () => {
    f.box(0, 0.012, 0, w + 0.024, 0.012, d + 0.024, Mat.Plank);
    for (const s of [1, -1]) {
      f.box(0, 0.06, s * (d + 0.012), w + 0.024, 0.036, 0.012, Mat.Plank);
      f.box(s * (w + 0.012), 0.06, 0, 0.012, 0.036, d, Mat.Plank);
    }
  });
  for (let k = 0; k < 6; k++) {
    const p = f.at(((k % 3) - 1) * 0.146, 0.096, (k > 2 ? 1 : -1) * 0.073);
    b.gen('cannonball', p, { loose: true });
  }
  for (const x of [-0.073, 0.073]) b.gen('cannonball', f.at(x, 0.196, 0), { loose: true });
}

/** Leaning rack with swords, maces and hammers. */
export function weaponRack(b: Builder, o: Vec3, rot: number): void {
  const f = frame(b, o, rot);
  b.body('furniture', () => {
    for (const s of [1, -1]) {
      f.box(s * 0.85, 0.6, 0, 0.04, 0.6, 0.04, Mat.Oak);
      f.box(s * 0.85, 0.04, 0, 0.045, 0.04, 0.24, Mat.Oak);
    }
    f.box(0, 1.0, 0, 0.81, 0.035, 0.03, Mat.Oak);
    f.box(0, 0.35, 0, 0.81, 0.035, 0.03, Mat.Oak);
  });
  const lean = axisAngle(1, 0, 0, -0.2);
  (['sword', 'mace', 'sword', 'warhammer', 'sword', 'mace'] as const).forEach((id, i) => {
    const p = f.at((i - 2.5) * 0.27, id === 'sword' ? 0.76 : 0.42, id === 'sword' ? 0.17 : 0.1);
    b.prop(id, p[0], p[1], p[2], 0, {
      centre: true,
      quat: qmul(f.q, qmul(lean, axisAngle(0, 0, 1, id === 'sword' ? Math.PI : 0))),
    });
  });
}

/** Standing candle holder on a surface; `lit` adds the light. */
export function candles(
  b: Builder,
  p: Vec3,
  id: 'candelabra' | 'candleholder' | 'candlestick',
  rot = 0,
  lit = true,
): void {
  const i = b.prop(id, p[0], p[1], p[2], rot);
  if (!lit) return;
  const h = b.e.half[i * 3 + 1]!;
  const flames: Vec3[] =
    id === 'candelabra'
      ? [
          [0, h + 0.07, 0],
          [0.16, h - 0.04, 0],
          [-0.16, h - 0.04, 0],
        ]
      : [[0, h + 0.06, 0]];
  b.lights.push({
    ...CANDLE,
    elem: i,
    offset: [0, h + 0.1, 0],
    intensity: CANDLE.intensity * (id === 'candelabra' ? 2.1 : 1),
    flames,
  });
}

/** Wrought ring chandelier with candles on a chain. */
export function chandelier(b: Builder, anchor: Vec3, length: number): void {
  const y = anchor[1] - length;
  let elem = 0;
  const g = b.body('hanging', () => {
    elem = b.gen('chandelier', [anchor[0], y, anchor[2]]);
    const n = Math.max(1, Math.round((length - 0.9) / 1.1));
    for (let i = 0; i < n; i++)
      b.beam(
        [anchor[0], y + 0.9 + ((length - 0.9) * i) / n, anchor[2]],
        [anchor[0], y + 0.9 + ((length - 0.9) * (i + 1)) / n, anchor[2]],
        0.035,
        0.035,
        Mat.Iron,
        { flags: Flag.NoVoxel },
      );
  });
  g.hang = { anchor, length };
  const flames: Vec3[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    flames.push([Math.cos(a) * 0.95, 0.24, Math.sin(a) * 0.95]);
  }
  b.lights.push({
    kind: 'chandelier',
    elem,
    offset: [0, 0.3, 0],
    color: [1, 0.65, 0.35],
    intensity: 15,
    radius: 11,
    flame: 0.045,
    flames,
  });
}

/** Stone fireplace with a tapering hood standing against a wall. `o` = floor point at the wall face. */
export function fireplace(b: Builder, o: Vec3, rot: number, w: number, top: number, intensity = 24): void {
  const f = frame(b, o, rot),
    d = 0.78,
    h = 1.5,
    box = (
      x: number,
      y: number,
      z: number,
      hx: number,
      hy: number,
      hz: number,
      mat: MatId,
      quat?: Quat,
      slant = 0,
    ): number =>
      b.put({
        pos: f.at(x, y, z),
        quat: quat ? qmul(f.q, quat) : f.q,
        half: [hx, hy, hz],
        slantL: slant,
        slantR: -slant,
        mat,
      });
  box(0, 0.045, d / 2 + 0.2, w / 2 + 0.15, 0.045, d / 2 + 0.2, Mat.Slab);
  for (const s of [1, -1])
    for (let i = 0; i < 3; i++)
      box(
        s * (w / 2 - 0.17),
        0.09 + (i + 0.5) * ((h - 0.09) / 3),
        d / 2,
        0.17 + (i === 2 ? 0.03 : 0),
        (h - 0.09) / 6,
        d / 2,
        Mat.Sandstone,
      );
  // Lintel in three joggled stones, then the hood.
  for (let i = 0; i < 3; i++)
    b.put({
      pos: f.at((i - 1) * (w / 3), h + 0.19, d - 0.17),
      quat: f.q,
      half: [w / 6 + (i === 1 ? 0.02 : -0.01), 0.19, 0.19],
      slantL: i === 0 ? 0 : i === 1 ? -0.05 : 0.05,
      slantR: i === 2 ? 0 : i === 1 ? 0.05 : -0.05,
      mat: Mat.Sandstone,
    });
  for (const s of [1, -1]) box(s * (w / 2 - 0.15), h + 0.19, (d - 0.36) / 2, 0.15, 0.19, (d - 0.36) / 2, Mat.Sandstone);
  box(0, h + 0.42, d / 2, w / 2 + 0.07, 0.045, d / 2 + 0.06, Mat.Sandstone);
  const y0 = h + 0.465,
    H = top - y0,
    n = Math.max(2, Math.round(H / 0.75)),
    w1 = w * 0.42,
    d1 = 0.34;
  for (let i = 0; i < n; i++) {
    const a = i / n,
      c = (i + 1) / n,
      wa = w + (w1 - w) * a,
      wc = w + (w1 - w) * c,
      da = d + (d1 - d) * a,
      dc = d + (d1 - d) * c,
      hy = H / n / 2,
      ym = y0 + (i + 0.5) * (H / n),
      tilt = Math.atan2(da - dc, 2 * hy);
    const wm = (wa + wc) / 2,
      dm = (da + dc) / 2,
      m = wm > 1.4 ? 2 : 1;
    for (let k = 0; k < m; k++) {
      const L = -wm / 2 + (wm * k) / m,
        R = -wm / 2 + (wm * (k + 1)) / m,
        sl = (wa - wc) / 4;
      b.put({
        pos: f.at((L + R) / 2, ym, dm - 0.1),
        quat: qmul(f.q, axisAngle(1, 0, 0, -tilt)),
        half: [(R - L) / 2, hy / Math.cos(tilt), 0.1],
        slantL: k === 0 ? sl : 0,
        slantR: k === m - 1 ? -sl : 0,
        mat: Mat.Limestone,
      });
    }
    for (const s of [1, -1]) {
      const e = dm - 0.2,
        roll = s * Math.atan2((wa - wc) / 2, 2 * hy);
      if (e > 0.12)
        b.put({
          pos: f.at(s * (wm / 2 - 0.1), ym, e / 2),
          quat: qmul(f.q, qmul(axisAngle(0, 0, 1, roll), yaw(-Math.PI / 2))),
          half: [e / 2, hy / Math.cos(roll), 0.1],
          slantR: -(da - dc) / 2,
          mat: Mat.Limestone,
        });
    }
  }
  let log = 0;
  b.body('furniture', () => {
    for (let i = 0; i < 4; i++) {
      const p = f.at((i - 1.5) * 0.16, 0.17 + (i & 1) * 0.12, 0.36);
      log = b.beam(
        [p[0] - Math.cos(rot + i) * 0.34, p[1], p[2] + Math.sin(rot + i) * 0.34],
        [p[0] + Math.cos(rot + i) * 0.34, p[1], p[2] - Math.sin(rot + i) * 0.34],
        0.13,
        0.13,
        Mat.Log,
        { shape: 'cyl', flags: Flag.NoVoxel },
      )[0]!;
    }
  });
  b.lights.push({
    kind: 'hearth',
    elem: log,
    offset: [0, 0.3, 0],
    color: [1, 0.54, 0.23],
    intensity: intensity * 0.92,
    radius: 13,
    flame: 0.72,
  });
}

export function brazier(b: Builder, x: number, y: number, z: number): void {
  const i = b.gen('brazier', [x, y + 0.52, z], { loose: true });
  b.lights.push({
    kind: 'brazier',
    elem: i,
    offset: [0, 0.75, 0],
    color: [1, 0.55, 0.24],
    intensity: 20,
    radius: 11,
    flame: 0.42,
  });
}

export function plankDoor(
  b: Builder,
  hinge: Vec3,
  dir: [number, number],
  w: number,
  h: number,
  name: string,
  swing: [number, number],
  out: [number, number],
): void {
  // `dir` points from the hinge along the closed leaf, `out` is the side the ledges are on.
  const rot = Math.atan2(-dir[1], dir[0]),
    n = Math.max(4, Math.round(w / 0.24)),
    q = yaw(rot),
    side = Math.sign(-dir[1] * out[0] + dir[0] * out[1]) || 1;
  const at = b.local(hinge, rot);
  const g = b.body('door', () => {
    for (let i = 0; i < n; i++)
      b.box(at(((i + 0.5) * w) / n, h / 2, 0), [w / n / 2 - 0.002, h / 2, 0.03], Mat.Plank, { quat: q });
    for (const y of [0.16, 0.5, 0.84]) {
      b.box(at(w / 2, h * y, side * 0.05), [w / 2 - 0.05, 0.07, 0.02], Mat.Oak, { quat: q, flags: Flag.NoVoxel });
      if (y !== 0.5)
        b.box(at(w * 0.42, h * y, -side * 0.034), [w * 0.42, 0.028, 0.005], Mat.Iron, {
          quat: q,
          flags: Flag.NoVoxel | Flag.Ghost,
        });
    }
    b.box(at(w - 0.13, h * 0.46, -side * 0.045), [0.022, 0.075, 0.016], Mat.Iron, {
      quat: q,
      flags: Flag.NoVoxel | Flag.Ghost,
    });
  });
  b.doors.push({ group: g.id, hinge, min: swing[0], max: swing[1], centre: at(w * 0.5, h * 0.45, 0), name });
}
