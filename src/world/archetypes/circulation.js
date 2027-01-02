// Everything that connects: corridors, junctions, thresholds, stairs, lifts.
import { U, SH, clamp } from '../../core/math.js';
import { S, fit, strip, circuit, tubes, recessed, stairs, rail, dress, wallMat, floorMat, CLS } from './common.js';
import { run, duct, cabinets, wallswitch, vent } from '../props.js';

export const corridor = {
  tag: 'circ', win: 1,
  propose(r, c) {
    const w = r.w({ 4: 3, 6: 5, 8: 3, 10: c.grand ? 2 : .6 }), W = +w;
    const mono = c.mono ?? r.chance(W >= 8 ? .5 : .12), h = mono ? r.i(13, 19) : W === 4 ? r.i(6, 8) : W === 6 ? r.i(6, 10) : r.i(7, 12);
    const d = mono ? r.i(44, 84) : r.w({ 20: 2, 28: 3, 36: 3, 48: 2, 64: 1 }) * 1 + r.i(0, 5);
    const ceil = mono ? r.w({ beams: 4, sky: 3, slot: 1 }) : h >= 8 ? r.w({ beams: 4, slot: 2, cove: 3, sky: 1.5, panels: 1 }) : r.w({ slot: 2, cove: 2, tubes: 2, panels: 3, base: .8 });
    const wall = r.w({ plain: 3, pil: 2, slots: h >= 7 && W >= 6 ? 3.5 : 0, blind: h >= 6 ? 2.5 : 0, rib: 2 });
    return { w: W, d, h, up: ceil === 'sky' ? 5 : 0, q: { ceil, wall, pitch: r.pick([3, 4, 4, 5]), side: r.i(0, 1) } };
  },
  slots: s => { const m = Math.min(fit(s.h), s.w >= 8 ? 3 : s.w >= 6 ? 2 : 1); return [S(0, s.w / 2, s.w / 2, m), S(2, s.w / 2, s.w / 2, m), S(1, 5, s.d - 5, Math.min(m, 2)), S(3, 5, s.d - 5, Math.min(m, 2))]; },
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, wm = wallMat(b), X0 = SH, X1 = W - SH, cx = W / 2, len = D - 2 * SH;
    b.target = r.pick([.95, .75, .6, .42]); b.fog = .011;
    b.floor({ mat: floorMat(b) });
    b.taken = [];
    // ---- walls
    const bay = 3.6, n = Math.floor((len - 1.2) / bay), z0 = D / 2 - n * bay / 2;
    if (q.wall === 'slots') {
      const s = q.side ? 1 : 3, o = q.side ? 3 : 1, T = .84, y1 = Math.min(H - .6, H > 5 ? 3.9 : 2.7), pitch = 1.2, m = Math.floor((len - 3) / pitch), a0 = D / 2 - m * pitch / 2, niches = [];
      for (let i = 0; i <= m; i++) if (b.mut.missing == null || i !== b.mut.missing % (m + 1)) niches.push([a0 + i * pitch - .15, a0 + i * pitch + .15, 0, y1]);
      b.wall(0, { mat: wm }); b.wall(2, { mat: wm }); b.wall(o, { mat: wm });
      const open = b.wall(s, { mat: wm, t: T, niches, skin: .2, back: 'rib' }); b.taken.push([s, 0, D]);
      // the slots hold their own, colder light
      const every = Math.max(1, Math.ceil(open.length / 26));
      open.forEach((k, i) => { if (i % every) return; const c = (k[0] + k[1]) / 2, p = b.at(s, c, y1 - .012, .42); b.light(p[0], p[1], p[2], 'down', .2, .13, { color: [.56, .78, 1.08], k: .55, show: .9 }); });
    } else if (q.wall === 'blind') {
      const ni = []; for (let i = 0; i < n; i++) ni.push([z0 + (i + .5) * bay - .6, z0 + (i + .5) * bay + .6, 0, 2.7]);
      b.wall(0, { mat: wm }); b.wall(2, { mat: wm });
      for (const s of [1, 3]) {
        const T = b.room.w > 4 ? .5 : .42, got = b.wall(s, { mat: wm, t: T, niches: ni, skin: .2, back: 'paintgry' });
        got.forEach((k, i) => { if (b.mut.missing === i && s === 1) { b.bx(s, k[0], k[1], 0, 2.7, .2, T, wm); return; } const c = (k[0] + k[1]) / 2, dir = [1, -1, -1, 1][s]; b.det(() => { b.bx(s, c - .6, c - .55, 0, 2.7, .2, .24, 'dull', { col: 0, occ: 0 }); b.bx(s, c + .55, c + .6, 0, 2.7, .2, .24, 'dull', { col: 0, occ: 0 }); b.bx(s, c - .6, c + .6, 2.65, 2.7, .2, .24, 'dull', { col: 0, occ: 0 }); b.bx(s, c - dir * .42 - .02, c - dir * .42 + .02, .85, 1.65, .2, .228, 'steel', { col: 0, occ: 0 }); b.bx(s, c - .55, c + .55, .01, .3, .2, .204, 'steel', { col: 0, occ: 0 }); }); });
        b.taken.push([s, 0, D]);
      }
    } else {
      b.walls({ mat: wm });
      if (q.wall === 'pil') for (const s of [1, 3]) for (let i = 0; i <= n; i++) { const a = z0 + i * bay; if (b.mut.missing === i && s === 3) continue; if (b.free(s, a - .25, a + .25, 0, H)) { b.bx(s, a - .25, a + .25, 0, H, SH, SH + (b.room.w > 4 ? .3 : .16), wm); b.taken.push([s, a - .25, a + .25]); } }
      if (q.wall === 'rib') for (const s of [1, 3]) for (let i = 0; i < n; i += 2) { const a0 = z0 + i * bay, a1 = a0 + bay; if (b.free(s, a0, a1, 0, H)) { b.bx(s, a0, a1, 0, H, SH, SH + .05, 'rib'); b.taken.push([s, a0, a1]); } }
    }
    // ---- ceiling
    const col = wm === 'board' ? 'board' : 'smooth';
    if (q.ceil === 'beams') {
      b.ceil({ mat: 'cast' });
      const p = q.pitch * U, m = Math.max(2, Math.floor(len / p)), s0 = D / 2 - m * p / 2, bh = Math.min(.9, H * .13), y = H - bh - .35, c = circuit(b, m);
      for (let i = 0; i <= m; i++) b.box(X0, y, s0 + i * p - .19, X1, y + bh, s0 + i * p + .19, 'smooth', { col: 0 });
      for (let i = 0; i < m; i++) b.light(cx, H - .03, s0 + (i + .5) * p, 'down', (X1 - X0) * .36, .13, c(i));
    } else if (q.ceil === 'slot') {
      b.ceil({ mat: 'cast' }); const g = .17, y = H - .55; b.box(X0, y, SH, cx - g, y + .2, D - SH, col, { col: 0, g: 'fc' }); b.box(cx + g, y, SH, X1, y + .2, D - SH, col, { col: 0, g: 'fc' });
      const m = Math.ceil(len / 3.6), c = circuit(b, m); for (let i = 0; i < m; i++) b.light(cx, H - .08, SH + (i + .5) * len / m, 'down', .1, len / m / 2 - .04, c(i));
    } else if (q.ceil === 'cove') {
      b.ceil({ mat: 'cast' }); const g = .38, y = H - .6, L = q.side; b.box(L ? X0 : X0 + g, y, SH, L ? X1 - g : X1, y + .22, D - SH, col, { col: 0 });
      b.box(L ? X1 - g - .1 : X0 + g, y + .22, SH, L ? X1 - g : X0 + g + .1, y + .36, D - SH, col, { col: 0 });
      const m = Math.ceil(len / 3.6), c = circuit(b, m), x = L ? X1 - .2 : X0 + .2; for (let i = 0; i < m; i++) b.light(x, H - .05, SH + (i + .5) * len / m, 'down', .07, len / m / 2 - .04, c(i));
    } else if (q.ceil === 'tubes') {
      b.ceil({ mat: 'cast' }); const m = Math.max(2, Math.round(len / 4.2)), c = circuit(b, m), ax = b.room.w > 4 && r.chance(.5) ? 0 : 1; for (let i = 0; i < m; i++) tubes(b, cx, H - .34, SH + (i + .5) * len / m, 1.5, ax, c(i));
      b.det(() => { for (let i = 0; i < m; i++) for (const s of [-.5, .5]) { const z = SH + (i + .5) * len / m; b.pipe([cx + (ax ? 0 : s), H - .22, z + (ax ? s : 0)], [cx + (ax ? 0 : s), H, z + (ax ? s : 0)], .006, 'steel', { seg: 5 }); } });
    } else if (q.ceil === 'panels') {
      const m = Math.max(2, Math.round(len / 3)), c = circuit(b, m), long = r.chance(.5), cells = []; for (let i = 0; i < m; i++) cells.push([cx, SH + (i + .5) * len / m, long ? Math.min(1.2, X1 - X0 - .5) : .6, long ? .3 : .6]);
      b.ceil({ mat: wm === 'plaster' || wm === 'plastery' ? 'plaster' : 'smooth', holes: recessed(b, cells, H, .09, c) });
    } else if (q.ceil === 'sky') {
      const g = b.room.d > 50 ? 8.4 : 6, m = Math.max(2, Math.floor(len / g)), holes = [], ww = (X1 - X0) * .5;
      for (let i = 0; i < m; i++) { const z = D / 2 + (i - (m - 1) / 2) * g; holes.push(b.skylight(cx - ww / 2, cx + ww / 2, z - .75, z + .75, 2.3, { show: 1.3, bars: i % 2 ? 0 : .75 })); }
      b.ceil({ mat: 'cast', holes });
    } else if (q.ceil === 'base') {
      b.ceil({ mat: 'smooth' }); b.target *= .8; const s = q.side ? 1 : 3, m = Math.ceil(len / 3.6), c = circuit(b, m);
      for (let i = 0; i < m; i++) { const a0 = SH + i * len / m + .06, a1 = SH + (i + 1) * len / m - .06; if (!b.free(s, a0, a1, 0, .3, .05)) continue; const p = b.at(s, (a0 + a1) / 2, .11, b.T[s] + .012); b.light(p[0], p[1], p[2], s === 1 ? '-x' : '+x', (a1 - a0) / 2, .05, Object.assign({ show: 1.1 }, c(i))); }
    }
    b.sound('hum', [cx, H - .4, D * .25], .5); b.sound('hum', [cx, H - .4, D * .75], .5);
    dress(b, { litter: .07 });
    if (H > 5.5 && r.chance(.35) && !b.taken.some(t => t[0] === 1)) { const a = r.r(D * .3, D * .7); if (b.free(1, a - 2, a + 2, 2, 5)) b.label(1, a, 2.6, String(b.room.w * b.room.d * b.room.h), 1.5, { mat: 'inkpale' }); }
  },
};

export const node = {
  tag: 'circ',
  propose(r) { const w = r.pick([8, 10, 12]), h = r.pick([7, 8, 11, 14, 18]); return { w, d: w, h, up: h > 10 ? 5 : 0, q: { kind: h > 10 ? 'well' : r.pick(['coffer', 'pier', 'coffer']) } }; },
  slots: s => [0, 1, 2, 3].map(k => S(k, s.w / 2, s.w / 2, Math.min(fit(s.h), 2))),
  build(b) {
    const { W, D, H } = b, q = b.room.q, c = W / 2; b.target = q.kind === 'well' ? .55 : .8; b.fog = .010;
    b.floor({ mat: floorMat(b) }); b.walls({ mat: wallMat(b) });
    if (q.kind === 'well') { const k = W * .24; b.ceil({ mat: 'cast', holes: [b.skylight(c - k, c + k, c - k, c + k, 2.2, { show: 1.4 })] }); }
    else {
      const k = W * .27; b.ceil({ mat: 'smooth', y: H }); const y = H - .5;
      b.box(SH, y, SH, W - SH, H, c - k, 'smooth', { col: 0, g: 'k' }); b.box(SH, y, c + k, W - SH, H, D - SH, 'smooth', { col: 0, g: 'k' }); b.box(SH, y, c - k, c - k, H, c + k, 'smooth', { col: 0, g: 'k' }); b.box(c + k, y, c - k, W - SH, H, c + k, 'smooth', { col: 0, g: 'k' });
      const o = circuit(b, 1)(0); b.light(c, H - .02, c, 'down', k - .12, k - .12, Object.assign({ show: .85 }, o));
      if (q.kind === 'pier' && W > 5) b.box(c - .45, 0, c - .45, c + .45, H - .02, c + .45, 'board');
    }
    b.sound('hum', [c, H - .3, c], .6); dress(b, { litter: .05 });
  },
};

export const threshold = {
  tag: 'thr',
  propose(r) { return { w: 4, d: r.i(4, 8), h: 6, q: { dark: r.chance(.5) } }; },
  slots: () => [S(0, 2, 2, 1), S(2, 2, 2, 1)].map((s, i) => i ? { ...s } : s),
  build(b) {
    const { W, D, H } = b, c = W / 2, dk = b.room.q.dark; b.target = dk ? .22 : .5; b.fog = .012;
    // compression: a lowered lid, rubber underfoot
    b.floor({ mat: 'rubber' }); b.walls({ mat: dk ? 'dull' : wallMat(b) }); b.ceil({ mat: dk ? 'black' : 'smooth' });
    const s = b.rng.pick([-1, 1]); b.light(c + s * (c - SH - .1), H - .01, D / 2, 'down', .05, D / 2 - SH - .05, { show: 1.1 });
    b.sound('hum', [c, H - .2, D / 2], .35); dress(b, { vent: 0, objects: [], ink: dk ? 'inkpale' : 'ink' });
  },
};

export const stair = {
  tag: 'vert',
  propose(r, c) {
    const R = r.pick([8, 8, 12, 16]), w = r.w({ 4: 3, 6: 4, 10: 2, 14: c.grand ? 2 : .5 }) * 1, mid = R > 8 ? 4 : 0;
    return { w, d: 8 + mid + 2 * R, h: R + (w >= 10 ? 12 : 7), q: { R, mid, lid: w < 10 && r.chance(.7), light: r.pick(['steps', 'slot', 'end']) } };
  },
  slots: s => { const c = s.w / 2, m = s.w >= 10 ? 2 : s.w >= 6 ? 2 : 1, t = Math.min(m, fit(s.h - s.q.R)); return [S(0, c, c, Math.min(m, fit(s.h - s.q.R))), S(2, c, c, t, 0, s.q.R)]; },
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, R = q.R * U, wm = wallMat(b), L = 4 * U, run1 = (D - 2 * L - q.mid * U) / 2;
    b.target = .5; b.fog = .012; b.age += .05;
    b.floor({ mat: 'floorraw' }); b.walls({ mat: wm });
    // flights
    if (q.mid) { const h = Math.round(R / 2 / .15) * .15; stairs(b, 'z', 1, SH, W - SH, L, L + run1, 0, h, 'cast'); b.box(SH, 0, L + run1, W - SH, h, L + run1 + q.mid * U, 'floorraw'); stairs(b, 'z', 1, SH, W - SH, L + run1 + q.mid * U, D - L, h, R, 'cast', { base: 0 }); }
    else stairs(b, 'z', 1, SH, W - SH, L, D - L, 0, R, 'cast');
    b.box(SH, 0, D - L, W - SH, R, D, 'floorraw', { g: 'top' });
    for (const p of b.ports(2)) b.box(p.c - p.w / 2, R - SH, D - SH, p.c + p.w / 2, R, D, 'floorraw', { g: 'top' });
    if (q.lid) { // the soffit descends in the same increments as the stair, upside down
      const n = 4, top = D - L, base = R + 5 * U - .6; b.ceil({ mat: 'smooth' });
      for (let i = 0; i < n; i++) { const z1 = L * .5 + (top - L * .5) * (n - i) / n, y = H - (i + 1) * (R * .8 / n); b.box(SH, y, SH, W - SH, H, z1 - (top - L * .5) / n * .15, 'smooth', { col: 0 }); }
    } else b.ceil({ mat: 'cast' });
    const fl = z => z < L ? 0 : z > D - L ? R : q.mid && z > L + run1 && z < L + run1 + q.mid * U ? R / 2 : clamp(q.mid && z > D / 2 ? R / 2 + (z - (L + run1 + q.mid * U)) / run1 * R / 2 : (z - L) / (q.mid ? run1 : D - 2 * L) * (q.mid ? R / 2 : R), 0, R);
    if (q.light === 'steps' || q.light === 'slot') {
      const n = Math.max(4, Math.round(D / 2.1)), c = circuit(b, n); for (let i = 0; i < n; i++) { const z = (i + .5) * D / n, y = fl(z) + (q.light === 'steps' ? .42 : 2.45), s = q.light === 'steps' ? 3 : i % 2 ? 1 : 3, pp = b.at(s, z, y, SH + .02); if (z > D - .9 || z < .9) continue; b.bx(s, z - .2, z + .2, y - .1, y + .1, SH, SH + .016, 'dull', { col: 0, occ: 0 }); b.light(pp[0], pp[1], pp[2], s === 3 ? '+x' : '-x', .17, .07, Object.assign({ show: 1.3 }, c(i))); }
      b.light(W / 2, H - .03, D - L * .5, 'down', W * .25, .12, { k: 2 });
    } else { b.light(W / 2, H - .03, D - L * .5, 'down', (W - 2 * SH) * .4, .2, { k: 1.4 }); b.light(W / 2, q.lid ? H - R * .8 - .03 : H - .03, L * .6, 'down', (W - 2 * SH) * .3, .12, { k: .6 }); }
    if (W < 7) { const h = .92, x = SH + .09; const pts = q.mid ? [[L, 0], [L + run1, R / 2], [L + run1 + q.mid * U, R / 2], [D - L, R]] : [[L, 0], [D - L, R]]; for (let i = 0; i + 1 < pts.length; i++) for (const xx of [x, W - x]) rail(b, [xx, pts[i][1] + h, pts[i][0]], [xx, pts[i + 1][1] + h, pts[i + 1][0]]); }
    else { for (const z of [W / 2]) { const n = Math.round((D - 2 * L) / .3); b.box(z - .12, 0, L + .6, z + .12, .9, L + .9, 'smooth'); const pts = q.mid ? [[L + .6, .15], [L + run1, R / 2], [L + run1 + q.mid * U, R / 2], [D - L, R]] : [[L + .6, .15], [D - L, R]]; for (let i = 0; i + 1 < pts.length; i++) rail(b, [z, pts[i][1] + .95, pts[i][0]], [z, pts[i + 1][1] + .95, pts[i + 1][0]]); } }
    b.sound('hum', [W / 2, H - 1, D - 2], .4); b.acoustic = 'stair'; b.probe = [W / 2, R / 2 + 2, D / 2];
    dress(b, { vent: 0, objects: [] });
  },
};

export const lobby = {
  tag: 'end',
  propose(r) { return { w: 12, d: 10, h: 8, q: {} }; },
  slots: s => [S(2, 6, 6, 2), S(1, 5, 5, 1), S(3, 5, 5, 1)],
  build(b) {
    const { W, D, H } = b; b.target = .7; b.floor({ mat: 'floorlt' });
    b.walls({ mat: wallMat(b), 0: { mat: 'rib', t: .6 } }); const y = H - .5; b.ceil({ mat: 'cast' }); b.box(SH, y, SH + 1.1, W - SH, y + .2, D - SH, 'smooth', { col: 0 });
    strip(b, SH + .3, W - SH - .3, H - .05, SH + .5, SH + .7, 'down', { show: 1.2 });
    b.light(W / 2, y - .005, D * .62, 'down', 1.5, .15, { k: .5 });
    b.sound('hum', [W / 2, H - .4, 1], .6); dress(b, { vent: 0, objects: b.room.sector ? [{ k: 'chair', x: .9, z: .6, a: 1.57 }] : [] });
    b.label(0, W / 2 + 2.1, 2.1, '^ v', .16, { mat: 'inkpale' });
  },
};

export const car = {
  tag: 'none',
  propose() { return { w: 4, d: 4, h: 5, q: {} }; },
  slots: () => [S(2, 2, 2, 0)],
  build(b) {
    const { W, D, H } = b; b.target = .75; b.fog = 0; b.age = .1;
    b.floor({ mat: 'rubber' }); b.walls({ mat: 'steel' }); b.ceil({ mat: 'dull' });
    b.light(W / 2, H - .01, D / 2, 'down', .55, .55, { show: .9 });
    for (const s of [0, 1, 3]) { const p = b.at(s, W / 2, .95, .36), q = [...p], ax = s & 1 ? 2 : 0; p[ax] -= .75; q[ax] += .75; b.pipe(p, q, .018, 'steel', { caps: 1 }); b.det(() => { for (const k of [-.6, .6]) { const c = b.at(s, W / 2 + k, .95, .36), e = b.at(s, W / 2 + k, .95, .3); b.pipe(c, e, .01, 'steel', { seg: 6 }); } }); }
    // two buttons; nothing says what they do
    b.bx(1, D - .72, D - .48, 1.0, 1.42, SH, SH + .012, 'dull', { col: 0, occ: 0 });
    for (const [i, t] of [[0, 'down'], [1, 'up']]) { const y = 1.1 + i * .16; b.bx(1, D - .64, D - .56, y, y + .08, SH + .012, SH + .024, 'paintyel', { col: 0, occ: 0 }); b.inter.push({ type: 'lift', dir: t, a: [W - .45, y - .03, D - .72], b: [W - .2, y + .11, D - .48], p: [W - SH, y, D - .6] }); }
    b.stamp(1, D - .64, D - .56, 1.1, 1.18, null || [0, 0, 0, 0], { mat: 'ink' });
    b.sound('hum', [W / 2, H - .2, D / 2], .5); b.acoustic = 'metal';
  },
};

export const tunnel = {
  tag: 'svc',
  propose(r) { const w = r.pick([4, 6, 6]); return { w, d: r.i(26, 64), h: r.pick([6, 6, 7]), q: { side: r.i(0, 1), n: r.i(2, 5), lamp: r.pick(['tube', 'bulk']) } }; },
  slots: s => [S(0, s.w / 2, s.w / 2, 1), S(2, s.w / 2, s.w / 2, 1), S(1, 5, s.d - 5, 1), S(3, 5, s.d - 5, 1)],
  build(b) {
    const { W, D, H, rng: r } = b, q = b.room.q, wm = r.pick(['board', 'cast', 'hammered']), s = q.side ? W - SH : SH, k = q.side ? -1 : 1, Z0 = SH, Z1 = D - SH; b.age = .75; b.fog = .016; b.target = r.pick([.32, .24, .45]);
    b.floor({ mat: 'floorraw' }); b.walls({ mat: wm }); b.ceil({ mat: wm });
    // services along one side, above head height
    let y = H - .28; for (let i = 0; i < q.n; i++) { const R = [.11, .07, .05, .05, .035][i], x = s + k * (R + .07); run(b, [x, y - R, Z0], [x, y - R, Z1], R, i === 1 ? 'paintgrn' : i === 3 ? 'paintyel' : 'dull', { occ: i < 2 ? 1 : 0, col: 0 }); y -= R * 2 + .07; }
    if (b.room.w > 4) { const x = W / 2 - k * .2; duct(b, x - .3, H - .5, Z0, x + .3, H - .08, Z1); }
    else b.det(() => { const x = W / 2; b.box(x - .12, H - .12, Z0, x + .12, H - .1, Z1, 'steel', { col: 0, occ: 0 }); b.box(x - .13, H - .12, Z0, x - .12, H - .05, Z1, 'steel', { col: 0, occ: 0 }); b.box(x + .12, H - .12, Z0, x + .13, H - .05, Z1, 'steel', { col: 0, occ: 0 }); for (let i = 0; i < 4; i++) b.pipe([x - .08 + i * .05, H - .09, Z0], [x - .08 + i * .05, H - .09, Z1], .014, 'black', { seg: 5 }); });
    // drain
    b.box(W / 2 - .09, 0, Z0, W / 2 + .09, .006, Z1, 'black', { col: 0, occ: 0 }); b.det(() => { const n = Math.floor((Z1 - Z0) / .3); for (let i = 0; i < n; i++) b.box(W / 2 - .09, .004, Z0 + i * .3, W / 2 + .09, .012, Z0 + i * .3 + .21, 'dull', { col: 0, occ: 0 }); });
    const n = Math.max(2, Math.round(D / 5.4)), c = circuit(b, n), x = q.side ? SH + .03 : W - SH - .03;
    for (let i = 0; i < n; i++) { const z = SH + (i + .5) * (D - 2 * SH) / n; if (q.lamp === 'tube') tubes(b, W / 2 - k * (W * .22), H - .2 - (b.room.w > 4 ? 0 : .02), z, 1.2, 1, c(i)); else { const sd = q.side ? 3 : 1; if (!b.free(sd, z - .2, z + .2, 1.9, 2.3)) continue; b.bx(sd, z - .16, z + .16, 1.98, 2.18, SH, SH + .06, 'dull', { col: 0 }); b.light(q.side ? SH + .065 : W - SH - .065, 2.08, z, q.side ? '+x' : '-x', .12, .06, Object.assign({ color: [1, .93, .78], show: 1.5 }, c(i))); } }
    b.sound('duct', [W / 2, H - .3, D * .5], .8); b.sound('pipe', [s, H - .5, D * .2], .5); if (r.chance(.4)) b.sound('drip', [W / 2, 0, r.r(3, D - 3)], .5);
    dress(b, { ink: 'inkpale', litter: .3, vent: 0 });
  },
};
