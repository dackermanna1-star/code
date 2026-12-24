import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'meshopt'; import { unpack } from './her.js';
const A = new URL('../assets/', import.meta.url).href;
export function decode(g, geo) {   // one mesh out of a pack
  const b = new THREE.BufferGeometry(), dec = ([o, l, sz]) => { const n = Math.ceil(g.n * sz / 4) * 4, t = new Uint8Array(n); MeshoptDecoder.decodeVertexBuffer(t, g.n, sz, new Uint8Array(geo, o, l)); return t.buffer; };
  const idx = new Uint8Array(g.idx[2] * 4); MeshoptDecoder.decodeIndexBuffer(idx, g.idx[2], 4, new Uint8Array(geo, g.idx[0], g.idx[1])); let I = new Uint32Array(idx.buffer); if (g.n < 65535) I = new Uint16Array(I); b.setIndex(new THREE.BufferAttribute(I, 1)); let L = null; if (g.lod) { const t = new Uint8Array(g.lod[2] * 4); MeshoptDecoder.decodeIndexBuffer(t, g.lod[2], 4, new Uint8Array(geo, g.lod[0], g.lod[1])); L = new Uint32Array(t.buffer); if (g.n < 65535) L = new Uint16Array(L); }
  b.setAttribute('pos', new THREE.BufferAttribute(new Uint16Array(dec(g.st.pos)), 4)); b.setAttribute('nrm', new THREE.BufferAttribute(new Int16Array(dec(g.st.nrm)), 2, true)); b.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(dec(g.st.uv)), 2, true));
  const two = (s, a, c) => { const i = new THREE.InterleavedBuffer(new Uint8Array(dec(g.st[s])), 8); b.setAttribute(a, new THREE.InterleavedBufferAttribute(i, 4, 0, true)); b.setAttribute(c, new THREE.InterleavedBufferAttribute(i, 4, 4, true)); }; two('aux', 'aux0', 'aux1'); if (g.st.lit) two('lit', 'lit0', 'lit1'); if (g.st.df1) b.setAttribute('df1', new THREE.BufferAttribute(new Uint8Array(dec(g.st.df1)), 4, true)); if (g.st.dl) b.setAttribute('dl', new THREE.BufferAttribute(new Int8Array(dec(g.st.dl)), 4, true));
  if (g.st.tl) b.setAttribute('tl', new THREE.BufferAttribute(new Uint16Array(dec(g.st.tl)), 4)); return bound({ ...g, st: null, geo: b, thin: L });
}
function bound(g) { const b = g.geo, P = b.attributes.pos.array, I = b.index.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let j = 0; j < I.length; j++) for (let k = 0, i = I[j] * 4; k < 3; k++) { const x = P[i + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } const f = (v, k) => v * g.s / 65535 + g.lo[k]; b.boundingBox = new THREE.Box3(new THREE.Vector3(...lo.map(f)), new THREE.Vector3(...hi.map(f))); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return g; }
// the entrance door was modelled as part of its wall: take leaf, plate, bar and the links that hang on it out, so that it can swing
function cutDoor(geos, [x0, x1, h]) {
  for (const g of [...geos]) {
    if (!/^(page0|props)\.front(\.st)?$/.test(g.name)) continue; const leaf = g.name[1] === 'a', P = g.geo.attributes.pos.array, I = g.geo.index.array, s = g.s / 65535, n = P.length / 4, at = (v, k) => P[v * 4 + k] * s + g.lo[k], up = new Int32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    if (!leaf) { const key = new Map(); for (let v = 0; v < n; v++) { if (at(v, 1) > .16) continue; const k = P[v * 4] + '_' + P[v * 4 + 1] + '_' + P[v * 4 + 2], o = key.get(k); if (o === undefined) key.set(k, v); else up[root(v)] = root(o); } for (let i = 0; i < I.length; i += 3) { const a = root(I[i]); up[root(I[i + 1])] = a; up[root(I[i + 2])] = a; } }
    const box = new Map(); if (!leaf) for (let i = 0; i < I.length; i++) { const v = I[i], r = root(v); let b = box.get(r); if (!b) box.set(r, b = [9, -9, 9, -9, 9, -9]); for (let k = 0; k < 3; k++) { const x = at(v, k); if (x < b[k * 2]) b[k * 2] = x; if (x > b[k * 2 + 1]) b[k * 2 + 1] = x; } }
    const on = i => { if (leaf) return [0, 1, 2].every(k => { const v = I[i + k], x = at(v, 0), y = at(v, 1), z = at(v, 2); return y > -.03 && y < .04 && x > x0 - .006 && x < x1 + .006 && z < h + .006; }); const b = box.get(root(I[i])); return b[0] > x0 - .004 && b[1] < x1 + .034 && b[3] < .13 && b[2] > -.06 && b[5] < h && (b[0] + b[1]) / 2 < x1 - .004; };
    const A = [], B = []; for (let i = 0; i < I.length; i += 3) (on(i) ? B : A).push(I[i], I[i + 1], I[i + 2]); if (!B.length) continue; const T = I.constructor, geo = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.geo.attributes)) geo.setAttribute(k, a); geo.setIndex(new THREE.BufferAttribute(new T(B), 1)); g.geo.setIndex(new THREE.BufferAttribute(new T(A), 1)); bound(g);
    geos.push(bound({ ...g, geo, name: 'ed', door: 'ed', kind: leaf ? 'door' : 'dyn', info: { p: [.765, -.022, 0], still: 1 } }));
  }
}
export function ktxLoader(renderer) { return new KTX2Loader().setTranscoderPath(new URL('../vendor/basis/', import.meta.url).href).setWorkerLimit(Math.min(4, navigator.hardwareConcurrency || 2)).detectSupport(renderer); }
export async function need(f) { let r; for (let i = 0; i < 3; i++) { try { r = await fetch(A + f); if (r.ok) return r; } catch (e) { r = e; } await new Promise(s => setTimeout(s, 400 * (i + 1))); } throw new Error(r?.status === 415 || r?.status === 403 ? 'this link is not allowed to load its texture files. Open it from the owner\'s account, or run it from the repository.' : 'could not load ' + f); }
// once a picture is on the graphics card its copy in main memory is dead weight: some 600 MB of it all told
export const shed = t => { t.onUpdate = () => { t.onUpdate = null; for (const m of t.mipmaps) m.data = null; t.image?.close?.(); }; return t; };
export async function image(f) { const im = await createImageBitmap(await (await need(f)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return shed(t); }
export async function loadAll(renderer, onProgress) {
  const files = ['paint0', 'paint1', 'paint2', 'paint3', 'grime0', 'grime1', 'grime2', 'grime3', 'base_c', 'base_n', 'det0', 'det1', 'floor', 'tex_c', 'tex_n', 'lab', 'gprops', 'her_skin', 'her_hair', 'her_det'];
  let done = 0; const total = files.length + 14, tick = x => { onProgress(++done / total); return x; };
  const ktx = ktxLoader(renderer);
  const tex = {}, aniso = renderer.capabilities.getMaxAnisotropy();
  const jobs = files.map(async f => { const b = await (await need(f + '.ktx2')).arrayBuffer(); const t = await new Promise((ok, no) => ktx.parse(b, ok, no)); const wrap = /^(base|det|her_det)/.test(f) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapS = t.wrapT = wrap; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(aniso, /^(paint|floor|grime|her_)/.test(f) ? 8 : 4); t.needsUpdate = true; tex[f] = shed(t); tick(); });
  for (let p = 0; p < 5; p++) for (let g = 0; g < 2; g++) jobs.push((async () => {
    tex[`lm${p}${g}`] = await image(`lm${p}${g}.webp`); tick();
  })());
  let man, geo, vol, her; jobs.push((async () => { const [m, b] = await Promise.all([need('her.json').then(r => r.json()), need('her.bin').then(r => r.arrayBuffer())]); await MeshoptDecoder.ready; her = unpack(m, b); tick(); })(), (async () => { man = await (await need('scene.json')).json(); tick(); })(), (async () => { geo = await (await need('geo.bin')).arrayBuffer(); tick(); })(), (async () => { vol = await (await need('vol.bin')).arrayBuffer(); tick(); })(), MeshoptDecoder.ready);
  await Promise.all(jobs); ktx.dispose();
  const [gx, gy, gz] = man.vol.g; const v = new THREE.Data3DTexture(new Uint16Array(vol), gx, gy, gz * 12); v.format = THREE.RGBAFormat; v.type = THREE.HalfFloatType; v.minFilter = v.magFilter = THREE.LinearFilter; v.unpackAlignment = 1; v.needsUpdate = true; tex.vol = v;
  const half = new Uint16Array(vol); const h2f = h => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24; };
  // cpu copy of the light volume, for eye adaptation
  const lightAt = (p, fl) => { const q = [0, 1, 2].map(i => Math.max(0, Math.min(man.vol.g[i] - 1, Math.round((p[i] - man.vol.lo[i]) / (man.vol.hi[i] - man.vol.lo[i]) * (man.vol.g[i] - 1))))); let s = 0; for (let g = 0; g < 2; g++) for (let f = 0; f < 6; f++) s += h2f(half[(((g * 60 + f * gz + q[2]) * gy + q[1]) * gx + q[0]) * 4 + 1]) * (g ? fl : 1); return s / 6; };
  const geos = man.geo.map(g => decode(g, geo)); cutDoor(geos, man.room.entr);
  return { man, tex, geos, lightAt, her };
}
