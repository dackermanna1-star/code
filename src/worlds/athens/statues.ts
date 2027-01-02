/** Loads the baked figures and places them as bronzes, marbles and painted herms. */
import { near, type Ctx } from './ctx.ts';
import { C } from './ctx.ts';
import type { Builder, Proto } from '../../kit/Builder.ts';
import url from './statues.bin?url';

export type Statue = 'harmodios' | 'aristogeiton' | 'draped1' | 'draped2' | 'zeus' | 'youth' | 'hephaistos' | 'athena' | 'mother' | 'herm0' | 'herm1' | 'herm2' | 'herm3' | 'herm4' | 'combat0' | 'combat1' | 'combat2' | 'combat3';
interface Geo { P: Float32Array; N: Float32Array; U: Float32Array; I: Uint16Array }
const geos = new Map<string, Geo[]>();
export async function loadStatues() { if (geos.size) return; const buf = await (await fetch(url)).arrayBuffer(); const hl = new DataView(buf).getUint32(0, true); const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); const o = 4 + hl; for (const e of head) geos.set(e.name, e.lod.map((l: any) => { const q = new Uint16Array(buf, o + l.p, l.nv * 3), n = new Int8Array(buf, o + l.n, l.nv * 3); const P = new Float32Array(l.nv * 3), N = new Float32Array(l.nv * 3), U = new Float32Array(l.nv * 2); for (let i = 0; i < l.nv * 3; i++) { const c = i % 3; P[i] = e.lo[c] + q[i] / 65535 * (e.hi[c] - e.lo[c]); N[i] = n[i] / 127; } for (let i = 0; i < l.nv; i++) { U[i * 2] = Math.abs(N[i * 3]) > 0.6 ? P[i * 3 + 2] : P[i * 3]; U[i * 2 + 1] = P[i * 3 + 1]; } return { P, N, U, I: new Uint16Array(buf, o + l.i, l.ni) }; })); }
export interface Cast { near: Proto; far: Proto }
/** Make a statue in a given surface. `tone(y,z)` may darken parts (oil and dust in the folds of a bronze). */
export function cast(b: Builder, n: Statue, s: string, tint = '#ffffff', tone?: (x: number, y: number, z: number, ny: number) => number): Cast { const g = geos.get(n); const mk = (q: Geo) => b.proto(() => b.with({ s, tint }, () => { let T: Float32Array; if (tone) { T = new Float32Array(q.P.length / 3); for (let i = 0; i < T.length; i++) T[i] = tone(q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2], q.N[i * 3 + 1]); } b.raw(q.P, q.N, q.U, q.I, { tints: T, collide: false }); })); return { near: mk(g[0]), far: mk(g[1]) }; }
export function stand(b: Builder, c: Cast, at: { x: number; y: number; z: number; ry?: number; s?: number; rx?: number; rz?: number; tint?: string; sz?: number }, solid = 0.5) { near(b, () => b.stamp(c.near, at)); b.with({ lod: 'far' }, () => b.stamp(c.far, at)); if (solid) b.blocker(solid * (at.s ?? 1), 1.7 * (at.s ?? 1), solid * (at.s ?? 1), { x: at.x, y: at.y, z: at.z, ry: at.ry }); }
/** oiled bronze: bright on shoulders and brows, darker low down and under folds */
export const bronzeTone = (_x: number, y: number, _z: number, ny: number) => 0.72 + 0.2 * ny + 0.16 * Math.min(1, y / 1.7);
export const heads = (cx: Ctx) => { void C; return [0, 1, 2, 3, 4].map(i => cast(cx.b, ('herm' + i) as Statue, 'marble', '#fbf6ec')); };
