import type { Vec3 } from './vec';

/** Linear colour from an sRGB hex code. */
const lin = (h: number): Vec3 =>
  [h >> 16, (h >> 8) & 255, h & 255].map((x) => {
    const c = x / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Vec3;

/** Colours that paint, cloth, metal and lamps can take. The first entry means "as the material is". */
const PALETTE = {
  none: 0xffffff,
  white: 0xf1eeea,
  ivory: 0xe9e1d3,
  cream: 0xdccfba,
  sand: 0xc9b596,
  taupe: 0x9b8a79,
  mocha: 0x6d5747,
  espresso: 0x3b2c23,
  charcoal: 0x35363a,
  black: 0x18181b,
  grey: 0x9a9b9d,
  pearl: 0xc9c8c5,
  blush: 0xdcb3a4,
  rose: 0xb86f6b,
  terracotta: 0xb4613d,
  rust: 0x8a3f25,
  ochre: 0xc7963e,
  mustard: 0xdaa92e,
  olive: 0x6d6f3f,
  sage: 0x9caa8b,
  emerald: 0x1f5a45,
  leaf: 0x4d7a2b,
  teal: 0x23676f,
  aqua: 0x8fcfd3,
  sky: 0x8db4cf,
  ocean: 0x2c6288,
  navy: 0x1c2f4d,
  indigo: 0x3a3a68,
  plum: 0x5b2f4b,
  wine: 0x5b1722,
  red: 0xb3221f,
  orange: 0xe0762a,
  yellow: 0xf0c93a,
  gold: 0xd9ab58,
  brass: 0xc99a4b,
  bronze: 0x7f5a38,
  copper: 0xc27a53,
  champagne: 0xcdb796,
  chrome: 0xd4d6da,
  steel: 0xa3a6aa,
  gunmetal: 0x55585e,
  /** Lamp colours. */
  warm: 0xffd9a0,
  candle: 0xffc27a,
  daylight: 0xfff4e6,
  neonPink: 0xff4f9a,
  neonBlue: 0x3fb4ff,
  neonGreen: 0x58ff9a,
  /** Bottles and tinted glass. */
  bottle: 0x24452a,
  amber: 0xb0641c,
  smoke: 0x6a6660,
  clear: 0xeef6f4,
  aquaGlass: 0xb9e2df,
  lemon: 0xf2d43c,
  lime: 0x7fae35,
  skin: 0xcf9a72,
  paper: 0xf4f0e6,
  tan: 0xb8854f,
  cherry: 0xc4162c,
} as const;
export type ToneName = keyof typeof PALETTE;
const names = Object.keys(PALETTE) as ToneName[];
if (names.length > 64) throw new Error('too many colours');
export const Tone = Object.fromEntries(names.map((n, i) => [n, i])) as Record<ToneName, number>;
export const TONES: readonly Vec3[] = names.map((n) => lin(PALETTE[n]));

/** Pictures of the material `Canvas` and `Screen`: what the tone field means there. */
export const PICTURES = [
  'art0',
  'art1',
  'art2',
  'art3',
  'pic0',
  'pic1',
  'pic2',
  'pic3',
  'pic4',
  'pic5',
  'pic6',
  'pic7',
  'scr0',
  'scr1',
  'scr2',
] as const;
export const Picture = Object.fromEntries(PICTURES.map((n, i) => [n, i])) as Record<(typeof PICTURES)[number], number>;
