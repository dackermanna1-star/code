'use strict';
// 0:57 - 1:24. Robin Hanson's nine steps, each lasting as long as the narrator needs. Every
// scene ends with one of its own shapes growing until it is the next scene's background.
const { clamp, lerp, TAU, ease, seg, spring, hit, rng, noise1, noise2, C, lin, mix, ramp, css } = require('../lib');
const { say, font, disc, ring, line } = require('../stage');
const { galaxy } = require('../galaxy');

const CX = 960, CY = 430;
const AT = [57.25, 59.2, 61.95, 63.65, 65.55, 67.3, 68.85, 73.35, 77.45, 84.4]; // each step's first frame
const WIPE = 0.48, TOOL = [0, 1.12, 2.22, 3.3], LIFTOFF = 2.5, BANG = 3.6; // seconds into their step
const eo = (u, a, d) => ease.outExpo(clamp((u - a) / d));

// ---- 1. a star with a planet in the right place
function star(c, S, u) {
  const push = ease.inOut3(seg(u, 1.2, 2, ease.lin));
  const R = [225, 335, 452, 590], sp = [2.6, 1.5, 0.95, 0.6], ph = [0.6, 3.62, 1.9, 5.6], pc = [C.rose, C.mint, C.sky, C.cream], pr = [13, 25, 19, 32];
  const a1 = ph[1] + sp[1] * u, tx = CX + Math.cos(a1) * R[1], ty = CY + Math.sin(a1) * R[1] * 0.94;
  c.save(); const z = 1 + push * 1.6; c.translate(lerp(CX, CX, push), CY); c.scale(z, z); c.translate(-lerp(CX, tx, push), -lerp(CY, ty, push));
  const b = eo(u, 0.35, 0.7); // the habitable band sweeps on
  if (b > 0) { c.strokeStyle = css(C.mint, 0.2); c.lineWidth = 86; c.beginPath(); c.ellipse(CX, CY, R[1], R[1] * 0.94, 0, -1.2, -1.2 + TAU * b); c.stroke(); }
  R.forEach((r, i) => { const k = eo(u, 0.02 + i * 0.07, 0.8); c.strokeStyle = css(C.cream, 0.34); c.lineWidth = 2; c.beginPath(); c.ellipse(CX, CY, r * k, r * k * 0.94, 0, 0, TAU); c.stroke(); });
  c.save(); c.translate(CX, CY); c.rotate(u * 0.5);
  for (let i = 0; i < 28; i++) { c.rotate(TAU / 28); const k = eo(u, 0.02 + (i % 4) * 0.03, 0.5), l = (i % 2 ? 20 : 34) * (1 + 0.35 * Math.sin(u * 9 + i * 1.7)); c.strokeStyle = css(C.marigold, 0.95); c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(142, 0); c.lineTo(142 + l * k, 0); c.stroke(); }
  c.restore();
  disc(c, CX, CY, 120, C.marigold); disc(c, CX - 14, CY - 16, 96, '#FFC65C');
  R.forEach((r, i) => { const a = ph[i] + sp[i] * u, x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r * 0.94, k = spring(u - 0.12 - i * 0.07, 2.2, 7); disc(c, x, y, pr[i] * k, pc[i]); c.save(); c.beginPath(); c.arc(x, y, pr[i] * k, 0, TAU); c.clip(); disc(c, x + (x - CX) * 0.045, y + (y - CY) * 0.045, pr[i] * k * 1.02, C.ink, 0.28); c.restore();
    if (i === 1) for (const at of [0.5, 1]) if (u > at) { const q = clamp((u - at) / 0.6); ring(c, x, y, 26 + 60 * ease.outCubic(q), 5 * (1 - q), C.mint, 1 - q); } });
  c.restore();
  return [CX, lerp(ty, CY, push)];
}
ease.inOut3 = ease.ioCubic;

// ---- 2. a double helix that makes a second one
function molecule(c, S, u, s) {
  const split = eo(u, 0.82, 0.7), N = 27, amp0 = 150 * spring(u + 0.03, 1.7, 6);
  for (const side of split > 0 ? [-1, 1] : [0]) {
    const y0 = CY + side * 158 * split, amp = lerp(amp0, 92, split), ph = s * 3.0 + (side > 0 ? split * 1.4 : 0);
    const items = [];
    for (let i = -1; i < N + 1; i++) {
      const x = -30 + (i * 1980) / (N - 1) - ((s * 60) % 76), k = eo(u, Math.abs(x - CX) / 3600, 0.5), a = ph + i * 0.46;
      const ya = Math.sin(a) * amp * k, za = Math.cos(a);
      items.push([za - 2, () => line(c, x, y0 + ya, x, y0 - ya, 6, i % 2 ? C.teal : C.cream, 0.95)]);
      items.push([za, () => disc(c, x, y0 + ya, (17 + 7 * za) * k * lerp(1, 0.78, split), mix(C.teal, C.ink, za * 0.5 + 0.5))]);
      items.push([-za, () => disc(c, x, y0 - ya, (17 - 7 * za) * k * lerp(1, 0.78, split), mix('#D9365E', C.vermillion, -za * 0.5 + 0.5))]);
    }
    items.sort((p, q) => p[0] - q[0]).forEach((p) => p[1]());
  }
  return [CX, CY];
}

// ---- 3. bacteria, dividing on the beat
function capsule(c, x, y, len, r, rot, u, seed, body, inner) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.strokeStyle = css(C.ink); c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const o of [-0.35, 0.1, 0.5]) { c.beginPath(); for (let i = 0; i <= 26; i++) { const q = i / 26, xx = -len - r * 0.8 - q * r * 1.9, yy = o * r + Math.sin(q * 9 - u * 15 + seed + o * 4) * 15 * q; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
  const blob = (g, col) => { c.fillStyle = css(col); c.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU, w = 1 + 0.016 * Math.sin(a * 4 + u * 8 + seed) + 0.016 * Math.sin(a * 3 - u * 6); const px = Math.cos(a) * (r - g) * w + Math.sign(Math.cos(a)) * len, py = Math.sin(a) * (r - g) * w; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.fill(); };
  blob(0, body); blob(r * 0.13, inner);
  c.strokeStyle = css(C.vermillion); c.lineWidth = Math.max(4, r * 0.075); c.beginPath();
  for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU, w = 1 + 0.42 * Math.sin(a * 7 + seed + u * 2.5); const px = Math.cos(a) * (len + r * 0.32) * lerp(0.72, 1, w - 0.4), py = Math.sin(a) * r * 0.42 * w; i ? c.lineTo(px, py) : c.moveTo(px, py); }
  c.closePath(); c.stroke();
  const R = rng(seed * 31 + 5); for (let i = 0; i < 16; i++) disc(c, R.range(-1, 1) * (len + r * 0.55), R.range(-0.68, 0.68) * r, r * 0.04, C.cobalt);
  c.restore();
}
function simple(c, S, u) {
  const s1 = spring(u - 0.5, 1.8, 6.5), s2 = spring(u - 1, 1.8, 6.5), s0 = spring(u + 0.04, 2, 7);
  for (let i = 0; i < 4; i++) {
    const a = i < 2 ? -1 : 1, b = i % 2 ? 1 : -1; if (u < 0.5 && i > 0) continue; if (u < 1 && i % 2) continue;
    const x = CX + a * 330 * s1 + b * 60 * s2, y = CY + b * 150 * s2 + 10 * Math.sin(u * 5 + i * 2), k = lerp(lerp(1, 0.76, s1), 0.6, s2);
    capsule(c, x, y, 150 * k * s0 * (1 + 0.3 * hit(u, 0.42, 14)), 176 * k * s0, 0.12 * Math.sin(u * 3 + i) + a * b * 0.2 * s2, u, i + 1, '#FFE0D2', C.cream);
  }
  return [CX, CY];
}

// ---- 4. one cell swallows another and keeps it alive
function complex(c, S, u) {
  const R0 = 300 * spring(u + 0.04, 1.9, 7), eat = seg(u, 0.18, 0.86, ease.ioCubic), mx = lerp(CX + 780, CX + 118, eat), my = lerp(CY - 130, CY + 46, eat);
  const mouth = Math.max(0, Math.sin(Math.PI * clamp((u - 0.25) / 0.72))), ang = Math.atan2(my - CY, mx - CX);
  const mem = (g, col) => { c.fillStyle = css(col); c.beginPath(); for (let i = 0; i <= 140; i++) { const a = (i / 140) * TAU; let d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); const lip = mouth * (0.26 * Math.exp(-((Math.abs(d) - 0.78) ** 2) / 0.09) - 0.66 * Math.exp(-(((d * d) / 0.2) ** 1.4))); const r = (R0 - g) * (1 + 0.018 * Math.sin(a * 6 + u * 6) + 0.014 * Math.sin(a * 4 - u * 4) + lip + 0.05 * hit(u, 0.95, 6) * Math.cos(a * 2)); const x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.fill(); };
  mem(0, C.sky); mem(26, C.cream);
  const mito = (x, y, k, rot, sd) => { if (k <= 0) return; c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.fillStyle = css(C.marigold); c.beginPath(); c.roundRect(-78, -44, 156, 88, 44); c.fill(); c.strokeStyle = css(C.vermillion); c.lineWidth = 8; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 9; i++) { const xx = -52 + (i * 104) / 9, yy = (i % 2 ? 19 : -19); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); c.restore(); };
  const nk = spring(u - 1.0, 2.1, 6.5);
  mito(mx, my, lerp(1.05, 0.84, eat), lerp(-0.5, 0.5, eat) + 0.08 * Math.sin(u * 7), 1);
  mito(CX - 40, CY + 176, 0.66 * spring(u - 1.12, 2, 7), -0.25, 2); mito(CX + 60, CY - 176, 0.6 * spring(u - 1.2, 2, 7), 0.3, 3); mito(CX - 206, CY + 66, 0.5 * spring(u - 1.28, 2, 7), 1.2, 4);
  disc(c, CX - 92, CY - 34, 104 * nk, C.vermillion); disc(c, CX - 74, CY - 50, 34 * nk, C.wine);
  return [CX - 92, CY - 34, 104 * nk];
}

// ---- 5. two lineages shuffle their decks
function sex(c, S, u) {
  const k = spring(u + 0.03, 1.4, 5.5), off = lerp(900, 168, k) - 24 * seg(u, 1, 1.5), R = 262, xl = CX - off, xr = CX + off;
  disc(c, xl, CY, R, C.cream); disc(c, xr, CY, R, C.ink);
  c.save(); c.beginPath(); c.arc(xl, CY, R, 0, TAU); c.clip(); disc(c, xr, CY, R, C.marigold); c.restore();
  const n = 9, bh = 26, gap = 15; // two strands of bars trade every other rung
  for (let i = 0; i < n; i++) {
    const sw = i % 2 === 1 || i === 4 ? ease.ioQuint(clamp((u - 0.62 - i * 0.045) / 0.5)) : 0, y = CY + (i - (n - 1) / 2) * (bh + gap), ap = spring(u - 0.2 - i * 0.025, 2.4, 8), lift = Math.sin(Math.PI * sw) * 0.34;
    const sx = lerp(off + 34, 62, seg(u, 1.12, 1.5, ease.ioCubic));
    for (const s of [-1, 1]) { const x = CX + s * lerp(sx, -sx, sw), w = 112 * ap * (1 + lift * s); c.fillStyle = css(s < 0 ? C.vermillion : C.rose); c.beginPath(); c.roundRect(x - w / 2, y - bh / 2, w, bh, 13); c.fill(); }
  }
  return [CX, CY];
}

// ---- 6. one cell becomes 128 cells becomes an animal
const BODY = (() => {
  const inside = (x, y) => { const e = ((x + 40) / 300) ** 2 + (y / 148) ** 2 < 1; const tail = x > 205 && x < 372 && Math.abs(y) < (x - 205) * 0.92 + 26 && !(x > 318 && Math.abs(y) < (x - 318) * 0.9); const fin = x > -90 && x < 90 && y < -110 && y > -214 + Math.abs(x - 20) * 0.75; return e || tail || fin; };
  const pts = []; const s = 31.5; for (let j = -8; j <= 8; j++) for (let i = -16; i <= 16; i++) { const x = i * s + (j & 1 ? s / 2 : 0), y = j * s * 0.866; if (inside(x, y)) pts.push([x, y]); }
  return pts;
})();
const DISCP = BODY.map((_, i) => { const r = 19.5 * Math.sqrt(i + 0.35), a = i * 2.399963; return [Math.cos(a) * r, Math.sin(a) * r]; });
const MATCH = (() => { const free = BODY.map((_, i) => i), m = []; DISCP.map((p, i) => [Math.hypot(...p), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { let bi = 0, bd = 1e9; free.forEach((f, k) => { const d = Math.hypot(BODY[f][0] - DISCP[i][0], BODY[f][1] - DISCP[i][1]); if (d < bd) { bd = d; bi = k; } }); m[i] = free.splice(bi, 1)[0]; }); return m; })();
const EYE = (() => { let b = 0, bd = 1e9; BODY.forEach(([x, y], i) => { const d = Math.hypot(x + 235, y + 34); if (d < bd) { bd = d; b = i; } }); return b; })();
function many(c, S, u) {
  const M = BODY.length, stage = Math.min(8, Math.floor(u / 0.1)), n = Math.min(M, 2 ** stage), prev = Math.min(M, 2 ** Math.max(0, stage - 1)), f = spring(u - stage * 0.1, 3.4, 16);
  const mor = ease.ioQuint(clamp((u - 0.82) / 0.42)), sp = (k) => 19.5 * Math.sqrt(M / k) * (k < 4 ? 0.62 : 0.86), r = (k) => Math.min(205, 17.4 * Math.sqrt(M / k) * 0.92);
  const pos = (i, k) => { const q = sp(k) / 19.5; return k === 1 ? [0, 0] : [DISCP[i][0] * q, DISCP[i][1] * q]; };
  const swim = Math.sin(u * 13) * mor; let eye = [0, 0];
  for (let i = n - 1; i >= 0; i--) {
    const p1 = pos(i, n), p0 = stage === 0 ? p1 : pos(i % prev, prev); let x = lerp(p0[0], p1[0], f), y = lerp(p0[1], p1[1], f), rr = lerp(stage === 0 ? 0 : r(prev), r(n), stage === 0 ? spring(u + 0.05, 2.4, 9) : f);
    const b = BODY[MATCH[i]], isEye = MATCH[i] === EYE; if (mor > 0) { const m = clamp(mor * 1.25 - 0.25 * hashI(i)); x = lerp(x, b[0], m); y = lerp(y, b[1] + swim * 0.14 * Math.max(0, b[0] + 60) * 0.5, m); rr = lerp(rr, 16.6, m); }
    const base = Math.hypot(DISCP[i][0], DISCP[i][1]) / 220; const c0 = base < 0.42 ? C.vermillion : base < 0.75 ? C.cream : C.ink; const c1 = isEye ? C.cream : b[0] > 200 || b[1] < -112 ? C.vermillion : (Math.round((b[0] + 340) / 95) % 2 ? C.ink : C.cobalt);
    const big = lerp(1.18, 1.42, mor); x = CX + x * big; y = CY + y * big; rr *= big; if (isEye) eye = [x, y]; disc(c, x, y, rr, mix(c0, c1, mor)); if (n <= 16) disc(c, x - rr * 0.2, y - rr * 0.2, rr * 0.34, mix(c0 === C.cream ? C.marigold : C.cream, c1, mor), 1);
  }
  if (mor > 0.6) disc(c, eye[0], eye[1], 11 * mor, C.ink);
  return [...eye, 24];
}
const hashI = (i) => { const s = Math.sin(i * 78.2) * 4375.5; return s - Math.floor(s); };

// ---- 7. stone, wheel, engine, idea
const AXE = [[0, -1.3], [0.27, -0.86], [0.53, -0.3], [0.7, 0.28], [0.6, 0.74], [0.27, 1.02], [-0.2, 1.04], [-0.6, 0.78], [-0.72, 0.3], [-0.5, -0.36], [-0.24, -0.9]];
const polar = (P) => (a) => { const dx = Math.cos(a), dy = Math.sin(a); for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length], ex = x1 - x0, ey = y1 - y0, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const r = (x0 * ey - y0 * ex) / den, s = (x0 * dy - y0 * dx) / den; if (r > 0 && s >= -1e-6 && s <= 1 + 1e-6) return r; } return 1; };
const SHAPES = [
  polar(AXE),
  () => 1.02,
  (a) => 1.0 + 0.13 * Math.tanh(5 * Math.sin(a * 10)),
  () => 0.98,
];
const SC = [C.ink, C.vermillion, C.cobalt, C.marigold];
function tools(c, S, _, u) {
  const at = TOOL, n = u < at[1] ? 0 : u < at[2] ? 1 : u < at[3] ? 2 : 3, k = n === 0 ? 1 : ease.outExpo(clamp((u - at[n]) / 0.36)), pr = Math.max(0, n - 1), pop = 1 + 0.1 * hit(u, at[n], 9);
  const R = 245 * spring(u + 0.04, 2, 7) * pop, spin = n === 0 ? 0.35 - 1.5 * (1 - eo(u, 0, 0.5)) + 0.12 * u : n === 1 ? (u - at[1]) * 2.2 : n === 2 ? (u - at[2]) * 2.6 : 0;
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU + 0.04, e = (u * 1.6 + hashI(i)) % 1, r0 = 330 + 60 * hashI(i + 9) + e * 190; line(c, CX + Math.cos(a) * r0, CY + Math.sin(a) * r0 * 0.9, CX + Math.cos(a) * (r0 + 44 * (1 - e)), CY + Math.sin(a) * (r0 + 44 * (1 - e)) * 0.9, 4, SC[n], 0.8 * Math.sin(Math.PI * e)); }
  c.save(); c.translate(CX, CY); c.rotate(spin); c.fillStyle = css(mix(SC[pr], SC[n], k)); c.beginPath();
  for (let i = 0; i <= 240; i++) { const a = (i / 240) * TAU, r = R * lerp(SHAPES[pr](a), SHAPES[n](a), k); i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (n === 0) { // knapped facets
    const f = [[-0.02, -0.72], [0.2, -0.12], [-0.22, 0.02], [0.08, 0.46]], e = [[0, 0], [0, 2], [0, 10], [1, 2], [1, 3], [2, 9], [2, 8], [3, 4], [3, 6], [3, 7]]; c.strokeStyle = css(C.cream, 0.92); c.lineWidth = 5.5; c.beginPath();
    for (const [a, b] of e) { c.moveTo(f[a][0] * R, f[a][1] * R); c.lineTo(AXE[b][0] * R * 0.985, AXE[b][1] * R * 0.985); } for (const [a, b] of [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]]) { c.moveTo(f[a][0] * R, f[a][1] * R); c.lineTo(f[b][0] * R, f[b][1] * R); } c.stroke(); }
  if (n === 1) { disc(c, 0, 0, R * 0.78 * k, C.cream); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); line(c, 0, 0, R * 0.86 * k, 0, 22, C.vermillion); } disc(c, 0, 0, 46 * k, C.vermillion); disc(c, 0, 0, 16 * k, C.cream); }
  if (n === 2) { disc(c, 0, 0, R * 0.62 * k, C.cream); disc(c, 0, 0, R * 0.42 * k, C.cobalt); disc(c, 0, 0, R * 0.16 * k, C.cream); }
  if (n === 3) { c.strokeStyle = css(C.ink); c.lineWidth = 11; for (let i = 0; i < 3; i++) { c.rotate(TAU / 6); c.beginPath(); c.ellipse(0, 0, R * 0.72 * k, R * 0.27 * k, u, 0, TAU); c.stroke(); } disc(c, 0, 0, 24 * k, C.ink); }
  c.restore();
  return [CX, CY, 24];
}

// ---- 8. home
const GLOBE = (() => { const p = []; const N = 1500; for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; const x = Math.cos(a) * r, z = Math.sin(a) * r; const l = noise2(x * 2.1 + 5, y * 2.3 + z * 1.9, 2) + 0.5 * noise2(x * 4.4 + z * 3, y * 4.7, 9); p.push([x, y, z, l > 0.1, hashI(i)]); } return p; })();
function globe(c, x0, y0, R, rot) {
  if (R <= 0.5) return; const cs = Math.cos(rot), sn = Math.sin(rot);
  disc(c, x0, y0, R, C.cobalt); disc(c, x0 - R * 0.1, y0 - R * 0.12, R * 0.86, '#4664FF');
  for (const [x, y, z, land, h] of GLOBE) { const X = x * cs - z * sn, Z = x * sn + z * cs; if (Z < 0.02 || !land) continue; const yy = y * 0.96 - Z * 0.12, night = X > 0.12; disc(c, x0 + X * R, y0 + yy * R, Math.max(R * 0.03, 2.3) * (0.35 + 0.65 * Z), night && h > 0.5 ? C.marigold : night ? '#1B2E8C' : C.mint, 1); }
  c.save(); c.beginPath(); c.arc(x0, y0, R, 0, TAU); c.clip(); c.fillStyle = css(C.ink, 0.42); c.beginPath(); c.arc(x0 - R * 0.5, y0 - R * 0.3, R * 1.22, 0, TAU); c.rect(x0 + R * 2, y0 - R * 2, -R * 4, R * 4); c.fill('evenodd'); c.restore();
}
function us(c, S, _, u) {
  const D = AT[8] - AT[7], out = seg(u, D - 0.6, D, ease.ioCubic), R = 268 * spring(u + 0.05, 1.8, 7) * lerp(1, 0.045, out), cy = lerp(CY, 540, out), al = 1 - seg(u, D - 0.45, D - 0.12), ORB = [[1.32, 0.34, 2.6, C.rose], [1.56, -0.5, 1.9, C.sky], [1.84, 0.12, 1.4, C.marigold]];
  for (const [q, tl, , col] of ORB) { const k = eo(u, 0.12, 1.1); c.save(); c.translate(CX, cy); c.rotate(tl); c.strokeStyle = css(col, 0.5 * al); c.lineWidth = 2.2; c.beginPath(); c.ellipse(0, 0, R * q, R * q * 0.3, 0, Math.PI * 1.02, Math.PI * (1.02 + 1.96 * k)); c.stroke(); c.restore(); }
  globe(c, CX, cy, R, u * 0.55 + 0.4);
  for (const [q, tl, sp, col] of ORB) { const a = u * sp + tl * 5, X = Math.cos(a) * R * q, Y = Math.sin(a) * R * q * 0.3; if (Y < 0 && Math.abs(X) < R * 0.9) continue; disc(c, CX + X * Math.cos(tl) - Y * Math.sin(tl), cy + X * Math.sin(tl) + Y * Math.cos(tl), 10 * al, col); }
  const pk = spring(u - 0.95, 2.2, 7) * al; if (pk > 0) { line(c, CX + R * 0.52, cy - R * 0.62, CX + R * 0.52 + 150 * pk, cy - R * 0.62 - 92 * pk, 4, C.marigold, al); disc(c, CX + R * 0.52, cy - R * 0.62, 11 * pk, C.marigold); }
  say(c, u, 'You are here', CX + 268 * 0.52 + 166, CY - 268 * 0.62 - 96, { size: 44, align: 'left', color: C.marigold, a: 1.05, b: D - 0.42, stagger: 0.014, dur: 0.5, out: 0.3 });
  const lf = clamp((u - LIFTOFF) / 1.25); // the potential for colonisation leaves the ground
  if (lf > 0) {
    const P = (k) => { const q = k * k * 0.9 + k * 0.1; return [CX - R * 0.62 - 620 * q ** 1.25, cy - R * 0.7 - 640 * Math.sin(q * 1.35) ** 1.0]; }; c.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const k0 = Math.max(0, lf - 0.42 * (i + 1) / 26), k1 = Math.max(0, lf - 0.42 * i / 26), [ax, ay] = P(k0), [bx, by] = P(k1); if (k1 > 0) line(c, ax, ay, bx, by, lerp(13, 2, i / 26), i < 7 ? C.cream : C.marigold, (1 - i / 26) * al); }
    const [x, y] = P(lf); disc(c, x, y, 9, C.cream, al);
  }
  return [CX, cy];
}

// ---- 9. the step nobody has been seen taking
const REACH = (() => { const R = rng(41), p = []; for (let i = 0; i < 210; i++) { const r = 90 + 1080 * R() ** 0.72, a = R() * TAU; p.push([CX + Math.cos(a) * r, 540 + Math.sin(a) * r * 0.72, r, R(), 7 + 13 * R() ** 2]); } return p.sort((a, b) => a[2] - b[2]); })();
function fill(c, S, _, u) {
  c.lineCap = 'round'; const gone = seg(u, BANG, BANG + 0.12), slow = 2.5;
  if (gone < 1) for (const [x, y, r, h, s] of REACH) {
    const st = 0.25 + (r / 1200) * slow, k = ease.outCubic(clamp((u - st) / 0.7)); if (k <= 0) continue; const a = 1 - gone;
    c.setLineDash([3, 13]); line(c, CX, 540, lerp(CX, x, k), lerp(540, y, k), 2.4, C.sky, 0.38 * a); c.setLineDash([]); if (k > 0.9) ring(c, x, y, s * spring(u - st - 0.55, 2.6, 9), 3.4, h < 0.35 ? C.rose : h < 0.7 ? C.mint : C.cream, a);
  }
  disc(c, CX, 540, (12 + 6 * hit(u, 0, 6)) * (1 + 1.6 * seg(u, BANG - 0.7, BANG, ease.inCubic)), C.marigold);
  return [CX, 540];
}
// ...and then a gigantic, galaxy-spanning explosion of life
const HOT = Array.from({ length: 65 }, (_, i) => lin(ramp([C.cream, C.marigold, '#FFA03A', C.vermillion, C.rose, '#B08CFF'], i / 64)));
const LIFE = (() => { const R = rng(58), cols = [C.cream, C.marigold, C.marigold, C.rose, C.mint, C.sky, C.vermillion].map(lin); return Array.from({ length: 900 }, () => ({ a: R() * TAU, v: R.range(260, 2300), r: R.range(3, 15) * (R() < 0.1 ? 2 : 1), c: cols[(R() * cols.length) | 0], w: R.range(-1.2, 1.2), l: R.range(0.8, 3.2) })); })();
function explosion(S, e) {
  const g = galaxy(), sz = 640 + 95 * e, spin = 0.9 - 1.5 * Math.exp(-e * 1.3) + 0.05 * e, cs = Math.cos(spin), sn = Math.sin(spin), out = ease.outQuint(clamp(e / 1.9)), flash = Math.exp(-e * 5);
  S.glow(CX, 540, 1500, lin('#5A2AA8'), 0.32 * out); S.glow(CX, 540, 900 + 700 * flash, lin('#FF7A3A'), 0.5 + 1.2 * flash); S.glow(CX, 540, 420 + 500 * flash, lin('#FFE2B0'), 0.5 + 2.7 * flash); S.flush('add');
  for (let i = 0; i < g.N; i++) {
    const d = Math.hypot(g.x[i], g.y[i]), k = ease.outQuint(clamp((e - 0.1 * d) / (1.0 + 0.8 * d))); if (k <= 0.002) continue;
    const tw = (1 - k) * 2.6, c1 = Math.cos(tw), s1 = Math.sin(tw), x0 = g.x[i] * c1 - g.y[i] * s1, y0 = g.x[i] * s1 + g.y[i] * c1, x = (x0 * cs - y0 * sn) * sz * k, y = (x0 * sn + y0 * cs) * sz * k * 0.9;
    const h = HOT[Math.min(64, (d * 52 + 6 * (g.a[i] - 0.4)) | 0)] || HOT[0], up = 1.05 + 2 * Math.exp(-e * 2.4) + 0.35 * Math.max(0, Math.sin(e * 5 - d * 9)); S.dot(CX + x, 540 + y, g.s[i] * 1.15, [h[0] * up, h[1] * up, h[2] * up], Math.min(1, g.a[i] * 1.7));
  }
  S.flush('add');
  for (const p of LIFE) { const q = 1 - Math.exp(-e * 1.5), r = p.v * q, a = p.a + p.w * q, al = clamp(1.4 - e / p.l); if (al > 0) S.dot(CX + Math.cos(a) * r, 540 + Math.sin(a) * r * 0.9, p.r * (0.6 + 0.4 * al), [p.c[0] * 1.3, p.c[1] * 1.3, p.c[2] * 1.3], al); }
  S.flush('over');
  S.layer((c) => { [C.cream, C.marigold, C.rose, C.mint].forEach((col, i) => { const k = clamp((e - i * 0.13) / 1.5); if (k > 0 && k < 1) ring(c, CX, 540, 40 + 1350 * ease.outCubic(k), 34 * (1 - k) ** 1.5, col, 0.9); }); });
}

const STEPS = [
  { name: 'The right star', bg: C.navy, fg: C.cream, ac: C.marigold, draw: star },
  { name: 'Molecules that copy', bg: C.mint, fg: C.ink, ac: C.vermillion, draw: molecule, from: 24 },
  { name: 'Simple cells', bg: C.rose, fg: C.ink, ac: C.vermillion, draw: simple, from: 0 },
  { name: 'Complex cells', bg: C.cobalt, fg: C.cream, ac: C.marigold, draw: complex, from: 0 },
  { name: 'Sex', bg: C.vermillion, fg: C.cream, ac: C.ink, draw: sex, from: 104 },
  { name: 'Many cells, one body', bg: C.marigold, fg: C.ink, ac: C.vermillion, draw: many, from: 0 },
  { name: 'Tools and big brains', bg: C.cream, fg: C.ink, ac: C.vermillion, draw: tools, from: 16 },
  { name: 'Us', bg: C.ink, fg: C.cream, ac: C.marigold, draw: us, from: 24 },
  { name: 'The whole galaxy', bg: C.ink, fg: C.cream, ac: C.marigold, draw: fill },
];

// the animations were drawn for a local clock that runs 0 to 2, with the wipe in its last
// quarter; stretch the body to the length of the phrase and keep the wipe at full speed
const LAST = AT.length - 2;
function steps(S, t) {
  let i = 0; while (i < LAST && t >= AT[i + 1]) i++; const s = t - AT[i], D = AT[i + 1] - AT[i], st = STEPS[i], nx = STEPS[i + 1];
  const u = s > D - WIPE ? 2 - (D - s) : s * ((2 - WIPE) / (D - WIPE)), e = i === 8 ? s - BANG : -1;
  const b = lin(st.bg), lift = mix(st.bg, i === 0 || i >= 7 ? C.navy : C.cream, i >= 7 ? 0.35 : 0.1);
  if (e >= 0) S.bg(mix('#3A1550', C.marigold, 0.75 * hit(e, 0, 7)), mix(C.wine, C.vermillion, 0.5 * hit(e, 0, 6)), CX, 540, 1200); else S.bg(lift, b.map(Math.sqrt), CX, CY, 1200);
  if (e >= 0) { const q = 26 * hit(e, 0, 3.2) + 3; S.camera(noise1(t * 32, 1) * q, noise1(t * 32, 2) * q); explosion(S, e); }
  let at = [CX, CY];
  S.layer((c) => {
    if (e < 0.15) at = st.draw(c, S, u, s) || at;
    if (i === 8) { const gr = c.createLinearGradient(0, 760, 0, 1080); gr.addColorStop(0, css(C.ink, 0)); gr.addColorStop(0.45, css(C.ink, e < 0 ? 0.85 : 0.2 + 0.35 * seg(e, 0.4, 1.6))); c.fillStyle = gr; c.fillRect(-60, 760, 2040, 380); }
    // caption: nine beads and the step's name
    const bx = 126, by = 836; for (let k = 0; k < 9; k++) { const x = bx + k * 46, on = k < i, now = k === i, p = now ? spring(s, 2.6, 8) : 1; if (on || now) disc(c, x, by, (now ? 13 * p : 9), now ? st.ac : st.fg); else ring(c, x, by, 8, 3, st.fg, 0.55); }
    say(c, s, st.name, 110, 978, { size: 124, wght: 860, wdth: 110, align: 'left', color: st.fg, a: 0.02, b: i === 8 ? 99 : i === 7 ? D - 0.25 : D - 0.12, stagger: 0.012, dur: 0.5, out: 0.3, rise: 1 });
    if (nx && nx.from !== undefined) { const w = ease.inQuart(clamp((s - (D - WIPE)) / WIPE)); if (w > 0) disc(c, lerp(at[0], CX, w * 0.6), lerp(at[1], 540, w * 0.6), nx.from + 1260 * w, nx.bg); }
  });
  if (i === 0) { S.glow(CX, CY, 760 * (1 + seg(u, 1.2, 2)), lin(C.marigold), 0.5 * (1 - seg(u, 1.3, 1.8))); S.flush('add'); }
  const k = hit(t, AT[i], 9);
  S.post.bloom = e >= 0 ? 1.1 : i === 0 || i >= 7 ? 0.8 : 0; S.post.split = 0.001 + 0.007 * k + (e >= 0 ? 0.02 * hit(e, 0, 4) : 0); S.post.exposure = 1 + (e >= 0 ? 0.7 * hit(e, 0, 5) : 0); S.post.vignette = i === 0 || i >= 7 ? 0.3 : 0.1; S.post.grain = i === 0 || i >= 7 ? 0.016 : 0.02;
}

module.exports = { steps, STEPS, STEP_AT: { AT, TOOL: TOOL.map((x) => AT[6] + x), LIFTOFF: AT[7] + LIFTOFF, BANG: AT[8] + BANG }, capsule, globe };
