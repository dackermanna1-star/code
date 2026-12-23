// Small glTF reader for the offline tools: returns triangle meshes in metres with
// node transforms applied, one entry per (node, primitive).
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { cached, files } from './polyhaven.mjs';

const COMP = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Download a model (gltf + buffers + textures) and return the local gltf path. */
export async function fetchModel(id, res = '1k') {
  const f = await files(id);
  const g = f.gltf[res].gltf;
  const base = `models/${id}_${res}`;
  const path = await cached(g.url, `${base}/${id}.gltf`);
  await Promise.all(Object.entries(g.include).map(([rel, e]) => cached(e.url, `${base}/${rel}`)));
  return path;
}

const mul = (a, b) => {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
};
function local(n) {
  if (n.matrix) return Float64Array.from(n.matrix);
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1],
    [sx, sy, sz] = n.scale ?? [1, 1, 1],
    t = n.translation ?? [0, 0, 0];
  return Float64Array.of(
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + z * w) * sx,
    2 * (x * z - y * w) * sx,
    0,
    2 * (x * y - z * w) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + x * w) * sy,
    0,
    2 * (x * z + y * w) * sz,
    2 * (y * z - x * w) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    t[0],
    t[1],
    t[2],
    1,
  );
}

export async function readGltf(path) {
  const g = JSON.parse(await readFile(path, 'utf8'));
  const dir = dirname(path);
  const bufs = await Promise.all(g.buffers.map((b) => readFile(join(dir, decodeURIComponent(b.uri)))));
  const acc = (i) => {
    const a = g.accessors[i],
      v = g.bufferViews[a.bufferView],
      T = COMP[a.componentType],
      n = NUM[a.type];
    const stride = v.byteStride ?? n * T.BYTES_PER_ELEMENT,
      out = new (T === Float32Array || a.normalized ? Float32Array : Uint32Array)(a.count * n);
    const b = bufs[v.buffer],
      dv = new DataView(b.buffer, b.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0));
    const s = T.BYTES_PER_ELEMENT;
    const rd = {
      5120: 'getInt8',
      5121: 'getUint8',
      5122: 'getInt16',
      5123: 'getUint16',
      5125: 'getUint32',
      5126: 'getFloat32',
    }[a.componentType];
    const k = a.normalized ? 1 / { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) out[e * n + c] = dv[rd](e * stride + c * s, true) * k;
    return out;
  };
  const tex = (t) => (t ? join(dir, decodeURIComponent(g.images[g.textures[t.index].source].uri)) : null);
  const materials = (g.materials ?? []).map((m) => ({
    name: m.name,
    diff: tex(m.pbrMetallicRoughness?.baseColorTexture),
    arm: tex(m.pbrMetallicRoughness?.metallicRoughnessTexture),
    nor: tex(m.normalTexture),
    color: m.pbrMetallicRoughness?.baseColorFactor,
    metal: m.pbrMetallicRoughness?.metallicFactor,
    rough: m.pbrMetallicRoughness?.roughnessFactor,
    alpha: m.alphaMode,
  }));
  const out = [];
  const walk = (i, m) => {
    const n = g.nodes[i],
      w = mul(m, local(n));
    if (n.mesh !== undefined)
      for (const p of g.meshes[n.mesh].primitives) {
        const P = acc(p.attributes.POSITION),
          N = acc(p.attributes.NORMAL),
          U =
            p.attributes.TEXCOORD_0 !== undefined ? acc(p.attributes.TEXCOORD_0) : new Float32Array((P.length / 3) * 2);
        const idx =
          p.indices !== undefined
            ? Uint32Array.from(acc(p.indices))
            : Uint32Array.from({ length: P.length / 3 }, (_, k) => k);
        for (let v = 0; v < P.length; v += 3) {
          const [x, y, z] = [P[v], P[v + 1], P[v + 2]],
            [a, b, c] = [N[v], N[v + 1], N[v + 2]];
          for (let r = 0; r < 3; r++) {
            P[v + r] = w[r] * x + w[4 + r] * y + w[8 + r] * z + w[12 + r];
            N[v + r] = w[r] * a + w[4 + r] * b + w[8 + r] * c;
          }
          const l = Math.hypot(N[v], N[v + 1], N[v + 2]) || 1;
          N[v] /= l;
          N[v + 1] /= l;
          N[v + 2] /= l;
        }
        out.push({ node: n.name, mesh: g.meshes[n.mesh].name, material: p.material ?? 0, P, N, U, idx });
      }
    for (const c of n.children ?? []) walk(c, w);
  };
  const I = Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  for (const r of g.scenes[g.scene ?? 0].nodes) walk(r, I);
  return { meshes: out, materials };
}
