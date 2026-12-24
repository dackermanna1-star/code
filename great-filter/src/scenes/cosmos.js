'use strict';
// 0:00 - 0:40. One star, one living planet, a zoom through eleven powers of ten, the wave
// of colonisation that should have happened, and Fermi's question. Every time in this file
// is set by the narration (audio/narration.json).
const { clamp, lerp, TAU, ease, seg, win, spring, hit, rng, noise1, C, lin, mix, ramp, css } = require('../lib');
const { say, font, layout, circle, disc, ring, line } = require('../stage');
const { galaxy, SUN } = require('../galaxy');
const { globe } = require('./steps');

const LY = 1 / 50000; // one light-year in galaxy units

const BORN = 0.5, PROOF = 4.62, HELLO = 5.95, HERE = 8.55; // the star, then us
const ZA = 9.3, ZB = 13.1, AGE = 14.45; // zoom out; "10 billion years old"
const DARK = 30.35, NOBODY = 34.42, ASK = 36.9; // the lights go out; "visitors"; "where is"
const DROP = 39.3, STRETCH = 39.78, END = 40.4;

// ---- nested star fields that make the power-of-ten zoom continuous
const LEVELS = (() => {
  const R = rng(5), out = [];
  for (let k = 0; k < 7; k++) {
    const rad = 10 * 3.55 ** k, stars = [];
    for (let i = 0; i < 1100; i++) { const r = Math.sqrt(R.range(k === 0 ? 0.16 : 0.03, 1)), a = R() * TAU, m = R(); stars.push([Math.cos(a) * r, Math.sin(a) * r, 1.3 + 3.2 * m ** 5 + (m > 0.985 ? 3 : 0), 0.45 + 0.9 * R(), lin(R() < 0.55 ? '#DCE6FF' : R() < 0.6 ? C.sky : R() < 0.6 ? C.cream : C.rose)]); }
    out.push({ rad, stars });
  }
  return out;
})();

// ---- colonisation: every star gets an arrival time from its distance to the origin
const ORIGIN = { x: -0.42, y: 0.30 };
const T0 = 20.3, T1 = 27.0, DMAX = 1.62;
const arrive = (d) => T0 + (T1 - T0) * Math.sqrt(clamp(d / DMAX));
const wave = (() => {
  const g = galaxy(), R = rng(77), t = new Float32Array(g.N), k = new Float32Array(g.N);
  for (let i = 0; i < g.N; i++) { const d = Math.hypot(g.x[i] - ORIGIN.x, g.y[i] - ORIGIN.y); t[i] = arrive(d) + 0.1 + R() ** 2 * 1.1; k[i] = clamp(d / 1.35 + R.gauss() * 0.06); }
  const nodes = [{ x: ORIGIN.x, y: ORIGIN.y, d: 0, t: T0 }];
  while (nodes.length < 760) { const i = (R() * g.N) | 0, d = Math.hypot(g.x[i] - ORIGIN.x, g.y[i] - ORIGIN.y); if (d > 0.03 && (Math.hypot(g.x[i], g.y[i]) > 0.1 || R() < 0.25)) nodes.push({ x: g.x[i], y: g.y[i], d, t: arrive(d) }); }
  nodes.sort((a, b) => a.d - b.d);
  const edges = [];
  for (let i = 1; i < nodes.length; i++) {
    let best = null, bd = 1e9;
    for (let j = 0; j < i; j++) { const q = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y); if (q < bd && nodes[j].d < nodes[i].d - 0.004) { bd = q; best = nodes[j]; } }
    if (best) edges.push({ a: best, b: nodes[i], bend: R.range(-0.28, 0.28), k: clamp(nodes[i].d / 1.35) });
  }
  return { t, k, nodes, edges };
})();
const HOT = [C.marigold, '#FFA03A', '#FF6B4A', C.rose];
const HOTLIN = Array.from({ length: 65 }, (_, i) => lin(ramp(HOT, i / 64)));

// ---- camera
const hits = [ZB, AGE, 17.55, 19.75];
function camera(t) {
  // log10 of half the frame width, in light-years; pulses on every beat
  const u = clamp((t - ZA) / (ZB - ZA)) * 8, f = u - Math.floor(u), pulse = Math.floor(u) + lerp(f, ease.ioCubic(f), 0.7);
  const x = pulse / 8, L = lerp(0.1, 4.74, 1 - (1 - x) ** 1.3);
  let P = 960 / (10 ** L * LY); // pixels per galaxy radius
  const go = (i, d = 1.7) => ease.outExpo(clamp((t - hits[i]) / d));
  P *= 1 + 0.1 * go(0) + 0.16 * go(1) - 0.12 * go(2) - 0.26 * go(3) + 0.16 * seg(t, 20, DARK);
  const pitch = lerp(0, 1.02, go(0)) + 0.2 * go(1) - 0.36 * go(2) - 0.28 * go(3) - 0.1 * seg(t, 20, DARK);
  const spin = 0.02 * t + 0.5 * go(0) + 1.05 * go(1) - 1.5 * go(2) + 0.45 * go(3) + 0.028 * Math.max(0, t - ZB);
  const sun = 1 - ease.ioCubic(clamp((L - 3.55) / 1.15));
  const cy = 540 - 120 * go(0) + 0 * go(1) + 0 * go(2) + 12 * go(3);
  return { P, pitch, spin, cx: SUN.x * sun, cy: SUN.y * sun, oy: cy, L };
}
function projector(cam) {
  const cs = Math.cos(cam.spin), sn = Math.sin(cam.spin), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), D = 3.1;
  return (x, y, z, o) => {
    const dx = x - cam.cx, dy = y - cam.cy, rx = dx * cs - dy * sn, ry = dx * sn + dy * cs;
    const yy = ry * cp - z * sp, depth = ry * sp + z * cp; // nearer = positive
    const k = D / (D - depth * clamp(cam.pitch));
    o[0] = 960 + rx * cam.P * k; o[1] = cam.oy + yy * cam.P * k; o[2] = k; return o;
  };
}

// Slot-machine figure in fixed cells, left aligned
const NUM = { size: 170, cell: 0.755, comma: 0.3, x: 112, y: 978 };
function bigNumber(c, t, str, a, b, color = C.cream) {
  if (t < a || t > b) return;
  const { size, cell, comma, x, y } = NUM; let px = x;
  c.save(); font(c, size, 900, 112); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = css(color);
  c.beginPath(); c.rect(0, y - size * 0.80, 1920, size * 1.0); c.clip();
  for (let i = 0; i < str.length; i++) {
    const ch = str[i], w = ch === ',' ? size * comma : size * cell, mx = px + w * (ch === ',' ? 0.42 : 0.5); px += w;
    const k = ease.outExpo(clamp((t - a - i * 0.022) / 0.95)), q = ease.inCubic(clamp((t - (b - 0.34) - i * 0.008) / 0.24));
    if (k <= 0 || q >= 1) continue;
    if (ch === ',') { c.globalAlpha = k * (1 - q); c.fillText(ch, mx, y - q * size); continue; }
    c.globalAlpha = 1; const pos = (1 - k) * (5 + i * 0.7), n = Math.floor(pos), f = pos - n; const dgt = +ch;
    const at = (m) => String((((dgt + m * 3) % 10) + 10) % 10);
    c.fillText(at(n), mx, y + f * size - q * size); if (f > 0) c.fillText(at(n + 1), mx, y - (1 - f) * size - q * size);
  }
  c.restore();
}
// Free-running counter, same cells
function counter(c, value, alpha, color = C.cream) {
  const str = Math.floor(value).toLocaleString('en-US'); const { size, cell, comma, x, y } = NUM; let px = x;
  c.save(); font(c, size, 900, 112); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = css(color); c.globalAlpha = alpha;
  for (const ch of str) { const w = ch === ',' ? size * comma : size * cell; c.fillText(ch, px + w * (ch === ',' ? 0.42 : 0.5), y); px += w; }
  c.restore();
}

const LABEL = { size: 50, wght: 600, wdth: 108, align: 'left', color: C.marigold };

// ---- one planet, one voice: the only proof anyone has
function home(c, t) {
  if (t < PROOF && t < 1.5) return;
  const z = 1 - seg(t, ZA - 0.05, ZA + 0.55, ease.inCubic), al = seg(z, 0, 0.25), o = ease.outExpo(clamp((t - PROOF) / 1.1)), A = 300 * z, B = 246 * z, a0 = -0.42;
  if (o > 0) {
    c.strokeStyle = css(C.cream, 0.3 * al); c.lineWidth = 2; c.beginPath(); c.ellipse(960, 540, A, B, 0, a0 - 6.283 * o, a0); c.stroke();
    const an = a0 + 0.16 * (t - PROOF), x = 960 + Math.cos(an) * A, y = 540 + Math.sin(an) * B, r = 46 * z * spring(t - PROOF - 0.12, 2.2, 7);
    globe(c, x, y, r, t * 0.8);
    if (t > HERE) for (const at of [HERE, HERE + 0.3]) if (t > at) { const k = clamp((t - at) / 0.9); ring(c, x, y, r + 90 * ease.outCubic(k), 4 * (1 - k), C.marigold, 1 - k); }
    const b = spring(t - HELLO, 2.4, 8) * (1 - seg(t, 7.75, 7.93, ease.inCubic)); // a very small hello
    if (b > 0.01) {
      c.save(); c.translate(x + 40, y - 44); c.scale(b, b); c.fillStyle = css(C.cream); c.beginPath(); c.roundRect(14, -108, 216, 88, 30); c.fill(); c.beginPath(); c.moveTo(30, -56); c.lineTo(0, 0); c.lineTo(78, -24); c.closePath(); c.fill();
      font(c, 50, 700, 108); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = css(C.ink); c.fillText('hello.', 122, -47); c.restore();
    }
  }
  say(c, t, 'Paul M. Sutter', 112, 930, { size: 40, wght: 680, align: 'left', a: 1.7, b: 4.5, stagger: 0.012 });
  say(c, t, 'astrophysicist, from Ask a Spaceman (edited)', 112, 978, { size: 30, wght: 520, align: 'left', color: C.sky, a: 1.8, b: 4.5, stagger: 0.006 });
}

function cosmos(S, t) {
  const cam = camera(t), proj = projector(cam), p = [0, 0, 0];
  const flood = t < DARK ? seg(t, 24.2, 28.6, ease.inCubic) : 0;
  const lights = t < DARK ? 1 : 0.16 * (1 - seg(t, DARK, DARK + 1.6, ease.outCubic));
  const n1 = seg(t, ZA + 1.6, ZB + 0.4);
  S.bg(mix(mix(C.ink, '#101A4A', n1 * (t < DARK ? 1 : 0)), '#4A1A3C', flood), mix(C.ink, '#180A26', flood), 960, cam.oy, 1250);
  const kick = hits.reduce((s, h) => s + hit(t, h, 7), 0);
  S.camera(noise1(t * 26, 1) * 9 * kick, noise1(t * 26, 2) * 9 * kick);

  // ---- the Sun: rings and pings
  proj(SUN.x, SUN.y, 0, p); const sx = p[0], sy = p[1];
  const pxly = cam.P * LY, near = 1 - seg(cam.L, 4.0, 4.65);
  S.layer((c) => {
    if (t < ZB) {
      for (let k = 1; k <= 4; k++) {
        const r = 10 ** k * pxly, al = clamp((r - 60) / 160) * clamp((1500 - r) / 500) * near; if (al <= 0) continue;
        ring(c, sx, sy, r, 1.6, C.sky, 0.55 * al);
        const an = -0.62, lx = sx + Math.cos(an) * r, ly = sy + Math.sin(an) * r; const label = `${(10 ** k).toLocaleString('en-US')} light-years`;
        disc(c, lx, ly, 4, C.sky, al); font(c, 27, 560, 106); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = css(C.sky, al); c.fillText(label, lx + 16, ly - 2);
      }
    }
    for (const at of [BORN, 2.4]) if (t > at && t < at + 2.6) { const k = (t - at) / 2.6; ring(c, 960, 540, 14 + 620 * ease.outCubic(k), 2.4 * (1 - k) + 0.4, C.marigold, 0.75 * (1 - k) ** 2); }
  });
  for (let q = 0; q < LEVELS.length; q++) {
    const { rad, stars } = LEVELS[q], pr = rad * pxly, al = clamp((pr - 150) / 900) * near * seg(t, ZA, ZA + 0.35); if (al <= 0.002) continue;
    const sz = clamp((pr / 2600) ** 0.3, 0.45, 1.5);
    for (const s of stars) { const x = sx + s[0] * pr, y = sy + s[1] * pr; if (x < -20 || x > 1940 || y < -20 || y > 1100) continue; S.dot(x, y, s[2] * sz, s[4], al * s[3]); }
  }

  // ---- the galaxy
  const g = galaxy(), show = seg(cam.L, 2.3, 3.7) * lights;
  if (show > 0.001) {
    const cold = seg(t, 18.6, 20.2), sizeK = clamp(cam.P / 900, 0.9, 1.6), hazard = t >= T0 && t < DARK;
    const dim = 1 - 0.5 * cold;
    const bl = lin('#4C68D8');
    proj(0, 0, 0, p);
    if (t < DARK) {
      const w = 1 - 0.62 * cold;
      S.glow(p[0], p[1], 1300 * sizeK, lin('#3C3FB0'), 0.3 * show * w); S.glow(p[0], p[1], 760 * sizeK, lin('#FF8A5C'), 0.42 * show * w); S.glow(p[0], p[1], 330 * sizeK, lin('#FFD7A0'), 1.1 * show * w);
    }
    for (let i = 0; i < g.N; i++) {
      proj(g.x[i], g.y[i], g.z[i], p);
      if (p[0] < -10 || p[0] > 1930 || p[1] < -10 || p[1] > 1090) continue;
      let r = g.col[i * 3], gg = g.col[i * 3 + 1], b = g.col[i * 3 + 2], a = g.a[i] * show * dim, s = g.s[i] * sizeK * p[2];
      if (cold > 0) { const m = cold * 0.72; r = lerp(r, bl[0], m); gg = lerp(gg, bl[1], m); b = lerp(b, bl[2], m); }
      if (hazard && t > wave.t[i]) {
        const e = t - wave.t[i], h = HOTLIN[(wave.k[i] * 64) | 0], fl = Math.exp(-e * 5), k = clamp(e * 5); const up = 1 + fl * 2.2 + flood * 1.3;
        r = lerp(r, h[0], k) * up; gg = lerp(gg, h[1], k) * up; b = lerp(b, h[2], k) * up; a = Math.min(1, a * (1.6 + fl)); s *= 1.12 + fl * 0.8;
      }
      buf(S, p[0], p[1], s, r, gg, b, a);
    }
    S.flush('add');
  }

  // ---- hops between settled systems
  if (t > T0 - 0.2 && t < DARK) {
    S.layer((c) => {
      const q = [0, 0, 0], v = [0, 0, 0]; c.lineCap = 'round';
      for (const e of wave.edges) {
        if (t < e.a.t) continue; const k = ease.outCubic(clamp((t - e.a.t) / Math.max(0.16, e.b.t - e.a.t))); const age = t - e.b.t;
        proj(e.a.x, e.a.y, 0, q); proj(e.b.x, e.b.y, 0, v); const mx = (q[0] + v[0]) / 2 - (v[1] - q[1]) * e.bend, my = (q[1] + v[1]) / 2 + (v[0] - q[0]) * e.bend;
        const x1 = lerp(q[0], mx, k), y1 = lerp(q[1], my, k), ex = lerp(x1, lerp(mx, v[0], k), k), ey = lerp(y1, lerp(my, v[1], k), k);
        c.strokeStyle = css(ramp(HOT, e.k), 0.16 + 0.7 * Math.exp(-Math.max(0, age) * 2.4)); c.lineWidth = 1.2 + 1.8 * Math.exp(-Math.max(0, age) * 2.4);
        c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(x1, y1, ex, ey); c.stroke();
        if (age > 0) disc(c, v[0], v[1], 2.3 + 5 * Math.exp(-age * 5), ramp(HOT, e.k), 0.95);
      }
      proj(ORIGIN.x, ORIGIN.y, 0, q);
      disc(c, q[0], q[1], 8 * spring(t - T0 + 0.2, 2.4, 6), C.cream);
      for (const at of [T0, T0 + 0.5, T0 + 1, T0 + 1.5]) if (t > at) { const k = clamp((t - at) / 1.6); ring(c, q[0], q[1], 10 + 150 * ease.outCubic(k), 3 * (1 - k), C.marigold, 0.9 * (1 - k)); }
    }, 1, 1.5);
  }

  // ---- type. A soft floor keeps the figures readable over the disc.
  if (t > ZB - 1 && t < DARK) S.layer((c) => { const gr = c.createLinearGradient(0, 700, 0, 1080), a = 0.62 * seg(t, ZB - 1, ZB + 0.2) * (1 - flood * 0.5); gr.addColorStop(0, css(C.ink, 0)); gr.addColorStop(1, css(C.ink, a)); c.fillStyle = gr; c.fillRect(-50, 700, 2020, 440); });
  S.layer((c) => {
    if (t < ZA + 0.7) home(c, t);
    if (t >= ZA && t < ZB) { const x = seg(Math.floor(t * 30 + 1e-4) / 30, ZA, ZB - 0.04, (k) => 1 - (1 - k) ** 1.25); counter(c, 10 ** (11 * x), seg(t, ZA, ZA + 0.3)); }
    if (t >= ZB && t < AGE) counter(c, 1e11, 1 - seg(t, AGE - 0.26, AGE - 0.02, ease.inCubic));
    const L = { ...LABEL }, ly = 806;
    say(c, t, 'stars in our galaxy', NUM.x + 6, ly, { ...L, a: ZB - 0.6, b: AGE - 0.05 });
    bigNumber(c, t, '10,000,000,000', AGE - 0.02, T0 - 0.1); say(c, t, 'years old', NUM.x + 6, ly, { ...L, a: AGE + 0.05, b: T0 - 0.15 });
    if (t >= T0 && t < DARK) {
      say(c, t, 'years to cross it all at 1% of light speed', NUM.x + 6, ly, { ...L, a: T0 + 0.05, b: 60, color: C.cream, stagger: 0.012 });
      counter(c, 1e7 * seg(Math.floor(t * 30 + 1e-4) / 30, T0, T1, ease.inQuad), seg(t, T0, T0 + 0.3));
    }
  });

  // ---- our own star stays marigold through all of it
  if (t < DARK) {
    proj(SUN.x, SUN.y, 0, p); const big = 1 - seg(cam.L, -0.5, 3.4); const born = spring(t - BORN, 1.9, 5.2);
    const r = lerp(4.6, 21, big) * born * (1 + 0.16 * hit(t, 2.4, 5) + 0.05 * noise1(t * 11, 3) * (1 - seg(t, 1, 3)));
    const mk = lin(C.marigold); const vis = 1 - 0.75 * flood;
    if (t > BORN) { S.glow(p[0], p[1], r * 17, mk, 0.62 * vis); S.dot(p[0], p[1], r, [mk[0] * 1.35, mk[1] * 1.35, mk[2] * 1.35 + 0.05], vis); S.flush('add'); }
  }
  if (t < DARK) { S.post.exposure = 1 + 0.35 * flood + 0.16 * kick; S.post.split = 0.0012 + 0.006 * kick; S.post.bloom = 0.85 + 0.9 * flood; }
  else fermi(S, t, cam, proj);
}
// unchecked fast path for the 62k-star loop
function buf(S, x, y, r, R, G, B, a) {
  const s = S.S, i = S.n * 8, b = S.buf; b[i] = (x + S.shakeX) * s; b[i + 1] = (y + S.shakeY) * s; b[i + 2] = r * s; b[i + 3] = 1.2 * s; b[i + 4] = R; b[i + 5] = G; b[i + 6] = B; b[i + 7] = a; S.n++;
}

// ---- 0:30 - 0:40. The lights go out. We search, find nobody, and our star becomes the dot
// of the question mark, then stretches into the line the whole film is about.
const FAINT = (() => { const R = rng(91); return Array.from({ length: 340 }, () => [R() * 2000 - 40, R() * 1160 - 40, 0.8 + 1.6 * R() ** 4, 0.08 + 0.3 * R(), R()]); })();
function fermi(S, t, cam, proj) {
  const size = 214, o = { size, wght: 820, wdth: 110, dur: 0.8, stagger: 0.02, align: 'left', out: 0.5 }, tc = S.ctx;
  const w2 = layout(tc, 'everybody?', size, 820, 110, 0), x0 = 960 - w2.width / 2, y1 = 500, y2 = 716;
  const qx = x0 + (w2.xs[9] + w2.xs[10]) / 2 - 8, qy = y2 - 24, qr = 27;
  const p = proj(SUN.x, SUN.y, 0, [0, 0, 0]);
  const mid = seg(t, DARK + 0.5, DARK + 1.7, ease.ioCubic), go = seg(t, ASK - 0.75, ASK + 0.1, ease.ioExpo), drop = seg(t, DROP, DROP + 0.52, ease.ioCubic);
  const x = lerp(lerp(lerp(p[0], 960, mid), qx, go), 960, drop), y = lerp(lerp(lerp(p[1], 460, mid), qy, go), 540, drop) - Math.sin(Math.PI * drop) * 60;
  const r = lerp(lerp(lerp(5, 13, mid), qr, go), 15, drop) * (1 + 0.25 * hit(t, ASK + 1.02, 6));
  const stars = seg(t, DARK + 0.8, DARK + 2.6) * (1 - seg(t, ASK - 0.6, ASK + 0.2)), scan = [32.1, 33.0, 33.9];
  if (stars > 0) { for (const f of FAINT) { const d = Math.hypot(f[0] - 960, f[1] - 460); let e = 0; for (const at of scan) { const q = 1250 * seg(t, at, at + 2.4, ease.outQuad); e += Math.exp(-(((d - q) / 60) ** 2)) * clamp(1.5 - d / 900); } S.dot(f[0], f[1], f[2] * (1 + 0.5 * e), [0.72, 0.82, 1], stars * Math.min(1, f[3] + 0.5 * e)); } S.flush('add'); }
  S.layer((c) => {
    if (t > DARK + 0.1 && t < DARK + 1.7) { const k = clamp((t - DARK - 0.1) / 1.5); ring(c, p[0], p[1], 10 + 130 * ease.outCubic(k), 2.5 * (1 - k), C.marigold, 1 - k); }
    for (const at of scan) if (t > at && t < at + 2.4) { const k = (t - at) / 2.4; ring(c, 960, 460, 14 + 1236 * ease.outQuad(k), 3.5 * (1 - k) + 0.6, C.sky, 0.85 * (1 - k) ** 1.4 * (1 - go)); }
    bigNumber(c, t, '0', NOBODY, ASK - 0.45); say(c, t, 'visitors', NUM.x + 6, 806, { ...LABEL, a: NOBODY + 0.1, b: ASK - 0.5 });
    say(c, t, 'Where is', x0, y1, { ...o, a: ASK + 0.3, b: DROP + 0.2 });
    say(c, t, 'everybody', x0, y2, { ...o, a: ASK + 0.72, b: DROP + 0.2 });
    c.save(); c.beginPath(); c.rect(x0 + w2.xs[9] - 10, y2 - size, 400, size - 58); c.clip(); say(c, t, '?', x0 + w2.xs[9], y2, { ...o, a: ASK + 0.9, b: DROP + 0.2 }); c.restore();
    say(c, t, 'Enrico Fermi, 1950', x0 + 8, 806, { size: 42, align: 'left', color: C.sky, a: ASK + 1.0, b: DROP + 0.15, stagger: 0.01, dur: 0.5 });
    // the stretch
    const s = seg(t, STRETCH, END - 0.05, ease.ioExpo);
    if (s > 0) { const col = mix(C.marigold, C.vermillion, seg(t, STRETCH + 0.05, END - 0.1)); const half = 1000 * s, th = lerp(15, 4, seg(t, STRETCH, STRETCH + 0.4)); c.fillStyle = css(col); c.beginPath(); c.roundRect(960 - half - th, 540 - th, (half + th) * 2, th * 2, th); c.fill(); }
  });
  if (t < STRETCH + 0.2) { const m = lin(C.marigold); S.glow(x, y, r * 13, m, 0.6 * (1 - seg(t, STRETCH, STRETCH + 0.2))); S.dot(x, y, r, [m[0] * 1.2, m[1] * 1.2, m[2] * 1.2], 1 - seg(t, STRETCH + 0.06, STRETCH + 0.14)); S.flush('add'); }
  S.post.exposure = 1; S.post.bloom = 0.8;
}

const COSMOS = { BORN, PROOF, HELLO, HERE, ZA, ZB, AGE, T0, T1, DARK, NOBODY, ASK, DROP, STRETCH, END };
module.exports = { cosmos, wave, COSMOS };
