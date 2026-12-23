// Reusable store fixtures: storefronts, shelving with stock, lighting grids, seating, counters.
import { SHELF_Y, BOOK_Y, atlas, signUV } from './proc.mjs';
export function kit(L) {
  const T = atlas.labels,
    D = atlas.decals;
  const loc = (x, z, yaw) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  };
  const K = { loc, T, D };
  const SHAPES = {
    box: () => ['boxp', L.rr(0.15, 0.21), L.rr(0.2, 0.29), 0.065],
    can: () => ['can', 0.078, 0.112, 0.078],
    bot: () => ['bottle', L.rr(0.075, 0.1), L.rr(0.22, 0.3), L.rr(0.075, 0.09)],
    med: () => ['boxp', L.rr(0.08, 0.14), L.rr(0.07, 0.12), 0.05],
    elc: () => ['boxp', L.rr(0.12, 0.22), L.rr(0.14, 0.24), 0.08],
    toy: () => ['boxp', L.rr(0.18, 0.28), L.rr(0.18, 0.27), 0.12],
    shoe: () => ['boxp', 0.32, 0.12, 0.2],
    gift: () => ['boxp', L.rr(0.2, 0.4), L.rr(0.15, 0.35), L.rr(0.2, 0.4)],
  };
  // one shelf face: runs along local x at height y, front edge lz, facing +z local
  K.stock = (f, yaw, y, x0, x1, lz, cats, fill, maxH = 0.33) => {
    let x = x0 + 0.02;
    while (x < x1 - 0.06) {
      const cat = L.pick(cats),
        sh = SHAPES[cat](),
        tile = L.pick(T[cat]);
      const h = Math.min(sh[2], maxH);
      const n = 1 + Math.floor(L.R() * 4);
      if (!L.chance(fill)) {
        x += L.rr(0.1, 0.45);
        continue;
      }
      for (let i = 0; i < n && x + sh[1] < x1; i++) {
        if (L.chance(0.86)) {
          const rows = cat === 'can' && L.chance(0.4) ? 2 : 1;
          for (let r = 0; r < rows; r++) {
            const [px, pz] = f(x + sh[1] / 2, lz - sh[3] / 2 - 0.015 - r * sh[3] * 1.05 - L.R() * 0.035);
            const fallen = L.chance(0.05) && sh[0] !== 'can';
            L.prod(sh[0], px, y, pz, yaw + L.rr(-0.1, 0.1) + (fallen ? 0.6 : 0), sh[1], h, sh[3], tile);
            if (cat === 'can' && L.chance(0.3)) L.prod('can', px, y + h, pz, yaw + L.R() * 6, sh[1], h, sh[3], tile);
          }
        }
        x += sh[1] + 0.008;
      }
      x += L.rr(0.01, 0.06);
    }
  };
  K.gondolas = (x, z, yaw, n, cats, fill = 0.5) => {
    const f0 = loc(x, z, yaw);
    for (let i = 0; i < n; i++) {
      const lx = (i - (n - 1) / 2) * 1.2,
        [px, pz] = f0(lx, 0);
      L.P('gondola', px, pz, yaw, { col: 0 });
      const f = loc(px, pz, yaw),
        g = loc(px, pz, yaw + Math.PI),
        y0 = L.roomAt(px, L.curY + 0.3, pz).y0;
      for (const [k, sy] of SHELF_Y.entries()) {
        const d = k ? 0.355 : 0.435;
        K.stock(f, yaw, y0 + sy, -0.56, 0.56, d, cats, fill);
        K.stock(g, yaw + Math.PI, y0 + sy, -0.56, 0.56, d, cats, fill);
      }
    }
    const y0 = L.curY;
    L.addCol(x, z, n * 0.6, 0.42, yaw, y0, y0 + 1.68, 'metal');
  };
  K.wallshelves = (x, z, yaw, n, cats, fill = 0.5) => {
    const f0 = loc(x, z, yaw),
      y0 = L.curY;
    for (let i = 0; i < n; i++) {
      const [px, pz] = f0((i - (n - 1) / 2) * 1.2, 0);
      L.P('wallshelf', px, pz, yaw, { col: 0 });
      const f = loc(px, pz, yaw);
      for (const [k, sy] of [...SHELF_Y, 1.695].entries()) K.stock(f, yaw, y0 + sy, -0.57, 0.57, k ? 0.34 : 0.42, cats, fill);
    }
    const c = f0(0, 0.2);
    L.addCol(c[0], c[1], n * 0.6, 0.21, yaw, y0, y0 + 2.05, 'metal');
  };
  K.books = (x, z, yaw, n, fill = 0.7) => {
    const f0 = loc(x, z, yaw),
      y0 = L.curY;
    for (let i = 0; i < n; i++) {
      const [px, pz] = f0((i - (n - 1) / 2) * 1.2, 0);
      L.P('bookshelf', px, pz, yaw, { col: 0 });
      for (const s of [0, Math.PI]) {
        const f = loc(px, pz, yaw + s);
        for (const by of BOOK_Y) {
          let q = -0.55;
          while (q < 0.53) {
            if (!L.chance(fill)) {
              q += L.rr(0.06, 0.4);
              continue;
            }
            const run = 3 + Math.floor(L.R() * 12);
            const h0 = L.rr(0.2, 0.3),
              col = [L.rr(0.2, 1), L.rr(0.2, 1), L.rr(0.2, 1)];
            const same = L.chance(0.35);
            for (let j = 0; j < run && q < 0.54; j++) {
              const w = same ? 0.03 : L.rr(0.018, 0.05),
                h = same ? h0 : L.rr(0.18, 0.32);
              const [bx, bz] = f(q + w / 2, 0.155);
              L.prod(
                'boxp',
                bx,
                y0 + by,
                bz,
                yaw + s,
                w,
                h,
                L.rr(0.15, 0.21),
                L.pick(T.book),
                same ? col : [L.rr(0.25, 1.3), L.rr(0.25, 1.2), L.rr(0.25, 1.2)],
              );
              q += w + 0.001;
            }
          }
        }
      }
    }
    L.addCol(x, z, n * 0.6, 0.3, yaw, y0, y0 + 2.2, 'wood');
  };
  const PAL = [
    [0.55, 0.1, 0.09],
    [0.09, 0.13, 0.25],
    [0.72, 0.68, 0.6],
    [0.12, 0.2, 0.14],
    [0.55, 0.42, 0.22],
    [0.08, 0.08, 0.09],
    [0.32, 0.34, 0.38],
    [0.35, 0.16, 0.24],
    [0.6, 0.3, 0.12],
    [0.22, 0.32, 0.42],
  ];
  K.PAL = PAL;
  K.garments = (x, z, yaw, fill = 0.7) => {
    const y0 = L.curY,
      f = loc(x, z, yaw);
    L.P('rail', x, z, yaw, { col: 0 });
    L.addCol(x, z, 0.74, 0.22, yaw, y0, y0 + 1.45, 'soft');
    let q = -0.66,
      c = L.pick(PAL);
    while (q < 0.66) {
      if (L.chance(0.18)) c = L.pick(PAL);
      if (L.chance(fill)) {
        const [px, pz] = f(q, 0);
        const k = 3 * L.rr(0.8, 1.15);
        L.prod(
          'garment',
          px,
          y0 + 1.45,
          pz,
          yaw + L.rr(-0.18, 0.18),
          L.rr(0.8, 1.2),
          L.rr(0.9, 1.35),
          1,
          0,
          c.map(v => v * k),
        );
      }
      q += L.rr(0.05, 0.1);
    }
  };
  K.folds = (x, z, yaw, fill = 0.7) => {
    const y0 = L.curY,
      f = loc(x, z, yaw);
    L.P('dtable', x, z, yaw);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        if (!L.chance(fill)) continue;
        const c = L.pick(PAL),
          n = 1 + Math.floor(L.R() * 6);
        for (let k = 0; k < n; k++) {
          const [px, pz] = f(-0.58 + i * 0.39 + L.rr(-0.02, 0.02), -0.22 + j * 0.44 + L.rr(-0.02, 0.02));
          L.prod(
            'folded',
            px,
            y0 + 0.79 + k * 0.046,
            pz,
            yaw + L.rr(-0.09, 0.09),
            1,
            1,
            1,
            0,
            c.map(v => v * 3),
          );
        }
      }
  };
  K.spill = (x, z, r, cats, n) => {
    const y0 = L.curY;
    for (let i = 0; i < n; i++) {
      const cat = L.pick(cats),
        sh = SHAPES[cat](),
        a = L.R() * 6.28,
        q = Math.sqrt(L.R()) * r;
      const flat = sh[0] === 'boxp' && L.chance(0.7);
      L.prod(sh[0], x + Math.cos(a) * q, y0 + 0.004, z + Math.sin(a) * q, L.R() * 6.28, sh[1], flat ? sh[3] : sh[2], flat ? sh[2] : sh[3], L.pick(T[cat]));
    }
  };
  K.clothesFloor = (x, z, r, n) => {
    for (let i = 0; i < n; i++) {
      const a = L.R() * 6.28,
        q = Math.sqrt(L.R()) * r;
      L.prod(
        'folded',
        x + Math.cos(a) * q,
        L.curY + 0.003,
        z + Math.sin(a) * q,
        L.R() * 6.28,
        L.rr(1.1, 2),
        L.rr(0.5, 1),
        L.rr(1.1, 2.2),
        0,
        L.pick(PAL).map(v => v * 2.2),
      );
    }
  };
  // Storefront in the wall between two rooms. axis 'z': front runs along x at depth z0..z1; out = +1 when the public side is on the high side.
  K.front = o => {
    const ax = o.axis,
      za = o.d0,
      zb = o.d1,
      y0 = o.y0,
      h = o.h || 2.9,
      zm = (za + zb) / 2,
      out = o.out;
    const at = (a, d) => (ax === 'z' ? [a, d] : [d, a]),
      yaw = ax === 'z' ? 0 : Math.PI / 2;
    const mat = o.frame || 'steel_dark';
    const room = L.byId[o.room];
    if (ax === 'z') L.open('z', o.a0, o.a1, y0, y0 + h, za, zb, { mat: o.reveal || mat });
    else L.open('x', za, zb, y0, y0 + h, o.a0, o.a1, { mat: o.reveal || mat });
    const bx = (a, y, d, sa, sy, sd, m = mat, q = {}) => {
      const [x, z] = at(a, d);
      L.abox(room, m, x, y, z, ax === 'z' ? sa : sd, sy, ax === 'z' ? sd : sa, q);
    };
    const [g0, g1] = o.gap,
      seg = (s0, s1) => {
        const n = Math.max(1, Math.round((s1 - s0) / (o.pane || 1.45))),
          w = (s1 - s0) / n;
        for (let i = 0; i <= n; i++) bx(s0 + i * w, y0, zm, 0.055, h, 0.07);
        bx((s0 + s1) / 2, y0, zm, s1 - s0, 0.14, 0.09);
        for (let i = 0; i < n; i++) {
          const id = L.glass.length,
            a = s0 + (i + 0.5) * w,
            [x, z] = at(a, zm);
          const broken = L.chance(o.broken ?? 0.3);
          L.glass.push({ x, y: y0 + 0.14, z, yaw, w: w - 0.055, h: h - 0.14 - 0.05, broken: broken ? 1 : 0, room: room.i });
          if (broken) {
            L.addCol(x, z, ax === 'z' ? w / 2 : 0.05, ax === 'z' ? 0.05 : w / 2, 0, y0, y0 + 0.14, 'metal', { low: 1 });
          } else L.addCol(x, z, ax === 'z' ? w / 2 : 0.05, ax === 'z' ? 0.05 : w / 2, 0, y0, y0 + h, 'glass', { glass: id });
        }
      };
    if (g0 > o.a0 + 0.1) seg(o.a0, g0);
    if (g1 < o.a1 - 0.1) seg(g1, o.a1);
    bx((o.a0 + o.a1) / 2, y0 + h - 0.05, zm, o.a1 - o.a0, 0.05, 0.1);
    if (o.closed) {
      const w = g1 - g0;
      bx((g0 + g1) / 2, y0 + (o.closed === true ? 0 : o.closed), zm, w, h - (o.closed === true ? 0 : o.closed), 0.03, 'shutter', {
        col: o.closed === true || o.closed < 1.4 ? 1 : 0,
        solid: 1,
        lm: 8,
      });
    }
    if (o.sign) {
      const w = Math.min(o.a1 - o.a0, o.signW || 6.2),
        face = out > 0 ? zb : za,
        d = face + out * 0.07,
        sh = w * 0.172 * 0.62,
        y = y0 + h + 0.16;
      const c = o.signAt ?? (o.a0 + o.a1) / 2;
      bx(c, y, face + out * 0.045, w, sh + 0.16, 0.09, o.signBack || 'laminate_dark', { lm: 0 });
      const rect = signUV(o.sign);
      const p = at(c, d + out * 0.022);
      const U = ax === 'z' ? [out, 0, 0] : [0, 0, -out];
      const pub = L.roomAt(...[at(c, face + out * 1)[0], y0 + 1, at(c, face + out * 1)[1]]);
      L.plane(pub, 'sign', [p[0] - ((U[0] * w) / 2) * 0.97, y + 0.08, p[1] - ((U[2] * w) / 2) * 0.97], U, [0, 1, 0], w * 0.97, sh, {
        rect: [rect[0] + 0.005, rect[1] + rect[3] * 0.12, rect[2] - 0.01, rect[3] * 0.76],
      });
      const n = ax === 'z' ? [0, 0, out] : [out, 0, 0];
      L.light(
        3,
        [p[0] + n[0] * 0.05, y + 0.08 + sh / 2, p[1] + n[2] * 0.05],
        n,
        [(U[0] * w) / 2, 0, (U[2] * w) / 2],
        [0, sh / 2, 0],
        o.signCol || [1.2, 1.1, 1.0],
      );
    }
  };
  // ceiling light grid
  K.troffers = (rid, nx, nz, o = {}) => {
    const r = L.byId[rid],
      y = r.y1;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = r.x0 + ((i + 0.5) / nx) * (r.x1 - r.x0),
          z = r.z0 + ((j + 0.5) / nz) * (r.z1 - r.z0),
          rot = o.rot ? Math.PI / 2 : 0;
        if (o.skip && o.skip(x, z)) continue;
        if (L.chance(o.dead ?? 0.15)) {
          if (L.chance(0.5)) L.P('troffer', x, z, rot, { y: y - 0.25, q: qe(L.rr(0.2, 0.5), rot, L.rr(-0.2, 0.2)), tint: [0.12, 0.12, 0.12] });
          continue;
        }
        L.P('troffer', x, z, rot, { y });
        const c = (o.c || [3.6, 3.9, 4.1]).map(v => v * (o.k || 1));
        L.light(3, [x, y - 0.06, z], [0, -1, 0], rot ? [0, 0, 0.56] : [0.56, 0, 0], rot ? [0.27, 0, 0] : [0, 0, 0.27], c);
      }
  };
  K.downlights = (rid, pts, c = [26, 17, 8]) => {
    const r = L.byId[rid];
    for (const [x, z, y] of pts) {
      L.P('downlight', x, z, 0, { y: y ?? r.y1 });
      L.light(
        3,
        [x, (y ?? r.y1) - 0.05, z],
        [0, -1, 0],
        [0.08, 0, 0],
        [0, 0, 0.08],
        c.map(v => v * 6),
      );
    }
  };
  K.emlamp = (x, y, z, n, on = 1) => {
    const yaw = Math.atan2(n[0], n[2]);
    L.P('shelter_lamp', x + n[0] * 0.05, z + n[2] * 0.05, yaw, { y, tint: on ? undefined : [0.1, 0.1, 0.1] });
    if (on)
      L.light(
        2,
        [x + n[0] * 0.16, y + 0.08, z + n[2] * 0.16],
        norm([n[0], -0.75, n[2]]),
        [0.07 * Math.abs(n[2]), 0, 0.07 * Math.abs(n[0])],
        [0, 0.05, 0],
        [150, 118, 66],
      );
  };
  K.exit = (x, y, z, yaw) => {
    L.P('exitsign', x, z, yaw, { y });
    const n = [Math.sin(yaw), 0, Math.cos(yaw)];
    for (const s of [1, -1])
      L.light(
        2,
        [x + n[0] * 0.06 * s, y + 0.12, z + n[2] * 0.06 * s],
        [n[0] * s, -0.2, n[2] * s],
        [0.22 * Math.cos(yaw), 0, -0.22 * Math.sin(yaw)],
        [0, 0.1, 0],
        [5.5, 0.5, 0.3],
      );
  };
  K.poster = (n, x, y, z, nr, h, mat = 'poster', rot = 0) => {
    const r = signUV(n),
      w = ((h * (r[2] * 2048)) / (r[3] * 2048)) * (n === 'x' ? 1 : 1);
    const U = [nr[2], 0, -nr[0]];
    const rm = L.roomAt(x + nr[0] * 0.3, y, z + nr[2] * 0.3);
    const c = Math.cos(rot),
      s = Math.sin(rot),
      Ur = [U[0] * c, s, U[2] * c],
      Vr = [-U[0] * s, c, -U[2] * s];
    L.plane(
      rm,
      mat,
      [x + nr[0] * 0.013 - (Ur[0] * w) / 2 - (Vr[0] * h) / 2, y - (Ur[1] * w) / 2 - (Vr[1] * h) / 2, z + nr[2] * 0.013 - (Ur[2] * w) / 2 - (Vr[2] * h) / 2],
      Ur,
      Vr,
      w,
      h,
      { rect: r },
    );
    return w;
  };
  K.door = (axis, a, d0, d1, y0, o = {}) => {
    const w = o.w || 1.1,
      h = o.h || 2.15;
    if (axis === 'z') L.open('z', a - w / 2, a + w / 2, y0, y0 + h, d0, d1, { mat: o.mat || 'steel' });
    else L.open('x', d0, d1, y0, y0 + h, a - w / 2, a + w / 2, { mat: o.mat || 'steel' });
    if (o.none) return;
    const dm = (d0 + d1) / 2;
    L.doors.push({
      axis,
      x: axis === 'z' ? a : dm,
      z: axis === 'z' ? dm : a,
      y: y0,
      w: w - 0.03,
      h: h - 0.02,
      lock: o.lock || null,
      open: o.open || 0,
      double: o.double ? 1 : 0,
      label: o.label || 'Door',
      mat: o.panel || 'bluemetal',
      id: o.id,
    });
  };
  K.hull = (rid, n = 5) => {
    const r = L.byId[rid],
      y0 = r.y0;
    for (let i = 0; i < n; i++) {
      const x = L.rr(r.x0 + 1, r.x1 - 1),
        z = L.rr(r.z0 + 1, r.z1 - 1);
      L.decal('decals', L.pick([D.dirt_a, D.dirt_b]), x, y0 + 0.004, z, [0, 1, 0], L.rr(1.5, 3.5), L.rr(1.5, 3.5), L.R() * 6.28);
      if (L.chance(0.45)) L.decal('decals', D.papers, x + 1, y0 + 0.006, z, [0, 1, 0], L.rr(0.9, 1.8), L.rr(0.9, 1.8), L.R() * 6.28);
    }
  };
  K.blood = (x, y, z, n, w, t, rot = L.R() * 6.28) => L.decal('blood', t, x, y, z, n, w, w, rot);
  K.ceilHoles = (rid, n, drop = true) => {
    const r = L.byId[rid];
    r.ceilHoles ||= [];
    for (let i = 0; i < n; i++) {
      const x0 = r.x0 + 0.6 * Math.floor(L.rr(1, (r.x1 - r.x0) / 0.6 - 3)),
        z0 = r.z0 + 0.6 * Math.floor(L.rr(1, (r.z1 - r.z0) / 0.6 - 3));
      const w = L.chance(0.4) ? 1.2 : 0.6;
      if (r.ceilHoles.some(h => x0 < h.x1 && x0 + w > h.x0 && z0 < h.z1 && z0 + 0.6 > h.z0)) continue;
      r.ceilHoles.push({ x0, x1: x0 + w, z0, z1: z0 + 0.6 });
      if (drop)
        for (let k = 0; k < 2; k++)
          L.P('ceiltile', x0 + L.rr(-0.4, 0.8), z0 + L.rr(-0.4, 0.8), L.R() * 6, { y: r.y0 + 0.002 + k * 0.02, s: L.rr(0.5, 1), q: undefined });
    }
  };
  return K;
}
export const norm = a => {
  const l = Math.hypot(...a);
  return a.map(v => v / l);
};
export function qe(x, y, z) {
  const c1 = Math.cos(x / 2),
    c2 = Math.cos(y / 2),
    c3 = Math.cos(z / 2),
    s1 = Math.sin(x / 2),
    s2 = Math.sin(y / 2),
    s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3].map(v => +v.toFixed(4));
}
