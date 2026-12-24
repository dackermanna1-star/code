'use strict';
// Maths, easing, colour and random helpers shared by every scene.

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, k) => a + (b - a) * k;
const TAU = Math.PI * 2;

const ease = {
  lin: (x) => x,
  io: (x) => x * x * (3 - 2 * x),
  inQuad: (x) => x * x,
  inCubic: (x) => x * x * x,
  inQuart: (x) => x ** 4,
  inExpo: (x) => (x <= 0 ? 0 : 2 ** (10 * x - 10)),
  outQuad: (x) => 1 - (1 - x) ** 2,
  outCubic: (x) => 1 - (1 - x) ** 3,
  outQuart: (x) => 1 - (1 - x) ** 4,
  outQuint: (x) => 1 - (1 - x) ** 5,
  outExpo: (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)),
  ioCubic: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  ioQuint: (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2),
  ioExpo: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2),
  outBack: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  inBack: (x) => 2.4 * x ** 3 - 1.4 * x * x,
};

// progress of t through [a, b], eased
const seg = (t, a, b, e = ease.io) => e(clamp((t - a) / (b - a)));
// rises over [a, a+i], falls over [b-o, b]
const win = (t, a, b, i = 0.3, o = 0.3) => Math.min(seg(t, a, a + i), 1 - seg(t, b - o, b));
// under-damped spring from 0 to 1, t in seconds since release
const spring = (t, f = 2.2, d = 5) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * (Math.cos(TAU * f * t) + (d / (TAU * f)) * Math.sin(TAU * f * t)));
// decaying hit envelope
const hit = (t, at, d = 6) => (t < at ? 0 : Math.exp(-(t - at) * d));

function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(TAU * f());
  f.pick = (arr) => arr[(f() * arr.length) | 0];
  return f;
}
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s * 57.3), hash(i + 1 + s * 57.3), u) * 2 - 1; };
function noise2(x, y, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(a * 1.37 + b * 91.17 + s * 13.1);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) * 2 - 1;
}

// ---------------------------------------------------------------- colour
// One palette for the whole film. Marigold is always life; vermillion is always the Filter.
const C = {
  ink: '#070A1A', night: '#0D1433', navy: '#16205A', cobalt: '#3350F0', sky: '#7FA6FF',
  teal: '#0B8F94', mint: '#62E3BC', marigold: '#FFB52E', vermillion: '#FF4B2B',
  rose: '#FF92B4', cream: '#FFF1DC', blood: '#7A0C22', wine: '#2A0716',
};
const rgbCache = new Map();
function rgb(hex) { // 0..1 display values
  let v = rgbCache.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; rgbCache.set(hex, v); }
  return v;
}
const lin = (c) => { const v = typeof c === 'string' ? rgb(c) : c; return [v[0] * v[0], v[1] * v[1], v[2] * v[2]]; };
const mix = (a, b, k) => { a = lin(a); b = lin(b); return [0, 1, 2].map((i) => Math.sqrt(lerp(a[i], b[i], k))); };
const ramp = (stops, k) => { const x = clamp(k) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)); return mix(stops[i], stops[i + 1], x - i); };
const css = (c, a = 1) => { const v = typeof c === 'string' ? rgb(c) : c; return `rgba(${Math.round(v[0] * 255)},${Math.round(v[1] * 255)},${Math.round(v[2] * 255)},${a})`; };

module.exports = { clamp, lerp, TAU, ease, seg, win, spring, hit, rng, hash, noise1, noise2, C, rgb, lin, mix, ramp, css };
