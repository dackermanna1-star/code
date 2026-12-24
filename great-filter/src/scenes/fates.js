'use strict';
// 1:28 - 2:00. If the wall is behind us; if it is ahead; why a Martian microbe would be
// terrible news; and the quiet that the film opened on.
const { clamp, lerp, TAU, ease, seg, win, spring, hit, rng, hash, noise1, C, lin, mix, ramp, css } = require('../lib');
const { say, font, disc, ring, line } = require('../stage');
const { capsule } = require('./steps');

const CAP = { size: 104, wght: 840, wdth: 110, align: 'left', stagger: 0.012, dur: 0.6, out: 0.35 };
const beat = (t, d = 6) => Math.exp(-((t * 2) % 1) * 0.5 * d);

// ---- 1:28. Behind us: everything blooms
const GOLD = 2.399963;
function behind(S, t) {
  const u = t - 88, second = seg(t, 91.86, 92.3, ease.inCubic), b = beat(t, 7);
  const CX = 960, CY = 430;
  S.bg('#10A79B', C.teal, CX, CY, 1200);
  S.camera(noise1(t * 30, 1) * 10 * hit(t, 88, 5), 0, 1 + 0.025 * b * (u > 0.4 ? 1 : 0));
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
    for (let i = 0; i < 9; i++) { const at = i * 0.5, e = u - at; if (e > 0 && e < 1.6) ring(c, CX, CY, 60 + 1200 * ease.outCubic(e / 1.6), 26 * (1 - e / 1.6), i % 2 ? C.cream : C.mint, 0.75); }
    flower(c, u - 0.02, 520, 17.5, 12, [C.marigold, C.marigold, '#FF8A3D', C.vermillion, C.rose, C.cream], u * 0.35, 0.0035);
    const d0 = 1 - seg(u, 0.12, 0.5); if (d0 > 0) { disc(c, 960, lerp(430, 540, 1 - seg(u, 0, 0.25)), 35 * d0, C.cream); disc(c, 960, lerp(430, 540, 1 - seg(u, 0, 0.25)), 26 * d0, C.marigold); }
    const wx = lerp(960, -400, ease.outExpo(clamp(u / 0.7))); if (wx > -40) { c.fillStyle = css(C.ink); c.fillRect(wx - 17, -100, 34, 1300); }
  });
  if (t > 91.8) S.layer((c) => { // the second half opens out of the first like an iris
    c.save(); c.beginPath(); c.arc(CX, CY, 10 + 1500 * second, 0, TAU); c.clip();
    c.fillStyle = css(C.marigold); c.fillRect(-300, -300, 2600, 1800); rays(c, 24, -t * 0.25, 0.5, '#FFD05E');
    const v = t - 91.95; for (let i = 0; i < 9; i++) { const e = v - i * 0.5; if (e > 0 && e < 1.8) ring(c, CX, CY, 40 + 1300 * ease.outCubic(e / 1.8), 30 * (1 - e / 1.8), i % 2 ? C.vermillion : C.cream, 0.8); }
    flower(c, v, 900, 34, 17, [C.cream, C.cream, C.vermillion, C.rose, C.cobalt, C.teal, C.mint, C.cream], -t * 0.3, 0.0021);
    c.restore();
  });
  S.layer((c) => { // caption plate keeps the words clear of the bloom
    const g1 = win(t, 88.2, 91.95, 0.4, 0.2), g2 = win(t, 92.2, 96, 0.4, 0.15);
    const plate = (col, a) => { const g = c.createLinearGradient(0, 740, 0, 930); g.addColorStop(0, css(col, 0)); g.addColorStop(1, css(col, 0.96 * a)); c.fillStyle = g; c.fillRect(-60, 740, 2040, 400); };
    if (g1 > 0) plate(C.teal, g1); if (g2 > 0) plate(C.marigold, g2);
    say(c, t, 'Behind us? Then we made it.', 110, 978, { ...CAP, a: 88.35, b: 91.9 });
    say(c, t, 'And the whole galaxy is open.', 110, 978, { ...CAP, color: C.ink, a: 92.3, b: 95.95 });
  });
  S.post.bloom = 0; S.post.split = 0.001 + 0.012 * hit(t, 88, 5) + 0.006 * hit(t, 92.1, 6); S.post.vignette = 0.12; S.post.grain = 0.019;
}

// ---- 1:36. Ahead of us: every lane ends in the same place
const WALL = 1540;
const LANES = (() => {
  const R = rng(21), n = 13, out = []; const ends = [96.5, 97, 97.5, 97.75, 98, 98.5, 99, 99.25, 99.5, 100, 100.5, 101]; const order = [2, 10, 5, 12, 0, 8, 3, 11, 7, 1, 9, 4];
  for (let i = 0; i < n; i++) out.push({ y: 72 + i * 57, col: R.pick([C.rose, C.mint, C.sky, C.cream]), me: i === 6 });
  order.forEach((l, k) => { out[l].end = ends[k]; out[l].v = R.range(420, 760); });
  for (const L of out) L.sp = Array.from({ length: 26 }, () => [-Math.abs(R.gauss()) * 380 - 40, R.gauss() * 300, R.range(2.5, 7), R.range(0.5, 1.2)]);
  return out;
})();
const meX = (t) => lerp(330, WALL - 74, seg(t, 96, 104, (x) => x ** 1.15));
function ahead(S, t) {
  const pulse = Math.max(hit((t - 96) % 1, 0, 7), 0.6 * hit((t - 96) % 1, 0.22, 9)), zoom = seg(t, 100.2, 104, ease.ioCubic);
  S.bg(mix('#5A0B20', '#8E1226', 0.3 * pulse), C.wine, WALL - 100, 414, 1350);
  const z = 1 + 0.75 * zoom, my = LANES[6].y, fx = lerp(960, lerp(meX(t), WALL, 0.55), zoom), fy = lerp(540, my, zoom), oy = lerp(540, 430, zoom);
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
  S.camera();
  S.layer((c) => {
    const g = c.createLinearGradient(0, 770, 0, 920); g.addColorStop(0, css(C.wine, 0)); g.addColorStop(1, css(C.wine, 0.95)); c.fillStyle = g; c.fillRect(0, 770, 1920, 310);
    say(c, t, 'Ahead? Everyone else hit it.', 110, 978, { ...CAP, a: 96.3, b: 99.9 });
    say(c, t, 'We just haven’t hit it yet.', 110, 978, { ...CAP, a: 100.1, b: 103.9 });
  });
  S.post.bloom = 1.05; S.post.split = 0.0015 + 0.004 * Math.min(1.4, jolt) + 0.004 * seg(t, 102.5, 104); S.post.exposure = 1 + 0.1 * pulse; S.post.vignette = 0.4;
}

// ---- 1:44. Mars
const CRATERS = (() => { const R = rng(64), o = []; for (let i = 0; i < 46; i++) { const y = R.range(-0.9, 0.9), a = R() * TAU; o.push([a, y, 0.02 + 0.1 * R() ** 2.4, R()]); } return o; })();
const PATCHES = (() => { // dark basalt plains, drawn as clumps of overlapping blots
  const R = rng(19), o = []; for (const [a0, y0, n, sp] of [[-0.55, 0.1, 15, 0.3], [0.35, 0.36, 16, 0.36], [-1.5, 0.3, 14, 0.34], [1.3, -0.12, 12, 0.26], [0.1, -0.46, 9, 0.22], [2.4, 0.2, 14, 0.34], [-0.2, 0.72, 8, 0.3], [-2.4, -0.1, 12, 0.3]]) for (let i = 0; i < n; i++) o.push([a0 + R.gauss() * sp, y0 + R.gauss() * sp * 0.24, R.range(0.05, 0.17), R.range(0.02, 0.07), '#C2452A']);
  for (let i = 0; i < 16; i++) o.push([R() * TAU, R.range(-0.8, 0.8), R.range(0.08, 0.24), R.range(0.02, 0.06), '#EC6E3E']); return o.reverse();
})();
function mars(S, t) {
  S.bg(mix(C.ink, '#3A1420', 0.55), C.ink, 960, 430, 1050);
  const inn = ease.outExpo(clamp((t - 104) / 1.1)), exit = seg(t, 108.3, 109.0, ease.inCubic), R = 318 * lerp(0.7, 1, inn) + 6 * (t - 104), mx = 960 - 250 * seg(t, 106.3, 107.0, ease.ioCubic), my = lerp(lerp(620, 420, inn), 1500, exit);
  for (let i = 0; i < 170; i++) { const x = hash(i) * 1920, y = hash(i + 500) * 1080; S.dot(x - (t - 104) * 5 * (0.4 + hash(i + 90)), y, 0.9 + 1.5 * hash(i + 200) ** 3, [0.8, 0.86, 1], (0.2 + 0.5 * hash(i + 7)) * seg(t, 104, 105)); } S.flush('add');
  S.glow(mx, my, R * 1.75, lin('#FF5A2E'), 0.3 * inn); S.flush('add');
  S.layer((c) => {
    if (exit < 1) {
      c.save(); c.beginPath(); c.arc(mx, my, R, 0, TAU); c.clip(); c.fillStyle = css('#E2572F'); c.fillRect(mx - R, my - R, 2 * R, 2 * R);
      const rot = (t - 104) * 0.11;
      for (const [a, y, rx, ry, col] of PATCHES) { const q = a + rot, w = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(q) * w; if (z < 0.02) continue; c.fillStyle = css(col); c.beginPath(); c.ellipse(mx + Math.sin(q) * w * R, my + y * R, rx * R * z, ry * R, 0, 0, TAU); c.fill(); }
      for (const [a, y, r, h] of CRATERS) { const q = a + rot, w = Math.sqrt(1 - y * y), x = Math.sin(q) * w, z = Math.cos(q) * w; if (z < 0.08) continue; c.save(); c.translate(mx + x * R, my + y * R); c.rotate(Math.atan2(y, x)); c.scale(Math.max(0.15, z), 1); disc(c, 0, 0, r * R, '#A93423', 0.75); disc(c, r * R * 0.16, r * R * 0.12, r * R * 0.82, h > 0.5 ? '#D34F2D' : '#C24428', 1); c.restore(); }
      c.fillStyle = css(C.cream, 0.95); c.beginPath(); c.ellipse(mx - R * 0.08, my - R * 0.98, R * 0.42, R * 0.13, -0.05, 0, TAU); c.fill();
      const sh = c.createRadialGradient(mx - R * 0.45, my - R * 0.42, R * 0.5, mx - R * 0.3, my - R * 0.28, R * 1.5); sh.addColorStop(0, css(C.ink, 0)); sh.addColorStop(1, css(C.ink, 0.86)); c.fillStyle = sh; c.fillRect(mx - R, my - R, 2 * R, 2 * R); c.restore();
      const k = spring(t - 106.5, 1.8, 6.5) * (1 - seg(t, 108.2, 108.5, ease.inCubic)); // the magnifier
      if (k > 0.01) { const lx = 1330, ly = 400, lr = 218 * k, px = mx + R * 0.3, py = my + R * 0.18; ring(c, px, py, 13, 3.5, C.cream); c.strokeStyle = css(C.cream, 0.85); c.lineWidth = 3; const an = Math.atan2(ly - py, lx - px), off = Math.acos(clamp((13 - lr) / Math.hypot(lx - px, ly - py), -1, 1)); for (const s of [1, -1]) { const q = an + s * off; c.beginPath(); c.moveTo(px + Math.cos(q) * 13, py + Math.sin(q) * 13); c.lineTo(lx + Math.cos(q) * lr, ly + Math.sin(q) * lr); c.stroke(); }
        disc(c, lx, ly, lr, '#5B1722'); c.save(); c.beginPath(); c.arc(lx, ly, lr, 0, TAU); c.clip(); for (let i = 0; i < 26; i++) disc(c, lx + (hash(i + 3) - 0.5) * 460, ly + (hash(i + 60) - 0.5) * 460, 8 + 34 * hash(i + 11), i % 2 ? '#7C2430' : '#47101C'); capsule(c, lx + 26 + 14 * Math.sin(t * 2.4), ly + 10 * Math.sin(t * 3.1), 62 * k, 62 * k, -0.35 + 0.16 * Math.sin(t * 4), t * 1.4, 3, C.mint, '#A5F5DA'); c.restore(); ring(c, lx, ly, lr, 9, C.cream); }
    }
    say(c, t, 'So if we find life on Mars,', 110, 978, { ...CAP, a: 104.25, b: 106.55 });
    say(c, t, 'it’s terrible news.', 110, 978, { ...CAP, a: 106.65, b: 108.6 });
    say(c, t, 'It means life starts easily,', 110, 978, { ...CAP, a: 108.7, b: 110.45, dur: 0.5, out: 0.28 });
    say(c, t, 'so the wall is likely ahead.', 110, 978, { ...CAP, a: 110.5, b: 111.97, dur: 0.5, out: 0.25 });
  });
  // the thread of nine again, with the wall shoved along it
  if (t > 108.6) {
    const x0 = 330, dx = 157, y = 430, k = seg(t, 108.65, 109.2, ease.ioCubic), pos = [[109, 1.5], [109.5, 3.5], [110, 5.5], [110.5, 7.5]]; let wx = 0.5; for (const [at, to] of pos) if (t > at) wx = lerp(wx, to, ease.outExpo(clamp((t - at) / 0.32)));
    const X = x0 + wx * dx, fade = 1 - seg(t, 111.6, 111.95);
    S.layer((c) => { c.fillStyle = css(C.cream, 0.7 * fade); c.fillRect(x0, y - 1.5, 8 * dx * k, 3); for (let i = 0; i < 9; i++) { const p = spring(t - 108.7 - i * 0.045, 2.4, 8) * fade, x = x0 + i * dx, ok = i < wx; if (i === 7) { disc(c, x, y, 27 * p, C.marigold); continue; } disc(c, x, y, (ok ? 19 : 14) * p, ok && i < 7 ? C.mint : C.ink); if (!(ok && i < 7)) ring(c, x, y, 14 * p, 3.5, C.cream, fade); } });
    S.layer((c) => { const h = 560 * ease.outExpo(clamp((t - 108.85) / 0.45)); c.fillStyle = css(C.vermillion); c.beginPath(); c.roundRect(X - 11, y - h / 2, 22, h, 11); c.fill(); }, fade, 1.7 + 0.9 * pos.reduce((s, [a]) => s + hit(t, a, 8), 0));
  }
  S.post.bloom = 0.95; S.post.split = 0.0012;
}

// ---- 1:52. Quiet
function silence(S, t) {
  const drift = (t - 112) * 9, end = seg(t, 119.35, 119.9, ease.ioCubic);
  S.bg(mix(C.ink, C.night, 0.7 * seg(t, 112, 113.5)), C.ink, 960, 540, 1150);
  for (let i = 0; i < 620; i++) { const d = 0.25 + hash(i + 31) * 0.9, x = ((hash(i) * 2300 - drift * d) % 2300 + 2300) % 2300 - 190, y = hash(i + 1500) * 1080, tw = 0.75 + 0.25 * Math.sin(t * (1 + 2 * hash(i + 9)) + i); S.dot(x, y, 0.8 + 2.1 * hash(i + 200) ** 4, hash(i + 77) > 0.75 ? lin(C.rose) : [0.78, 0.85, 1], (0.15 + 0.65 * hash(i + 7)) * tw * seg(t, 112, 113.4)); }
  const m = lin(C.marigold), k = spring(t - 112.05, 1.6, 5), r = 21 * k * (1 + 0.16 * (hit(t, 116, 5) + hit(t, 118, 5)));
  S.glow(960, 540, r * 17, m, 0.62 * (0.85 + 0.15 * Math.sin(t * 2))); S.dot(960, 540, r, [m[0] * 1.35, m[1] * 1.35, m[2] * 1.35 + 0.05], 1); S.flush('add');
  S.layer((c) => {
    for (const at of [112.05, 114, 116, 118]) if (t > at && t < at + 2.6) { const q = (t - at) / 2.6; ring(c, 960, 540, 14 + 760 * ease.outCubic(q), 2.4 * (1 - q) + 0.4, C.marigold, 0.75 * (1 - q) ** 2); }
    say(c, t, 'The sky is silent.', 960, 790, { size: 76, wght: 640, a: 112.7, b: 115.4, stagger: 0.024, dur: 0.9 });
    say(c, t, 'Let’s hope it stays that way.', 960, 790, { size: 76, wght: 640, a: 115.7, b: 118.7, stagger: 0.022, dur: 0.9 });
  });
  // it was there the whole time
  const g = seg(t, 117.6, 119.3, ease.ioCubic); if (g > 0) { const x = 1935 - 22 * g; S.glow(x + 30, 540, 900, lin(C.vermillion), 0.5 * g); S.flush('add'); S.layer((c) => { c.fillStyle = css(C.vermillion); c.fillRect(x, -60, 40, 1200); }, g, 2); }
  S.post.fade = 1 - end; S.post.bloom = 0.9; S.post.split = 0.0012;
}

const fates = (S, t) => (t < 96 ? behind(S, t) : t < 104 ? ahead(S, t) : t < 112 ? mars(S, t) : silence(S, t));
module.exports = { fates, LANES };
