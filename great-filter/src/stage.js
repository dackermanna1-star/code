'use strict';
// The stage: one canvas for vectors, one particle buffer, one native float compositor.
// All scene coordinates are in a virtual 1920x1080 frame, whatever the output size.
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const native = require('../native/compositor.node');
const { lin, css, clamp, lerp, seg, ease, C } = require('./lib');

GlobalFonts.registerFromPath(path.join(__dirname, '../fonts/MonaSans.woff2'), 'Mona');

const MAX = 160000;

class Stage {
  constructor(scale = 1) {
    this.S = scale; this.W = Math.round(1920 * scale); this.H = Math.round(1080 * scale);
    native.init(this.W, this.H);
    this.canvas = createCanvas(this.W, this.H); this.ctx = this.canvas.getContext('2d');
    this.buf = new Float32Array(MAX * 8); this.n = 0;
    this.shakeX = 0; this.shakeY = 0; this.zoom = 1; this.roll = 0;
    this.out = Buffer.alloc(this.W * this.H * 3);
    this.post = {}; this.resetPost();
  }
  resetPost() { this.post = { bloom: 0.9, threshold: 0.92, split: 0.0012, vignette: 0.3, grain: 0.016, exposure: 1, fade: 1 }; }
  camera(x = 0, y = 0, zoom = 1, roll = 0) { this.shakeX = x; this.shakeY = y; this.zoom = zoom; this.roll = roll; }

  bg(inner, outer = inner, cx = 960, cy = 540, radius = 1250, curve = 1) {
    const a = lin(inner), b = lin(outer), s = this.S;
    native.clear(a[0], a[1], a[2], b[0], b[1], b[2], cx * s, cy * s, radius * s, curve);
  }

  // draw vectors, then composite them; gain > 1 makes the layer emissive
  layer(fn, opacity = 1, gain = 1) {
    if (opacity <= 0.001) return;
    const c = this.ctx, s = this.S;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.W, this.H);
    c.save();
    c.translate((960 + this.shakeX) * s, (540 + this.shakeY) * s); c.rotate(this.roll); c.scale(s * this.zoom, s * this.zoom); c.translate(-960, -540);
    fn(c);
    c.restore();
    native.over(this.canvas.data(), opacity, gain);
  }

  // queue one particle; colour is linear rgb so values above 1 glow
  dot(x, y, r, col, a = 1, soft = 1.2) {
    if (a <= 0.001 || this.n >= MAX) return;
    if (this.zoom !== 1 || this.roll !== 0) { const dx = (x - 960) * this.zoom, dy = (y - 540) * this.zoom, co = Math.cos(this.roll), si = Math.sin(this.roll); x = 960 + dx * co - dy * si; y = 540 + dx * si + dy * co; r *= this.zoom; }
    const s = this.S, i = this.n * 8, b = this.buf;
    x = (x + this.shakeX) * s; y = (y + this.shakeY) * s; r *= s; const so = soft < 0 ? -1 : soft * s;
    if (x + r + so < 0 || y + r + so < 0 || x - r - so > this.W || y - r - so > this.H) return;
    b[i] = x; b[i + 1] = y; b[i + 2] = r; b[i + 3] = so; b[i + 4] = col[0]; b[i + 5] = col[1]; b[i + 6] = col[2]; b[i + 7] = a;
    this.n++;
  }
  flush(mode = 'add') { if (this.n) native.splat(this.buf, this.n, mode === 'add' ? 0 : 1); this.n = 0; }
  glow(x, y, r, col, a) { this.dot(x, y, r, col, a, -1); }

  // render one output frame: `draw(t)` is called once per sub-frame
  frame(draw, t, fps, sub, shutter, seed) {
    for (let i = 0; i < sub; i++) {
      this.n = 0; this.camera(); this.resetPost();
      draw(t + ((i + 0.5) / sub) * (shutter / fps)); // opens forward, so no sample crosses a cut
      native.accum(1 / sub, i === 0 ? 1 : 0);
    }
    const p = this.post;
    native.finish(this.out, p.bloom, p.threshold, p.split, p.vignette, p.grain, p.exposure, seed, p.fade);
    return this.out;
  }
}

// ---------------------------------------------------------------- type
const font = (c, size, wght = 600, wdth = 112) => { c.font = `${Math.round(wght / 100) * 100} ${size}px Mona`; c.fontVariationSettings = `"wdth" ${wdth.toFixed(2)}, "wght" ${wght.toFixed(1)}`; };

const layoutCache = new Map();
function layout(c, str, size, wght, wdth, track) {
  const key = `${str}|${size}|${wght}|${wdth}|${track}`; let L = layoutCache.get(key);
  if (!L) {
    font(c, 100, wght, wdth); const k = size / 100; const xs = [];
    // letters are drawn one by one, so kerning has to be folded into each position
    for (let i = 0; i < str.length; i++) xs.push((c.measureText(str.slice(0, i + 1)).width - c.measureText(str[i]).width) * k + i * track * size);
    xs.push(c.measureText(str).width * k + str.length * track * size);
    L = { xs, width: xs[str.length] - track * size }; if (layoutCache.size > 4000) layoutCache.clear(); layoutCache.set(key, L);
  }
  return L;
}
const textWidth = (c, str, size, wght = 600, wdth = 112, track = 0) => layout(c, str, size, wght, wdth, track).width;

// Per-letter type. `a`..`b` is the time the line is on screen; letters rise out of a
// baseline mask on the way in and lift away on the way out.
function say(c, t, str, x, y, o = {}) {
  const { size = 46, wght = 560, wdth = 108, track = 0, color = C.cream, align = 'center', a = 0, b = 1e9, stagger = 0.018, dur = 0.7, out = 0.45, rise = 0.9, alpha = 1, mask = true } = o;
  if (t < a || t > b + 0.02) return;
  const L = layout(c, str, size, wght, wdth, track);
  const x0 = x - (align === 'center' ? L.width / 2 : align === 'right' ? L.width : 0);
  c.save(); font(c, size, wght, wdth); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = typeof color === 'string' && color[0] === 'r' ? color : css(color);
  const settled = t > a + dur + stagger * str.length && t < b - out - 0.01;
  if (settled) { c.globalAlpha = alpha; for (let i = 0; i < str.length; i++) c.fillText(str[i], x0 + L.xs[i], y); c.restore(); return; }
  if (mask) { c.beginPath(); c.rect(x0 - size, y - size * 0.98, L.width + size * 2, size * 1.3); c.clip(); }
  const n = str.length;
  for (let i = 0; i < n; i++) {
    if (str[i] === ' ') continue;
    const k = ease.outExpo(clamp((t - a - i * stagger) / dur)); const q = ease.inCubic(clamp((t - (b - out) - (i / n) * 0.12) / (out - 0.12)));
    if (k <= 0 || q >= 1) continue;
    c.globalAlpha = alpha * clamp(k * 1.6) * (1 - q);
    c.fillText(str[i], x0 + L.xs[i], y + (1 - k) * size * rise - q * size * 0.7);
  }
  c.restore();
}

// Odometer. `v(place)` style rolling digits in fixed cells with thousands commas.
function odometer(c, value, x, y, o = {}) {
  const { size = 180, wght = 900, wdth = 112, color = C.cream, digits = 12, align = 'center', roll = null, cell = 0.76, alpha = 1, lead = 1 } = o;
  const w = size * cell, cw = size * 0.3; let total = 0; const groups = Math.floor((digits - 1) / 3); total = digits * w + groups * cw;
  let px = x - (align === 'center' ? total / 2 : align === 'right' ? total : 0);
  c.save(); font(c, size, wght, wdth); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = css(color); c.globalAlpha = alpha;
  c.beginPath(); c.rect(px - size, y - size * 0.86, total + size * 2, size * 1.06); c.clip();
  for (let d = digits - 1; d >= 0; d--) {
    const p = roll ? roll(d) : Math.floor(value / 10 ** d); const pos = p; const k = Math.floor(pos), f = pos - k;
    const top = digits - 1 - d; const la = clamp(lead * digits - top);
    if (la > 0) {
      c.globalAlpha = alpha * la;
      if (f < 0.001) c.fillText(String(((k % 10) + 10) % 10), px + w / 2, y);
      else { c.fillText(String(((k % 10) + 10) % 10), px + w / 2, y - f * size); c.fillText(String((((k + 1) % 10) + 10) % 10), px + w / 2, y + (1 - f) * size); }
    }
    px += w; if (d % 3 === 0 && d > 0) { c.globalAlpha = alpha * la; c.fillText(',', px + cw * 0.42, y); px += cw; }
  }
  c.restore(); return total;
}

const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); };
const disc = (c, x, y, r, col, a = 1) => { if (r <= 0) return; c.fillStyle = css(col, a); circle(c, x, y, r); c.fill(); };
const ring = (c, x, y, r, w, col, a = 1) => { if (r <= 0 || a <= 0) return; c.strokeStyle = css(col, a); c.lineWidth = w; circle(c, x, y, r); c.stroke(); };
const line = (c, x0, y0, x1, y1, w, col, a = 1) => { c.strokeStyle = css(col, a); c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };

module.exports = { Stage, font, say, odometer, layout, textWidth, circle, disc, ring, line };
