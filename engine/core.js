// Core: palette, maths, and type whose outlines can be stretched, warped and projected point by point.
const W = 1920, H = 1080, TAU = Math.PI * 2;
const C = { ink: '#0b1a1c', deep: '#0f3a3d', teal: '#1d6a6c', green: '#1c7047', sage: '#86ad7c', cream: '#fbeecb', gold: '#e2ac45',
  orange: '#fb7414', salmon: '#ff9277', red: '#d8202b', sky: '#a3d9d4', brown: '#5d3a2c', skin: '#8b5b46', hair: '#231b1f', white: '#fffaf0' };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k;
const inv = (a, b, x) => clamp((x - a) / (b - a)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const outExpo = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - 2 ** (-10 * x), outCubic = x => 1 - (1 - clamp(x)) ** 3, inCubic = x => clamp(x) ** 3;
const inOut = x => { x = clamp(x); return x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const outBack = (x, s = 1.9) => { x = clamp(x); return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2; };
const spring = (t, f = 3, d = 6) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(TAU * f * t);
const decay = (t, r = 8) => t < 0 ? 0 : Math.exp(-r * t);
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const noise = x => { const i = Math.floor(x), f = x - i; return lerp(rnd(i), rnd(i + 1), f * f * (3 - 2 * f)) * 2 - 1; };
const pick = (a, i) => a[((i % a.length) + a.length) % a.length];
const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };

// ---------- type ----------
const CAP = FONTS.any.cap, gcache = new Map();
function glyph(font, ch, wd = .5, wg = 1) {
  const F = FONTS[font].g, g = F[ch] || F['?'];
  if (font === 'script') return { ops: g[0], w: g[1][0], p: g[2][0] };
  wd = Math.round(clamp(wd) * 100) / 100; wg = Math.round(clamp(wg) * 20) / 20;
  const key = ch + wd + '_' + wg; let r = gcache.get(key); if (r) return r;
  const s = wd * 2, i = s >= 1 ? 1 : 0, f = s - i, m = k => (j => lerp(lerp(g[k][i][j], g[k][i + 1][j], f), lerp(g[k][3 + i][j], g[k][4 + i][j], f), wg));
  const pts = m(2), n = g[2][0].length, p = new Float32Array(n); for (let j = 0; j < n; j++) p[j] = pts(j);
  r = { ops: g[0], p, w: lerp(lerp(g[1][i], g[1][i + 1], f), lerp(g[1][3 + i], g[1][4 + i], f), wg) };
  if (gcache.size > 9000) gcache.clear(); gcache.set(key, r); return r;
}
/** Lay out one line. Returns glyphs in px with the baseline at y=0, plus total width and cap height. */
function lay(text, { size = 100, wd = .5, wg = 1, track = -.01, font = 'any', wds } = {}) {
  let x = 0; const k = size / 1000, gl = [];
  [...text].forEach((ch, i) => { const g = glyph(font, ch, wds ? wds(i, text.length) : wd, wg); gl.push({ ch, i, x, w: g.w * k, g, k }); x += g.w * k + track * size; });
  return { gl, w: x - track * size, cap: (font === 'any' ? CAP : 700) * k, size };
}
/** Trace a glyph; f maps (x,y)->[x,y] and may be non-linear (segments are subdivided for it). */
function trace(c, g, k, ox, oy, sx = 1, f = null, sub = 5) {
  if (f) { const f0 = f; f = (x, y) => { const q = f0(x, y); return [q[0], q[1]]; }; }
  const p = g.p; let j = 0, lx = 0, ly = 0, sX = 0, sY = 0;
  const X = () => ox + p[j++] * k * sx, Y = () => oy + p[j++] * k;
  const seg = (x, y) => { for (let s = 1; s <= sub; s++) c.lineTo(...f(lerp(lx, x, s / sub), lerp(ly, y, s / sub))); };
  for (const o of g.ops) {
    if (o === 'Z') { if (f) seg(sX, sY); c.closePath(); continue; }
    const x = X(), y = Y();
    if (o === 'M') { f ? c.moveTo(...f(x, y)) : c.moveTo(x, y); sX = x; sY = y; lx = x; ly = y; }
    else if (o === 'L') { f ? seg(x, y) : c.lineTo(x, y); lx = x; ly = y; }
    else { const x2 = X(), y2 = Y(); f ? c.quadraticCurveTo(...f(x, y), ...f(x2, y2)) : c.quadraticCurveTo(x, y, x2, y2); lx = x2; ly = y2; }
  }
}
/** Draw text. align: 0 left, .5 centre, 1 right; y is the vertical middle of the capitals. */
function text(c, str, x, y, o = {}) {
  const L = lay(str, o), a = o.align ?? .5, sx = o.sx ?? 1, x0 = x - L.w * sx * a, y0 = y + L.cap / 2;
  c.beginPath(); for (const g of L.gl) trace(c, g.g, g.k, x0 + g.x * sx, y0, sx, o.warp, o.sub);
  if (o.fill) { c.fillStyle = o.fill; c.fill(); }
  if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw ?? 3; c.lineJoin = o.join ?? 'round'; c.stroke(); }
  return L;
}
/** Per-letter version: fn(i,n,glyph) returns {dx,dy,rot,s,sx,sy,a,fill,stroke}. */
function letters(c, str, x, y, o, fn) {
  const L = lay(str, o), x0 = x - L.w * (o.align ?? .5); 
  for (const g of L.gl) {
    if (g.ch === ' ') continue; const e = fn(g.i, L.gl.length, g) || {}; if (e.a === 0) continue;
    c.save(); c.translate(x0 + g.x + g.w / 2 + (e.dx || 0), y + (e.dy || 0)); if (e.rot) c.rotate(e.rot); c.scale((e.s ?? 1) * (e.sx ?? 1), (e.s ?? 1) * (e.sy ?? 1));
    if (e.a !== undefined) c.globalAlpha *= e.a;
    c.beginPath(); trace(c, g.g, g.k, -g.w / 2, L.cap / 2);
    const fill = e.fill ?? o.fill, st = e.stroke ?? o.stroke;
    if (o.ext) { const [ex, ey, n, col] = o.ext; c.fillStyle = col; for (let q = n; q > 0; q--) { c.save(); c.translate(ex * q / n, ey * q / n); c.fill(); c.restore(); } }
    if (fill) { c.fillStyle = fill; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = o.lw ?? 3; c.lineJoin = 'round'; c.stroke(); }
    c.restore();
  }
  return L;
}
/** Width axis + scale that make a string fill a w*h box exactly. */
function fit(str, w, h, o = {}) {
  const size = h / CAP * 1000; let a = 0, b = 1;
  // condensed type gets a little lighter and looser so its counters stay open
  const T = wd => ({ track: o.track ?? lerp(.022, -.01, clamp(wd * 2)), wg: o.wg ?? lerp(.72, 1, clamp(wd * 2.6)) }), wid = wd => lay(str, { ...o, ...T(wd), size, wd }).w;
  if (wid(0) >= w) b = 0; else if (wid(1) <= w) a = 1; else for (let i = 0; i < 9; i++) { const m = (a + b) / 2; wid(m) < w ? a = m : b = m; }
  const wd = (a + b) / 2, sq = clamp(w / wid(wd)), r = { ...o, ...T(wd), size, wd }; if (sq < .97 && o.wg === undefined) r.wg = lerp(.25, r.wg, clamp((sq - .4) / .6));
  r.sx = w / lay(str, r).w; return r;
}
function fitText(c, str, x, y, w, h, o = {}) { if (h < 2 || w < 2) return; text(c, str, x + w / 2, y + h / 2, { ...fit(str, w, h, { track: o.track }), ...o }); }
/** Largest uniform size at which the string fits a box. */
function sizeFor(str, w, h, o = {}) { const L = lay(str, { ...o, size: 1000 }); return Math.min(w / L.w, h / (CAP / 1000 * 1000)) * 1000; }

// ---------- shapes ----------
const fillAll = (c, col) => { c.fillStyle = col; c.fillRect(-W, -H, W * 3, H * 3); };
const circle = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); if (col) { c.fillStyle = col; c.fill(); } };
const poly = (c, pts, col) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } };
const at = (c, x, y, r, s, fn) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (Array.isArray(s)) c.scale(s[0], s[1]); else if (s !== 1) c.scale(s, s); fn(); c.restore(); };
const glow = (c, x, y, r, col, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.save(); c.globalAlpha *= a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); };
function rays(c, x, y, n, rot, a, b) { fillAll(c, a); c.fillStyle = b; c.beginPath(); for (let i = 0; i < n; i++) { const u = rot + i / n * TAU, v = u + TAU / n / 2; c.moveTo(x, y); c.lineTo(x + 2600 * Math.cos(u), y + 2600 * Math.sin(u)); c.lineTo(x + 2600 * Math.cos(v), y + 2600 * Math.sin(v)); } c.fill(); }
const off = (w, h, fn) => { const k = document.createElement('canvas'); k.width = w; k.height = h; fn(k.getContext('2d')); return k; };
/** Simple perspective: rotate about y then x, push back by z, project. */
const proj = (x, y, z, ry = 0, rx = 0, f = 1400, cx = W / 2, cy = H / 2) => {
  const a = Math.cos(ry), b = Math.sin(ry); let X = x * a + z * b, Z = -x * b + z * a; const d = Math.cos(rx), e = Math.sin(rx); let Y = y * d - Z * e; Z = y * e + Z * d;
  const s = f / Math.max(60, f + Z); return [cx + X * s, cy + Y * s, Z, s];
};
