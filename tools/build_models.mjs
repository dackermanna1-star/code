// Decimates CC0 plant and deadwood scans into LOD chains and packs them into one quantised binary.
// usage: node build_models.mjs <raw dir> <out dir>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as S, MeshoptEncoder as E } from 'meshoptimizer';
import fs from 'fs';
const [, , RAW, OUT] = process.argv;
await S.ready; await E.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

// name: [model, [node name suffixes merged into one plant], foliage/wood layer(s), LOD triangle budgets]
const L = (m, n, layer, lods, o = {}) => ({ m, n, layer, lods, ...o });
const LIST = {
  anthurium_a: L('anthurium_botany_01', ['01_a'], [0], [3600, 1000, 260]), anthurium_b: L('anthurium_botany_01', ['01_b'], [0], [3600, 1000, 260]), anthurium_c: L('anthurium_botany_01', ['01_c'], [0], [2600, 800, 220]),
  calathea_a: L('calathea_orbifolia_01', ['01_a'], [1], [3600, 1100, 300]), calathea_b: L('calathea_orbifolia_01', ['01_b'], [1], [2600, 800, 240]), calathea_c: L('calathea_orbifolia_01', ['01_c'], [1], [2600, 800, 240]),
  fern_a: L('fern_02', ['02_b'], [2], [2400, 900, 300]), fern_b: L('fern_02', ['02_c'], [2], [2300, 900, 300]), fern_c: L('fern_02', ['02_a'], [2], [800, 400, 200]),
  pachira_a: L('pachira_aquatica_01', ['leaves_d', 'bark_d'], [3, 15], [6500, 2000, 480]), pachira_b: L('pachira_aquatica_01', ['leaves_c', 'bark_c'], [3, 15], [5200, 1600, 400]), pachira_c: L('pachira_aquatica_01', ['leaves_b', 'bark_b'], [3, 15], [2800, 900, 260]),
  caladium: L('potted_plant_02', ['02_leaves'], [4], [5200, 1500, 360]),
  broadweed_a: L('weed_plant_02', ['02_a_LOD0'], [5], [2200, 700, 180]), broadweed_b: L('weed_plant_02', ['02_b_LOD0'], [5], [1800, 600, 160]),
  herb_a: L('nettle_plant', ['tall_a_LOD0'], [6], [3600, 1100, 260]), herb_b: L('nettle_plant', ['tall_b_LOD0'], [6], [3800, 1100, 260]), herb_c: L('nettle_plant', ['medium_a_LOD0'], [6], [2600, 800, 220]),
  sorrel: L('shrub_sorrel_01', ['01_b', '01_a', '01_c', '01_d', '01_e', '01_f'], [7], [2400, 900, 260], { spread: .045 }),
  log_a: L('dead_tree_trunk', [''], [6], [4200, 900, 220], { wood: 1 }), log_b: L('dead_tree_trunk_02', [''], [7], [5200, 1200, 260], { wood: 1 }),
  stick_a: L('dry_branches_medium_01', ['01_a'], [8], [1000, 260, 80], { wood: 1 }), stick_b: L('dry_branches_medium_01', ['01_b'], [8], [900, 220, 70], { wood: 1 }), stick_c: L('dry_branches_medium_01', ['01_c'], [8], [800, 200, 60], { wood: 1 }),
  stump: L('tree_stump_01', [''], [9], [3600, 900, 240], { wood: 1 }),
};
const docs = {}, chunks = [], index = {}; let off = 0;
const push = ta => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const o = off; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return o; };

for (const [name, d] of Object.entries(LIST)) {
  const doc = docs[d.m] ??= await io.read(`${RAW}/ph/${d.m}/${d.m}.gltf`);
  const P = [], N = [], U = [], Y = [], I = []; let k = 0;
  for (const suf of d.n) {
    const node = doc.getRoot().listNodes().find(n => n.getMesh() && n.getName().endsWith(suf)); if (!node) throw Error(name + ' ' + suf);
    const a = k * 2.4, r = (d.spread || 0) * Math.sqrt(k), ox = Math.cos(a) * r, oz = Math.sin(a) * r;
    for (const p of node.getMesh().listPrimitives()) {
      const base = P.length / 3, pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray(), uvA = p.getAttribute('TEXCOORD_0'), idx = p.getIndices().getArray();
      for (let i = 0; i < pos.length; i += 3) { P.push(pos[i] + ox, pos[i + 1], pos[i + 2] + oz); N.push(nor[i], nor[i + 1], nor[i + 2]); Y.push(d.layer[Math.min(k, d.layer.length - 1)]); const e = uvA.getElement(i / 3, []); U.push(e[0], e[1]); }
      for (const i of idx) I.push(i + base);
    }
    k++;
  }
  const pos = new Float32Array(P), all = new Uint32Array(I), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  let uMin = 1e9, uMax = -1e9; for (const u of U) { uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); }
  // attributes guide the collapse so leaf normals and UV seams survive
  const attr = new Float32Array(P.length / 3 * 5); for (let i = 0; i < P.length / 3; i++) { attr.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5); }
  const lods = [];
  for (const [li, t] of d.lods.entries()) {
    let ix = all;
    if (ix.length / 3 > t) { ix = S.simplifyWithAttributes(all, pos, 3, attr, 5, [.15, .15, .15, .6, .6], null, t * 3, 1, [])[0]; if (ix.length / 3 > t * 1.35) ix = S.simplifySloppy(all, pos, 3, null, t * 3, 1)[0]; }
    const out = new Uint32Array(ix), [remap, n] = E.reorderMesh(out, true, true); /* reorders out in place */ const src = new Uint32Array(n); remap.forEach((v, i) => { if (v !== 0xffffffff) src[v] = i; });
    for (const i of out) if (i >= n) throw Error(name + ': bad remap');
    const q = new Int16Array(n * 4), nn = new Int8Array(n * 4), uv = new Uint16Array(n * 2);
    for (let v = 0; v < n; v++) { const s = src[v];
      for (let c = 0; c < 3; c++) { q[v * 4 + c] = Math.round(((pos[s * 3 + c] - lo[c]) / (hi[c] - lo[c] || 1) * 2 - 1) * 32767); nn[v * 4 + c] = Math.round(Math.max(-1, Math.min(1, N[s * 3 + c])) * 127); }
      nn[v * 4 + 3] = Y[s]; uv[v * 2] = Math.round((U[s * 2] - uMin) / (uMax - uMin) * 65535); uv[v * 2 + 1] = Math.round((U[s * 2 + 1] - uMin) / (uMax - uMin) * 65535); }
    const i16 = n < 65536; lods.push({ tris: ix.length / 3, verts: n, pos: push(q), nor: push(nn), uv: push(uv), idx: push(i16 ? new Uint16Array(out) : out), i16 });
  }
  index[name] = { lo, hi, uv: [uMin, uMax], wood: d.wood || 0, lods };
  console.log(name, all.length / 3, '->', lods.map(l => l.tris).join(' / '), 'uv', uMin.toFixed(2), uMax.toFixed(2));
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/scans.txt`, Buffer.concat(chunks).toString('base64'));      // text, because some hosts refuse unknown binaries
 fs.writeFileSync(`${OUT}/scans.json`, JSON.stringify(index));
console.log((off / 1e6).toFixed(2), 'MB');
