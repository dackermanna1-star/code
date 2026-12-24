'use strict';
// 0:40 - 0:57. Rain against the line, a held breath, the drop, the title lock-up,
// and the line folding into nine steps.
const { createCanvas } = require('@napi-rs/canvas');
const { clamp, lerp, TAU, ease, seg, spring, hit, rng, noise1, C, lin, mix, css } = require('../lib');
const { say, font, layout, disc, ring } = require('../stage');

const CONFETTI = [C.cream, C.cream, C.marigold, C.rose, C.mint, C.sky, C.cobalt];
const CL = CONFETTI.map(lin);
const G = 1500, VH = 1500;
const START = 40.4, FZ = 44.55, SL = 47.95; // rain; freeze; the slam (first strike of Mars)
const BEAT = [0, 0.48, 0.93, 1.37, 1.6, 1.81, 2.27]; // Holst's 5/4 figure, measured from the recording
const LK = SL + 2.72, SOLID = 51.76, NINE = 55.85, END = 57.25;

// ---- rain: every drop is a closed-form function of time, so any frame can be drawn alone
function makeRain(seed, beats, from, to, count, power, rMin, rMax) {
  const R = rng(seed), out = [];
  const add = (th, x, r) => { const sp = []; const n = 5 + ((r / 3) | 0); for (let i = 0; i < n; i++) sp.push([R.range(-1, 1) * 420, -R.range(120, 620), R.range(0.18, 0.42)]); out.push({ th, x, r, c: (R() * CL.length) | 0, sp, drift: R.range(-40, 40) }); };
  for (const [th, x, r] of beats) add(th, x, r);
  for (let i = 0; i < count; i++) add(lerp(from, to, R() ** power), R.range(-20, 1940), R.range(rMin, rMax) * (R() < 0.08 ? 2 : 1));
  return out.sort((a, b) => a.th - b.th);
}
const RAIN = makeRain(3, [[40.4, 960, 17], [40.95, 560, 14], [41.5, 1400, 14], [41.85, 1130, 11], [42.15, 300, 15], [42.4, 1690, 11], [42.65, 760, 15]], 42.0, FZ + 1, 1750, 0.42, 3, 8);
const POUR = makeRain(9, [], LK - 0.6, NINE + 1, 2900, 1, 2.6, 6.5);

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
  const b = BEAT.slice(0, 3).map((x) => SL + x);
  S.bg(C.ink);
  S.layer((c) => {
    if (t < SL + BEAT[3]) {
      const i = t < b[1] ? 0 : t < b[2] ? 1 : 2, u = t - b[i], [w, bg, fg] = ROWS[i];
      if (i > 0) { const [pw, pb, pf] = ROWS[i - 1]; c.fillStyle = css(pb); c.fillRect(-60, -60, 2040, 1200); slab(c, pw, 70, 70, 1780, 940, pf); }
      const inn = i === 0 ? 1 : ease.outExpo(clamp(u / 0.22)), up = i % 2 === 0;
      c.save(); c.beginPath(); up ? c.rect(-60, 1140 - 1200 * inn, 2040, 1300) : c.rect(-60, -60, 2040, 1200 * inn); c.clip();
      c.fillStyle = css(bg); c.fillRect(-60, -60, 2040, 1200);
      const h = 940 * (0.12 + 0.88 * spring(u + 0.05, 2.0, 8)) * (1 - 0.05 * u);
      const ww = lerp(75, 125, ease.outExpo(clamp(u / 0.4)));
      slab(c, w, 70, up ? 1010 - h : 70, 1780, h, fg, ww); c.restore();
    } else {
      // three bands trading height on the notes of the ostinato, then all of it folds into the line
      const pat = [[1, 1, 1], [3.4, 0.7, 0.7], [0.6, 3.6, 0.6], [0.8, 0.8, 2.6]], at = BEAT.slice(3).map((x) => SL + x);
      let n = 0; while (n < 3 && t >= at[n + 1]) n++; const f = ease.outExpo(clamp((t - at[n]) / 0.23));
      const prev = n === 0 ? [0.3, 0.3, 4] : pat[n - 1], v = pat[n].map((p, i) => lerp(prev[i], p, f)), sum = v[0] + v[1] + v[2];
      const fold = seg(t, LK - 0.32, LK, ease.ioExpo), top = lerp(0, 330, fold), H = lerp(1080, 5, fold);
      let y = top; for (let i = 0; i < 3; i++) { const h = (v[i] / sum) * H, [w, bg, fg] = ROWS[i]; c.fillStyle = css(mix(bg, C.vermillion, fold)); c.fillRect(-60, y - (i === 0 && fold === 0 ? 60 : 0), 2040, h + (fold === 0 ? 61 : 0.6)); const m = Math.min(30, h * 0.12); if (fold < 0.95) slab(c, w, 44, y + m, 1832, h - 2 * m, fg); y += h; }
    }
  });
  const k = hit(t, SL, 5) + 0.7 * hit(t, b[1], 6) + 0.7 * hit(t, b[2], 6) + 0.6 * hit(t, SL + BEAT[3], 6);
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
  const step = 4.6; for (let yy = 0; yy < 540; yy += step) for (let xx = (yy / step) % 2 < 1 ? 0 : step / 2; xx < 960; xx += step) { const ix = xx | 0, iy = yy | 0; if (d[(iy * 960 + ix) * 4 + 3] > 128) pts.push({ x: xx * 2, y: yy * 2, sx: xx * 2 + R.gauss() * 260, th: LK - 0.08 + 0.72 * R() ** 0.8, dur: R.range(0.34, 0.58), c: (R() * CL.length) | 0, r: R.range(3.5, 7), w: R.range(-60, 60) }); }
  return { paint, pts, y2 };
})();

const LINE_Y = 330;
function lockup(S, t) {
  const outro = seg(t, NINE - 0.6, NINE, ease.inCubic);
  S.bg(mix(C.ink, '#141C52', 0.75 * seg(t, LK - 0.2, SOLID) * (1 - outro)), C.ink, 960, 640, 1300);
  const lineY = lerp(LINE_Y, 540, seg(t, NINE - 0.5, NINE + 0.05, ease.ioCubic));
  drawRain(S, POUR, t, LINE_Y, 1 - seg(t, NINE - 1, NINE - 0.5));
  const solid = seg(t, SOLID - 0.05, SOLID + 0.2);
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
    say(c, t, 'Robin Hanson, 1996', 960 - 736, LOCK.y2 + 78, { size: 42, align: 'left', color: C.sky, a: 54.05, b: NINE - 0.45, dur: 0.55 });
  });
  const cc = seg(t, NINE - 0.5, NINE), half = lerp(1000, 700, seg(t, NINE - 0.5, NINE + 0.05, ease.ioCubic));
  S.layer((c) => { if (t < NINE - 0.6) wire(c, POUR, t, lineY, 5, 0.6, C.vermillion); else { c.fillStyle = css(mix(C.vermillion, C.cream, cc)); c.fillRect(960 - half, lineY - lerp(2.5, 1.5, cc), half * 2, lerp(5, 3, cc)); } }, 1, lerp(1.7, 1, cc));
  S.post.split = 0.0012 + 0.006 * hit(t, SOLID, 6); S.post.exposure = 1 + 0.25 * hit(t, SOLID, 5); S.post.bloom = 0.9;
}

function title(S, t) {
  if (t < SL) {
    // at FZ the music drops out and the rain hangs in the air while the thing gets its name
    const tt = t < FZ ? t : FZ + (1 - Math.exp(-(t - FZ) * 9)) * 0.05 + (t - FZ) * 0.012;
    const heat = seg(t, 41.4, FZ + 0.05, ease.inQuad), hush = seg(t, FZ, FZ + 0.12), hang = seg(t, FZ, SL, ease.ioCubic);
    S.bg(mix(C.ink, '#3A0F1E', heat * 0.8), C.ink, 960, 540, lerp(900, 1300, heat));
    const z = 1 + 0.05 * heat + 0.3 * hang, sh = 7 * heat * heat * (1 - hush);
    S.camera(noise1(t * 30, 3) * sh, noise1(t * 30, 4) * sh, z, 0.045 * hang);
    drawRain(S, RAIN, tt, 538);
    S.layer((c) => { wire(c, RAIN, tt, 540, lerp(8, 6, heat), 1, C.vermillion); }, 1, 1.6 + 0.5 * heat + 0.9 * seg(t, 46.4, 47.3));
    S.post.bloom = 0.9 + 0.5 * heat; S.post.split = 0.0012 + 0.004 * heat * (1 - hush);
  } else if (t < LK) words(S, t);
  else if (t < NINE) lockup(S, t);
  else nine(S, t);
}

// Nine dots on a thread; the first one becomes the first sun.
function nine(S, t) {
  S.bg(mix(C.ink, C.night, seg(t, NINE, NINE + 1)), C.ink, 960, 540, 1300);
  const go = seg(t, END - 0.52, END, ease.ioQuint);
  S.layer((c) => {
    const x0 = 260, dx = 175, sc = lerp(1, 3.4, go), ox = lerp(0, 960 - 260, go), oy = lerp(0, -110, go);
    c.save(); c.globalAlpha = 1 - go; c.fillStyle = css(C.cream); c.fillRect(x0 + ox, 538.5 + oy, 1400 * sc, 3); c.restore();
    for (let i = 0; i < 9; i++) {
      const k = spring(t - beadAt(i), 2.6, 8), x = x0 + ox + i * dx * sc, r = 17 * k; if (k <= 0) continue;
      if (i === 0) { disc(c, x, 540 + oy, lerp(r, 120, go), C.marigold); continue; }
      disc(c, x, 540 + oy, r * lerp(1, 2, go), C.ink, 1 - go); ring(c, x, 540 + oy, r * lerp(1, 2, go), 3.5, C.cream, 1 - go);
    }
  });
  S.post.bloom = 0.6; S.post.split = 0.0012;
}
const beadAt = (i) => NINE + 0.02 + i * 0.1;

const TITLE = { START, FZ, SL, LK, SOLID, NINE, END, beats: BEAT.map((x) => SL + x), beads: Array.from({ length: 9 }, (_, i) => beadAt(i)) };
module.exports = { title, CL, RAIN, LOCK, TITLE };
