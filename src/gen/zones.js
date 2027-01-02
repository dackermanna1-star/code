// Architectural zones. Each function composes one area: (Builder, area, RNG). Tile units unless noted.
import { clamp } from '../core/rng.js';
const T = 0.6;

export function pickZone(r, a) {
  const w = a.x1 - a.x0, d = a.z1 - a.z0, m = Math.min(w, d), A = w * d;
  if (m < 10) return r.w({ plain: 0.42, halfwalls: 0.08, nested: m >= 8 ? 0.06 : 0, classic: 0.2, pillars: 0.06, archways: 0.06, alcoves: 0.06, diag: 0.06 });
  if (m < 19) return r.w({ plain: 0.13, classic: 0.24, halfwalls: 0.08, archways: 0.09, pillars: 0.08, alcoves: 0.06, corridors: 0.1, offices: 0.09, diag: 0.05, warren: 0.04, nested: 0.05, lowceil: 0.04, slabs: 0.05 });
  return r.w({ classic: 0.22, pillars: 0.1, grandhall: A > 900 ? 0.11 : 0.03, corridors: 0.11, offices: 0.1, cubicles: 0.05, archways: 0.07, atrium: A > 500 ? 0.06 : 0, lowceil: 0.05, diag: 0.05, halfwalls: 0.05, slabs: 0.05, warren: 0.03, nested: 0.04 });
}
export function ceilingFor(r, a) {
  const h = {
    grandhall: { 4.8: 0.5, 6: 0.25, 3.6: 0.25 }, atrium: { 6: 0.75, 4.8: 0.25 }, lowceil: { 2.1: 0.5, 2.25: 0.5 },
    pillars: { 2.7: 0.35, 3: 0.35, 3.6: 0.3 }, corridors: { 2.4: 0.45, 2.7: 0.5, 3.6: 0.05 }, offices: { 2.4: 0.4, 2.7: 0.6 },
    archways: { 2.7: 0.4, 3: 0.35, 3.6: 0.25 }, warren: { 2.4: 0.6, 2.7: 0.3, 3.6: 0.1 },
  }[a.zone] || { 2.4: 0.14, 2.7: 0.62, 3: 0.2, 3.6: 0.04 };
  return +r.w(h);
}

// irregular subdivision of [a,b] into steps of lo..hi
export function cuts(r, a, b, lo, hi) {
  const out = [a]; let x = a;
  while (b - x > lo * 2) { const s = Math.min(r.i(lo, hi), b - x - lo); x += s; out.push(x); }
  out.push(b); return out;
}

// walls on a lattice with persistence, so runs are long and gaps are deliberate
function latticeWalls(B, r, xs, zs, o) {
  const go = (ax, ps, us) => {
    for (let q = 1; q < ps.length - 1; q++) {
      let on = r.b(o.p); const th = r.b(o.thick ?? 0.12) ? r.pick([0.45, 0.6]) : o.th; let st = null, ops = [];
      const flush = e => { if (st !== null) { const kind = o.kind ? o.kind(r) : {}; B.line(ax, ps[q], st, e, { th, ops, ...kind }); st = null; ops = []; } };
      for (let u = 0; u < us.length - 1; u++) {
        on = r.b(on ? o.stay ?? 0.62 : o.p * 0.72); const a = us[u], b = us[u + 1], L = b - a;
        if (!on) { flush(a); continue; }
        const part = r.f();
        if (part < 0.16 && L > 3) { flush(a); st = a; flush(a + L * r.f(0.35, 0.65)); continue; }
        if (part < 0.32 && L > 3) { flush(a); st = b - L * r.f(0.35, 0.65); continue; }
        if (st === null) st = a;
        if (part < 0.52 && L > 2.8) {
          const k = r.w({ full: 0.45, header: 0.4, arch: 0.05, win: 0.1 }), w = Math.min(L - 1, k === 'header' ? r.pick([1.5, 1.6, 2.2, 3]) : r.f(1.7, 3.4));
          const op = { c: (a + b) / 2 + r.f(-0.4, 0.4) * (L - w - 1), w };
          if (k === 'header') op.top = 2.1; if (k === 'arch') { op.arch = 1; op.w = Math.max(2.2, w); op.spring = 1.6; op.rise = 0.5; } if (k === 'win') { op.win = 1; op.noglass = r.b(0.6); }
          ops.push(op);
        }
      }
      flush(us[us.length - 1]);
    }
  };
  go('x', zs, xs); go('z', xs, zs);
}

function bspRooms(r, x0, z0, x1, z1, min, out = [], lines = []) {
  const w = x1 - x0, d = z1 - z0;
  if (w >= min * 2 && (w >= d || d < min * 2)) { const c = r.i(Math.ceil(x0 + min), Math.floor(x1 - min)); lines.push(['z', c, z0, z1]); bspRooms(r, x0, z0, c, z1, min, out, lines); bspRooms(r, c, z0, x1, z1, min, out, lines); }
  else if (d >= min * 2) { const c = r.i(Math.ceil(z0 + min), Math.floor(z1 - min)); lines.push(['x', c, x0, x1]); bspRooms(r, x0, z0, x1, c, min, out, lines); bspRooms(r, x0, c, x1, z1, min, out, lines); }
  else out.push({ x0, z0, x1, z1 });
  return { out, lines };
}

const note = (B, a, o) => (a.rooms ||= []).push(o);

export const ZONES = {
  plain(B, a, r) {
    const w = a.x1 - a.x0, d = a.z1 - a.z0;
    if (Math.min(w, d) > 7 && r.b(0.5)) for (let n = r.i(1, 3); n--;) { // stubs growing out of the perimeter
      const s = r.i(0, 3), L = r.f(1.5, 4.5);
      if (s === 0) B.line('z', r.i(a.x0 + 2, a.x1 - 2), a.z0, a.z0 + L); if (s === 1) B.line('z', r.i(a.x0 + 2, a.x1 - 2), a.z1 - L, a.z1);
      if (s === 2) B.line('x', r.i(a.z0 + 2, a.z1 - 2), a.x0, a.x0 + L); if (s === 3) B.line('x', r.i(a.z0 + 2, a.z1 - 2), a.x1 - L, a.x1);
    }
    if (Math.min(w, d) > 9 && r.b(0.3)) B.pillar((a.x0 + a.x1) / 2 + r.i(-1, 1), (a.z0 + a.z1) / 2, r.f(0.9, 2), r.f(0.9, 2));
    note(B, a, { ...a, kind: 'room' });
  },

  classic(B, a, r) { // the open-plan labyrinth: fragments of wall that almost make rooms
    const sp = a.spawn;
    const xs = cuts(r, a.x0, a.x1, 4, 9), zs = cuts(r, a.z0, a.z1, 4, 9);
    latticeWalls(B, r, xs, zs, { p: sp ? 0.36 : r.f(0.32, 0.5), th: a.th, thick: 0.14 });
    for (let i = 1; i < xs.length - 1; i++) for (let k = 1; k < zs.length - 1; k++) if (r.b(0.1)) B.pillar(xs[i], zs[k], r.f(1, 2.4), r.f(1, 2.4));
    for (let n = Math.floor(xs.length * zs.length * 0.07); n--;) { // free-standing stubs, off the lattice
      const x = r.i(a.x0 + 2, a.x1 - 3) + 0.5, z = r.i(a.z0 + 2, a.z1 - 3) + 0.5, L = r.f(1.2, 3.4);
      r.b() ? B.line('x', z, x, Math.min(a.x1 - 1, x + L)) : B.line('z', x, z, Math.min(a.z1 - 1, z + L));
    }
  },

  slabs(B, a, r) { // thick parallel slabs, offset, seen edge-on
    const ax = r.b() ? 'x' : 'z', [p0, p1, u0, u1] = ax === 'x' ? [a.z0, a.z1, a.x0, a.x1] : [a.x0, a.x1, a.z0, a.z1];
    const st = r.f(3.2, 5), th = r.pick([0.45, 0.6, 0.9]); let n = 0;
    for (let p = p0 + st; p < p1 - 2; p += st, n++) {
      const L = (u1 - u0) * r.f(0.45, 0.75), off = (n & 1) ? 0 : (u1 - u0) - L;
      B.line(ax, p, u0 + off + (n & 1 ? 0 : 0), u0 + off + L, { th, ops: r.b(0.3) ? [{ c: u0 + off + L * r.f(0.3, 0.7), w: 1.7, top: 2.1, trim: 0 }] : [] });
    }
  },

  pillars(B, a, r) {
    const sx = r.pick([4, 4.5, 5, 6, 7]), sz = r.b(0.5) ? sx : r.pick([4, 5, 6, 8]), w = r.f(0.9, 2.1), d = r.b(0.65) ? w : r.f(0.8, 2.6), stag = r.b(0.25);
    let row = 0;
    for (let z = a.z0 + sz * r.f(0.5, 0.8); z < a.z1 - 1; z += sz, row++) for (let x = a.x0 + sx * 0.6 + (stag && row & 1 ? sx / 2 : 0); x < a.x1 - 1; x += sx) {
      const q = r.f(); if (q < 0.09) continue;
      if (q < 0.15) B.line(r.b() ? 'x' : 'z', r.b() ? z : z, x - sx * 0.5, x + sx * 0.5, { th: d * T * 0.6 });
      else if (q < 0.18) { B.pillar(x - w * 0.7, z, w, d); B.pillar(x + w * 0.7, z, w, d); }
      else B.pillar(x, z, w, d);
    }
  },

  grandhall(B, a, r) {
    const w = a.x1 - a.x0, d = a.z1 - a.z0, mode = r.w({ empty: 0.3, giants: 0.35, island: 0.35 });
    if (mode === 'giants') { const n = r.i(2, 5); for (let q = 0; q < n; q++) B.pillar(a.x0 + w * (q + 0.5) / n, a.z0 + d * r.pick([0.33, 0.5, 0.67]), r.f(2.5, 4.5), r.f(2.5, 4.5)); }
    if (mode === 'island') { // a room standing alone in the middle of a hall, its own lower roof line missing
      const cx = a.x0 + w * r.f(0.35, 0.65), cz = a.z0 + d * r.f(0.35, 0.65), rx = r.i(3, 5), rz = r.i(3, 5), y1 = r.pick([2.4, 2.7]);
      const side = r.i(0, 3), op = c => [{ c, w: 1.6, top: 2.1, door: r.b(0.5), open: r.f(0, 1.3) }];
      B.line('x', cz - rz, cx - rx, cx + rx, { y1, top: 2, ops: side === 0 ? op(cx) : [] }); B.line('x', cz + rz, cx - rx, cx + rx, { y1, top: 2, ops: side === 1 ? op(cx) : [] });
      B.line('z', cx - rx, cz - rz, cz + rz, { y1, top: 2, ops: side === 2 ? op(cz) : [] }); B.line('z', cx + rx, cz - rz, cz + rz, { y1, top: 2, ops: side === 3 ? op(cz) : [] });
      note(B, a, { x0: cx - rx, z0: cz - rz, x1: cx + rx, z1: cz + rz, kind: 'shrine' });
    }
    if (r.b(0.3)) B.stairs(a.x0 + w * r.f(0.15, 0.3), a.z0 + d * r.f(0.2, 0.8), 0, r.f(2, 4), Math.min(a.H, 4.8));
  },

  atrium(B, a, r) {
    const w = a.x1 - a.x0, d = a.z1 - a.z0, cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2;
    const ax = r.b() ? 'x' : 'z', L = ax === 'x' ? w : d; // a cross wall with openings far too high to reach
    const at = ax === 'x' ? cz + r.f(-0.2, 0.2) * d : cx + r.f(-0.2, 0.2) * w, u0 = ax === 'x' ? a.x0 : a.z0;
    const ops = []; const n = Math.max(2, Math.floor(L / 7));
    for (let q = 0; q < n; q++) ops.push({ c: u0 + (q + 0.5) * L / n, w: r.f(2.2, 3.6) });
    for (const o of ops) { const s = o.c - o.w / 2, t = o.c + o.w / 2; const y = r.pick([0, 0, 2.6, 3.1]); if (y) B.line(ax, at, s, t, { y1: y, th: 0.45, top: 2 }); else B.line(ax, at, s, t, { y0: r.pick([2.1, 2.4]), th: 0.45 }); }
    B.line(ax, at, u0, u0 + L, { ops: ops.map(o => ({ c: o.c, w: o.w })), th: 0.45 });
    if (r.b(0.7)) B.stairs(a.x0 + w * r.f(0.1, 0.25), a.z0 + d * r.f(0.15, 0.3), 0, r.f(2, 3.4), a.H);
    if (r.b(0.5)) { const px = a.x0 + w * 0.68, pz = a.z0 + d * 0.68; for (let s = 0; s < 3; s++) B.plat(px + s * 0.6, pz + s * 0.6, px + 7 - s * 0.6, pz + 7 - s * 0.6, 0.17 * (s + 1)); note(B, a, { x0: px + 2, z0: pz + 2, x1: px + 5, z1: pz + 5, kind: 'plinth', y: 0.51 }); }
  },

  corridors(B, a, r) {
    const ax = (a.x1 - a.x0) > (a.z1 - a.z0) ? 'x' : 'z', [p0, p1, u0, u1] = ax === 'x' ? [a.z0, a.z1, a.x0, a.x1] : [a.x0, a.x1, a.z0, a.z1];
    const o = ax === 'x' ? 'z' : 'x'; let p = p0, cor = r.b(0.6);
    while (p < p1 - 2) {
      const w = cor ? r.f(2.4, 4.4) : r.i(5, 10), e = p + w > p1 - 3 ? p1 : p + w;
      if (!cor) {
        const cs = cuts(r, u0, u1, 5, 14), A = [], C = [];
        for (let q = 0; q < cs.length - 1; q++) {
          const s = cs[q], t = cs[q + 1], m = (s + t) / 2 + r.f(-0.25, 0.25) * (t - s - 3), k = r.f();
          const op = () => r.b(0.45) ? { c: m, w: 1.5, top: 2.1, door: r.b(0.6), open: r.pick([0, 0, 0.3, 0.9, 1.5]), hinge: r.sign() } : r.b(0.25) ? { c: m, w: Math.min(3, t - s - 1.5), win: 1, noglass: r.b(0.5) } : { c: m, w: r.f(1.7, 3), top: r.b(0.6) ? 2.1 : undefined };
          if (k < 0.45) A.push(op()); else if (k < 0.85) C.push(op()); else if (k < 0.95) { A.push(op()); C.push(op()); }
          if (q) B.line(o, s, p, e, { ops: r.b(0.2) ? [{ c: (p + e) / 2, w: 1.6, top: 2.1 }] : [] });
          note(B, a, { ...(ax === 'x' ? { x0: s, x1: t, z0: p, z1: e } : { x0: p, x1: e, z0: s, z1: t }), kind: r.b(0.5) ? 'room' : 'store' });
        }
        if (p > p0 + 0.5) B.line(ax, p, u0, u1, { ops: A }); if (e < p1 - 0.5) B.line(ax, e, u0, u1, { ops: C });
      } else if (r.b(0.35) && u1 - u0 > 16) { // corridor pinched or stopped dead
        const c = r.f(u0 + 5, u1 - 5); B.line(o, c, p, e, { ops: r.b(0.55) ? [{ c: (p + e) / 2, w: 1.6, top: 2.1, door: r.b(0.5), open: r.pick([0, 0.5, 1.4]) }] : [] });
      }
      p = e; cor = !cor;
    }
  },

  offices(B, a, r) {
    const ax = (a.x1 - a.x0) > (a.z1 - a.z0) ? 'x' : 'z', w = ax === 'x' ? a.z1 - a.z0 : a.x1 - a.x0, [p0, p1, u0, u1] = ax === 'x' ? [a.z0, a.z1, a.x0, a.x1] : [a.x0, a.x1, a.z0, a.z1];
    const mk = (s, t, face, dir) => { // block of rooms between lines s..t, doors on `face`
      const cs = cuts(r, u0, u1, 5, 9), ops = [];
      for (let q = 0; q < cs.length - 1; q++) {
        const L = cs[q + 1] - cs[q], left = r.b(), dc = left ? cs[q] + 1.5 : cs[q + 1] - 1.5;
        ops.push({ c: dc, w: 1.5, top: 2.1, door: r.b(0.7), open: r.pick([0, 0, 0.25, 0.8, 1.5]), hinge: left ? 1 : -1 });
        if (L > 5.5 && r.b(0.45)) { const a0 = left ? dc + 1.2 : cs[q] + 0.6, a1 = left ? cs[q + 1] - 0.6 : dc - 1.2; ops.push({ c: (a0 + a1) / 2, w: a1 - a0, win: 1, noglass: r.b(0.25) }); }
        if (q && r.b(0.93)) B.line(ax === 'x' ? 'z' : 'x', cs[q], s, t, { ops: r.b(0.12) ? [{ c: (s + t) / 2, w: 1.5, top: 2.1 }] : [] });
        note(B, a, { ...(ax === 'x' ? { x0: cs[q], x1: cs[q + 1], z0: s, z1: t } : { x0: s, x1: t, z0: cs[q], z1: cs[q + 1] }), kind: 'office' });
      }
      B.line(ax, face, u0, u1, { ops });
    };
    if (w < 13) { const c = r.f(2.6, 3.6); r.b() ? mk(p0, p1 - c, p1 - c) : mk(p0 + c, p1, p0 + c); }
    else if (w < 22) { const c = r.f(2.8, 4), m = p0 + Math.round((w - c) / 2); mk(p0, m, m); mk(m + c, p1, m + c); }
    else { const c = r.f(3, 4), n = Math.round((w - 2 * c) / 4); mk(p0, p0 + n, p0 + n); const s = p0 + n + c, t = p1 - n - c, mid = (s + t) / 2; B.line(ax, mid, u0, u1, { ops: [{ c: u0 + (u1 - u0) * r.f(0.3, 0.7), w: 2.4, top: 2.1 }] }); mk(s, mid, s); mk(mid, t, t); mk(p1 - n, p1, p1 - n); }
  },

  cubicles(B, a, r) {
    note(B, a, { ...a, kind: 'cubicles' });
    for (let n = r.i(1, 4); n--;) B.pillar(r.i(a.x0 + 4, a.x1 - 4), r.i(a.z0 + 4, a.z1 - 4), 1, 1);
  },

  archways(B, a, r) { // enfilade of thick walls
    const xs = cuts(r, a.x0, a.x1, 6, 10), zs = cuts(r, a.z0, a.z1, 6, 10), th = a.th, sp = r.f(1.4, 1.75), wid = r.f(2.6, 4.6);
    const go = (ax, ps, us) => {
      for (let q = 1; q < ps.length - 1; q++) {
        const ops = [];
        for (let u = 0; u < us.length - 1; u++) { const L = us[u + 1] - us[u], w = Math.min(wid, L - 1.6); if (r.b(0.84)) ops.push({ c: (us[u] + us[u + 1]) / 2, w, arch: 1, spring: sp, rise: Math.min(a.H - sp - 0.15, w * T / 2) }); }
        B.line(ax, ps[q], us[0], us[us.length - 1], { ops, th });
      }
    };
    go('x', zs, xs); if (r.b(0.8)) go('z', xs, zs);
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < zs.length - 1; k++) if (r.b(0.3)) note(B, a, { x0: xs[i], x1: xs[i + 1], z0: zs[k], z1: zs[k + 1], kind: 'shrine' });
  },

  nested(B, a, r) { // rooms inside rooms
    let x0 = a.x0, z0 = a.z0, x1 = a.x1, z1 = a.z1, side = r.i(0, 3);
    for (let n = 0; n < 5; n++) {
      const g = r.f(2.4, 4); x0 += g; z0 += g; x1 -= g; z1 -= g; if (x1 - x0 < 3 || z1 - z0 < 3) break;
      const op = (s, t) => [{ c: (s + t) / 2 + r.f(-0.3, 0.3) * (t - s - 3), w: r.f(1.6, 2.4), top: r.b(0.5) ? 2.1 : undefined }], o = q => q === side || (q === (side + 1) % 4 && r.b(0.2));
      B.line('x', z0, x0, x1, { ops: o(0) ? op(x0, x1) : [] }); B.line('z', x1, z0, z1, { ops: o(1) ? op(z0, z1) : [] });
      B.line('x', z1, x0, x1, { ops: o(2) ? op(x0, x1) : [] }); B.line('z', x0, z0, z1, { ops: o(3) ? op(z0, z1) : [] });
      side = (side + 2) % 4;
    }
    note(B, a, { x0: Math.min(x0, x1 - 2), z0: Math.min(z0, z1 - 2), x1, z1, kind: 'shrine' });
  },

  halfwalls(B, a, r) { // sightlines cut at the knee, the chest, or above the head
    const xs = cuts(r, a.x0, a.x1, 4, 8), zs = cuts(r, a.z0, a.z1, 4, 8);
    latticeWalls(B, r, xs, zs, { p: 0.5, th: 0.2, thick: 0.2, kind: r => r.pick([{ y1: 1.05, top: 2, ops: [] }, { y1: 1.45, top: 2, ops: [] }, { y0: 0.5, ops: [] }, { y0: 1.95, ops: [] }, {}, {}]) });
  },

  lowceil(B, a, r) {
    const s = r.f(3.6, 5), w = r.f(1.4, 2.2);
    for (let z = a.z0 + s * 0.6; z < a.z1 - 1; z += s) for (let x = a.x0 + s * 0.6; x < a.x1 - 1; x += s) if (r.b(0.9)) B.pillar(x + r.f(-0.3, 0.3), z + r.f(-0.3, 0.3), w * r.f(0.8, 1.3), w * r.f(0.8, 1.3));
    for (let n = r.i(1, 4); n--;) r.b() ? B.line('x', r.i(a.z0 + 3, a.z1 - 3), a.x0, a.x0 + (a.x1 - a.x0) * r.f(0.3, 0.6)) : B.line('z', r.i(a.x0 + 3, a.x1 - 3), a.z1 - (a.z1 - a.z0) * r.f(0.3, 0.6), a.z1);
  },

  diag(B, a, r) { // someone rotated the plan by 45 degrees
    const s = r.f(5.5, 7.5), flip = r.sign();
    for (let z = a.z0 + s * 0.6; z < a.z1 - 2; z += s) for (let x = a.x0 + s * 0.6; x < a.x1 - 2; x += s) {
      if (r.b(0.2)) continue; const L = r.f(1.4, s * 0.52), d = r.b(0.8) ? flip : -flip, c = L * 0.7071;
      const cl = (v, lo, hi) => clamp(v, lo + 0.8, hi - 0.8);
      B.seg(cl(x - c, a.x0, a.x1), cl(z - c * d, a.z0, a.z1), cl(x + c, a.x0, a.x1), cl(z + c * d, a.z0, a.z1), { th: a.th });
      if (r.b(0.35)) B.seg(cl(x - c * 0.9, a.x0, a.x1), cl(z + c * d * 0.9, a.z0, a.z1), x, z, { th: a.th });
    }
  },

  alcoves(B, a, r) {
    const ax = (a.x1 - a.x0) > (a.z1 - a.z0) ? 'x' : 'z', [p0, p1, u0, u1] = ax === 'x' ? [a.z0, a.z1, a.x0, a.x1] : [a.x0, a.x1, a.z0, a.z1], o = ax === 'x' ? 'z' : 'x';
    const dep = Math.min(r.f(1.6, 3), (p1 - p0) * 0.3), st = r.f(3.4, 5.5), th = r.pick([0.2, 0.45, 0.6]), lintel = r.b(0.5);
    for (const s of [0, 1]) {
      const e = s ? p1 : p0, f = s ? p1 - dep : p0 + dep;
      for (let u = u0 + st; u < u1 - 1; u += st) B.line(o, u, Math.min(e, f), Math.max(e, f), { th });
      if (lintel) B.line(ax, f, u0, u1, { y0: 2.1, th: 0.16 });
      for (let u = u0; u < u1 - 2; u += st) if (r.b(0.3)) note(B, a, { ...(ax === 'x' ? { x0: u, x1: u + st, z0: Math.min(e, f), z1: Math.max(e, f) } : { x0: Math.min(e, f), x1: Math.max(e, f), z0: u, z1: u + st }), kind: 'niche' });
    }
  },

  warren(B, a, r) { // tight passages with loops, turning and stopping
    const c = r.f(3.2, 4.2), nx = Math.max(2, Math.floor((a.x1 - a.x0) / c)), nz = Math.max(2, Math.floor((a.z1 - a.z0) / c)), sx = (a.x1 - a.x0) / nx, sz = (a.z1 - a.z0) / nz;
    const seen = new Set(), openE = new Set(), st = [[r.i(0, nx - 1), r.i(0, nz - 1)]]; seen.add(st[0].join());
    const E = (x, z, X, Z) => x === X ? `h${x},${Math.max(z, Z)}` : `v${Math.max(x, X)},${z}`;
    while (st.length) { const [x, z] = st[st.length - 1], n = [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].filter(([X, Z]) => X >= 0 && Z >= 0 && X < nx && Z < nz && !seen.has(X + ',' + Z)); if (!n.length) { st.pop(); continue; } const m = r.pick(n); openE.add(E(x, z, ...m)); seen.add(m.join()); st.push(m); }
    const loop = 0.3;
    for (let z = 1; z < nz; z++) { let s = null; for (let x = 0; x <= nx; x++) { const w = x < nx && !openE.has(`h${x},${z}`) && !r.b(loop); if (w && s === null) s = x; if (!w && s !== null) { B.line('x', a.z0 + z * sz, a.x0 + s * sx, a.x0 + x * sx); s = null; } } }
    for (let x = 1; x < nx; x++) { let s = null; for (let z = 0; z <= nz; z++) { const w = z < nz && !openE.has(`v${x},${z}`) && !r.b(loop); if (w && s === null) s = z; if (!w && s !== null) { B.line('z', a.x0 + x * sx, a.z0 + s * sz, a.z0 + z * sz); s = null; } } }
  },
};
