// Turns HDR sky captures into: a tonemapped 4096x1024 upper-hemisphere JPEG, the
// analytic sun (direction + irradiance, removed from the dome) and a 32x16
// radiance table that the GI workers sample when a ray escapes the castle.
// Run: node tools/assets/bake-skies.mjs [id ...]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { PUBLIC, cached, files } from './polyhaven.mjs';

const SKIES = [
  { id: 'golden', src: 'table_mountain_2_puresky', gain: 1.0 },
  { id: 'noon', src: 'kloofendal_48d_partly_cloudy_puresky', gain: 1.0 },
  { id: 'overcast', src: 'kloofendal_overcast_puresky', gain: 1.0 },
  { id: 'dusk', src: 'industrial_sunset_02_puresky', gain: 1.0 },
  { id: 'night', src: 'qwantani_moonrise_puresky', gain: 1.0 },
  // Miami
  { id: 'bay', src: 'kloppenheim_06_puresky', gain: 1.0 },
  { id: 'pink', src: 'belfast_sunset_puresky', gain: 1.0 },
];

/** Radiance RGBE (new-style RLE) decoder. */
function decodeHDR(buf) {
  let p = 0;
  const line = () => {
    const s = p;
    while (buf[p] !== 10) p++;
    return buf.toString('latin1', s, p++);
  };
  while (line() !== '') {
    /* header */
  }
  const [, h, , w] = line()
    .split(' ')
    .map((x) => +x || x);
  const out = new Float32Array(w * h * 3),
    scan = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    p += 4;
    for (let c = 0; c < 4; c++)
      for (let x = 0; x < w;) {
        let n = buf[p++];
        if (n > 128) {
          n -= 128;
          const v = buf[p++];
          while (n--) scan[c * w + x++] = v;
        } else while (n--) scan[c * w + x++] = buf[p++];
      }
    for (let x = 0; x < w; x++) {
      const f = 2 ** (scan[3 * w + x] - 136),
        i = (y * w + x) * 3;
      out[i] = scan[x] * f;
      out[i + 1] = scan[w + x] * f;
      out[i + 2] = scan[2 * w + x] * f;
    }
  }
  return { w, h, d: out };
}

const lum = (d, i) => d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
const OUT = join(PUBLIC, 'skies');
await mkdir(OUT, { recursive: true });

async function bake(def) {
  const f = await files(def.src);
  const e = f.hdri['4k'].hdr;
  const { w, h, d } = decodeHDR(await readFile(await cached(e.url, `hdri/${def.src}_4k.hdr`)));
  const H = h / 2,
    dOmega = (y) => ((2 * Math.PI) / w) * (Math.PI / h) * Math.sin(((y + 0.5) / h) * Math.PI);
  // Find the sun/moon: centroid of pixels within 1/3 of the peak around the brightest texel.
  let best = 0,
    bi = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < w; x++) {
      const l = lum(d, (y * w + x) * 3);
      if (l > best) {
        best = l;
        bi = y * w + x;
      }
    }
  const bx = bi % w,
    by = (bi / w) | 0;
  // Local background ring at ~6 degrees decides what counts as "sun".
  const R = Math.round((w * 5) / 360),
    ring = [0, 0, 0];
  let rn = 0;
  for (let a = 0; a < 720; a++) {
    const x = (bx + Math.round((Math.cos(a) * R) / Math.max(Math.sin(((by + 0.5) / h) * Math.PI), 0.2)) + w) % w,
      y = by + Math.round(Math.sin(a) * R);
    if (y < 0 || y >= H) continue;
    for (let k = 0; k < 3; k++) ring[k] += d[(y * w + x) * 3 + k];
    rn++;
  }
  for (let k = 0; k < 3; k++) ring[k] /= rn;
  const bg = ring[0] * 0.2126 + ring[1] * 0.7152 + ring[2] * 0.0722;
  const E = [0, 0, 0];
  let sx = 0,
    sy = 0,
    sz = 0;
  for (let y = Math.max(0, by - R); y < Math.min(H, by + R); y++)
    for (let q = -R * 3; q <= R * 3; q++) {
      const x = (bx + q + w) % w,
        i = (y * w + x) * 3;
      const th = ((y + 0.5) / h) * Math.PI,
        ph = ((x + 0.5) / w) * 2 * Math.PI;
      const v = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const t0 = ((by + 0.5) / h) * Math.PI,
        p0 = ((bx + 0.5) / w) * 2 * Math.PI;
      const c = v[0] * Math.sin(t0) * Math.cos(p0) + v[1] * Math.cos(t0) + v[2] * Math.sin(t0) * Math.sin(p0);
      if (c < Math.cos((5 * Math.PI) / 180)) continue;
      const l = lum(d, i),
        cap = bg * 2.2;
      if (l > cap) {
        const s = 1 - cap / l,
          o = dOmega(y);
        for (let k = 0; k < 3; k++) {
          E[k] += d[i + k] * s * o;
          d[i + k] *= 1 - s;
        }
        sx += v[0] * l * s * o;
        sy += v[1] * l * s * o;
        sz += v[2] * l * s * o;
      }
    }
  const sl = Math.hypot(sx, sy, sz) || 1;
  const dir = [sx / sl, sy / sl, sz / sl];
  // Radiance table for the GI tracer, solid-angle weighted.
  const TW = 32,
    TH = 16,
    tab = new Float64Array(TW * TH * 3),
    tw = new Float64Array(TW * TH);
  let mean = [0, 0, 0],
    ms = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < w; x++) {
      const o = dOmega(y),
        t = Math.min(TH - 1, ((y / H) * TH) | 0) * TW + (((x / w) * TW) | 0),
        i = (y * w + x) * 3;
      for (let k = 0; k < 3; k++) {
        tab[t * 3 + k] += d[i + k] * o;
        mean[k] += d[i + k] * o;
      }
      tw[t] += o;
      ms += o;
    }
  const table = Array.from(tab, (v, i) => +(v / tw[(i / 3) | 0]).toPrecision(3));
  mean = mean.map((v) => +(v / ms).toPrecision(4));
  // Tonemapped dome with 1 LSB of triangular dither against banding.
  const raw = Buffer.alloc(w * H * 3);
  let s = 12345;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < w * H * 3; i++) {
    const v = d[i] * def.gain;
    raw[i] = Math.max(0, Math.min(255, Math.round((v / (1 + v)) ** (1 / 2.2) * 255 + rnd() - rnd())));
  }
  const info = await sharp(raw, { raw: { width: w, height: H, channels: 3 } })
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile(join(OUT, `${def.id}.jpg`));
  const el = (Math.asin(dir[1]) * 180) / Math.PI,
    az = (Math.atan2(dir[2], dir[0]) * 180) / Math.PI;
  console.log(
    def.id,
    `${(info.size / 1024) | 0} KB`,
    'sun el',
    el.toFixed(1),
    'az',
    az.toFixed(1),
    'E',
    E.map((v) => v.toFixed(2)).join(' '),
    'sky mean',
    mean.join(' '),
    'peak',
    best.toFixed(0),
    'bg',
    bg.toFixed(2),
  );
  return {
    id: def.id,
    source: def.src,
    sunDir: dir.map((v) => +v.toFixed(5)),
    sunE: E.map((v) => +v.toPrecision(4)),
    mean,
    table,
  };
}
const only = process.argv.slice(2),
  file = new URL('../../src/shared/skies.json', import.meta.url),
  old = only.length ? JSON.parse(await readFile(file, 'utf8')) : [];
const res = await Promise.all(
  SKIES.map((d) => (!only.length || only.includes(d.id) ? bake(d) : old.find((o) => o.id === d.id))),
);
await writeFile(file, JSON.stringify(res) + '\n');
