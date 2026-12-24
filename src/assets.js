import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'meshopt'; import { unpack } from './her.js';
const A = new URL('../assets/', import.meta.url).href;
export async function loadAll(renderer, onProgress) {
  const files = ['paint0', 'paint1', 'paint2', 'paint3', 'grime0', 'grime1', 'grime2', 'grime3', 'base_c', 'base_n', 'det0', 'det1', 'floor', 'tex_c', 'tex_n', 'lab', 'gprops', 'her_skin', 'her_hair', 'her_det'];
  let done = 0; const total = files.length + 14, tick = x => { onProgress(++done / total); return x; };
  const need = async f => { let r; for (let i = 0; i < 3; i++) { try { r = await fetch(A + f); if (r.ok) return r; } catch (e) { r = e; } await new Promise(s => setTimeout(s, 400 * (i + 1))); } throw new Error(r?.status === 415 || r?.status === 403 ? 'this link is not allowed to load its texture files. Open it from the owner\'s account, or run it from the repository.' : 'could not load ' + f); };
  const ktx = new KTX2Loader().setTranscoderPath(new URL('../vendor/basis/', import.meta.url).href).setWorkerLimit(Math.min(4, navigator.hardwareConcurrency || 2)).detectSupport(renderer);
  const tex = {}, aniso = renderer.capabilities.getMaxAnisotropy();
  const jobs = files.map(async f => { const b = await (await need(f + '.ktx2')).arrayBuffer(); const t = await new Promise((ok, no) => ktx.parse(b, ok, no)); const wrap = /^(base|det|her_det)/.test(f) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapS = t.wrapT = wrap; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(aniso, /^(paint|floor|grime|her_)/.test(f) ? 8 : 4); t.needsUpdate = true; tex[f] = t; tick(); });
  for (let p = 0; p < 5; p++) for (let g = 0; g < 2; g++) jobs.push((async () => {
    const im = await createImageBitmap(await (await need(`lm${p}${g}.webp`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; tex[`lm${p}${g}`] = t; tick();
  })());
  let man, geo, vol, her; jobs.push((async () => { const [m, b] = await Promise.all([need('her.json').then(r => r.json()), need('her.bin').then(r => r.arrayBuffer())]); await MeshoptDecoder.ready; her = unpack(m, b); tick(); })(), (async () => { man = await (await need('scene.json')).json(); tick(); })(), (async () => { geo = await (await need('geo.bin')).arrayBuffer(); tick(); })(), (async () => { vol = await (await need('vol.bin')).arrayBuffer(); tick(); })(), MeshoptDecoder.ready);
  await Promise.all(jobs); ktx.dispose();
  const [gx, gy, gz] = man.vol.g; const v = new THREE.Data3DTexture(new Uint16Array(vol), gx, gy, gz * 12); v.format = THREE.RGBAFormat; v.type = THREE.HalfFloatType; v.minFilter = v.magFilter = THREE.LinearFilter; v.unpackAlignment = 1; v.needsUpdate = true; tex.vol = v;
  const half = new Uint16Array(vol); const h2f = h => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24; };
  // cpu copy of the light volume, for eye adaptation
  const lightAt = (p, fl) => { const q = [0, 1, 2].map(i => Math.max(0, Math.min(man.vol.g[i] - 1, Math.round((p[i] - man.vol.lo[i]) / (man.vol.hi[i] - man.vol.lo[i]) * (man.vol.g[i] - 1))))); let s = 0; for (let g = 0; g < 2; g++) for (let f = 0; f < 6; f++) s += h2f(half[(((g * 60 + f * gz + q[2]) * gy + q[1]) * gx + q[0]) * 4 + 1]) * (g ? fl : 1); return s / 6; };
  const geos = man.geo.map(g => {
    const b = new THREE.BufferGeometry(), dec = ([o, l, sz]) => { const n = Math.ceil(g.n * sz / 4) * 4, t = new Uint8Array(n); MeshoptDecoder.decodeVertexBuffer(t, g.n, sz, new Uint8Array(geo, o, l)); return t.buffer; };
    const idx = new Uint8Array(g.idx[2] * 4); MeshoptDecoder.decodeIndexBuffer(idx, g.idx[2], 4, new Uint8Array(geo, g.idx[0], g.idx[1])); let I = new Uint32Array(idx.buffer); if (g.n < 65535) I = new Uint16Array(I); b.setIndex(new THREE.BufferAttribute(I, 1));
    b.setAttribute('pos', new THREE.BufferAttribute(new Uint16Array(dec(g.st.pos)), 4)); b.setAttribute('nrm', new THREE.BufferAttribute(new Int16Array(dec(g.st.nrm)), 2, true)); b.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(dec(g.st.uv)), 2, true));
    const two = (s, a, c) => { const i = new THREE.InterleavedBuffer(new Uint8Array(dec(g.st[s])), 8); b.setAttribute(a, new THREE.InterleavedBufferAttribute(i, 4, 0, true)); b.setAttribute(c, new THREE.InterleavedBufferAttribute(i, 4, 4, true)); }; two('aux', 'aux0', 'aux1'); if (g.st.lit) { two('lit', 'lit0', 'lit1'); b.setAttribute('df1', new THREE.BufferAttribute(new Uint8Array(dec(g.st.df1)), 4, true)); }
    if (g.st.tl) b.setAttribute('tl', new THREE.BufferAttribute(new Uint16Array(dec(g.st.tl)), 4));
    const P = b.attributes.pos.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 4) for (let k = 0; k < 3; k++) { const x = P[i + k] * g.s / 65535 + g.lo[k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
    b.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return { ...g, st: null, geo: b };
  });
  return { man, tex, geos, lightAt, her };
}
