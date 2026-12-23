// Bakes the PBR material library into compact web images.
//   <layer>_c.webp  sRGB albedo
//   <layer>_n.jpg   R,G = tangent normal xy, B = roughness (4:4:4)
//   <layer>_h.webp  R = height, G = ambient occlusion, B = metalness
// Run: node tools/assets/bake-materials.mjs [layer...]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { PUBLIC, textureMap, files } from './polyhaven.mjs';
import { fbm, worley, vnoise, clamp01, smooth } from './noise.mjs';
import { DRAWN, MODERN, RELIEF } from './modern.mjs';

const json = async (name) => JSON.parse(await readFile(new URL(`../../src/shared/${name}`, import.meta.url), 'utf8'));
const castle = await json('layers.json'),
  penthouse = await json('layers-penthouse.json');
const layers = {
  hero: [...castle.hero, ...penthouse.hero],
  detail: [...castle.detail, ...penthouse.detail],
};
const OUT = join(PUBLIC, 'materials');
/** Images of layers only the penthouse uses wait here for pack.mjs. */
export const LOOSE = new URL('../../.cache/penthouse/', import.meta.url).pathname;
await mkdir(OUT, { recursive: true });
await mkdir(LOOSE, { recursive: true });
const modern = new Set([...penthouse.hero, ...penthouse.detail].map((l) => l.id));

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export async function rgb(path, size, rotate) {
  let img = sharp(path).toColourspace('srgb').removeAlpha();
  if (rotate) img = img.rotate(90);
  const b = await img.resize(size, size, { kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  return { d: b.data, c: b.info.channels };
}

async function fromScan(def, size) {
  const [pd, pn, pr, pa, ph] = await Promise.all(
    ['diff', 'nor', 'rough', 'ao', 'disp'].map((m) => textureMap(def.src, m)),
  );
  const diff = await rgb(pd, size, def.rotate),
    nor = await rgb(pn, size, def.rotate);
  let rough = pr && (await rgb(pr, size, def.rotate));
  let ao = pa && (await rgb(pa, size, def.rotate));
  const arm = (!rough || !ao) && (await textureMap(def.src, 'arm'));
  const armD = arm && (await rgb(arm, size, def.rotate));
  const disp = ph && (await rgb(ph, size, def.rotate));
  const n = size * size;
  const metalSrc = def.metal && (await textureMap(def.src, 'arm')); // only layers flagged `metal` keep the scanned mask
  const mt = metalSrc && (await rgb(metalSrc, size, def.rotate));
  const o = {
    c: new Float32Array(n * 3),
    nx: new Float32Array(n),
    ny: new Float32Array(n),
    r: new Float32Array(n),
    h: new Float32Array(n),
    ao: new Float32Array(n),
    m: new Float32Array(n),
  };
  if (mt) for (let i = 0; i < n; i++) o.m[i] = mt.d[i * mt.c + 2] / 255;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) o.c[i * 3 + k] = toLin(diff.d[i * diff.c + k] / 255);
    let x = nor.d[i * nor.c] / 127.5 - 1,
      y = nor.d[i * nor.c + 1] / 127.5 - 1;
    // rotating the image by 90 degrees clockwise rotates tangent vectors with it
    if (def.rotate) [x, y] = [y, -x];
    o.nx[i] = x;
    o.ny[i] = y;
    o.r[i] = (rough ? rough.d[i * rough.c] : armD.d[i * armD.c + 1]) / 255;
    o.ao[i] = (ao ? ao.d[i * ao.c] : armD.d[i * armD.c]) / 255;
    o.h[i] = disp ? disp.d[i * disp.c] / 255 : 0.5;
    mean += o.c[i * 3] * 0.3 + o.c[i * 3 + 1] * 0.55 + o.c[i * 3 + 2] * 0.15;
  }
  mean /= n;
  // stretch height to its 1..99 percentile range
  const s = Float32Array.from(o.h).sort();
  const lo = s[(n * 0.01) | 0],
    hi = s[(n * 0.99) | 0];
  for (let i = 0; i < n; i++) o.h[i] = clamp01((o.h[i] - lo) / Math.max(hi - lo, 1e-3));
  if (def.mode === 'gray') {
    const g = def.mean / mean;
    for (let i = 0; i < n; i++) {
      const l = clamp01((o.c[i * 3] * 0.3 + o.c[i * 3 + 1] * 0.55 + o.c[i * 3 + 2] * 0.15) * g);
      o.c[i * 3] = o.c[i * 3 + 1] = o.c[i * 3 + 2] = l;
    }
  }
  if (def.tone) {
    // Pull a scan towards another wood while its figure stays.
    const m = [0, 0, 0];
    for (let i = 0; i < n * 3; i++) m[i % 3] += o.c[i] / n;
    for (let i = 0; i < n * 3; i++) {
      const k = i % 3,
        to = def.tone[k] * (o.c[i] / m[k]);
      o.c[i] = clamp01(o.c[i] + (to - o.c[i]) * def.toneMix);
    }
  }
  return o;
}

/** Procedural layers: f(u,v) -> {c:[r,g,b] linear, h, r, ao} */
const PROC = {
  metal(u, v) {
    const big = fbm(u, v, 4, 5, 3),
      fine = fbm(u, v, 48, 4, 9);
    const brushed = vnoise(u * 6, v * 420, 6, 21, 420) * 0.5 + vnoise(u * 14, v * 256, 14, 22, 256) * 0.5;
    let scratch = 0;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3,
        p = Math.round(Math.cos(a) * 5) || 1,
        q = Math.round(Math.sin(a) * 7) || 1;
      const t = u * p + v * q,
        w = vnoise(t * 64, (u * q - v * p) * 3 + i, 64, 40 + i, 1000);
      scratch = Math.max(scratch, smooth(0.955, 0.995, w));
    }
    const pit = smooth(0.35, 0.12, worley(u, v, 40, 5)[0]) * smooth(0.55, 0.75, big);
    const l = 0.56 + (brushed - 0.5) * 0.1 + (fine - 0.5) * 0.08 - pit * 0.25 + scratch * 0.12;
    return {
      c: [l, l, l],
      h: 0.6 + (brushed - 0.5) * 0.05 - pit * 0.5 - scratch * 0.25,
      r: 0.32 + (big - 0.5) * 0.35 + (fine - 0.5) * 0.18 + pit * 0.35 - scratch * 0.08,
      ao: 1 - pit * 0.4,
    };
  },
  endgrain(u, v) {
    const cx = u - 0.5,
      cy = v - 0.5;
    const wob = fbm(u, v, 3, 4, 5) * 0.09;
    const d = Math.hypot(cx, cy) + wob;
    const ring = 0.5 + 0.5 * Math.sin(d * 150 + fbm(u, v, 8, 3, 8) * 5);
    const crackA = Math.atan2(cy, cx) / (2 * Math.PI) + 0.5;
    const crack = smooth(0.93, 0.99, vnoise(crackA * 22, d * 1.5, 22, 3, 64)) * smooth(0.05, 0.2, d);
    const pores = fbm(u, v, 128, 2, 11);
    const l = 0.5 + ring * 0.28 + (pores - 0.5) * 0.3 - crack * 0.5;
    return {
      c: [0.2 * l * 1.35, 0.125 * l * 1.35, 0.07 * l * 1.35],
      h: clamp01(0.4 + ring * 0.25 + (pores - 0.5) * 0.3 - crack * 0.6),
      r: 0.82,
      ao: 1 - crack * 0.6,
    };
  },
  paper(u, v) {
    const lines = vnoise(v * 160, u * 3, 160, 2, 3) * 0.6 + vnoise(v * 320, u * 5, 320, 4, 5) * 0.4;
    const age = fbm(u, v, 3, 5, 6);
    const l = 0.45 + lines * 0.45;
    return {
      c: [0.62 * l * (1.1 - age * 0.3), 0.51 * l * (1.1 - age * 0.45), 0.33 * l * (1.1 - age * 0.6)],
      h: lines,
      r: 0.9,
      ao: 0.6 + lines * 0.4,
    };
  },
  wax(u, v) {
    const n = fbm(u, v, 6, 4, 12);
    return { c: [0.72, 0.62 + n * 0.03, 0.42 + n * 0.06], h: n, r: 0.38 + n * 0.12, ao: 1 };
  },
  char(u, v) {
    const wx = (fbm(u, v, 6, 3, 31) - 0.5) * 0.05,
      wy = (fbm(u, v, 6, 3, 37) - 0.5) * 0.05;
    const [f1, f2, id] = worley(u + wx + 1, v + wy + 1, 7, 3, 12);
    const crack = 1 - smooth(0.02, 0.16, f2 - f1);
    const [g1, g2] = worley(u + wy + 1, v + wx + 1, 26, 8, 40);
    const fine = (1 - smooth(0.02, 0.2, g2 - g1)) * 0.5;
    const grain = fbm(u, v, 16, 4, 6, 0.5, 90);
    const ash = smooth(0.62, 0.8, fbm(u, v, 5, 5, 44)) * (1 - crack);
    const l = 0.018 + id * 0.012 + grain * 0.02 + ash * 0.13;
    return {
      c: [l, l * 0.98, l * 0.97],
      h: clamp01(0.75 + (id - 0.5) * 0.3 - crack * 0.75 - fine * 0.25 + (grain - 0.5) * 0.15),
      r: 0.62 + ash * 0.3 - id * 0.12,
      ao: 1 - crack * 0.75,
    };
  },
};

async function fromProc(def, size) {
  const n = size * size;
  let f = PROC[def.proc] ?? MODERN[def.proc];
  if (DRAWN[def.proc]) {
    const { svg, r } = DRAWN[def.proc],
      d = await sharp(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${svg}</svg>`,
        ),
        { density: (72 * size) / 512 },
      )
        .resize(size, size)
        .flatten({ background: '#000' })
        .removeAlpha()
        .raw()
        .toBuffer();
    f = (u, v) => {
      const i = (Math.floor(v * size) * size + Math.floor(u * size)) * 3,
        l = fbm(u, v, 90, 2, 7);
      return { c: [0, 1, 2].map((k) => toLin(d[i + k] / 255) * (0.96 + l * 0.08)), h: 0.5, r, ao: 1 };
    };
  }
  const o = {
    c: new Float32Array(n * 3),
    nx: new Float32Array(n),
    ny: new Float32Array(n),
    r: new Float32Array(n),
    h: new Float32Array(n),
    ao: new Float32Array(n),
    m: new Float32Array(n).fill(def.proc === 'metal' ? 1 : 0),
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        s = f((x + 0.5) / size, (y + 0.5) / size);
      o.c.set(s.c, i * 3);
      o.h[i] = clamp01(s.h);
      o.r[i] = clamp01(s.r);
      o.ao[i] = clamp01(s.ao);
      if (s.m !== undefined) o.m[i] = s.m;
    }
  const k = { metal: 1.2, endgrain: 2.2, paper: 3, wax: 1.0, char: 4.5, ...RELIEF }[def.proc] ?? 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = (a, b) => o.h[((b + size) % size) * size + ((a + size) % size)];
      const dx = (at(x - 1, y) - at(x + 1, y)) * k,
        dy = (at(x, y + 1) - at(x, y - 1)) * k;
      const l = Math.hypot(dx, dy, 1),
        i = y * size + x;
      o.nx[i] = dx / l;
      o.ny[i] = dy / l;
    }
  return o;
}

export async function write(id, o, size, dir = modern.has(id) ? LOOSE : OUT) {
  const n = size * size,
    c = Buffer.alloc(n * 3),
    nr = Buffer.alloc(n * 3),
    ha = Buffer.alloc(n * 3);
  const m = [0, 0, 0];
  let mr = 0,
    mm = 0;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      c[i * 3 + k] = Math.round(clamp01(toSrgb(o.c[i * 3 + k])) * 255);
      m[k] += o.c[i * 3 + k] / n;
    }
    nr[i * 3] = Math.round((o.nx[i] * 0.5 + 0.5) * 255);
    nr[i * 3 + 1] = Math.round((o.ny[i] * 0.5 + 0.5) * 255);
    nr[i * 3 + 2] = Math.round(o.r[i] * 255);
    mr += o.r[i] / n;
    ha[i * 3] = Math.round(o.h[i] * 255);
    ha[i * 3 + 1] = Math.round(o.ao[i] * 255);
    ha[i * 3 + 2] = Math.round(o.m[i] * 255);
    mm += o.m[i] / n;
  }
  const raw = { raw: { width: size, height: size, channels: 3 } };
  const a = await sharp(c, raw)
    .webp({ quality: 84, effort: 6, smartSubsample: true })
    .toFile(join(dir, `${id}_c.webp`));
  const b = await sharp(nr, raw)
    .jpeg({ quality: 86, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile(join(dir, `${id}_n.jpg`));
  const d = await sharp(ha, raw)
    .webp({ quality: 74, effort: 6 })
    .toFile(join(dir, `${id}_h.webp`));
  console.log(
    id.padEnd(12),
    size,
    `${(a.size / 1024) | 0}+${(b.size / 1024) | 0}+${(d.size / 1024) | 0} KB`,
    'albedo',
    m.map((x) => x.toFixed(3)).join(' '),
    'rough',
    mr.toFixed(2),
    'metal',
    mm.toFixed(2),
  );
  return { albedo: m.map((x) => +x.toFixed(4)), rough: +mr.toFixed(3) };
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));

async function main(only) {
  const statsPath = new URL('../../src/shared/layer-stats.json', import.meta.url);
  const stats = {};
  for (const [set, size] of [
    ['hero', 1024],
    ['detail', 512],
  ]) {
    for (const def of layers[set]) {
      if (only.length && !only.includes(def.id)) continue;
      const o = def.proc ? await fromProc(def, size) : await fromScan(def, size);
      stats[def.id] = await write(def.id, o, size);
    }
  }
  // Merge at the end so partial bakes can run side by side.
  let all = {};
  try {
    all = JSON.parse(await readFile(statsPath, 'utf8'));
  } catch {
    /* first bake */
  }
  await writeFile(statsPath, JSON.stringify({ ...all, ...stats }, null, 1) + '\n');
}
