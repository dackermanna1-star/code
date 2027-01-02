/**
 * Street frame. Everything in the street sector is laid out in the frame used by the plan data:
 *   X runs along Via dell'Abbondanza towards ENE (bearing 59°), Z across it towards SSE, origin at the crossing with
 *   Vicolo di Paquius Proculus. The world group is turned by +31°, so world x = east and z = south.
 * Plan positions come from the Pompeii Bibliography & Mapping Project, rounded to 0.1 m (see docs/research/pompeii.md).
 */
import type { Stage } from '../../core/Stage.ts';
import type { Builder, Proto } from '../../kit/Builder.ts';
import type { Evidence } from '../../data/types.ts';
import { rng } from '../../kit/noise.ts';
import { Paint } from './paint.ts';

export type V3 = [number, number, number];
export const ROT = 31 * Math.PI / 180, COS = Math.cos(ROT), SIN = Math.sin(ROT);
/** street → world and back (plan coordinates) */
export const toWorld = (X: number, Z: number): [number, number] => [COS * X + SIN * Z, -SIN * X + COS * Z];
export const toStreet = (x: number, z: number): [number, number] => [COS * x - SIN * z, SIN * x + COS * z];

/** piecewise-linear table lookup */
export const table = (t: [number, number][]) => (x: number) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + (q - p) * (x - a) / (b - a); } return t[t.length - 1][1]; };
/** level of the carriageway crown along the street (straight segments between measured spot heights) */
export const road = table([[-400, 2.2], [-62, 0.25], [-32, 0.5], [0, 0], [44, -0.55], [83, -1.05], [120, -1.3], [520, -6.4]]);
export const KERB = 0.35;
/** pavement level */
export const walk = (X: number) => road(X) + KERB;
/** carriageway edges */
export const kerbN = table([[-60, -2.0], [40, -1.6], [90, -1.2], [120, -1.0]]);
export const kerbS = table([[-60, 2.1], [40, 2.3], [90, 2.9], [120, 3.0]]);
/** façade lines */
export const frontS = table([[-55, 4.9], [-35, 4.0], [0, 3.7], [20, 3.7], [35, 4.0], [50, 4.3], [75, 4.3], [90, 4.9], [115, 5.3]]);
export const frontN = table([[-55, -4.2], [-30, -4.2], [-20, -3.4], [-5, -3.4], [0, -4.1], [10, -4.1], [25, -2.9], [35, -2.4], [42, -2.2], [46.5, -2.1], [63.4, -2.1], [63.5, -3.2], [117, -3.2]]);

/** House floors: pavement at the door plus a low step. */
export const FLOOR = { proculus: 0.36, amandio: 0.25, placidus: -0.54, stephanus: 0.94, asellina: 0.3, workshop: -0.19, flat: -0.29, bakery: -0.44 };

/** Build context shared by all modules of this world. Builder calls use street coordinates; the helpers below turn them into world ones. */
export class Site {
  readonly b: Builder; readonly paint: Paint; r = rng(79);
  constructor(readonly s: Stage) { this.b = s.b; this.paint = new Paint(s); }
  /** street → world point */
  W(X: number, Y: number, Z: number): V3 { const [x, z] = toWorld(X, Z); return [x, Y, z]; }
  point(id: string, X: number, Y: number, Z: number, r = 0.5, reach = 5) { this.s.point(id, this.W(X, Y, Z), r, reach); }
  door(p: Proto, X: number, Y: number, Z: number, ry: number, o: Parameters<Stage['door']>[2]) { const [x, z] = toWorld(X, Z); this.s.door(p, { x, y: Y, z, ry: ry + ROT }, o); }
  /** actor in street coordinates; `ry` 0 faces +Z (south side), 90° faces +X (down the street) */
  actor(name: string, X: number, Z: number, o: { y?: number; ry?: number; path?: [number, number, number?, string?][]; evidence?: Evidence; [k: string]: unknown } = {}) { const [x, z] = toWorld(X, Z); const path = o.path?.map(p => { const [a, c] = toWorld(p[0], p[1]); return [a, c, ...p.slice(2)]; }); return (this.s.actors.add as any)(name, { ...o, x, z, ry: (o.ry ?? 0) + ROT, ...(path ? { path } : {}) }); }
  lamp(X: number, Y: number, Z: number, o: Parameters<Stage['lamp']>[1] = {}) { this.s.lamp(this.W(X, Y, Z), o); }
  smoke(X: number, Y: number, Z: number, w: number, h: number, c?: string) { this.s.smoke(this.W(X, Y, Z), w, h, c); }
  footing(name: string, x0: number, x1: number, z0: number, z1: number, y0 = -9, y1 = 99) { this.s.footing(name, (x, y, z) => { if (y < y0 || y > y1) return false; const [X, Z] = toStreet(x, z); return X > x0 && X < x1 && Z > z0 && Z < z1; }); }
}
