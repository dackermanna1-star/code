// Scenes. Each is fn(c, L, t, B, o) -> post settings. L.words = [{w,t0,t1}], L.a..L.b is the scene's span, B is the music right now.
const U = s => s.toUpperCase();
const cur = (L, t) => { let i = -1; L.words.forEach((w, k) => { if (t >= w.t0) i = k; }); return i; };
/** Merge words that fly past too quickly to read on their own. */
function chunks(L, min = .2) { const o = []; for (const w of L.words) { const p = o[o.length - 1]; if (p && w.t0 - p.t0 < min) { p.w += ' ' + w.w; p.t1 = w.t1; } else o.push({ ...w }); } const z = o[o.length - 1]; if (o.length > 1 && z.t1 - z.t0 < .12) { o[o.length - 2].w += ' ' + z.w; o[o.length - 2].t1 = z.t1; o.pop(); } return o; }
/** Split words into n rows of similar length. */
function rows(ws, n) {
  n = Math.min(n, ws.length); const len = a => a.reduce((s, w) => s + w.w.length + 1, 0); let best, bs = 1e9;
  const go = (i, k, acc) => { if (k === 1) { const a = [...acc, ws.slice(i)], m = Math.max(...a.map(len)) - Math.min(...a.map(len)); if (m < bs) bs = m, best = a; return; } for (let j = i + 1; j <= ws.length - k + 1; j++) go(j, k - 1, [...acc, ws.slice(i, j)]); };
  go(0, n, []); return best;
}
const str = r => U(r.map(w => w.w).join(' '));
/** Draw a row of words uniformly sized, calling fn(word, x, w, size, index) with each word's centre. */
function wordRow(r, size, o, fn) { const sp = size * .24, ws = r.map(w => lay(U(w.w), { ...o, size }).w), tot = ws.reduce((a, b) => a + b, 0) + sp * (r.length - 1); let x = -tot / 2; r.forEach((w, i) => { fn(w, x + ws[i] / 2, ws[i], size, i); x += ws[i] + sp; }); return tot; }
const rowSize = (r, w, h, o = {}) => sizeFor(str(r), w * .97, h, o);

const S = {
  title(c, L, t, B, o) {
    const u = t - L.a, k = spring(u, 1.5, 6); fillAll(c, '#050b0c'); const h = lerp(20, 560, k); for (let q = 14; q >= 0; q--) fitText(c, 'RICKIE', 100 + q * 2, H / 2 - h / 2 + q * 3, W - 230, h, { fill: q ? '#7a3208' : C.orange });
    jaw(c, -40, W + 40, lerp(-40, 40, k), 1, 130, 15, C.white, '#c8323a'); jaw(c, -100, W + 100, H - lerp(-40, 40, k), -1, 130, 16, C.white, '#c8323a');
    return { vhs: 1, ca: 3 * (1 - k) + 1, glitch: .5 * (1 - k), bloom: .5 };
  },

  // the truck, waiting in the dark; words catch the headlights
  beams(c, L, t, B, o) {
    const p = o.p0 + (t - L.a) / (L.b - L.a) * (o.p1 - o.p0), on1 = o.v ? 1 : (t > L.a + .02 ? (noise(t * 40) > -.2 || t > L.a + .4 ? 1 : .1) : 0), z = lerp(.62, 1.02, sm(p));
    fillAll(c, '#060e10'); const g = c.createLinearGradient(0, 600, 0, H); g.addColorStop(0, '#0a1f22'); g.addColorStop(1, '#04090a'); c.fillStyle = g; c.fillRect(0, 700, W, 400);
    for (let i = 0; i < 5; i++) { const x = 170 + i * 400; c.fillStyle = '#0c2427'; at(c, x + 40 * p * (i - 2), 720, 0, 1.1, () => { c.fillRect(-9, -470, 18, 480); for (let q = 0; q < 9; q++) at(c, 0, -470, q / 9 * TAU + .04 * Math.sin(t + q + i), 1, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(70, -46, 160, 30); c.quadraticCurveTo(70, -8, 0, 0); c.fill(); }); }); }
    at(c, W / 2, 800, 0, z, () => truck(c, on1 * (.75 + .25 * B.low), -5 * B.low - Math.sin(t * 50) * 1.2));
    c.save(); c.globalCompositeOperation = 'lighter'; // volumetric cones
    for (const s of [-585, -430, 430, 585]) { const x = W / 2 + s * z, y = 800 + 54 * z, a = -Math.PI / 2 + s / 1500 + .09 * Math.sin(t * .8 + s); const q = c.createRadialGradient(x, y, 20, x, y, 1100); q.addColorStop(0, `rgba(255,224,150,${.36 * on1})`); q.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1200 * Math.cos(a - .2), y + 1200 * Math.sin(a - .2)); c.lineTo(x + 1200 * Math.cos(a + .2), y + 1200 * Math.sin(a + .2)); c.fill(); } c.restore();
    for (let i = 0; i < 60; i++) { const x = (rnd(i) * W + t * 14 * (1 + rnd(i + 5))) % W, y = (rnd(i + 80) * 640 - t * 10 * rnd(i + 3) + 640) % 640; circle(c, x, y, 1 + 2.5 * rnd(i + 9), `rgba(255,230,170,${.35 * on1})`); }
    const R = rows(L.words, 2), sz = Math.min(...R.map(r => rowSize(r, 1660, 185, { wd: .62 })));
    R.forEach((r, j) => wordRow(r, sz, { wd: .62 }, (w, x, ww, s) => { const k = t - w.t0; if (k < 0) return; const e = outExpo(k / .4), hot = decay(k, 5);
      letters(c, U(w.w), W / 2 + x, 170 + j * (sz * .92), { size: s, wd: .62, ext: [0, 16, 5, '#7a3208'] }, (i) => ({ dy: (1 - outBack(clamp(k / .35 - i * .05))) * 70, a: clamp(k * 14 - i * .5), fill: mix(C.cream, '#ffffff', hot) })); }));
    return { bloom: .4 + .4 * B.low, vhs: o.v ? 0 : .8, ca: 1 + B.low * 2, vig: .6, grain: .1 };
  },

  // denim-stitched pocket, bills flying, each word inflates until it owns the screen
  pocket(c, L, t, B, o) {
    const pal = pick([[C.teal, C.gold, C.cream], [C.orange, C.ink, C.cream], [C.green, C.gold, C.cream]], o.v), g = chunks(L, .17), i = Math.max(0, g.findIndex((w, k) => t < (g[k + 1]?.t0 ?? 1e9))), w = g[i], u = t - w.t0;
    fillAll(c, pal[0]); c.strokeStyle = 'rgba(0,0,0,.13)'; c.lineWidth = 3; c.beginPath(); for (let k = -H; k < W; k += 15) { c.moveTo(k, 0); c.lineTo(k + H, H); } c.stroke();
    const pk = 1 + .03 * B.low + i * .035; at(c, W / 2, H / 2 + 60, 0, pk, () => { c.fillStyle = mix(pal[0], '#000000', .28); const P = () => { c.beginPath(); c.moveTo(-800, -420); c.lineTo(800, -420); c.lineTo(760, 330); c.lineTo(0, 560); c.lineTo(-760, 330); c.closePath(); }; P(); c.fill(); c.strokeStyle = pal[1]; c.lineWidth = 8; c.setLineDash([34, 18]); c.lineDashOffset = -t * 90; c.save(); c.scale(.965, .955); P(); c.stroke(); c.restore(); c.setLineDash([]); });
    for (let q = 0; q < 26; q++) { const v = ((t - L.a) * (.55 + .4 * rnd(q)) + rnd(q + 50)) % 1, a = -Math.PI / 2 + (rnd(q + 9) - .5) * 2.1, d = v * 1500; at(c, W / 2 + Math.cos(a) * d, H * .9 + Math.sin(a) * d + v * v * 700, v * 9 + q, [1.5 * Math.cos(v * 14 + q), 1.5], () => { c.fillStyle = '#cfe3b4'; c.fillRect(-52, -24, 104, 48); c.strokeStyle = '#3c7a4c'; c.lineWidth = 4; c.strokeRect(-46, -18, 92, 36); circle(c, 0, 0, 12, '#3c7a4c'); }); }
    for (let k = Math.max(0, i - 1); k <= i; k++) { const v = t - g[k].t0, dur = Math.max(.25, (g[k + 1]?.t0 ?? g[k].t1 + .3) - g[k].t0), gone = k < i ? outExpo(u / .22) : 0, inf = outBack(clamp(v / Math.min(dur, .45)), 1.4); if (gone >= 1) continue;
      const h = lerp(150, g[k].w.length > 9 ? 330 : 520, inf) * (1 - gone), wd = lerp(500, 1540, inf); at(c, W / 2, H / 2 + (gone ? -gone * 900 : 0), Math.sin(v * 9) * .025 * decay(v, 3), 1 + .03 * B.low, () => { const f = { ...fit(U(g[k].w), wd, Math.max(20, h)), wg: lerp(.2, 1, inf) }; for (let q = 12; q > 0; q--) text(c, U(g[k].w), q * 1.6, q * 3, { ...f, fill: q > 11 ? 'rgba(0,0,0,.35)' : mix(pal[1], C.ink, .35) }); text(c, U(g[k].w), 0, 0, { ...f, fill: pal[2] }); }); }
    return { zoom: .12 * decay(u, 12), ca: 1 + 4 * decay(u, 9), half_: .55, bloom: .15 };
  },

  // a wall of subs. every kick pushes a pressure wave through the letters
  trunk(c, L, t, B, o) {
    const pal = pick([[C.ink, C.gold, C.orange], [C.red, C.cream, C.cream], [C.deep, C.salmon, C.salmon]], o.v), ks = B.kicks.filter(k => t - k >= 0 && t - k < .9); fillAll(c, pal[0]);
    const z = 1 + .05 * B.low; at(c, W / 2, H / 2, .02 * Math.sin(t * 2), z, () => { for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) at(c, i * 540 + (j % 2 ? 270 : 0), j * 470, 0, 1, () => speaker(c, 262, Math.sin(t * 60) * .35 * B.low + B.low, '#141d1f', '#25343a', pal[1])); });
    c.fillStyle = pal[0]; c.globalAlpha = .38; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    for (const k of ks) { const r = (t - k) * 2100; c.strokeStyle = pal[2]; c.lineWidth = 34 * (1 - (t - k) / .9); c.globalAlpha = .75 * (1 - (t - k) / .9); c.beginPath(); c.arc(W / 2, H / 2, r, 0, TAU); c.stroke(); } c.globalAlpha = 1;
    const wave = (x, y) => { let dx = 0, dy = 0; for (const k of ks) { const r = Math.hypot(x - W / 2, y - H / 2) + 1, d = (r - (t - k) * 2100) / 170, a = 46 * Math.exp(-d * d) * (1 - (t - k) / .9); dx += (x - W / 2) / r * a; dy += (y - H / 2) / r * a; } return [x + dx, y + dy]; };
    const R = rows(L.words, 3), vis = R.map(r => outBack(clamp((t - r[0].t0) / .22), 1.15)), nv = Math.max(1, vis.reduce((a, b) => a + b, 0)), hh = Math.min(560, 960 / nv); let yy = H / 2 - hh * nv / 2; R.forEach((r, j) => { if (vis[j] < .03) return; const f = fit(str(r), 1740, hh * vis[j] * .86), y = yy + hh * vis[j] / 2; yy += hh * vis[j]; const La = lay(str(r), f), sung = r.filter(w => t >= w.t0).reduce((s, w) => s + w.w.length + 1, 0);
      for (const pass of [1, 0]) { c.beginPath(); for (const gg of La.gl) if (gg.i < sung) trace(c, gg.g, gg.k, W / 2 - 870 + gg.x * f.sx + (pass ? 14 : 0), y + La.cap / 2 + (pass ? 18 : 0), f.sx, wave, 6); c.fillStyle = pass ? '#05090a' : C.cream; c.fill(); } });
    const last = L.words[cur(L, t)]; return { ca: 1 + 3 * B.kick, shA: .05 * B.kick, shR: .1 + (1 - B.kick) * .9, bulge: .07 * B.low, bloom: .3, zoom: last ? .06 * decay(t - last.t0, 14) : 0 };
  },

  // the kid, up front, with the words standing behind and rushing past
  kid(c, L, t, B, o) {
    const pal = pick([[C.orange, '#ff8f2e', C.cream, C.ink], [C.sky, '#bfe7e1', C.red, C.ink], [C.red, '#ee3a3c', C.cream, C.ink], [C.gold, '#f0bf62', C.ink, C.red]], o.v), u = t - L.a;
    rays(c, W / 2, 640, 14, t * .22 + B.kickN * .11, pal[0], pal[1]);
    const side = o.v % 2 ? -1 : 1, g = chunks(L, .13), R = rows(g, 4), cx = W / 2 - side * 424, vis = R.map(r => outBack(clamp((t - r[0].t0) / .22), 1.2)), n = Math.max(.5, vis.reduce((a, b) => a + b, 0)), HH = Math.min(420, 1000 / n); let y = H / 2 - HH * n / 2;
    R.forEach((r, j) => { const h = HH * vis[j]; const shown = r.filter(w => t >= w.t0); if (h < 8 || !shown.length) return; const v = t - shown[shown.length - 1].t0, f = fit(str(r), 980, h * .9), La = lay(str(r), f), sung = shown.reduce((s, w) => s + w.w.length + 1, 0), nw = sung - shown[shown.length - 1].w.length - 1;
      for (const pass of [8, 0]) for (let q = pass; q >= (pass ? 1 : 0); q--) { c.beginPath(); for (const gg of La.gl) if (gg.i < sung) trace(c, gg.g, gg.k, cx - 490 + gg.x * f.sx + q * 2 * side, y + h / 2 + La.cap / 2 + q * 2 - (gg.i >= nw ? 90 * decay(v, 13) : 0), f.sx); c.fillStyle = pass ? pal[3] : pal[2]; c.fill(); } y += h; });
    const z = (o.z || .9) * (1 + .035 * B.low), inn = outBack(clamp(u / .4), 1.3); at(c, W / 2 + side * 520, lerp(1700, 575, inn), .04 * Math.sin(B.beat * Math.PI / 2) + side * .03, z, () => { c.save(); c.translate(-side * 24, 20); kid(c, { t, beat: B.beat, k: B.low, open: B.vox, flat: pal[3] }); c.restore(); kid(c, { t, beat: B.beat, k: B.low, open: B.vox, lit: o.lit || 0, look: Math.sin(t * 1.1) * .5 - side * .3 }); });
    return { half_: .35, ca: 1 + 3 * B.kick, zoom: .16 * decay(u, 7) + .03 * B.kick, bloom: .2 };
  },

  // the line woven into a lawn chair
  weave(c, L, t, B, o) {
    const pal = pick([[C.green, C.cream, C.gold], [C.orange, C.cream, C.red], [C.teal, C.salmon, C.cream]], o.v), u = t - L.a, s = 154, R = rows(L.words, 3), at_ = j => j % 2 && R[(j - 1) / 2 | 0];
    c.save(); c.translate(W / 2, H / 2); c.rotate(-.035 + .02 * Math.sin(t * 1.3)); c.scale(1.1 + .025 * B.low, 1.1 + .025 * B.low); c.translate(-W / 2, -H / 2);
    weave(c, t, { s, grow: inv(-.15, .5, u), a: pal[0], b: pal[1], line: pal[2], bg: C.ink, skip: at_ });
    R.forEach((r, i) => { const y = (i * 2 + 1.5) * s, first = r[0].t0, k = outExpo(clamp((t - first + .12) / .4)), dir = i % 2 ? -1 : 1, x = dir * (1 - k) * 2300; c.save(); c.translate(x, 0);
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-300, y - 112, W + 600, 250); c.fillStyle = C.ink; c.fillRect(-300, y - 122, W + 600, 244); c.fillStyle = pal[2]; c.fillRect(-300, y - 110, W + 600, 8); c.fillRect(-300, y + 102, W + 600, 8);
      const f = fit(str(r), 1590, 172), La = lay(str(r), f); let n = 0; r.forEach(w => { const a = n; n += w.w.length + 1; const v = t - w.t0; if (v < -.02) return; for (const gg of La.gl) if (gg.i >= a && gg.i < n - 1) { c.beginPath(); const hop = decay(v, 9) * 60; trace(c, gg.g, gg.k, W / 2 - 795 + gg.x * f.sx, y + La.cap / 2 - hop, f.sx); c.fillStyle = v < .16 ? '#ffffff' : pick([C.cream, pal[0] === C.orange ? C.gold : C.salmon], i); c.fill(); } }); c.restore(); });
    c.restore(); return { half_: .3, ca: 1 + 3 * B.kick, whip: u < .2 ? [.05 * (1 - u / .2), 0] : [0, 0], bloom: .15 };
  },

  // airbrushed tee from the mall kiosk
  shirt(c, L, t, B, o) {
    const base = pick(['#7fb089', '#f39c86', '#9ed6d0'], o.v), dk = mix(base, C.ink, .5), u = t - L.a; fillAll(c, base);
    const fold = (x, y) => [x + 16 * Math.sin(y * .006 + t * 1.6) + 12 * B.low * Math.sin(y * .012 + t * 7), y + 13 * Math.sin(x * .005 + t * 1.3) + 12 * B.low * Math.sin(x * .011 - t * 6)];
    c.save(); c.globalAlpha = .13; for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? '#ffffff' : dk; c.lineWidth = 90; c.beginPath(); for (let y = -50; y < H + 60; y += 40) { const x = i * 250 - 60 + 80 * Math.sin(y * .003 + i + t * .5); y < 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); } c.restore();
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 2; c.beginPath(); for (let y = 0; y < H; y += 7) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
    const heart = (x, y, s, col, r) => at(c, x, y, r, s, () => { for (const [q, cc] of [[1.12, C.white], [1, col]]) { c.save(); c.scale(q, q); c.fillStyle = cc; c.beginPath(); c.moveTo(0, 46); c.bezierCurveTo(-92, -22, -48, -84, 0, -34); c.bezierCurveTo(48, -84, 92, -22, 0, 46); c.fill(); c.restore(); } c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-24, -34, 14, 8, -.6, 0, TAU); c.fill(); });
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + t * .25, r = 470 + 40 * Math.sin(t * 2 + i); heart(W / 2 + r * 1.72 * Math.cos(a), H / 2 + r * .93 * Math.sin(a), (.75 + .5 * rnd(i) + .22 * B.kick) * outBack(clamp(u * 3 - i * .08)), pick([C.red, C.orange, C.gold], i), Math.sin(t * 2 + i) * .3); }
    const R = rows(L.words, 3), sz = Math.min(330, ...R.map(r => sizeFor(r.map(w => w.w).join(' '), 1560, 900, { font: 'script' }))), F = { size: sz, font: 'script', track: 0 };
    R.forEach((r, j) => { let sp = sz * .24, ws = r.map(w => lay(w.w, F).w), x = -(ws.reduce((a, b) => a + b, 0) + sp * (r.length - 1)) / 2; r.forEach((w, i) => { const v = t - w.t0, X = x; x += ws[i] + sp; if (v < 0) return; const kk = outCubic(v / .28), y = H / 2 + 30 + (j - (R.length - 1) / 2) * sz * .98;
      c.save(); c.translate(W / 2, y); c.rotate(-.07); c.beginPath(); c.rect(X - 60, -sz * 1.1, (ws[i] + 150) * kk, sz * 2); c.clip(); const b = 1 + .22 * decay(v, 10); c.translate(X + ws[i] / 2, 0); c.scale(b, b);
      const T = z => text(c, w.w, 0, 0, { ...F, warp: fold, ...z }); T({ stroke: 'rgba(255,255,255,.25)', lw: 66 }); T({ stroke: C.ink, lw: 44 }); T({ stroke: C.white, lw: 24 }); const g = c.createLinearGradient(0, -sz * .5, 0, sz * .5); g.addColorStop(0, C.gold); g.addColorStop(.45, C.orange); g.addColorStop(1, '#d81f4a'); T({ fill: g }); c.restore();
      if (v < .6) at(c, W / 2 + X + ws[i], y - sz * .3, v * 3, outBack(v * 5) * (1 - v / .6) * 1.6, () => { for (let q = 0; q < 2; q++) { c.rotate(q * Math.PI / 4); poly(c, [[0, -70], [9, -9], [70, 0], [9, 9], [0, 70], [-9, 9], [-70, 0], [-9, -9]], C.white); } }); }); });
    return { bloom: .3, ca: .8 + 2 * B.kick, half_: .18, zoom: .1 * decay(u, 9) };
  },

  // rubber type: whoever is speaking takes the width, everyone else gets squeezed
  rubber(c, L, t, B, o) {
    const pal = pick([[C.salmon, C.ink, C.red], [C.gold, C.ink, C.orange], [C.ink, C.gold, C.salmon]], o.v); fillAll(c, pal[0]); const R = rows(L.words, Math.min(3, Math.ceil(L.words.length / 3)) || 1), vis = R.map(r => outBack(clamp((t - r[0].t0 + .05) / .25), 1.15)), nv = Math.max(1, vis.reduce((a, b) => a + b, 0)), hh = 960 / nv; let yy = 60;
    R.forEach((r, j) => {
      const act = r.map((w, i) => { const e = (r[i + 1]?.t0 ?? w.t1 + .25), k = t - w.t0; return t < w.t0 ? 0 : t < e ? spring(k, 3.2, 7) : spring(e - w.t0, 3.2, 7) * Math.exp(-9 * (t - e)); }), live = t >= r[0].t0 - .05, wt = r.map((w, i) => (t < w.t0 ? .16 : .85) * Math.sqrt(w.w.length) + 2.6 * act[i]), sum = wt.reduce((a, b) => a + b, 0), gap = 22; let x = 70; if (!live) return;
      const y0 = yy; yy += hh * vis[j]; r.forEach((w, i) => { const ww = (1780 - gap * (r.length - 1)) * wt[i] / sum, v = t - w.t0, h = (hh - 26) * (1 - .1 * Math.abs(act[i])); if (v >= 0) { const wob = decay(v, 5) * 26, cx = x + ww / 2, cy = y0 + hh / 2, f = fit(U(w.w), ww, h); const WP = (X, Y) => [X, Y + wob * Math.sin((X - cx) * .012 + v * 40) * Math.cos((X - cx) / ww * 3)];
        text(c, U(w.w), cx + 11, cy + 14, { ...f, fill: pal[2], warp: WP }); text(c, U(w.w), cx, cy, { ...f, fill: pal[1], warp: WP }); } x += ww + gap; }); });
    return { half_: .25, bulge: .06 * B.low, ca: 1 + 2.5 * B.kick, bloom: .1 };
  },

  // the record: spins, stops dead, and gets pulled back when the words say so
  tape(c, L, t, B, o) {
    const st = L.words.find(w => /^stop/i.test(w.w))?.t0 ?? 1e9, bk = L.words.find(w => w.t0 > st && /^bring|^back|^rewind/i.test(w.w))?.t0 ?? 1e9, go = L.words.find(w => w.t0 > bk + .3 && /^what/i.test(w.w))?.t0 ?? 1e9;
    let r = (Math.min(t, st) - L.a) * 4.2; if (t > bk) r -= (Math.min(t, go) - bk) * 13; if (t > go) r += (t - go) * 4.2; const halt = t >= st && t < bk, rew = t >= bk && t < go;
    fillAll(c, halt ? C.red : rew ? C.ink : C.deep); at(c, W / 2, H / 2, 0, 1 + .02 * B.low, () => {
      circle(c, 14, 20, 700, 'rgba(0,0,0,.35)'); circle(c, 0, 0, 700, '#0b0f11'); c.save(); c.rotate(r); c.strokeStyle = '#1f2b2f'; c.lineWidth = 3; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(0, 0, 300 + i * 15, 0, TAU); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.09)'; for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 690, a - .22, a + .22); c.fill(); } ring(c, str(L.words), 0, 0, 602, 0, { size: 120, wd: .35, fill: C.gold }); ring(c, str(L.words), 0, 0, 470, 1, { size: 74, wd: .35, fill: C.salmon });
      circle(c, 0, 0, 300, C.orange); circle(c, 0, 0, 276, C.cream); c.save(); c.beginPath(); c.arc(0, 0, 270, 0, TAU); c.clip(); c.drawImage(cookStill(), -420, -300, 840, 560); c.restore(); c.restore(); });
    const g = chunks(L, .17), w = g.filter(w => t >= w.t0).pop(); if (w) { const v = t - w.t0; at(c, W / 2, H / 2, -.05, lerp(2.2, 1, outExpo(v / .18)), () => { const f = fit(U(w.w), Math.min(1500, 260 + w.w.length * 170), 300); for (let q = 14; q > 0; q--) text(c, U(w.w), q * 1.2, q * 2, { ...f, fill: C.ink }); text(c, U(w.w), 0, 0, { ...f, fill: C.cream, stroke: C.ink, lw: 14 }); text(c, U(w.w), 0, 0, { ...f, fill: C.cream }); }); }
    const L2 = text; if (halt || rew) { c.fillStyle = C.cream; if (halt) { c.fillRect(110, 90, 34, 120); c.fillRect(170, 90, 34, 120); } else for (let i = 0; i < 2; i++) poly(c, [[110 + i * 80, 150], [190 + i * 80, 90], [190 + i * 80, 210]], C.cream); }
    return { vhs: rew ? 2.2 : halt ? 1.4 : .3, glitch: rew ? .45 : 0, roll: rew ? (t - bk) * 1.5 % 1 * .0 + .02 * Math.sin(t * 50) : 0, ca: rew ? 6 : 1.5, bloom: .25, flash: halt ? .5 * decay(t - st, 14) : 0, inv: 0, zoom: w ? .08 * decay(t - w.t0, 12) : 0 };
  },

  // full-bleed accordion rows
  fill(c, L, t, B, o) {
    const pals = [[[C.orange, C.ink], [C.cream, C.red], [C.green, C.cream], [C.ink, C.gold]], [[C.red, C.cream], [C.ink, C.salmon], [C.gold, C.ink], [C.teal, C.cream]], [[C.sky, C.ink], [C.orange, C.cream], [C.ink, C.sky], [C.salmon, C.red]]], P = pick(pals, o.v), g = chunks(L, .15), R = rows(g, Math.min(5, Math.max(3, Math.ceil(g.length / 1.8)))), n = R.length;
    const wt = R.map((r, i) => { const a = r[0].t0, b = R[i + 1]?.[0].t0 ?? 1e9, k = t < a ? 0 : t < b ? outBack(clamp((t - a) / .22), 1.2) : 1 - outExpo((t - b) / .3); return .16 + (t >= a ? .2 : 0) + 2.1 * k; }), sum = wt.reduce((a, b) => a + b, 0); let y = 0;
    R.forEach((r, i) => { const h = H * wt[i] / sum, [bg, fg] = P[i % P.length]; c.fillStyle = bg; c.fillRect(0, y, W, h + 2); const f = fit(str(r), W - 70, Math.max(6, h - 34)), La = lay(str(r), f), sung = r.filter(w => t >= w.t0).reduce((s, w) => s + w.w.length + 1, 0), last = r.filter(w => t >= w.t0).pop();
      for (const gg of La.gl) { if (h < 40 && gg.i >= sung) continue; const on = gg.i < sung, v = last ? t - last.t0 : 9, fresh = on && gg.i >= sung - last.w.length - 1; c.beginPath(); trace(c, gg.g, gg.k, 35 + gg.x * f.sx, y + h / 2 + La.cap / 2 + (fresh ? -h * .22 * decay(v, 14) : 0), f.sx); if (on) { c.fillStyle = fresh && v < .07 ? C.white : fg; c.fill(); } else { c.strokeStyle = fg; c.globalAlpha = .4; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; } } y += h; });
    return { half_: .4, ca: 1 + 3 * B.kick, bloom: .1, whip: [0, .02 * B.kick] };
  },

  // one word at a time, at full volume
  slam(c, L, t, B, o) {
    const P = pick([[[C.red, C.cream], [C.cream, C.ink], [C.ink, C.orange], [C.gold, C.ink]], [[C.ink, C.cream], [C.cream, C.ink]], [[C.teal, C.gold], [C.orange, C.ink], [C.salmon, C.red], [C.ink, C.sky]]], o.v), g = chunks(L, o.min || .19); let i = g.findIndex((w, k) => t < (g[k + 1]?.t0 ?? 1e9)); const w = g[i], v = t - w.t0, [bg, fg] = P[i % P.length];
    fillAll(c, bg); if (v < 0) return {}; const mode = i % 4, e = outExpo(v / .16), sg = i % 2 ? 1 : -1;
    if (mode === 1) rays(c, W / 2, H / 2, 18, i + t * .5, bg, mix(bg, fg, .16)); if (mode === 2) { c.fillStyle = mix(bg, fg, .15); for (let q = 0; q < 14; q++) c.fillRect(0, ((q * 160 + t * 500) % 2240) - 200, W, 80); } if (mode === 3) for (let q = 7; q > 0; q--) circle(c, W / 2, H / 2, q * 190 * (.6 + .6 * outCubic(v * 2)), q % 2 ? mix(bg, fg, .15) : bg);
    const f = fit(U(w.w), 1780, w.w.length < 5 ? 780 : w.w.length < 9 ? 620 : 470), nn = 7;
    for (let q = nn; q > 0; q--) at(c, W / 2, H / 2, sg * .02 * q * e, 1 + q * .16 * outCubic(v * 2.4), () => { c.globalAlpha = .5 * (1 - q / nn); text(c, U(w.w), 0, 0, { ...f, stroke: fg, lw: 4 }); });
    at(c, W / 2, H / 2, sg * (.16 * (1 - e) - .02), lerp(3, 1, e) + v * .05, () => { for (let q = 16; q > 0; q--) text(c, U(w.w), q * 1.5 * sg, q * 2, { ...f, fill: mix(bg, '#000000', .55) }); text(c, U(w.w), 0, 0, { ...f, fill: fg }); });
    return { zoom: .3 * decay(v, 13), ca: 1 + 9 * decay(v, 10), shA: .07 * decay(v, 6), shR: v * 2.2, half_: .3, bloom: .12, inv: o.v === 1 && v < .034 ? 1 : 0 };
  },

  // drums of type. the middle one turns to face you with each word
  cyl(c, L, t, B, o) {
    const pal = pick([[C.ink, C.orange, C.teal, C.cream], [C.red, C.cream, '#8c1218', C.gold], [C.sky, C.ink, '#6fb0ac', C.red]], o.v); fillAll(c, pal[0]); const s = str(L.words) + '  ', R = 1330, i = cur(L, t);
    const band = (y, h, rot, face, back, active) => { const f = { size: h / CAP * 1000, wd: .55 }, La = lay(s, f), rep = Math.max(1, Math.round(TAU * R / La.w)), k = TAU * R / (rep * (La.w + f.size * .02)); const pts = (x, yy) => { const a = x / R + rot; return proj(R * Math.sin(a), y + yy, R - R * Math.cos(a), 0, .16 * Math.sin(t * .9), 2700); };
      for (const side of [1, 0]) for (let q = 0; q < rep; q++) for (const gg of La.gl) { if (gg.ch === ' ') continue; const mid = (gg.x + gg.w / 2 + q * (La.w + f.size * .02)) * k, cs = Math.cos(mid / R + rot); if ((cs < 0) !== !!side || Math.abs(cs) < .04) continue; c.beginPath(); trace(c, gg.g, gg.k, (gg.x + q * (La.w + f.size * .02)) * k, h / 2, k, pts, 3); const hot = active && !side && q === active[1] && gg.i >= active[2] && gg.i < active[3]; c.fillStyle = side ? back : hot ? pal[3] : mix(back, face, .25 + .75 * cs); c.fill(); } return [La, k, rep]; };
    const La = lay(s, { size: 330 / CAP * 1000, wd: .55 }), rep = Math.max(1, Math.round(TAU * R / La.w)), k = TAU * R / (rep * (La.w + 330 / CAP * 20)); let n = 0; const mids = L.words.map(w => { const a = n, b = n + w.w.length; n = b + 1; return [(La.gl[a].x + La.gl[b - 1].x + La.gl[b - 1].w) / 2 * k / R, a, b]; });
    let rot = -(mids[0][0]) + .5 * (1 - outExpo((t - L.a) * 2)); for (let q = 1; q < mids.length; q++) rot -= (mids[q][0] - mids[q - 1][0]) * outBack(clamp((t - L.words[q].t0 + .07) / .2), 1.1);
    band(-640, 170, t * .5, pal[1], pal[2]); band(640, 170, t * .5 + 1, pal[1], pal[2]); band(-370, 230, -t * .7, pal[1], pal[2]); band(370, 230, -t * .7 + 2, pal[1], pal[2]); band(0, 330, rot, pal[1], pal[2], i >= 0 ? [0, 0, mids[i][1], mids[i][2]] : null);
    const v = i >= 0 ? t - L.words[i].t0 : 9; return { ca: 1.2 + 3 * B.kick, bulge: .1 + .05 * B.low, whip: [.03 * decay(v, 16), 0], bloom: .25, half_: .15 };
  },

  // words hung from locs, gold tips and all
  locs(c, L, t, B, o) {
    const pal = pick([[C.salmon, C.ink], [C.green, C.cream], [C.orange, C.ink]], o.v), u = t - L.a; fillAll(c, pal[0]); circle(c, W / 2, H * .55, 560 + 40 * B.low, mix(pal[0], '#ffffff', .16)); circle(c, W / 2, H * .55, 380 + 60 * B.low, mix(pal[0], '#ffffff', .28));
    const loc = (x, len, w, a, i) => { c.lineCap = 'round'; const n = 12; let px = x, py = -40; for (let q = 1; q <= n; q++) { const f = q / n, X = x + Math.sin(a * f) * len * f, Y = -40 + Math.cos(a * f) * len * f; c.strokeStyle = q > n * .7 ? C.gold : C.hair; c.lineWidth = w * (1 + .14 * Math.sin(q * 2.4 + i)); c.beginPath(); c.moveTo(px, py); c.lineTo(X, Y); c.stroke(); px = X; py = Y; } return [px, py, a]; };
    for (let i = 0; i < 17; i++) loc(i * 122 - 10, 150 + 210 * rnd(i + 3), 58, .16 * Math.sin(t * 2.3 + i * .7) + .1 * B.low * (i % 2 ? 1 : -1), i);
    const R = rows(L.words, 3), sz = Math.min(330, ...R.map(r => rowSize(r, 1700, 230, { wd: .28 })));
    const it = []; R.forEach((r, j) => wordRow(r, sz, { wd: .28 }, (w, x, ww) => it.push([w, x, ww, j]))); it.sort((a, b) => b[3] - a[3]);
    for (const [w, x, ww, j] of it) { const v = t - w.t0 + .05; if (v < 0) continue; const y = 330 + j * 285, k = spring(v, 1.6, 4.2), a = .13 * Math.exp(-2.6 * v) * Math.sin(v * 9 + x) + .025 * Math.sin(t * 3 + x), p = loc(W / 2 + x, (y - 60) * Math.max(.05, k), 44, a, x | 0); at(c, p[0], p[1] + sz * .33, -a * 1.6, 1, () => { c.fillStyle = pal[1]; for (let q = 9; q > 0; q--) text(c, U(w.w), q, q * 1.8, { size: sz, wd: .28, fill: mix(pal[0], C.ink, .75) }); text(c, U(w.w), 0, 0, { size: sz, wd: .28, fill: v < .12 ? C.white : pal[1] === C.ink ? C.cream : pal[1] }); }); }
    return { half_: .3, ca: 1 + 2 * B.kick, bloom: .15, zoom: .08 * decay(u, 8) };
  },

  // looking straight up
  rays(c, L, t, B, o) {
    const u = t - L.a, up = o.p0 + (t - L.a) / (L.b - L.a); rays(c, W / 2, 210, 22, t * .16, o.v ? C.deep : '#2f9c9c', o.v ? C.teal : '#57b9b4');
    for (let i = 5; i > 0; i--) circle(c, W / 2, 210, i * 96 * (1 + .05 * B.low * i), mix(o.v ? C.teal : '#57b9b4', C.orange, 1 - i / 6)); circle(c, W / 2, 210, 84 + 16 * B.low, '#fff7d6');
    for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, y = ((rnd(i) * 1500 + t * (90 + 60 * rnd(i + 4))) % 1500) - 150, x = W / 2 + s * (560 + 420 * rnd(i + 8)); c.fillStyle = o.v ? 'rgba(20,60,64,.9)' : C.white; for (let q = 0; q < 4; q++) circle(c, x + q * 62 - 90, y + 16 * Math.sin(q * 2 + i), 48 + 18 * rnd(i * 4 + q), c.fillStyle); }
    const R = rows(L.words, 4), P = (x, y) => proj(x, y, y * -1.0 + 120, 0, 0, 1250, W / 2, 640); let yy = -325; const hs = R.length > 3 ? 184 : 232; R.forEach((r, j) => { const f = fit(str(r), 1500, hs * .84), La = lay(str(r), f); let n = 0; r.forEach(w => { const a = n; n += w.w.length + 1; const v = t - w.t0; if (v < 0) return; const rise = (1 - outExpo(v / .35)) * 420; for (const ps of [2, 1, 0]) { c.beginPath(); for (const gg of La.gl) if (gg.i >= a && gg.i < n - 1) trace(c, gg.g, gg.k, -750 + gg.x * f.sx, yy + j * hs + La.cap / 2 + rise, f.sx, (x, y) => { const q = P(x, y); return [q[0] + ps * 3, q[1] + ps * 7]; }, 3); c.fillStyle = ps ? (o.v ? '#04181a' : '#0c3033') : o.v ? C.gold : C.cream; c.fill(); } }); });
    glow(c, W / 2, 210, 800, '#ffb84a', .18 + .2 * B.low); return { bloom: .3, ca: 1 + B.kick * 2, half_: .25, zoom: .05 * B.kick, c: [.5, .8] };
  },

  // mocking mouth: the type has to fit between the jaws
  teeth(c, L, t, B, o) {
    const pal = pick([[C.skin, '#3a070d', C.cream], [C.green, '#0b1a1c', C.orange], [C.orange, '#3a070d', C.cream]], o.v), g = chunks(L, .18), w = g.filter(w => t >= w.t0).pop(), v = w ? t - w.t0 : 0, nx = g[g.indexOf(w) + 1]?.t0 ?? 1e9, snap = Math.max(decay(v, 16), 1 - clamp((nx - t) / .07)); fillAll(c, pal[1]);
    const o2 = lerp(560, 130, snap) + 40 * B.vox, cy = H / 2 + 10; c.fillStyle = '#a3222f'; c.beginPath(); c.ellipse(W / 2, cy + o2 * .9, 800, o2 * .62, 0, 0, TAU); c.fill(); c.fillStyle = '#c23a42'; c.beginPath(); c.ellipse(W / 2, cy + o2 * .98, 640, o2 * .5, 0, 0, TAU); c.fill();
    const lipU = x => -60 + 90 * ((x - W / 2) / (W / 2)) ** 2 * (1), lipD = x => 40 - 130 * ((x - W / 2) / (W / 2)) ** 2;
    if (w) { const f = fit(U(w.w), 1500, Math.max(90, o2 * .74)); for (let q = 8; q > 0; q--) text(c, U(w.w), W / 2, cy + q * 2.5, { ...f, fill: '#160306' }); text(c, U(w.w), W / 2, cy, { ...f, fill: pal[2], warp: (x, y) => [x, y + ((x - W / 2) / (W / 2)) ** 2 * -70 + 20] }); }
    jaw(c, -40, W + 40, cy - o2 * .5 - 90, 1, 200, 11, C.white, '#d9584e', lipU); jaw(c, -120, W + 120, cy + o2 * .5 + 110, -1, 185, 12, C.white, '#d9584e', lipD);
    c.fillStyle = pal[0]; for (const [y, e, d] of [[cy - o2 * .5 - 170, lipU, -1], [cy + o2 * .5 + 190, lipD, 1]]) { c.beginPath(); c.moveTo(-50, y + d * 1300); for (let x = -50; x <= W + 50; x += 40) c.lineTo(x, y + e(x)); c.lineTo(W + 50, y + d * 1300); c.fill(); }
    for (const s of [-1, 1]) at(c, W / 2 + s * 520, cy - o2 * .5 - 330, 0, [s * .92, .92], () => { poly(c, [[-280, 80], [0, -30], [300, -90], [250, 110], [-20, 130]], C.salmon); circle(c, 40, 30, 62, C.red); c.fillStyle = '#1a0a08'; c.beginPath(); c.ellipse(40, 30, 13 + 12 * B.low, 56, 0, 0, TAU); c.fill(); circle(c, 66, 8, 13, C.white); poly(c, [[-320, 70], [-10, -90], [340, -160], [310, -84], [0, -26]], '#1d0c0e'); });
    return { ca: 1 + 6 * decay(v, 12), zoom: .1 * decay(v, 12), half_: .4, shA: .03 * decay(v, 8), shR: v * 2, bloom: .1 };
  },

  // "see me"
  eye(c, L, t, B, o) {
    const pal = pick([[C.skin, C.orange], [C.ink, '#ff5a1a'], [C.green, C.gold]], o.v), u = t - L.a, bl = B.kickN % 5 === 3 ? 1 - .9 * B.kick : 1; fillAll(c, pal[0]); for (let i = 0; i < 9; i++) { c.strokeStyle = mix(pal[0], C.ink, .25); c.lineWidth = 16; c.beginPath(); c.arc(W / 2, 1500, 1560 + i * 62 + 12 * Math.sin(t * 3 + i), Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
    at(c, W / 2, 440, -.03, (1 + .05 * B.low) * lerp(1.5, .93, outExpo(u / .6)), () => eye(c, outBack(clamp(u / .3)) * bl, B.low, 60 * Math.sin(t * 1.7), pal[1], str(L.words), -t * 1.1));
    const R = [L.words], sz = Math.min(330, rowSize(L.words, 1800, 200, { wd: .1 })); wordRow(L.words, sz, { wd: .1 }, (w, x, ww, s, i) => { const v = t - w.t0; if (v < 0) return; const on = cur(L, t) === i; at(c, W / 2 + x, 965 - (on ? 14 : 0), 0, [1, lerp(2.4, on ? 1.22 : 1, outExpo(v / .2))], () => { text(c, U(w.w), 7, 9, { size: s, wd: .1, fill: C.ink }); text(c, U(w.w), 0, 0, { size: s, wd: .1, fill: on ? C.gold : C.cream }); }); });
    return { ca: 1 + 3 * B.kick, half_: .3, bulge: .12 * B.low, bloom: .2 };
  },

  // the block, built out of words
  city(c, L, t, B, o) {
    const pal = pick([[C.orange, C.cream, '#a13a08', C.ink], [C.teal, C.gold, '#0a3335', C.ink], [C.red, C.sky, '#6b0f14', C.ink]], o.v), u = t - L.a, R = rows(L.words, 3), ry = .42 * Math.cos(u * 1.25 + (o.v ? 2.4 : 0)), rx = -.1 + .1 * Math.sin(u * 1.1), live = R.map(r => outExpo((t - r[0].t0 + .04) / .35)), sh = (R.length - 1) / 2 * 300 - Math.max(0, live.reduce((a, b) => a + b, 0) - 1) * 150, zz = lerp(1, .93, inv(1, R.length, live.reduce((a, b) => a + b, 0))); fillAll(c, pal[0]);
    c.strokeStyle = mix(pal[0], '#000000', .16); c.lineWidth = 5; for (let i = -14; i <= 14; i++) { for (const ax of [0, 1]) { c.beginPath(); for (let q = -14; q <= 14; q += 2) { const a = ax ? i * 210 : q * 210, b = ax ? q * 210 : ((i * 210 + t * 500) % 420) + i * 0 + i * 210 - 210, p = proj(a, 480, b, ry, rx); q === -14 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke(); } }
    const items = []; R.forEach((r, j) => { const f = fit(str(r), 1500, 250), La = lay(str(r), f); let n = 0; r.forEach(w => { const a = n; n += w.w.length + 1; const v = t - w.t0; if (v < 0) return; items.push([La.gl.filter(q => q.i >= a && q.i < n - 1), f.sx, (j - (R.length - 1) / 2) * 300 + sh, La.cap, v]); }); });
    const N = 15, D = 300; c.translate(W / 2, H / 2); c.scale(zz, zz); c.translate(-W / 2, -H / 2); for (let q = N; q >= 0; q--) for (const [gl, sx, y, cap, v] of items) { const k = spring(v, 2.1, 7), z = q / N * D * k - 130 + (1 - outExpo(v / .3)) * -900; c.beginPath(); for (const g of gl) trace(c, g.g, g.k, -750 + g.x * sx, y + cap / 2, sx, (x, yy) => proj(x, yy, z, ry, rx), 2); c.fillStyle = q === 0 ? (v < .07 ? C.white : pal[1]) : q === N ? pal[3] : mix(pal[2], pal[3], q / N * .8); c.fill(); }
    const w = L.words[cur(L, t)], v = w ? t - w.t0 : 9; return { ca: 1 + 2 * decay(v, 10), zoom: .03 * decay(v, 12) + .03 * B.kick, half_: .35, bloom: .15 };
  },

  // straight down the barrel
  tunnel(c, L, t, B, o) {
    const pal = pick([[C.ink, C.orange, C.teal, C.ink, C.red], [C.red, C.ink, C.gold, C.ink], [C.green, C.ink, C.orange, C.ink, C.gold]], o.v), u = t - L.a; fillAll(c, pal[0]);
    const N = 17, sp = u * 3.1 + .12 * B.kickN; for (let i = 1; i <= N; i++) { const d = i - (sp % 1), s = 2.4 / d, id = Math.floor(sp) + i; at(c, W / 2, H / 2, .11 * d * Math.sin(t * .7) + d * .06, s, () => { c.fillStyle = pick(pal, id); c.fillRect(-W * .6, -H * .6, W * 1.2, H * 1.2); if (id % 3 === 0) { jaw(c, -W * .5, W * .5, -H * .5, 1, 110, 16, C.white, pick(pal, id + 1), () => 0, 100); jaw(c, -W * .5, W * .5, H * .5, -1, 110, 16, C.white, pick(pal, id + 1), () => 0, 100); } c.fillStyle = C.ink; c.globalAlpha = clamp((d - 3) / 15) * .85; c.fillRect(-W * .6, -H * .6, W * 1.2, H * 1.2); c.globalAlpha = 1; }); }
    circle(c, W / 2, H / 2, 150, C.ink); const g = chunks(L, .18); for (const w of [...g].reverse()) { const v = t - w.t0; const i = g.indexOf(w), dur = (g[i + 1]?.t0 ?? w.t1 + .4) - w.t0; if (v < -.0 || v > dur + .16) continue; const s = v < dur ? lerp(.1, 1, outExpo(v / .2)) + v * .12 : (1 + dur * .12) * Math.exp((v - dur) * 11); at(c, W / 2, H / 2, (i % 2 ? .05 : -.05) + (v - dur > 0 ? (v - dur) * 1.4 * (i % 2 ? 1 : -1) : 0), s, () => { c.globalAlpha = v < dur ? 1 : clamp(1 - (v - dur) / .16); const f = fit(U(w.w), 1560, w.w.length < 6 ? 560 : 400); if (v < dur) text(c, U(w.w), 0, 0, { ...f, stroke: C.ink, lw: 56, join: 'round' }); if (v < dur) for (let q = 10; q > 0; q--) text(c, U(w.w), 0, q * 3, { ...f, fill: C.red }); text(c, U(w.w), 0, 0, { ...f, fill: C.cream }); c.globalAlpha = 1; }); }
    return { zoom: .03 + .1 * B.kick, ca: 2 + 3 * B.kick, bloom: .3, half_: .2 };
  },

  // waves, literally
  juice(c, L, t, B, o) {
    const u = t - L.a, k = u / (L.b - L.a), lv = lerp(H * 1.05, H * .12, sm(k * 1.05)), wv = (x, p, a) => a * Math.sin(x * .0042 + t * 3.4 + p) + a * .45 * Math.sin(x * .011 - t * 5 + p), A = 46 + 40 * B.vox; fillAll(c, C.cream);
    const surf = (dy, p) => { c.beginPath(); c.moveTo(-10, H + 10); for (let x = -10; x <= W + 20; x += 16) c.lineTo(x, lv + dy + wv(x, p, A)); c.lineTo(W + 10, H + 10); c.closePath(); };
    const R = rows(L.words, 3), hh = 330, draw = (fg, w2) => R.forEach((r, j) => { const f = fit(str(r), 1700, 270), La = lay(str(r), f), sung = r.filter(w => t >= w.t0).reduce((s, w) => s + w.w.length + 1, 0), last = r.filter(w => t >= w.t0).pop(), y = H / 2 + (j - (R.length - 1) / 2) * hh; if (!last) return; c.beginPath(); for (const gg of La.gl) if (gg.i < sung) trace(c, gg.g, gg.k, 110 + gg.x * f.sx, y + La.cap / 2, f.sx, (x, yy) => [x + w2 * 18 * Math.sin(yy * .02 + t * 6), yy + wv(x, j, w2 * 26 + 6)], 5); c.fillStyle = fg; c.fill(); });
    draw(C.red, 0); c.fillStyle = '#ff6a5a'; surf(-46, 1.4); c.fill(); c.fillStyle = C.red; surf(0, 0); c.fill(); c.save(); surf(0, 0); c.clip(); for (let i = 0; i < 46; i++) { const y = H - ((t * (120 + 160 * rnd(i)) + rnd(i + 7) * H) % H); circle(c, rnd(i + 3) * W + 14 * Math.sin(t * 4 + i), y, 6 + 20 * rnd(i + 11), 'rgba(255,190,170,.28)'); } draw(C.cream, 1); c.restore();
    return { half_: .25, bloom: .15, ca: 1.2, bulge: .05 };
  },

  // the cookout, on tape or on paper
  photo(c, L, t, B, o) {
    const k = clamp((t - L.a) / (L.b - L.a)), p = lerp(o.p0, o.p1, k); 
    if (o.tape) { // camcorder pass through the yard
      const z = lerp(1.9, 2.15, p), hx = 9 * noise(t * 2.2) + 4 * noise(t * 7), hy = 8 * noise(t * 2 + 50); at(c, W / 2 + hx, H / 2 + hy, .012 * noise(t * 1.1), z, () => { c.translate(-590, -430); cookout(c, lerp(230, -210, p), 0, t); });
      const F = { size: 62, wd: .4, wg: .5, fill: C.white, align: 0 }; const T = (s, x, y, al = 0) => { text(c, s, x, y, { ...F, align: al, fill: C.ink, stroke: C.ink, lw: 16 }); text(c, s, x, y, { ...F, align: al }); }; T('PLAY', 190, 100); poly(c, [[110, 72], [160, 100], [110, 128]], C.white); const fr = Math.floor(t * 60) % 60; T('0:' + String(Math.floor(t)).padStart(2, '0') + ':' + String(fr).padStart(2, '0'), W - 110, 100, 1);
    } else { // the print itself, drifting, pulled apart into depth
      fillAll(c, '#0c1517'); const z = lerp(o.z0, o.z1, sm(p)); at(c, W / 2 + lerp(o.x0 || 0, o.x1 || 0, sm(p)), H / 2 + lerp(o.y0 || 0, o.y1 || 0, sm(p)), lerp(-.05, .03, p), z, () => { c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 60; c.fillStyle = '#f7efdb'; c.fillRect(-650, -450, 1300, 900); c.shadowBlur = 0; c.save(); c.beginPath(); c.rect(-600, -400, 1200, 800); c.clip(); c.translate(-600, -400); cookout(c, lerp(50, -50, p), 0, t * .6, o.chairs ?? 4); const g = c.createLinearGradient(0, 0, 1200, 800); g.addColorStop(0, 'rgba(255,120,40,.28)'); g.addColorStop(.4, 'rgba(255,190,90,0)'); g.addColorStop(1, 'rgba(120,30,60,.22)'); c.fillStyle = g; c.fillRect(0, 0, 1200, 800); c.restore(); });
    }
    const R = rows(L.words, 2), sz = Math.min(230, ...R.map(r => sizeFor(r.map(w => w.w).join(' '), 1640, 900, { font: 'script' }))), F = { size: sz, font: 'script', track: 0 }; const gr = c.createLinearGradient(0, H * .5, 0, H); gr.addColorStop(0, 'rgba(5,12,14,0)'); gr.addColorStop(1, 'rgba(5,12,14,.85)'); c.fillStyle = gr; c.fillRect(0, H * .5, W, H * .5);
    R.forEach((r, j) => { const sp = sz * .24, ws = r.map(w => lay(w.w, F).w); let x = -(ws.reduce((a, b) => a + b, 0) + sp * (r.length - 1)) / 2; r.forEach((w, i) => { const v = t - w.t0, X = x; x += ws[i] + sp; if (v < 0) return; const y = H - 118 - (R.length - 1 - j) * sz * .92; c.save(); c.translate(W / 2, y - sz * .18); c.rotate(-.03); c.beginPath(); c.rect(X - 40, -sz, (ws[i] + 110) * outCubic(v / .35), sz * 2); c.clip(); text(c, w.w, X + ws[i] / 2 + 5, 7, { ...F, fill: 'rgba(0,0,0,.65)', stroke: 'rgba(0,0,0,.5)', lw: 12 }); text(c, w.w, X + ws[i] / 2, 0, { ...F, fill: mix(C.cream, C.gold, decay(v, 2.5)) }); c.restore(); }); });
    return o.tape ? { vhs: 1.3, fade: .9, ca: 2.4, bloom: .35, vig: .6, grain: .13 } : { fade: .75, ca: .6, bloom: .35, vig: .75, grain: .11 };
  },

  // first show ever
  stage(c, L, t, B, o) {
    fillAll(c, '#080f14'); const cols = [C.orange, C.red, C.gold, C.teal, C.salmon]; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 11; i++) { const x = 60 + i * 180, a = Math.PI / 2 + .75 * Math.sin(t * 1.9 + i * .9) * (i % 2 ? 1 : -1), q = c.createRadialGradient(x, -30, 10, x, -30, 1300); q.addColorStop(0, pick(cols, i) + 'cc'); q.addColorStop(1, pick(cols, i) + '00'); c.fillStyle = q; c.globalAlpha = .45 + .5 * B.low; c.beginPath(); c.moveTo(x, -30); c.lineTo(x + 1500 * Math.cos(a - .1), -30 + 1500 * Math.sin(a - .1)); c.lineTo(x + 1500 * Math.cos(a + .1), -30 + 1500 * Math.sin(a + .1)); c.fill(); } c.restore();
    const R = rows(L.words, 3); R.forEach((r, j) => { const sz = rowSize(r, 1640, 230, { wd: .75 }); wordRow(r, sz, { wd: .75 }, (w, x) => { const v = t - w.t0; if (v < 0) return; letters(c, U(w.w), W / 2 + x, 180 + j * 250, { size: sz, wd: .75, ext: [0, 20, 6, '#5a1408'] }, i => ({ s: lerp(1.9, 1, outBack(clamp(v / .25 - i * .04))), a: clamp(v * 16 - i * .4), fill: (Math.floor(t * 12 + i) % 7 === 0) ? C.white : pick([C.cream, C.gold], j) })); }); });
    for (let l = 0; l < 3; l++) { c.fillStyle = ['#14282d', '#0b181c', '#030708'][l]; for (let i = 0; i < 17; i++) { const x = i * 124 - 40 + l * 50, j = Math.abs(Math.sin(B.beat * Math.PI / 2 + rnd(i + l * 20) * 1.2)) * 46, y = 880 + l * 75 - j; circle(c, x, y, 48); c.fill(); c.beginPath(); c.roundRect(x - 78, y + 40, 156, 300, 60); c.fill(); if (rnd(i * 3 + l) > .45) { c.save(); c.translate(x + 60, y + 60); c.rotate(.25 * Math.sin(t * 5 + i)); c.beginPath(); c.roundRect(-19, -215, 38, 240, 19); c.fill(); c.fillRect(-19, -245, 11, 50); c.fillRect(8, -245, 11, 50); c.restore(); } } }
    return { bloom: .8, ca: 1.5 + 3 * B.kick, bulge: .06 * B.low, zoom: .05 * B.kick, grain: .1 };
  },

  // last look: the kid grins, the lights go
  outro(c, L, t, B, o) {
    const u = t - L.a, T = L.b - L.a, dark = sm(inv(4.2, 6.4, u)), end = inv(T - 2.6, T - 1.2, u); 
    if (u < 4.4) { rays(c, W / 2, 640, 14, t * .2 + B.kickN * .05, mix(C.orange, C.ink, dark), mix('#ff8f2e', C.ink, dark)); const n = 5; for (let i = 0; i < n; i++) { const y = 120 + i * 210; c.save(); c.translate((i % 2 ? 1 : -1) * (u * 260 % 1000) - (i % 2 ? 1000 : 0), 0); for (let q = 0; q < 4; q++) text(c, 'RICKIE', q * 1000 + 480, y, { ...fit('RICKIE', 940, 176), fill: i % 2 ? C.cream : C.ink }); c.restore(); } } else fillAll(c, C.ink);
    const z = lerp(1, 1.75, sm(u / 7)); at(c, W / 2, 740 + 130 * sm(u / 7), .02 * Math.sin(B.beat * Math.PI / 2), z, () => { if (dark < 1) { c.save(); c.translate(20, 18); kid(c, { t, beat: B.beat, k: B.low, flat: C.ink }); c.restore(); kid(c, { t, beat: B.beat, k: B.low, open: .15 + .3 * B.low, lit: sm(inv(3, 5, u)), look: 0 }); } });
    if (dark > 0) { c.globalAlpha = dark; fillAll(c, '#040809'); c.globalAlpha = 1; if (end < 1) { const a = dark * (1 - end); at(c, W / 2, 740 + 130 * sm(u / 7), .02 * Math.sin(B.beat * Math.PI / 2), z, () => { c.globalAlpha = a; const lid = d => 1 - .94 * Math.max(0, 1 - Math.abs(d) / .13); for (const s of [-1, 1]) { const op = Math.min(lid(u - 7.9), s > 0 ? 1 - .94 * sm(inv(T - 4.2, T - 4.05, u)) * (1 - sm(inv(T - 3.35, T - 3.2, u))) : 1); c.save(); c.translate(0, -212 * (1 - op)); c.scale(s, op); c.beginPath(); c.moveTo(38, -216); c.quadraticCurveTo(110, -262, 182, -266); c.quadraticCurveTo(160, -172, 96, -174); c.quadraticCurveTo(58, -178, 38, -216); c.fillStyle = '#ff7a22'; c.fill(); c.fillStyle = '#1a0a08'; c.beginPath(); c.ellipse(106, -214, 9 + 8 * B.low, 34, 0, 0, TAU); c.fill(); c.restore(); glow(c, s * 106, -214, 170, '#ff5a14', a * .6 * op); }
          c.save(); c.beginPath(); c.moveTo(-104, -100); c.quadraticCurveTo(10, -52, 124, -134); c.quadraticCurveTo(96, -20, 8, 4); c.quadraticCurveTo(-76, -20, -104, -100); c.fillStyle = '#200406'; c.fill(); c.clip(); const up = x => -92 + 26 * Math.cos((x - 5) / 120) - (x > 0 ? x * x * .0032 : x * x * .0009); jaw(c, -112, 130, 4, 1, 36, 9, C.cream, '#200406', up, 60); jaw(c, -100, 112, 78, -1, 34, 8, C.cream, '#200406', x => up(x) + 2, 80); c.restore(); c.globalAlpha = 1; }); } }
    return { bloom: .3 + .8 * dark, ca: 1 + 3 * B.kick, half_: .35 * (1 - dark), vig: .35 + .4 * dark, flash: u > T - .7 ? 1 : 0, fc: '#000000' };
  },
};
