// Surface materials: which texture goes in which array layer, its real-world size, and shading parameters.
import { gl, Tex, caps } from '../core/gl.js';
import { image } from '../core/assets.js';
import { MatSet } from '../render/layers.js';
import { compress } from '../render/compress.js';
//              file          metres/repeat, normal, rough gain, macro variation
const STD = {
  stucco: ['stucco', 2.0, 0.9, 1.0, 0.10], stuccolace: ['stuccolace', 1.6, 1.0, 1.0, 0.10], stuccosand: ['stuccosand', 1.5, 0.9, 1.0, 0.08], siding: ['siding', 1.28, 1.0, 1.0, 0.06], paintbrick: ['paintbrick', 1.5, 1.0, 1.0, 0.08], trim: ['trim', 1.4, 0.8, 0.9, 0.04],
  cedar: ['cedar', 1.6, 1.0, 1.0, 0.10], shake: ['shake', 5.6, 1.2, 1.0, 0.14], fence: ['fence', 1.3, 1.1, 1.0, 0.12], brick: ['brick', 1.02, 1.0, 1.0, 0.10], stone: ['stone', 2.2, 1.0, 1.0, 0.08], cmu: ['cmu', 2.0, 1.0, 1.0, 0.10], claytile: ['claytile', 4.4, 1.0, 1.0, 0.12], shingle: ['shingle', 2.4, 1.1, 1.0, 0.16], darkwood: ['darkwood', 1.2, 1.0, 0.9, 0.05], terracotta: ['terracotta', 1.5, 1.0, 1.0, 0.08],
  cracked: ['cracked', 2.5, 1.0, 1.0, 0.1], lawn: ['lawn', 1.4, 1.0, 1.0, 0.1], drygrass: ['drygrass', 2.0, 1.0, 1.0, 0.1], soil: ['soil', 1.8, 1.0, 1.0, 0.1], gravel: ['gravel', 1.6, 1.0, 1.0, 0.08], concrete: ['driveway', 2.6, 0.9, 1.0, 0.12], concrete2: ['sidewalk', 2.0, 0.9, 1.0, 0.12],
};
// measured mean albedo of every texture; shading divides by it so a surface's colour is given directly as its average albedo
const MEAN = { asphalt: [0.186, 0.178, 0.168], asphaltcr: [0.077, 0.071, 0.072], barkcamphor: [0.281, 0.187, 0.124], barkpalm: [0.31, 0.256, 0.201], barkrough: [0.09, 0.062, 0.044], brick: [0.114, 0.07, 0.057], cedar: [0.303, 0.175, 0.081], claytile: [0.192, 0.083, 0.049], cmu: [0.05, 0.045, 0.039], cracked: [0.159, 0.139, 0.118], darkwood: [0.107, 0.024, 0.009], driveway: [0.121, 0.11, 0.1], drygrass: [0.325, 0.23, 0.153], fence: [0.068, 0.052, 0.042], gravel: [0.295, 0.195, 0.108], lawn: [0.095, 0.122, 0.025], paintbrick: [0.538, 0.538, 0.538], shake: [0.092, 0.089, 0.087], shingle: [0.037, 0.037, 0.037], sidewalk: [0.166, 0.145, 0.13], siding: [0.605, 0.605, 0.605], soil: [0.108, 0.067, 0.032], stone: [0.089, 0.056, 0.035], stucco: [0.616, 0.616, 0.616], stuccolace: [0.616, 0.616, 0.616], stuccosand: [0.603, 0.603, 0.603], terracotta: [0.111, 0.037, 0.019], trim: [0.576, 0.576, 0.576] };
const BIG = { asphalt: 'asphalt', asphaltcr: 'asphaltcr', sidewalk: 'sidewalk' }; // layer id 3 = broomed concrete, made from the sidewalk in the ground shader
export const M = {}; Object.keys(STD).forEach((k, i) => (M[k] = i)); export const G = {}; Object.keys(BIG).forEach((k, i) => (G[k] = i)); G.driveway = 3;
export async function loadArray(files, size, o = {}) { // files: [albedo names] and matching normal names -> two mipmapped texture arrays
  const n = files.length, a = new Tex({ w: size, h: size, layers: n, fmt: 'srgb8', mips: true, wrap: o.wrap || 'repeat', aniso: o.aniso || 8 }), sb = o.sizeB || size, b = new Tex({ w: sb, h: sb, layers: n, fmt: 'rgba8', mips: true, wrap: o.wrap || 'repeat', aniso: o.aniso || 8 });
  let i = 0; const work = async () => { while (i < n) { const k = i++, [fa, fb] = files[k]; const [A, B] = await Promise.all([image(fa, [size, size]), image(fb, [sb, sb])]); a.image(A, k); b.image(B, k); A.close(); B.close(); o.progress?.(1 / n); } }; await Promise.all([work(), work(), work(), work()]); a.mip(); b.mip(); return [o.raw ? a : compress(a, o.alpha), b];
}
export async function loadMaterials(q, progress) {
  const f = (n) => [`tex/${n}_a.avif`, `tex/${n}_n.avif`]; const ks = Object.values(STD), s1 = q.tex, s2 = q.tex * 2; const [std, big] = await Promise.all([loadArray(ks.map((k) => f(k[0])), s1, { aniso: q.aniso, progress, raw: q.raw }), loadArray(Object.values(BIG).map(f), s2, { aniso: q.aniso, progress, raw: q.raw, sizeB: q.bigB || s2 })]);
  const P = new Float32Array(48 * 4); ks.forEach((k, i) => P.set([1 / k[1], k[2], k[3], k[4]], i * 4)); const I = new Float32Array(48 * 4); ks.forEach((k, i) => I.set(MEAN[k[0]].map((v) => 1 / v), i * 4)); const BI = new Float32Array(Object.values(BIG).flatMap((n) => [...MEAN[n].map((v) => 1 / v), 0])); return { bigI: BI, std: new MatSet(std[0], std[1], P, 'uMatP', I), stdA: std[0], stdB: std[1], bigA: big[0], bigB: big[1] };
}
