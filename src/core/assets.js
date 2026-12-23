// Asset access. In the single-file build every binary is a base64 string in window.__BR2; in
// development the same keys are fetched from /assets/. Callers never see the difference.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);

const packed = () => (typeof window !== 'undefined' && window.__BR2) || null;

function b64(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const bin = atob(s), n = bin.length, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class Assets {
  constructor() { this.imgs = new Map(); this.cache = new Map(); this.done = 0; this.wanted = 0; this.onProgress = null; this.renderer = null; this.repack = null; }
  has(key) { const p = packed(); return p ? key in p : true; }
  _once(kind, key, make) {
    const k = kind + ':' + key;
    if (!this.cache.has(k)) {
      this.wanted++;
      const p = make().then((v) => { this.done++; this.onProgress && this.onProgress(this.done, this.wanted); return v; });
      this.cache.set(k, p);
    }
    return this.cache.get(k);
  }
  drop(kind, key) { this.cache.delete(kind + ':' + key); }
  async bytes(key) {
    const p = packed();
    if (p) { const s = p[key]; if (s === undefined) throw new Error('missing asset ' + key); return b64(s); }
    const r = await fetch('/assets/' + key);
    if (!r.ok) throw new Error('missing asset ' + key);
    return new Uint8Array(await r.arrayBuffer());
  }
  json(key) { return this._once('json', key, async () => JSON.parse(new TextDecoder().decode(await this.bytes(key)))); }
  // decoded pictures are shared by everybody who asks for them at the same time, and freed after the last one
  image(key) {
    let e = this.imgs.get(key); if (!e) { e = { n: 0, p: this.bytes(key).then((b) => createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' })) }; this.imgs.set(key, e); } e.n++; return e.p;
  }
  // keep: a texture still has to read it
  free(key, keep) { const e = this.imgs.get(key); if (!e) return; if (keep) e.keep = true; if (--e.n > 0) return; this.imgs.delete(key); if (!e.keep) e.p.then((i) => i.close && i.close(), () => {}); }
  glb(key) {
    return this._once('glb', key, async () => {
      const b = await this.bytes(key);
      await MeshoptDecoder.ready; return new Promise((ok, no) => loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', ok, no));
    });
  }
  // plain image texture (sRGB colour unless linear is set)
  tex(key, { linear = false, aniso = 4, wrap = true } = {}) {
    return this._once('tex', key, async () => {
      const t = new THREE.Texture(await this.image(key));
      t.flipY = false; // the bitmap is already flipped
      t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso;
      t.generateMipmaps = true; t.needsUpdate = true;
      this.free(key, true);
      return t;
    });
  }
  // the grey 2x2 sheet (normal.x | normal.y / roughness | occlusion) repacked to one RGBA8 texture
  nra(key, { aniso = 4 } = {}) {
    return this._once('nra', key, async () => {
      const img = await this.image(key);
      const t = this.repack(img, aniso);
      this.free(key);
      return t;
    });
  }
  // props, people and guns: colour + 3x2 grey sheet (nx, ny, roughness / occlusion, metal, cut-out) -> two GPU textures.
  // The colour texture's alpha carries metalness, or the cut-out mask when `mask` is set.
  sheet(base, { aniso = 4, mask = false, div = 1 } = {}) {
    return this._once('sheet', div > 1 ? base + '/' + div : base, async () => { const [a, n] = await Promise.all([this.image(base + '_a.webp'), this.image(base + '_n.webp')]); const t = this.repack2(a, n, aniso, mask, div); this.free(base + '_a.webp'); this.free(base + '_n.webp'); return t; });
  }
  async material(name, o) { const [a, n] = await Promise.all([this.tex(`tex/${name}_a.webp`, o), this.nra(`tex/${name}_n.webp`, o)]); return { a, n }; }
}
export const assets = new Assets();
