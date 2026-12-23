// Simulates smoke and fire in 3D and stores them as 8 x 8 flipbooks for the particle renderer.
//   node tools/fluid/bake.mjs blast|smoke|dust|flame [scale]
// Writes public/assets/fx/<name>_{a,b,c}.webp : a = light from right, left, top; b = bottom, front, back; c = opacity, heat, 0
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import sharp from 'sharp';
import { Fluid, noise3, render } from './solver.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'),
  [, , name, scale = '1', preview] = process.argv,
  S = Number(scale),
  t0 = performance.now();
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const COLS = 8,
  FRAMES = name === 'flame' ? 32 : 64;
// The picture zooms out as a puff grows; src/shared/books.ts holds the same numbers for playback.
const { BOOK_WINDOW, bookWindow } = await import('../../src/shared/books.ts'),
  win = (i) => (BOOK_WINDOW[name] ? bookWindow(name, i) : [1, 0.5]);

function init(f, fn) {
  const { nx, ny, nz } = f;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        fn(i + j * nx + k * nx * ny, (i + 0.5) / nx - 0.5, (j + 0.5) / ny, (k + 0.5) / nz - 0.5);
}
/** Divergence-free push from a noise potential. */
function swirl(f, noise, amp, freq, t, mask) {
  const { nx, ny, nz } = f,
    e = 0.01,
    P = (x, y, z, c) => noise(x * freq + c * 31.7, y * freq + t, z * freq - c * 11.3, 3);
  init(f, (o, x, y, z) => {
    const m = mask(x, y, z);
    if (m <= 0) return;
    const dy = (c) => (P(x, y + e, z, c) - P(x, y - e, z, c)) / (2 * e),
      dx = (c) => (P(x + e, y, z, c) - P(x - e, y, z, c)) / (2 * e),
      dz = (c) => (P(x, y, z + e, c) - P(x, y, z - e, c)) / (2 * e),
      a = (amp * m * nx) / freq;
    f.u[o] += a * (dy(2) - dz(1));
    f.v[o] += a * (dz(0) - dx(2));
    f.w[o] += a * (dx(1) - dy(0));
  });
  void ny;
  void nz;
}

/** Lumps of a cloud: positions on a wobbly ball with their own size and speed. */
function lumps(n, r, size, seed, flat = 1) {
  let q = seed;
  const rnd = () => {
    q = (Math.imul(q, 1664525) + 1013904223) >>> 0;
    return q / 4294967296;
  };
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.39996 + rnd(),
      h = Math.sqrt(1 - y * y),
      k = 0.65 + 0.5 * rnd();
    return {
      d: [Math.cos(a) * h, y * flat, Math.sin(a) * h],
      r: r * k,
      s: size * (0.7 + 0.6 * rnd()),
      v: 0.55 + 0.9 * rnd(),
    };
  });
}
/** Fill density and heat from lumps and push them outwards. */
function charge(f, no, L, cy, { rough, push, heat }) {
  const { u, v, w, t, d, nx } = f;
  init(f, (o, x, y, z) => {
    const Y = y - cy,
      e = no(x * 11, y * 11, z * 11) * rough;
    let c = smooth(0.09, 0.02, Math.hypot(x, Y, z) + e * 0.6),
      vx = 0,
      vy = 0,
      vz = 0;
    for (const q of L) {
      const dx = x - q.d[0] * q.r,
        dy = Y - q.d[1] * q.r,
        dz = z - q.d[2] * q.r,
        m = smooth(q.s, q.s * 0.35, Math.hypot(dx, dy, dz) + e);
      if (m <= 0) continue;
      if (m > c) c = m;
      vx += m * q.d[0] * q.v;
      vy += m * q.d[1] * q.v;
      vz += m * q.d[2] * q.v;
    }
    if (c <= 0) return;
    const k = 0.75 + 0.6 * no(x * 23 + 3, y * 23, z * 23, 3);
    d[o] = c * k;
    t[o] = c * heat * (0.85 + 0.35 * no(x * 15, y * 15 + 9, z * 15, 2));
    const p = push * nx;
    u[o] = vx * p;
    v[o] = vy * p;
    w[o] = vz * p;
  });
}

const BOOKS = {
  /** Fireball: hot products burst out in lobes, roll up, burn out and leave dark smoke. */
  blast() {
    const N = Math.round(96 * S),
      k = N / 96,
      f = new Fluid(N, N, N),
      no = noise3(5);
    f.vort = 0.55;
    f.buoy = 0.03 * k;
    let time = 0;
    charge(f, no, lumps(17, 0.105, 0.105, 77), 0.42, { rough: 0.05, push: 0.026, heat: 1.35 });
    swirl(f, no, 0.006, 9, 0, (x, y, z) => smooth(0.34, 0.1, Math.hypot(x, y - 0.42, z)));
    return {
      f,
      W: 128,
      H: 128,
      opt: {
        sigma: 1.15 / k,
        soft: 0.3,
        emit: (t, D) => {
          const q = smooth(0.28, 1.02, t);
          return q * q * D * 1.7;
        },
      },
      next(i) {
        const sub = i < 14 ? 2 : 1;
        for (let s = 0; s < sub; s++) {
          init(f, (o) => {
            const t = f.t[o];
            f.src[o] = t > 0.2 ? (0.13 * Math.exp(-time * 0.5) + 0.0016) * Math.min(1, t) : 0;
          });
          f.step(i < 12 ? 0.62 : 0.8 - 0.45 * smooth(12, 50, i));
          time += 0.36;
          const cool = i < 5 ? 0.988 : i < 14 ? 0.97 : 0.945;
          for (let o = 0; o < f.n; o++) {
            f.t[o] = Math.max(0, f.t[o] * cool - 0.0035);
            f.d[o] *= i > 34 ? 0.968 : 0.997;
          }
        }
        if (i % 2 === 0 && i < 36)
          swirl(f, no, 0.0009, 10, i * 0.07, (x, y, z) => smooth(0.42, 0.15, Math.hypot(x, y - 0.5, z)));
      },
    };
  },
  /** Slow billowing puff for lingering smoke and rocket trails. */
  smoke() {
    const N = Math.round(88 * S),
      k = N / 88,
      f = new Fluid(N, N, N),
      no = noise3(11);
    f.vort = 0.34;
    f.buoy = 0.016 * k;
    charge(f, no, lumps(13, 0.13, 0.12, 5), 0.43, { rough: 0.07, push: 0.006, heat: 0.8 });
    swirl(f, no, 0.008, 6, 0, (x, y, z) => smooth(0.42, 0.1, Math.hypot(x, y - 0.44, z)));
    return {
      f,
      W: 128,
      H: 128,
      opt: { sigma: 0.42 / k, soft: 0.42 },
      next(i) {
        for (let s = 0; s < (i < 8 ? 2 : 1); s++) {
          init(f, (o) => {
            f.src[o] = (i < 10 ? 0.012 : 0.0008) * f.t[o];
          });
          f.step(0.85 - 0.45 * smooth(8, 50, i));
        }
        if (i % 2 === 0 && i < 40)
          swirl(f, no, 0.0007, 8, i * 0.05, (x, y, z) => smooth(0.4, 0.1, Math.hypot(x, y - 0.5, z)));
        for (let o = 0; o < f.n; o++) {
          f.t[o] *= 0.966;
          f.d[o] *= i > 30 ? 0.968 : 0.995;
        }
      },
    };
  },
  /** Rubble dust: thrown out hard in jets, stops quickly, sinks. */
  dust() {
    const N = Math.round(88 * S),
      k = N / 88,
      f = new Fluid(N, N, N),
      no = noise3(23);
    f.vort = 0.45;
    f.buoy = 0;
    f.weight = 0.006 * k;
    charge(f, no, lumps(19, 0.12, 0.085, 91, 0.9), 0.42, { rough: 0.06, push: 0.03, heat: 1 });
    return {
      f,
      W: 128,
      H: 128,
      opt: { sigma: 0.5 / k, soft: 0.5 },
      next(i) {
        for (let s = 0; s < (i < 10 ? 2 : 1); s++) {
          init(f, (o) => {
            f.src[o] = (i < 6 ? 0.035 : i < 14 ? 0.004 : 0) * f.t[o];
          });
          f.step(0.8 - 0.45 * smooth(10, 50, i));
        }
        if (i % 2 === 0 && i < 40)
          swirl(f, no, 0.0006, 9, i * 0.06, (x, y, z) => smooth(0.4, 0.15, Math.hypot(x, y - 0.45, z)));
        for (let o = 0; o < f.n; o++) {
          f.t[o] *= 0.955;
          f.d[o] *= i > 28 ? 0.965 : 0.995;
          f.u[o] *= 0.975;
          f.v[o] *= 0.975;
          f.w[o] *= 0.975;
        }
      },
    };
  },
  /** Looping flame over a burning surface. */
  flame() {
    const X = Math.round(64 * S),
      Y = X * 2,
      k = X / 64,
      f = new Fluid(X, Y, X),
      no = noise3(31);
    f.vort = 0.3;
    f.buoy = 0.115 * k;
    let time = 0;
    const feed = () =>
      init(f, (o, x, y, z) => {
        const r = Math.hypot(x, z),
          m = smooth(0.4, 0.2, r + 0.16 * no(x * 5, time * 0.8, z * 5, 2)) * smooth(0.05, 0.015, Math.abs(y - 0.035));
        if (m > 0) {
          const q = m * Math.max(0, 0.72 + 0.8 * no(x * 6 + 7, time * 1.7, z * 6, 3));
          f.t[o] = Math.max(f.t[o], q * 1.3);
          f.d[o] = Math.max(f.d[o], q);
        }
      });
    const advance = () => {
      for (let s = 0; s < 2; s++) {
        feed();
        init(f, (o) => {
          f.src[o] = 0.008 * f.t[o];
        });
        f.step(0.7);
        time += 0.05;
        for (let o = 0; o < f.n; o++) {
          f.t[o] = Math.max(0, f.t[o] * 0.974 - 0.006);
          f.d[o] = Math.max(0, f.d[o] * 0.965 - 0.005);
        }
      }
      swirl(f, no, 0.0009, 5, time, (x, y) => smooth(0.02, 0.25, y));
    };
    for (let i = 0; i < 44; i++) advance();
    return {
      f,
      W: 128,
      H: 256,
      loop: 10,
      opt: {
        sigma: 0.34 / k,
        soft: 0.5,
        emit: (t, D) => {
          const q = smooth(0.12, 0.95, t);
          return q * q * D * 3.2;
        },
      },
      next: advance,
    };
  },
};

const book = BOOKS[name](),
  { f, W, H, opt, loop = 0 } = book,
  frames = [];
for (let i = 0; i < FRAMES + loop; i++) {
  frames.push(render(f, W, H, opt, win(i)));
  if (i < FRAMES + loop - 1) book.next(i);
  if (i % 16 === 0) console.log(name, i, ((performance.now() - t0) / 1000).toFixed(1) + 's');
}
// Cross-fade the tail into the head so the loop has no seam.
for (let i = 0; i < loop; i++) {
  const w = (i + 1) / (loop + 1);
  for (let c = 0; c < 8; c++) {
    const a = frames[i][c],
      b = frames[FRAMES + i][c];
    for (let k = 0; k < a.length; k++) a[k] = a[k] * w + b[k] * (1 - w);
  }
}
const w = W * COLS,
  h = (H * FRAMES) / COLS,
  img = [0, 1, 2].map(() => Buffer.alloc(w * h * 3));
let peak = 0;
for (let i = 0; i < FRAMES; i++) for (const v of frames[i][7]) if (v > peak) peak = v;
for (let i = 0; i < FRAMES; i++) {
  const ox = (i % COLS) * W,
    oy = Math.floor(i / COLS) * H;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const s = x + y * W,
        o = (ox + x + (oy + y) * w) * 3,
        edge =
          smooth(0, 0.05, Math.min(x + 0.5, W - x - 0.5) / W) *
          smooth(0, name === 'flame' ? 0.004 : 0.05, Math.min(y + 0.5, H - y - 0.5) / H);
      const q = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
      for (let c = 0; c < 6; c++) img[c < 3 ? 0 : 1][o + (c % 3)] = q(frames[i][c][s]);
      img[2][o] = q(frames[i][6][s] * edge);
      img[2][o + 1] = q(Math.sqrt(Math.min(1, frames[i][7][s] / Math.max(1, peak * 0.8))) * edge);
    }
}
// Fill empty texels from their neighbours so filtering does not bleed black.
for (const im of [img[0], img[1]])
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < w * h; i++)
      if (img[2][i * 3] < 2 && im[i * 3] + im[i * 3 + 1] + im[i * 3 + 2] < 3) {
        for (const d of [-1, 1, -w, w]) {
          const k = (i + d) * 3;
          if (k >= 0 && k < im.length && im[k] + im[k + 1] + im[k + 2] > 6) {
            im[i * 3] = im[k];
            im[i * 3 + 1] = im[k + 1];
            im[i * 3 + 2] = im[k + 2];
            break;
          }
        }
      }
const dir = preview ?? join(root, 'public/assets/fx');
mkdirSync(dir, { recursive: true });
await Promise.all(
  img.map((b, i) =>
    sharp(b, { raw: { width: w, height: h, channels: 3 } })
      .webp({ nearLossless: true, quality: 70, effort: 5 })
      .toFile(join(dir, `${name}_${'abc'[i]}.webp`)),
  ),
);
console.log(name, `${w}x${h}`, 'peak heat', peak.toFixed(2), ((performance.now() - t0) / 1000).toFixed(1) + 's');
