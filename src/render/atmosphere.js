// Physically based sky. Tables are integrated once in JS and shared with the GPU, so light on the ground, haze and sky agree.
// Lengths in km, illuminance in kilolux, radiance in kcd/m2. Coefficients after Bruneton 2017 / Hillaire 2020; aerosol raised for valley dust.
import { bodyDir, DECL } from '../world/gi.js';
const RG = 6360, RT = 6460, RAY = [5.802e-3, 13.558e-3, 33.1e-3], HR = 8, HM = 1.25, OZ = [.65e-3, 1.881e-3, .085e-3], TURB = 1.9, MS = [3.996e-3 * TURB, 3.9e-3 * TURB, 3.75e-3 * TURB], ME = [4.35e-3 * TURB, 4.4e-3 * TURB, 4.5e-3 * TURB], G = .78, H0 = .25;
export const SUN_E = [133.5, 128, 121.5], STAR_L = [1.25e-7, 1.5e-7, 1.75e-7];
const TW = 128, TH = 48, MW = 24, { exp, sqrt, max, min, cos, sin, PI } = Math;
const T = new Float32Array(TW * TH * 4), M = new Float32Array(MW * MW * 4);
const exitLen = (r, mu) => { const b = r * mu; return -b + sqrt(max(0, b * b - r * r + RT * RT)); }, hitsGround = (r, mu) => mu < 0 && r * r * (mu * mu - 1) + RG * RG > 0;
const muOf = i => { const x = i / (TW - 1) * 2 - 1; return Math.sign(x) * x * x; }, xOf = mu => (Math.sign(mu) * sqrt(Math.abs(mu)) * .5 + .5) * (TW - 1);
function dens(h) { return [exp(-h / HR), exp(-h / HM), max(0, 1 - Math.abs(h - 25) / 15)]; }
function lookT(h, mu, o) { const x = min(max(xOf(mu), 0), TW - 1.001), y = min(sqrt(max(h, 0) / (RT - RG)), .999) * (TH - 1), i = x | 0, j = y | 0, f = x - i, g = y - j, a = (j * TW + i) * 4, b = a + 4, c = a + TW * 4, d = c + 4; for (let k = 0; k < 3; k++) o[k] = (T[a + k] * (1 - f) + T[b + k] * f) * (1 - g) + (T[c + k] * (1 - f) + T[d + k] * f) * g; return o; }
function lookM(h, mu, o) { const x = (mu * .5 + .5) * (MW - 1), y = min(max(h, 0) / (RT - RG), .999) * (MW - 1), i = min(x | 0, MW - 2), j = y | 0, f = x - i, g = y - j, a = (j * MW + i) * 4; for (let k = 0; k < 3; k++) o[k] = (M[a + k] * (1 - f) + M[a + 4 + k] * f) * (1 - g) + (M[a + MW * 4 + k] * (1 - f) + M[a + MW * 4 + 4 + k] * f) * g; return o; }
(function tables() {
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const h = (j / (TH - 1)) ** 2 * (RT - RG), r = RG + max(h, .001), mu = muOf(i), o = (j * TW + i) * 4; if (hitsGround(r, mu)) { T[o] = T[o + 1] = T[o + 2] = 0; continue; } const L = exitLen(r, mu), n = 48; let a = 0, b = 0, c = 0; for (let k = 0; k < n; k++) { const t0 = (k / n) ** 2 * L, t1 = ((k + 1) / n) ** 2 * L, t = (t0 + t1) / 2, d = dens(sqrt(r * r + t * t + 2 * r * mu * t) - RG), w = t1 - t0; a += d[0] * w; b += d[1] * w; c += d[2] * w; } for (let k = 0; k < 3; k++) T[o + k] = exp(-(RAY[k] * a + ME[k] * b + OZ[k] * c)); T[o + 3] = 1; }
  const tt = [0, 0, 0]; for (let j = 0; j < MW; j++) for (let i = 0; i < MW; i++) { const r = RG + max((j + .3) / MW * (RT - RG), .01), ms = i / (MW - 1) * 2 - 1, L2 = [0, 0, 0], F = [0, 0, 0], N = 32; for (let q = 0; q < N; q++) { const y = 1 - 2 * (q + .5) / N, ph = q * 2.39996, s = sqrt(1 - y * y), g = hitsGround(r, y), L = g ? -r * y - sqrt(max(0, r * r * (y * y - 1) + RG * RG)) : exitLen(r, y), n = 16, tr = [1, 1, 1]; for (let k = 0; k < n; k++) { const t = (k + .5) / n * L, w = L / n, rr = sqrt(r * r + t * t + 2 * r * y * t), d = dens(rr - RG), cs = (r * ms + t * (s * cos(ph) * sqrt(max(0, 1 - ms * ms)) + y * ms)) / rr; lookT(rr - RG, cs, tt); for (let c = 0; c < 3; c++) { const sc = RAY[c] * d[0] + MS[c] * d[1], ex = sc + (ME[c] - MS[c]) * d[1] + OZ[c] * d[2], a = exp(-ex * w), I = (1 - a) / max(ex, 1e-9) * sc * tr[c]; L2[c] += I * tt[c] / (4 * PI) / N; F[c] += I / N; tr[c] *= a; } } if (g) { lookT(0.01, max(ms, 0), tt); for (let c = 0; c < 3; c++) L2[c] += tr[c] * tt[c] * max(ms, 0) * .3 / PI / N; } } for (let c = 0; c < 3; c++) M[(j * MW + i) * 4 + c] = L2[c] / (1 - F[c]); }
})();
export const TABLES = { T, TW, TH, M, MW };
/** light reaching the valley floor from direction d (y up), per unit illuminance above the atmosphere */
export const transmit = d => lookT(H0, d[1], [0, 0, 0]);
/** sky radiance per unit source illuminance */
export function skyRad(d, s, n = 14) { const r = RG + H0, mu = max(d[1], .002), L = min(exitLen(r, mu), 400), cs = d[0] * s[0] + d[1] * s[1] + d[2] * s[2], pr = 3 / (16 * PI) * (1 + cs * cs), g2 = G * G, pm = 3 / (8 * PI) * (1 - g2) * (1 + cs * cs) / ((2 + g2) * (1 + g2 - 2 * G * cs) ** 1.5), tr = [1, 1, 1], o = [0, 0, 0], tt = [0, 0, 0], mm = [0, 0, 0]; for (let k = 0; k < n; k++) { const t0 = (k / n) ** 2 * L, t1 = ((k + 1) / n) ** 2 * L, t = (t0 + t1) / 2, w = t1 - t0, rr = sqrt(r * r + t * t + 2 * r * mu * t), dn = dens(rr - RG), ms = (r * s[1] + t * cs) / rr; lookT(rr - RG, ms, tt); lookM(rr - RG, ms, mm); for (let c = 0; c < 3; c++) { const a = RAY[c] * dn[0], b = MS[c] * dn[1], ex = a + ME[c] * dn[1] + OZ[c] * dn[2], e = exp(-ex * w); o[c] += tr[c] * (1 - e) / max(ex, 1e-9) * ((a * pr + b * pm) * tt[c] + (a + b) * mm[c]); tr[c] *= e; } } return o; }
// mean sky radiance in five lobes: +x, -x, +z, -z, up
const DIRS = []; for (let q = 0; q < 26; q++) { const y = (q + .5) / 26, s = sqrt(1 - y * y), p = q * 2.39996; DIRS.push([cos(p) * s, y, sin(p) * s]); } const AX = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
export function skyCube(s, E, o) { for (const d of DIRS) { d.L = skyRad(d, s, 10); } for (let a = 0; a < 5; a++) { let w = 0; const c = [0, 0, 0]; for (const d of DIRS) { const k = max(0, d[0] * AX[a][0] + d[1] * AX[a][1] + d[2] * AX[a][2]) ** 2; w += k; for (let i = 0; i < 3; i++) c[i] += d.L[i] * k; } for (let i = 0; i < 3; i++) o[a][i] += c[i] / w * E[i]; } return o; }
// --- sun, moon and star positions for 31.87 N, equinox sky of 8000 BC
const OB = 24.221 * PI / 180, D2 = 180 / PI;
export function celestial(hours, day, elong0) {
  const Hs = (hours - 12) * 15, sun = bodyDir(Hs, DECL), lam = 10 / D2, ra = l => Math.atan2(sin(l) * cos(OB), cos(l)) * D2, el = (elong0 + (day + hours / 24 - .9) * 12.19 + 720) % 360, lm = lam + el / D2, dm = Math.asin(sin(OB) * sin(lm)), LST = ra(lam) + Hs, Hm = LST - ra(lm), moon = bodyDir(Hm, dm), ph = Math.abs(180 - el), mag = .026 * ph + 4e-9 * ph ** 4, moonE = 3.1e-4 * 10 ** (-.4 * mag);
  const c = [bodyDir(LST, 0), bodyDir(LST - 90, 0), bodyDir(0, PI / 2)]; return { sun, moon, moonE, elong: el, Hs: ((Hs + 540) % 360) - 180, Hm: ((Hm + 900) % 360) - 180, eq: new Float32Array(c.flat()) };
}
const f3 = a => `vec3(${a.map(x => x.toExponential(5)).join(',')})`;
export const ATMO_GLSL = `
const float RG=${RG}.,RT=${RT}.;
vec2 tUV(float h,float mu){ return vec2((sign(mu)*sqrt(abs(mu))*.5+.5)*${(TW - 1) / TW}+${.5 / TW},sqrt(max(h,0.)/(RT-RG))*${(TH - 1) / TH}+${.5 / TH}); }
vec3 scatter(vec3 d,vec3 s,sampler2D T,sampler2D M){ float r=RG+${H0}; float mu=d.y; float b=r*mu; float g=b*b-r*r+RG*RG; float L=-b+sqrt(max(0.,b*b-r*r+RT*RT)); if(mu<0.&&g>0.)L=-b-sqrt(g); L=min(L,700.);
  float cs=dot(d,s),pr=.0596831*(1.+cs*cs),G=${G},pm=.1193662*(1.-G*G)*(1.+cs*cs)/((2.+G*G)*pow(1.+G*G-2.*G*cs,1.5)); vec3 tr=vec3(1),o=vec3(0); const int N=30;
  for(int k=0;k<N;k++){ float a0=float(k)/float(N),a1=float(k+1)/float(N),t0=a0*a0*L,t1=a1*a1*L,t=(t0+t1)*.5,w=t1-t0,rr=sqrt(r*r+t*t+2.*r*mu*t),h=rr-RG,ms=(r*s.y+t*cs)/rr; float dR=exp(-h/${HR}.),dM=exp(-h/${HM}),dO=max(0.,1.-abs(h-25.)/15.); vec3 a=${f3(RAY)}*dR,m=${f3(MS)}*dM,ex=a+${f3(ME)}*dM+${f3(OZ)}*dO,e=exp(-ex*w); vec3 tt=texture(T,tUV(h,ms)).rgb,mm=texture(M,vec2((ms*.5+.5)*${(MW - 1) / MW}+${.5 / MW},clamp(h/(RT-RG),0.,1.)*${(MW - 1) / MW}+${.5 / MW})).rgb; o+=tr*(1.-e)/max(ex,vec3(1e-9))*((a*pr+m*pm)*tt+(a+m)*mm); tr*=e; } return o; }
`;
