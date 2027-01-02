/** Contact sheet of Poly Haven thumbnails: node scripts/texture-sheet.mjs out.png id1 id2 … */
import sharp from 'sharp'; import { execFileSync } from 'node:child_process';
const [out, ...ids] = process.argv.slice(2); const W = 200, C = 7;
const tiles = await Promise.all(ids.map(async (id, i) => {
  let b; try { b = await sharp(execFileSync('curl', ['-sfL', `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?height=256`], { maxBuffer: 1e8 })).resize(W, W).png().toBuffer(); } catch { b = await sharp({ create: { width: W, height: W, channels: 3, background: '#a00' } }).png().toBuffer(); }
  const t = Buffer.from(`<svg width="${W}" height="18"><rect width="100%" height="100%" fill="#000"/><text x="3" y="13" font-size="11" fill="#fff" font-family="sans-serif">${id}</text></svg>`);
  return [{ input: b, left: (i % C) * W, top: Math.floor(i / C) * (W + 18) }, { input: t, left: (i % C) * W, top: Math.floor(i / C) * (W + 18) + W }];
}));
await sharp({ create: { width: C * W, height: Math.ceil(ids.length / C) * (W + 18), channels: 3, background: '#222' } }).composite(tiles.flat()).png().toFile(out);
