// Builds the surface materials: <name>_a.avif = albedo (cavity-baked), <name>_n.avif = normal.xy + roughness.
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fetchMaterial, OUT, ensure, pool } from './lib.mjs';
sharp.concurrency(1);
const dir = ensure(path.join(OUT, 'tex'));

// neutral: 0..1 how far to pull the albedo toward a tintable near-white. sat: saturation. gain: brightness.
export const MATS = {
  // ---- 2K ground set
  asphalt:   { id: 'Asphalt023L', size: 2048, sat: 0.55, qa: 44, qn: 40 },
  asphaltcr: { id: 'asphalt_02', size: 2048, sat: 0.6, qa: 44, qn: 42 },
  sidewalk:  { id: 'gravel_concrete', size: 2048, sat: 0.45, qa: 46, qn: 44 },
  driveway:  { id: 'brushed_concrete', size: 2048, sat: 0.5, qa: 46, qn: 44 },
  cracked:   { id: 'cracked_concrete', size: 1024, sat: 0.45, qa: 50, qn: 54 },
  lawn:      { id: 'Grass004', size: 1024, qa: 50, qn: 46 },
  drygrass:  { id: 'withered_grass', size: 1024, up: 2048, qa: 50, qn: 50 },
  soil:      { id: 'brown_mud_dry', size: 1024, up: 2048, qa: 52, qn: 54 },
  gravel:    { id: 'gravel_floor', size: 1024, up: 2048, qa: 54, qn: 56 },
  // ---- 1K architecture set
  stucco:    { id: 'Plaster001', size: 1024, neutral: 1, qa: 50, qn: 62 },
  stuccolace:{ id: 'Plaster003', size: 1024, neutral: 1, qa: 50, qn: 60 },
  stuccosand:{ id: 'white_stucco', size: 1024, neutral: 1, qa: 50, qn: 62 },
  siding:    { id: 'WoodSiding009', size: 1024, neutral: 1, square: 1, qa: 56, qn: 62 },
  cedar:     { id: 'hinoki_planks', size: 1024, qa: 56, qn: 58 },
  shake:     { id: 'grey_roof_01', size: 1024, sat: 0.6, qa: 54, qn: 56 },
  fence:     { id: 'weathered_planks', size: 1024, sat: 0.8, qa: 54, qn: 56 },
  brick:     { id: 'red_brick_03', size: 1024, qa: 54, qn: 58 },
  paintbrick:{ id: 'painted_brick', size: 1024, neutral: 1, qa: 52, qn: 58 },
  stone:     { id: 'stacked_stone_wall', size: 1024, sat: 0.7, qa: 54, qn: 58 },
  cmu:       { id: 'concrete_block_wall', size: 1024, sat: 0.4, qa: 52, qn: 56 },
  claytile:  { id: 'RoofingTiles014B', size: 1024, qa: 54, qn: 60 },
  shingle:   { id: 'RoofingTiles003', size: 1024, sat: 0.35, qa: 54, qn: 58 },
  darkwood:  { id: 'dark_wood', size: 1024, qa: 54, qn: 54 },
  trim:      { id: 'PaintedWood009C', size: 1024, neutral: 1, qa: 50, qn: 56 },
  barkcamphor:{ id: 'japanese_camphor_bark', size: 1024, qa: 52, qn: 58 },
  barkrough: { id: 'bark_platanus', size: 1024, qa: 52, qn: 56 },
  barkpalm:  { id: 'palm_tree_bark', size: 1024, square: 1, qa: 52, qn: 58 },
  terracotta:{ id: 'patterned_terracotta_tiling', size: 1024, sat: 0.9, qa: 54, qn: 54 },
};

async function build(name) {
  const m = MATS[name], S = m.size;
  const fa = path.join(dir, name + '_a.avif'), fn = path.join(dir, name + '_n.avif');
  if (fs.existsSync(fa) && fs.existsSync(fn) && !process.env.FORCE) return;
  const src = await fetchMaterial(m.id, '2k');
  const fit = async (f, ch) => {
    let im = sharp(f); const md = await im.metadata();
    if (m.square && md.width !== md.height) { // 2:1 or 1:2 sets: crop to a tileable square
      const s = Math.min(md.width, md.height); im = sharp(await im.extract({ left: 0, top: 0, width: s, height: s }).toBuffer());
    }
    im = im.resize(S, S, { kernel: 'lanczos3' }).toColourspace('srgb');
    if (ch === 1) im = im.greyscale();
    const { data, info } = await im.removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, c: info.channels };
  };
  const [col, nor, rou, ao] = await Promise.all([fit(src.color, 3), fit(src.normal, 3), src.rough ? fit(src.rough, 1) : null, src.ao ? fit(src.ao, 1) : null]);
  const N = S * S, A = Buffer.alloc(N * 3), B = Buffer.alloc(N * 3);
  // luminance statistics for neutralised (tintable) materials
  let sum = 0; for (let i = 0; i < N; i++) sum += 0.2126 * col.data[i * 3] + 0.7152 * col.data[i * 3 + 1] + 0.0722 * col.data[i * 3 + 2];
  const mean = sum / N, sat = m.sat ?? 1;
  for (let i = 0; i < N; i++) {
    let r = col.data[i * 3], g = col.data[i * 3 + 1], b = col.data[i * 3 + 2];
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const o = ao ? 1 - 0.55 * (1 - ao.data[i * ao.c] / 255) : 1;
    if (m.neutral) { const v = Math.min(255, 206 + (l - mean) * 1.15); r = r + (v - r); g = v; b = v; }
    else { r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
    A[i * 3] = Math.max(0, Math.min(255, r * o)); A[i * 3 + 1] = Math.max(0, Math.min(255, g * o)); A[i * 3 + 2] = Math.max(0, Math.min(255, b * o));
    B[i * 3] = nor.data[i * 3]; B[i * 3 + 1] = nor.data[i * 3 + 1]; B[i * 3 + 2] = rou ? rou.data[i * rou.c] : 210;
  }
  const raw = { raw: { width: S, height: S, channels: 3 } };
  await sharp(A, raw).avif({ quality: m.qa, effort: 2, chromaSubsampling: '4:2:0' }).toFile(fa);
  await sharp(B, raw).avif({ quality: m.qn, effort: 2, chromaSubsampling: '4:4:4' }).toFile(fn);
  console.log(name.padEnd(12), S, (fs.statSync(fa).size / 1024) | 0, 'K +', (fs.statSync(fn).size / 1024) | 0, 'K  mean', mean | 0);
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(MATS);
  await pool(names, 4, build);
}
