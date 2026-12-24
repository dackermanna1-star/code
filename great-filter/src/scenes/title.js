'use strict';
// 0:34 - 0:48. Rain against the line, a held breath, the drop, the title lock-up,
// and the line folding into nine steps.
const { createCanvas } = require('@napi-rs/canvas');
const { clamp, lerp, TAU, ease, seg, spring, hit, rng, noise1, C, lin, mix, css } = require('../lib');
const { say, font, layout, disc, ring } = require('../stage');

const CONFETTI = [C.cream, C.cream, C.marigold, C.rose, C.mint, C.sky, C.cobalt];
const CL = CONFETTI.map(lin);
const G = 1500, VH = 1500;

// ---- rain: every drop is a closed-form function of time, so any frame can be drawn alone
function makeRain(seed, beats, from, to, count, power, rMin, rMax) {
  const R = rng(seed), out = [];
  const add = (th, x, r) => { const sp = []; const n = 5 + ((r / 3) | 0); for (let i = 0; i < n; i++) sp.push([R.range(-1, 1) * 420, -R.range(120, 620), R.range(0.18, 0.42)]); out.push({ th, x, r, c: (R() * CL.length) | 0, sp, drift: R.range(-40, 40) }); };
  for (const [th, x, r] of beats) add(th, x, r);
  for (let i = 0; i < count; i++) add(lerp(from, to, R() ** power), R.range(-20, 1940), R.range(rMin, rMax) * (R() < 0.08 ? 2 : 1));
  return out.sort((a, b) => a.th - b.th);
}
const RAIN = makeRain(3, [[34, 960, 17], [34.5, 560, 14], [35, 1400, 14], [35.25, 1130, 11], [35.5, 300, 15], [35.75, 1690, 11], [36, 760, 15]], 35.4, 38.4, 1700, 0.42, 3, 8);
const POUR = makeRain(9, [], 40.6, 47, 3000, 1, 2.6, 6.5);

function drawRain(S, list, t, yL, k = 1) {
  for (const d of list) {
    const e = t - d.th; if (e < -1.2 || e > 0.7) continue;
    const col = CL[d.c];
    if (e < 0) { const y = yL + VH * e + 0.5 * G * e * e; const yy = e < -VH / G ? -100 : y; S.dot(d.x + d.drift * e, yy - d.r, d.r, col, k); }
    else for (const s of d.sp) { const a = 1 - e / 0.62; if (a <= 0) continue; S.dot(d.x + s[0] * e, Math.min(yL - 3, yL - d.r + s[1] * e + 0.5 * 1900 * e * e), d.r * s[2] * (0.4 + 0.6 * a), [col[0] * 1.4, col[1] * 1.4, col[2] * 1.4], a * k); }
  }
  S.flush('over');
}
// the line gives a little wherever it is struck
function wire(c, list, t, yL, th, amp, col) {
  const act = list.filter((d) => t > d.th && t < d.th + 0.8);
  c.strokeStyle = css(col); c.lineWidth = th; c.lineJoin = 'round'; c.beginPath();
  for (let x = -30; x <= 1950; x += 10) {
    let y = 0; for (const d of act) { const q = (x - d.x) / (50 + d.r * 7); if (q * q < 9) { const e = t - d.th; y += Math.exp(-q * q) * Math.exp(-e * 7) * Math.cos(e * 34) * d.r * 0.9; } }
    y = amp * 26 * Math.tanh(y / 26); x === -30 ? c.moveTo(x, yL + y) : c.lineTo(x, yL + y);
  }
  c.stroke();
}

// ---- kinetic words. Each is stretched to a box, and the box is what animates.
function slab(c, word, x, y, w, h, col, wdth = 118) {
  if (h <= 1 || w <= 1) return;
  const L = layout(c, word, 100, 900, wdth, -0.01); font(c, 100, 900, wdth);
  c.save(); c.translate(x, y); c.scale(w / L.width, h / 72.6); c.fillStyle = css(col); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  for (let i = 0; i < word.length; i++) c.fillText(word[i], L.xs[i], 72.6);
  c.restore();
}
const ROWS = [['THE', C.vermillion, C.cream], ['GREAT', C.marigold, C.ink], ['FILTER', C.cobalt, C.cream]];

function words(S, t) {
  const b = [38, 38.5, 39];
  S.bg(C.ink);
  S.layer((c) => {
    if (t < 39.5) {
      const i = t < 38.5 ? 0 : t < 39 ? 1 : 2, u = t - b[i], [w, bg, fg] = ROWS[i];
      if (i > 0) { const [pw, pb, pf] = ROWS[i - 1]; c.fillStyle = css(pb); c.fillRect(-60, -60, 2040, 1200); slab(c, pw, 70, 70, 1780, 940, pf); }
      const inn = i === 0 ? 1 : ease.outExpo(clamp(u / 0.22)), up = i % 2 === 0;
      c.save(); c.beginPath(); up ? c.rect(-60, 1140 - 1200 * inn, 2040, 1300) : c.rect(-60, -60, 2040, 1200 * inn); c.clip();
      c.fillStyle = css(bg); c.fillRect(-60, -60, 2040, 1200);
      const h = 940 * (0.12 + 0.88 * spring(u + 0.05, 2.0, 8)) * (1 - 0.05 * u);
      const ww = lerp(75, 125, ease.outExpo(clamp(u / 0.4)));
      slab(c, w, 70, up ? 1010 - h : 70, 1780, h, fg, ww); c.restore();
    } else {
      // three bands trading height on the eighth notes, then all of it folds into the line
      const pat = [[1, 1, 1], [3.4, 0.7, 0.7], [0.6, 3.6, 0.6], [0.6, 0.6, 3.6], [2.4, 0.5, 2.4], [0.5, 4, 0.5], [1, 1, 1]];
      const u = (t - 39.5) / 0.25, n = Math.min(pat.length - 1, Math.floor(u)), f = ease.outExpo(clamp((u - n) * 1.05));
      const prev = n === 0 ? [0.3, 0.3, 4] : pat[n - 1], v = pat[n].map((p, i) => lerp(prev[i], p, f)), sum = v[0] + v[1] + v[2];
      const fold = seg(t, 40.86, 41.2, ease.ioExpo), top = lerp(0, 330, fold), H = lerp(1080, 5, fold);
      let y = top; for (let i = 0; i < 3; i++) { const h = (v[i] / sum) * H, [w, bg, fg] = ROWS[i]; c.fillStyle = css(mix(bg, C.vermillion, fold)); c.fillRect(-60, y - (i === 0 && fold === 0 ? 60 : 0), 2040, h + (fold === 0 ? 61 : 0.6)); const m = Math.min(30, h * 0.12); if (fold < 0.95) slab(c, w, 44, y + m, 1832, h - 2 * m, fg); y += h; }
    }
  });
  const k = hit(t, 38, 5) + 0.7 * hit(t, 38.5, 6) + 0.7 * hit(t, 39, 6) + 0.6 * hit(t, 39.5, 6);
  S.post.bloom = 0; S.post.split = 0.0015 + 0.02 * k; S.post.vignette = 0.12; S.post.grain = 0.02;
}

// ---- the lock-up is assembled by the few drops that make it through
const LOCK = (() => {
  const cv = createCanvas(960, 540), c = cv.getContext('2d'); let L = layout(c, 'THE GREAT', 100, 900, 118, -0.01);
  const box = 1480, s1 = (100 * box) / L.width; L = layout(c, 'FILTER', 100, 900, 118, -0.01); const s2 = (100 * box) / L.width;
  const x = 960 - box / 2, y1 = 392 + s1 * 0.726, y2 = y1 + 40 + s2 * 0.726;
  const paint = (q) => { q.textAlign = 'left'; q.textBaseline = 'alphabetic'; for (const [w, s, y] of [['THE GREAT', s1, y1], ['FILTER', s2, y2]]) { const M = layout(q, w, s, 900, 118, -0.01); font(q, s, 900, 118); for (let i = 0; i < w.length; i++) q.fillText(w[i], x + M.xs[i], y); } };
  c.scale(0.5, 0.5); c.fillStyle = '#fff'; paint(c);
  const d = c.getImageData(0, 0, 960, 540).data, R = rng(12), pts = [];
  const step = 4.6; for (let yy = 0; yy < 540; yy += step) for (let xx = (yy / step) % 2 < 1 ? 0 : step / 2; xx < 960; xx += step) { const ix = xx | 0, iy = yy | 0; if (d[(iy * 960 + ix) * 4 + 3] > 128) pts.push({ x: xx * 2, y: yy * 2, sx: xx * 2 + R.gauss() * 260, th: 41.12 + 1.25 * R() ** 0.8, dur: R.range(0.45, 0.8), c: (R() * CL.length) | 0, r: R.range(3.5, 7), w: R.range(-60, 60) }); }
  return { paint, pts, y2 };
})();

const LINE_Y = 330;
function lockup(S, t) {
  const outro = seg(t, 45.35, 46, ease.inCubic);
  S.bg(mix(C.ink, '#141C52', 0.75 * seg(t, 41, 42.5) * (1 - outro)), C.ink, 960, 640, 1300);
  const lineY = lerp(LINE_Y, 540, seg(t, 45.5, 46.1, ease.ioCubic));
  drawRain(S, POUR, t, LINE_Y, 1 - seg(t, 45.0, 45.5));
  const solid = seg(t, 42.75, 43.05);
  if (solid < 1) {
    const cr = lin(C.cream);
    for (const p of LOCK.pts) {
      const e = t - p.th; if (e < -0.8) continue; const col = CL[p.c];
      if (e < 0) { S.dot(p.sx, LINE_Y + VH * e + 0.5 * G * e * e, p.r, col, 1); continue; }
      const k = clamp(e / p.dur), q = ease.outQuint(k), arc = Math.sin(Math.PI * k) * p.w; const m = clamp(k * 1.6 - 0.5), fl = 1 + 1.2 * Math.exp(-e * 6);
      S.dot(lerp(p.sx, p.x, q) + arc, lerp(LINE_Y, p.y, ease.outCubic(k)), lerp(p.r, 6.4, k), [lerp(col[0], cr[0], m) * fl, lerp(col[1], cr[1], m) * fl, lerp(col[2], cr[2], m) * fl], 1);
    }
    S.flush('over');
  }
  S.layer((c) => {
    if (solid > 0 && outro < 1) { c.save(); c.globalAlpha = solid * (1 - outro); c.translate(0, outro * 160); c.fillStyle = css(C.cream); LOCK.paint(c); c.restore(); }
    say(c, t, 'Robin Hanson, 1996', 960 - 736, LOCK.y2 + 78, { size: 42, align: 'left', color: C.sky, a: 43.4, b: 45.5 });
  });
  const cc = seg(t, 45.5, 46), half = lerp(1000, 700, seg(t, 45.5, 46.1, ease.ioCubic));
  S.layer((c) => { if (t < 45.4) wire(c, POUR, t, lineY, 5, 0.6, C.vermillion); else { c.fillStyle = css(mix(C.vermillion, C.cream, cc)); c.fillRect(960 - half, lineY - lerp(2.5, 1.5, cc), half * 2, lerp(5, 3, cc)); } }, 1, lerp(1.7, 1, cc));
  S.post.split = 0.0012 + 0.006 * hit(t, 42.8, 6); S.post.exposure = 1 + 0.25 * hit(t, 42.8, 5); S.post.bloom = 0.9;
}

function title(S, t) {
  if (t < 38) {
    // at 37.4 the music drops out and the rain hangs in the air
    const f = 37.4, tt = t < f ? t : f + (1 - Math.exp(-(t - f) * 9)) * 0.05 + (t - f) * 0.02;
    const heat = seg(t, 35, 37.5, ease.inQuad), hush = seg(t, f, f + 0.12);
    S.bg(mix(C.ink, '#3A0F1E', heat * 0.8), C.ink, 960, 540, lerp(900, 1300, heat));
    const z = 1 + 0.05 * heat + 0.16 * seg(t, f, 38, ease.inQuad), sh = 7 * heat * heat * (1 - hush);
    S.camera(noise1(t * 30, 3) * sh, noise1(t * 30, 4) * sh, z, 0.02 * seg(t, f, 38, ease.inQuad));
    drawRain(S, RAIN, tt, 538);
    S.layer((c) => {
      wire(c, RAIN, tt, 540, lerp(8, 6, heat), 1, C.vermillion);
    }, 1, 1.6 + 0.5 * heat);
    S.layer((c) => say(c, t, 'What if something stops them?', 960, 742, { size: 76, wght: 640, a: 35, b: 37.35, stagger: 0.022 }));
    S.post.bloom = 0.9 + 0.5 * heat; S.post.split = 0.0012 + 0.004 * heat * (1 - hush);
  } else if (t < 41.2) words(S, t);
  else if (t < 46) lockup(S, t);
  else nine(S, t);
}

// 0:46 - 0:48. Nine dots on a thread; the first one becomes the first sun.
function nine(S, t) {
  S.bg(mix(C.ink, C.night, seg(t, 46, 47.4)), C.ink, 960, 540, 1300);
  const go = seg(t, 47.4, 48, ease.ioQuint);
  S.layer((c) => {
    const x0 = 260, dx = 175, sc = lerp(1, 3.4, go), ox = lerp(0, 960 - 260, go), oy = lerp(0, -110, go);
    c.save(); c.globalAlpha = 1 - go; c.fillStyle = css(C.cream); c.fillRect(260 + ox - 0, 538.5 + oy, 1400 * sc, 3); c.restore();
    for (let i = 0; i < 9; i++) {
      const k = spring(t - 46.05 - i * 0.125, 2.4, 7), x = 260 + ox + i * dx * sc, r = 17 * k; if (k <= 0) continue;
      if (i === 0) { disc(c, x, 540 + oy, lerp(r, 120, go), C.marigold); continue; }
      disc(c, x, 540 + oy, r * lerp(1, 2, go), C.ink, 1 - go); ring(c, x, 540 + oy, r * lerp(1, 2, go), 3.5, C.cream, 1 - go);
    }
    say(c, t, 'Nine steps from dust to the stars.', 960, 760, { size: 76, wght: 640, a: 46.15, b: 47.75, stagger: 0.014, dur: 0.55, out: 0.35 });
  });
  S.post.bloom = 0.6; S.post.split = 0.0012;
}

module.exports = { title, CL, RAIN, LOCK };
