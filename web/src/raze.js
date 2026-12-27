// How far a great blast reaches, when its front arrives, and what it leaves standing. The same sums run in the shaders (RAZE), so what you see is what you can walk on.
const P0 = 101.325, C0 = 343;
// overpressure in atmospheres at a scaled distance in metres per cube root of kilograms of TNT (Kinney and Graham)
export const over = Z => 808 * (1 + (Z / 4.5) ** 2) / Math.sqrt(1 + (Z / .048) ** 2) / Math.sqrt(1 + (Z / .32) ** 2) / Math.sqrt(1 + (Z / 1.35) ** 2);
// half the yield goes into the blast. The ground throws it back: 1.7 times as much from a burst on it; from one in the air the
// reflected front catches the first and doubles it, which this counts as five times (fits the published 5 and 1 psi ground ranges to 8%)
export const tnt = (kt, air) => kt * 1e6 * .5 * (air ? 5 : 1.7);
export const ground = (r, up) => Math.sqrt(Math.max(r * r - up * up, r * r * .04)); // from the distance to the burst to the distance along the ground
export function reachOf(kPa, W) { const c = Math.cbrt(W), p = kPa / P0; let a = .05, b = 400; for (let i = 0; i < 44; i++) { const m = Math.sqrt(a * b); over(m) > p ? a = m : b = m; } return a * c; }
// arrival times along the way out: the front starts far faster than sound and slows to it
export function wave(W, r0) { const c = Math.cbrt(W), R = [0, r0], T = [0, .02]; let r = r0, t = .02; while (r < 60000) { const dr = r * .045, p = over((r + dr / 2) / c); t += dr / (C0 * Math.sqrt(1 + 6 * p / 7)); r += dr; R.push(r); T.push(t); }
  const at = (A, B, x) => { let a = 0, b = A.length - 1; if (x >= A[b]) return B[b] + (x - A[b]) * (B[b] - B[b - 1]) / (A[b] - A[b - 1]); while (b - a > 1) { const m = a + b >> 1; A[m] <= x ? a = m : b = m; } return B[a] + (B[b] - B[a]) * (x - A[a]) / (A[b] - A[a] || 1); }; return { front: s => at(T, R, s), when: d => at(R, T, d), speed: d => C0 * Math.sqrt(1 + 6 * over(d / c) / 7), kPa: d => over(Math.max(.05, d / c)) * P0 }; }
const ih = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0; h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0; h = (h ^ h >>> 16) >>> 0; return (h & 4095) / 4095; };
export const lump = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (ih(i, j) * (1 - f) + ih(i + 1, j) * f) * (1 - g) + (ih(i, j + 1) * (1 - f) + ih(i + 1, j + 1) * f) * g; };
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const severity = (x, z, B) => { const n = lump(x / 13, z / 13) * .6 + lump(x / 47 + 9, z / 47 + 9) * .4; return st(0, .4, 1.12 - Math.hypot(x - B.x, z - B.z) / B.R + (n - .5) * .9); };
// height that is left of something h metres above the ground, once it has finished falling
export function left(x, z, h, B) { const s = severity(x, z, B); if (s <= 0 || h < .3) return h; const n = lump(x / 7 + 31, z / 7 + 31); return h * (1 + (.035 + .17 * n * n + (1 - s) * .35 - 1) * s); }
export const RAZE = `
float ihash(ivec2 p){ uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return float(h & 4095u) / 4095.; }
float lump(vec2 p){ ivec2 i = ivec2(floor(p)); vec2 f = fract(p); return mix(mix(ihash(i), ihash(i + ivec2(1, 0)), f.x), mix(ihash(i + ivec2(0, 1)), ihash(i + ivec2(1, 1)), f.x), f.y); }
vec4 razed(vec2 r){ // how badly hit, how far the fall has got, which way it was pushed
  vec4 o = vec4(0.); vec2 g = r + uCam.xz; float n = lump(g / 13.) * .6 + lump(g / 47. + 9.) * .4;
  for (int i = 0; i < 3; i++) { if (uNk[i].w <= 0.) continue; vec2 d = r - uNk[i].xz; float l = length(d), q = uNk[i].w - l; if (q <= 0.) continue; float s = smoothstep(0., .4, 1.12 - l / uNk2[i].z + (n - .5) * .9); if (s > o.x) o = vec4(s, clamp(q / (500. + 900. * n), 0., 1.), d / max(l, 1.)); } return o; }
`;
