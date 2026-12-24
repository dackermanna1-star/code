// Loader for the compact scan format written by tools/process_models.mjs, with instancing helpers.
import * as THREE from 'three';
import { mat, streamTex } from './materials.js';
let MAN = null, BASE = './'; const cache = new Map(), mats = new Map(); export const loaded = { bytes: 0 };
export async function initModels(base) { BASE = base; MAN = await (await fetch(base + 'assets/models.json')).json(); }
export const has = id => !!MAN[id];
// field scans come in dark; bring them up to the albedo of the bedrock they sit on
const STONE = { key: 'stone', color: '{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.5,.2));c=mix(vec3(l)*vec3(1.06,.99,.90),c,.60);c=c/(c+.32)*1.02;float n=texture(uNoise,vWP.xz*.11).r;diffuseColor.rgb=mix(c,c*vec3(1.08,.97,.86),n);}' };
// geometry made at run time can take part under a model id of its own
const own = {}; export function register(id, lods, mats) { own[id] = mats; cache.set(id, Promise.resolve({ id, lods })); }
export function modelMat(id, i, o = {}) {
  const key = id + '|' + i + '|' + JSON.stringify(o); if (mats.has(key)) return mats.get(key); const d = MAN[id][i], u = `assets/m/${id}_${i}`; const p = {}; if (own[id]?.[i]) { const m = mat({ ...own[id][i], ...o }); m.name = id + i; mats.set(key, m); return m; } const size = o.size;
  if (d.d) { p.set = { d: streamTex(u + '_d.webp', { mean: d.mean, color: true, pri: o.pri ?? .4, size, repeat: !d.alpha }) }; if (d.n && !o.flat) p.set.n = streamTex(u + '_n.jpg', { mean: [.5, .5, .6], pri: .2, size, repeat: !d.alpha }); } else { p.color = new THREE.Color(...(d.color || d.mean || [.5, .5, .5]).slice(0, 3)); p.rough = d.rough ?? .5; }
  if (d.metal) p.metal = d.metal === 1 || d.metal === true ? 1 : d.metal; if (d.mixed) p.mixed = 1; if (d.d && !d.n) p.rough = d.rough ?? .7; if (d.alpha) { p.alphaTest = .42; p.double = true; p.leaf = .8; }
  if (d.glass) { p.transparent = true; p.opacity = .32; p.rough = .04; p.color = p.color ?? 0xffffff; p.depthWrite = false; } if (d.emit) { p.emissive = 0xffffff; p.glow = 0; }
  const { size: _s, pri: _p, flat: _f, stone, ...rest } = o; if (stone) p.hooks = STONE; const m = mat({ dust: d.alpha ? 0 : .35, wet: false, ...p, ...rest }); m.name = id + i; mats.set(key, m); return m;
}
export function load(id) { // -> {lods:[[{name,pivot,box,prims:[{geo,m}]}]]}
  if (cache.has(id)) return cache.get(id); const p = (async () => {
    const res = await fetch(BASE + `assets/models/${id}.bin`); if (!res.ok) throw new Error(id + ' ' + res.status); const comp = await res.arrayBuffer(); loaded.bytes += comp.byteLength; const buf = await new Response(new Response(comp).body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); const hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), S = new Uint8Array(buf, 4 + hl);
    const dec = (o, n, st) => { const m = n * st, a = new Uint16Array(m); for (let i = 0; i < m; i++) { const d = S[o + i] | S[o + m + i] << 8; a[i] = (d + (i >= st ? a[i - st] : 0)) & 65535; } return a; };
    const out = { id, lods: H.lods.map(L => L.map(nd => { const box = new THREE.Box3(); const prims = nd.prims.map(q => {
      const g = new THREE.BufferGeometry(), P = dec(q.p, q.nv, 3), pos = new Float32Array(q.nv * 3); for (let i = 0; i < q.nv; i++)for (let k = 0; k < 3; k++)pos[i * 3 + k] = q.mn[k] + P[i * 3 + k] / 65535 * (q.mx[k] - q.mn[k]);
      const U = dec(q.u, q.nv, 2), uv = new Float32Array(q.nv * 2); for (let i = 0; i < q.nv; i++) { uv[i * 2] = q.um[0] + U[i * 2] / 65535 * (q.ux[0] - q.um[0]); uv[i * 2 + 1] = q.um[1] + U[i * 2 + 1] / 65535 * (q.ux[1] - q.um[1]); }
      const no = new Int8Array(q.nv * 4); for (let i = 0; i < q.nv; i++) { let x = S[q.o + i * 2] / 255 * 2 - 1, y = S[q.o + i * 2 + 1] / 255 * 2 - 1, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } const l = 127 / Math.hypot(x, y, z); no[i * 4] = Math.round(x * l); no[i * 4 + 1] = Math.round(y * l); no[i * 4 + 2] = Math.round(z * l); }
      let I; if (q.big) { I = new Uint32Array(q.ni); new Uint8Array(I.buffer).set(S.subarray(q.i, q.i + q.ni * 4)); } else I = dec(q.i, q.ni, 1);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 4, true)); g.attributes.normal.itemSize = 4; g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...q.mn), new THREE.Vector3(...q.mx)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); box.union(g.boundingBox); return { geo: g, m: q.m };
    }); return { name: nd.name, pivot: new THREE.Vector3(...nd.pivot), box, prims }; })) }; out.box = out.lods[0].reduce((b, n) => b.union(n.box), new THREE.Box3()); return out;
  })(); cache.set(id, p); return p;
}
// A drawable group. o.node: index|name filter (variant models are recentred), o.fit: target height
export async function make(id, o = {}) {
  const m = await load(id), g = new THREE.Group(); g.name = id; const L = m.lods[Math.min(o.lod || 0, m.lods.length - 1)]; let ns = L; if (o.node !== undefined) ns = L.filter((n, i) => Array.isArray(o.node) ? o.node.includes(i) : typeof o.node === 'number' ? i === o.node : n.name.includes(o.node)); const b = new THREE.Box3(); ns.forEach(n => b.union(n.box)); const c = b.getCenter(new THREE.Vector3());
  const off = o.recenter === false ? new THREE.Vector3() : new THREE.Vector3(-c.x, -b.min.y, -c.z); for (const n of ns) for (const p of n.prims) { const me = new THREE.Mesh(p.geo, modelMat(id, p.m, o.mat)); me.name = n.name; me.position.copy(off); me.castShadow = !me.material.transparent; me.receiveShadow = true; me.userData.node = n; if (me.material.transparent) me.layers.set(1); g.add(me); }
  g.userData.size = b.getSize(new THREE.Vector3()); g.userData.off = off; if (o.fit) g.scale.setScalar(o.fit / g.userData.size.y); if (o.s) g.scale.setScalar(o.s); return g;
}
// InstancedMeshes for one variant: list of Matrix4
export async function instances(id, list, o = {}) { const m = await load(id), g = new THREE.Group(); const L = m.lods[Math.min(o.lod || 0, m.lods.length - 1)]; const ns = o.node === undefined ? L : [L[o.node]]; const b = new THREE.Box3(); ns.forEach(n => b.union(n.box)); const c = b.getCenter(new THREE.Vector3()), off = new THREE.Matrix4().makeTranslation(-c.x, o.keepY ? 0 : -b.min.y, -c.z), t = new THREE.Matrix4(); for (const n of ns) for (const p of n.prims) { const im = new THREE.InstancedMesh(p.geo, modelMat(id, p.m, o.mat), list.length); list.forEach((x, i) => im.setMatrixAt(i, t.multiplyMatrices(x, off))); im.computeBoundingSphere(); im.castShadow = o.cast !== false; im.receiveShadow = true; g.add(im); } return g; }
