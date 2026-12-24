// Offline sound synthesis. Every sound in the game is computed here from noise,
// resonant modes and a small vocal-tract model; there are no recordings.
export const SR = 32000;
export type Buf = Float32Array;
let S = 12345; export const seed = (n: number) => { S = (n * 2654435761 >>> 0) || 1; };
const rnd = () => { S ^= S << 13; S >>>= 0; S ^= S >>> 17; S ^= S << 5; S >>>= 0; return S / 4294967296; };
const nz = () => rnd() * 2 - 1, R = (a: number, b: number) => a + (b - a) * rnd(), TAU = Math.PI * 2;
export const make = (s: number): Buf => new Float32Array(Math.ceil(s * SR));
export type Kind = 'lp' | 'hp' | 'bp' | 'pk';
function coef(k: Kind, f: number, q: number, g = 0) {
  const w = TAU * Math.min(f, SR * .47) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q); let b0: number, b1: number, b2: number, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  if (k === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (k === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; } else if (k === 'bp') { b0 = a; b1 = 0; b2 = -a; } else { const A = Math.pow(10, g / 40); b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function filt(x: Buf, k: Kind, f: number, q = .707, g = 0): Buf { const [b0, b1, b2, a1, a2] = coef(k, f, q, g); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; }
export const mixin = (o: Buf, x: Buf, g = 1, at = 0) => { const s = Math.round(at * SR); for (let i = 0; i < x.length && i + s < o.length; i++) if (i + s >= 0) o[i + s] += x[i] * g; return o; };
/** Noise with an attack/decay envelope. */
export function burst(len: number, atk: number, dec: number, curve = 1): Buf { const o = make(len); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = nz() * Math.min(1, t / atk) * Math.exp(-Math.pow(Math.max(0, t - atk) / dec, curve)); } return o; }
/** A struck resonator: decaying partials. */
export function modes(o: Buf, list: [number, number, number][], at = 0, drop = 0) { const s = Math.round(at * SR); for (const [f, d, a] of list) { let ph = 0; for (let i = 0; i < o.length - s; i++) { const t = i / SR; if (t > d * 8) break; ph += TAU * f * (1 + drop * Math.exp(-t / .012)) / SR; o[i + s] += Math.sin(ph) * a * Math.exp(-t / d) * Math.min(1, t / .0006); } } return o; }
export function sweep(o: Buf, f0: number, f1: number, tau: number, dec: number, a: number, atk = .0015) { let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / tau)) / SR; o[i] += Math.sin(ph) * a * Math.exp(-t / dec) * Math.min(1, t / atk); } return o; }
export function drive(x: Buf, g: number) { const n = Math.tanh(g); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g) / n; return x; }
export function level(x: Buf, peak = .9) { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); const g = peak / m, f = Math.min(x.length, Math.round(.004 * SR)); for (let i = 0; i < x.length; i++) x[i] *= g; for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; return x; }
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

// ---------------------------------------------------------------- impact layers
/** The mass behind it: a chest-high thump you feel more than hear. */
const thump = (f: number) => { const o = make(.34); sweep(o, f * 2.6, f, .016, .075, 1); sweep(o, f * 1.4, f * .62, .03, .1, .55); mixin(o, filt(burst(.12, .001, .02), 'lp', 420), 1.7); return level(drive(o, 1.8)); };
/** Skin on skin: a few ragged broadband snaps a couple of milliseconds apart. */
const slap = (b: number) => { const o = make(.14), n = 2 + (rnd() * 3 | 0); for (let i = 0; i < n; i++) mixin(o, filt(filt(burst(.09, .0004, R(.004, .011) / b), 'bp', R(1300, 2300) * b, .6), 'hp', 380), i ? R(.25, .7) : 1, i * R(.0012, .0035)); mixin(o, filt(burst(.12, .001, .024), 'bp', 700 * b, .8), .8); return level(drive(o, 1.6)); };
/** Knuckle or shin on bone close under the skin. */
const knock = (f: number) => { const o = make(.12); modes(o, [[f, .013, 1], [f * 1.63, .009, .7], [f * 2.41, .006, .5], [f * 3.87, .004, .32], [f * .52, .016, .55]], 0, .25); mixin(o, filt(burst(.05, .0003, .0025), 'hp', 1500), .9); return level(drive(o, 1.5)); };
/** Air inside the ribcage or the gut answering. */
const cavity = (f: number, d: number) => { const o = make(.42); modes(o, [[f, d, 1], [f * 1.52, d * .75, .6], [f * 2.18, d * .55, .4], [f * 3.05, d * .35, .2]], 0, .3); mixin(o, filt(burst(.3, .003, .05), 'bp', f * 2, 1.2), 1.1); return level(o); };
const teeth = () => { const o = make(.09); for (const t of [0, R(.003, .007)]) modes(o, [[R(2300, 2800), .0045, .8], [R(3600, 4300), .0035, .9], [R(5400, 6500), .0025, .6], [R(1050, 1300), .007, .5]], t); return level(o); };
/** Something giving way: a cluster of dry, irregular snaps. */
const crack = (wet: number) => { const o = make(.3), n = 7 + (rnd() * 7 | 0); let t = 0; for (let i = 0; i < n; i++) { const f = R(700, 2600), g = Math.exp(-t * 14) * R(.35, 1); modes(o, [[f, R(.003, .009), g], [f * R(1.7, 2.6), .003, g * .7]], t, .3); mixin(o, filt(burst(.03, .0002, .0018), 'hp', 1200), g * 1.1, t); t += R(.002, .017) * (1 + i * .16); } if (wet) mixin(o, squish(), .5 * wet, .004); sweep(o, 210, 90, .012, .03, .7); return level(drive(o, 1.7)); };
const squish = () => { const o = make(.22), n = 10 + (rnd() * 8 | 0); for (let i = 0; i < n; i++) { const t = R(0, .09), f = R(500, 1900); const g = make(.05); let ph = 0; for (let j = 0; j < g.length; j++) { const q = j / SR; ph += TAU * f * (1 + q * R(9, 12)) / SR; g[j] = Math.sin(ph) * Math.exp(-q / .006) * Math.min(1, q / .001); } mixin(o, g, R(.2, .7), t); } mixin(o, filt(burst(.18, .002, .03), 'bp', 1100, .7), 1); return level(o); };
/** Limb through air. Pitch follows how fast it is meant to be. */
const whoosh = (f: number, d: number) => { const o = make(d), x = make(d); for (let i = 0; i < x.length; i++) x[i] = nz(); let l = 0, b = 0; for (let i = 0; i < o.length; i++) { const u = i / o.length, e = Math.sin(Math.PI * Math.pow(u, .75)) ** 2.4, c = 2 * Math.sin(Math.PI * Math.min(.24, f * (.45 + .9 * e) / SR)); const h = x[i] - l - b * .85; b += c * h; l += c * b; o[i] = b * e; } return level(filt(o, 'hp', 170), .8); };

// ---------------------------------------------------------------- feet, falls, objects
const sole = (floor: string) => { const o = make(.3); sweep(o, 150, 62, .014, .04, .8); mixin(o, filt(burst(.1, .002, .016), 'lp', 900), 1.1); mixin(o, filt(burst(.08, .001, .007), 'bp', R(1500, 2200), .9), .5);
  if (floor === 'stone') mixin(o, splash(.5), .32, .004); if (floor === 'steel') mixin(o, splash(.35), .22, .004); if (floor === 'wood') { modes(o, [[R(88, 102), .06, .9], [R(170, 190), .045, .7], [R(265, 310), .028, .5], [R(480, 560), .014, .3]], .001); mixin(o, filt(burst(.12, .004, .03), 'bp', 3600, .8), .12, .01); } return level(o); };
const splash = (k: number) => { const o = make(.34); mixin(o, filt(burst(.3, .004, .05 + .05 * k), 'bp', 3200, .5), .8); for (let i = 0; i < 9; i++) { const g = make(.06), f = R(700, 2600); let ph = 0; for (let j = 0; j < g.length; j++) { const q = j / SR; ph += TAU * f * (1 + 14 * q) / SR; g[j] = Math.sin(ph) * Math.exp(-q / .009); } mixin(o, g, R(.05, .3), R(.01, .2)); } return level(o); };
const scuff = (floor: string) => { const d = .26, o = make(d); for (let i = 0; i < o.length; i++) { const u = i / o.length; o[i] = nz() * Math.sin(Math.PI * Math.pow(u, .6)) * (rnd() < .02 ? 2.2 : 1) * (.7 + .3 * Math.sin(u * 160 + 3 * Math.sin(u * 37))); } filt(o, 'bp', floor === 'wood' ? 1500 : 2300, .7); filt(o, 'lp', 5200); return level(o, .8); };
const wood = (f: number, d = 1) => { const o = make(.5 * d); modes(o, [[f, .055 * d, 1], [f * 1.71, .042 * d, .8], [f * 2.63, .03 * d, .55], [f * 3.9, .018, .4], [f * 5.6, .01, .25]], 0, .15); mixin(o, filt(burst(.06, .0006, .008), 'bp', 1800, .7), 1.1); mixin(o, filt(burst(.2, .01, .05), 'bp', 900, 1), .3, .012); return level(drive(o, 1.4)); };
const metal = (f: number, d: number) => { const o = make(1.5 * d + .3), k = [1, 1.47, 2.09, 2.56, 3.24, 4.13, 5.37, 6.8]; modes(o, k.map((q, i) => [f * q * R(.985, 1.015), d * .42 / (1 + i * .45), .9 / (1 + i * .35)] as [number, number, number])); mixin(o, filt(burst(.08, .0005, .01), 'bp', 2600, .6), 1); return level(drive(o, 1.3)); };
const straw = () => { const o = make(.35); for (let i = 0; i < 90; i++) mixin(o, filt(burst(.012, .0004, .0016), 'hp', R(2200, 5200)), R(.1, .7) , R(0, .22) * rnd()); sweep(o, 120, 60, .02, .05, .5); return level(o, .8); };
const bodyfall = () => { const o = make(.75); mixin(o, thump(46), 1); mixin(o, thump(58), .7, R(.05, .09)); mixin(o, slap(.6), .6, .003); mixin(o, slap(.7), .45, R(.08, .14)); mixin(o, slap(.8), .3, R(.18, .28)); mixin(o, cavity(92, .06), .5, .002); return level(drive(o, 1.4)); };
const bell = () => { const o = make(3.6), f = 705; modes(o, [[f, 1.5, .8], [f * 1.003, 1.4, .5], [f * 2.02, .95, .65], [f * 2.76, .7, .5], [f * 4.1, .45, .4], [f * 5.43, .3, .35], [f * 6.8, .18, .25], [f * .5, 1.7, .22]]); mixin(o, filt(burst(.03, .0003, .003), 'hp', 2500), .8); return level(o); };
const clack = () => { const o = make(.25); mixin(o, slap(.75), .9); mixin(o, wood(240, .6), .6); return level(o); };
const heart = () => { const o = make(.6); sweep(o, 88, 46, .02, .06, 1, .006); const b = make(.4); sweep(b, 96, 54, .018, .045, .7, .006); mixin(o, b, .75, .2); return level(filt(o, 'lp', 190)); };
const cloth = () => { const o = make(.5); for (let i = 0; i < o.length; i++) { const u = i / o.length; o[i] = nz() * Math.sin(Math.PI * u) ** .8 * (.4 + .6 * Math.abs(Math.sin(u * 23 + 5 * Math.sin(u * 9)))); } return level(filt(filt(o, 'bp', 1700, .5), 'hp', 500), .8); };

// ---------------------------------------------------------------- the voice
type Vow = [number, number, number, number];
const V: Record<string, Vow> = { uh: [620, 1190, 2400, 3300], ah: [740, 1120, 2460, 3400], eh: [540, 1650, 2450, 3400], oo: [380, 860, 2250, 3200], oh: [500, 900, 2300, 3250], ng: [330, 1080, 2150, 3100], hh: [560, 1350, 2550, 3500] };
export interface Call { dur: number; f0: [number, number, number]; v: [string, string]; air: number; rough: number; loud: number; atk?: number; rel?: number; band?: number }
/** Glottal pulses and turbulence pushed through four moving formants. */
export function voice(c: Call, size: number): Buf {
  const o = make(c.dur + .04), n = o.length, A = V[c.v[0]], B = V[c.v[1]], st = A.map(() => [0, 0]), bw = [90, 120, 170, 240], g = [1, .62, .34, .2]; let ph = 0, jit = 1, sh = 1, per = 0, last = 0, co: number[][] = [], hp = 0, hx = 0; const atk = c.atk ?? .025, rel = c.rel ?? .5;
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = Math.min(1, t / c.dur), f = (u < .3 ? c.f0[0] + (c.f0[1] - c.f0[0]) * Math.sin(u / .3 * Math.PI / 2) : c.f0[1] + (c.f0[2] - c.f0[1]) * (u - .3) / .7) * jit; ph += f / SR; if (ph >= 1) { ph -= 1; per++; jit = 1 + nz() * (.012 + .07 * c.rough); sh = (1 - .5 * rnd() * c.rough) * (c.rough > .4 && per & 1 ? .62 : 1); }
    if ((i & 31) === 0) co = A.map((a, k) => { const F = (a + (B[k] - a) * Math.min(1, u * 1.3)) / size, r = Math.exp(-Math.PI * bw[k] * (1 + c.air * .6) / SR); return [2 * r * Math.cos(TAU * F / SR), -r * r, (1 - r * r) * Math.sin(TAU * F / SR) * 1.4]; });
    const oq = .58, gl = ph < oq ? (ph / oq) ** 2 * (3 - 2 * ph / oq) * (ph / oq > .86 ? (1 - ph / oq) / .14 : 1) : 0, d = (gl - last) * 7; last = gl; const env = Math.min(1, t / atk) * (u > 1 - rel ? Math.max(0, 1 - (u - 1 + rel) / rel) ** 1.5 : 1), src = d * sh * (1 - c.air) + nz() * (.05 + .5 * c.air) * (.45 + .55 * (ph < oq ? 1 : .35) * (1 - c.air) + c.air * .5);
    let y = 0; for (let k = 0; k < 4; k++) { const s = st[k], q = co[k], v = src * q[2] + q[0] * s[0] + q[1] * s[1]; s[1] = s[0]; s[0] = v; y += v * g[k] * (k & 1 ? -1 : 1); } y = y * env; const h = y - hx + .985 * hp; hx = y; hp = h; o[i] = h;
  }
  if (c.rough) drive(level(o), 1 + 2.4 * c.rough); return level(o, c.loud);
}
/** Air through nose and mouth, without the vocal folds. */
const air = (dur: number, inn: boolean, wet: number, size: number) => { const o = make(dur); for (let i = 0; i < o.length; i++) { const u = i / o.length, e = inn ? Math.sin(Math.PI * Math.pow(u, 1.25)) ** 1.3 : Math.min(1, u / .09) * Math.pow(1 - u, 1.4); o[i] = nz() * e * (1 + wet * .8 * Math.sin(u * dur * TAU * 27 + 4 * Math.sin(u * 13))); } const a = o.slice(), b = o.slice(), c = o.slice(), q = make(dur); mixin(q, filt(a, 'bp', (inn ? 1500 : 720) / size, 2.2), 1); mixin(q, filt(b, 'bp', (inn ? 2700 : 1650) / size, 2.6), inn ? .8 : .5); mixin(q, filt(c, 'bp', (inn ? 4600 : 3100) / size, 1.4), inn ? .35 : .2); if (wet) for (let i = 0; i < 7; i++) mixin(q, squish(), .12 * wet, R(0, dur * .7)); return level(q, .8); };
const hiss = (d: number, size: number) => { const o = burst(d, .006, d * .32); const a = filt(o.slice(), 'bp', 3300 / size, 1.1), b = filt(o.slice(), 'bp', 5600 / size, .9), c = filt(o, 'bp', 1200, 1.2); mixin(a, b, .7); mixin(a, c, .5); return level(a, .7); };

export interface Voice { effort: Buf[]; hiss: Buf[]; pain: Buf[]; heavy: Buf[]; wind: Buf[]; ko: Buf[]; strain: Buf[]; groan: Buf[]; inhale: Buf[]; exhale: Buf[]; wetIn: Buf[]; wetOut: Buf[] }
export function makeVoice(mass: number, height: number, id: number): Voice {
  seed(900 + id * 31); const p = 118 * Math.pow(82 / mass, .75) * (1 + .05 * Math.sin(id * 2.3)), s = height / 1.8, C = (dur: number, a: number, b: number, c: number, v: [string, string], air: number, rough: number, loud: number, atk?: number, rel?: number) => voice({ dur: dur * R(.88, 1.14), f0: [p * a * R(.94, 1.07), p * b * R(.94, 1.07), p * c * R(.94, 1.07)], v, air, rough, loud, atk, rel }, s);
  return {
    effort: times(4, i => C(.17, 1.15, 1.35, .9, i & 1 ? ['uh', 'hh'] : ['ah', 'uh'], .42, .25, .75, .012, .7)), hiss: times(4, () => hiss(R(.12, .2), s)),
    pain: times(5, i => C(.24, 1.5, 1.75, 1.0, [['uh', 'ng'], ['eh', 'uh'], ['oh', 'uh'], ['ah', 'uh'], ['uh', 'oo']][i] as [string, string], .22, .4, .85, .008, .6)), heavy: times(4, i => C(.5, 1.7, 2.05, .85, [['ah', 'uh'], ['oh', 'ng'], ['eh', 'uh'], ['uh', 'oh']][i] as [string, string], .2, .75, .9, .01, .65)),
    wind: times(3, () => { const o = C(.4, 1.3, 1.1, .7, ['oo', 'uh'], .74, .3, .9, .006, .8); return mixin(o, hiss(.22, s), .4); }), ko: times(3, () => C(.95, 1.05, .92, .6, ['uh', 'hh'], .7, .5, .75, .02, .85)),
    strain: times(4, i => C(R(.5, .85), 1.35, 1.6 + .1 * i, 1.35, ['ng', i & 1 ? 'eh' : 'ng'], .12, .8, .7, .06, .3)), groan: times(3, i => C(1.15, .85, .95, .68, [['ng', 'uh'], ['uh', 'ng'], ['oh', 'ng']][i] as [string, string], .3, .6, .6, .15, .5)),
    inhale: times(3, () => air(R(.55, .75), true, 0, s)), exhale: times(3, () => air(R(.6, .85), false, 0, s)), wetIn: times(2, () => air(.7, true, .7, s)), wetOut: times(2, () => air(.8, false, 1, s))
  };
}

// ---------------------------------------------------------------- the room
export function impulse(time: number, damp: number, pre: number, id: string): [Buf, Buf] {
  seed(77); const n = Math.ceil((time * 1.15 + pre) * SR), out: [Buf, Buf] = [new Float32Array(n), new Float32Array(n)], p = Math.round(pre * SR);
  for (const ch of [0, 1]) { const o = out[ch]; let l = 0, l2 = 0; for (let i = p; i < n; i++) { const t = (i - p) / SR, u = t / time, a = Math.exp(-6.9 * u), c = Math.max(.02, (1 - damp) * Math.exp(-u * (1.4 + damp * 3.5))); l += c * (nz() - l); l2 += Math.min(1, c * 1.6) * (l - l2); o[i] = l2 * a * Math.min(1, t / .012) * (1 / Math.sqrt(c)); }
    const L = id === 'drydock' ? [.03, .047, .061, .118, .21] : id === 'barn' ? [.006, .011, .017, .023, .031] : [.013, .021, .029, .037, .052, .068]; L.forEach((t, i) => { const s = Math.round((t * (1 + (ch ? .07 : -.05) * Math.sin(i * 7)) + .002) * SR); for (let j = 0; j < 26 && s + j < n; j++) o[s + j] += nz() * Math.exp(-j / 7) * (.85 / (1 + i * .4)); }); let e = 0; for (const v of o) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) o[i] *= g; }
  return out;
}
/** Seamless background loop for a venue. */
export function ambience(id: string): Buf {
  seed(id.length * 97); const T = 9, X = 1.2, x = make(T + X); let b = 0, b2 = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR, w = nz(); b = .997 * b + .03 * w; b2 = .985 * b2 + .06 * w; x[i] = id === 'cistern' ? b * (.8 + .2 * Math.sin(t * .9)) + .05 * b2 : id === 'drydock' ? b * .5 + w * .055 + b2 * .2 * (.8 + .3 * Math.sin(t * .7)) : b * (.5 + .5 * Math.sin(t * .69) ** 2) + b2 * .12 * Math.sin(t * 1.05 + 1) ** 2; }
  if (id === 'cistern') { filt(x, 'lp', 900); for (let i = 0; i < 9; i++) mixin(x, drip(), .05, R(.3, T - .5)); } if (id === 'drydock') { filt(x, 'hp', 60); for (let i = 0; i < 700; i++) mixin(x, filt(burst(.012, .0003, .0012), 'bp', R(1800, 6000), 1.3), R(.02, .16), R(0, T)); } if (id === 'barn') filt(x, 'lp', 1300);
  const n = T * SR, o = x.slice(0, n), f = X * SR; for (let i = 0; i < f; i++) { const u = i / f; o[i] = x[i] * Math.sin(u * Math.PI / 2) + x[n + i] * Math.cos(u * Math.PI / 2); } return level(o, .7);
}
const drip = () => { const o = make(.22), f = R(900, 1900); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += TAU * f * (1 + 3.2 * t) / SR; o[i] = Math.sin(ph) * Math.exp(-t / .03) * Math.min(1, t / .002); } return level(o); };
const creak = () => { const o = make(1.1); let t = .02; while (t < 1) { modes(o, [[R(280, 330), .012, .6], [R(610, 700), .008, .5], [1250, .004, .3]], t); t += .012 + .03 * Math.abs(Math.sin(t * 4)) * rnd(); } return level(o, .7); };
const horn = () => { const o = make(3.4); for (let i = 0; i < o.length; i++) { const t = i / SR, e = Math.min(1, t / .35) * Math.min(1, (3.4 - t) / 1.4); let v = 0; for (let h = 1; h < 7; h++) v += Math.sin(TAU * 92 * h * t + h) / (h * h * .6); o[i] = v * e; } return level(filt(o, 'lp', 420)); };

export type Bank = Record<string, Buf[]>;
/** Builds the whole library in small steps so loading can report progress. */
export function* buildBank(): Generator<number, Bank> {
  seed(4711); const b: Bank = {}, jobs: [string, () => Buf[]][] = [
    ['thump', () => [52, 58, 64, 72].map(thump)], ['slap', () => [.7, .85, 1, 1.15, 1.3].map(slap)], ['knock', () => [420, 520, 640, 780].map(knock)], ['ribs', () => [128, 145, 162].map(f => cavity(f, .055))], ['gut', () => [74, 84, 96].map(f => cavity(f, .07))], ['teeth', () => times(4, teeth)], ['crack', () => times(4, () => crack(0))], ['crunch', () => times(3, () => crack(1))], ['squish', () => times(4, squish)],
    ['whoosh', () => [520, 640, 760].map(f => whoosh(f, .24))], ['swing', () => [260, 320, 390].map(f => whoosh(f, .4))], ['step_stone', () => times(5, () => sole('stone'))], ['step_steel', () => times(5, () => sole('steel'))], ['step_wood', () => times(5, () => sole('wood'))], ['scuff_wood', () => times(3, () => scuff('wood'))], ['scuff_stone', () => times(3, () => scuff('stone'))], ['splash', () => [.4, .8, 1.2].map(splash)],
    ['wood', () => [170, 205, 250].map(f => wood(f))], ['plank', () => [96, 112].map(f => wood(f, 1.5))], ['metal', () => [148, 176].map(f => metal(f, 1))], ['tin', () => [410, 520].map(f => metal(f, .5))], ['straw', () => times(3, straw)], ['fall', () => times(3, bodyfall)], ['bell', () => [bell()]], ['clack', () => times(2, clack)], ['heart', () => [heart()]], ['cloth', () => times(3, cloth)], ['drip', () => times(4, drip)], ['creak', () => times(2, creak)], ['horn', () => [horn()]]];
  for (let i = 0; i < jobs.length; i++) { b[jobs[i][0]] = jobs[i][1](); yield (i + 1) / jobs.length; } return b;
}
