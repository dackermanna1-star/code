/**
 * Household things, modelled from the finds lists in the archive reports (sizes in the dossier, §5). Pottery is kept scarce on purpose: most
 * containers of this level were baskets, bags, clay bins and wood.
 */
import * as THREE from 'three';
import type { Builder, Proto } from '../../kit/Builder.ts';
import { rng } from '../../kit/noise.ts';
import type { P2, V3 } from './geom.ts';
import { sheet } from './geom.ts';

/** smooth curve through a few points */
export const curve = (p: V3[], n = 12): V3[] => new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q)), false, 'centripetal').getPoints(n).map(v => [v.x, v.y, v.z] as V3);
const taper = (n: number, r: number[]) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * (r.length - 1), k = Math.min(r.length - 2, Math.floor(t)); return r[k] + (r[k + 1] - r[k]) * (t - k); });

/** One aurochs horn growing from the origin towards +x, curving up and in. L = reach from the skull. */
export function horn(b: Builder, L: number, o: { side?: 1 | -1; up?: number; fwd?: number; seg?: number } = {}) {
  const k = L, s = o.side ?? 1, u = o.up ?? 1, f = o.fwd ?? 0.3; const p = curve([[0, 0, 0], [s * k * 0.42, -0.02 * u, f * k * 0.18], [s * k * 0.86, k * 0.2 * u, f * k * 0.62], [s * k, k * 0.58 * u, f * k * 0.86], [s * k * 0.8, k * 0.95 * u, f * k * 0.62]], 15), r = taper(15, [0.062, 0.056, 0.047, 0.033, 0.008]).map(v => v * k / 0.42); const m = 9;
  b.with({ collide: false, wobble: 0 }, () => { b.with({ s: 'bone', tint: '#b3a688', rough: -0.2 }, () => b.tube(p.slice(0, m + 1), r.slice(0, m + 1), o.seg ?? 9, { caps: false })); b.with({ s: 'bone', tint: '#6b5f50', rough: -0.25 }, () => b.tube(p.slice(m, m + 4), r.slice(m, m + 4).map(v => v * 1.01), o.seg ?? 9, { caps: false })); b.with({ s: 'horn' }, () => b.tube(p.slice(m + 3), r.slice(m + 3).map(v => v * 1.02), o.seg ?? 9)); });
}
/** horn core: bone only, rough, no sheath */
export function core(b: Builder, L: number, side: 1 | -1 = 1) { const p = curve([[0, 0, 0], [side * L * 0.45, L * 0.12, 0.02], [side * L * 0.85, L * 0.42, 0.05], [side * L * 0.95, L * 0.8, 0.04]], 9); b.with({ s: 'bone', collide: false, tint: '#e0d4b6', rough: 0.1 }, () => b.tube(p, taper(9, [0.058, 0.05, 0.036, 0.01]), 8)); }
/** Skull of an aurochs bull facing +z, poll at the top, nose down; horns rise from the poll. */
export function skull(b: Builder, o: { s?: string; tint?: string; full?: boolean } = {}) {
  b.with({ s: o.s ?? 'bone', tint: o.tint ?? '#ffffff', collide: false, wobble: 0.006, seg: 0.1 }, () => {
    b.at({ sx: 1, sz: 0.66 }, () => b.tube(curve([[0, 0.1, -0.02], [0, 0.02, 0.03], [0, -0.12, 0.05], [0, -0.3, 0.05], [0, -0.46, 0.04], [0, -0.53, 0.03]], 12), taper(12, [0.1, 0.135, 0.128, 0.095, 0.078, 0.05]), 12)); b.at({ y: 0.07 }, () => b.tube([[-0.19, 0.0, -0.01], [0, 0.02, 0], [0.19, 0.0, -0.01]], [0.055, 0.075, 0.055], 9));
    for (const x of [-1, 1]) b.with({ s: 'soot', wobble: 0 }, () => { b.sphere(0.03, { x: x * 0.112, y: -0.1, z: 0.07, seg: 6, sz: 0.7 }); b.sphere(0.02, { x: x * 0.03, y: -0.47, z: 0.07, seg: 5, sy: 1.6 }); });
  });
  for (const x of [1, -1] as const) b.at({ x: x * 0.17, y: 0.075 }, () => horn(b, 0.36, { side: x, fwd: 0.55 }));
}

export interface Kit { pot: Proto; potSoot: Proto; quern: Proto; rubber: Proto; ball: Proto; basketS: Proto; basketL: Proto; basketGrain: Proto; basketLentil: Proto; basketClay: Proto; basketEmpty: Proto; bowl: Proto; spiral: Proto; axe: Proto; point: Proto; blade: Proto; bonePoint: Proto; bag: Proto; sheaf: Proto; antler: Proto; dung: Proto; stick: Proto; firewood: Proto; tortoise: Proto; figurine: Proto; brush: Proto; skin: Proto; sickle: Proto; acorns: Proto; metapodia: Proto }
/** Record every object once. */
export function makeKit(b: Builder): Kit {
  const r = rng(9), P = (fn: () => void) => b.proto(() => b.with({ collide: false, wobble: 0, bevel: 0.006, tint: '#ffffff', ds: false }, fn)); const S = (s: string, fn: () => void, tint = '#ffffff', rough = 0) => b.with({ s, tint, rough }, fn);
  const jar: [number, number][] = [[0.001, 0], [0.07, 0], [0.096, 0.03], [0.12, 0.085], [0.122, 0.13], [0.108, 0.175], [0.088, 0.205], [0.081, 0.207], [0.084, 0.195], [0.104, 0.165], [0.11, 0.1], [0.08, 0.03], [0.001, 0.02]];
  const lugs = () => { for (const x of [-1, 1]) b.sphere(0.018, { x: x * 0.113, y: 0.155, sy: 1.3, seg: 5 }); };
  const grain = (R: number, y: number, tint: string, s = 'grain') => S(s, () => b.lathe([[R, y - 0.02], [R * 0.97, y], [R * 0.6, y + R * 0.13], [0.001, y + R * 0.2]], 14), tint);
  // coiled baskets: a bundle of grass wound in a rising spiral and stitched, as the phytolith traces show
  const bk = (r0: number, r1: number, h: number, tint = '#ffffff') => S('mat', () => { const n = Math.round(h / 0.021), at = (q: number) => r0 + (r1 - r0) * Math.pow(q, 0.72), p: [number, number][] = [[0.001, 0.002], [r0 * 0.9, 0]]; for (let i = 0; i < n; i++) { const y = i * h / n, d = h / n; p.push([at(i / n) - 0.004, y + 0.001], [at((i + 0.5) / n) + 0.006, y + d * 0.5]); } p.push([r1, h], [r1 - 0.014, h + 0.003], [r1 - 0.02, h - 0.012], [at(0.5) - 0.02, h * 0.5], [r0 - 0.02, 0.012], [0.001, 0.014]); b.lathe(p, 16); }, tint);
  const poly = (o: P2[], y: number, t: number) => b.at({ y, rx: -Math.PI / 2 }, () => b.prism(o.map(p => [p[0], -p[1]] as P2), t));
  return {
    pot: P(() => S('pot', () => { b.lathe(jar, 20); lugs(); }, '#ffffff', -0.08)), potSoot: P(() => S('pot', () => { b.lathe(jar, 20); lugs(); }, '#6e625a', 0.1)),
    quern: P(() => S('stone', () => b.at({ sx: 1, sz: 0.66 }, () => b.lathe([[0.001, 0], [0.19, 0], [0.228, 0.045], [0.222, 0.1], [0.195, 0.118], [0.15, 0.104], [0.08, 0.092], [0.001, 0.088]], 18)))), rubber: P(() => S('stone', () => b.sphere(0.075, { sy: 0.5, sz: 0.68, seg: 8, y: 0.035 }), '#b8aca4')),
    ball: P(() => S('oven', () => b.sphere(0.035, { y: 0.034, seg: 7 }), '#d8ccb8')),
    basketS: P(() => bk(0.11, 0.15, 0.19)), basketL: P(() => bk(0.17, 0.23, 0.3, '#e9dcc0')), basketEmpty: P(() => bk(0.15, 0.24, 0.2, '#f4e6c4')),
    basketGrain: P(() => { bk(0.15, 0.2, 0.22); grain(0.19, 0.19, '#ffffff'); }), basketLentil: P(() => { bk(0.12, 0.17, 0.18); grain(0.16, 0.15, '#8f7350'); }), basketClay: P(() => { bk(0.17, 0.23, 0.24, '#cdbb98'); grain(0.215, 0.2, '#c9b8a0', 'render'); }),
    bowl: P(() => S('wood', () => b.lathe([[0.001, 0], [0.045, 0], [0.085, 0.025], [0.098, 0.06], [0.092, 0.061], [0.078, 0.03], [0.001, 0.014]], 18), '#e2c9a8', -0.1)),
    spiral: P(() => S('reed', () => { const p: [number, number][] = []; for (let i = 0; i <= 17; i++) { const R = Math.max(0.001, 0.45 - i * 0.0265); p.push([R, i % 2 ? 0.017 : 0.008]); } p.unshift([0.455, 0.001]); b.lathe(p, 30, { smooth: true }); }, '#e6d6ae')),
    axe: P(() => S('stone', () => b.at({ y: 0.012, sy: 0.45 }, () => b.mesh(new THREE.SphereGeometry(1, 10, 7), { sx: 0.042, sy: 0.022, sz: 0.024 })), '#6f8772', -0.45)),
    point: P(() => S('glass', () => poly([[-0.06, 0], [-0.03, -0.014], [0.03, -0.014], [0.075, 0], [0.03, 0.014], [-0.03, 0.014]], 0.002, 0.007))), blade: P(() => S('glass', () => b.prism([[-0.008, 0], [0.008, 0], [0.003, 0.005], [-0.003, 0.005]], 0.11, { z: -0.055 }))),
    bonePoint: P(() => S('bone', () => b.tube([[0, 0.006, 0], [0.05, 0.006, 0.002], [0.12, 0.006, 0]], [0.008, 0.005, 0.001], 5))),
    bag: P(() => { S('hide', () => b.lathe([[0.001, -0.42], [0.1, -0.4], [0.15, -0.3], [0.14, -0.18], [0.07, -0.06], [0.03, 0], [0.045, 0.04]], 12, { smooth: true }), '#e8d2b4'); S('mat', () => { b.tube([[0, -0.03, 0], [0.01, 0.25, 0], [0, 0.5, 0]], 0.008, 4); b.lathe([[0.04, -0.03], [0.044, -0.01], [0.036, 0]], 8); }); }),
    sheaf: P(() => { S('reed', () => { for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.02 + 0.03 * Math.sqrt(i / 16); b.tube([[Math.cos(a) * q * 1.6, 0.06, Math.sin(a) * q * 1.6], [Math.cos(a) * q * 0.5, -0.12, Math.sin(a) * q * 0.5], [Math.cos(a) * q * 2.4, -0.55 - r() * 0.06, Math.sin(a) * q * 2.4]], 0.004, 3); } }, '#f6e6b8'); S('grain', () => { for (let i = 0; i < 16; i++) { const a = i * 2.4, q = (0.02 + 0.03 * Math.sqrt(i / 16)) * 2.4; b.tube([[Math.cos(a) * q, -0.54, Math.sin(a) * q], [Math.cos(a) * q * 1.15, -0.6, Math.sin(a) * q * 1.15], [Math.cos(a) * q * 1.3, -0.68, Math.sin(a) * q * 1.3]], [0.006, 0.01, 0.003], 4); } }); S('mat', () => { b.tube([[0, 0, 0], [0, 0.42, 0]], 0.007, 4); b.lathe([[0.032, -0.14], [0.036, -0.12], [0.032, -0.1]], 8); }); }),
    antler: P(() => S('bone', () => { b.tube(curve([[0, 0.025, 0], [0.18, 0.06, 0.03], [0.4, 0.05, 0.12], [0.62, 0.1, 0.12], [0.78, 0.16, 0.03]], 10), taper(10, [0.026, 0.02, 0.018, 0.013, 0.004]), 6); for (const [a, c] of [[[0.05, 0.035, 0.005], [0.11, 0.05, -0.17]], [[0.3, 0.055, 0.07], [0.38, 0.05, -0.1]], [[0.58, 0.09, 0.12], [0.66, 0.09, 0.28]]] as [V3, V3][]) b.tube([a, [(a[0] + c[0]) / 2 - 0.02, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c], [0.014, 0.011, 0.003], 5); }, '#b8a98a')),
    dung: P(() => S('midden', () => b.lathe([[0.001, 0], [0.11, 0], [0.125, 0.02], [0.1, 0.045], [0.001, 0.05]], 11), '#a88f6a')), stick: P(() => S('wood', () => b.tube([[0, 0, 0], [0.01, 0.6, 0.015], [-0.01, 1.25, 0]], [0.011, 0.018, 0.015], 6))),
    firewood: P(() => S('bark', () => { for (let i = 0; i < 17; i++) { const row = i < 7 ? 0 : i < 13 ? 1 : 2, n = [7, 6, 4][row], k = i - [0, 7, 13][row]; const x = (k - (n - 1) / 2) * 0.095 + r() * 0.02, y = 0.045 + row * 0.08, R = 0.032 + r() * 0.018, l = 0.3 + r() * 0.14; b.tube([[x, y, -l], [x + (r() - 0.5) * 0.06, y + 0.01, 0], [x + (r() - 0.5) * 0.09, y, l]], [R, R * 0.95, R * 0.8], 6); } }, '#d9c9b4')),
    tortoise: P(() => S('bone', () => b.sphere(0.07, { sy: 0.55, sz: 0.8, y: 0.01, seg: 8 }), '#a58a5c')), figurine: P(() => S('oven', () => { b.sphere(0.022, { sx: 1.5, y: 0.026, seg: 6 }); b.sphere(0.012, { x: 0.036, y: 0.036, sx: 1.3, seg: 5 }); for (const [x, z] of [[-0.02, 0.01], [-0.02, -0.01], [0.018, 0.01], [0.018, -0.01]]) b.cyl(0.006, 0.007, 0.02, 5, { x, z }); })),
    brush: P(() => { S('wood', () => b.tube([[0, 0, 0], [0.2, 0.012, 0]], 0.008, 5)); S('reed', () => b.tube([[0.18, 0.012, 0], [0.24, 0.016, 0], [0.31, 0.008, 0]], [0.01, 0.022, 0.026], 7)); }),
    skin: P(() => S('hide', () => { const o: P2[] = [[-0.62, -0.18], [-0.44, -0.34], [-0.52, -0.56], [-0.34, -0.6], [-0.24, -0.4], [0.2, -0.42], [0.36, -0.6], [0.52, -0.52], [0.44, -0.28], [0.66, -0.04], [0.5, 0.26], [0.56, 0.52], [0.38, 0.58], [0.26, 0.38], [-0.2, 0.42], [-0.36, 0.6], [-0.52, 0.5], [-0.46, 0.22]]; sheet(b, o, (x, z) => 0.014 + 0.012 * Math.sin(x * 9) * Math.cos(z * 8), { step: 0.22, collide: false }); }, '#f0dcc0')),
    sickle: P(() => { S('wood', () => b.tube(curve([[0, 0.012, 0], [0.16, 0.012, 0.01], [0.3, 0.012, 0.07]], 6), 0.011, 5)); S('glass', () => { for (let i = 0; i < 3; i++) b.box(0.045, 0.004, 0.014, { x: 0.17 + i * 0.045, z: 0.032 + i * 0.022, y: 0.01, ry: -0.45 }); }); }),
    acorns: P(() => S('grain', () => { b.lathe([[0.2, 0], [0.15, 0.05], [0.07, 0.085], [0.001, 0.09]], 12); }, '#a5794a')), metapodia: P(() => S('bone', () => { for (let i = 0; i < 9; i++) b.tube([[-0.075 + r() * 0.02, 0.012 + (i % 3) * 0.017, -0.04 + Math.floor(i / 3) * 0.035], [0.065 + r() * 0.02, 0.012 + (i % 3) * 0.017, -0.04 + Math.floor(i / 3) * 0.035 + r() * 0.01]], [0.011, 0.01], 5); })),
  };
}

/** Plaited reed top: squares of stalks laid alternately, each a little uneven. */
export function weave(b: Builder, w: number, d: number, y = 0, cell = 0.11) { const nx = Math.max(2, Math.round(w / cell)), nz = Math.max(2, Math.round(d / cell)), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], T: number[] = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x0 = -w / 2 + i * w / nx, x1 = x0 + w / nx, z0 = -d / 2 + j * d / nz, z1 = z0 + d / nz, o = P.length / 3, r = (i * 7 + j * 13) % 11 * 0.37, k = 0.86 + 0.14 * ((i * 5 + j * 3) % 7) / 6, al = (i + j) % 2; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { P.push(x, y + (al ? 0.003 : 0), z); N.push(0, 1, 0); al ? U.push(z + r, x + r * 2) : U.push(x + r, z + r * 2); T.push(k * (al ? 1 : 0.88)); } I.push(o, o + 2, o + 1, o, o + 3, o + 2); } b.raw(P, N, U, I, { collide: false, tints: T }); }
/** Reed or sedge mat lying on a slightly uneven floor. */
export function matOn(b: Builder, x: number, y: number, z: number, w: number, d: number, ry = 0, tint = '#ffffff') { b.at({ x, y, z, ry }, () => b.with({ s: 'reed', tint, wobble: 0.01, seg: 0.3, bevel: 0.004, collide: false, lod: 'near' }, () => { b.with({ tint: '#c8b48c' }, () => b.box(w, 0.016, d)); weave(b, w - 0.012, d - 0.012, 0.018); })); }
/** Clay bin with thin rounded walls and its contents. */
export function bin(b: Builder, x: number, y: number, z: number, w: number, d: number, h: number, o: { ry?: number; t?: number; fill?: { s?: string; tint: string; at: number }; s?: string } = {}) {
  const t = o.t ?? 0.065; b.at({ x, y, z, ry: o.ry ?? 0 }, () => { b.with({ s: o.s ?? 'buff', bevel: 0.022, wobble: 0.014, seg: 0.22, collide: false }, () => { for (const k of [-1, 1]) { b.box(w, h * (1 + k * 0.015), t, { z: k * (d / 2 - t / 2), skip: 'y-' }); b.box(t, h * (1 - k * 0.02), d - t, { x: k * (w / 2 - t / 2), skip: 'y-' }); } }); if (o.fill) b.with({ s: o.fill.s ?? 'grain', tint: o.fill.tint, collide: false }, () => sheet(b, [[-w / 2 + t / 2, -d / 2 + t / 2], [w / 2 - t / 2, -d / 2 + t / 2], [w / 2 - t / 2, d / 2 - t / 2], [-w / 2 + t / 2, d / 2 - t / 2]], (px, pz) => h * o.fill.at + 0.05 * Math.cos(px / w * 3) * Math.cos(pz / d * 3) + 0.012 * Math.sin(px * 23 + pz * 9), { step: 0.16 })); b.blocker(w, h, d); });
}
/** Domed clay oven, mouth towards +z, set on the floor. */
export function oven(b: Builder, x: number, y: number, z: number, R: number, o: { ry?: number; h?: number; sz?: number; ev?: 'A' | 'B' } = {}) {
  const H = o.h ?? 0.52, a = 0.36; b.at({ x, y, z, ry: (o.ry ?? 0), sz: o.sz ?? 1 }, () => { b.with({ s: 'oven', wobble: 0.016, seg: 0.15, collide: false, ds: true }, () => { const up = (t: number): [number, number] => [R * Math.cos(t), 0.1 + (H - 0.1) * Math.sin(t)]; b.at({ ry: -Math.PI / 2 }, () => b.lathe([[R * 1.02, -0.02], [R * 1.03, 0.1], up(0.28), up(0.5)], 18, { a0: a, a1: Math.PI * 2 - a })); b.lathe([up(0.5), up(0.75), up(1.0), up(1.25), [0.001, H]], 20); b.with({ tint: '#a8957c' }, () => { const m: V3[] = []; for (let i = 0; i <= 10; i++) { const q = -0.2 + i / 10 * (Math.PI + 0.4); m.push([Math.cos(q) * R * 0.4, Math.max(0.01, Math.sin(q) * H * 0.62 + 0.03), R * (0.98 - 0.1 * Math.sin(q))]); } b.tube(m, 0.04, 7); }); });
    b.with({ s: 'soot', wobble: 0, collide: false, ds: true, tint: '#6a5f56' }, () => { b.lathe([[R * 0.86, 0.01], [R * 0.84, H * 0.36], [R * 0.6, H * 0.72], [0.001, H * 0.86]], 12, { a0: a - Math.PI / 2 + 0.05, a1: Math.PI * 1.5 - a - 0.05 }); }); b.with({ s: 'ash', wobble: 0, collide: false }, () => b.lathe([[R * 0.9, 0.015], [R * 0.4, 0.05], [0.001, 0.055]], 12)); b.blocker(R * 1.8, H, R * 1.8); });
}
/** Oval clay hearth with a raised rim, ash and embers. */
export function hearth(b: Builder, x: number, y: number, z: number, w: number, d: number, o: { ry?: number; lit?: boolean; s?: string } = {}) {
  const r = rng(Math.round(x * 31 + z * 17) & 1023); b.at({ x, y, z, ry: o.ry ?? 0 }, () => { b.at({ sx: w / 0.6, sz: d / 0.6 }, () => { b.with({ s: o.s ?? 'oven', wobble: 0.01, seg: 0.1, collide: false }, () => b.lathe([[0.33, 0], [0.31, 0.055], [0.275, 0.075], [0.24, 0.05], [0.23, 0.01]], 20)); b.with({ s: 'ash', wobble: 0, collide: false, tint: '#f0ece6' }, () => b.lathe([[0.245, 0.02], [0.15, 0.034], [0.001, 0.045]], 14)); }); b.with({ collide: false, lod: 'near', wobble: 0 }, () => { b.with({ s: 'soot' }, () => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), l = 0.1 + r() * 0.1; b.tube([[Math.cos(a) * 0.04, 0.085, Math.sin(a) * 0.04], [Math.cos(a) * l, 0.05, Math.sin(a) * l]], 0.014 + r() * 0.006, 5); } }); if (o.lit) b.with({ s: 'ember', shadow: false }, () => { for (let i = 0; i < 9; i++) { const a = r() * 6.3, q = r() * 0.08; b.with({ tint: ['#ffffff', '#c86040', '#7a3020'][i % 3] }, () => b.box(0.022, 0.014, 0.018, { x: Math.cos(a) * q, z: Math.sin(a) * q, y: 0.045, ry: a })); } }); }); });
}
