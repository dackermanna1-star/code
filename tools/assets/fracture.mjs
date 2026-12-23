// Offline Voronoi fracture of triangle meshes: clips each closed shell against the
// half-spaces of every cell and caps the cuts, so pieces stay watertight.
import Earcut from 'three/src/extras/lib/earcut.js';
import { rng } from './noise.mjs';

// Vertex record: [x,y,z, nx,ny,nz, u,v, layer, interior]
export const VS = 10;

/** Split a mesh (flat vertex array + index) into connected shells by welded position. */
export function shells(V, idx) {
  const n = V.length / VS,
    key = new Map(),
    rep = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(V[i * VS] * 5e4)},${Math.round(V[i * VS + 1] * 5e4)},${Math.round(V[i * VS + 2] * 5e4)}`;
    if (!key.has(k)) key.set(k, i);
    rep[i] = key.get(k);
  }
  const p = Uint32Array.from({ length: n }, (_, i) => i);
  const find = (a) => {
    while (p[a] !== a) {
      p[a] = p[p[a]];
      a = p[a];
    }
    return a;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = find(rep[idx[i]]);
    p[find(rep[idx[i + 1]])] = a;
    p[find(rep[idx[i + 2]])] = a;
  }
  const g = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const r = find(rep[idx[i]]);
    if (!g.has(r)) g.set(r, []);
    g.get(r).push([rec(V, idx[i]), rec(V, idx[i + 1]), rec(V, idx[i + 2])]);
  }
  return [...g.values()];
}
const rec = (V, i) => V.slice(i * VS, i * VS + VS);
const lerp = (a, b, t) => {
  const o = new Array(VS);
  for (let i = 0; i < VS; i++) o[i] = a[i] + (b[i] - a[i]) * t;
  o[8] = a[8];
  o[9] = a[9];
  return o;
};

/**
 * Keep the part of `tris` with dot(n,x) <= d and cap the hole.
 * `cap(p)` supplies [u,v,layer] for cap vertices.
 */
export function clip(tris, n, d, cap) {
  const out = [],
    segs = [];
  const E = 1e-6;
  for (const t of tris) {
    const s = t.map((v) => v[0] * n[0] + v[1] * n[1] + v[2] * n[2] - d);
    const inside = s.map((x) => x <= E);
    const c = inside[0] + inside[1] + inside[2];
    if (c === 3) {
      out.push(t);
      continue;
    }
    if (c === 0) continue;
    const poly = [];
    let a = null,
      b = null;
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (inside[i]) poly.push(t[i]);
      if (inside[i] !== inside[j]) {
        const v = lerp(t[i], t[j], s[i] / (s[i] - s[j]));
        poly.push(v);
        if (inside[i]) a = v;
        else b = v;
      }
    }
    for (let i = 2; i < poly.length; i++) out.push([poly[0], poly[i - 1], poly[i]]);
    if (a && b) segs.push([b, a]); // reversed so caps face outwards
  }
  if (segs.length > 2) for (const t of capLoops(segs, n, cap)) out.push(t);
  return out;
}

function capLoops(segs, n, cap) {
  const k = (v) => `${Math.round(v[0] * 1e4)},${Math.round(v[1] * 1e4)},${Math.round(v[2] * 1e4)}`;
  const from = new Map();
  for (const s of segs) {
    const a = k(s[0]);
    if (a === k(s[1])) continue;
    if (!from.has(a)) from.set(a, []);
    from.get(a).push(s);
  }
  const ax = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let t = cross(ax, n);
  const tl = Math.hypot(...t);
  t = t.map((x) => x / tl);
  const b = cross(n, t);
  const loops = [];
  for (const [, list] of from)
    while (list.length) {
      let s = list.pop();
      const loop = [s[0]],
        start = k(s[0]);
      let ok = false;
      for (let g = 0; g < 20000; g++) {
        const e = k(s[1]);
        if (e === start) {
          ok = true;
          break;
        }
        const nx = from.get(e);
        if (!nx?.length) break;
        loop.push(s[1]);
        s = nx.pop();
      }
      if (ok && loop.length > 2) loops.push(loop);
    }
  const P = loops
    .map((l) => {
      const q = l.map((v) => [dot(v, t), dot(v, b)]);
      let A = 0;
      for (let i = 0; i < q.length; i++) {
        const [x0, y0] = q[i],
          [x1, y1] = q[(i + 1) % q.length];
        A += x0 * y1 - x1 * y0;
      }
      return { l, q, A: A / 2, holes: [] };
    })
    .filter((p) => Math.abs(p.A) > 1e-9);
  P.sort((a, c) => Math.abs(c.A) - Math.abs(a.A));
  const outer = [];
  for (const p of P) {
    const host = outer.find((o) => inPoly(p.q[0], o.q) && Math.sign(o.A) !== Math.sign(p.A));
    if (host) host.holes.push(p);
    else outer.push(p);
  }
  const res = [];
  for (const o of outer) {
    const flat = [],
      hi = [],
      vs = [];
    const add = (p) => {
      for (let i = 0; i < p.q.length; i++) {
        flat.push(...p.q[i]);
        vs.push(p.l[i]);
      }
    };
    add(o);
    for (const h of o.holes) {
      hi.push(vs.length);
      add(h);
    }
    const T = Earcut(flat, hi.length ? hi : null, 2);
    for (let i = 0; i < T.length; i += 3) {
      let tri = [vs[T[i]], vs[T[i + 1]], vs[T[i + 2]]].map((v) => {
        const [u, w, layer] = cap(v, t, b);
        return [v[0], v[1], v[2], n[0], n[1], n[2], u, w, layer, 1];
      });
      const m = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]));
      if (dot(m, n) < 0) tri = [tri[0], tri[2], tri[1]];
      res.push(tri);
    }
  }
  return res;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function inPoly([x, y], q) {
  let c = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const [xi, yi] = q[i],
      [xj, yj] = q[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Voronoi seeds inside the bounds, relaxed a little so no cell is a sliver. */
export function seeds(lo, hi, count, stretch, seed, shell = 0) {
  const r = rng(seed),
    pts = [];
  const size = [0, 1, 2].map((k) => hi[k] - lo[k]);
  for (let i = 0; i < count; i++) {
    let best = null,
      bd = -1;
    for (let tr = 0; tr < 24; tr++) {
      const p = [0, 1, 2].map((k) => lo[k] + size[k] * (0.04 + 0.92 * r()));
      if (shell) {
        const cx = (lo[0] + hi[0]) / 2,
          cz = (lo[2] + hi[2]) / 2,
          a = r() * 6.283,
          q = size[0] * (0.5 - shell * r() * 0.5);
        p[0] = cx + Math.cos(a) * q;
        p[2] = cz + Math.sin(a) * q;
      }
      let m = 1e9;
      for (const q of pts)
        m = Math.min(m, Math.hypot((p[0] - q[0]) / stretch[0], (p[1] - q[1]) / stretch[1], (p[2] - q[2]) / stretch[2]));
      if (m > bd) {
        bd = m;
        best = p;
      }
    }
    pts.push(best);
  }
  return pts;
}

/** Fracture into pieces: array of triangle lists. */
export function fracture(shellList, pts, stretch, cap) {
  const s2 = stretch.map((x) => 1 / (x * x));
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const planes = [];
    for (let j = 0; j < pts.length; j++)
      if (j !== i) {
        // bisector in the stretched metric
        const n = [0, 1, 2].map((k) => (pts[j][k] - pts[i][k]) * s2[k]);
        const m = [0, 1, 2].map((k) => (pts[j][k] + pts[i][k]) / 2);
        const l = Math.hypot(...n);
        planes.push([n.map((x) => x / l), dot(n, m) / l, l]);
      }
    planes.sort((a, b) => a[1] - dot(a[0], pts[i]) - (b[1] - dot(b[0], pts[i])));
    const piece = [];
    for (const sh of shellList) {
      let t = sh;
      for (const [n, d] of planes) {
        t = clip(t, n, d, cap);
        if (!t.length) break;
      }
      for (const x of t) piece.push(x);
    }
    if (piece.length > 3) out.push(piece);
  }
  return out;
}
