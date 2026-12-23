import { Pattern } from '../../shared/elements';
import { Mat, type MatId } from '../../shared/materials';
import { Picture, Tone } from '../../shared/tones';
import { axisAngle, qmul, yaw, type Vec3 } from '../../shared/vec';
import { FIX, Frame, HANG, light, ring, tilt, WARM, type Bulb } from './kit';

const { Boucle, Calacatta, Champagne, Glow, Lacquer, Linen, Nero, Steel, Walnut, Crystal, Canvas, Screen } = Mat;
export const pick = <T>(a: readonly T[], i: number): T => a[((i % a.length) + a.length) % a.length]!;

/** Straight sofa for `n`, about 0.92 m per seat, back towards -z. */
export function sofa(f: Frame, n: number, tone: number, pillows: number[] = [], chaise = false): void {
  const w = n * 0.92;
  f.body('furniture', () => {
    f.box([0, 0.05, 0], [w + 0.1, 0.1, 0.8], Walnut, { tone: Tone.espresso });
    f.box([0, 0.2, 0], [w + 0.44, 0.2, 0.96], Boucle, { tone });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.92;
      f.gen('seat', [x, 0.395, 0.06], 0, { tone });
      f.gen('backrest', [x, 0.66, -0.35], 0, { tone, quat: qmul(f.q, axisAngle(1, 0, 0, -0.14)) });
    }
    for (const s of [1, -1]) f.box([s * (w / 2 + 0.12), 0.41, 0], [0.2, 0.23, 0.94], Boucle, { tone });
    f.box([0, 0.52, -0.44], [w + 0.42, 0.44, 0.1], Boucle, { tone });
    if (chaise) {
      f.box([-w / 2 + 0.46, 0.2, 0.92], [0.92, 0.2, 0.86], Boucle, { tone });
      f.gen('seat', [-w / 2 + 0.46, 0.395, 0.92], 0, { tone });
    }
  });
  pillows.forEach((t, i) => {
    const x = (i / Math.max(1, pillows.length - 1) - 0.5) * (w - 0.55) || 0;
    f.gen('cushion', [x, 0.768, -0.05], 0, {
      tone: t,
      quat: qmul(f.q, tilt(-0.3, (i % 3) * 0.2 - 0.2, 0.05)),
      ...LOOSE,
    });
  });
}
const LOOSE = { loose: true } as object;

/** Round sofa of `n` pieces of 36 degrees around the frame's origin; its middle lies towards -z. */
export function roundSofa(f: Frame, n: number, tone: number, pillows: number[] = []): void {
  f.body('furniture', () => {
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + ((i - (n - 1) / 2) * Math.PI) / 5;
      f.gen('sofaarc', [Math.cos(a) * 1.742, 0.22, -Math.sin(a) * 1.742], a, { tone });
      f.gen('sofaback', [Math.cos(a) * 2.091, 0.56, -Math.sin(a) * 2.091], a, { tone });
    }
  });
  pillows.forEach((t, i) => {
    const a = Math.PI / 2 + ((i / Math.max(1, pillows.length - 1) - 0.5) * (n - 0.7) * Math.PI) / 5;
    f.gen('cushion', [Math.cos(a) * 1.72, 0.71, -Math.sin(a) * 1.72], 0, {
      tone: t,
      quat: qmul(yaw(f.rot + a - Math.PI / 2), tilt(-0.34, 0, 0.04)),
      ...LOOSE,
    });
  });
}

/** Low table: two stacked round plates on a drum. */
export function drumTable(f: Frame, r: number, h: number, top: MatId = Calacatta, base: MatId = Champagne): void {
  f.body('furniture', () => {
    f.cyl([0, 0.012, 0], r * 0.62, 0.024, base);
    f.cyl([0, h / 2 - 0.01, 0], r * 0.16, h - 0.066, base);
    f.cyl([0, h - 0.0205, 0], r, 0.041, top);
  });
}
/** Glass table on a brass frame. */
export function glassTable(f: Frame, w: number, d: number, h: number): void {
  f.body('furniture', () => {
    for (const s of [1, -1])
      for (const t of [1, -1])
        f.box([s * (w / 2 - 0.05), h / 2 - 0.01, t * (d / 2 - 0.05)], [0.03, h - 0.02, 0.03], Champagne);
    for (const s of [1, -1]) {
      f.box([0, 0.08, s * (d / 2 - 0.05)], [w - 0.13, 0.024, 0.024], Champagne);
      f.box([0, h - 0.032, s * (d / 2 - 0.05)], [w - 0.13, 0.024, 0.024], Champagne);
      f.box([s * (w / 2 - 0.05), h - 0.032, 0], [0.024, 0.024, d - 0.13], Champagne);
    }
    f.box([0, h - 0.0125, 0], [w, 0.015, d], Crystal, { tone: Tone.smoke });
  });
}
/** Table with slab top and block legs. */
export function slabTable(f: Frame, w: number, d: number, h: number, top: MatId, leg: MatId, tone = 0): void {
  f.body('furniture', () => {
    const n = Math.max(1, Math.round(w / 1.2));
    for (let i = 0; i < n; i++)
      f.box([(i + 0.5 - n / 2) * (w / n), h - 0.025, 0], [w / n - 0.001, 0.05, d], top, { tone });
    f.box([0, h - 0.075, 0], [w * 0.86, 0.05, 0.12], leg);
    for (const s of [1, -1]) {
      f.box([s * w * 0.33, (h - 0.1) / 2, 0], [0.1, h - 0.1, d * 0.62], leg);
    }
  });
}
export function books(f: Frame, c: Vec3, n: number, tones: number[], rot = 0): number {
  let y = c[1];
  f.sub([c[0], 0, c[2]], rot).body('prop', () => {
    const s = f.sub([c[0], 0, c[2]], rot);
    for (let i = 0; i < n; i++) {
      const h = 0.022 + ((i * 7) % 3) * 0.008,
        w = 0.3 - i * 0.02;
      s.box([0.004 * (i % 2), y + h / 2 + 0.0005, 0.003 * (i % 3)], [w, h, w * 0.76], Mat.Paper, {
        tone: pick(tones, i),
        quat: yaw(((i * 5) % 7) * 0.05 - 0.12),
      });
      y += h + 0.0006;
    }
  });
  return y;
}
/** Framed picture on a wall, facing +z. */
export function picture(
  f: Frame,
  y: number,
  w: number,
  h: number,
  art: number,
  frame: MatId = Champagne,
  lamp = false,
): void {
  f.box([0, y, 0.02], [w, h, 0.03], Canvas, { tone: art, flags: HANG });
  for (const s of [1, -1]) {
    f.box([s * (w / 2 + 0.012), y, 0.024], [0.024, h + 0.048, 0.044], frame, { flags: FIX });
    f.box([0, y + s * (h / 2 + 0.012), 0.024], [w, 0.024, 0.044], frame, { flags: FIX });
  }
  if (lamp) {
    f.rod([0, y + h / 2 + 0.02, 0.03], [0, y + h / 2 + 0.12, 0.17], 0.005, Champagne, { flags: FIX });
    f.rod([-w * 0.22, y + h / 2 + 0.12, 0.17], [w * 0.22, y + h / 2 + 0.12, 0.17], 0.011, Glow, {
      flags: FIX,
      pattern: Pattern.Lit,
      tone: Tone.warm,
    });
  }
}
export function mirror(f: Frame, y: number, w: number, h: number, frame: MatId = Champagne): void {
  f.box([0, y, 0.014], [w, h, 0.008], Steel, { tone: Tone.chrome, flags: HANG, pattern: Pattern.Mirror });
  for (const s of [1, -1]) {
    f.box([s * (w / 2 + 0.008), y, 0.014], [0.016, h + 0.032, 0.03], frame, { flags: FIX });
    f.box([0, y + s * (h / 2 + 0.008), 0.014], [w, 0.016, 0.03], frame, { flags: FIX });
  }
}
/** Television or big screen on a wall, facing +z. */
export function tv(f: Frame, y: number, w: number, h: number, pic: number): number {
  f.box([0, y, 0.022], [w + 0.03, h + 0.03, 0.04], Mat.Plastic, { tone: Tone.black, flags: HANG });
  return f.box([0, y, 0.047], [w, h, 0.008], Screen, { tone: pic, pattern: Pattern.Lit, flags: HANG });
}
/** Lamp that stands on furniture and moves with it. */
export function lampOn(f: Frame, id: string, c: Vec3, tone: number, o: Bulb = {}): void {
  const e = f.set(id, c, 0, { tone, pattern: Pattern.Lamp });
  light(f.b, e, { power: 3.2, radius: 5.5, color: WARM, ...o });
}
/** Table lamp or lantern that glows but does not light its surroundings. */
export const glowOn = (f: Frame, id: string, c: Vec3, tone = 0, rot = 0): number =>
  f.set(id, c, rot, { tone, pattern: Pattern.Lamp });

/** Brass arc on a marble foot, reaching 1.4 m towards +x. */
export function arcLamp(f: Frame, o: Bulb = {}): void {
  f.body('furniture', () => {
    f.cyl([0, 0.05, 0], 0.26, 0.1, Nero);
    const p = (i: number): Vec3 => {
      const t = (i / 9) * Math.PI * 0.62;
      return [1.12 * (1 - Math.cos(t)), 0.09 + 2.05 * Math.sin(t), 0];
    };
    for (let i = 0; i < 9; i++) f.rod(p(i), p(i + 1), 0.013, Champagne);
    const e = p(9);
    f.gen('arcshade', [e[0], e[1] - 0.06, 0], 0, { pattern: Pattern.Lamp });
  });
  light(f.b, f.b.e.n - 1, { power: 6, radius: 7, offset: [0, -0.15, 0], ...o });
}
/** Vase with cut flowers in it, as one body. */
export function bunch(
  f: Frame,
  vase: string,
  flower: string,
  c: Vec3,
  up: number,
  o: { tone?: number; scale?: number; ftone?: number; fscale?: number } = {},
): void {
  f.body('prop', () => {
    f.set(vase, c, 0, { tone: o.tone, scale: o.scale });
    f.set(flower, [c[0], c[1] + up, c[2]], c[0] * 5, { tone: o.ftone, scale: o.fscale ?? o.scale });
  });
}
/** Plant in a pot, standing free. */
/** Chair or other seat with a cushion on it, as one body. */
export function seat(
  f: Frame,
  id: string,
  c: Vec3,
  rot: number,
  cushion: number,
  at: Vec3,
  o: { tone?: number; scale?: number } = {},
): void {
  f.body('furniture', () => {
    f.set(id, c, rot, o);
    const g = f.sub(c, rot);
    g.gen('cushion', at, 0, { tone: cushion, quat: qmul(yaw(g.rot), axisAngle(1, 0, 0, -0.3)), scale: 0.8 });
  });
}
export function plant(
  f: Frame,
  id: string,
  c: Vec3,
  o: { pot?: number; scale?: number; rot?: number; ps?: number } = {},
): void {
  const ps = o.ps ?? 1;
  f.body('prop', () => {
    f.set('planter', c, 0, { tone: o.pot ?? Tone.ivory, scale: ps });
    f.cyl([c[0], c[1] + 0.42 * ps, c[2]], 0.215 * ps, 0.06 * ps, Mat.Soil);
    f.set(id, [c[0], c[1] + 0.448 * ps, c[2]], o.rot ?? c[0] * 3, { scale: o.scale ?? 1 });
  });
}
/** Long planter box with a row of plants. */
export function trough(
  f: Frame,
  w: number,
  plants: string[],
  o: { mat?: MatId; tone?: number; h?: number; d?: number; scale?: number } = {},
): void {
  const h = o.h ?? 0.5,
    d = o.d ?? 0.42,
    m = o.mat ?? Mat.Concrete,
    t = o.tone ?? Tone.white;
  f.body('prop', () => {
    for (const s of [1, -1]) {
      f.box([0, h / 2, s * (d / 2 - 0.02)], [w, h, 0.04], m, { tone: t });
      f.box([s * (w / 2 - 0.02), h / 2, 0], [0.04, h, d - 0.081], m, { tone: t });
    }
    f.box([0, (h - 0.04) / 2, 0], [w - 0.082, h - 0.04, d - 0.082], Mat.Soil);
    plants.forEach((p, i) =>
      f.set(p, [((i + 0.5) / plants.length - 0.5) * (w - 0.2), h - 0.045, 0], i * 1.9, {
        scale: (o.scale ?? 1) * (0.9 + ((i * 7) % 5) * 0.05),
      }),
    );
  });
}

/** Bed 1.95 m wide; head towards -z. */
export function bed(f: Frame, tone: number, throwTone: number, pil: number[], round = true): void {
  f.body('furniture', () => {
    f.box([0, 0.05, 0], [1.7, 0.1, 1.9], Walnut, { tone: Tone.espresso });
    f.box([0, 0.2, 0], [2.1, 0.2, 2.2], Boucle, { tone });
    // Wide curved headboard out of upright cushions.
    if (round)
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 2 + ((i - 1.5) * Math.PI) / 10;
        f.gen('headboard', [Math.cos(a) * 2.366, 0.6, 1.13 - Math.sin(a) * 2.366], a, { tone });
      }
    else for (let i = 0; i < 7; i++) f.box([(i - 3) * 0.375, 0.62, -1.17], [0.37, 1.2, 0.13], Boucle, { tone });
    f.gen('mattress', [0, 0.42, 0.02], 0, { tone: Tone.white });
  });
  f.gen('duvet', [0, 0.622, 0.32], 0, { tone: Tone.ivory, ...LOOSE });
  f.body('prop', () => {
    f.box([0, 0.712, 0.78], [2.06, 0.016, 0.62], Mat.Linen, { tone: throwTone });
    for (const s of [1, -1]) f.box([s * 1.038, 0.54, 0.78], [0.016, 0.36, 0.62], Mat.Linen, { tone: throwTone });
  });
  for (const s of [1, -1]) {
    f.gen('bedpillow', [s * 0.46, 0.72, -0.72], 0, { tone: Tone.white, quat: qmul(f.q, tilt(0.62, 0, 0)), ...LOOSE });
    f.gen('bedpillow', [s * 0.46, 0.9, -0.5], 0, { tone: pil[0]!, quat: qmul(f.q, tilt(0.72, 0, 0)), ...LOOSE });
  }
  pil.slice(1).forEach((t, i) =>
    f.gen('cushion', [(i - (pil.length - 2) / 2) * 0.48, 0.95, -0.24], 0, {
      tone: t,
      quat: qmul(f.q, tilt(-0.42, 0, i * 0.1)),
      ...LOOSE,
    }),
  );
}
export function nightstand(f: Frame, lampPower = 3): void {
  f.body('furniture', () => {
    for (const s of [1, -1])
      for (const t of [1, -1]) f.box([s * 0.22, 0.11, t * 0.17], [0.024, 0.22, 0.024], Champagne);
    f.box([0, 0.33, 0], [0.52, 0.22, 0.42], Walnut);
    f.box([0, 0.33, 0.216], [0.46, 0.17, 0.012], Walnut);
    f.box([0, 0.33, 0.228], [0.16, 0.012, 0.012], Champagne);
    f.box([0, 0.4525, 0], [0.56, 0.025, 0.45], Nero);
  });
  lampOn(f, 'tablelamp', [-0.1, 0.466, -0.05], Tone.brass, { power: lampPower });
}
/** Row of cupboards standing against a wall behind it (-z side), fixed to the building. */
export function cupboards(
  f: Frame,
  n: number,
  w: number,
  y0: number,
  y1: number,
  d: number,
  mat: MatId,
  o: { tone?: number; handle?: boolean; inside?: MatId; split?: number; glass?: boolean } = {},
): void {
  const h = y1 - y0,
    m = o.split ?? 1;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * w,
      T = 0.02;
    // Carcass out of boards, so that shots open it.
    for (const s of [1, -1]) f.box([x + s * (w / 2 - T / 2), y0 + h / 2, 0], [T - 0.001, h, d], mat, { tone: o.tone });
    for (const y of [y0 + T / 2, y1 - T / 2]) f.box([x, y, 0], [w - 2 * T, T, d], mat, { tone: o.tone });
    f.box([x, y0 + h / 2, -d / 2 + 0.006], [w - 2 * T, h - 2 * T, 0.012], mat, { tone: o.tone });
    for (let k = 0; k < m; k++) {
      const yy = y0 + (h * (k + 0.5)) / m;
      f.box([x, yy, d / 2 + 0.01], [w - 0.005, h / m - 0.005, 0.019], o.glass ? Crystal : mat, {
        tone: o.glass ? Tone.smoke : o.tone,
        flags: 0,
      });
      if (o.handle !== false)
        f.box(
          m > 1
            ? [x, yy + h / m / 2 - 0.05, d / 2 + 0.028]
            : [x + (i % 2 ? -1 : 1) * (w / 2 - 0.05), yy, d / 2 + 0.028],
          m > 1 ? [w * 0.5, 0.012, 0.016] : [0.012, Math.min(0.5, h * 0.4), 0.016],
          Champagne,
          { flags: FIX },
        );
    }
  }
}
/** Open shelves between uprights; returns the heights of the boards. */
export function shelves(
  f: Frame,
  w: number,
  h: number,
  d: number,
  rows: number,
  cols: number,
  mat: MatId,
  o: { back?: MatId; y0?: number; light?: boolean; tone?: number } = {},
): number[] {
  const y0 = o.y0 ?? 0,
    ys: number[] = [],
    cw = w / cols;
  for (let i = 0; i <= cols; i++) f.box([(i - cols / 2) * cw, y0 + h / 2, 0], [0.03, h, d], mat, { tone: o.tone });
  for (let r = 0; r <= rows; r++) {
    const y = y0 + 0.015 + ((h - 0.03) * r) / rows;
    if (r < rows) ys.push(y + 0.015);
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5 - cols / 2) * cw;
      f.box([x, y, 0], [cw - 0.031, 0.03, d], mat, { tone: o.tone });
      if (o.light && r > 0)
        f.box([x, y - 0.018, d / 2 - 0.04], [cw - 0.1, 0.006, 0.014], Glow, {
          flags: FIX,
          pattern: Pattern.Lit,
          tone: Tone.warm,
        });
    }
  }
  if (o.back)
    for (let i = 0; i < cols; i++)
      for (let r = 0; r < 2; r++)
        f.box(
          [(i + 0.5 - cols / 2) * cw, y0 + h * (0.25 + r * 0.5), -d / 2 - 0.007],
          [cw - 0.002, h / 2 - 0.002, 0.014],
          o.back,
        );
  return ys;
}
/** Row of standing books filling a compartment. */
export const bookRow = (f: Frame, c: Vec3, w: number, h: number, i: number): number =>
  f.box([c[0], c[1] + h / 2 + 0.001, c[2]], [w, h, 0.19], Mat.Leather, {
    pattern: Pattern.Books,
    tone: i % 4 === 3 ? 0 : Tone.sand,
  });

/** Counter with panels in front and a thick stone top. */
export function counter(
  f: Frame,
  w: number,
  d: number,
  h: number,
  front: MatId,
  top: MatId,
  o: { tone?: number; waterfall?: boolean } = {},
): void {
  const n = Math.max(1, Math.round(w / 0.9)),
    cw = w / n;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * cw;
    f.box([x, (h - 0.04) / 2, 0], [cw - 0.001, h - 0.04, d - 0.06], front, { tone: o.tone });
    for (const s of [1, -1])
      f.box([x, (h - 0.04) / 2 + 0.04, s * (d / 2 - 0.02)], [cw - 0.008, h - 0.13, 0.018], front, { tone: o.tone });
    f.box([x, h - 0.02, 0], [cw - 0.0006, 0.04, d + 0.05], top);
  }
  if (o.waterfall) for (const s of [1, -1]) f.box([s * (w / 2 + 0.021), h / 2, 0], [0.04, h, d + 0.05], top);
}
/** Chandelier of upright brass tubes with glowing ends; hangs from a ceiling at height `top`. */
export function tubes(f: Frame, top: number, low: number, r: number, n: number): number {
  let first = -1;
  f.cyl([0, top - 0.02, 0], r * 0.72, 0.04, Champagne, { flags: HANG });
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996,
      q = Math.sqrt((i + 0.4) / n) * r,
      x = Math.cos(a) * q * 0.7,
      z = Math.sin(a) * q * 0.7,
      len = 0.42 + ((i * 37) % 11) * 0.035,
      y = low + ((i * 53) % 17) * 0.075 + (q / r) * 0.5;
    f.cyl([x, (top - 0.04 + y + len) / 2, z], 0.004, top - 0.04 - y - len, Steel, { flags: HANG });
    f.cyl([x, y + len / 2, z], 0.034, len, Champagne, { flags: HANG });
    const e = f.cyl([x, y - 0.045, z], 0.027, 0.09, Glow, { flags: HANG, pattern: Pattern.Lit, tone: Tone.warm });
    if (first < 0) first = e;
  }
  return first;
}
/** Glass globes on rods along a line. */
export function pendants(f: Frame, top: number, y: number, at: number[], z = 0, tone = Tone.warm): number[] {
  return at.map((x, i) => {
    f.cyl([x, top - 0.012, z], 0.06, 0.024, Champagne, { flags: HANG });
    const h = y + 0.118 + (i % 2) * 0.12;
    f.cyl([x, (top - 0.024 + h) / 2, z], 0.005, top - 0.024 - h, Steel, { flags: HANG, tone: Tone.brass });
    return f.gen('pendant', [x, h - 0.125, z], 0, { pattern: Pattern.Lit, tone, flags: HANG });
  });
}
/** Things of a laid place on a table; the seat is towards +z. */
export function place(f: Frame, y: number, full = true): void {
  f.set('plate', [0, y, 0.0], 0, { tone: Tone.white });
  f.set('cutlery', [0.2, y, 0.0]);
  if (full) f.set('napkin', [0, y + 0.02, 0.0], 0.1, { tone: Tone.blush });
  f.set('wineglass', [0.13, y, -0.2]);
  if (full) f.set('tumbler', [0.03, y, -0.22]);
}
/** Sun bed with a raised back towards -z. */
export function sunbed(f: Frame, tone: number, towel?: number): void {
  f.body('furniture', () => {
    for (const s of [1, -1]) {
      f.box([s * 0.31, 0.24, 0], [0.06, 0.08, 1.98], Mat.Teak);
      for (const z of [0.85, -0.6]) f.box([s * 0.31, 0.1, z], [0.06, 0.2, 0.06], Mat.Teak);
    }
    for (const z of [-0.95, -0.35, 0.3, 0.95]) f.box([0, 0.24, z], [0.558, 0.07, 0.07], Mat.Teak);
    f.box([0, 0.335, 0.36], [0.64, 0.11, 1.26], Linen, { tone });
    f.box([0, 0.52, -0.52], [0.64, 0.11, 0.74], Linen, { tone, quat: axisAngle(1, 0, 0, 0.52) });
    f.box([0, 0.4, -0.72], [0.5, 0.24, 0.03], Mat.Teak);
  });
  f.gen('roll', [0, 0.77, -0.7], 0, { tone, scale: 0.8, ...LOOSE });
  if (towel) f.set('towels', [0.02, 0.393, 0.72], 0.2, { tone: towel, scale: 0.8 });
}
export function parasol(f: Frame, tone: number): void {
  f.body('furniture', () => {
    f.box([0, 0.05, 0], [0.6, 0.1, 0.6], Mat.Concrete, { tone: Tone.charcoal });
    f.cyl([0, 1.25, 0], 0.026, 2.3, Mat.Teak);
    f.gen('parasol', [0, 2.42, 0], 0, { tone });
  });
}
/** Round garden table with chairs and something to drink. */
export function cafe(f: Frame, n: number, y = 0): void {
  f.set('gardentable', [0, y, 0]);
  ring(n, (a, i) => f.set('gardenchair', [Math.sin(a) * 0.72, y, Math.cos(a) * 0.72], a + Math.PI + 0.1 * i));
}
export { Lacquer, Picture };
