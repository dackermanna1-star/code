// Asset access. In development files are fetched one by one; the published build serves them from a few packs listed in packs.json.
import * as THREE from 'three';
import { KTX2Loader } from '../../vendor/jsm/loaders/KTX2Loader.js';
const packs = new Map();
let index = null,
  base = 'assets/';
export const stats = { loaded: 0, total: 0, onprogress: null, got: 0, size: 0 };
// reads a pack piece by piece so the loading bar can move
async function readAll(r, size) {
  const out = new Uint8Array(size),
    rd = r.body.getReader(),
    before = stats.got;
  let at = 0;
  try {
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      out.set(value, at);
      at += value.length;
      stats.got += value.length;
      stats.onprogress?.();
    }
    if (at !== size) throw new Error('incomplete download');
  } catch (e) {
    stats.got = Math.max(before, stats.got - at);
    throw e;
  }
  return out.buffer;
}
async function fetchBuf(url, sized = 0) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return sized ? await readAll(r, sized) : await r.arrayBuffer();
    } catch (e) {
      if (k > 2) throw e;
      await new Promise(r => setTimeout(r, 300 * (k + 1)));
    }
  }
}
export async function initAssets() {
  try {
    const r = await fetch('packs.json');
    if (r.ok) {
      index = await r.json();
      stats.size = index.sizes.reduce((a, b) => a + b, 0);
    }
  } catch {
    index = null;
  }
}
export async function get(path) {
  if (index) {
    const e = index.files[path];
    if (!e) throw new Error('missing asset ' + path);
    let p = packs.get(e[0]);
    if (!p) packs.set(e[0], (p = fetchBuf(index.packs[e[0]], index.sizes[e[0]])));
    const b = await p;
    return b.slice(e[1], e[1] + e[2]);
  }
  return fetchBuf(base + path);
}
export const json = async p => JSON.parse(new TextDecoder().decode(await get(p)));
let ktx, gl;
const texCache = new Map(),
  pending = [];
let active = 0;
export function initTextures(renderer) {
  gl = renderer;
  ktx = new KTX2Loader()
    .setTranscoderPath(new URL('../../vendor/basis/', import.meta.url).href)
    .setWorkerLimit(Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 2)))
    .detectSupport(renderer);
}
function pump() {
  while (active < 24 && pending.length) {
    const j = pending.shift();
    active++;
    j().finally(() => {
      active--;
      pump();
    });
  }
}
// Once a texture is on the GPU the copy in memory is no longer needed.
function release(t) {
  t.onUpdate = null;
  for (const m of t.mipmaps) m.data = null;
}
// Compressed texture by path (without extension). Returns a Texture promise.
export function tex(path, o = {}) {
  let p = texCache.get(path);
  if (p) return p;
  stats.total++;
  p = new Promise((res, rej) => {
    pending.push(async () => {
      try {
        const buf = await get(path + '.ktx2');
        const t = await new Promise((a, b) => ktx.parse(buf, a, b));
        t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        t.anisotropy = o.aniso ?? Math.min(8, gl.capabilities.getMaxAnisotropy());
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.magFilter = THREE.LinearFilter;
        if (o.linear) t.colorSpace = THREE.NoColorSpace;
        t.needsUpdate = true;
        t.onUpdate = release;
        stats.loaded++;
        stats.onprogress?.();
        res(t);
      } catch (e) {
        rej(e);
      }
    });
  });
  texCache.set(path, p);
  pump();
  return p;
}
export async function image(path, type) {
  const b = await get(path);
  return createImageBitmap(new Blob([b], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}
export function freePacks() {
  packs.clear();
}
