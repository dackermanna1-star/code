import type { BodyId, Dims } from '../../vehicle/specs';

/** Styling parameters. Lengths in metres, z measured from the wheelbase midpoint (+ forward). */
export interface Shape {
  doors: 2 | 4; tail: 'deck' | 'gate' | 'bed' | 'box';
  /** windshield base / top, rear glass top / base (centreline) */
  zA: number; zB: number; zC: number; zD: number;
  /** half-width of the roof as a fraction of body half-width, and belt inset */
  roofW: number; beltIn: number;
  bPillar: number; cFront: [number, number]; cargo?: [number, number, number];
  /** nose: hood leading-edge height, bow of the front in plan, corner depth */
  hoodF: number; bowF: number; cornF: number; bowR: number; cornR: number; deckR: number;
  /** crown of the hood and centre bulge */
  crown: number; dome: number;
  /** body side: tuck at the sill, bulge, shoulder radius, crease strength */
  tuck: number; shoulder: number; crease: number; flare: number;
  grille: 'slats' | 'mesh' | 'bars' | 'wide' | 'truck'; gw: number; gChrome: number;
  /** headlight: inner u, wrap back along side, bottom/top height offset below hood edge, tilt */
  hl: { u: number; wrap: number; lo: number; hi: number; tilt: number; round?: boolean };
  tl: { u: number; wrap: number; lo: number; hi: number; bar?: boolean };
  bumperTop: number; intake: [number, number]; chrome: number; blackTrim: number;
  wheel: 'five' | 'multi' | 'steel' | 'truck' | 'mesh' | 'turbine' | 'plain'; rimColor: number; caliper: number; exhaust: 0 | 1 | 2 | 4; spoiler: number; seats: number;
}
const B: Shape = {
  doors: 4, tail: 'deck', zA: 0.86, zB: 0.12, zC: -1.02, zD: -1.7, roofW: 0.66, beltIn: 0.1, bPillar: -0.1, cFront: [-1.18, -0.98], hoodF: 0.17, bowF: 0.13, cornF: 0.42, bowR: 0.09, cornR: 0.36, deckR: 0.06,
  crown: 0.035, dome: 0.012, tuck: 0.075, shoulder: 0.1, crease: 0.014, flare: 0.018, grille: 'mesh', gw: 0.42, gChrome: 0, hl: { u: 0.52, wrap: 0.42, lo: 0.13, hi: 0.02, tilt: 0.03 }, tl: { u: 0.5, wrap: 0.3, lo: 0.17, hi: 0.03 },
  bumperTop: 0.56, intake: [0.2, 0.4], chrome: 0, blackTrim: 1, wheel: 'five', rimColor: 0x8c9094, caliper: 0x9a1512, exhaust: 2, spoiler: 0, seats: 0x1c1d20,
};
const mk = (s: Partial<Shape>): Shape => ({ ...B, ...s });
export const SHAPES: Record<BodyId, Shape> = {
  muscle: mk({ doors: 2, zA: 0.55, zB: -0.1, zC: -0.85, zD: -1.78, roofW: 0.64, beltIn: 0.12, bPillar: -0.72, cFront: [-1.12, -0.86], hoodF: 0.1, bowF: 0.1, cornF: 0.3, bowR: 0.07, cornR: 0.26, deckR: 0.01, crown: 0.03, dome: 0.05, tuck: 0.09, shoulder: 0.115, crease: 0.022, flare: 0.028,
    grille: 'wide', gw: 0.8, hl: { u: 0.5, wrap: 0.05, lo: 0.17, hi: 0.035, tilt: 0, round: true }, tl: { u: 0.12, wrap: 0.03, lo: 0.17, hi: 0.05, bar: true }, bumperTop: 0.6, intake: [0.22, 0.4], wheel: 'five', rimColor: 0x6c7076, caliper: 0xb01512, exhaust: 2, spoiler: 0.06 }),
  sport: mk({ zA: 0.92, zB: 0.12, zC: -0.98, zD: -1.74, roofW: 0.65, bPillar: -0.12, cFront: [-1.26, -1.0], hoodF: 0.2, bowF: 0.17, cornF: 0.5, cornR: 0.42, bowR: 0.13, deckR: 0.03, flare: 0.022, crease: 0.02, grille: 'mesh', gw: 0.4, hl: { u: 0.46, wrap: 0.5, lo: 0.115, hi: 0.005, tilt: 0.045 }, tl: { u: 0.36, wrap: 0.34, lo: 0.17, hi: 0.045, bar: true }, intake: [0.17, 0.4], bumperTop: 0.54, wheel: 'multi', rimColor: 0x6a6e74, caliper: 0xb01512, exhaust: 2, spoiler: 0.025 }),
  classic: mk({ zA: 0.74, zB: 0.16, zC: -0.92, zD: -1.4, roofW: 0.72, beltIn: 0.085, bPillar: -0.18, cFront: [-1.12, -0.98], hoodF: 0.07, bowF: 0.06, cornF: 0.2, bowR: 0.05, cornR: 0.2, deckR: 0.03, crown: 0.02, dome: 0, tuck: 0.05, shoulder: 0.07, crease: 0.012, flare: 0.012,
    grille: 'bars', gw: 0.38, gChrome: 1, hl: { u: 0.45, wrap: 0.12, lo: 0.2, hi: 0.04, tilt: 0 }, tl: { u: 0.42, wrap: 0.12, lo: 0.24, hi: 0.06 }, bumperTop: 0.58, intake: [0.27, 0.33], chrome: 1, blackTrim: 0, wheel: 'steel', rimColor: 0xb8bcc0, caliper: 0x3a3a3a, exhaust: 1, seats: 0x4a2022 }),
  pickup: mk({ zA: 1.34, zB: 0.72, zC: -0.72, zD: -0.86, roofW: 0.76, beltIn: 0.08, bPillar: 0.12, cFront: [-0.72, -0.64], tail: 'bed', hoodF: 0.07, bowF: 0.1, cornF: 0.24, bowR: 0.03, cornR: 0.1, deckR: 0, crown: 0.04, dome: 0.03, tuck: 0.05, shoulder: 0.09, crease: 0.016, flare: 0.045,
    grille: 'truck', gw: 0.62, gChrome: 1, hl: { u: 0.66, wrap: 0.22, lo: 0.36, hi: 0.06, tilt: 0 }, tl: { u: 0.8, wrap: 0.14, lo: 0.42, hi: 0.04 }, bumperTop: 0.72, intake: [0.36, 0.5], chrome: 1, wheel: 'truck', rimColor: 0x9a9ea2, caliper: 0x3a3a3a, exhaust: 1, seats: 0x2a2826 }),
  suv: mk({ zA: 0.98, zB: 0.32, zC: -1.86, zD: -2.2, roofW: 0.72, beltIn: 0.09, bPillar: -0.12, cFront: [-1.02, -0.98], cargo: [-1.12, -1.98, -1.82], tail: 'gate', hoodF: 0.12, bowF: 0.13, cornF: 0.38, bowR: 0.07, cornR: 0.3, deckR: 0, crown: 0.035, dome: 0.025, flare: 0.035, crease: 0.018, grille: 'mesh', gw: 0.46, hl: { u: 0.52, wrap: 0.4, lo: 0.2, hi: 0.05, tilt: 0.02 }, tl: { u: 0.52, wrap: 0.3, lo: 0.2, hi: -0.04 }, bumperTop: 0.68, intake: [0.26, 0.5], wheel: 'mesh', rimColor: 0x565a60, caliper: 0xb8860b, exhaust: 4, spoiler: 0.02 }),
  hatch: mk({ zA: 1.0, zB: 0.3, zC: -1.34, zD: -1.78, roofW: 0.68, bPillar: -0.12, cFront: [-1.2, -1.06], tail: 'gate', hoodF: 0.17, bowF: 0.17, cornF: 0.46, bowR: 0.1, cornR: 0.34, deckR: 0, flare: 0.018, crease: 0.018, grille: 'mesh', gw: 0.48, hl: { u: 0.5, wrap: 0.46, lo: 0.13, hi: 0.0, tilt: 0.04 }, tl: { u: 0.5, wrap: 0.3, lo: 0.2, hi: 0.0 }, wheel: 'multi', rimColor: 0x50545a, caliper: 0xc8a010, exhaust: 2, spoiler: 0.05 }),
  lux: mk({ zA: 0.98, zB: 0.24, zC: -1.14, zD: -1.86, roofW: 0.66, bPillar: -0.12, cFront: [-1.42, -1.16], hoodF: 0.12, bowF: 0.11, cornF: 0.36, bowR: 0.1, cornR: 0.34, deckR: 0.07, crown: 0.045, dome: 0.02, crease: 0.016, flare: 0.022, shoulder: 0.12, grille: 'slats', gw: 0.34, gChrome: 1, hl: { u: 0.48, wrap: 0.36, lo: 0.17, hi: 0.03, tilt: 0.02 }, tl: { u: 0.56, wrap: 0.26, lo: 0.24, hi: 0.03 }, chrome: 0.6, blackTrim: 0, wheel: 'turbine', rimColor: 0xc8ccd0, caliper: 0x55585c, exhaust: 2, seats: 0x7a5a3c }),
  van: mk({ zA: 1.62, zB: 0.92, zC: -2.3, zD: -2.45, roofW: 0.84, beltIn: 0.05, bPillar: 0.3, cFront: [0.2, 0.2], tail: 'gate', hoodF: 0.2, bowF: 0.14, cornF: 0.34, bowR: 0.03, cornR: 0.14, deckR: 0, crown: 0.03, dome: 0, tuck: 0.04, shoulder: 0.06, crease: 0.01, flare: 0.01, grille: 'slats', gw: 0.44, hl: { u: 0.55, wrap: 0.35, lo: 0.24, hi: 0.03, tilt: 0.03 }, tl: { u: 0.84, wrap: 0.05, lo: 0.4, hi: 0.0 }, bumperTop: 0.62, intake: [0.28, 0.44], wheel: 'plain', rimColor: 0x8a8e92, caliper: 0x303030, exhaust: 1, seats: 0x26282a }),
  box: mk({ zA: 2.4, zB: 1.86, zC: 0.75, zD: 0.65, roofW: 0.84, beltIn: 0.06, bPillar: 1.0, cFront: [0.92, 0.9], tail: 'box', hoodF: 0.12, bowF: 0.1, cornF: 0.24, bowR: 0.02, cornR: 0.06, deckR: 0, crown: 0.03, dome: 0, tuck: 0.03, shoulder: 0.06, crease: 0.008, flare: 0.01, grille: 'slats', gw: 0.5, hl: { u: 0.6, wrap: 0.16, lo: 0.32, hi: 0.08, tilt: 0 }, tl: { u: 0.84, wrap: 0.02, lo: 0.3, hi: 0.1 }, bumperTop: 0.72, intake: [0.4, 0.55], wheel: 'plain', rimColor: 0xb8b8b4, caliper: 0x303030, exhaust: 1, seats: 0x26282a }),
};
/** Clamp a style to the actual vehicle so one body style serves several specs. */
export function shapeFor(body: BodyId, d: Dims): Shape {
  const s = { ...SHAPES[body] }, zr = d.WB / 2 + d.FO - d.L; s.zD = Math.max(s.zD, zr + (s.tail === 'deck' ? 0.34 : 0.1)); s.zC = Math.max(s.zC, s.zD + 0.08); return s;
}
