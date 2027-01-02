/** Egyptian building parts used all over the world: battered masses, cavetto cornices, mud roofs on palm beams, painted door cases, window grilles, plaster scars. */
import * as THREE from 'three';
import type { Builder } from '../../kit/Builder.ts';
import { rng } from '../../kit/noise.ts';

export type V3 = [number, number, number];
export const RED = '#9a4530', YEL = '#cf9f45', GRN = '#6e8b4e', BLU = '#3b6a96', WHT = '#ede6d6', BLK = '#2a2622', TURQ = '#6aaea4';

/** Mitred moulding around a w × d rectangle centred on the origin. profile = [outward offset, y] from bottom to top. */
export function ring(b: Builder, w: number, d: number, prof: [number, number][], sides = 'nsew') {
  const n = prof.length; const nr: [number, number][] = prof.map((_, i) => { const p = prof[Math.max(0, i - 1)], q = prof[Math.min(n - 1, i + 1)]; const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  const X = w / 2, Z = d / 2; const S: Record<string, [number, number, number, number]> = { s: [-1, 1, 1, 1], e: [1, 1, 1, -1], n: [1, -1, -1, -1], w: [-1, -1, -1, 1] };
  for (const k of sides) { const [x0, z0, x1, z1] = S[k]; const nx = k === 'e' ? 1 : k === 'w' ? -1 : 0, nz = k === 's' ? 1 : k === 'n' ? -1 : 0; const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; let acc = 0; const L = k === 's' || k === 'n' ? w : d;
    for (let i = 0; i < n; i++) { const [o, y] = prof[i]; if (i) acc += Math.hypot(o - prof[i - 1][0], y - prof[i - 1][1]); P.push(x0 * (X + o), y, z0 * (Z + o), x1 * (X + o), y, z1 * (Z + o)); for (let j = 0; j < 2; j++) N.push(nx * nr[i][0], nr[i][1], nz * nr[i][0]); U.push(-o, acc, L + o, acc); if (i) { const a = i * 2; I.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); } }
    b.raw(P, N, U, I, { collide: false }); }
}
/** Torus roll and cavetto cornice; h = total height, standing on y. Closed on top. */
export function cavetto(b: Builder, w: number, d: number, y: number, h: number, o: { proj?: number; torus?: number; sides?: string; top?: boolean } = {}) {
  const t = o.torus ?? h * 0.14, p = o.proj ?? h * 0.55, pr: [number, number][] = [[0, y]]; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + Math.PI * i / 6; pr.push([t * (0.15 + Math.cos(a) * 0.95), y + t + Math.sin(a) * t]); } const y0 = y + t * 2, hc = h - t * 2 - h * 0.16; for (let i = 0; i <= 6; i++) { const f = i / 6; pr.push([p * (1 - Math.cos(f * Math.PI / 2)), y0 + hc * Math.sin(f * Math.PI / 2 * 0.98)]); } pr.push([p, y + h], [0, y + h]); ring(b, w, d, pr, o.sides);
  if (o.top !== false) b.box(w + 0.02, h, d + 0.02, { y: y - 0.005, skip: 'y-' });
}
/** Solid with four sloping sides. Insets: how far each side has moved in at the top (−x, +x, −z, +z). Faces can take different surfaces. */
export function frustum(b: Builder, x0: number, x1: number, z0: number, z1: number, y0: number, h: number, ins: [number, number, number, number], o: { faces?: Partial<Record<'x-' | 'x+' | 'z-' | 'z+' | 'y+', string | null>>; seg?: number; collide?: boolean } = {}) {
  const y1 = y0 + h; const A: V3 = [x0, y0, z0], B: V3 = [x1, y0, z0], C: V3 = [x1, y0, z1], D: V3 = [x0, y0, z1]; const a: V3 = [x0 + ins[0], y1, z0 + ins[2]], c: V3 = [x1 - ins[1], y1, z1 - ins[3]], bb: V3 = [x1 - ins[1], y1, z0 + ins[2]], d: V3 = [x0 + ins[0], y1, z1 - ins[3]];
  const F: [string, V3, V3, V3, V3][] = [['z+', D, C, c, d], ['z-', B, A, a, bb], ['x+', C, B, bb, c], ['x-', A, D, d, a], ['y+', d, c, bb, a]];
  for (const [k, p, q, r, t] of F) { const s = o.faces && k in o.faces ? (o.faces as any)[k] : b.st.s; if (s === null) continue; const L = (m: V3, n: V3) => Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]); const sg = o.seg ?? 1.2; b.with({ s, collide: o.collide ?? b.st.collide }, () => b.quad(p, q, r, t, { nu: b.st.wobble ? Math.max(1, Math.round(L(p, q) / sg)) : 1, nv: b.st.wobble ? Math.max(1, Math.round(L(p, t) / sg)) : 1, uv: [k[0] === 'x' ? p[2] : p[0], k === 'y+' ? p[2] : p[1]] })); }
}
/** Irregular patch where plaster has dropped off and the brick shows. Lies in the local xy plane, facing +z. */
export function scar(b: Builder, x: number, y: number, w: number, h: number, seed = 1, s = 'brick', d = 0.006) {
  const r = rng(seed), n = 13; const pts: [number, number][] = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const k = 0.72 + r() * 0.36; pts.push([x + Math.cos(a) * w / 2 * k * (1 + 0.15 * Math.sign(Math.cos(a))), Math.max(y - h / 2, y + Math.sin(a) * h / 2 * k)]); }
  b.with({ s, collide: false, bevel: 0, wobble: 0 }, () => b.prism(pts, d * 2, { z: -d }));
}
export interface RoofOpts { t?: number; span?: 'x' | 'z'; every?: number; ceil?: string | null; ceilTint?: string; beamS?: string; beamTint?: string; holes?: [number, number, number, number][]; s?: string; seed?: number; bw?: number }
/** Flat mud roof on beams and mats; y = underside. */
export function flatRoof(b: Builder, x0: number, x1: number, z0: number, z1: number, y: number, o: RoofOpts = {}) {
  const t = o.t ?? 0.24, w = x1 - x0, d = z1 - z0; const out: [number, number][] = [[x0, -z0], [x0, -z1], [x1, -z1], [x1, -z0]]; const H = (o.holes ?? []).map(h => [[h[0], -h[2]], [h[1], -h[2]], [h[1], -h[3]], [h[0], -h[3]]] as [number, number][]);
  b.with({ s: o.s ?? 'mud', wobble: 0, bevel: 0 }, () => b.at({ y, rx: -Math.PI / 2 }, () => b.prism(out, t, { holes: H })));
  if (o.ceil !== null) b.with({ s: o.ceil ?? 'reed', tint: o.ceilTint ?? '#d8c8a8', wobble: 0, bevel: 0, collide: false }, () => b.at({ y: y - 0.014, rx: -Math.PI / 2 }, () => b.prism(out, 0.012, { holes: H })));
  const along = o.span ?? (w < d ? 'x' : 'z'), L = along === 'x' ? d : w, n = Math.max(1, Math.round(L / (o.every ?? 0.82))), r = rng(o.seed ?? 5), bw = o.bw ?? 0.15;
  b.with({ s: o.beamS ?? 'wood', tint: o.beamTint ?? '#ffffff', wobble: 0, collide: false, lod: 'near' }, () => { for (let i = 0; i < n; i++) { const q = (along === 'x' ? z0 : x0) + L * (i + 0.5) / n + (r() - 0.5) * 0.06; const c = (along === 'x' ? H.length && (o.holes).some(h => q > h[2] && q < h[3]) : (o.holes ?? []).some(h => q > h[0] && q < h[1])); if (c) continue; const s = bw * (0.9 + r() * 0.25); along === 'x' ? b.beam([x0 - 0.05, y - s * 0.52, q], [x1 + 0.05, y - s * 0.52 + (r() - 0.5) * 0.02, q], s, s) : b.beam([q, y - s * 0.52, z0 - 0.05], [q + (r() - 0.5) * 0.03, y - s * 0.52, z1 + 0.05], s, s); } });
}
/** Low parapet walls round a flat roof. sides any of 'nsew' (n = −z). */
export function parapet(b: Builder, x0: number, x1: number, z0: number, z1: number, y: number, h: number, sides: string, t = 0.3) {
  if (sides.includes('n')) b.box(x1 - x0, h, t, { x: (x0 + x1) / 2, y, z: z0 + t / 2 }); if (sides.includes('s')) b.box(x1 - x0, h, t, { x: (x0 + x1) / 2, y, z: z1 - t / 2 });
  if (sides.includes('w')) b.box(t, h, z1 - z0 - 0.02, { x: x0 + t / 2, y, z: (z0 + z1) / 2 }); if (sides.includes('e')) b.box(t, h, z1 - z0 - 0.02, { x: x1 - t / 2, y, z: (z0 + z1) / 2 });
}
/**
 * Painted wooden door case standing in an opening of clear width w and height h in a wall of thickness t (wall along x, origin on the threshold).
 * Colours after General Ramose's house (Borchardt): red-brown frame with yellow bands; white surround edged in black with a white cavetto on the show side.
 */
export function doorCase(b: Builder, w: number, h: number, t: number, o: { frame?: string; band?: string; show?: number[]; sill?: boolean } = {}) {
  b.with({ s: 'paint', wobble: 0, bevel: 0.008, collide: false }, () => {
    const fr = o.frame ?? RED, D = t + 0.05; b.with({ tint: fr }, () => { for (const sx of [-1, 1]) b.box(0.09, h, D, { x: sx * (w / 2 + 0.035) }); b.box(w + 0.16, 0.1, D, { y: h - 0.01 }); });
    if (o.band) for (const sz of [-1, 1]) b.with({ tint: o.band, lod: 'near' }, () => { for (const sx of [-1, 1]) b.box(0.028, h - 0.04, 0.008, { x: sx * (w / 2 + 0.035), z: sz * (D / 2 + 0.002) }); b.box(w + 0.1, 0.028, 0.008, { y: h + 0.025, z: sz * (D / 2 + 0.002) }); });
    for (const sz of o.show ?? []) b.at({ z: sz * t / 2, ry: sz < 0 ? Math.PI : 0 }, () => { const m = 0.2; b.with({ tint: BLK }, () => { for (const sx of [-1, 1]) b.box(m + 0.05, h + m + 0.075, 0.018, { x: sx * (w / 2 + 0.08 + m / 2) }); b.box(w + 0.16 + m * 2, m, 0.018, { y: h + 0.1 }); }); b.with({ s: 'white' }, () => { for (const sx of [-1, 1]) b.box(m, h + m + 0.05, 0.034, { x: sx * (w / 2 + 0.08 + m / 2) }); b.box(w + 0.16 + m * 2 - 0.03, m - 0.03, 0.034, { y: h + 0.1 }); b.at({ z: -0.02 }, () => cavetto(b, w + 0.2 + m * 2, 0.07, h + 0.1 + m, 0.24, { proj: 0.11, torus: 0.028, sides: 'sew', top: true })); }); });
  });
  if (o.sill !== false) b.with({ s: 'lime', wobble: 0, tint: '#d8ccb4' }, () => b.box(w + 0.2, 0.05, t + 0.12, { y: -0.03 }));
}
/** Window grille with upright slots (limestone or wood), filling w × h; origin = bottom centre. */
export function grille(b: Builder, w: number, h: number, o: { s?: string; tint?: string; rows?: number } = {}) { b.with({ s: o.s ?? 'lime', tint: o.tint ?? '#ffffff', wobble: 0, bevel: 0.006, collide: false }, () => { const rows = o.rows ?? 1, n = Math.max(3, Math.round(w / 0.13)); for (let k = 0; k <= rows; k++) b.box(w, 0.055, 0.1, { y: (h - 0.055) * k / rows }); for (let i = 0; i <= n; i++) b.box(0.045, h, 0.08, { x: -w / 2 + w * i / n }); }); }
/** Solid straight stair rising towards −z, n risers. */
export function steps(b: Builder, w: number, rise: number, run: number, n: number, y0 = 0) { for (let i = 0; i < n; i++) b.box(w, rise * (i + 1) / n + y0, run / n + 0.01, { z: -run * (i + 0.5) / n, y: -y0, skip: 'y-' }); }
/** Collapsed / thrown-down mud brick heap */
export function bricks(b: Builder, n: number, R: number, seed = 3, size: V3 = [0.33, 0.09, 0.16]) { const r = rng(seed); b.with({ s: 'brick', wobble: 0.004, seg: 0.2, collide: false, lod: 'near' }, () => { for (let i = 0; i < n; i++) { const d = Math.sqrt(r()) * R, a = r() * 6.28; const k = Math.max(0, 1 - d / R); b.box(size[0], size[1], size[2], { x: Math.cos(a) * d, z: Math.sin(a) * d, y: k * r() * R * 0.35, ry: r() * 6, rx: (r() - 0.5) * 0.7 * k, rz: (r() - 0.5) * 0.7 * k, rnd: true }); } }); }
/** neat stack of drying bricks */
export function brickStack(b: Builder, nx: number, ny: number, nz: number, seed = 2) { const r = rng(seed); b.with({ s: 'brick', wobble: 0, lod: 'near', bevel: 0, collide: false }, () => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (j < ny - 1 || r() > 0.35) b.box(0.32, 0.088, 0.15, { x: (i - (nx - 1) / 2) * 0.345 + (r() - 0.5) * 0.02, y: j * 0.092, z: (k - (nz - 1) / 2) * 0.17 + (r() - 0.5) * 0.012, ry: (r() - 0.5) * 0.08, rnd: true }); }); b.blocker(nx * 0.345, ny * 0.092, nz * 0.17); }
export const col = (s: string) => new THREE.Color(s);

/** Closed mud-plastered house seen from outside: body, optional raised central hall with clerestory slots, parapets, beam ends, blind door, scars. Frame origin = centre on the ground. */
export function house(b: Builder, o: { w: number; d: number; h: number; core?: [number, number, number, number, number]; seed?: number; door?: ('n' | 's' | 'e' | 'w')[]; white?: boolean; slots?: number; y?: number; detail?: boolean }) {
  const r = rng(o.seed ?? 1), { w, d, h } = o, y = o.y ?? -0.35, s = o.white ? 'white' : 'mud', tn = ['#ffffff', '#f0e2cc', '#e6d6bc', '#f6ecd9'][Math.floor(r() * 4)];
  b.with({ s, tint: tn, wobble: 0.045, seg: 1.9, bevel: 0.07 }, () => { b.box(w, h - y, d, { y, taper: 0.992, skip: 'y-' });
    const pt = 0.3, ph = 0.35 + r() * 0.3; for (const q of [-1, 1]) { b.box(w * 0.992, ph, pt, { y: h - 0.02, z: q * (d * 0.496 - pt / 2) }); b.box(pt, ph, d * 0.992 - pt * 2, { y: h - 0.02, x: q * (w * 0.496 - pt / 2) }); }
    if (o.core) { const [cx, cz, cw, cd, ch] = o.core; b.box(cw, ch - h + 0.1, cd, { x: cx, z: cz, y: h - 0.1, skip: 'y-' }); for (const q of [-1, 1]) { b.box(cw, 0.22, 0.26, { x: cx, y: ch - 0.02, z: cz + q * (cd / 2 - 0.13) }); b.box(0.26, 0.22, cd - 0.52, { x: cx + q * (cw / 2 - 0.13), y: ch - 0.02, z: cz }); } b.with({ s: 'char', wobble: 0, bevel: 0, collide: false }, () => { for (const q of [-1, 1]) { const n = Math.max(1, Math.round(cd / 1.7)); for (let i = 0; i < n; i++) b.box(0.03, 0.42, 0.42, { x: cx + q * (cw / 2 + 0.012), y: ch - 0.72, z: cz - cd / 2 + cd * (i + 0.5) / n }); const m = Math.max(1, Math.round(cw / 1.7)); for (let i = 0; i < m; i++) b.box(0.42, 0.42, 0.03, { z: cz + q * (cd / 2 + 0.012), y: ch - 0.72, x: cx - cw / 2 + cw * (i + 0.5) / m }); } }); } });
  const side = (k: string, f: (L: number) => void) => b.at(k === 's' ? { z: d / 2 } : k === 'n' ? { z: -d / 2, ry: Math.PI } : k === 'e' ? { x: w / 2, ry: Math.PI / 2 } : { x: -w / 2, ry: -Math.PI / 2 }, () => f(k === 's' || k === 'n' ? w : d));
  for (const k of ['n', 's', 'e', 'w']) side(k, L => { if (o.detail === false) return; const n = o.slots ?? Math.round(L / 4); b.with({ wobble: 0, bevel: 0.004, collide: false }, () => { for (let i = 0; i < n; i++) { const x = L * ((i + 0.5) / n - 0.5) + (r() - 0.5); b.with({ s: 'char' }, () => b.box(0.36, 0.42, 0.05, { x, y: h - 0.95 - r() * 0.2, z: -0.012 })); } }); for (let i = 0; i < Math.round(L / 3); i++) scar(b, (r() - 0.5) * (L - 1), 0.1 + r() * r() * (h - 0.6), 0.6 + r() * 1.3, 0.35 + r() * 0.8, (o.seed ?? 1) * 50 + i + k.charCodeAt(0), 'brick', 0.05);
    if (o.door?.includes(k as any)) b.at({ x: (r() - 0.5) * L * 0.4, z: 0 }, () => { b.with({ s: 'wood', wobble: 0, collide: false }, () => { b.box(1.3, 0.14, 0.2, { y: 2.0, z: 0.02 }); for (const q of [-1, 1]) b.box(0.12, 2.0, 0.16, { x: q * 0.53, z: 0.02 }); }); b.with({ s: 'planks', tint: ['#c99a5a', '#a9643f', '#b98d5b'][Math.floor(r() * 3)], wobble: 0, collide: false }, () => { for (let i = 0; i < 4; i++) b.box(0.245, 2.0, 0.06, { x: -0.37 + i * 0.25, z: 0.012, rnd: true }); }); b.with({ s: 'lime', wobble: 0.01 }, () => b.box(1.4, 0.16, 0.5, { y: -0.08, z: 0.2 })); }); });
}
