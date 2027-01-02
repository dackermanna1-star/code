// Rooms with no stated purpose.
import { U, SH, clamp, hash } from '../../core/math.js';
import { S, fit, strip, circuit, tubes, recessed, stairs, rail, dress, wallMat, floorMat, place } from './common.js';
import { run, duct, cabinets, lever, wallswitch, fan, chair, crate, cart, ladder } from '../props.js';

const four = (s, m, lo = 3) => [0, 1, 2, 3].map(k => S(k, lo, (k & 1 ? s.d : s.w) - lo, m));

export const cell = {
  tag: 'room', win: 1,
  propose(r) { const h = r.w({ 5: 2, 6: 5, 7: 3, 12: .7 }) * 1; return { w: r.pick([6, 7, 8]), d: r.pick([6, 8, 10]), h, q: { fit: r.w({ bench: 3, desk: 2, none: 4, slab: 2, chair: 2 }), light: r.pick(['panel', 'panel', 'line', 'edge']) } }; },
  slots: s => four(s, Math.min(fit(s.h), 1)),
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, th = b.room.th; b.target = r.pick([1, .85, .6]); b.fog = .006;
    const wm = r.chance(.55) ? th.soft : th.wall; b.floor({ mat: r.pick([th.floor, 'rubber', th.floor]) }); b.walls({ mat: wm });
    const c = circuit(b, 1), X = W / 2, Z = D / 2;
    if (q.light === 'panel') b.ceil({ mat: 'plaster', holes: recessed(b, [[X, Z, 1.2, 1.2]], H, .1, c, { show: .9 }) });
    else if (q.light === 'line') b.ceil({ mat: 'plaster', holes: recessed(b, [[X, Z, .18, D - 2 * SH - .6]], H, .1, c, { show: 1.2 }) });
    else { b.ceil({ mat: 'cast' }); b.box(SH + .25, H - .3, SH, W - SH, H - .12, D - SH, 'plaster', { col: 0 }); b.light(SH + .12, H - .04, Z, 'down', .06, Z - SH - .05, Object.assign({ show: 1 }, c(0))); }
    const s = [0, 1, 2, 3].find(k => !b.ports(k).length);
    if (s != null && !b.mut.bare) {
      const L = b.len(s);
      if (q.fit === 'bench') b.bx(s, SH, L - SH, 0, .44, SH, SH + .5, 'cast');
      if (q.fit === 'slab') { b.bx(s, L / 2 - 1.05, L / 2 + 1.05, .36, .48, SH, SH + .85, 'cast'); b.bx(s, L / 2 - .9, L / 2 + .9, 0, .36, SH, SH + .6, 'cast'); }
      if (q.fit === 'desk') { b.bx(s, L / 2 - .9, L / 2 + .9, .68, .78, SH, SH + .7, 'cast'); b.bx(s, L / 2 - .9, L / 2 - .78, 0, .68, SH, SH + .66, 'cast'); b.bx(s, L / 2 + .78, L / 2 + .9, 0, .68, SH, SH + .66, 'cast'); }
    }
    b.sound('hum', [X, H - .2, Z], .7);
    const f = [0, 1, 2, 3].find(k => b.ports(k).length); if (f != null) { const p = b.ports(f)[0]; wallswitch(b, f, p.c - (f >= 2 ? -1 : 1) * (p.w / 2 + .28)); b.room.switched = true; }
    dress(b, { litter: .06, objects: q.fit === 'chair' ? [{ k: 'chair', x: .5, z: .5, a: r.i(0, 3) * Math.PI / 2 }] : undefined });
  },
};

export const hall = {
  tag: 'room', win: 1,
  propose(r) {
    const w = r.i(6, 11) * 2, d = r.i(6, 13) * 2, kind = r.w({ empty: 3, plinths: 2.5, mass: 2.5, sunken: 2, doors: 2.5, table: 1.5, blades: 2 }), h = kind === 'mass' ? r.i(12, 18) : r.pick([6, 7, 8, 9, 12]);
    return { w: kind === 'doors' ? 14 : w, d: kind === 'doors' ? 14 : d, h, below: kind === 'sunken' ? 3 : 0, q: { kind, light: h >= 12 ? r.pick(['edge', 'grid', 'single']) : r.pick(['grid', 'grid', 'edge', 'single', 'lines']) } };
  },
  slots: s => four(s, Math.min(fit(s.h), s.q.kind === 'doors' ? 1 : 2), 4),
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, th = b.room.th, X = W / 2, Z = D / 2; b.target = r.pick([1.05, .85, .65]); b.fog = .009; b.taken = [];
    const wm = r.chance(.25) ? th.soft : th.wall, fm = th.floor;
    if (q.kind === 'doors') {
      // identical doors on every wall. One or two of them are doors.
      const ni = []; for (let i = 0; i < 3; i++) ni.push([X + (i - 1) * 2.4 - .6, X + (i - 1) * 2.4 + .6, 0, 2.7]);
      for (const s of [0, 2, 1, 3]) { const got = b.wall(s, { mat: wm, t: .5, niches: ni, skin: .2, back: 'paintgry' }); b.taken.push([s, 0, W]); got.forEach((k, i) => { if (b.mut.missing != null && s === 1 && i === b.mut.missing % 3) { b.bx(s, k[0], k[1], 0, 2.7, .2, .5, wm); return; } const c = (k[0] + k[1]) / 2, dir = [1, -1, -1, 1][s]; b.bx(s, c - dir * .42 - .02, c - dir * .42 + .02, .85, 1.65, .2, .228, 'steel', { col: 0, occ: 0 }); b.bx(s, c - .6, c + .6, .01, .3, .2, .204, 'steel', { col: 0, occ: 0 }); }); }
    } else b.walls({ mat: wm });
    if (q.kind === 'sunken') {
      const e = 2.4, y = -1.8; b.floor({ mat: fm, t: 1.8 + SH, holes: [[e, W - e, e, D - e]] }); b.box(e, y - SH, e, W - e, y, D - e, 'floorlt');
      stairs(b, 'z', -1, X - 1.2, X + 1.2, e, e + 3.6, y, 0, 'cast'); stairs(b, 'z', 1, X - 1.2, X + 1.2, D - e - 3.6, D - e, y, 0, 'cast');
      for (const [x0, x1, z0, z1] of [[e - .16, e, e - .16, D - e + .16], [W - e, W - e + .16, e - .16, D - e + .16], [e, X - 1.2, e - .16, e], [X + 1.2, W - e, e - .16, e], [e, X - 1.2, D - e, D - e + .16], [X + 1.2, W - e, D - e, D - e + .16]]) b.box(x0, 0, z0, x1, .55, z1, 'cast');
    } else b.floor({ mat: fm });
    if (q.kind === 'plinths') { const n = Math.floor((W - 3.6) / 2.4), m = Math.floor((D - 3.6) / 2.4); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = X + (i - (n - 1) / 2) * 2.4, z = Z + (j - (m - 1) / 2) * 2.4; if (b.mut.missing != null && i * m + j === b.mut.missing % (n * m)) continue; b.box(x - .45, 0, z - .45, x + .45, .9, z + .45, 'smooth'); } }
    if (q.kind === 'mass') { const e = Math.min(1.5, W * .16), y = 2.25; b.box(SH + e, y, SH + e, W - SH - e, H + .1, D - SH - e, 'board', { col: 1 }); b.target = .5; }
    if (q.kind === 'table') { const l = D * .28; b.box(X - .6, .70, Z - l, X + .6, .82, Z + l, 'cast'); for (const k of [-.75, 0, .75]) b.box(X - .2, 0, Z + k * l - .2, X + .2, .7, Z + k * l + .2, 'cast'); const n = Math.floor(l * 2 / 1.2); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (b.mut.missing === i && s > 0) continue; const z = Z - l + (i + .5) * l * 2 / n; b.box(X + s * 1.05 - .2, 0, z - .2, X + s * 1.05 + .2, .46, z + .2, 'cast'); } }
    if (q.kind === 'blades') { const n = Math.floor((D - 3.6) / 1.8); for (let i = 0; i < n; i++) { if (b.mut.missing === i) continue; const z = Z + (i - (n - 1) / 2) * 1.8, w = W * .28; b.box(X - w, 0, z - .15, X + w, H - .9, z + .15, 'board'); } }
    // ceiling
    const gw = W - 2 * SH, gd = D - 2 * SH;
    if (q.kind === 'mass' || q.light === 'edge') {
      b.ceil({ mat: 'smooth' }); const e = .5, y = H - .55; if (q.kind !== 'mass') b.box(SH + e, y, SH + e, W - SH - e, y + .22, D - SH - e, 'plaster', { col: 0 });
      const k = { show: 1.1 }, c = circuit(b, 4), t = .1, d = .22; b.light(X, H - .03, SH + d, 'down', gw / 2 - .1, t, { ...k, ...c(0) }); b.light(X, H - .03, D - SH - d, 'down', gw / 2 - .1, t, { ...k, ...c(1) }); b.light(SH + d, H - .03, Z, 'down', t, gd / 2 - .5, { ...k, ...c(2) }); b.light(W - SH - d, H - .03, Z, 'down', t, gd / 2 - .5, { ...k, ...c(3) });
    } else if (q.light === 'grid') {
      const p = H > 5 ? 3 : 2.4, n = Math.max(1, Math.min(6, Math.floor(gw / p))), m = Math.max(1, Math.min(8, Math.floor(gd / p))), s = H > 5 ? 1.2 : .6, cells = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) cells.push([X + (i - (n - 1) / 2) * p, Z + (j - (m - 1) / 2) * p, s, s]);
      b.ceil({ mat: 'plaster', holes: recessed(b, cells, H, .12, circuit(b, cells.length), { show: .8 }) });
    } else if (q.light === 'lines') { const n = Math.max(2, Math.floor(gw / 2.4)), cells = []; for (let i = 0; i < n; i++) cells.push([X + (i - (n - 1) / 2) * 2.4, Z, .16, gd - 1.2]); b.ceil({ mat: 'plaster', holes: recessed(b, cells, H, .1, circuit(b, n), { show: 1.1 }) }); }
    else { const s = Math.min(gw, gd) * .3; b.ceil({ mat: 'smooth', holes: recessed(b, [[X, Z, s, s]], H, .2, circuit(b, 1), { show: .9 }) }); b.target *= .7; }
    b.sound('hum', [X, H - .3, Z], .7); if (r.chance(.3)) b.sound('hum', [SH + 1, H - .3, SH + 1], .4);
    dress(b, { litter: q.kind === 'empty' ? .35 : .05 });
  },
};

export const archive = {
  tag: 'room',
  propose(r) { return { w: r.pick([10, 12, 14]), d: r.i(20, 42), h: r.pick([10, 12, 15]), q: {} }; },
  slots: s => [S(0, s.w / 2, s.w / 2, 2), S(2, s.w / 2, s.w / 2, 2)],
  build(b) {
    const { W, D, H, rng: r } = b, X = W / 2, T = .9, L = D - 2 * SH; b.target = .62; b.fog = .012;
    b.floor({ mat: b.room.th.floor }); b.wall(0, { mat: 'cast' }); b.wall(2, { mat: 'cast' });
    // a columbarium: empty, apart from one
    for (const s of [1, 3]) {
      b.wall(s, { mat: 'cast' }); const nx = Math.floor((L - .6) / .6), a0 = D / 2 - nx * .3, ny = Math.floor((H - 1.5) / .6), y0 = .6; b.T[s] = T;
      b.bx(s, SH, a0, 0, H, SH, T, 'cast'); b.bx(s, a0 + nx * .6, D - SH, 0, H, SH, T, 'cast'); b.bx(s, a0, a0 + nx * .6, 0, y0, SH, T, 'cast'); b.bx(s, a0, a0 + nx * .6, y0 + ny * .6, H, SH, T, 'cast');
      for (let i = 0; i <= nx; i++) b.bx(s, a0 + i * .6 - .03, a0 + i * .6 + .03, y0, y0 + ny * .6, SH, T - .004, 'smooth', { col: 0 }); for (let j = 0; j <= ny; j++) b.bx(s, a0, a0 + nx * .6, y0 + j * .6 - .03, y0 + j * .6 + .03, SH, T, 'smooth', { col: 0 });
      b.bx(s, a0, a0 + nx * .6, 0, 3, SH, T, 'cast', { vis: 0, occ: 0 });
      if (s === (r.chance(.5) ? 1 : 3)) { const i = ((b.mut.thing ?? r.i(0, nx - 1)) % nx), a = a0 + (i + .5) * .6, y = y0 + 2 * .6 + .03; b.bx(s, a - .09, a + .09, y, y + .18, T - .32, T - .14, 'black', { col: 0 }); } else r.f();
    }
    b.ceil({ mat: 'cast' }); const g = .5; b.box(SH, H - .5, SH, X - g, H - .3, D - SH, 'smooth', { col: 0 }); b.box(X + g, H - .5, SH, W - SH, H - .3, D - SH, 'smooth', { col: 0 });
    const m = Math.ceil(L / 3.6), c = circuit(b, m); for (let i = 0; i < m; i++) b.light(X, H - .04, SH + (i + .5) * L / m, 'down', .3, L / m / 2 - .1, c(i));
    b.sound('hum', [X, H - .4, D * .3], .5); b.sound('hum', [X, H - .4, D * .7], .5); dress(b, { vent: 0, litter: .15 });
  },
};

export const assembly = {
  tag: 'room',
  propose(r) { return { w: r.pick([18, 22, 26]), d: r.pick([28, 34]), h: r.pick([12, 15, 18]), q: {} }; },
  slots: s => [S(2, s.w / 2, s.w / 2, 3), S(1, s.d - 6, s.d - 4, 1), S(3, s.d - 6, s.d - 4, 1)],
  build(b) {
    const { W, D, H } = b, X = W / 2; b.target = .36; b.fog = .014;
    b.floor({ mat: 'floor' }); b.walls({ mat: b.room.th.wall }); b.ceil({ mat: 'board' });
    // the wall everyone would be looking at
    b.box(X - W * .3, 0, 1.5, X + W * .3, H - .9, 2.4, 'smooth'); b.light(X, H - .3, 1.0, 'down', W * .28, .2, { k: 1.4 }); b.light(X, .06, .9, 'up', W * .28, .15, { k: .9 });
    const n = Math.floor((D - 10) / 1.5); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (b.mut.missing === i && s < 0) continue; const z = 5.5 + i * 1.5, a = X + s * (W * .17 + .5); b.box(a - W * .17, 0, z, a + W * .17, .44, z + .45, 'cast'); }
    for (const s of [-1, 1]) b.light(X + s * (W / 2 - SH - .25), H - .03, D / 2 + 2, 'down', .08, D * .3, { k: .7 });
    b.sound('hum', [X, H - 1, 1.2], .8); dress(b, { vent: 0, objects: b.mut.objects || [{ k: 'chair', ax: X, az: 4.1, a: Math.PI }] });
  },
};

export const observation = {
  tag: 'room', win: 2,
  propose(r) { return { w: r.pick([6, 8]), d: 6, h: 6, q: {} }; },
  slots: s => four(s, 1),
  build(b) {
    const { W, D, H } = b; b.target = .14; b.fog = .004; b.floor({ mat: 'rubber' }); b.walls({ mat: 'plaster' }); b.ceil({ mat: 'black' });
    b.light(W / 2, H - .01, D / 2, 'down', .3, .05, { show: .5 });
    const w = b.room.ports.find(p => p.kind === 'window'); if (w) { const s = w.side; b.bx(s, w.c - w.w / 2, w.c + w.w / 2, .7, .8, SH, SH + .5, 'dull'); b.bx(s, w.c - .5, w.c + .5, .8, .86, SH + .05, SH + .3, 'paintgry', { col: 0 }); b.det(() => { for (let i = 0; i < 9; i++) b.bx(s, w.c - .44 + i * .1, w.c - .4 + i * .1, .86, .872, SH + .1, SH + .14, i % 4 ? 'black' : 'paintyel', { col: 0, occ: 0 }); }); const p = b.at(s, w.c, 0, SH + 1.05); chair(b, p[0], p[2], [0, -Math.PI / 2, Math.PI, Math.PI / 2][s]); }
    b.sound('buzz', [W / 2, H - .2, D / 2], .6); dress(b, { vent: 0, objects: [] });
  },
};

export const plant = {
  tag: 'svc', win: 1,
  propose(r) { return { w: r.pick([16, 20, 24]), d: r.pick([22, 28, 34]), h: r.pick([11, 13, 15]), q: { kind: r.pick(['tanks', 'air', 'tanks']) } }; },
  slots: s => [S(0, 4, s.w - 4, 1), S(2, 4, s.w - 4, 1), S(1, 4, s.d - 4, 1), S(3, 4, s.d - 4, 1)],
  build(b) {
    const { W, D, H, rng: r } = b, X = W / 2, q = b.room.q; b.target = .34; b.fog = .018; b.age = .8; b.acoustic = 'plant';
    b.floor({ mat: 'floorraw' }); b.walls({ mat: 'board' }); b.ceil({ mat: 'board' }); b.taken = [];
    const n = Math.floor((D - 6) / 4.2), c = circuit(b, n * 2);
    for (let i = 0; i <= n; i++) b.box(SH, H - .7, D / 2 + (i - n / 2) * 4.2 - .2, W - SH, H, D / 2 + (i - n / 2) * 4.2 + .2, 'board', { col: 0 });
    for (let i = 0; i < n; i++) {
      const z = D / 2 + (i - (n - 1) / 2) * 4.2;
      if (q.kind === 'tanks') for (const s of [-1, 1]) {
        const x = X + s * W * .24, R = 1.05; if (i % 3 === 2 && s > 0 && b.mut.missing == null) { b.box(x - 1.2, 0, z - 1.2, x + 1.2, .25, z + 1.2, 'hammered'); continue; }
        b.box(x - 1.3, 0, z - 1.3, x + 1.3, .25, z + 1.3, 'hammered'); b.pipe([x, .25, z], [x, 3.6, z], R, s > 0 ? 'paintgrn' : 'dull', { seg: 26, caps: 1, occ: 0 }); b.box(x - R * .86, .25, z - R * .86, x + R * .86, 3.6, z + R * .86, 'dull', { vis: 0 });
        b.det(() => { for (const y of [.5, 1.9, 3.3]) b.pipe([x, y - .03, z], [x, y + .03, z], R + .025, 'dull', { seg: 26, occ: 0 }); }); b.pipe([x, 3.6, z], [x, H - 1.1, z], .16, 'dull', { occ: 0 }); b.pipe([x, H - 1.1, z], [x - s * W * .24, H - 1.1, z], .16, 'dull', { occ: 0, caps: 1 });
      } else { const x = X - W * .2; b.box(x - 1.5, 0, z - 1.4, x + 1.5, .2, z + 1.4, 'hammered'); b.box(x - 1.3, .2, z - 1.2, x + 1.3, 2.5, z + 1.2, 'paintgry'); b.det(() => { for (let k = 0; k < 14; k++) b.box(x + 1.3, .5 + k * .12, z - .9, x + 1.33, .55 + k * .12, z + .9, 'black', { col: 0, occ: 0 }); }); duct(b, x - .5, 2.5, z - .5, x + .5, H - 1.6, z + .5); }
      for (const s of [-1, 1]) tubes(b, X + s * (q.kind === 'tanks' ? .9 : 2), H - 1.35, z, 1.5, 1, c(i * 2 + (s > 0 ? 1 : 0)));
    }
    duct(b, X - .55, H - 2.0, SH, X + .55, H - 1.45, D - SH); run(b, [SH + .25, 3.4, SH], [SH + .25, 3.4, D - SH], .13, 'dull', { col: 0 }); run(b, [SH + .2, 3.0, SH], [SH + .2, 3.0, D - SH], .07, 'paintyel', { col: 0, occ: 0 });
    b.sound('machine', [X - W * .24, 1.5, D * .35], 1); b.sound('machine', [X + W * .24, 1.5, D * .7], .8); b.sound('duct', [X, H - 1.6, D / 2], .6);
    dress(b, { ink: 'inkpale', vent: 0, objects: [{ k: r.pick(['cart', 'crate', 'bucket']), x: .5, z: r.f(), a: r.f() * 6 }] });
  },
};

export const switchroom = {
  tag: 'svc',
  propose() { return { w: 10, d: 12, h: 7, q: {} }; },
  slots: s => [S(2, 5, 5, 1)],
  build(b) {
    const { W, D, H } = b; b.target = .38; b.fog = .01; b.age = .6; b.acoustic = 'small';
    b.floor({ mat: 'rubber' }); b.walls({ mat: 'plastery' }); b.ceil({ mat: 'cast' });
    cabinets(b, 1, SH + .4, 7); cabinets(b, 3, SH + .4, 7);
    lever(b, 0, W / 2, 1.35);
    b.T[0] = SH; const q = b.at(0, W / 2 + 1.75, 0, SH); // the sector drawing
    b.bx(0, W / 2 + .55, W / 2 + 2.05, 1.05, 2.55, SH, SH + .02, 'dull', { col: 0 }); b.stamp(0, W / 2 + .6, W / 2 + 2.0, 1.1, 2.5, [.5, 0, 1, 1], { board: 1, t: SH + .02 });
    tubes(b, W / 2, H - .4, D * .32, 1.5, 0, { grp: 1, show: 1.5 }); tubes(b, W / 2, H - .4, D * .7, 1.5, 0); b.flick = { kind: 'tube', seed: 5 };
    duct(b, SH + .2, H - .6, SH, SH + .7, H - .2, D - SH); b.sound('transformer', [W - 1, 1.2, D / 2], 1); b.sound('buzz', [W / 2, H - .4, D * .3], .6);
    dress(b, { ink: 'ink', vent: 0, objects: [{ k: 'chair', ax: W / 2 - 1.2, az: D - 1.4, a: 2.6 }] });
  },
};

export const model = {
  tag: 'room',
  propose() { return { w: 14, d: 16, h: 10, up: 4, q: {} }; },
  slots: s => [S(2, 7, 7, 2), S(1, 12, 12, 1), S(3, 12, 12, 1)],
  build(b) {
    // A plinth carrying a massing model of the sector: the real one, from the real plan.
    const { W, D, H } = b, X = W / 2, Z = D / 2 - .5; b.target = .4; b.fog = .008; b.floor({ mat: 'floorlt' }); b.walls({ mat: 'smooth' });
    b.ceil({ mat: 'plaster', holes: [b.skylight(X - 1.8, X + 1.8, Z - 1.8, Z + 1.8, 1.6, { show: 1.1 })] });
    const S0 = 3.6; b.box(X - S0 / 2, 0, Z - S0 / 2, X + S0 / 2, .84, Z + S0 / 2, 'cast'); const pl = b.room.planRooms || [];
    if (pl.length) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9; for (const p of pl) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x + p.w); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z + p.d); y0 = Math.min(y0, p.y); }
      const k = (S0 - .3) / Math.max(x1 - x0, z1 - z0), ox = X - (x0 + x1) / 2 * k, oz = Z - (z0 + z1) / 2 * k;
      for (const p of pl) { const y = .84 + (p.y - y0) * k; b.box(ox + p.x * k + .0015, .84 - .002, oz + p.z * k + .0015, ox + (p.x + p.w) * k - .0015, y + p.h * k, oz + (p.z + p.d) * k - .0015, p.me ? 'paintyel' : 'plaster', { col: 0, occ: p.h * k > .05 ? 1 : 0 }); }
    }
    b.sound('hum', [X, H, Z], .5); dress(b, { vent: 0, objects: [] });
  },
};

export const nullroom = {
  tag: 'none',
  propose() { return { w: 22, d: 22, h: 22, q: {} }; },
  slots: s => [S(2, 11, 11, 1)],
  build(b) {
    const { W, D, H } = b; b.target = 1.5; b.fog = .02; b.age = 0; b.room.white = [1, 1, 1];
    b.floor({ mat: 'null' }); b.walls({ mat: 'null' }); b.ceil({ mat: 'null' });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.light(SH + (i + .5) * (W - .6) / 4, H - .003, SH + (j + .5) * (D - .6) / 4, 'down', (W - .6) / 8, (D - .6) / 8, { show: .55 });
    b.acoustic = 'dead';
  },
};
