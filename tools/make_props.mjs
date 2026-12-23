// Prop pipeline: scanned CC0 models (Poly Haven glTF) -> one compact props.glb, two small WebP sheets per
// prop and a table of collision boxes. Usage: node make_props.mjs <models dir> <out dir> [names...]
// Needs @gltf-transform/{core,functions,extensions}, meshoptimizer and sharp next to it.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { flatten, join, weld, simplify, dedup, prune, transformMesh, meshopt, dequantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
import { PROPS } from './props_table.mjs';
const [SRC, OUT, ...only] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(path.join(OUT, 'prop'), { recursive: true });
const raw = async (tex, S, linear) => { if (!tex) return null; let im = sharp(Buffer.from(tex.getImage())).removeAlpha().toColourspace(linear ? 'srgb' : 'srgb').resize(S, S, { kernel: 'lanczos3', fit: 'fill' }); const { data, info } = await im.raw().toBuffer({ resolveWithObject: true }); return { d: data, c: info.channels }; };

// surface voxels -> filled -> greedy boxes
function boxes(pos, idx, bounds, want) {
  const size = bounds.max.map((x, i) => x - bounds.min[i]); let best = null;
  for (const div of [18, 14, 11, 9, 7, 5, 4, 3, 2, 1]) {
    const c = Math.max(0.02, Math.max(...size) / div), n = size.map((s) => Math.max(1, Math.round(s / c))), h = size.map((s, i) => s / n[i]); const g = new Uint8Array(n[0] * n[1] * n[2]), at = (x, y, z) => (z * n[1] + y) * n[0] + x;
    for (let t = 0; t < idx.length; t += 3) { const p = [0, 1, 2].map((k) => [0, 1, 2].map((a) => (pos[idx[t + k] * 3 + a] - bounds.min[a]) / h[a])); const L = Math.max(...[0, 1, 2].map((a) => Math.max(Math.abs(p[1][a] - p[0][a]), Math.abs(p[2][a] - p[0][a]), Math.abs(p[2][a] - p[1][a])))); const m = Math.min(60, Math.max(1, Math.ceil(L * 2.2))); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v; const q = [0, 1, 2].map((a) => Math.min(n[a] - 1, Math.max(0, Math.floor(p[0][a] * w + p[1][a] * u + p[2][a] * v)))); g[at(...q)] = 1; } }
    // flood from outside, everything unreached is inside
    const out = new Uint8Array(g.length), st = []; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) if ((!x || !y || !z || x === n[0] - 1 || y === n[1] - 1 || z === n[2] - 1) && !g[at(x, y, z)] && !out[at(x, y, z)]) { out[at(x, y, z)] = 1; st.push([x, y, z]); }
    while (st.length) { const [x, y, z] = st.pop(); for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + a, Y = y + b, Z = z + d; if (X < 0 || Y < 0 || Z < 0 || X >= n[0] || Y >= n[1] || Z >= n[2]) continue; const q = at(X, Y, Z); if (!g[q] && !out[q]) { out[q] = 1; st.push([X, Y, Z]); } } }
    const s = new Uint8Array(g.length); for (let i = 0; i < s.length; i++) s[i] = out[i] ? 0 : 1; const B = [];
    for (;;) { let top = null; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) { if (!s[at(x, y, z)]) continue; let X = x; while (X + 1 < n[0] && s[at(X + 1, y, z)]) X++; let Y = y; ly: while (Y + 1 < n[1]) { for (let a = x; a <= X; a++) if (!s[at(a, Y + 1, z)]) break ly; Y++; } let Z = z; lz: while (Z + 1 < n[2]) { for (let b = y; b <= Y; b++) for (let a = x; a <= X; a++) if (!s[at(a, b, Z + 1)]) break lz; Z++; } const v = (X - x + 1) * (Y - y + 1) * (Z - z + 1); if (!top || v > top[0]) top = [v, x, y, z, X, Y, Z]; }
      if (!top) break; const [, x, y, z, X, Y, Z] = top; for (let a = x; a <= X; a++) for (let b = y; b <= Y; b++) for (let d = z; d <= Z; d++) s[at(a, b, d)] = 0; B.push([x * h[0], y * h[1], z * h[2], (X + 1) * h[0], (Y + 1) * h[1], (Z + 1) * h[2]].map((v2, i) => +(v2 + bounds.min[i % 3]).toFixed(3))); if (B.length > want) break; }
    best = B; if (B.length <= want) break;
  }
  return best;
}

const outDoc = new Document(); const scene = outDoc.createScene(); const buf = outDoc.createBuffer(); const table = {}; let total = 0;
for (const [name, def] of Object.entries(PROPS)) {
  if (only.length && !only.includes(name)) continue; const f = path.join(SRC, def.src, def.src + '.gltf'); if (!fs.existsSync(f)) { console.log('MISSING', name, def.src); continue; }
  const doc = await io().read(f); const root = doc.getRoot();
  if (def.nodes) for (const n of root.listNodes()) if (n.getMesh() && !def.nodes.test(n.getName())) n.dispose(); if (def.drop) for (const m of root.listMeshes()) for (const p of m.listPrimitives()) if (p.getMaterial() && def.drop.test(p.getMaterial().getName())) p.dispose();
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(s)) p.setAttribute(s, null); if (p.getMaterial() && /glass/i.test(p.getMaterial().getName()) && !def.glass) p.dispose(); }
  await doc.transform(dequantize(), flatten(), join({ keepNamed: false, keepMeshes: false }), weld(), prune({ keepAttributes: true }));
  // collect one geometry per material
  const groups = new Map(); let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const n of root.listNodes()) { const me = n.getMesh(); if (!me) continue; const M = n.getWorldMatrix(); for (const p of me.listPrimitives()) { const P = p.getAttribute('POSITION').getArray(), N = p.getAttribute('NORMAL').getArray(), U = p.getAttribute('TEXCOORD_0') ? p.getAttribute('TEXCOORD_0').getArray() : new Float32Array(P.length / 3 * 2), I = p.getIndices().getArray(), mat = p.getMaterial(); const k = mat ? mat.getName() : '-'; if (!groups.has(k)) groups.set(k, { mat, pos: [], nor: [], uv: [], idx: [] }); const g = groups.get(k), base = g.pos.length / 3; const s = def.scale || 1, yaw = (def.yaw || 0) * Math.PI / 180, cy = Math.cos(yaw), sy = Math.sin(yaw); const rx = (def.pitch || 0) * Math.PI / 180, cx = Math.cos(rx), sx = Math.sin(rx);
    const xf = (x, y, z, w) => { let a = M[0] * x + M[4] * y + M[8] * z + M[12] * w, b = M[1] * x + M[5] * y + M[9] * z + M[13] * w, c = M[2] * x + M[6] * y + M[10] * z + M[14] * w; [b, c] = [b * cx - c * sx, b * sx + c * cx]; return [a * cy + c * sy, b, -a * sy + c * cy]; };
    for (let i = 0; i < P.length; i += 3) { const v = xf(P[i], P[i + 1], P[i + 2], 1).map((q) => q * s), q = xf(N[i], N[i + 1], N[i + 2], 0), l = Math.hypot(...q) || 1; g.pos.push(...v); g.nor.push(q[0] / l, q[1] / l, q[2] / l); for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], v[a]); mx[a] = Math.max(mx[a], v[a]); } } for (const u of U) g.uv.push(u); for (const i of I) g.idx.push(i + base); } }
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, off = def.anchor === 'top' ? [cx, mx[1], cz] : def.anchor === 'back' ? [cx, (mn[1] + mx[1]) / 2, mn[2]] : [cx, mn[1], cz]; const all = { pos: [], idx: [] }; let tris0 = 0; for (const g of groups.values()) tris0 += g.idx.length / 3; const parts = []; let gi = 0;
  for (const [mname, g] of groups) {
    for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] -= off[0]; g.pos[i + 1] -= off[1]; g.pos[i + 2] -= off[2]; }
    let idx = new Uint32Array(g.idx); const pos = new Float32Array(g.pos), nor = new Float32Array(g.nor), uv = new Float32Array(g.uv); const target = Math.max(60, Math.round((def.tris || 3000) * (g.idx.length / 3) / tris0)) * 3;
    if (idx.length > target) { const attr = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) { attr[i * 5] = nor[i * 3]; attr[i * 5 + 1] = nor[i * 3 + 1]; attr[i * 5 + 2] = nor[i * 3 + 2]; attr[i * 5 + 3] = uv[i * 2]; attr[i * 5 + 4] = uv[i * 2 + 1]; } let [r] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.5, 0.5, 0.5, 0.6, 0.6], null, target, def.err || 0.03, []); if (r.length > target * 1.5) { // many split vertices: merge by position first, keep the nearest corner's normal and uv
        const key = new Map(), rep = new Uint32Array(pos.length / 3); for (let i = 0; i < rep.length; i++) { const k = `${Math.round(pos[i * 3] * 4000)},${Math.round(pos[i * 3 + 1] * 4000)},${Math.round(pos[i * 3 + 2] * 4000)},${Math.round(uv[i * 2] * 40)},${Math.round(uv[i * 2 + 1] * 40)}`; if (!key.has(k)) key.set(k, i); rep[i] = key.get(k); }
        const j = idx.map((i) => rep[i]), t2 = []; for (let i = 0; i < j.length; i += 3) if (j[i] !== j[i + 1] && j[i] !== j[i + 2] && j[i + 1] !== j[i + 2]) t2.push(j[i], j[i + 1], j[i + 2]); let q = new Uint32Array(t2); for (const e of [0.03, 0.08, 0.2, 0.5]) { [q] = MeshoptSimplifier.simplifyWithAttributes(q, pos, 3, attr, 5, [0.2, 0.2, 0.2, 0.3, 0.3], null, target, e, ['Prune']); if (q.length <= target * 1.3) break; } if (q.length > target * 1.6) { [q] = MeshoptSimplifier.simplifySloppy(q, pos, 3, null, target, 0.05); } if (q.length > 30) r = q; }
      idx = r; }
    // compact
    const map = new Int32Array(pos.length / 3).fill(-1); let n = 0; const I2 = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) map[v] = n++; I2[i] = map[v]; } const P2 = new Float32Array(n * 3), N2 = new Float32Array(n * 3), U2 = new Float32Array(n * 2); for (let v = 0; v < map.length; v++) if (map[v] >= 0) { P2.set(pos.subarray(v * 3, v * 3 + 3), map[v] * 3); N2.set(nor.subarray(v * 3, v * 3 + 3), map[v] * 3); U2.set(uv.subarray(v * 2, v * 2 + 2), map[v] * 2); }
    const base = all.pos.length / 3; for (const x of P2) all.pos.push(x); for (const i of I2) all.idx.push(i + base);
    const prim = outDoc.createPrimitive().setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(P2).setBuffer(buf)).setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(N2).setBuffer(buf)).setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(U2).setBuffer(buf)).setIndices(outDoc.createAccessor().setType('SCALAR').setArray(n > 65535 ? I2 : new Uint16Array(I2)).setBuffer(buf));
    const key = groups.size > 1 ? `${name}~${gi}` : name; scene.addChild(outDoc.createNode(key).setMesh(outDoc.createMesh(key).addPrimitive(prim)));
    const S = def.tex || 512, m = g.mat; const A = m && await raw(m.getBaseColorTexture(), S), N = m && await raw(m.getNormalTexture(), S, 1), R = m && await raw(m.getMetallicRoughnessTexture(), S, 1), O = m && await raw(m.getOcclusionTexture() || m.getMetallicRoughnessTexture(), S, 1); const bf = m ? m.getBaseColorFactor() : [1, 1, 1, 1], hasMR = !!(m && m.getMetallicRoughnessTexture()), mf = m ? m.getMetallicFactor() : 0, rf = m ? m.getRoughnessFactor() : 0.6;
    const alb = Buffer.alloc(S * S * 3), sheet = Buffer.alloc(S * 3 * S * 2); const enc = (x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));
    let sum = [0, 0, 0], mt = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; for (let c = 0; c < 3; c++) { const v = A ? A.d[i * A.c + c] : enc(bf[c]); alb[i * 3 + c] = v; sum[c] += (v / 255) ** 2.2; } const px = (qx, qy, v) => { sheet[(qy * S + y) * S * 3 + qx * S + x] = v; }; px(0, 0, N ? N.d[i * N.c] : 128); px(1, 0, N ? N.d[i * N.c + 1] : 128); px(2, 0, R ? Math.min(255, R.d[i * R.c + 1] * (hasMR ? 1 : rf)) : Math.round(rf * 255)); px(0, 1, O ? O.d[i * O.c] : 255); const me = R ? R.d[i * R.c + 2] * (hasMR ? mf : 1) : mf * 255; px(1, 1, me); mt += me; px(2, 1, 255); }
    const fa = path.join(OUT, 'prop', key.replace('~', '-') + '_a.webp'), fn = path.join(OUT, 'prop', key.replace('~', '-') + '_n.webp'); await sharp(alb, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: def.q || 76, effort: 6 }).toFile(fa); await sharp(sheet, { raw: { width: S * 3, height: S * 2, channels: 1 } }).webp({ quality: def.qn || 66, effort: 6 }).toFile(fn); const kb = (fs.statSync(fa).size + fs.statSync(fn).size) / 1024; total += kb;
    parts.push({ key, tris: I2.length / 3, col: sum.map((v) => +(v / S / S).toFixed(3)), metal: +(mt / S / S / 255).toFixed(2), kb: Math.round(kb), mat: mname }); gi++;
  }
  const bd = { min: [mn[0] - off[0], mn[1] - off[1], mn[2] - off[2]], max: [mx[0] - off[0], mx[1] - off[1], mx[2] - off[2]] }; const bx = boxes(all.pos, all.idx, bd, def.boxes || 8);
  table[name] = { parts: parts.map((p) => ({ key: p.key, col: p.col, metal: p.metal })), min: bd.min.map((x) => +x.toFixed(3)), max: bd.max.map((x) => +x.toFixed(3)), boxes: bx, ...(def.data || {}) };
  console.log(name.padEnd(16), 'tris', tris0 | 0, '->', parts.map((p) => p.tris | 0).join('+'), 'boxes', bx.length, 'kb', parts.map((p) => p.kb).join('+'), 'size', bd.max.map((x, i) => (x - bd.min[i]).toFixed(2)).join('x'), parts.length > 1 ? parts.map((p) => p.mat).join(',') : '');
}
outDoc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await outDoc.transform(dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io().write(path.join(OUT, 'props.glb'), outDoc); fs.writeFileSync(path.join(OUT, 'props.json'), JSON.stringify(table)); console.log('props.glb', (fs.statSync(path.join(OUT, 'props.glb')).size / 1024) | 0, 'KB, textures', total | 0, 'KB');
