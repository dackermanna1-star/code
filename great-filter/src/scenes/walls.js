'use strict';
// 1:24 - 1:37. The steps become walls; the camera flies through them with a crowd that keeps
// getting smaller. Then the only question left: which side are we on?
const { clamp, lerp, TAU, ease, seg, hit, rng, noise1, C, lin, mix, css } = require('../lib');
const { say, font, disc, ring } = require('../stage');

const PAPER = [ // near to far
  { col: C.vermillion, fg: C.cream }, { col: C.marigold, fg: C.ink }, { col: C.cream, fg: C.ink }, { col: C.rose, fg: C.ink },
  { col: C.cobalt, fg: C.cream }, { col: C.mint, fg: C.ink }, { col: C.vermillion, fg: C.cream }, { col: C.navy, fg: C.cream },
];
const NW = PAPER.length, FOC = 1000, T0 = 68;
// the tunnel was drawn on a clock where it opens at 66 and passes one wall a second from 68
const OPEN = 84.4, FIRST = 86.95, LAST = 91.9, SIDE = 92.72, END = 97.45;
const clock = (t) => (t < FIRST ? 68 - ((FIRST - t) * 2) / (FIRST - OPEN) : t < LAST ? 68 + ((t - FIRST) * 7) / (LAST - FIRST) : 75 + ((t - LAST) * 1.2) / (SIDE - LAST));
const WALLS = Array.from({ length: NW }, (_, i) => FIRST + (i * (LAST - FIRST)) / 7);
const holeR = (i) => 0.44 - 0.022 * i;
const wob = rng(8), HX = [], HY = []; for (let i = 0; i <= NW + 2; i++) { HX.push(i === 0 || i >= NW ? 0 : wob.range(-0.2, 0.2)); HY.push(i === 0 || i >= NW ? 0 : wob.range(-0.13, 0.13)); }
const along = (A, z) => { const q = clamp(z, 0, NW + 1.99), i = Math.floor(q), f = ease.io(q - i); return lerp(A[i], A[i + 1], f); };
const camZ = (t) => { if (t < T0) return -0.95 + 0.95 * seg(t, T0 - 1, T0, ease.inQuad); const x = Math.min(t - T0, 7), f = x - Math.floor(x); let z = x + 0.1 * Math.sin(TAU * f); if (t > T0 + 7) z = 7 + 1.05 * ease.outCubic(clamp((t - T0 - 7) / 2)); return z; };

const CROWD = (() => {
  const R = rng(33), out = []; const alive = [1500, 620, 260, 110, 46, 20, 9, 4];
  let n = 0; for (let w = 0; w < NW; w++) { const die = alive[w] - (alive[w + 1] || 0); for (let k = 0; k < die; k++) { const path = []; for (let j = -1; j <= w; j++) { const a = R() * TAU, h = holeR(Math.max(0, j)); let r = j < w ? h * 0.84 * Math.sqrt(R()) : h * (1.12 + 2.3 * R() ** 1.3); if (j === -1) r = h * (0.5 + 3 * R()); path.push([Math.cos(a) * r, Math.sin(a) * r]); } out.push({ w, path, lead: R.range(0.25, 1.5), r: R.range(0.006, 0.013), col: R.pick([C.ink, C.ink, C.cream, C.cream, C.rose, C.mint, C.sky, C.marigold]), h: R() }); n++; } }
  return out;
})();

function tunnel(S, t) {
  const cz = camZ(t), cx = along(HX, cz + 0.35), cy = along(HY, cz + 0.35);
  const kick = t >= T0 && t < T0 + 7.6 ? hit((t - T0) % 1, 0, 7) : 0;
  S.bg(C.night, C.ink, 960, 540, 900);
  S.camera(noise1(t * 25, 1) * 7 * kick, noise1(t * 25, 2) * 7 * kick, 1, 0.05 * Math.sin((t - 66) * 0.7) * seg(t, 67, 69));
  const P = (x, y, d) => [960 + ((x - cx) * FOC) / d, 540 + ((y - cy) * FOC) / d];
  S.layer((c) => {
    const pts = []; // resolve the crowd
    for (const p of CROWD) {
      const z = cz + p.lead + 0.15 * Math.sin(t * 2 + p.h * 9); const wz = p.w; const stuck = z >= wz; const zz = Math.min(z, wz - 0.004); if (zz - cz < 0.05) continue;
      const q = clamp(zz + 1, 0, p.path.length - 1), i = Math.min(p.path.length - 2, Math.floor(q)), f = ease.io(q - i); const ax = i === 0 ? 0 : HX[i - 1], ay = i === 0 ? 0 : HY[i - 1], bx = HX[i], by = HY[i];
      const A = p.path[i], B = p.path[i + 1] || p.path[i]; const x = lerp(ax + A[0], bx + B[0], f), y = lerp(ay + A[1], by + B[1], f);
      pts.push({ z: zz, x, y, r: p.r * (stuck ? 1 + 1.1 * Math.exp(-(z - wz) * 7) : 1), col: p.col, seg: Math.ceil(zz), over: stuck });
    }
    const group = Array.from({ length: NW + 2 }, () => []); for (const p of pts) group[clamp(p.over ? Math.round(p.z + 0.004) : Math.ceil(p.z), 0, NW + 1)].push(p);
    const drawPts = (g) => { g.sort((a, b) => b.z - a.z); for (const p of g) { const d = p.z - cz; const [x, y] = P(p.x, p.y, d); const near = clamp((d - 0.05) / 0.12); disc(c, x, y, (p.r * FOC) / d, p.col, near); } };
    const hero = () => { const d = 0.62 + 0.03 * Math.sin(t * 3), zz = cz + d; const [x, y] = P(along(HX, zz), along(HY, zz), d); const k = seg(t, 66, 66.6); return [x, y, lerp(12, 19, k)]; };
    const heroZ = cz + 0.62; let heroDone = false; const [hx, hy, hr] = hero();
    const drawHero = () => { heroDone = true; ring(c, hx, hy, hr + 9, 4, C.ink, 0.9 * seg(t, 66, 66.6) * (1 - seg(t, 75, 75.6))); disc(c, hx, hy, hr + 6, C.cream, seg(t, 66, 66.6) * (1 - seg(t, 75, 75.6))); disc(c, hx, hy, hr, C.marigold); };
    for (let i = NW - 1; i >= 0; i--) {
      const d = i - cz; if (!heroDone && heroZ > i) drawHero();
      if (d <= 0.012) continue;
      const shut = ease.outExpo(clamp((t - 66 - (i) * 0.155) / 0.75)); if (shut <= 0) continue; // walls iris in one after another
      const [x, y] = P(HX[i], HY[i], d), R = lerp(1500, (holeR(i) * FOC) / d, shut), db = d + 0.05, [bx, by] = P(HX[i], HY[i], db), Rb = lerp(1500, (holeR(i) * FOC) / db, shut);
      const col = PAPER[i].col;
      if (R < 1700) { // soft shadow this sheet throws on whatever is behind it
        const sx = x + R * 0.03, sy = y + R * 0.07, g = c.createRadialGradient(sx, sy, R * 0.6, sx, sy, R * 1.04); g.addColorStop(0, css(C.ink, 0)); g.addColorStop(0.7, css(C.ink, 0.16)); g.addColorStop(1, css(C.ink, 0.5)); c.fillStyle = g; c.beginPath(); c.arc(x, y, R + 2, 0, TAU); c.fill();
      }
      const sheet = (px, py, r, f) => { c.fillStyle = css(f); c.beginPath(); c.rect(-300, -300, 2520, 1680); c.arc(px, py, r, 0, TAU, true); c.fill('evenodd'); };
      const fog = clamp((d - 1.2) / 9) * 0.35;
      if (Rb < 1700) sheet(bx, by, Rb, mix(col, C.ink, 0.3 + fog * 0.5)); sheet(x, y, R, mix(col, C.ink, fog));
      drawPts(group[i]); group[i] = [];
    }
    if (!heroDone) drawHero();
    drawPts(group[NW]);
  });
  // caption colour follows whichever sheet fills the frame
  S.camera();
  // the next sheet slides under the caption a little before the camera reaches it
  const ci = (q) => (q < NW ? PAPER[q].fg : C.cream), flip = t - T0 + 0.54, cn = Math.max(0, Math.floor(flip) + 1);
  const fg = cn === 0 ? C.cream : mix(ci(cn - 1), ci(cn), seg(flip - Math.floor(flip), 0, 0.12));
  const passed = t < T0 + 1 ? 0 : Math.min(7, Math.floor(t - T0));
  S.layer((c) => {
    const N = ['1,000,000,000', '40,000,000', '2,000,000', '90,000', '4,000', '200', '9', '1'];
    if (t >= T0 && t < 76.2) { const i = passed, at = T0 + i; tally(c, t, N[i], at, fg); font(c, 50, 600, 108); c.textAlign = 'left'; c.fillStyle = css(fg, seg(t, 68, 68.25) * (1 - seg(t, 75.85, 76.2))); c.textBaseline = 'alphabetic'; c.fillText(i === 7 ? 'world left' : 'worlds still going', 118, 806); }
  });
  S.post.bloom = 0.25; S.post.split = 0.001 + 0.007 * kick; S.post.vignette = 0.2; S.post.grain = 0.019;
}
function tally(c, t, str, at, col) {
  const size = 170, cell = 0.755 * size, comma = 0.3 * size, al = 1 - seg(t, 75.85, 76.2); let px = 112; font(c, size, 900, 112); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = css(col, al);
  c.save(); c.beginPath(); c.rect(0, 978 - size * 0.86, 1920, size * 1.04); c.clip();
  for (let i = 0; i < str.length; i++) { const w = str[i] === ',' ? comma : cell, k = ease.outExpo(clamp((t - at - i * 0.012) / 0.4)); c.fillText(str[i], px + w * (str[i] === ',' ? 0.42 : 0.5), 978 - (1 - k) * size); px += w; }
  c.restore(); c.textAlign = 'left';
}

// The thread of steps, our bead, and the wall that turns out to be behind us
const SWING = [[93.55, 1290], [96.35, 560]];
function wallX(t) {
  let x = 2100; for (const [at, to] of SWING) { if (t < at) break; x = lerp(x, to, ease.outExpo(clamp((t - at) / 0.6))); }
  return x - 16 * clamp(t - SWING[0][0], 0, 3) - 30 * Math.max(0, t - SWING[1][0]);
}
function side(S, t) {
  const x = wallX(t), split = t >= SWING[0][0];
  S.bg(mix(C.ink, C.night, seg(t, SIDE, SIDE + 0.6)), C.ink, 960, 540, 1100);
  const jolt = SWING.reduce((s, [a]) => s + hit(t, a + 0.08, 9), 0); S.camera(noise1(t * 30, 8) * 9 * jolt, noise1(t * 30, 9) * 4 * jolt);
  if (split) S.layer((c) => {
    const L = c.createLinearGradient(x - 1500, 0, x, 0); L.addColorStop(0, css('#A3142A')); L.addColorStop(1, css('#E03A2A')); c.fillStyle = L; c.fillRect(-100, -100, x + 100, 1300);
    const Q = c.createLinearGradient(x, 0, x + 1500, 0); Q.addColorStop(0, css('#12B5A6')); Q.addColorStop(1, css(C.teal)); c.fillStyle = Q; c.fillRect(x, -100, 2100 - x, 1300);
  });
  S.layer((c) => {
    const k = seg(t, SIDE - 0.05, SIDE + 0.75, ease.outExpo), dx = 118; // the thread of nine returns
    c.fillStyle = css(C.cream, 0.75); c.fillRect(960 - 7 * dx * k, 538.5, 8 * dx * k, 3); for (let i = 1; i < 8; i++) disc(c, 960 - i * dx * k, 540, 11 * k, C.cream);
    ring(c, 960 + dx * k, 540, 12 * k, 3.5, C.cream, k); disc(c, 960 + dx * k, 540, 9.5 * k, split ? (x < 960 + dx ? '#12A79F' : '#DB382A') : C.ink, k);
    if (split) { c.fillStyle = css(C.ink); c.fillRect(x - 17, -100, 34, 1300); }
    const p = 1 + 0.25 * hit(t, SWING[1][0] + 0.12, 5); disc(c, 960, 540, 35 * p, C.cream, seg(t, SIDE, SIDE + 0.3)); disc(c, 960, 540, 26 * p, C.marigold);
    SWING.forEach(([a], i) => { const u = t - a, b = i ? 99 : SWING[1][0]; if (u < 0 || t >= b) return; const z = 1 + 0.12 * Math.exp(-u * 12); c.save(); c.translate(x + (i ? 70 : -70), 900); c.scale(z, z); say(c, 5, i ? 'Behind us' : 'Ahead?', 0, 0, { size: 190, wght: 900, wdth: 116, align: i ? 'left' : 'right', a: 0 }); c.restore(); });
  });
  if (!split) { S.glow(960, 540, 380, lin(C.marigold), 0.55 * seg(t, SIDE, SIDE + 0.5)); S.flush('add'); }
  S.post.bloom = split ? 0 : 0.8; S.post.split = 0.001 + 0.008 * jolt; S.post.vignette = split ? 0.14 : 0.3; S.post.grain = 0.018;
}

const walls = (S, t) => (t < SIDE ? tunnel(S, clock(t)) : side(S, t));
module.exports = { walls, WALL_AT: { OPEN, WALLS, SIDE, SWING: SWING.map((x) => x[0]), END } };
