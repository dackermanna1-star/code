// Decimates, fractures and packs scanned props.
//   public/assets/props.bin   16-byte quantised vertices + indices + hull points
//   src/shared/props.json     per-prop metadata (pieces, hulls, bounds, layers)
//   public/assets/materials/p_*  texture layers in the library format
// Run: node tools/assets/bake-props.mjs [penthouse] [--geometry]
// The penthouse has its own table and file; its textures wait in .cache for pack.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { PUBLIC, cached, files } from './polyhaven.mjs';
import { fetchModel, readGltf } from './gltf.mjs';
import { PROPS as CASTLE } from './props.config.mjs';
import { PROPS as PENTHOUSE } from './props-penthouse.config.mjs';
import { VS, fracture, seeds, shells } from './fracture.mjs';
import { LOOSE, rgb, write } from './bake-materials.mjs';

const modern = process.argv.includes('penthouse'),
  PROPS = modern ? PENTHOUSE : CASTLE;
const json = async (n) => JSON.parse(await readFile(new URL(`../../src/shared/${n}`, import.meta.url), 'utf8'));
const layers = await json('layers.json');
if (modern) {
  // Codes go on after the castle's materials and props: see src/shared/layers.ts.
  const c = await json('props.json'),
    p = await json('layers-penthouse.json');
  for (const k of ['hero', 'detail']) layers[k] = [...layers[k], ...c[k].map((id) => ({ id, scale: 1 })), ...p[k]];
}
await MeshoptSimplifier.ready;
export const DETAIL_BIT = 64; // layer code: hero = index, detail = 64 + index
const baseCode = (id) => {
  let i = layers.hero.findIndex((l) => l.id === id);
  if (i >= 0) return [i, layers.hero[i].scale];
  i = layers.detail.findIndex((l) => l.id === id);
  return [DETAIL_BIT + i, layers.detail[i].scale];
};

const hero = [],
  detail = [],
  cuts = [],
  texJobs = new Map();
function layerFor(prop, mat, k) {
  if (modern) k = mat.slot;
  const key = `${prop.src}#${k}`;
  if (texJobs.has(key)) return texJobs.get(key).code;
  const big = prop.tex >= 1024,
    list = big ? hero : detail,
    id = `p_${prop.src}${k ? `_${k}` : ''}`.toLowerCase();
  list.push(id);
  const code = big ? layers.hero.length + hero.length - 1 : DETAIL_BIT + layers.detail.length + detail.length - 1;
  const cut = prop.cut?.includes(mat.name);
  if (cut) cuts.push(id);
  texJobs.set(key, { code, id, mat, size: big ? 1024 : 512, src: cut && prop.src });
  return code;
}

/** Leaf masks are not part of the glTF files. */
async function mask(src, name, size) {
  const f = await files(src),
    a = f.Alpha ?? f.alpha ?? f[Object.keys(f).find((k) => k.endsWith('_alpha'))];
  const m = a['1k'].jpg ?? a['1k'].png;
  return rgb(await cached(m.url, `models/${src}_1k/textures/${m.url.split('/').pop()}`), size);
}
async function bakeTexture({ id, mat, size, src }) {
  const n = size * size,
    toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const o = {
    c: new Float32Array(n * 3).fill(0.5),
    nx: new Float32Array(n),
    ny: new Float32Array(n),
    r: new Float32Array(n).fill(0.6),
    h: new Float32Array(n).fill(0.5),
    ao: new Float32Array(n).fill(1),
    m: new Float32Array(n),
  };
  const [d, a, m] = await Promise.all([mat.diff, mat.arm, mat.nor].map((p) => p && rgb(p, size)));
  // Some models bring a grey roughness map instead of packed occlusion, roughness and metalness.
  let grey = 0;
  if (a) for (let i = 0; i < n; i += 97) grey += Math.abs(a.d[i * a.c + 1] - a.d[i * a.c + 2]) / (n / 97);
  const plain = modern && grey < 3;
  for (let i = 0; i < n; i++) {
    if (d) for (let k = 0; k < 3; k++) o.c[i * 3 + k] = toLin(d.d[i * d.c + k] / 255);
    if (a) {
      o.ao[i] = plain ? 1 : a.d[i * a.c] / 255;
      o.r[i] = a.d[i * a.c + 1] / 255;
      o.m[i] = plain ? 0 : a.d[i * a.c + 2] / 255;
    }
    if (m) {
      o.nx[i] = m.d[i * m.c] / 127.5 - 1;
      o.ny[i] = m.d[i * m.c + 1] / 127.5 - 1;
    }
  }
  if (src) {
    const a = await mask(src, mat.name, size);
    for (let i = 0; i < n; i++) o.h[i] = a.d[i * a.c] / 255;
  }
  return modern ? write(id, o, size, LOOSE) : write(id, o, size);
}

/** Merge selected primitives into one vertex/index list, recentred on its AABB. */
function gather(prop, g) {
  const V = [],
    I = [];
  let mi = 0;
  const seen = new Map();
  for (const m of g.meshes) {
    const mat = { ...g.materials[m.material], slot: m.material };
    if (prop.nodes && !prop.nodes.includes(m.node)) continue;
    if (prop.skip?.some((s) => m.node.includes(s) || mat.name.includes(s))) continue;
    if (!seen.has(m.material)) seen.set(m.material, layerFor(prop, mat, seen.size ? m.material : mi));
    const code = seen.get(m.material),
      base = V.length / VS;
    const S = prop.scale ?? 1;
    for (let v = 0; v < m.P.length / 3; v++)
      V.push(
        m.P[v * 3] * S,
        m.P[v * 3 + 1] * S,
        m.P[v * 3 + 2] * S,
        m.N[v * 3],
        m.N[v * 3 + 1],
        m.N[v * 3 + 2],
        m.U[v * 2],
        m.U[v * 2 + 1],
        code,
        0,
      );
    for (const i of m.idx) I.push(i + base);
  }
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < V.length; i += VS)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], V[i + k]);
      hi[k] = Math.max(hi[k], V[i + k]);
    }
  const c = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  for (let i = 0; i < V.length; i += VS) for (let k = 0; k < 3; k++) V[i + k] -= c[k];
  return {
    V: Float32Array.from(V),
    I: Uint32Array.from(I),
    half: [0, 1, 2].map((k) => (hi[k] - lo[k]) / 2),
    center: c,
  };
}

function simplify(V, I, target) {
  const n = V.length / VS,
    P = new Float32Array(n * 3),
    A = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) {
    P.set(V.subarray(i * VS, i * VS + 3), i * 3);
    A.set(V.subarray(i * VS + 3, i * VS + 8), i * 5);
  }
  let idx = I;
  if (idx.length / 3 > target)
    idx = MeshoptSimplifier.simplifyWithAttributes(
      I,
      P,
      3,
      A,
      5,
      [0.25, 0.25, 0.25, 0.6, 0.6],
      null,
      target * 3,
      0.05,
      [],
    )[0];
  if (idx.length / 3 > target * 1.25) idx = MeshoptSimplifier.simplify(idx, P, 3, target * 3, 0.1, [])[0];
  return idx;
}

/** Dedupe a triangle list to vertex + index buffers. */
function index(tris) {
  const map = new Map(),
    V = [],
    I = [];
  for (const t of tris) {
    const ids = t.map((v) => {
      const k = Array.from(v, (x, i) =>
        i < 3 ? Math.round(x * 2e4) : i < 6 ? Math.round(x * 100) : i < 8 ? Math.round(x * 8192) : x,
      ).join();
      let i = map.get(k);
      if (i === undefined) {
        i = V.length / VS;
        map.set(k, i);
        V.push(...v);
      }
      return i;
    });
    if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) I.push(...ids);
  }
  return { V, I };
}

const DIRS = Array.from({ length: 34 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 34,
    r = Math.sqrt(1 - y * y),
    a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
function hull(V) {
  const s = new Set();
  for (const d of DIRS) {
    let b = -1e9,
      bi = 0;
    for (let i = 0; i < V.length; i += VS) {
      const x = V[i] * d[0] + V[i + 1] * d[1] + V[i + 2] * d[2];
      if (x > b) {
        b = x;
        bi = i;
      }
    }
    s.add(bi);
  }
  return [...s].flatMap((i) => [V[i], V[i + 1], V[i + 2]]);
}
function volume(tris) {
  let v = 0,
    c = [0, 0, 0];
  for (const [a, b, d] of tris) {
    const w =
      (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])) /
      6;
    v += w;
    for (let k = 0; k < 3; k++) c[k] += (w * (a[k] + b[k] + d[k])) / 4;
  }
  return [Math.abs(v), c.map((x) => x / (v || 1))];
}

// Output buffers. vertex: i16x3 pos (mm/2) + i16 layer | i8x3 normal + i8 interior | u16x2 uv (0..8 -> 0..65535)
const verts = [],
  inds = [],
  hulls = [],
  meta = [];
function push(V, I) {
  const m = { v0: verts.length / 16, vc: V.length / VS, i0: inds.length, ic: I.length };
  const b = Buffer.alloc((V.length / VS) * 16);
  for (let i = 0, o = 0; i < V.length; i += VS, o += 16) {
    for (let k = 0; k < 3; k++)
      b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(V[i + k] * 10000))), o + k * 2);
    b.writeInt16LE(V[i + 8], o + 6);
    const l = Math.hypot(V[i + 3], V[i + 4], V[i + 5]) || 1;
    for (let k = 0; k < 3; k++) b.writeInt8(Math.round((V[i + 3 + k] / l) * 127), o + 8 + k);
    b.writeInt8(V[i + 9] ? 127 : 0, o + 11);
    const w = (x) => Math.round((((x % 8) + 8) % 8) * 8191);
    b.writeUInt16LE(w(V[i + 6]), o + 12);
    b.writeUInt16LE(w(V[i + 7]), o + 14);
  }
  for (const x of b) verts.push(x);
  for (const x of I) inds.push(x);
  return m;
}
/**
 * Coarser index lists over the same vertices, each with the distance in metres by which its
 * surface may differ from the full mesh. The renderer picks one by that error on screen.
 */
function lods(V, I, shares) {
  const n = V.length / VS,
    P = new Float32Array(n * 3),
    A = new Float32Array(n * 5),
    out = [];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) P[i * 3 + k] = V[i * VS + k];
    for (let k = 0; k < 5; k++) A[i * 5 + k] = V[i * VS + 3 + k];
  }
  const scale = MeshoptSimplifier.getScale(P, 3);
  let last = I.length;
  for (const share of shares) {
    const want = Math.max(40, Math.round((I.length * share) / 3)) * 3;
    const [idx] = MeshoptSimplifier.simplifyWithAttributes(
      Uint32Array.from(I),
      P,
      3,
      A,
      5,
      [0.05, 0.05, 0.05, 0.3, 0.3],
      null,
      want,
      0.08,
      ['Permissive'],
    );
    if (idx.length > last * 0.72 || idx.length < 12) continue;
    last = idx.length;
    // Shape error alone decides when a mesh is good enough.
    const err = MeshoptSimplifier.simplify(Uint32Array.from(I), P, 3, idx.length, 1, ['Permissive'])[1] * scale;
    out.push({ i0: inds.length, ic: idx.length, err: +Math.max(err * 1.3, 0.0004).toPrecision(3) });
    for (const x of idx) inds.push(x);
  }
  return out;
}
/** Shift each triangle's uvs into 0..8 consistently so quantisation never wraps inside a triangle. */
function normUV(V, I) {
  let u0 = 1e9,
    v0 = 1e9;
  for (let i = 0; i < V.length; i += VS) {
    u0 = Math.min(u0, V[i + 6]);
    v0 = Math.min(v0, V[i + 7]);
  }
  const su = Math.floor(u0),
    sv = Math.floor(v0);
  for (let i = 0; i < V.length; i += VS) {
    V[i + 6] -= su;
    V[i + 7] -= sv;
  }
}

for (const raw of PROPS) {
  const prop = { stretch: [1, 1, 1], ...raw };
  const g = await readGltf(await fetchModel(prop.src));
  const { V, I, half, center } = gather(prop, g);
  const idx = simplify(V, I, prop.tris);
  const tris = [];
  for (let i = 0; i < idx.length; i += 3)
    tris.push([0, 1, 2].map((k) => Array.from(V.subarray(idx[i + k] * VS, idx[i + k] * VS + VS))));
  // Leaves are seen from both sides.
  if (prop.both)
    for (const t of [...tris]) tris.push([t[2], t[1], t[0]].map((v) => v.map((x, i) => (i > 2 && i < 6 ? -x : x))));
  const whole = index(tris);
  normUV(whole.V);
  const [vol] = prop.both ? [half[0] * half[1] * half[2] * 1.5] : volume(tris);
  const rec = {
    id: prop.id,
    half: half.map((x) => +x.toFixed(4)),
    ground: +(center[1] - half[1]).toFixed(4),
    mat: prop.mat,
    density: prop.density,
    collider: prop.collider,
    boxes: prop.boxes,
    cut: prop.cut && true,
    volume: +vol.toPrecision(4),
    whole: { ...push(whole.V, whole.I), lods: lods(whole.V, whole.I, [0.3, 0.08]) },
    hull: [hulls.length / 3],
    pieces: [],
  };
  const h = hull(whole.V);
  hulls.push(...h);
  rec.hull.push(h.length / 3);
  if (prop.cells) {
    const [code, scale] = baseCode(prop.inner);
    const cap = (v, t, b) => [
      (v[0] * t[0] + v[1] * t[1] + v[2] * t[2]) / scale + 2,
      (v[0] * b[0] + v[1] * b[1] + v[2] * b[2]) / scale + 2,
      code,
    ];
    let seed = 7;
    for (const c of prop.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const pts = seeds(
      half.map((x) => -x),
      half,
      prop.cells,
      prop.stretch,
      seed,
      prop.shell,
    );
    const sh = shells(Float32Array.from(whole.V), whole.I);
    for (const t of fracture(sh, pts, prop.stretch, cap)) {
      const p = index(t);
      if (p.I.length < 12) continue;
      const lo = [1e9, 1e9, 1e9],
        hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < p.V.length; i += VS)
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], p.V[i + k]);
          hi[k] = Math.max(hi[k], p.V[i + k]);
        }
      const c = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2),
        hf = [0, 1, 2].map((k) => (hi[k] - lo[k]) / 2);
      if (Math.max(...hf) < 0.012) continue;
      for (let i = 0; i < p.V.length; i += VS) for (let k = 0; k < 3; k++) p.V[i + k] -= c[k];
      normUV(p.V);
      const ph = hull(p.V),
        h0 = hulls.length / 3;
      hulls.push(...ph);
      rec.pieces.push({
        ...push(p.V, p.I),
        lods: p.I.length > 450 ? lods(p.V, p.I, [0.25]) : [],
        c: c.map((x) => +x.toFixed(4)),
        half: hf.map((x) => +x.toFixed(4)),
        vol: +volume(t)[0].toPrecision(3),
        hull: [h0, ph.length / 3],
      });
    }
  }
  meta.push(rec);
  console.log(
    prop.id.padEnd(14),
    'tris',
    whole.I.length / 3,
    'verts',
    whole.V.length / VS,
    'lods',
    rec.whole.lods.map((l) => `${l.ic / 3}@${(l.err * 1000).toFixed(1)}mm`).join(' '),
    'pieces',
    rec.pieces.length,
    'piece tris',
    rec.pieces.reduce((a, p) => a + p.ic / 3, 0),
    'size',
    half.map((x) => (x * 2).toFixed(2)).join('x'),
    'vol',
    rec.volume,
    'ground',
    rec.ground,
  );
}

const vb = Buffer.from(verts),
  ib = Buffer.from(Uint16Array.from(inds).buffer),
  hb = Buffer.from(Float32Array.from(hulls).buffer);
if (inds.some((i) => i > 65535)) throw new Error('index overflow');
await writeFile(
  join(PUBLIC, modern ? 'penthouse' : '', 'props.bin'),
  Buffer.concat([
    Buffer.from(Uint32Array.of(vb.length, ib.length, hb.length, 0).buffer),
    vb,
    Buffer.concat([ib, Buffer.alloc((4 - (ib.length % 4)) % 4)]),
    hb,
  ]),
);
await writeFile(
  new URL(`../../src/shared/props${modern ? '-penthouse' : ''}.json`, import.meta.url),
  JSON.stringify({ hero, detail, ...(modern && { cut: cuts }), props: meta }) + '\n',
);
console.log(
  'props.bin',
  ((vb.length + ib.length + hb.length) / 1024) | 0,
  'KB; layers',
  hero.length,
  'hero',
  detail.length,
  'detail',
);
if (!process.argv.includes('--geometry')) for (const j of texJobs.values()) await bakeTexture(j);
