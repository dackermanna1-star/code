// The large volumes. Each is lit as if it were being photographed for a client
// who has never asked to see it.
import { U, SH, clamp } from '../../core/math.js';
import { S, fit, strip, circuit, tubes, recessed, stairs, rail, dress, wallMat, floorMat } from './common.js';
import { ladder, run, chair } from '../props.js';

const SKY = [.86, .95, 1.06], ST = 8; // storey height in lattice units (4.8 m)

export const atrium = {
  tag: 'major',
  propose(r, c) {
    const gal = c.first ? 0 : r.chance(.72) ? 1 : 0, sun = c.first ? 1 : r.chance(.3) ? 1 : 0;
    return { w: c.first ? 30 : r.pick([26, 30, 34, 38]), d: c.first ? 48 : r.pick([44, 52, 60, 68]), h: c.first ? 28 : r.pick([27, 35, 43]), up: 4, q: { gal, sun, slit: r.pick([4, 4, 6]), walk: r.chance(.6) ? 1 : 0, glow: r.chance(.4) ? 1 : 0 } };
  },
  slots: s => {
    const g = s.q.gal, a = [S(0, s.w / 2, s.w / 2, 3, 1), S(2, s.w / 2, s.w / 2, 3, 1), S(1, 6, s.d - 6, 2), S(3, 6, s.d - 6, 2)];
    if (g) a.push(S(1, 30, s.d - 6, 1, 1, ST), S(3, 6, s.d - 6, 1, 1, ST), S(2, 6, s.w - 6, 1, 1, ST)); return a;
  },
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, wm = q.sun ? 'castyel' : b.room.th.wall, X = W / 2, st = ST * U, T = 1.0, sl = q.slit * U / 2; b.fog = q.sun ? .013 : .011; b.acoustic = 'atrium';
    b.target = q.sun ? .30 : .55;
    b.floor({ mat: q.sun ? 'floor' : b.room.th.floor });
    // ranks of deep slots, one grid, every storey
    const rows = Math.floor((H - 1) / st), n = Math.floor((D - 4) / 2.4), a0 = D / 2 - (n - 1) * 1.2, mk = (s) => { const o = []; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { if (b.mut.missing != null && s === 1 && j * n + i === b.mut.missing % (rows * n)) continue; const a = a0 + i * 2.4, y = j * st + .9; o.push([a - .24, a + .24, y, y + 3.0]); } return o; };
    b.wall(0, { mat: wm }); b.wall(2, { mat: wm });
    const lit = [];
    for (const s of [1, 3]) { const k = b.wall(s, { mat: wm, t: T, niches: mk(s), skin: .15, back: 'black' }); if (q.glow) k.forEach((n2, i) => { if (r.chance(.05) && lit.length < 7) lit.push([s, n2]); }); }
    for (const [s, k] of lit) { const p = b.at(s, (k[0] + k[1]) / 2, k[3] - .01, .55); b.light(p[0], p[1], p[2], 'down', .3, .2, { color: [1, .95, .84], k: .25, show: 1 }); }
    // the slit
    const z0 = 1.8, z1 = D - 1.8, bars = 1.8;
    b.ceil({ mat: wm, holes: [b.skylight(X - sl, X + sl, z0, z1, 1.3, { open: q.sun, bars, k: 1, show: 1.5, color: SKY, mat: 'smooth' })] });
    if (q.sun) {
      const az = (b.mut.sun ?? .42), el = 1.02; const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
      b.sun = { dir, color: [5.6, 4.1, 2.35], rect: [X - sl, X + sl, z0, z1], y: H, y2: H + SH + 1.3, bars: [z0, (z1 - z0) / Math.max(1, Math.round((z1 - z0) / bars)), .05], haze: .035 };
      b.light(X, H + SH + 1.28, D / 2, 'down', sl, (z1 - z0) / 2, { color: [.95, .94, .92], k: 1, vis: 0 }); b.sky = { color: [6.5, 6.2, 5.6] };
    }
    const taken = [];
    if (q.gal) {
      // gallery on three sides, a flight up to it standing free of everything
      const gw = 2.4, x1 = W - T - gw, x3 = T + gw, zg = D - SH - gw, y = st, e = .45, pm = 'smooth';
      b.box(x1, y - e, SH, W - T, y, D - SH, 'floorraw', { g: 'g1' }); b.box(T, y - e, SH, x3, y, D - SH, 'floorraw', { g: 'g1' }); b.box(x3, y - e, zg, x1, y, D - SH, 'floorraw', { g: 'g1' });
      const sw = 2.1, run1 = 9.6, zs = 4.2, zt = zs + run1, sx1 = x1, sx0 = x1 - sw;
      stairs(b, 'z', 1, sx0, sx1, zs, zt, 0, y, 'cast'); b.box(sx0, 0, zt, sx1, y, zt + 1.8, 'floorraw');
      b.box(sx0 - .22, 0, zt - .001, sx0, y + 1.05, zt + 1.8, pm); b.box(sx0 - .22, 0, zt + 1.8, sx1, y + 1.05, zt + 2.0, pm);
      const ph = 1.05, pt = .2;
      b.box(x1 - pt, y - e, SH, x1, y + ph, zt, pm); b.box(x1 - pt, y - e, zt + 1.8, x1, y + ph, zg + pt, pm); b.box(x3, y - e, SH, x3 + pt, y + ph, zg + pt, pm); b.box(x3 + pt, y - e, zg, x1 - pt, y + ph, zg + pt, pm);
      rail(b, [sx0 + .12, .95, zs + .2], [sx0 + .12, y + .95, zt]); taken.push([1, 0, D]);
      for (const x of [x1 + gw / 2, x3 - gw / 2]) for (let i = 0; i < Math.floor(D / 7.2); i++) b.light(x, y - e - .003, 3.6 + i * 7.2, 'down', .3, .06, { k: .10, show: 1.2 });
    }
    // storeys nobody can reach
    for (let j = (q.gal ? 2 : 1); j < rows; j++) { const y = j * st; if (q.walk && j === (q.gal ? 2 : 1) + (rows > 4 ? 1 : 0)) { const z = D * .62; b.box(T - .01, y - .4, z - 1, W - T + .01, y, z + 1, 'cast', { col: 0 }); b.box(T, y, z - 1, W - T, y + 1, z - .85, 'smooth', { col: 0 }); b.box(T, y, z + .85, W - T, y + 1, z + 1, 'smooth', { col: 0 }); if (b.sun) b.sun.block = [[T, y - .4, z - 1, W - T, y + 1, z + 1]]; } else if (r.chance(.35)) { b.box(X - 2.4, y - .3, D - SH - 1.3, X + 2.4, y, D - SH, 'cast', { col: 0 }); b.box(X - 2.4, y, D - SH - 1.3, X + 2.4, y + 1, D - SH - 1.15, 'smooth', { col: 0 }); } }
    b.taken = [[1, 0, D], [3, 0, D]]; b.sound('air', [X, H - 1, D / 2], .9); b.sound('hum', [T + 1, 4, D * .3], .3); b.probe = [X, 3, D / 2];
    dress(b, { vent: 0, objects: b.mut.objects || (q.sun ? [{ k: 'chair', ax: X - .6, az: D * .36, a: .3 }] : r.chance(.3) ? [{ k: 'chair', ax: X, az: D * r.r(.3, .7), a: r.f() * 6 }] : []) });
    const s = r.pick([0, 2]); if (b.free(s, X + W * .18, X + W * .42, 1, 4)) b.label(s, X + W * .3, 1.5, String(b.room.w * b.room.d * b.room.h), 1.2, { mat: 'inkpale' });
  },
};

export const hypostyle = {
  tag: 'major',
  propose(r) { const low = r.chance(.4); return { w: r.pick([28, 36, 44]), d: r.pick([36, 44, 52]), h: low ? r.i(6, 7) : r.pick([10, 12, 15]), q: { col: r.w({ round: 3, square: 3, blade: 2, tree: low ? 0 : 2 }), light: low ? r.pick(['uniform', 'dark']) : r.pick(['uniform', 'dark', 'coffer', 'dark']) } }; },
  slots: s => [S(0, 4, s.w - 4, Math.min(3, fit(s.h)), 1), S(2, 4, s.w - 4, Math.min(3, fit(s.h)), 1), S(1, 4, s.d - 4, Math.min(2, fit(s.h)), 1), S(3, 4, s.d - 4, Math.min(2, fit(s.h)), 1)],
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, P = 4.8, nx = Math.floor((W - 2.4) / P), nz = Math.floor((D - 2.4) / P), x0 = W / 2 - (nx - 1) * P / 2, z0 = D / 2 - (nz - 1) * P / 2, dark = q.light === 'dark';
    b.target = dark ? .13 : q.light === 'uniform' ? 1.0 : .6; b.fog = dark ? .018 : .010; b.acoustic = H > 5 ? 'hall' : 'low';
    b.floor({ mat: dark ? 'floorraw' : b.room.th.floor }); b.walls({ mat: dark ? 'board' : b.room.th.wall }); b.ceil({ mat: dark ? 'board' : 'smooth' });
    const bm = dark ? 'board' : 'smooth', bh = Math.min(.7, H * .15);
    for (let i = 0; i < nx; i++) b.box(x0 + i * P - .2, H - bh, SH, x0 + i * P + .2, H, D - SH, bm, { col: 0 });
    for (let j = 0; j < nz; j++) b.box(SH, H - bh + .01, z0 + j * P - .2, W - SH, H, z0 + j * P + .2, bm, { col: 0 });
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = x0 + i * P, z = z0 + j * P; if (b.mut.missing != null && i * nz + j === b.mut.missing % (nx * nz)) continue;
      if (b.room.ports.some(p => { const c = b.at(p.side, p.c, 0, 1); return Math.hypot(c[0] - x, c[2] - z) < 1.4; })) continue;
      const cm = dark ? 'board' : b.room.th.wall === 'rib' ? 'cast' : b.room.th.wall;
      if (q.col === 'round') b.column(x, z, .48, 0, H - .01, 'cast'); else if (q.col === 'square') b.box(x - .42, 0, z - .42, x + .42, H - .01, z + .42, cm); else if (q.col === 'blade') b.box(x - .17, 0, z - 1.05, x + .17, H - .01, z + 1.05, cm);
      else { b.box(x - .4, 0, z - .4, x + .4, H - .01, z + .4, cm); for (let k = 1; k < 4; k++) { const e = .4 + k * .32, y = H - bh - 1.35 + k * .34; b.box(x - e, y, z - e, x + e, y + .345, z + e, 'smooth', { col: 0 }); } }
    }
    const cells = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) cells.push([x0 + (i - .5) * P, z0 + (j - .5) * P]);
    const on = dark ? cells.filter((_, i) => r.chance(.17)) : cells.length > 56 ? cells.filter((_, i) => (i + Math.floor(i / (nz + 1))) % 2 === 0) : cells; if (on.length < 2) on.push(cells[0], cells[cells.length - 1]);
    const c = circuit(b, on.length), ax = r.i(0, 1);
    on.forEach(([x, z], i) => { if (x < .9 || z < .9 || x > W - .9 || z > D - .9) return; if (dark) tubes(b, x, H - .35, z, 1.5, ax, c(i)); else if (q.light === 'coffer') b.light(x, H - .02, z, 'down', 1.2, 1.2, { show: .5, ...c(i) }); else { b.light(x, H - .015, z, 'down', ax ? .15 : 1.3, ax ? 1.3 : .15, { show: 1.0, ...c(i) }); } });
    b.sound('hum', [W * .3, H - .4, D * .3], .6); b.sound('hum', [W * .7, H - .4, D * .7], .6); b.sound('air', [W / 2, H, D / 2], .4); b.probe = [x0 + P / 2, 1.8, z0 + P / 2];
    dress(b, { litter: .3, ink: dark ? 'inkpale' : 'ink' });
  },
};

export const shaft = {
  tag: 'major',
  propose(r) { const w = r.pick([24, 28, 32]); return { w, d: w, h: r.pick([20, 28, 36]), below: 64, up: 4, q: { bridge: r.chance(.6) ? 1 : 0, top: r.pick(['sky', 'dark']) } }; },
  slots: s => [S(0, 4, s.w - 4, 2, 1), S(2, 4, s.w - 4, 2, 1), S(1, 4, s.d - 4, 2, 1), S(3, 4, s.d - 4, 2, 1)],
  build(b) {
    const { W, D, H, lo, rng: r } = b, q = b.room.q, R = 2.7, h0 = SH + R, h1 = W - SH - R, X = W / 2, Z = D / 2; b.target = .34; b.fog = .021; b.acoustic = 'shaft';
    b.walls({ mat: b.room.th.wall, y0: -SH });
    // the ring we stand on is the top of a mass that continues down
    const g = { g: 'ring' }; for (const [x0, x1, z0, z1, k] of [[0, W, 0, h0, 0], [0, W, h1, D, 1], [0, h0, h0, h1, 2], [h1, W, h0, h1, 3]]) { b.box(x0, lo, z0, x1, -.6, z1, 'board', { g: 'pit' + k }); b.box(x0, -.6, z0, x1, 0, z1, 'floorraw', g); }
    b.box(h0, lo - .1, h0, h1, lo + .05, h1, 'black');
    const pt = .2, ph = 1.05, bw = .9, pm = 'smooth', px = (x0, z0, x1, z1) => b.box(x0, -.01, z0, x1, ph, z1, pm);
    if (q.bridge) { px(h0 - pt, h0 - pt, h0, Z - bw); px(h0 - pt, Z + bw, h0, h1 + pt); px(h1, h0 - pt, h1 + pt, Z - bw); px(h1, Z + bw, h1 + pt, h1 + pt); b.box(h0 - .01, -.5, Z - bw, h1 + .01, 0, Z + bw, 'cast'); b.box(h0 - pt, 0, Z - bw - .001, h1 + pt, ph, Z - bw + .15, pm); b.box(h0 - pt, 0, Z + bw - .15, h1 + pt, ph, Z + bw + .001, pm); }
    else { px(h0 - pt, h0 - pt, h0, h1 + pt); px(h1, h0 - pt, h1 + pt, h1 + pt); }
    px(h0, h0 - pt, h1, h0); px(h0, h1, h1, h1 + pt);
    // levels, lit, all the way down
    const st = 4.8, nl = Math.min(8, Math.floor(-lo / st)); const w = (h1 - h0) * .36;
    for (let i = 1; i <= nl; i++) { const y = -i * st; for (let s = 0; s < 4; s++) { const e = .35; if (s === 0) b.box(h0, y - .3, h0, h1, y, h0 + e, 'cast', { col: 0 }); if (s === 2) b.box(h0, y - .3, h1 - e, h1, y, h1, 'cast', { col: 0 }); if (s === 1) b.box(h1 - e, y - .3, h0 + e, h1, y, h1 - e, 'cast', { col: 0 }); if (s === 3) b.box(h0, y - .3, h0 + e, h0 + e, y, h1 - e, 'cast', { col: 0 }); }
      if (i < 7) { b.light(X, y - .31, h0 + .17, 'down', w, .05, { k: .5, show: 1 }); b.light(X, y - .31, h1 - .17, 'down', w, .05, { k: .5, show: 1 }); if (i % 2) { b.light(h0 + .17, y - .31, Z, 'down', .05, w, { k: .5, show: 1 }); b.light(h1 - .17, y - .31, Z, 'down', .05, w, { k: .5, show: 1 }); } } }
    // and up
    const k = (h1 - h0) * .32; if (q.top === 'sky') b.ceil({ mat: 'board', holes: [b.skylight(X - k, X + k, Z - k, Z + k, 1.6, { show: 1.3, k: .9 })] }); else { b.ceil({ mat: 'board' }); b.light(X, H - .02, Z, 'down', k, .2, { k: 1.5 }); }
    for (let y = st; y < H - 2; y += st) { b.box(SH, y - .35, SH, W - SH, y, SH + .5, 'cast', { col: 0 }); b.box(SH, y - .35, D - SH - .5, W - SH, y, D - SH, 'cast', { col: 0 }); b.box(SH, y - .35, SH + .5, SH + .5, y, D - SH - .5, 'cast', { col: 0 }); b.box(W - SH - .5, y - .35, SH + .5, W - SH, y, D - SH - .5, 'cast', { col: 0 }); }
    for (const s of [0, 1, 2, 3]) { const p = b.at(s, W / 2, st - .36, SH + .25); b.light(p[0], p[1], p[2], 'down', s & 1 ? .06 : W * .34, s & 1 ? D * .34 : .06, { k: .8, show: 1 }); }
    b.sound('deep', [X, -24, Z], 1.2); b.sound('air', [X, -4, Z], .8); b.sound('hum', [X, st, SH + .4], .4); b.probe = [X, 2.5, SH + 1.5]; dress(b, { vent: 0, objects: [] });
  },
};

export const silo = {
  tag: 'major',
  propose(r) { return { w: 36, d: 36, h: r.pick([30, 42, 54]), up: 4, below: 1, q: { pool: r.chance(.6) ? 1 : 0 } }; },
  slots: s => [0, 1, 2, 3].map(k => S(k, 18, 18, 1, 1)),
  build(b) {
    const { W, D, H, rng: r } = b, N = 24, C = W / 2, Ri = 9.6, hw = Math.tan(Math.PI / N) * (Ri + .3) + .01, T = C - Ri; b.target = .42; b.fog = .015; b.acoustic = 'silo'; const pool = b.room.q.pool, pr = 3.0;
    b.floor({ mat: 'floor', t: .6, holes: pool ? [[C - pr, C + pr, C - pr, C + pr]] : [] });
    if (pool) { b.box(C - pr, -.6, C - pr, C + pr, -.32, C + pr, 'black'); b.water = { y: -.1, rect: [C - pr, C + pr, C - pr, C + pr] }; }
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, cx = C + Math.sin(a) * (Ri + .3), cz = C - Math.cos(a) * (Ri + .3);
      if (i % 6 === 0) { const s = i / 6; const w = hw - .02, hs = b.ports(s).map(p => [p.c - p.w / 2, p.c + p.w / 2, 0, p.h]); b.T[s] = T; for (const q of [[C - w, hs.length ? hs[0][0] : C + w, 0, H], ...(hs.length ? [[hs[0][1], C + w, 0, H], [hs[0][0], hs[0][1], hs[0][3], H]] : [])]) if (q[1] - q[0] > .01) b.bx(s, q[0], q[1], q[2], q[3], 0, T, 'castwide', { g: 'card' + s }); for (const p of b.ports(s)) b.opening(p, T, 'castwide'); continue; }
      b.rbox(1, -a, cx, H / 2, cz, hw, H / 2, .3, 'castwide');
      // a blind slot in every panel, identical
      if (!(b.mut.missing != null && i === 1 + b.mut.missing % 5)) b.rbox(1, -a, C + Math.sin(a) * (Ri - .004), 1.5, C - Math.cos(a) * (Ri - .004), .3, 1.5, .012, 'black', { col: 0 });
    }
    const k = 1.8; b.ceil({ mat: 'smooth', holes: [b.skylight(C - k, C + k, C - k, C + k, 2, { show: 1.5, color: SKY })] });
    for (let i = 0; i < N; i += 2) { const a = (i + 1) / N * Math.PI * 2, x = C + Math.sin(a) * (Ri - .45), z = C - Math.cos(a) * (Ri - .45); b.light(x, .012, z, 'up', .09, .09, { k: .9, show: 1.2, color: [1, .94, .82] }); }
    b.sound('air', [C, H - 2, C], 1); b.sound('deep', [C, -2, C], .5); b.probe = [C, 3, C]; dress(b, { vent: 0, signs: 0, objects: [] });
  },
};

export const cistern = {
  tag: 'major',
  propose(r) { return { w: r.pick([36, 44]), d: r.pick([48, 60]), h: r.pick([11, 13, 16]), below: 1, q: { round: r.chance(.6) ? 1 : 0 } }; },
  slots: s => [S(0, s.w / 2, s.w / 2, 2, 1), S(2, s.w / 2, s.w / 2, 2, 1), S(1, s.d / 2, s.d / 2, 1, 1), S(3, s.d / 2, s.d / 2, 1, 1)],
  build(b) {
    const { W, D, H, rng: r } = b, X = W / 2, Z = D / 2, P = 4.8, cw = 1.2, y = -.3; b.target = .17; b.fog = .02; b.acoustic = 'cistern'; b.age = .85;
    b.floor({ mat: 'black', y, t: .55 }); b.water = { y: -.12, rect: [SH, W - SH, SH, D - SH] };
    b.box(X - cw, y, 0, X + cw, 0, D, 'floorraw', { g: 'cw' }); for (const s of [1, 3]) if (b.ports(s).length) b.box(s === 1 ? X + cw : 0, y, Z - cw, s === 1 ? W : X - cw, 0, Z + cw, 'floorraw', { g: 'cw' });
    b.walls({ mat: 'board' }); b.ceil({ mat: 'board' });
    const nx = Math.floor((W / 2 - 2) / P), nz = Math.floor((D - 3) / P), z0 = Z - (nz - 1) * P / 2, xs = []; for (let i = 0; i < nx; i++) xs.push(X - 2.4 - i * P, X + 2.4 + i * P);
    for (const x of xs) { b.box(x - .2, H - .8, SH, x + .2, H, D - SH, 'board', { col: 0 }); for (let j = 0; j < nz; j++) { const z = z0 + j * P; if (Math.abs(z - Z) < cw + .6 && (b.ports(1).length || b.ports(3).length)) continue; if (b.room.q.round) b.column(x, z, .42, y, H - .01, 'cast'); else b.box(x - .38, y, z - .38, x + .38, H - .01, z + .38, 'board'); } }
    const c = circuit(b, nz); for (let j = 0; j < nz; j += 2) tubes(b, X, H - 1.1, z0 + (j + .5) * P, 1.5, 0, { show: 1.8, ...c(j) });
    for (const s of [-1, 1]) b.light(X + s * (W / 2 - SH - .02), .35, Z + s * D * .2, s > 0 ? '-x' : '+x', D * .16, .035, { k: .5, color: [.7, .9, .95], show: .8 });
    b.sound('water', [X - 4, 0, D * .3], .6); b.sound('drip', [X + 5, 0, D * .35], .9); b.sound('drip', [X - 6, 0, D * .75], .8); b.sound('deep', [X, -3, Z], .5); b.probe = [X, 2, Z]; dress(b, { ink: 'inkpale', vent: 0, objects: [] });
  },
};

export const chamber = {
  tag: 'major',
  propose(r) { return { w: r.pick([18, 22, 26]), d: r.pick([34, 40]), h: r.pick([26, 32, 40]), up: 4, q: { corner: r.i(0, 1), box: r.chance(.6) ? 1 : 0 } }; },
  slots: s => [S(2, s.w / 2, s.w / 2, 3, 1), S(s.q.corner ? 3 : 1, 6, 10, 1)],
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, X = W / 2; b.target = .36; b.fog = .013; b.acoustic = 'atrium';
    b.floor({ mat: 'floorlt' }); b.walls({ mat: 'board' });
    const zf = D - 5.4, a = W * .15, y1 = H * .62; // the frame
    b.box(SH, 0, zf, a + SH, H, zf + 1.1, 'board', { g: 'fr' }); b.box(W - SH - a, 0, zf, W - SH, H, zf + 1.1, 'board', { g: 'fr' }); b.box(SH + a, y1, zf, W - SH - a, H, zf + 1.1, 'board', { g: 'fr' });
    b.box(SH, y1 + .01, zf + 1.1, W - SH, y1 + .4, D - SH, 'board', { col: 0 }); // low lid over the forecourt
    const x0 = q.corner ? SH : W - SH - W * .34, x1 = q.corner ? SH + W * .34 : W - SH; b.ceil({ mat: 'board', holes: [b.skylight(x0, x1, SH, SH + 4.2, 1.5, { show: 1.5, color: SKY })] });
    if (q.box) { const s = q.corner ? 1 : 3, p = b.at(s, 0, 0, SH); b.bx(s, 1.6, 4.4, 3.2, 3.55, SH, SH + 1.9, 'cast', { col: 0 }); }
    b.light(X, y1 - .005, zf + 3, 'down', W * .2, .06, { k: .05, show: .8 }); b.T[2] = SH;
    b.sound('air', [X, H - 1, 2], .9); b.probe = [X, 3, D * .4]; dress(b, { vent: 0, objects: b.mut.objects || [] });
  },
};

export const court = {
  tag: 'major',
  propose(r) { return { w: r.pick([26, 32, 38]), d: r.pick([34, 42, 50]), h: r.pick([34, 44]), q: { mono: r.w({ slab: 2, cube: 2, none: 1 }), rain: r.chance(.65) ? 1 : 0 } }; },
  slots: s => [S(0, 4, s.w - 4, 1, 1), S(2, 4, s.w - 4, 1, 1), S(1, 4, s.d - 4, 1, 1), S(3, 4, s.d - 4, 1, 1)],
  build(b) {
    // Outside. Or a room without a lid. The wall tops are level with each other and with the cloud.
    const { W, D, H, rng: r } = b, q = b.room.q, X = W / 2, Z = D / 2; b.target = .8; b.fog = .016; b.acoustic = 'open'; b.age = 1;
    b.floor({ mat: q.rain ? 'floor' : 'floorraw' }); b.wall(0, { mat: 'hammered' }); b.wall(2, { mat: 'hammered' }); const n = Math.floor((D - 5) / 2.4), st = 4.8;
    for (const s of [1, 3]) { const ni = []; if (s === (b.room.seed & 1 ? 1 : 3)) for (let j = 1; j * st < H - 3; j++) for (let i = 0; i < n; i++) { const a = Z + (i - (n - 1) / 2) * 2.4; ni.push([a - .3, a + .3, j * st + .6, j * st + 3.3]); } b.wall(s, { mat: 'castwide', t: ni.length ? .9 : SH, niches: ni, skin: .15, back: 'black' }); }
    if (q.mono === 'slab') b.box(X - W * .22, 0, Z - .45, X + W * .22, H * .55, Z + .45, 'cast'); if (q.mono === 'cube') { const e = 2.1; b.box(X - e, .06, Z - e, X + e, .06 + e * 2, Z + e, 'board'); b.box(X - e + .3, 0, Z - e + .3, X + e - .3, .06, Z + e - .3, 'black'); }
    b.light(X, H + SH, Z, 'down', X - SH, Z - SH, { color: [.84, .93, 1.05], vis: 0 }); b.sky = { color: [1.15, 1.24, 1.36] }; if (q.rain) b.rain = { rect: [SH, W - SH, SH, D - SH], h: 14 };
    b.sound(q.rain ? 'rain' : 'wind', [X, 1, Z], 1); b.sound('wind', [X, H, Z], .5); b.probe = [X + 1, 4, Z + 3]; dress(b, { vent: 0, objects: b.mut.objects || (r.chance(.4) ? [{ k: 'chair', ax: X + W * .3, az: Z + D * .2, a: r.f() * 6 }] : []) });
  },
};
