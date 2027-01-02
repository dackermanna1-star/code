// Places furniture and clutter. Everything is composed from small scenes, never scattered uniformly.
import { RNG, hash, vnoise, clamp } from '../core/rng.js';
import { META } from '../props/meta.js';
import { rasterWall } from './layout.js';
const T = 0.6, C = 0.2, PI = Math.PI;

export function furnish(c, props, r, SEED) {
  const nx = c.W * 3, nz = c.D * 3, ox = c.x0 * T, oz = c.z0 * T;
  const used = new Uint8Array(nx * nz), puddles = []; // 1 wall, 2 prop, 3 keep clear
  for (const w of c.walls) if (w.y0 < 1.9) rasterWall(w, ox, oz, nx, nz, (i, k) => { if (!(w.arch && false)) used[k * nx + i] = w.arch ? 3 : 1; });
  for (const o of c.opens) { const hw = o.w * T / 2 + 0.1, dp = 0.9, ax = o.ax === 'x'; mark(o.x * T, o.z * T, ax ? hw : dp, ax ? dp : hw, 0, 3); }
  function cells(x, z, hx, hz, rot, cb) {
    const cs = Math.cos(rot), sn = Math.sin(rot), ex = Math.abs(hx * cs) + Math.abs(hz * sn), ez = Math.abs(hx * sn) + Math.abs(hz * cs);
    const i0 = Math.floor((x - ex - ox) / C), i1 = Math.floor((x + ex - ox) / C), k0 = Math.floor((z - ez - oz) / C), k1 = Math.floor((z + ez - oz) / C);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const dx = ox + (i + 0.5) * C - x, dz = oz + (k + 0.5) * C - z, u = dx * cs - dz * sn, v = dx * sn + dz * cs;
      if (Math.abs(u) <= hx + 0.1 && Math.abs(v) <= hz + 0.1) if (cb(i, k) === false) return false;
    }
    return true;
  }
  function mark(x, z, hx, hz, rot, v) { cells(x, z, hx, hz, rot, (i, k) => { if (i >= 0 && k >= 0 && i < nx && k < nz && used[k * nx + i] !== 1) used[k * nx + i] = v; }); }
  const free = (x, z, hx, hz, rot) => cells(x, z, hx, hz, rot, (i, k) => i >= 1 && k >= 1 && i < nx - 1 && k < nz - 1 && !used[k * nx + i]);
  const wallAt = (x, z) => { const i = Math.floor((x - ox) / C), k = Math.floor((z - oz) / C); return i < 0 || k < 0 || i >= nx || k >= nz ? 1 : used[k * nx + i] === 1; };
  const seed = () => (r.next() * 1e9) | 0;
  // place on the floor (returns false when it does not fit)
  const put = (t, x, z, rot = 0, o = {}) => {
    const m = META[t]; if (!o.force && !free(x, z, m[0] / 2, m[2] / 2, rot)) return null;
    mark(x, z, m[0] / 2, m[2] / 2, rot, 2); const p = { t, x, y: o.y || 0, z, r: rot, s: seed(), ...o.o }; props.push(p); return p;
  };
  const on = (p, t, lx, lz, lr = 0, o = {}) => { // on top of p, local offset
    const h = o.h ?? META[p.t][1], cs = Math.cos(p.r), sn = Math.sin(p.r);
    const q = { t, x: p.x + lx * cs + lz * sn, y: p.y + h + 0.002, z: p.z - lx * sn + lz * cs, r: p.r + lr, s: seed(), ...o.o }; props.push(q); return q;
  };
  const loc = (x, z, rot, lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];
  const light = (t, x, z, o = {}) => props.push({ t, x, y: o.y ?? 0.002, z, r: r.f(6.28), s: seed(), ...o.o });

  // find a stretch of wall inside a room: returns {x,z,r} where local -z faces the wall
  function wallSpot(R, t, gap = 0.05, tries = 14) {
    const m = META[t];
    for (let n = 0; n < tries; n++) {
      const s = r.i(0, 3), u = r.f(); let x, z, rot, dx, dz;
      const X0 = R.x0 * T, X1 = R.x1 * T, Z0 = R.z0 * T, Z1 = R.z1 * T;
      if (s === 0) { x = X0 + u * (X1 - X0); z = Z0 + 0.9; rot = 0; dx = 0; dz = -1; } else if (s === 1) { x = X0 + u * (X1 - X0); z = Z1 - 0.9; rot = PI; dx = 0; dz = 1; }
      else if (s === 2) { x = X0 + 0.9; z = Z0 + u * (Z1 - Z0); rot = PI / 2; dx = -1; dz = 0; } else { x = X1 - 0.9; z = Z0 + u * (Z1 - Z0); rot = -PI / 2; dx = 1; dz = 0; }
      if (r.b(0.35)) { x = X0 + r.f() * (X1 - X0); z = Z0 + r.f() * (Z1 - Z0); } // interior fragments too
      if (wallAt(x, z)) continue; let d = 0; while (d < 2.4 && !wallAt(x + dx * d, z + dz * d)) d += 0.05; if (d >= 2.4) continue;
      x += dx * (d - m[2] / 2 - gap); z += dz * (d - m[2] / 2 - gap);
      const hw = m[0] / 2 - 0.05, tx = -dz, tz = dx; // both ends must be backed by wall
      if (!wallAt(x + tx * hw + dx * (m[2] / 2 + gap + 0.1), z + tz * hw + dz * (m[2] / 2 + gap + 0.1)) || !wallAt(x - tx * hw + dx * (m[2] / 2 + gap + 0.1), z - tz * hw + dz * (m[2] / 2 + gap + 0.1))) continue;
      return { x, z, r: rot };
    }
    return null;
  }
  const mid = R => [(R.x0 + R.x1) / 2 * T, (R.z0 + R.z1) / 2 * T];
  const rnd = (R, m = 0.6) => [r.f(R.x0 * T + m, R.x1 * T - m), r.f(R.z0 * T + m, R.z1 * T - m)];
  const aw = (R, t, o = {}) => { const s = wallSpot(R, t, o.gap); if (!s) return null; return put(t, s.x, s.z, s.r + (o.j ? r.f(-o.j, o.j) : 0), { force: 0, ...o }) || null; };

  // things that hang on walls: y is the centre height
  function hang(R, t, y, o = {}) {
    const m = META[t];
    for (let n = 0; n < 10; n++) {
      const x0 = r.f(R.x0 * T + 0.5, R.x1 * T - 0.5), z0 = r.f(R.z0 * T + 0.5, R.z1 * T - 0.5), q = r.i(0, 3), dx = [0, 0, -1, 1][q], dz = [-1, 1, 0, 0][q];
      if (wallAt(x0, z0)) continue;
      const hit = castWall(x0, z0, dx, dz, 5, y, m[0] / 2); if (!hit) continue;
      const p = { t, x: x0 + dx * (hit - m[2] / 2 - 0.002), y: y - m[1] / 2, z: z0 + dz * (hit - m[2] / 2 - 0.002), r: [0, PI, PI / 2, -PI / 2][q], s: seed(), m: 1, ...o }; props.push(p); return p;
    }
    return null;
  }
  // exact ray against wall faces
  function castWall(x, z, dx, dz, far, y, hw) {
    let best = far;
    for (const w of c.walls) {
      if (w.y0 > y - 0.3 || w.y1 < y + 0.3 || w.arch) continue;
      const ax = Math.abs(w.az - w.bz) < 1e-6, az = Math.abs(w.ax - w.bx) < 1e-6; if (!ax && !az) continue;
      if (ax && dz) { if (x < Math.min(w.ax, w.bx) + hw + 0.05 || x > Math.max(w.ax, w.bx) - hw - 0.05) { if (x > Math.min(w.ax, w.bx) - hw && x < Math.max(w.ax, w.bx) + hw) { const t = (w.az - dz * w.th / 2 - z) * dz; if (t > 0 && t < best) return 0; } continue; } const t = (w.az - dz * w.th / 2 - z) * dz; if (t > 0 && t < best) best = t; }
      if (az && dx) { if (z < Math.min(w.az, w.bz) + hw + 0.05 || z > Math.max(w.az, w.bz) - hw - 0.05) { if (z > Math.min(w.az, w.bz) - hw && z < Math.max(w.az, w.bz) + hw) { const t = (w.ax - dx * w.th / 2 - x) * dx; if (t > 0 && t < best) return 0; } continue; } const t = (w.ax - dx * w.th / 2 - x) * dx; if (t > 0 && t < best) best = t; }
    }
    return best < far ? best : 0;
  }

  const deskTop = (d, full = 1) => {
    const w = META[d.t][0], dp = META[d.t][2];
    if (r.b(0.55 * full)) { const q = on(d, 'monitor', r.f(-0.12, 0.12), -dp * 0.14, r.f(-0.25, 0.25) + 0); if (r.b(0.8)) on(d, 'keyboard', r.f(-0.05, 0.1), dp * 0.27, r.f(-0.15, 0.15)); if (r.b(0.25)) { q.y += 0.15; on(d, 'pc', 0, -dp * 0.14); } }
    else if (r.b(0.3 * full)) on(d, 'typewriter', r.f(-0.1, 0.1), 0, r.f(-0.1, 0.1));
    if (r.b(0.5 * full)) on(d, 'phone', w * 0.33, -dp * 0.1, r.f(-0.5, 0.5)); if (r.b(0.45)) on(d, 'papers', -w * 0.33, dp * r.f(-0.1, 0.15), r.f(-0.4, 0.4));
    if (r.b(0.3)) on(d, 'mug', w * r.f(0.15, 0.3), dp * 0.3, r.f(6)); if (r.b(0.28)) on(d, 'desklamp', -w * 0.38, -dp * 0.28, r.f(-0.5, 0.5)); if (r.b(0.2)) on(d, 'books', -w * 0.15, -dp * 0.3, r.f(-0.3, 0.3)); if (r.b(0.12)) on(d, 'fan', w * 0.36, -dp * 0.3, r.f(-0.5, 0.5));
    for (let n = r.i(0, 3); n--;) on(d, 'paper', w * r.f(-0.4, 0.4), dp * r.f(-0.35, 0.35), r.f(6));
  };
  const scatter = (x, z, rad, n, kinds = ['paper']) => { for (; n--;) { const a = r.f(6.28), q = rad * Math.sqrt(r.f()); const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (!wallAt(X, Z) && !wallAt(X + 0.15, Z) && !wallAt(X - 0.15, Z) && !wallAt(X, Z + 0.15) && !wallAt(X, Z - 0.15)) light(r.pick(kinds), X, Z); } };

  const SCENES = {
    workspace(R) {
      const t = r.b(0.6) ? 'desk' : 'desk2', s = r.b(0.55) ? wallSpot(R, t, 0.06) : null; let d;
      if (s) d = put(t, s.x, s.z, s.r); else { const [x, z] = rnd(R, 1.2); d = put(t, x, z, r.i(0, 3) * PI / 2 + r.f(-0.06, 0.06)); }
      if (!d) return; deskTop(d); const [cx, cz] = loc(d.x, d.z, d.r, r.f(-0.15, 0.2), META[t][2] / 2 + r.f(0.28, 0.6)); put(r.w({ officechair: 0.75, woodchair: 0.15, stackchair: 0.1 }), cx, cz, d.r + PI + r.f(-0.9, 0.9));
      if (r.b(0.5)) { const [x, z] = loc(d.x, d.z, d.r, META[t][0] / 2 + 0.25, 0.1); put('bin', x, z); } if (r.b(0.35)) scatter(d.x, d.z, 1.3, r.i(2, 7));
    },
    office(R) {
      SCENES.workspace(R); if (r.b(0.6)) SCENES.files(R); if (r.b(0.35)) aw(R, 'bookshelf'); if (r.b(0.25)) aw(R, 'plant'); if (r.b(0.25)) aw(R, 'armchair', { gap: 0.12 }); if (r.b(0.4)) hang(R, r.pick(['calendar', 'frame', 'clock', 'whiteboard']), 1.55);
    },
    files(R) {
      const t = r.pick(['filing4', 'filing4', 'filing2']), s = wallSpot(R, t, 0.03); if (!s) return; const n = r.i(1, 5), w = META[t][0] + 0.01;
      for (let q = 0; q < n; q++) { const [x, z] = loc(s.x, s.z, s.r, q * w, 0), [bx, bz] = loc(x, z, s.r, 0, -0.5); if (q && !wallAt(bx, bz)) break; const p = put(t, x, z, s.r + r.f(-0.015, 0.015), { force: q > 0 && !wallAt(x, z) }); if (!p) break; if (r.b(0.25)) on(p, r.pick(['boxS', 'plant', 'papers', 'books', 'boxM']).replace('plant', 'papers'), 0, 0, r.f(-0.5, 0.5)); }
    },
    boxes(R) {
      const s = wallSpot(R, 'boxL', 0.08); if (!s) return; const n = r.i(2, 7);
      for (let q = 0; q < n; q++) { const [x, z] = loc(s.x, s.z, s.r, (q % 3) * 0.6 * 1, Math.floor(q / 3) * 0.5 + r.f(-0.03, 0.03)); const p = put(r.pick(['boxL', 'boxL', 'boxM', 'boxopen', 'crate']), x, z, s.r + r.f(-0.25, 0.25)); if (p && p.t === 'boxL' && r.b(0.55)) { const u = on(p, r.pick(['boxL', 'boxM', 'boxS', 'boxopen']), r.f(-0.03, 0.03), 0, r.f(-0.3, 0.3)); if (r.b(0.3) && u.t === 'boxL') on(u, 'boxM', 0, 0, r.f(-0.4, 0.4)); } }
    },
    waiting(R) {
      const s = wallSpot(R, 'sofa', 0.08), p = s && put('sofa', s.x, s.z, s.r); if (!p) return; const [x, z] = loc(p.x, p.z, p.r, 0, 1.05), t = put('coffee', x, z, p.r + r.f(-0.05, 0.05));
      if (t) { if (r.b(0.6)) on(t, 'papers', -0.2, 0, r.f(-0.4, 0.4)); if (r.b(0.4)) on(t, 'mug', 0.3, 0.1); }
      const [ex, ez] = loc(p.x, p.z, p.r, 1.35, -0.1), e = put('endtable', ex, ez, p.r); if (e) on(e, r.b(0.6) ? 'tablelamp' : 'phone', 0, 0, 0); if (r.b(0.6)) { const [ax, az] = loc(p.x, p.z, p.r, -1.5, 0.7); put('armchair', ax, az, p.r + PI / 2 + r.f(-0.3, 0.3)); }
    },
    lounge(R) { // someone was watching this
      const [x, z] = mid(R), rot = r.i(0, 3) * PI / 2, tv = put(r.b(0.6) ? 'tvconsole' : 'endtable', x, z, rot); if (!tv) return; if (tv.t === 'endtable') { const q = on(tv, 'tv', 0, 0, 0); q.on = r.b(0.3) ? 1 : 0; } else tv.on = r.b(0.25) ? 1 : 0;
      const [sx, sz] = loc(x, z, rot, 0, 2.1); put(r.pick(['sofa', 'armchair', 'armchair', 'woodchair']), sx, sz, rot + PI + r.f(-0.1, 0.1)); if (r.b(0.5)) { const [lx, lz] = loc(x, z, rot, 1.2, 1.9); put('floorlamp', lx, lz, 0); }
    },
    diningset(R) { const [x, z] = mid(R), t = put(r.b(0.5) ? 'roundtable' : 'table', x, z, r.i(0, 1) * PI / 2); if (!t) return; const n = t.t === 'table' ? 6 : 4; for (let q = 0; q < n; q++) { const a = q / n * 6.2832 + 0.01, rx = t.t === 'table' ? [0.5, -0.5, 0.5, -0.5, 1.25, -1.25][q] : Math.cos(a) * 0.85, rz = t.t === 'table' ? [0.7, 0.7, -0.7, -0.7, 0, 0][q] : Math.sin(a) * 0.85; const [cx, cz] = loc(t.x, t.z, t.r, rx, rz); put(t.t === 'table' ? 'stackchair' : 'woodchair', cx, cz, t.r + Math.atan2(-rx, -rz) + r.f(-0.12, 0.12)); } if (r.b(0.5)) for (let q = r.i(1, 4); q--;) on(t, 'mug', r.f(-0.4, 0.4), r.f(-0.25, 0.25), r.f(6)); },
    circle(R) { // chairs in a ring, facing inward; or outward
      const [x, z] = mid(R), m = Math.min(R.x1 - R.x0, R.z1 - R.z0) * T / 2 - 0.7; if (m < 1) return; const rad = Math.min(m, r.f(1.3, 2.6)), n = Math.round(rad * 4.2), out = r.b(0.35) ? PI : 0, k = r.pick(['woodchair', 'stackchair', 'officechair']);
      for (let q = 0; q < n; q++) { const a = q / n * 6.2832; put(k, x + Math.cos(a) * rad, z + Math.sin(a) * rad, Math.atan2(-Math.cos(a), -Math.sin(a)) + out); } const o = r.w({ none: 0.4, tv: 0.2, bear: 0.12, phone: 0.14, lamp: 0.14 }); if (o === 'tv') { const p = put('tv', x, z, r.f(6)); if (p) p.on = r.b(0.5) ? 1 : 0; } if (o === 'bear') put('bear', x, z, r.f(6)); if (o === 'phone') put('phone', x, z, r.f(6)); if (o === 'lamp') put('floorlamp', x, z, 0);
    },
    facingwall(R) { const s = wallSpot(R, 'stackchair', 0.45); if (!s) return; const n = r.i(3, 9), k = r.pick(['stackchair', 'woodchair']); for (let q = 0; q < n; q++) { const [x, z] = loc(s.x, s.z, s.r, q * 0.72, 0); if (!put(k, x, z, s.r + PI + r.f(-0.03, 0.03))) break; } },
    tvwall(R) { const [x, z] = mid(R), rot = r.i(0, 3) * PI / 2, n = r.i(3, 6), rows = r.i(2, 4); for (let q = 0; q < n; q++) { const [X, Z] = loc(x, z, rot, (q - (n - 1) / 2) * 0.54, 0); let p = put('tv', X, Z, rot + r.f(-0.03, 0.03)); if (!p) continue; p.on = r.b(0.2) ? 1 : 0; for (let y = 1; y < rows; y++) { p = on(p, 'tv', r.f(-0.02, 0.02), 0, r.f(-0.04, 0.04)); p.on = r.b(0.2) ? 1 : 0; if (r.b(0.2)) break; } } },
    stackup(R) { const [x, z] = rnd(R, 0.9), k = r.pick(['woodchair', 'boxL', 'endtable', 'crate']); let p = put(k, x, z, r.f(6)), n = Math.floor((c.area?.H || 2.6) / META[k][1]) - (k === 'woodchair' ? 0 : 0); if (!p) return; const H = R.H || 2.7; let h = META[k][1]; while (h + META[k][1] < H - 0.05 && n-- > 0) { p = on(p, k, 0, 0, k === 'woodchair' ? PI : r.f(-0.2, 0.2), k === 'woodchair' ? { h: 0.46, o: { up: 1 } } : {}); h += k === 'woodchair' ? 0.46 : META[k][1]; } },
    heap(R) { const [x, z] = mid(R), m = Math.min(R.x1 - R.x0, R.z1 - R.z0) * T; if (m < 4) return; const k = r.b(0.4) ? ['woodchair'] : r.b(0.5) ? ['stackchair', 'officechair', 'woodchair'] : ['desk2', 'woodchair', 'endtable', 'boxL', 'officechair', 'filing2', 'coffee'], n = r.i(14, 30), rad = Math.min(1.6, m * 0.22), hh = Math.min(R.H || 2.7, 2.7) - 0.7;
      if (!free(x, z, rad, rad, 0)) return; mark(x, z, rad + 0.5, rad + 0.5, 0, 2); for (let q = 0; q < n; q++) { const a = r.f(6.28), d = rad * Math.sqrt(r.f()); props.push({ t: r.pick(k), x: x + Math.cos(a) * d, y: 0.1 + (q / n) * hh, z: z + Math.sin(a) * d, r: r.f(6.28), q: [r.f(-1.5, 1.5), r.f(6.28), r.f(-1.5, 1.5)], s: seed(), awake: 1 }); } },
    maintenance(R) {
      const [x, z] = rnd(R, 1.2), l = put('ladder', x, z, r.i(0, 3) * PI / 2 + r.f(-0.2, 0.2)); if (l) { const tx = Math.floor(l.x / T) - c.x0, tz = Math.floor(l.z / T) - c.z0; for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const t = (tz + b) * c.W + tx + a; if (tx + a < c.W && tz + b < c.D && !c.tiles[t] && r.b(0.8)) c.tiles[t] = 1; } const H = c.H[(tz + 1) * (c.W + 2) + tx + 1]; props.push({ t: 'wires', x: (Math.floor(l.x / T) + 0.5) * T, y: H - 0.55, z: (Math.floor(l.z / T) + 0.5) * T, r: r.f(6), s: seed(), m: 1 }); const [a, b] = loc(l.x, l.z, l.r, 0.7, 0.3); put('ceilpanel', a, b, r.f(6)); }
      for (let n = r.i(1, 4); n--;) { const a = r.f(6.28), d = r.f(0.8, 1.7); put(r.pick(['toolbox', 'paintcan', 'solvent', 'cone', 'spool', 'paintcan', 'boxS']), x + Math.cos(a) * d, z + Math.sin(a) * d, r.f(6)); } if (r.b(0.4)) { const a = r.f(6); put('cone', x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5, 0); }
    },
    janitor(R) { const s = wallSpot(R, 'mopbucket', 0.1); if (!s) return; put('mopbucket', s.x, s.z, s.r + r.f(-0.6, 0.6)); const [a, b] = loc(s.x, s.z, s.r, 0.55, 0); put(r.pick(['vacuum', 'solvent', 'paintcan', 'bin']), a, b, s.r + r.f(-0.5, 0.5)); const [e, f] = loc(s.x, s.z, s.r, -0.7, 0.9); if (r.b(0.7)) put('wetsign', e, f, s.r + r.f(-0.5, 0.5)); if (r.b(0.6)) puddles.push([e, f, r.f(0.6, 1.5)]); },
    camp(R) { const s = wallSpot(R, 'mattress', 0.15), p = s && put('mattress', s.x, s.z + 0, s.r); if (!p) return; const [a, b] = loc(p.x, p.z, p.r, 0.95, -0.4); const e = put(r.pick(['endtable', 'crate', 'boxM']), a, b, p.r); if (e) { on(e, r.pick(['tablelamp', 'radio', 'mug', 'books']), 0, 0, r.f(-0.3, 0.3)); } const [u, v] = loc(p.x, p.z, p.r, -0.9, 0.5); put('suitcase', u, v, r.f(6)); for (let n = 2; n--;) { const [x, z] = loc(p.x, p.z, p.r, 0.75 + n * 0.13, 0.9); put('shoe', x, z, p.r + r.f(-0.3, 0.3)); } scatter(p.x, p.z, 1.6, r.i(3, 9)); if (r.b(0.2)) on(p, 'bear', 0, -0.5, r.f(-0.5, 0.5)); },
    shrine(R) { const [x, z] = mid(R), t = r.w({ grandclock: 0.1, piano: 0.1, tv: 0.14, phone: 0.12, mannequin: 0.14, armchair: 0.14, bear: 0.06, plant: 0.08, vending: 0.05, woodchair: 0.1 }), p = put(t, x, z, r.b(0.7) ? r.i(0, 3) * PI / 2 : r.f(6)); if (p) { p.y = R.y || 0; if (t === 'tv') p.on = 1; } },
    mannequins(R) { const n = r.i(1, 5), s = wallSpot(R, 'mannequin', 0.3); if (!s) return; for (let q = 0; q < n; q++) { const [x, z] = loc(s.x, s.z, s.r, q * 0.75, r.f(0, 0.2)); put('mannequin', x, z, s.r + PI + r.f(-0.15, 0.15)); } },
    library(R) { const rot = r.i(0, 1) * PI / 2, W = (R.x1 - R.x0) * T, D = (R.z1 - R.z0) * T, rows = Math.floor((rot ? W : D) / 1.5), per = Math.floor((rot ? D : W) / 0.95) - 2; for (let a = 1; a < rows; a++) for (let b = 1; b < per; b++) { if (r.b(0.12)) continue; const u = a * 1.5, v = b * 0.92 + 0.4; const p = put(r.b(0.93) ? 'bookshelf' : 'shelfunit', R.x0 * T + (rot ? u : v), R.z0 * T + (rot ? v : u), rot + (a & 1 ? PI : 0)); if (p && p.t === 'bookshelf') p.full = r.b(0.6) ? 1 : 0; } },
    storage(R) { for (let n = r.i(2, 5); n--;) { const p = aw(R, r.pick(['shelfunit', 'metalcab', 'shelfunit', 'metalcab', 'dresser'])); if (p && p.t === 'shelfunit') for (const h of [0.14, 0.67, 1.2]) for (const u of [-0.33, 0.28]) if (r.b(0.6)) on(p, r.pick(['boxM', 'boxS', 'paintcan', 'solvent', 'crate', 'toolbox', 'radio', 'printer']), u, 0, r.f(-0.2, 0.2), { h }); } if (r.b(0.7)) SCENES.boxes(R); if (r.b(0.3)) SCENES.janitor(R); },
    cubicles(R) {
      const X0 = R.x0 * T, Z0 = R.z0 * T, W = (R.x1 - R.x0) * T, D = (R.z1 - R.z0) * T, px = 1.9, pz = 2.0;
      for (let z = 1.9; z + 2.2 < D; z += pz * 2 + 1.5) for (let x = 1.6; x + 2.4 < W; x += px) {
        if (r.b(0.12)) continue; 
        put('partition', X0 + x + px / 2, Z0 + z, 0, { force: 1 * (!wallAt(X0 + x + px / 2, Z0 + z)) }); for (const s of [-1, 1]) { put('partition', X0 + x - 0.02, Z0 + z + s * 0.86, PI / 2, { force: 1 * (!wallAt(X0 + x, Z0 + z + s * 0.86)) }); const d = put('desk2', X0 + x + px / 2, Z0 + z + s * 0.57, s > 0 ? 0 : PI); if (d && !r.b(0.2)) { deskTop(d, 0.9); put(r.b(0.9) ? 'officechair' : 'woodchair', X0 + x + px / 2 + r.f(-0.3, 0.3), Z0 + z + s * r.f(1.3, 1.65), (s > 0 ? PI : 0) + r.f(-1.2, 1.2)); } }
      }
      scatter(...mid(R), Math.min(W, D) / 2.4, r.i(6, 30));
    },
    pushed(R) { const q = r.i(0, 3), cx = (q & 1 ? R.x1 * T - 1.2 : R.x0 * T + 1.2), cz = (q & 2 ? R.z1 * T - 1.2 : R.z0 * T + 1.2), sx = q & 1 ? -1 : 1, sz = q & 2 ? -1 : 1; for (let n = r.i(7, 14); n--;) put(r.pick(['woodchair', 'desk2', 'officechair', 'filing2', 'boxL', 'endtable', 'armchair', 'stackchair', 'coffee', 'suitcase']), cx + sx * Math.abs(r.gauss()) * 1.5, cz + sz * Math.abs(r.gauss()) * 1.5, r.f(6)); },
    vend(R) { const p = aw(R, r.pick(['vending', 'watercooler', 'watercooler', 'copier'])); if (p && p.t === 'vending') p.on = r.b(0.5) ? 1 : 0; if (r.b(0.5)) aw(R, 'bin'); },
    single(R) { const [x, z] = rnd(R, 0.8); put(r.pick(['woodchair', 'officechair', 'stackchair', 'suitcase', 'boxL', 'boxopen', 'filing2', 'tv', 'phone', 'armchair', 'cone', 'plant', 'spool', 'coatrack', 'radio', 'mattress', 'floorlamp', 'bin', 'shoe']), x, z, r.f(6)); },
    piano(R) { const p = aw(R, 'piano'); if (p) { const [x, z] = loc(p.x, p.z, p.r, 0, 0.75); put('woodchair', x, z, p.r + PI + r.f(-0.3, 0.3)); } },
    niche(R) { const [x, z] = mid(R); put(r.pick(['woodchair', 'plant', 'filing2', 'tv', 'mannequin', 'boxL', 'watercooler', 'endtable', 'grandclock']), x, z, r.i(0, 3) * PI / 2); },
  };

  for (const a of c.areas) {
    const R = { ...a, H: a.H }, A = (a.x1 - a.x0) * (a.z1 - a.z0) * T * T; c.area = a;
    const rooms = a.rooms || [];
    if (a.spawn) { // opening view: nearly bare, one chair too many
      const [mx, mz] = mid({ x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 }); mark(mx, mz, 1.3, 1.3, 0, 3);
      const q = []; for (let n = 0; n < 40 && q.length < 1; n++) { const [x, z] = rnd(R, 1); const d = Math.hypot(x - mx, z - mz); if (d > 3.5 && d < 8) { const p = put('woodchair', x, z, r.f(6)); if (p) q.push(p); } }
      SCENES.boxes(R); SCENES.workspace(R); SCENES.single(R);
    }
    for (const m of rooms) {
      m.H = a.H; const s = Math.min(m.x1 - m.x0, m.z1 - m.z0);
      if (m.kind === 'office') { if (r.b(0.8)) SCENES.office(m); else if (r.b(0.4)) SCENES[r.pick(['storage', 'boxes', 'camp', 'pushed'])](m); }
      else if (m.kind === 'store') { if (r.b(0.65)) SCENES[r.pick(['storage', 'boxes', 'files', 'janitor', 'storage'])](m); }
      else if (m.kind === 'room') { if (r.b(0.62)) { const k = r.w({ waiting: 0.12, lounge: 0.12, diningset: 0.1, circle: 0.08, facingwall: 0.05, tvwall: 0.05, stackup: 0.05, heap: 0.05, maintenance: 0.08, camp: 0.07, mannequins: 0.03, library: s > 9 ? 0.07 : 0, storage: 0.08, pushed: 0.07, vend: 0.05, piano: 0.03, workspace: 0.1 }); SCENES[k](m); } }
      else SCENES[m.kind]?.(m);
    }
    // sparse scenes across the open plan; long stretches stay empty on purpose
    if (a.zone !== 'cubicles' && !a.spawn) { const dens = a.zone === 'grandhall' ? 1 / 260 : rooms.length > 3 ? 1 / 180 : 1 / 75; for (let n = A * dens * r.f(0.3, 1.6); n-- > 0;) { if (r.f() > n + 1) break; const sub = { ...a }; const sx = Math.min(16, a.x1 - a.x0), sz = Math.min(16, a.z1 - a.z0); sub.x0 = r.i(a.x0, a.x1 - sx); sub.z0 = r.i(a.z0, a.z1 - sz); sub.x1 = sub.x0 + sx; sub.z1 = sub.z0 + sz; SCENES[r.w({ single: 0.26, workspace: 0.1, boxes: 0.13, files: 0.07, waiting: 0.06, lounge: 0.05, maintenance: 0.07, janitor: 0.05, facingwall: 0.04, circle: 0.03, stackup: 0.03, pushed: 0.03, storage: 0.03, vend: 0.03, camp: 0.02, heap: 0.02, mannequins: 0.015, piano: 0.01 })](sub); } }
    // fixtures of the building itself
    for (let n = Math.ceil(A / 22); n--;) hang(R, 'outlet', 0.33); for (let n = Math.ceil(A / 90); n--;) { const p = hang(R, 'lightswitch', 1.2); if (p) p.sw = 1; }
    for (let n = Math.ceil(A / 120); n--;) hang(R, 'wallvent', r.b(0.5) ? 0.45 : Math.min(a.H - 0.3, 2.3)); for (let n = Math.floor(A / 110 * r.f(0.3, 1.5)); n--;) hang(R, r.w({ clock: 0.28, frame: 0.25, calendar: 0.12, notice: 0.35 }), r.f(1.5, 1.7));
    for (let n = Math.floor(A / 150 * r.f(0, 1.6)); n--;) hang(R, r.pick(['thermostat', 'extinguisher', 'wallphone']), 1.35); if (r.b(0.25)) hang(R, 'exitsign', Math.min(a.H - 0.25, 2.3), { on: r.b(0.6) ? 1 : 0 });
    if (a.decay > 0.35 || a.damp > 0.45) for (let n = Math.floor(A / 26 * (a.decay + a.damp * 0.5)); n--;) hang(R, 'curl', r.f(1.2, a.H - 0.55), { sx: r.f(0.5, 1.1), sy: r.f(0.6, 1.1) });
    for (let n = Math.ceil(A / 45); n--;) { const tx = r.i(a.x0, a.x1 - 1) - c.x0, tz = r.i(a.z0, a.z1 - 1) - c.z0, t = tz * c.W + tx; if (c.tiles[t] || c.B.cover(tx + c.x0, tz + c.z0) > 0) continue; const k = r.w({ ceilvent: 0.45, smoke: 0.35, speaker: 0.2 }); if (k === 'ceilvent') c.tiles[t] = 2; props.push({ t: k, x: (tx + c.x0 + 0.5) * T, y: a.H - META[k][1] + (k === 'ceilvent' ? 0.02 : 0), z: (tz + c.z0 + 0.5) * T, r: r.i(0, 3) * PI / 2, s: seed(), m: 1 }); }
    // fallen tiles and wiring under holes
    for (let z = a.z0; z < a.z1; z++) for (let x = a.x0; x < a.x1; x++) if (c.tiles[(z - c.z0) * c.W + x - c.x0] === 1) { if (r.b(0.14)) props.push({ t: 'wires', x: (x + 0.5) * T, y: a.H - 0.5, z: (z + 0.5) * T, r: r.f(6), s: seed(), m: 1 }); if (r.b(0.3)) { const X = (x + 0.5) * T + r.f(-0.4, 0.4), Z = (z + 0.5) * T + r.f(-0.4, 0.4); if (free(X, Z, 0.3, 0.3, 0)) props.push({ t: 'ceilpanel', x: X, y: 0.003, z: Z, r: r.f(6), s: seed(), frag: r.b(0.6) ? 1 : 0 }); } }
    if (a.damp > 0.5) for (let n = Math.floor(A / 60 * a.damp); n--;) { const [x, z] = rnd(R, 0.8); if (!wallAt(x, z)) puddles.push([x, z, r.f(0.5, 2.2)]); }
    if (r.b(0.25)) scatter(...rnd(R, 1), r.f(1, 3), r.i(2, 10));
  }
  return { puddles };
}
