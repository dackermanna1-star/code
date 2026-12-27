// Every texture in the world is painted here at start-up: no image files, one 256x256 array.
import { L, NL } from './layers.js';
const S = 256;
function rng(s) { return () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d); s = Math.imul(s ^ s >>> 12, 0x297a2d39); s ^= s >>> 15; return (s >>> 0) / 4294967296; }; }
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
class P {                                             // little painter, y up, wraps at the edges
  constructor(buf, seed) { this.d = buf; this.r = rng(seed * 7919 + 13); }
  px(x, y, c, a = 1, k = 1) { x &= 255; y &= 255; const o = (y * S + x) * 4, d = this.d; d[o] = clamp(d[o] * (1 - k) + c[0] * k); d[o + 1] = clamp(d[o + 1] * (1 - k) + c[1] * k); d[o + 2] = clamp(d[o + 2] * (1 - k) + c[2] * k); d[o + 3] = clamp(d[o + 3] * (1 - k) + a * 255 * k); }
  rect(x, y, w, h, c, a = 1, j = 0, k = 1) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let q = 0; q < h; q++) for (let p = 0; p < w; p++) { const n = j ? 1 + (this.r() - .5) * j : 1; this.px(x + p, y + q, [c[0] * n, c[1] * n, c[2] * n], a, k); } }
  fill(c, a = 1, j = 0) { this.rect(0, 0, S, S, c, a, j); }
  noise(amt, sc = 16, oct = 3) { const d = this.d, n = fbm(this.r, sc, oct); for (let i = 0; i < S * S; i++) { const m = 1 + (n[i] - .5) * amt; d[i * 4] = clamp(d[i * 4] * m); d[i * 4 + 1] = clamp(d[i * 4 + 1] * m); d[i * 4 + 2] = clamp(d[i * 4 + 2] * m); } return n; }
  disc(x, y, r, c, a = 1, k = 1, j = 0) { for (let q = -Math.ceil(r); q <= r; q++) for (let p = -Math.ceil(r); p <= r; p++) if (p * p + q * q <= r * r) { const n = j ? 1 + (this.r() - .5) * j : 1; this.px(Math.round(x + p), Math.round(y + q), [c[0] * n, c[1] * n, c[2] * n], a, k); } }
  line(x0, y0, x1, y1, w, c, a = 1, k = 1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) this.disc(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w, c, a, k); }
}
function fbm(r, sc, oct) {                            // tileable value noise 0..1
  const o = new Float32Array(S * S); let amp = 1, tot = 0;
  for (let q = 0; q < oct; q++) {
    const n = sc << q, g = new Float32Array(n * n); for (let i = 0; i < n * n; i++) g[i] = r();
    for (let y = 0; y < S; y++) { const fy = y / S * n, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty); for (let x = 0; x < S; x++) { const fx = x / S * n, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; o[y * S + x] += amp * ((g[y0 * n + x0] * (1 - sx) + g[y0 * n + x1] * sx) * (1 - sy) + (g[y1 * n + x0] * (1 - sx) + g[y1 * n + x1] * sx) * sy); } }
    tot += amp; amp *= .5;
  }
  for (let i = 0; i < o.length; i++) o[i] /= tot; return o;
}
const W = [255, 255, 255], FR = [226, 224, 216], GL = [46, 56, 66], ST = [206, 196, 178];
function bricks(p, rows, cols, mortar = [205, 198, 188], ma = .62, j = .22, lo = .80) {
  p.fill(mortar, ma, .06); const bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = (lo + p.r() * j) * 255, w = 1 + (p.r() - .5) * .06; p.rect(c * bw + (r & 1) * bw / 2 + .6, r * bh + .5, bw - 1.2, bh - 1, [v * w, v, v / w], 1, .10); }
}
const shopwin = (p, f, warm) => { p.fill([112, 114, 116], .5); for (let a = 0; a < 2; a++) { const x0 = a * 128 + 8; for (let y = 6; y < 250; y++) { const v = 30 + y * .07; p.rect(a * 128 + 5, y, 118, 1, [v + warm * 10, v + 2 + warm * 3, v + 5 - warm * 4], .16); } f(a, x0); for (let k = 0; k < 2; k++) if (p.r() < .75) p.rect(x0 + 8 + p.r() * 70, 60 + p.r() * 100, 12 + p.r() * 14, 14 + p.r() * 12, [[196, 60, 52], [232, 206, 96], [236, 234, 226], [54, 100, 160]][p.r() * 4 | 0], .5, .04); for (let t = 0; t < 240; t++) for (const o of [30, 38, 74]) { const x = o + t * .28; if (x < 116) p.px(a * 128 + 5 + x | 0, 6 + t, [150, 160, 170], .2, .12); } } p.rect(0, 0, S, 5, [90, 92, 94], .5); };
const hbrick = p => { p.fill([226, 224, 222], 1, .10); for (let y = 0; y < S; y += 6) for (let x = 0; x < S; x += 13) if (p.r() < .5) p.rect(x + (y / 6 & 1) * 6, y, 13, 5, [205 + p.r() * 45, 205 + p.r() * 40, 205 + p.r() * 40], 1, .05); for (let y = 5; y < S; y += 6) p.rect(0, y, S, 1, [214, 208, 202], .8); };
// one window drawn into a facade cell: x,y,w,h in cell units 0..1
function win(p, x, y, w, h, o = {}) {
  const X = x * S, Y = y * S, WW = w * S, H = h * S, f = o.f ?? 3, fc = o.fc || FR;
  if (o.sur) p.rect(X - 6, Y - 4, WW + 12, H + 10, o.sur, o.sa ?? .5, .06);
  if (o.lin) p.rect(X - 5, Y + H, WW + 10, o.lin, o.lc || ST, o.la ?? .5, .06);
  if (o.arch) for (let q = -WW / 2; q <= WW / 2; q++) { const t = Math.sqrt(Math.max(0, 1 - (q / (WW / 2)) ** 2)) * o.arch; p.rect(X + WW / 2 + q, Y + H, 1, t + 8, o.lc || [150, 146, 142], .9, .1); p.rect(X + WW / 2 + q, Y + H, 1, t, GL, 0, .1); }
  p.rect(X, Y, WW, H, [60, 56, 52], .5); p.rect(X + 1, Y, WW - 2, H - 3, fc, .5, .04);
  const nx = o.nx || 1, ny = o.ny || 2, cw = (WW - 2 - f) / nx, ch = (H - 3 - f) / ny;
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) glass(p, X + 1 + f + a * cw, Y + f + b * ch, cw - f, ch - f, o);
  if (o.sill !== 0) p.rect(X - 5, Y - 6, WW + 10, 6, o.sc || ST, .5, .06);
}
function glass(p, x, y, w, h, o = {}) {
  for (let q = 0; q < h; q++) for (let i = 0; i < w; i++) { const t = q / h, s = .75 + .45 * t + ((i + q * .6) % 60 < 9 ? .12 : 0); p.px(Math.round(x + i), Math.round(y + q), [GL[0] * s, GL[1] * s, GL[2] * s], 0); }
  const b = o.blind ?? p.r(); if (b > .55 && o.blind !== 0) { const d = h * (b - .3); for (let q = 0; q < d; q++) p.rect(x, y + h - q - 1, w, 1, q % 4 < 3 ? [150, 146, 134] : [112, 108, 98], .12); }
}
// lettering is drawn on a canvas and copied in; own colour (alpha .5) unless a coverage function is given
function canvas(p, draw, al) { const cv = new OffscreenCanvas(S, S), g = cv.getContext('2d', { willReadFrequently: true }); draw(g); const d = g.getImageData(0, 0, S, S).data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (y * S + x) * 4, o = ((255 - y) * S + x) * 4; p.d[o] = d[a]; p.d[o + 1] = d[a + 1]; p.d[o + 2] = d[a + 2]; p.d[o + 3] = al ? d[a + 3] : 128; } }
function signs(g) {                                   // 12 plates, 64 x 85 px each
  const RD = '#c0202a', GR = '#0c6b3e', T = (t, x, y, s, c, w = 60, b = 800) => { g.fillStyle = c; g.font = `${b} ${s}px "Arial Narrow", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, w); };
  for (let k = 0; k < 12; k++) {
    const x = (k & 3) * 64, y = Math.floor((k >> 2) * 85.33), c = x + 32; g.fillStyle = '#f4f4f0'; g.fillRect(x, y, 64, 86); const frame = col => { g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, 60, 81); }, ar = (col, yy) => { g.fillStyle = col; g.fillRect(x + 14, yy - 1.5, 36, 3); g.beginPath(); g.moveTo(x + 6, yy); g.lineTo(x + 16, yy - 6); g.lineTo(x + 16, yy + 6); g.moveTo(x + 58, yy); g.lineTo(x + 48, yy - 6); g.lineTo(x + 48, yy + 6); g.fill(); };
    if (k < 4) { frame(RD); T('NO', c, y + 11, 13, RD); T('PARKING', c, y + 23, 13, RD); g.strokeStyle = RD; g.lineWidth = 3; g.beginPath(); g.arc(x + 17, y + 43, 11, 0, 6.3); g.moveTo(x + 9, y + 35); g.lineTo(x + 25, y + 51); g.stroke(); T('P', x + 17, y + 43, 15, '#222'); const d = [['MON', 'THURS', '9:30-11AM'], ['TUES', 'FRI', '11:30AM-1PM'], ['WED', '', '8:30-10AM'], ['TUES', 'FRI', 'MIDNIGHT-3AM']][k]; T(d[0], x + 44, y + 37, 11, RD, 32); T(d[1], x + 44, y + 49, 11, RD, 32); T(d[2], c, y + 63, 10, RD, 56); ar(RD, y + 75); }
    else if (k === 4 || k === 10) { frame(RD); g.fillStyle = RD; g.fillRect(x + 4, y + 4, 56, 36); T('NO', c, y + 14, 14, '#fff', 52); T('STANDING', c, y + 29, 14, '#fff', 52); T(k === 4 ? 'ANYTIME' : 'SCHOOL DAYS', c, y + 52, 12, RD, 54); if (k === 10) T('7AM-4PM', c, y + 63, 10, RD, 50); ar(RD, y + 74); }
    else if (k === 5) { frame(RD); T('NO', c, y + 14, 16, RD); T('PARKING', c, y + 32, 15, RD, 54); T('ANYTIME', c, y + 52, 13, RD, 54); ar(RD, y + 72); }
    else if (k === 6) { frame(RD); g.fillStyle = '#1d4fa0'; g.fillRect(x + 6, y + 6, 52, 30); g.fillStyle = '#fff'; g.fillRect(x + 12, y + 12, 28, 15); g.fillStyle = '#1d4fa0'; for (let q = 0; q < 4; q++) g.fillRect(x + 14 + q * 6.5, y + 14, 5, 5); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 18, y + 28, 3, 0, 7); g.arc(x + 34, y + 28, 3, 0, 7); g.arc(x + 50, y + 23, 5, 0, 7); g.fill(); T('BUS STOP', c, y + 45, 12, RD, 54); T('NO STANDING', c, y + 58, 10, RD, 54); ar(RD, y + 73); }
    else if (k === 7) { frame(GR); T('2', x + 17, y + 17, 26, GR); T('HOUR', x + 43, y + 13, 11, GR, 32); T('METERED', x + 41, y + 25, 9, GR, 34); T('PARKING', c, y + 40, 13, GR, 54); T('9AM-7PM', c, y + 53, 11, GR, 54); T('EXCEPT SUNDAY', c, y + 63, 8, GR, 54); ar(GR, y + 75); }
    else if (k === 8) { g.fillStyle = GR; g.fillRect(x, y, 64, 86); T('PAY BY', c, y + 16, 13, '#fff'); T('PHONE', c, y + 30, 14, '#fff'); T('ZONE', c, y + 47, 10, '#fff'); g.fillStyle = '#fff'; g.fillRect(x + 7, y + 55, 50, 20); T('302417', c, y + 66, 15, '#111', 46); }
    else if (k === 9) { frame(RD); T('NO STANDING', c, y + 12, 11, RD, 54); T('EXCEPT', c, y + 23, 9, RD); T('TRUCKS', c, y + 35, 13, RD, 54); T('LOADING &', c, y + 46, 9, RD, 54); T('UNLOADING', c, y + 55, 9, RD, 54); T('8AM-6PM', c, y + 65, 10, RD, 54); ar(RD, y + 76); }
    else { g.fillStyle = '#123f8c'; g.fillRect(x, y, 64, 86); T('BUS', c, y + 14, 14, '#fff'); g.fillStyle = '#fff'; g.fillRect(x + 6, y + 26, 52, 22); T('B41', c, y + 38, 20, '#123f8c'); T('LOCAL', c, y + 60, 11, '#fff'); T('Limited stops', c, y + 73, 8, '#fff', 54, 600); }
  }
}
const R = {
  psign: p => canvas(p, signs), busonly: p => { p.fill([236, 236, 230], 0); canvas(p, g => { g.fillStyle = '#eeeee6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 88px Arial, sans-serif'; g.save(); g.translate(128, 190); g.scale(1.15, 1.3); g.fillText('BUS', 0, 4, 214); g.restore(); g.save(); g.translate(128, 66); g.scale(1.05, 1.3); g.fillText('ONLY', 0, 4, 232); g.restore(); }, 1); for (let i = 0; i < S * S; i++) { p.d[i * 4] = 236; p.d[i * 4 + 1] = 236; p.d[i * 4 + 2] = 228; } worn(p, .08); },
  lid: p => { p.fill([120, 116, 112], 0); p.disc(128, 128, 126, [120, 116, 112], 1, 1, .1); p.disc(128, 128, 116, [168, 162, 156], 1, 1, .1); for (let a = 0; a < 6; a++) for (let r = 26; r < 112; r += 15) { const n = Math.round(r / 3.2); for (let k = 0; k < n; k++) { const t = (k + (a & 1) * .5) / n * 6.283; p.disc(128 + Math.cos(t) * r, 128 + Math.sin(t) * r, 4.2, [112, 108, 104], 1); } } p.disc(128, 128, 16, [120, 116, 110], 1); },
  humpmark: p => { p.fill([236, 236, 230], 0); for (let y = 0; y < 150; y++) { const w = (150 - y) / 150 * 92; p.rect(128 - w / 2, 20 + y, w, 1, [236, 236, 230], 1); } worn(p, .22); },
  plain: p => { p.fill([250, 250, 250], 1, .03); p.noise(.08, 8, 3); },
  brick: p => { bricks(p, 24, 8); p.noise(.22, 4, 4); },
  brick2: p => { bricks(p, 24, 8, [168, 160, 150], .8, .34, .66); p.noise(.34, 3, 4); },
  stone: p => { p.fill([238, 236, 232], 1, .08); p.noise(.2, 6, 4); for (let r = 0; r < 4; r++) { p.rect(0, r * 64, S, 2, [150, 146, 140], 1); for (let c = 0; c < 2; c++) p.rect(c * 128 + (r & 1) * 64, r * 64, 2, 64, [160, 156, 150], 1); } },
  clap: p => { p.fill([244, 244, 242], 1, .03); for (let y = 0; y < S; y += 32) { p.rect(0, y, S, 3, [132, 132, 130], 1); p.rect(0, y + 3, S, 3, [205, 205, 203], 1); } p.noise(.1, 5, 3); },
  shingle: p => { p.fill([180, 178, 176], 1, .12); for (let y = 0; y < S; y += 16) { p.rect(0, y, S, 2, [92, 90, 88], 1); for (let x = 0; x < S; x += 26) { const v = 150 + p.r() * 90; p.rect(x + (y / 16 & 1) * 13, y + 2, 25, 14, [v, v, v], 1, .12); } } p.noise(.2, 4, 3); },
  tar: p => { p.fill([224, 222, 218], 1, .10); p.noise(.34, 3, 5); for (let k = 0; k < 9; k++) p.rect(p.r() * S, p.r() * S, 14 + p.r() * 50, 10 + p.r() * 30, [150 + p.r() * 90, 150 + p.r() * 90, 150 + p.r() * 90], 1, .08, .45); for (let y = 0; y < S; y += 32) p.rect(0, y, S, 1, [140, 138, 134], 1); },
  stucco: p => { p.fill([240, 238, 234], 1, .07); p.noise(.24, 3, 5); for (let k = 0; k < 7; k++) { let x = p.r() * S, y = S * p.r(); for (let q = 0; q < 60; q++) { p.px(x | 0, y | 0, [150, 146, 140], 1, .6); x += (p.r() - .5) * 2; y--; } } },
  metal: p => { for (let y = 0; y < S; y++) { const v = 200 + 45 * Math.sin(y / S * Math.PI * 2 * 12); p.rect(0, y, S, 1, [v, v, v], 1, .04); } p.noise(.12, 4, 3); },
  asphalt: p => { p.fill([98, 98, 100], .5, .22); p.noise(.24, 3, 5); for (let k = 0; k < 7; k++) p.rect(p.r() * S, p.r() * S, 20 + p.r() * 70, 14 + p.r() * 34, p.r() < .6 ? [74, 74, 77] : [116, 115, 114], .5, .2, .6); for (let k = 0; k < 8; k++) { let x = p.r() * S, y = p.r() * S, a = p.r() * 6.3; for (let q = 0; q < 120; q++) { p.px(x | 0, y | 0, [56, 56, 58], .5, .85); a += (p.r() - .5) * .6; x += Math.cos(a); y += Math.sin(a); } } for (let k = 0; k < 5; k++) p.disc(p.r() * S, p.r() * S, 2 + p.r() * 5, [52, 52, 54], .5, .5); },
  walk: p => { p.fill([174, 169, 160], .5, .08); const F = 128; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const v = .9 + p.r() * .17; p.rect(a * F, b * F, F, F, [174 * v, 169 * v, 160 * v], .5, .08); } p.noise(.18, 5, 4); for (let a = 0; a < 2; a++) { p.rect(a * F, 0, 2, S, [112, 108, 102], .5); p.rect(0, a * F, S, 2, [112, 108, 102], .5); } for (let k = 0; k < 46; k++) p.disc(p.r() * S, p.r() * S, .8 + p.r() * 1.7, [92, 88, 84], .5, .7); let x = 40, y = 128; for (let q = 0; q < 110; q++) { p.px(x | 0, y | 0, [104, 100, 96], .5); x += (p.r() - .3) * 1.7; y++; } },
  grass: p => { p.fill([226, 230, 214], 1, .30); const n = p.noise(.4, 6, 4); for (let k = 0; k < 2400; k++) { const v = 170 + p.r() * 85; p.rect(p.r() * S, p.r() * S, 1, 3, [v, v, v * .86], 1); } },
  sand: p => { p.fill([246, 242, 236], 1, .08); p.noise(.16, 10, 3); for (let k = 0; k < 240; k++) p.disc(p.r() * S, p.r() * S, 1 + p.r() * 3, [212, 206, 196], 1, .4); },
  gravel: p => { p.fill([150, 144, 138], 1, .5); for (let k = 0; k < 1700; k++) { const v = 140 + p.r() * 115; p.disc(p.r() * S, p.r() * S, 1.2 + p.r() * 1.8, [v, v * .97, v * .93], 1); } },
  plank: p => { for (let k = 0; k < 16; k++) { const v = 200 + p.r() * 52; p.rect(0, k * 16, S, 16, [v, v * .985, v * .96], 1, .06); p.rect(0, k * 16, S, 2, [92, 86, 78], 1); const e = p.r() * S; p.rect(e, k * 16, 2, 16, [110, 102, 92], 1); p.disc(e + 5, k * 16 + 8, 1, [90, 84, 78]); p.disc(e - 4, k * 16 + 8, 1, [90, 84, 78]); } p.noise(.2, 4, 4); },
  concrete: p => { p.fill([236, 234, 230], 1, .06); p.noise(.24, 3, 5); p.rect(0, 0, S, 2, [150, 148, 144]); p.rect(0, 0, 2, S, [150, 148, 144]); },
  cmu: p => { p.fill([200, 198, 194], 1, .08); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { const v = 218 + p.r() * 34; p.rect(c * 64 + (r & 1) * 32 + 1, r * 32 + 1, 62, 30, [v, v, v], 1, .06); } p.noise(.16, 4, 4); },
  glasswall: p => { p.fill([190, 192, 194], .5); for (let a = 0; a < 2; a++) { glass(p, a * 128 + 4, 60, 120, 192, { blind: p.r() * .8 }); p.rect(a * 128 + 4, 4, 120, 52, [120, 132, 140], 1, .04); } },
  bark: p => { p.fill([206, 200, 190], 1, .2); for (let k = 0; k < 90; k++) p.rect(p.r() * S, p.r() * S, 2 + p.r() * 4, 20 + p.r() * 60, [120, 112, 100], 1, .2, .7); p.noise(.3, 5, 3); },
  steel: p => { p.fill([236, 238, 236], 1, .06); const n = p.noise(.26, 5, 4), m = fbm(p.r, 7, 4); for (let i = 0; i < S * S; i++) if (m[i] > .66) p.px(i % S, i / S | 0, m[i] > .69 ? [122, 74, 48] : [186, 170, 150], .5, .85); for (const x of [10, 118, 138, 246]) for (let y = 12; y < S; y += 21) { p.disc(x, y - 1, 5, [150, 150, 148], 1, .8); p.disc(x, y, 4, [252, 254, 252], 1); } p.rect(127, 0, 2, S, [140, 140, 138]); },
  ac: p => { p.fill([214, 212, 204], .5, .04); p.rect(14, 26, 228, 200, [150, 148, 142], .5); for (let y = 34; y < 220; y += 12) p.rect(20, y, 216, 7, [96, 94, 90], .5); p.rect(120, 26, 8, 200, [190, 188, 180], .5); },
  door: p => { p.fill([236, 234, 230], 1, .05); p.rect(0, 0, S, 6, [120, 118, 114]); for (const x of [26, 140]) { p.rect(x, 20, 90, 82, [170, 168, 164], 1); p.rect(x + 6, 26, 78, 70, [222, 220, 216], 1); glass(p, x, 124, 90, 116, { blind: 0 }); } p.disc(128, 112, 6, [212, 178, 96], .5); },
  doorglass: p => { p.fill([128, 130, 132], .5, .05); glass(p, 22, 40, 212, 196, { blind: 0 }); p.rect(196, 90, 8, 60, [214, 214, 210], .5); p.rect(60, 150, 60, 44, [208, 60, 50], .5); p.rect(66, 164, 48, 12, [246, 240, 230], .5); },
  // shop windows seen from the street: dim interior with shelving, a cafe, and a plain display window
  storeglass: p => shopwin(p, (a, x0) => { for (let r = 0; r < 4; r++) { p.rect(x0, 14 + r * 40, 112, 3, [112, 108, 100], .3, .05); for (let x = 2; x < 108;) { const w = 6 + p.r() * 9, h = 13 + p.r() * 17, v = 62 + p.r() * 62, k = p.r(); p.rect(x0 + x, 17 + r * 40, w, h, k < .2 ? [v * 1.35, v * .72, v * .62] : k < .36 ? [v * .7, v * 1.05, v * .8] : k < .5 ? [v * .72, v * .85, v * 1.25] : [v * 1.05, v, v * .9], .3, .08); x += w + 1 + (p.r() < .12 ? 8 : 0); } } }, .5),
  store2: p => shopwin(p, (a, x0) => { p.rect(x0, 12, 112, 70, [58, 46, 38], .3, .08); for (let k = 0; k < 3; k++) { const x = x0 + 14 + k * 36; p.rect(x, 52, 22, 4, [150, 116, 80], .35); p.rect(x + 9, 14, 3, 38, [70, 58, 48], .3); p.rect(x - 7, 30, 5, 40, [88, 62, 44], .3); } for (let k = 0; k < 4; k++) { const x = x0 + 12 + k * 28, y = 196 + p.r() * 14; p.line(x, y, x, 246, .6, [40, 38, 36], .3); p.disc(x, y, 5, [255, 214, 150], .45); } p.rect(x0 + 70, 96, 34, 44, [214, 208, 192], .42, .03); for (let r = 0; r < 6; r++) p.rect(x0 + 74, 102 + r * 6, 18 + p.r() * 8, 2, [90, 84, 78], .42); }, .8),
  store3: p => shopwin(p, (a, x0) => { p.rect(x0, 12, 112, 34, [148, 142, 132], .4, .05); p.rect(x0, 46, 112, 3, [196, 190, 180], .4); if (a) for (const x of [26, 62, 90]) { const c = [[150, 60, 62], [64, 76, 110], [190, 178, 150]][p.r() * 3 | 0]; p.rect(x0 + x - 8, 96, 16, 44, c, .35, .1); p.rect(x0 + x - 6, 50, 5, 46, [52, 52, 58], .35); p.rect(x0 + x + 1, 50, 5, 46, [52, 52, 58], .35); p.disc(x0 + x, 150, 6, [196, 176, 158], .35); } else { p.rect(x0 + 16, 86, 80, 66, [226, 222, 210], .45, .03); p.rect(x0 + 16, 130, 80, 22, [186, 60, 52], .45, .03); for (let r = 0; r < 4; r++) p.rect(x0 + 24, 94 + r * 8, 40 + p.r() * 24, 3, [96, 92, 88], .45); } }, .3),
  gate: p => { for (let y = 0; y < S; y++) { const t = y % 16, v = t < 2 ? 116 : t < 6 ? 236 : 200; p.rect(0, y, S, 1, [v, v, v], 1, .05); } const cs = [[212, 60, 70], [50, 110, 190], [30, 30, 34], [240, 240, 236], [70, 160, 90], [230, 170, 40]]; for (let g = 0; g < 3; g++) { const c = cs[p.r() * 6 | 0]; let x = 20 + p.r() * 60 + g * 60, y = 70 + p.r() * 90, a = p.r() * 6; for (let q = 0; q < 46; q++) { const nx = x + Math.cos(a) * 5, ny = y + Math.sin(a) * 6; p.line(x, y, nx, ny, 2.4, c, .5, .9); x = nx; y = ny; a += (p.r() - .42) * 1.8; } } },
  pool: p => { p.fill([140, 210, 222], .5); const n = fbm(p.r, 10, 3); for (let i = 0; i < S * S; i++) if (Math.abs(n[i] - .5) < .03) p.px(i % S, i / S | 0, [206, 240, 244], .5, .7); },
  hedge: p => { p.fill([120, 128, 100], 1, .4); for (let k = 0; k < 2600; k++) { const v = 120 + p.r() * 135; p.disc(p.r() * S, p.r() * S, 1.5 + p.r() * 2.5, [v * .92, v, v * .7], 1); } },
  stained: p => { p.fill([70, 66, 62], .5); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const c = [[130, 40, 50], [40, 60, 130], [150, 120, 50], [40, 100, 70], [90, 100, 120]][p.r() * 5 | 0]; p.rect(x * 32 + 2, y * 16 + 2, 28, 13, c, .1, .2); } },
  cobble: p => { p.fill([96, 92, 88], .5, .1); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { const v = 112 + p.r() * 52; p.rect(c * 32 + (r & 1) * 16 + 1, r * 16 + 1, 29, 14, [v, v * .97, v * .93], .5, .12); } },
  carside: p => p.fill([250, 250, 250], 1, .01), carglass: p => { p.fill([40, 46, 52], 0); for (let y = 0; y < S; y++) p.rect(0, y, S, 1, [34 + y * .16, 40 + y * .2, 46 + y * .24], 0); },
  carfront: p => { p.fill([250, 250, 250], 1); p.rect(44, 60, 168, 50, [40, 42, 44], .5); for (let y = 66; y < 106; y += 9) p.rect(48, y, 160, 3, [150, 152, 154], .5); for (const x of [6, 206]) { p.rect(x, 78, 42, 40, [236, 238, 232], .5); p.rect(x + 6, 84, 30, 28, [255, 255, 246], .5); } p.rect(0, 0, S, 34, [52, 54, 56], .5); p.rect(92, 34, 72, 24, [240, 214, 120], .5); },
  // window units for the close-up buildings
  win_dh: p => { p.fill([228, 226, 220], .5, .03); glass(p, 18, 16, 220, 108, { blind: 0 }); glass(p, 14, 138, 228, 106, { blind: .5 }); p.rect(10, 124, 236, 5, [150, 148, 142], .5); },
  win_blind: p => { p.fill([222, 220, 214], .5, .03); glass(p, 18, 16, 220, 108, { blind: .62 }); glass(p, 14, 138, 228, 106, { blind: 1.28 }); p.rect(10, 124, 236, 5, [150, 148, 142], .5); },
  win_curtain: p => { p.fill([224, 222, 216], .5, .03); glass(p, 18, 16, 220, 108, { blind: 0 }); glass(p, 14, 138, 228, 106, { blind: 0 }); for (const s of [0, 1]) for (let x = 0; x < 66; x++) { const v = 176 + 40 * Math.sin(x * .6); for (let y = 18; y < 242; y++) if (y < 124 || y > 138) p.px(s ? 238 - x : 18 + x, y, [v, v * .96, v * .88], .14); } p.rect(10, 124, 236, 5, [150, 148, 142], .5); },
  win_loft: p => { p.fill([78, 80, 80], .5); for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { glass(p, 5 + a * 42, 5 + b * 42, 37, 37, { blind: 0 }); if (p.r() < .12) p.rect(5 + a * 42, 5 + b * 42, 37, 37, [140, 146, 142], .3); } },
  win_modern: p => { p.fill([62, 64, 66], .5); glass(p, 10, 10, 150, 236, { blind: .5 }); glass(p, 170, 10, 76, 236, { blind: .9 }); },
  win_dark: p => { p.fill([52, 48, 44], .5); glass(p, 16, 14, 224, 110, { blind: 0 }); glass(p, 12, 136, 232, 108, { blind: .75 }); },
  win_small: p => { p.fill([216, 214, 208], .5); glass(p, 16, 16, 106, 224, { blind: .6 }); glass(p, 134, 16, 106, 224, { blind: .9 }); },
  // facade cells: one bay by one storey
  f_brick: p => { hbrick(p); win(p, .24, .20, .52, .60, { lin: 16 }); },
  f_brown: p => { p.fill([236, 234, 230], 1, .06); p.noise(.14, 5, 3); win(p, .26, .16, .48, .66, { sur: [206, 202, 196], sa: 1, lin: 14, lc: [190, 186, 180], la: 1, sc: [196, 192, 186], fc: [70, 58, 50] }); },
  f_tene: p => { hbrick(p); win(p, .25, .20, .50, .54, { arch: 14, lc: [226, 214, 196] }); p.rect(0, 246, S, 6, [214, 204, 188], .5, .05); },
  f_apt: p => { hbrick(p); win(p, .16, .24, .68, .52, { nx: 2, lin: 0 }); p.rect(150, 62, 44, 28, [206, 204, 196], .5); p.rect(154, 66, 36, 20, [120, 118, 112], .5); },
  f_nycha: p => { hbrick(p); win(p, .22, .26, .56, .46, { nx: 2, sc: [190, 184, 176] }); },
  f_siding: p => { p.fill([246, 246, 244], 1, .02); for (let y = 0; y < S; y += 11) p.rect(0, y, S, 2, [176, 176, 174], 1); win(p, .27, .22, .46, .56, { sur: [244, 242, 236], sill: 0 }); },
  f_loft: p => { hbrick(p); win(p, .10, .16, .80, .68, { nx: 5, ny: 4, f: 2, fc: [84, 86, 86], lin: 12 }); },
  f_modern: p => { p.fill([240, 240, 238], 1, .03); p.rect(0, 0, S, 3, [150, 150, 148], 1); p.rect(0, 0, 3, S, [160, 160, 158], 1); win(p, .12, .10, .76, .78, { nx: 2, ny: 1, fc: [66, 68, 70], sill: 0 }); },
  f_store: p => { p.fill([190, 186, 178], 1, .05); p.rect(0, 178, S, 62, [244, 242, 238], 1, .03); p.rect(24, 200, 200, 20, [250, 250, 246], .5); p.rect(8, 12, 240, 158, [90, 92, 94], .5); glass(p, 14, 18, 140, 146, { blind: 0 }); glass(p, 170, 18, 70, 146, { blind: 0 }); for (let x = 18; x < 150; x += 22) p.rect(x, 24, 16, 30 + p.r() * 50, [90 + p.r() * 120, 80 + p.r() * 90, 70 + p.r() * 80], .25, .1, .6); },
  f_garage: p => { hbrick(p); p.rect(24, 0, 208, 190, [186, 186, 182], .5); for (let y = 0; y < 190; y += 10) p.rect(24, y, 208, 3, [136, 136, 132], .5); },
  f_base: p => { p.fill([222, 220, 216], 1, .06); for (let y = 0; y < S; y += 42) p.rect(0, y, S, 3, [160, 156, 150], 1); win(p, .26, .22, .48, .56, { lin: 10 }); },
  f_church: p => { hbrick(p); win(p, .36, .10, .28, .54, { arch: 48, fc: [80, 76, 70], sc: [196, 188, 172] }); },
  f_side: p => { hbrick(p); win(p, .34, .26, .32, .48, { lin: 8 }); },
  f_ware: p => { hbrick(p); win(p, .22, .40, .56, .36, { nx: 5, ny: 3, f: 2, fc: [96, 98, 96] }); },
  f_glass: p => { p.fill([150, 156, 160], .5); for (let a = 0; a < 3; a++) glass(p, a * 85 + 3, 48, 80, 204, { blind: p.r() * .9 }); p.rect(0, 0, S, 46, [214, 220, 224], 1, .03); },
  f_school: p => { hbrick(p); win(p, .08, .20, .84, .60, { nx: 4, lin: 14 }); },
  f_blank: p => { hbrick(p); p.noise(.2, 3, 4); },
  subway: p => { p.fill([36, 38, 40], .5, .05); for (let k = 0; k < 9; k++) { const v = 150 - k * 14; p.rect(6, k * 28, 244, 28, [v, v * .98, v * .95], .5, .08); p.rect(6, k * 28, 244, 5, [v * .5, v * .5, v * .5], .5); p.rect(6, k * 28 + 5, 244, 3, [214 - k * 16, 184 - k * 14, 60], .5); } },
  rooftop: p => { p.fill([236, 234, 232], 1, .06); p.noise(.3, 4, 4); }, litstrip: p => p.fill([255, 255, 255], 1), rubber: p => p.fill([36, 36, 38], .5, .1),
  // cut-outs
  ties: p => { p.fill([92, 84, 76], 0); for (let k = 0; k < 8; k++) { const v = .8 + p.r() * .35; p.rect(0, k * 32 + 4, S, 17, [150 * v, 140 * v, 130 * v], 1, .16); } p.rect(8, 0, 8, S, [150, 142, 132], 1); p.rect(240, 0, 8, S, [150, 142, 132], 1); },
  grating: p => { p.fill([150, 150, 150], 0); for (let x = 0; x < S; x += 16) p.rect(x, 0, 6, S, [230, 230, 230], 1); for (let y = 0; y < S; y += 64) p.rect(0, y, S, 8, [230, 230, 230], 1); },
  bars: p => { p.fill([200, 200, 200], 0); for (let x = 4; x < S; x += 32) p.rect(x, 0, 7, S, [236, 236, 236], 1); p.rect(0, 0, S, 14, [236, 236, 236], 1); p.rect(0, 226, S, 30, [250, 250, 250], 1); },
  chain: p => { p.fill([190, 192, 194], 0); for (let k = -S; k < S; k += 32) { p.line(k, 0, k + S, S, 1.6, [226, 228, 230]); p.line(k + S, 0, k, S, 1.6, [226, 228, 230]); } p.rect(0, 246, S, 10, [236, 238, 240], 1); },
  leafA: p => leaves(p, 150, 15, .62, 0), leafB: p => leaves(p, 330, 9, .42, 1), leafD: p => leaves(p, 190, 13, .5, 2),
  leafC: p => { p.fill([96, 108, 88], 0); for (let k = 0; k < 46; k++) { const a = p.r() * 6.3, r = Math.sqrt(p.r()) * 84, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, b = Math.atan2(y - 128, x - 128) + (p.r() - .5) * 1.4, l = 20 + p.r() * 24, v = .55 + p.r() * .45; for (let t = 0; t < l; t += 1.6) { const X = x + Math.cos(b) * t, Y = y + Math.sin(b) * t; for (const s of [1, -1]) { const e = b + s * (.9 - t / l * .4), q = 8 - t / l * 4; p.line(X, Y, X + Math.cos(e) * q, Y + Math.sin(e) * q, .7, [200 * v, 236 * v, 200 * v]); } } } },
  dash: p => { p.fill([240, 240, 234], 0); p.rect(0, 0, S, 86, [240, 240, 234], 1, .05); worn(p, .2); }, dyel: p => { p.fill([232, 184, 44], 0); p.rect(0, 0, 90, S, [232, 184, 44], 1, .06); p.rect(166, 0, 90, S, [232, 184, 44], 1, .06); worn(p, .26); },
  zebra: p => { p.fill([236, 236, 230], 0); p.rect(0, 0, 124, S, [236, 236, 230], 1, .05); worn(p, .34); }, xline: p => { p.fill([236, 236, 230], 0); p.rect(0, 0, S, 26, [236, 236, 230], 1, .05); p.rect(0, 230, S, 26, [236, 236, 230], 1, .05); worn(p, .3); },
  arrowS: p => arrow(p, 0), arrowR: p => arrow(p, 1), arrowL: p => arrow(p, -1),
  ventgrate: p => { p.fill([70, 70, 72], 1, .1); for (let x = 0; x < S; x += 16) p.rect(x, 0, 6, S, [104, 102, 98], 1); for (let y = 0; y < S; y += 64) p.rect(0, y, S, 6, [96, 94, 90], 1); },
  wheel: p => { p.fill([30, 30, 32], 0); p.disc(128, 128, 126, [34, 34, 36], 1); p.disc(128, 128, 78, [176, 178, 180], 1); for (let k = 0; k < 5; k++) { const a = k * 1.2566; p.disc(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46, 16, [58, 58, 60], 1); } p.disc(128, 128, 14, [120, 122, 124], 1); },
  bikecut: p => { p.fill([220, 220, 220], 0); for (const x of [62, 194]) { for (let a = 0; a < 6.3; a += .02) p.disc(x + Math.cos(a) * 54, 64 + Math.sin(a) * 54, 4, [40, 40, 42]); } const c = [236, 236, 236]; p.line(62, 64, 104, 140, 5, c); p.line(104, 140, 172, 144, 5, c); p.line(172, 144, 194, 64, 5, c); p.line(104, 140, 128, 66, 5, c); p.line(128, 66, 172, 144, 5, c); p.line(62, 64, 128, 66, 5, c); p.line(104, 140, 98, 168, 5, [40, 40, 42]); p.line(80, 170, 116, 170, 7, [40, 40, 42]); p.line(172, 144, 166, 182, 5, [40, 40, 42]); p.line(150, 188, 186, 184, 5, [40, 40, 42]); },
  picket: p => { p.fill([240, 240, 238], 0); for (let x = 0; x < S; x += 32) p.rect(x + 3, 0, 22, 236, [246, 246, 242], 1, .04); p.rect(0, 60, S, 18, [220, 220, 216], 1); p.rect(0, 170, S, 18, [220, 220, 216], 1); },
  razor: p => { p.fill([200, 202, 204], 0); for (let k = 0; k < 9; k++) for (let a = 0; a < 6.3; a += .05) p.disc(k * 32 + Math.cos(a) * 40, 100 + Math.sin(a) * 80, 1.4, [222, 224, 226]); },
  solidpaint: p => { p.fill([240, 240, 234], 1, .05); worn(p, .18); },
  branch: p => { p.fill([110, 100, 90], 0); const g = (x, y, a, l, w) => { if (l < 9) return; const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; p.line(x, y, nx, ny, w, [150, 140, 128]); g(nx, ny, a + .25 + p.r() * .4, l * .74, w * .66); g(nx, ny, a - .25 - p.r() * .4, l * .74, w * .66); }; g(128, 2, 1.57, 66, 4.5); },
  people: p => { p.fill([200, 200, 200], 1); },
};
function worn(p, t) { const n = fbm(p.r, 9, 4), d = p.d; for (let i = 0; i < S * S; i++) if (n[i] < t + .12) d[i * 4 + 3] = Math.min(d[i * 4 + 3], n[i] < t ? 0 : 255); }
function arrow(p, t) { p.fill([240, 240, 234], 0); const c = [240, 240, 234]; p.rect(114, 10, 28, t ? 120 : 160, c, 1); if (!t) for (let y = 0; y < 80; y++) p.rect(128 - (80 - y) * .7, 166 + y, (80 - y) * 1.4, 1, c, 1); else { p.rect(t > 0 ? 114 : 70, 120, 72, 28, c, 1); for (let x = 0; x < 70; x++) p.rect(t > 0 ? 180 + x : 76 - x, 134 - (70 - x) * .7, 1, (70 - x) * 1.4, c, 1); } worn(p, .22); }
// a spray of separate leaves on twigs, open at the rim so that light comes through
function leaves(p, n, len, wd, kind) {
  p.fill([104, 112, 86], 0); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + p.r() * .5, l = 70 + p.r() * 38; p.line(128, 128, 128 + Math.cos(a) * l, 128 + Math.sin(a) * l, 1.1, [110, 94, 76]); }
  const Q = []; for (let k = 0; k < n; k++) Q.push([p.r() * 6.283, Math.pow(p.r(), .58), p.r(), p.r()]); Q.sort((a, b) => a[2] - b[2]);
  for (const [a, rr, z, t] of Q) { const r = rr * 108, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, b = a + (t - .5) * 2.4, c = Math.cos(b), s = Math.sin(b), l = len * (.75 + t * .5), v = (.42 + z * .46 + p.r() * .14) * 255, u = v * (.86 + t * .2); for (let i = -l; i <= l; i += .8) { const e = i / l, w = kind === 0 ? l * wd * Math.sqrt(Math.max(0, 1 - e * e)) * (.74 + .34 * Math.abs(Math.cos(e * 7))) : kind === 1 ? l * wd * Math.sqrt(Math.max(0, 1 - e * e)) : l * wd * Math.pow(Math.max(0, 1 - e * e), .7) * (1 + .35 * e); for (let j = -w; j <= w; j += .8) { const m = Math.abs(j) < .8 ? 1.12 : j > 0 ? 1 : .86; p.px(Math.round(x + c * i - s * j), Math.round(y + s * i + c * j), [u * m, v * m, v * m * .74], 1); } } }
}
function leaf(p, n, r0, r1) { p.fill([110, 118, 96], 0); for (let k = 0; k < n; k++) { const a = p.r() * 6.3, r = Math.pow(p.r(), .62) * 114, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * .94, rr = r0 + p.r() * (r1 - r0), v = (116 + (y / S) * 84 + p.r() * 56); p.disc(x, y, rr, [v * .96, v, v * .84], 1, 1, .12); } }
export function paint() {                             // returns one Uint8Array holding all layers
  const out = new Uint8Array(S * S * 4 * NL);
  for (const n in L) if (n !== 'CUT') { const k = L[n]; (R[n] || R.plain)(new P(out.subarray(k * S * S * 4, (k + 1) * S * S * 4), k + 1)); }
  return out;
}
// Relief and sheen per surface: [normal strength, roughness, roughness swing, metalness, invert]
const MAT = { plain: [.5, .62, .1, 0], brick: [2.6, .86, .1, 0], brick2: [2.8, .9, .1, 0], stone: [2, .8, .1, 0], clap: [3, .7, .1, 0], shingle: [2.6, .92, .05, 0], tar: [1.6, .93, .05, 0], stucco: [1.6, .92, .05, 0], metal: [1.8, .38, .15, .7], asphalt: [2.2, .86, .1, 0], walk: [1.7, .84, .08, 0], grass: [1.6, .95, .03, 0], sand: [1.2, .96, .02, 0], gravel: [3, .95, .03, 0], plank: [2.4, .82, .1, 0], concrete: [1.4, .86, .08, 0], cmu: [2.2, .9, .05, 0], bark: [2.6, .95, .03, 0], steel: [2.2, .52, .3, .15], cobble: [3.4, .72, .15, 0], carside: [0, .1, 0, 0], carfront: [.8, .2, .2, 0], gate: [2.2, .42, .15, .5], hedge: [3, .95, 0, 0], door: [1.6, .5, .1, 0], ac: [1.6, .55, .1, .2], rubber: [.8, .85, .1, 0], pool: [1, .1, .1, 0], train: [1, .3, .1, .6] };
export function relief(src) {                         // xy normal, z roughness, w metalness, from the painted height
  const out = new Uint8Array(S * S * 4 * NL), H = new Float32Array(S * S); for (const n in L) { if (n === 'CUT') continue; const k = L[n], b = k * S * S * 4, facade = n.startsWith('f_') || n.startsWith('win') || n.startsWith('store'), [st, r, rv, m] = MAT[n] || (facade ? [1.5, .82, .1, 0] : k >= L.CUT ? [0, .8, 0, 0] : [1, .75, .1, 0]);
    for (let i = 0; i < S * S; i++) { const o = b + i * 4; H[i] = (src[o] * .3 + src[o + 1] * .6 + src[o + 2] * .1) / 255; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, o = b + i * 4, l = H[y * S + (x + 255 & 255)], R_ = H[y * S + (x + 1 & 255)], d = H[(y + 255 & 255) * S + x], u = H[(y + 1 & 255) * S + x], gl = src[o + 3] < 90 && k < L.CUT; let nx = gl ? 0 : (l - R_) * st, ny = gl ? 0 : (d - u) * st; const q = Math.hypot(nx, ny, 1); out[o] = 127.5 + nx / q * 127; out[o + 1] = 127.5 + ny / q * 127; out[o + 2] = clamp((gl ? .05 : r - (H[i] - .6) * rv) * 255); out[o + 3] = gl ? 0 : m * 255; } }
  return out;
}
// tileable noise for weathering, clouds and water: broad fbm, grain, ridges, second grain
export function noiseMap() { const o = new Uint8Array(S * S * 4), r = rng(4711), a = fbm(r, 4, 6), g = fbm(r, 32, 3), c = fbm(r, 5, 5), e = fbm(r, 24, 4); const nrm = f => { let lo = 1, hi = 0; for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; } return v => (v - lo) / (hi - lo) * 255; }, A = nrm(a), G = nrm(g), C = nrm(c), E = nrm(e); for (let i = 0; i < S * S; i++) { o[i * 4] = A(a[i]); o[i * 4 + 1] = G(g[i]); o[i * 4 + 2] = C(c[i]); o[i * 4 + 3] = E(e[i]); } return o; }
export const TS = S;
