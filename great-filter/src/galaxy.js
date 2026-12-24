'use strict';
// One procedural galaxy, shared by the opening, the colonisation wave and the finale.
// Units: 1 = 50,000 light-years. The Sun sits at SUN.
const { rng, TAU, lerp, clamp, lin, mix, C, noise2 } = require('./lib');

const PITCH = Math.tan((15.5 * Math.PI) / 180);
const armAngle = (r) => Math.log(Math.max(r, 0.02) / 0.1) / PITCH;
const sunR = 0.53, sunA = armAngle(sunR) + 0.1;
const SUN = { x: Math.cos(sunA) * sunR, y: Math.sin(sunA) * sunR };

function build(N = 62000) {
  const R = rng(20);
  const x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), s = new Float32Array(N), a = new Float32Array(N);
  const col = new Float32Array(N * 3);
  const core = lin('#FFD9A0'), warm = lin('#FF9E6B'), arm = lin('#6E95FF'), pale = lin('#CFE0FF'), hii = lin('#FF6FA0'), deep = lin('#3350F0');
  for (let i = 0; i < N; i++) {
    const kind = R(); let r, th, zz;
    if (kind < 0.17) { r = Math.abs(R.gauss()) * 0.105; th = R() * TAU; zz = R.gauss() * 0.05 * Math.exp(-r * 4); }
    else {
      r = Math.min(1.12, 0.09 - Math.log(1 - R() * 0.965) * 0.29); zz = R.gauss() * 0.011;
      if (kind < 0.80) {
        const major = R() < 0.68; const k = (R() * 2) | 0; const spread = (major ? 0.15 : 0.23) * (0.45 + 0.75 * r);
        th = armAngle(r) + k * Math.PI + (major ? 0 : Math.PI / 2 + 0.25) + (R.gauss() * spread) / Math.max(r, 0.16) * 0.62;
      } else th = R() * TAU;
    }
    x[i] = Math.cos(th) * r + R.gauss() * 0.006; y[i] = Math.sin(th) * r + R.gauss() * 0.006; z[i] = zz;
    const m = R(); s[i] = 0.62 + 0.75 * m ** 6 + (m > 0.992 ? 1.4 : 0); a[i] = (0.2 + 0.5 * R() ** 2) * (m > 0.992 ? 2 : 1) * lerp(0.62, 1, clamp(r * 2));
    let c = r < 0.16 ? core : R() < clamp(1.25 - r * 2.6) ? warm : R() < 0.5 ? arm : R() < 0.45 ? pale : deep;
    if (r > 0.2 && noise2(x[i] * 16, y[i] * 16, 4) > 0.55 && R() < 0.7) { c = hii; a[i] *= 1.5; }
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  return { N, x, y, z, s, a, col };
}

let shared = null;
const galaxy = () => (shared ||= build());

module.exports = { galaxy, SUN };
