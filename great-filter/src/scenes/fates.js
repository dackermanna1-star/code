'use strict';
// 1:37 - 2:00. If the wall is behind us; if it is ahead; and the quiet the film opened on.
const { clamp, lerp, TAU, ease, seg, spring, hit, rng, hash, noise1, C, lin, mix, ramp, css } = require('../lib');
const { say, disc, ring, line } = require('../stage');

const BLOOM = 97.45, OPENS = 100.25, AHEAD = 103.4, CRASH = 112.4, RELIT = 113.75, OUT = 119.3;
const beat = (t, d = 6) => Math.exp(-((t * 2) % 1) * 0.5 * d);

// ---- Behind us: everything blooms
const GOLD = 2.399963;
function behind(S, t) {
  const u = t - BLOOM, second = seg(t, OPENS - 0.24, OPENS + 0.2, ease.inCubic), b = 0.6 * beat(t, 7);
  const CX = 960, CY = 540;
  S.bg('#10A79B', C.teal, CX, CY, 1200);
  S.camera(noise1(t * 30, 1) * 10 * hit(t, BLOOM, 5), 0, 1 + 0.025 * b * (u > 0.4 ? 1 : 0));
  const rays = (c, n, rot, a, col, len = 1700) => { c.fillStyle = css(col, a); for (let i = 0; i < n; i++) { const q = rot + (i / n) * TAU, w = (TAU / n) * 0.25; c.beginPath(); c.moveTo(CX, CY); c.lineTo(CX + Math.cos(q - w) * len, CY + Math.sin(q - w) * len); c.lineTo(CX + Math.cos(q + w) * len, CY + Math.sin(q + w) * len); c.closePath(); c.fill(); } };
  const flower = (c, tt, N, sp, size, cols, spin, grow) => {
    for (let i = N - 1; i >= 0; i--) {
      const k = spring(tt - i * grow, 2, 7); if (k <= 0.01) continue; const push = 1 + 0.05 * b * Math.sin(i * 0.02);
      const r = sp * Math.sqrt(i + 0.6) * push * lerp(0.7, 1, k), a = i * GOLD + spin; const q = i / N, sz = size * (0.42 + 0.75 * Math.sqrt(q)) * k * (1 + 0.22 * Math.sin(tt * 6 - Math.sqrt(i) * 0.7));
      disc(c, CX + Math.cos(a) * r, CY + Math.sin(a) * r, sz, ramp(cols, q));
    }
  };
  S.layer((c) => {
    rays(c, 18, u * 0.22, 0.42 * seg(u, 0.05, 0.5), C.mint);
    for (let i = 0; i < 7; i++) { const at = i * 0.5, e = u - at; if (e > 0 && e < 1.6) ring(c, CX, CY, 60 + 1200 * ease.outCubic(e / 1.6), 26 * (1 - e / 1.6), i % 2 ? C.cream : C.mint, 0.75); }
    flower(c, u - 0.02, 520, 17.5, 12, [C.marigold, C.marigold, '#FF8A3D', C.vermillion, C.rose, C.cream], u * 0.35, 0.0035);
    const d0 = 1 - seg(u, 0.12, 0.5); if (d0 > 0) { disc(c, 960, 540, 35 * d0, C.cream); disc(c, 960, 540, 26 * d0, C.marigold); }
    const wx = lerp(533, -400, ease.outExpo(clamp(u / 0.7))); if (wx > -40) { c.fillStyle = css(C.ink); c.fillRect(wx - 17, -100, 34, 1300); }
  });
  if (t > OPENS - 0.3) S.layer((c) => { // the second half opens out of the first like an iris
    c.save(); c.beginPath(); c.arc(CX, CY, 10 + 1500 * second, 0, TAU); c.clip();
    c.fillStyle = css(C.marigold); c.fillRect(-300, -300, 2600, 1800); rays(c, 24, -t * 0.25, 0.5, '#FFD05E');
    const v = t - OPENS + 0.15; for (let i = 0; i < 9; i++) { const e = v - i * 0.5; if (e > 0 && e < 1.8) ring(c, CX, CY, 40 + 1300 * ease.outCubic(e / 1.8), 30 * (1 - e / 1.8), i % 2 ? C.vermillion : C.cream, 0.8); }
    flower(c, v, 900, 34, 17, [C.cream, C.cream, C.vermillion, C.rose, C.cobalt, C.teal, C.mint, C.cream], -t * 0.3, 0.0021);
    c.restore();
  });
  S.post.bloom = 0; S.post.split = 0.001 + 0.012 * hit(t, BLOOM, 5) + 0.006 * hit(t, OPENS, 6); S.post.vignette = 0.12; S.post.grain = 0.019;
}

// ---- Ahead of us: every lane ends in the same place
const WALL = 1540;
const LANES = (() => { // the first two ends and the sixth are strikes in the score
  const R = rng(21), n = 13, out = []; const ends = [104.45, 105.55, 106.1, 106.98, 107.3, 107.85, 108.4, 108.75, 109.2, 109.65, 110.12, 110.5]; const order = [2, 10, 5, 12, 0, 8, 3, 11, 7, 1, 9, 4];
  for (let i = 0; i < n; i++) out.push({ y: 90 + i * 75, col: R.pick([C.rose, C.mint, C.sky, C.cream]), me: i === 6 });
  order.forEach((l, k) => { out[l].end = ends[k]; out[l].v = R.range(420, 760); });
  for (const L of out) L.sp = Array.from({ length: 26 }, () => [-Math.abs(R.gauss()) * 380 - 40, R.gauss() * 300, R.range(2.5, 7), R.range(0.5, 1.2)]);
  return out;
})();
const meX = (t) => lerp(330, WALL - 21, seg(t, AHEAD, CRASH, (x) => 0.86 * x ** 1.1 + 0.14 * x ** 9));
function ahead(S, t) {
  const hb = (t - AHEAD) % 0.92, pulse = Math.max(hit(hb, 0, 7), 0.6 * hit(hb, 0.24, 9)), zoom = seg(t, 107.4, CRASH, ease.ioCubic);
  S.bg(mix('#5A0B20', '#8E1226', 0.3 * pulse), C.wine, WALL - 100, 540, 1350);
  const z = 1 + 1.3 * zoom, fx = lerp(960, lerp(meX(t), WALL, 0.55), zoom), fy = 540, oy = 540;
  const jolt = LANES.reduce((s, l) => s + (l.end ? hit(t, l.end, 9) : 0), 0);
  // everything in this shot is laid out in lane space, then framed by (fx, fy, z)
  const X = (x) => 960 + (x - fx) * z, Y = (y) => oy + (y - fy) * z; S.camera(noise1(t * 34, 2) * 7 * jolt, noise1(t * 34, 3) * 5 * jolt);
  S.layer((c) => {
    for (const l of LANES) {
      line(c, X(-200), Y(l.y), X(WALL), Y(l.y), 2, C.cream, 0.13);
      const hx = l.me ? meX(t) : Math.min(WALL - 14, WALL - 14 - (l.end - t) * l.v), dead = !l.me && t > l.end, da = dead ? 0.22 + 0.6 * hit(t, l.end, 3) : 0.85;
      const g = c.createLinearGradient(X(hx - 620), 0, X(hx), 0); g.addColorStop(0, css(l.me ? C.marigold : l.col, 0)); g.addColorStop(1, css(l.me ? C.marigold : l.col, da * (dead ? 0.4 : 0.8))); c.strokeStyle = g; c.lineWidth = (l.me ? 9 : 5) * z; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(hx - 620), Y(l.y)); c.lineTo(X(hx), Y(l.y)); c.stroke();
      if (!dead) disc(c, X(hx), Y(l.y), (l.me ? 19 + 4 * pulse : 13) * z, l.me ? C.marigold : l.col); if (l.me) ring(c, X(hx), Y(l.y), (27 + 26 * (1 - pulse)) * z, 3, C.marigold, 0.7 * pulse);
      if (dead) { const s = 11 * z, k = ease.outExpo(clamp((t - l.end) / 0.3)); line(c, X(hx - 8) - s * k, Y(l.y) - s * k, X(hx - 8) + s * k, Y(l.y) + s * k, 4.5 * z, C.cream, 0.55); line(c, X(hx - 8) - s * k, Y(l.y) + s * k, X(hx - 8) + s * k, Y(l.y) - s * k, 4.5 * z, C.cream, 0.55); }
    }
  });
  const v = lin(C.vermillion), hot = 1.5 + 0.9 * Math.min(1.5, jolt) + 0.5 * pulse;
  S.layer((c) => { c.fillStyle = css(C.vermillion); c.fillRect(X(WALL), -200, 30 * z, 1500); }, 1, hot);
  for (const l of LANES) if (l.end && t > l.end && t < l.end + 1.2) { const e = t - l.end, q = lin(l.col); S.glow(X(WALL - 10), Y(l.y), 190 * z, v, 1.6 * Math.exp(-e * 6)); for (const p of l.sp) { const a = 1 - e / p[3]; if (a > 0) S.dot(X(WALL - 14 + p[0] * e * (1 - 0.3 * e)), Y(l.y + p[1] * e + 260 * e * e), p[2] * z * (0.4 + 0.6 * a), [q[0] * 1.6, q[1] * 1.6, q[2] * 1.6], a); } }
  S.flush('add');
  S.post.bloom = 1.05; S.post.split = 0.0015 + 0.004 * Math.min(1.4, jolt) + 0.006 * seg(t, 110.6, CRASH); S.post.exposure = 1 + 0.1 * pulse; S.post.vignette = 0.4;
}

// ---- Quiet. Black, then one star again; and at the edge of the frame, the wall
function silence(S, t) {
  const drift = (t - CRASH) * 9, up = seg(t, CRASH + 0.55, RELIT + 0.9), out = seg(t, OUT, OUT + 0.1), dark = 1 - seg(t, OUT + 0.05, OUT + 0.55);
  S.bg(mix(C.ink, C.night, 0.7 * up * dark), C.ink, 960, 540, 1150);
  for (let i = 0; i < 620; i++) { const d = 0.25 + hash(i + 31) * 0.9, x = ((hash(i) * 2300 - drift * d) % 2300 + 2300) % 2300 - 190, y = hash(i + 1500) * 1080, tw = 0.75 + 0.25 * Math.sin(t * (1 + 2 * hash(i + 9)) + i); S.dot(x, y, 0.8 + 2.1 * hash(i + 200) ** 4, hash(i + 77) > 0.75 ? lin(C.rose) : [0.78, 0.85, 1], (0.15 + 0.65 * hash(i + 7)) * tw * up * lerp(0.55, 1, dark)); }
  // the same flame as the first shot: struck, steadies, gutters in the draught, goes out
  const gut = seg(t, OUT - 0.35, OUT) * (0.35 * noise1(t * 30, 6) - 0.2), m = lin(C.marigold), k = spring(t - RELIT, 1.6, 5) * (1 - out), r = 21 * k * (1 + 0.05 * noise1(t * 11, 3) + gut);
  if (t > RELIT && r > 0) { S.glow(960, 540, r * 17, m, 0.62 * (0.85 + 0.15 * Math.sin(t * 2))); S.dot(960, 540, r, [m[0] * 1.35, m[1] * 1.35, m[2] * 1.35 + 0.05], 1); } S.flush('add');
  S.layer((c) => {
    for (const at of [RELIT, 117.05]) if (t > at && t < at + 2.6) { const q = (t - at) / 2.6; ring(c, 960, 540, 14 + 760 * ease.outCubic(q), 2.4 * (1 - q) + 0.4, C.marigold, 0.75 * (1 - q) ** 2 * (1 - out)); }
    say(c, t, 'Music: Holst, The Planets. United States Air Force Heritage of America Band.', 960, 1000, { size: 26, wght: 480, color: C.sky, alpha: 0.8, a: 114.4, b: 117.6, stagger: 0.003 });
  });
  // it was there the whole time
  const g = seg(t, 116.9, 118.8, ease.ioCubic) * dark; if (g > 0) { const x = 1935 - 22 * g; S.glow(x + 30, 540, 900, lin(C.vermillion), 0.5 * g); S.flush('add'); S.layer((c) => { c.fillStyle = css(C.vermillion); c.fillRect(x, -60, 40, 1200); }, g, 2); }
  S.post.fade = seg(t, CRASH + 0.35, CRASH + 0.6) * (1 - seg(t, 119.6, 119.95)); S.post.bloom = 0.9; S.post.split = 0.0012;
}

const fates = (S, t) => (t < AHEAD ? behind(S, t) : t < CRASH ? ahead(S, t) : silence(S, t));
module.exports = { fates, LANES, FATE_AT: { BLOOM, OPENS, AHEAD, CRASH, RELIT, OUT } };
