// Where the sun stands over Los Angeles (34 N, late August) at a given hour, and how the air and the film react to it.
import { DEG, clamp, smooth, lerp } from '../core/math.js';
const LAT = 34.03 * DEG, DEC = 9.5 * DEG, NOON = 12.92;
export function sunAt(h) { // +X is east, +Z is south
  const H = (h - NOON) * 15 * DEG, e = -Math.sin(H) * Math.cos(DEC), n = Math.cos(LAT) * Math.sin(DEC) - Math.sin(LAT) * Math.cos(DEC) * Math.cos(H), u = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H); return [e, u, -n];
}
export const TIMES = [['Morning', 9.4], ['Midday', 12.6], ['Golden hour', 18.35], ['Dusk', 19.45], ['Night', 21.2]];
export function label(h) { const m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return [`${((a + 11) % 12) + 1}:${String(b).padStart(2, '0')}`, a < 12 ? 'AM' : 'PM']; }
export function describe(h) { return h < 6.2 ? 'Before sunrise' : h < 7.4 ? 'Sunrise' : h < 11.2 ? 'Morning' : h < 14 ? 'Midday' : h < 17.4 ? 'Afternoon' : h < 19.1 ? 'Golden hour' : h < 19.9 ? 'Dusk' : 'Night'; }
export function apply(R, h, haze) { // haze 0..1 from the slider
  const d = sunAt(h), low = 1 - smooth(0.05, 0.42, d[1]), day = smooth(-0.1, 0.05, d[1]); R.env.haze = lerp(0.12, 1.55, haze * haze) + 0.22 * low * day; R.env.fog = lerp(0.7e-4, 4.2e-4, haze * haze) * (1 + 0.5 * low);
  R.grade.warm = 0.10 + 0.05 * low * day; R.grade.exp = 0.42 * lerp(0.72, 1, smooth(-0.18, 0.02, d[1])); R.setTime({ dir: d }); return d;
}
void clamp;
