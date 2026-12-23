// Procedural layers of the penthouse: veined stone, lacquer, planting, paintings, rugs and screens.
// Every entry is f(u, v) -> { c: linear rgb, h, r, ao, m } or { svg } for drawn pictures.
import { clamp01, fbm, smooth, vnoise, worley } from './noise.mjs';

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
/** Thin winding lines where a warped noise field crosses its middle value. */
function veins(u, v, f, warp, width, seed) {
  const wx = (fbm(u, v, 3, 5, seed) - 0.5) * warp,
    wy = (fbm(u, v, 3, 5, seed + 5) - 0.5) * warp,
    n = fbm(u + wx + 2, v + wy + 2, f, 3, seed + 9),
    w = width * (0.25 + 1.5 * fbm(u, v, 5, 3, seed + 21));
  return Math.exp(-(((n - 0.5) / w) ** 2));
}
const hex = (s) => {
  const n = parseInt(s, 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((x) => {
    const c = x / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
};

export const MODERN = {
  calacatta(u, v) {
    const cloud = fbm(u, v, 3, 5, 71),
      big = veins(u, v, 2, 0.55, 0.018, 101),
      side = veins(v + 0.31, u, 4, 0.4, 0.011, 131) * smooth(0.45, 0.65, fbm(u, v, 3, 3, 61)),
      hair = veins(u, v + 0.13, 7, 0.3, 0.008, 151) * 0.45 * smooth(0.4, 0.7, fbm(u, v, 4, 3, 67)),
      halo = veins(u, v, 2, 0.55, 0.075, 101) * 0.3,
      k = clamp01(big * 0.85 + side * 0.65 + hair + halo);
    const warm = smooth(0.42, 0.62, fbm(u, v, 4, 4, 91)),
      line = mix(hex('8f8d8b'), hex('b0956c'), warm * 0.75);
    const base = mix(hex('f1eeea'), hex('e2dfdb'), cloud);
    return { c: mix(base, line, k * 0.86), h: 0.5, r: 0.13 + k * 0.05 + (cloud - 0.5) * 0.04, ao: 1 };
  },
  nero(u, v) {
    const cloud = fbm(u, v, 5, 5, 171),
      big = veins(u, v, 3, 0.7, 0.0065, 181),
      hair = veins(v, u, 8, 0.4, 0.006, 191) * 0.5,
      gold = veins(u + 0.4, v, 3, 0.8, 0.006, 201) * smooth(0.45, 0.6, fbm(u, v, 3, 3, 211));
    let c = mix(hex('15151a'), hex('26262c'), cloud);
    c = mix(c, hex('d8d4cc'), clamp01(big * 0.8 + hair * smooth(0.5, 0.75, cloud)));
    c = mix(c, hex('b08a4e'), gold * 0.8);
    return { c, h: 0.5, r: 0.11 + cloud * 0.05, ao: 1 };
  },
  travertine(u, v) {
    const wob = (fbm(u, v, 3, 4, 221) - 0.5) * 0.09,
      band = fbm(u + 3, v + wob + 1, 2, 5, 225, 0.6, 22),
      fine = fbm(u, v + wob + 1, 6, 4, 229, 0.55, 110),
      [f1] = worley(u + (fine - 0.5) * 0.02, v + wob + 1, 26, 233, 90),
      hole = smooth(0.24, 0.1, f1) * smooth(0.5, 0.62, fbm(u, v + wob + 1, 4, 3, 239, 0.5, 16));
    let c = mix(hex('d9c9b1'), hex('b9a182'), smooth(0.35, 0.7, band));
    c = mix(c, hex('eee3d2'), smooth(0.55, 0.8, fine) * 0.6);
    return {
      c: mix(c, hex('7d6a50'), hole * 0.8),
      h: 0.7 - hole * 0.6 + (fine - 0.5) * 0.1,
      r: 0.48 + hole * 0.3 + (fine - 0.5) * 0.15,
      ao: 1 - hole * 0.6,
    };
  },
  onyx(u, v) {
    const w = fbm(u, v, 3, 5, 241),
      b = 0.5 + 0.5 * Math.sin((fbm(u, v, 2, 5, 245) * 2.4 + w) * 21),
      line = veins(u, v, 4, 0.6, 0.01, 251);
    let c = mix(hex('f3dcb4'), hex('d79a55'), b * 0.75);
    c = mix(c, hex('fff3df'), smooth(0.6, 0.8, w) * 0.7);
    return { c: mix(c, hex('8a4f24'), line * 0.7), h: 0.5, r: 0.12, ao: 1 };
  },
  mosaic(u, v) {
    const n = 20,
      x = u * n,
      y = v * n,
      i = Math.floor(x),
      j = Math.floor(y),
      e = Math.min(x - i, 1 - x + i, y - j, 1 - y + j),
      tile = smooth(0.035, 0.09, e),
      k = vnoise(i * 7.3 + 0.5, j * 5.1 + 0.5, 4096, 261),
      p = fbm(u, v, 14, 3, 265);
    const c = mix(mix(hex('6fb7c4'), hex('2f7f9c'), k), hex('b9e2e2'), smooth(0.75, 1, k) * 0.7 + (p - 0.5) * 0.3);
    return {
      c: mix(hex('d5dcda'), c, tile),
      h: 0.2 + 0.6 * tile,
      r: 0.75 - 0.62 * tile + (k - 0.5) * 0.04,
      ao: 0.7 + 0.3 * tile,
    };
  },
  smooth(u, v) {
    const n = fbm(u, v, 24, 4, 271),
      p = fbm(u, v, 5, 3, 275);
    return {
      c: [1, 1, 1].map((x) => x * (0.985 + (n - 0.5) * 0.03)),
      h: 0.5 + (n - 0.5) * 0.12,
      r: 0.5 + (p - 0.5) * 0.08,
      ao: 1,
    };
  },
  satin(u, v) {
    const b = vnoise(u * 5, v * 480, 5, 281, 480) * 0.5 + vnoise(u * 11, v * 256, 11, 285, 256) * 0.5,
      p = fbm(u, v, 5, 4, 289);
    const l = 0.93 + (b - 0.5) * 0.08;
    return { c: [l, l, l], h: 0.5 + (b - 0.5) * 0.12, r: 0.5 + (b - 0.5) * 0.12 + (p - 0.5) * 0.1, ao: 1, m: 1 };
  },
  foam(u, v) {
    const [a, b] = worley(u, v, 34, 291),
      [c] = worley(u, v, 13, 295),
      pore = smooth(0.34, 0.12, a),
      n = fbm(u, v, 8, 4, 299);
    const l = 0.8 - pore * 0.45 - smooth(0.2, 0.05, c) * 0.25;
    return {
      c: [l, l * (0.9 + n * 0.06), l * (0.66 + n * 0.1)],
      h: clamp01(0.7 - pore * 0.6 + (b - a) * 0.2),
      r: 0.95,
      ao: 1 - pore * 0.5,
    };
  },
  gypsum(u, v) {
    const n = fbm(u, v, 20, 5, 301),
      g = fbm(u, v, 90, 2, 305),
      l = 0.66 + (n - 0.5) * 0.25 + (g - 0.5) * 0.12;
    return { c: [l, l * 0.985, l * 0.955], h: clamp01(0.5 + (n - 0.5) * 0.9 + (g - 0.5) * 0.4), r: 0.95, ao: 0.9 };
  },
  /** Preserved moss and small leaves. */
  greens(u, v) {
    const wx = (fbm(u, v, 6, 3, 311) - 0.5) * 0.03,
      [a, a2, id] = worley(u + wx + 1, v + 1, 11, 313),
      [b, b2, ib] = worley(u + 1, v - wx + 1, 34, 317),
      [d, , ic] = worley(u + wx * 2 + 1, v + 1, 90, 319),
      dome = clamp01(1 - a * 0.95),
      tuft = clamp01(1 - b),
      n = fbm(u, v, 5, 4, 323),
      h = clamp01(dome * 0.5 + tuft * 0.32 + (1 - d) * 0.22 - 0.06);
    let c = mix(hex('2f4a16'), hex('6f8f2c'), clamp01(ib * 0.7 + n * 0.5 - 0.1));
    c = mix(c, hex('a3b24a'), smooth(0.62, 0.95, id) * 0.6);
    c = mix(c, hex('17300f'), smooth(0.5, 0.05, Math.min(a2 - a, (b2 - b) * 1.6)) * 0.55);
    const l = 0.55 + 0.75 * h + (ic - 0.5) * 0.35;
    return { c: c.map((x) => x * l), h, r: 0.85, ao: clamp01(0.35 + h * 0.9) };
  },
  /** Flowing blue and gold, after the painting over the bed. */
  art0(u, v) {
    const w1 = fbm(u, v, 2, 5, 401) - 0.5,
      w2 = fbm(u, v, 2, 5, 405) - 0.5,
      x = u + w1 * 0.9,
      y = v + w2 * 0.9,
      n = fbm(x + 3, y + 3, 3, 6, 409),
      m = fbm(x + 3, y + 3, 5, 5, 413),
      r = 0.5 + 0.5 * Math.sin(n * 34 + m * 6),
      paint = fbm(u * 1 + w1 * 0.15 + 1, v + 1, 14, 4, 417, 0.6, 90);
    let c = mix(hex('0d2a4d'), hex('2f6d9e'), smooth(0.2, 0.7, n + (r - 0.5) * 0.25));
    c = mix(c, hex('a9cfdc'), smooth(0.55, 0.78, m) * 0.85);
    c = mix(c, hex('f1ebe0'), smooth(0.62, 0.74, n) * 0.95);
    const gold = smooth(0.9, 0.985, r) * smooth(0.42, 0.55, m) + smooth(0.71, 0.74, m) * 0.8;
    c = mix(c, hex('c9973f'), clamp01(gold));
    return {
      c: c.map((q) => q * (0.86 + paint * 0.28)),
      h: 0.3 + paint * 0.5 + gold * 0.2,
      r: 0.55 - gold * 0.22,
      ao: 1,
      m: clamp01(gold) * 0.7,
    };
  },
  /** Large calm shapes in blush, ochre and black. */
  art1(u, v) {
    const e = (fbm(u, v, 12, 4, 431) - 0.5) * 0.012,
      paint = fbm(u, v, 10, 5, 435, 0.6, 60),
      grain = fbm(u, v, 120, 2, 439);
    const disc = (x, y, r) => smooth(r + 0.004, r - 0.004, Math.hypot(u - x + e, v - y + e));
    let c = hex('ece2d3');
    c = mix(c, hex('d9a48c'), disc(0.36, 0.38, 0.27));
    c = mix(c, hex('b9632f'), disc(0.66, 0.66, 0.22) * smooth(0.6, 0.592, v + e));
    c = mix(c, hex('1d1c1f'), disc(0.66, 0.66, 0.22) * smooth(0.606, 0.614, v + e));
    c = mix(c, hex('31566b'), smooth(0.17, 0.162, Math.abs(u - 0.2 + e)) * smooth(0.12, 0.112, Math.abs(v - 0.78 + e)));
    c = mix(c, hex('c79a43'), disc(0.55, 0.24, 0.085));
    const arc = Math.abs(Math.hypot(u - 0.36, v - 0.38) - 0.325);
    c = mix(c, hex('1d1c1f'), smooth(0.0055, 0.003, arc + Math.abs(e) * 0.2));
    return { c: c.map((q) => q * (0.88 + paint * 0.2 + (grain - 0.5) * 0.08)), h: paint, r: 0.72, ao: 1 };
  },
  /** Bedroom rug: tan, blue and rust fields. */
  art2(u, v) {
    const w = fbm(u, v, 2, 4, 451) - 0.5,
      w2 = fbm(u, v, 2, 4, 455) - 0.5,
      n = fbm(u + w * 0.5 + 1, v + w2 * 0.5 + 1, 3, 3, 459),
      m = fbm(u + w2 * 0.6 + 1, v + w * 0.6 + 1, 4, 3, 463),
      yarn = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 220) * Math.sin(u * Math.PI * 2 * 220),
      fluff = fbm(u, v, 80, 3, 467);
    let c = hex('d8c9b2');
    c = mix(c, hex('b99a74'), smooth(0.5, 0.52, n));
    c = mix(c, hex('5f7f95'), smooth(0.575, 0.59, m));
    c = mix(c, hex('a8593a'), smooth(0.64, 0.655, n));
    c = mix(c, hex('f0e8dc'), smooth(0.02, 0.012, Math.abs(m - 0.47)) * 0.9);
    return {
      c: c.map((q) => q * (0.72 + yarn * 0.14 + fluff * 0.3)),
      h: 0.4 * yarn + 0.6 * fluff,
      r: 0.96,
      ao: 0.75 + yarn * 0.25,
    };
  },
  /** Living room rug: overlapping broken diamonds in black and ivory. */
  art3(u, v) {
    const yarn = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 230) * Math.sin(u * Math.PI * 2 * 230),
      fluff = fbm(u, v, 80, 3, 477),
      e = (fbm(u, v, 40, 2, 481) - 0.5) * 0.012;
    const f = (a) => Math.abs(a - Math.floor(a) - 0.5) * 2;
    const a = f((u + v) * 2 + e) > 0.52,
      b = f((u - v) * 2 + 0.25 + e) > 0.36,
      d = f((u * 2 + v) * 2 + 0.1 + e) > 0.7,
      ink = (a !== b) !== d;
    let c = ink ? hex('26262a') : hex('e8e2d8');
    if (d && !ink) c = hex('b3aca2');
    return {
      c: c.map((q) => q * (0.74 + yarn * 0.14 + fluff * 0.28)),
      h: 0.4 * yarn + 0.5 * fluff + (ink ? 0 : 0.1),
      r: 0.96,
      ao: 0.75 + yarn * 0.25,
    };
  },
  /** Stormy sea in thick paint. */
  pic0(u, v) {
    const y = v,
      hz = 0.46,
      n = fbm(u, v, 4, 5, 501, 0.55, 12),
      d = (y - hz) / (1 - hz),
      wave = 0.5 + 0.5 * Math.sin((Math.log(Math.max(d, 0.004) + 0.06) * 16 + n * 6 + fbm(u, v, 6, 3, 505) * 5) * 1.0),
      s = fbm(u, v, 3, 5, 509, 0.55, 5);
    let c;
    if (y < hz) {
      c = mix(hex('f0c9a0'), hex('7f8fa8'), smooth(0, hz, hz - y));
      c = mix(c, hex('f7ebdc'), smooth(0.52, 0.72, s));
    } else {
      c = mix(hex('5f97a6'), hex('143c50'), d);
      c = mix(c, hex('eaf3f0'), smooth(0.8, 0.98, wave) * (0.35 + 0.6 * n));
    }
    return { c: c.map((q) => q * (0.85 + fbm(u, v, 20, 3, 513, 0.6, 70) * 0.3)), h: n, r: 0.5, ao: 1 };
  },
  /** Two glowing fields of colour. */
  pic1(u, v) {
    const e = (fbm(u, v, 9, 4, 521) - 0.5) * 0.05,
      n = fbm(u, v, 16, 4, 525, 0.6, 50),
      box = (y0, y1) =>
        smooth(0.07, 0.11, u + e) *
        smooth(0.93, 0.89, u + e) *
        smooth(y0, y0 + 0.035, v + e) *
        smooth(y1, y1 - 0.035, v + e);
    let c = hex('c4552d');
    c = mix(c, hex('f0a33a'), box(0.06, 0.46) * 0.95);
    c = mix(c, hex('7b1f2b'), box(0.5, 0.94) * 0.95);
    return { c: c.map((q) => q * (0.82 + n * 0.36)), h: n, r: 0.85, ao: 1 };
  },
  /** Runner and bath mats: ivory with fine blue stripes. */
  pic6(u, v) {
    const s = Math.abs(((v * 9) % 1) - 0.5),
      t = Math.abs(((v * 9 + 0.14) % 1) - 0.5),
      yarn = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 110) * Math.sin(u * Math.PI * 2 * 110),
      fluff = fbm(u, v, 60, 3, 541);
    let c = hex('ebe5da');
    if (s < 0.05 || t < 0.02) c = hex('3f6384');
    return {
      c: c.map((q) => q * (0.76 + yarn * 0.12 + fluff * 0.26)),
      h: 0.5 * yarn + 0.4 * fluff,
      r: 0.95,
      ao: 0.8 + yarn * 0.2,
    };
  },
  /** Television: the sun going down behind the sea. */
  scr0(u, v) {
    const hz = 0.56,
      d = Math.hypot((u - 0.62) * 1.75, v - 0.47),
      cl = fbm(u, v, 3, 5, 551, 0.55, 9),
      n = fbm(u, v, 10, 4, 555, 0.55, 60);
    let c;
    if (v < hz) {
      c = mix(hex('ffb35c'), hex('38507f'), smooth(0, 1, (hz - v) / hz));
      c = mix(c, hex('ff7a6b'), smooth(0.48, 0.7, cl) * 0.8);
      c = mix(c, hex('fff6d8'), smooth(0.075, 0.068, d));
      c = c.map((q, i) => q + [0.5, 0.25, 0.08][i] * Math.exp(-d * 5));
    } else {
      const k = (v - hz) / (1 - hz);
      c = mix(hex('8a5a5c'), hex('0c2036'), smooth(0, 0.8, k));
      const glit = smooth(0.52, 0.72, n) * Math.exp(-(((u - 0.62) / (0.05 + k * 0.16)) ** 2));
      c = mix(c, hex('ffd68a'), glit);
    }
    const hill = 0.555 - 0.09 * fbm(u, 0.5, 4, 4, 561) * smooth(0.55, 0.1, u);
    if (v > hill && v < hz) c = hex('171a2c');
    return { c, h: 0.5, r: 0.2, ao: 1 };
  },
};

const text = (x, y, s, t, o = '') =>
  `<text x="${x}" y="${y}" font-size="${s}" font-family="DejaVu Sans, Liberation Sans, sans-serif" ${o}>${t}</text>`;
const palm = (x, y, s, fill) => {
  let p = `<path d="M${x} ${y} q${8 * s} ${-60 * s} ${3 * s} ${-120 * s}" stroke="${fill}" stroke-width="${7 * s}" fill="none" stroke-linecap="round"/>`;
  for (const [dx, dy, b] of [
    [-62, 6, -44],
    [-52, 34, -26],
    [-30, -34, -26],
    [6, -48, -30],
    [44, -30, -34],
    [64, 8, -44],
    [48, 38, -24],
  ])
    p += `<path d="M${x + 3 * s} ${y - 120 * s} q${(dx * s) / 2} ${b * s} ${dx * s} ${dy * s} q${(-dx * s) / 2.4} ${(b * s) / 3} ${-dx * s} ${-dy * s}" fill="${fill}"/>`;
  return p;
};
/** Drawn pictures: 512 x 512 svg, `r` roughness. */
export const DRAWN = {
  pic2: {
    r: 0.8,
    svg: `<rect width="512" height="512" fill="#f3e7d3"/><circle cx="256" cy="205" r="118" fill="#f08a5d"/><rect y="250" width="512" height="150" fill="#2a6f8f"/>
      ${Array.from({ length: 9 }, (_, i) => `<rect x="${150 + i * 9}" y="${262 + i * 14}" width="${212 - i * 18}" height="5" fill="#f7c59f"/>`).join('')}
      ${palm(110, 410, 1.5, '#17324a')}${palm(420, 412, 1.15, '#17324a')}<rect y="396" width="512" height="18" fill="#17324a"/>
      ${text(256, 470, 62, 'MIAMI', 'text-anchor="middle" fill="#17324a" font-weight="bold" letter-spacing="22"')}`,
  },
  pic3: {
    r: 0.8,
    svg: `<rect width="512" height="512" fill="#efeae2"/><g fill="none" stroke="#1b1b1d" stroke-width="5" stroke-linecap="round">
      <path d="M170 420 C150 350 180 330 176 280 C172 240 140 236 150 206 C158 186 172 176 178 150 C190 96 250 70 306 96 C362 122 372 190 352 246 C340 282 316 300 318 340 C320 380 350 392 384 420"/>
      <path d="M186 214 q26 -16 46 0 M196 222 q14 8 26 0"/><path d="M168 292 q22 10 40 -2 M172 292 q18 -8 34 -2"/><path d="M150 206 q-6 26 -14 40 q10 8 22 6"/>
      <path d="M236 180 C280 150 330 170 340 214 M250 120 C300 110 350 140 356 190"/></g><circle cx="380" cy="120" r="34" fill="#c98f3e"/>`,
  },
  pic4: {
    r: 0.3,
    svg: `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#5a5a5e"/><stop offset="1" stop-color="#d9d9d8"/></linearGradient></defs>
      <rect width="512" height="512" fill="#f7f6f3"/><rect x="56" y="56" width="400" height="400" fill="url(#g)"/>
      ${[70, 104, 132, 166, 196, 238, 262, 300, 332, 356, 392, 420]
        .map((x, i) => {
          const h = [96, 150, 112, 190, 236, 170, 128, 214, 160, 118, 176, 88][i];
          return `<rect x="${x}" y="${386 - h}" width="${[30, 24, 32, 26, 34, 20, 34, 28, 22, 32, 24, 34][i]}" height="${h}" fill="${i % 2 ? '#232326' : '#3b3b40'}"/>`;
        })
        .join('')}<rect x="56" y="386" width="400" height="70" fill="#8f8f93"/>
      ${Array.from({ length: 14 }, (_, i) => `<rect x="${64 + ((i * 97) % 340)}" y="${392 + ((i * 17) % 58)}" width="${20 + ((i * 31) % 50)}" height="2" fill="#efefef"/>`).join('')}`,
  },
  /** Book and magazine covers, 4 x 4 fields. */
  pic5: {
    r: 0.35,
    svg: [
      ['#f4efe6', '#1c1c1e', 'OCEAN'],
      ['#1d3550', '#f0d9a8', 'DESIGN'],
      ['#c75b39', '#fff4e4', 'TASTE'],
      ['#e6d3c3', '#5b3a29', 'FORM'],
      ['#101014', '#d8b36a', 'NOIR'],
      ['#7fa6a0', '#ffffff', 'COAST'],
      ['#f2c14e', '#222222', 'LIGHT'],
      ['#ffffff', '#c0392b', 'VOYAGE'],
      ['#3d5a45', '#f1ead8', 'GARDEN'],
      ['#d9d4cc', '#33414f', 'HOUSE'],
      ['#8c3b4a', '#f7dfd4', 'ROSE'],
      ['#2d2f45', '#9fd3e6', 'NIGHT'],
      ['#efe0c2', '#7a4b1f', 'SAILS'],
      ['#b8c4ce', '#101820', 'SPEED'],
      ['#264653', '#e9c46a', 'MAPS'],
      ['#f7f2ea', '#2a6f8f', 'BLUE'],
    ]
      .map(([bg, fg, t], i) => {
        const x = (i % 4) * 128,
          y = (i >> 2) * 128;
        return `<rect x="${x}" y="${y}" width="128" height="128" fill="${bg}"/>${text(x + 64, y + 34, 21, t, `text-anchor="middle" fill="${fg}" font-weight="bold"`)}
        ${i % 3 === 0 ? `<circle cx="${x + 64}" cy="${y + 78}" r="28" fill="${fg}"/>` : i % 3 === 1 ? `<path d="M${x + 24} ${y + 106} l40 -58 l40 58 z" fill="${fg}"/>` : `<rect x="${x + 26}" y="${y + 52}" width="76" height="52" fill="none" stroke="${fg}" stroke-width="7"/>`}`;
      })
      .join(''),
  },
  /** Labels and small print: bottle labels, buttons, control panels; 4 x 4 fields. */
  pic7: {
    r: 0.45,
    svg: `<rect width="512" height="512" fill="#f4f1ea"/>${[
      ['CHATEAU', '1998', '#f7f2e4', '#5a1a22'],
      ['BRUT', 'ROSE', '#f3d7cf', '#8a5a2c'],
      ['RUM', 'ANEJO', '#2b1a10', '#d9a441'],
      ['GIN', 'No. 45', '#dfe9ea', '#23465a'],
      ['CEDAR', 'SOAP', '#efece4', '#444444'],
      ['SPF 50', 'SUN', '#ffb703', '#ffffff'],
      ['COFFEE', 'DARK', '#241a16', '#e8d7c0'],
      ['OLIVE', 'OIL', '#5b6b2c', '#f4f1de'],
    ]
      .map(([a, b, bg, fg], i) => {
        const x = (i % 4) * 128,
          y = (i >> 2) * 128;
        return `<rect x="${x}" y="${y}" width="128" height="128" fill="${bg}"/><rect x="${x + 8}" y="${y + 8}" width="112" height="112" fill="none" stroke="${fg}" stroke-width="2"/>${text(x + 64, y + 58, 22, a, `text-anchor="middle" fill="${fg}" font-weight="bold"`)}${text(x + 64, y + 92, 18, b, `text-anchor="middle" fill="${fg}"`)}`;
      })
      .join('')}
      <rect y="256" width="256" height="256" fill="#0d0d0f"/>${Array.from({ length: 24 }, (_, i) => `<circle cx="${26 + (i % 6) * 40}" cy="${286 + ((i >> 2) >> 1) * 52 + 0}" r="13" fill="${['#e8e8e8', '#6fb1ff', '#ff6b57', '#9be28b'][(i * 7) % 4]}"/>`).join('')}
      <rect x="256" y="256" width="256" height="256" fill="#15171a"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${272 + (i % 4) * 58}" y="${276 + (i >> 2) * 76}" width="46" height="58" rx="6" fill="#2a2e34"/><rect x="${280 + (i % 4) * 58}" y="${284 + (i >> 2) * 76}" width="30" height="7" fill="#8bd3ff"/>`).join('')}`,
  },
  scr1: {
    r: 0.2,
    svg: `<defs><linearGradient id="s" x2="1" y2="1"><stop offset="0" stop-color="#0f2f4f"/><stop offset=".5" stop-color="#3a5f8f"/><stop offset="1" stop-color="#e58a6a"/></linearGradient></defs><rect width="512" height="512" fill="url(#s)"/>
      <rect width="512" height="20" fill="#10141c" opacity=".7"/><rect x="60" y="54" width="300" height="330" rx="10" fill="#fbfbfd"/><rect x="60" y="54" width="300" height="26" rx="10" fill="#d9dde4"/>
      ${Array.from({ length: 13 }, (_, i) => `<rect x="82" y="${100 + i * 20}" width="${120 + ((i * 67) % 140)}" height="8" fill="${i % 5 ? '#a9b1bd' : '#2f6fde'}"/>`).join('')}
      <rect x="292" y="150" width="190" height="210" rx="10" fill="#1c2027"/>${[30, 62, 48, 90, 120, 104, 146].map((h, i) => `<rect x="${308 + i * 24}" y="${344 - h}" width="15" height="${h}" fill="#52c7b8"/>`).join('')}
      <rect x="136" y="462" width="240" height="38" rx="12" fill="#ffffff" opacity=".35"/>${['#ff5f57', '#28c840', '#2f6fde', '#ffbd2e', '#a05cff', '#17b8c4'].map((c, i) => `<rect x="${146 + i * 38}" y="466" width="30" height="30" rx="7" fill="${c}"/>`).join('')}`,
  },
  scr2: {
    r: 0.2,
    svg: `<rect width="512" height="512" fill="#05060f"/>${Array.from({ length: 60 }, (_, i) => `<rect x="${(i * 173) % 512}" y="${(i * 97) % 512}" width="3" height="3" fill="#ffffff" opacity="${0.3 + ((i * 13) % 7) / 10}"/>`).join('')}
      ${Array.from({ length: 24 }, (_, i) => `<g fill="${['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0'][i >> 3] ?? '#4cc9f0'}"><rect x="${54 + (i % 8) * 52}" y="${84 + (i >> 3) * 56}" width="34" height="18"/><rect x="${60 + (i % 8) * 52}" y="${76 + (i >> 3) * 56}" width="22" height="34"/></g>`).join('')}
      <path d="M236 452 l20 -30 l20 30 z" fill="#ffffff"/><rect x="254" y="300" width="4" height="70" fill="#9bf6ff"/>${text(24, 44, 26, 'SCORE 045 000', 'fill="#ffffff" font-weight="bold"')}${text(360, 44, 26, 'LV 45', 'fill="#ffd166" font-weight="bold"')}`,
  },
};
/** Normal strength per procedural layer. */
export const RELIEF = {
  calacatta: 0.2,
  nero: 0.2,
  travertine: 2.4,
  onyx: 0.2,
  mosaic: 1.4,
  smooth: 0.5,
  satin: 0.45,
  foam: 2.6,
  gypsum: 2.2,
  greens: 7,
  art0: 1.3,
  art1: 0.7,
  art2: 1.6,
  art3: 1.6,
  pic0: 1.4,
  pic1: 0.5,
  pic6: 1.4,
};
