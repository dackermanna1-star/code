import * as THREE from 'three';
import { rng } from '../util.js';
import { PRODUCTS } from '../world/products.js';
import * as K from '../world/packaging.js';
const tick = () =>
  new Promise((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => r();
    c.port2.postMessage(0);
  });
export const UTIL = ['_plain', '_wood', '_blue', '_red', '_cards', '_signs', '_aisle', '_screen', '_banner0', '_banner1', '_banner2', '_banner3'];
export const LAYERS = [...PRODUCTS.map((p) => p.id), ...UTIL];
export const layerOf = (id) => {
  const i = LAYERS.indexOf(id);
  if (i < 0) throw new Error('layer ' + id);
  return i;
};
export async function buildLayers(size, aniso, progress) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const sm = document.createElement('canvas');
  sm.width = sm.height = size;
  const sg = sm.getContext('2d', { willReadFrequently: true });
  const n = LAYERS.length,
    data = new Uint8Array(size * size * 4 * n);
  const tint = (hx, c) => {
    K.drawWood(c);
    const g = c.getContext('2d');
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = hx;
    g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'source-over';
  };
  const util = {
    _plain: K.drawPlain,
    _wood: K.drawWood,
    _blue: (c) => tint('#2f6fb8', c),
    _red: (c) => tint('#b2282a', c),
    _cards: K.drawCards,
    _signs: K.drawSigns,
    _aisle: K.drawAisle,
    _screen: K.drawScreen,
    _banner0: (c) => K.drawBanner(c, 0),
    _banner1: (c) => K.drawBanner(c, 1),
    _banner2: (c) => K.drawBanner(c, 2),
    _banner3: (c) => K.drawBanner(c, 3),
  };
  for (let i = 0; i < n; i++) {
    const g0 = cv.getContext('2d', { willReadFrequently: true });
    g0.globalAlpha = 1;
    if (i < PRODUCTS.length) K.drawProduct(cv, PRODUCTS[i], i + 1);
    else util[LAYERS[i]](cv);
    let src = g0;
    if (size !== 512) {
      sg.drawImage(cv, 0, 0, size, size);
      src = sg;
    }
    data.set(src.getImageData(0, 0, size, size).data, i * size * size * 4);
    if (i % 6 === 5) {
      progress(i / n);
      await tick();
    }
  }
  const t = new THREE.DataArrayTexture(data, size, size, n);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  t.onUpdate = () => {
    t.image.data = null;
    t.onUpdate = null;
  };
  return t;
}
function lattice(per, R) {
  const a = new Float32Array(per * per * per);
  for (let i = 0; i < a.length; i++) a[i] = R();
  return a;
}
function vn3(a, p, x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const i0 = i % p,
    i1 = (i + 1) % p,
    j0 = (j % p) * p,
    j1 = ((j + 1) % p) * p,
    k0 = (k % p) * p * p,
    k1 = ((k + 1) % p) * p * p;
  const l = (s, e, t) => s + (e - s) * t;
  return l(
    l(l(a[i0 + j0 + k0], a[i1 + j0 + k0], u), l(a[i0 + j1 + k0], a[i1 + j1 + k0], u), v),
    l(l(a[i0 + j0 + k1], a[i1 + j0 + k1], u), l(a[i0 + j1 + k1], a[i1 + j1 + k1], u), v),
    w,
  );
}
export function noise3D() {
  const S = 48,
    R = rng(99),
    d = new Uint8Array(S ** 3 * 4),
    L = [4, 8, 16, 24].map((p) => [p, lattice(p, R), lattice(p, R), lattice(p, R)]);
  let o = 0;
  for (let z = 0; z < S; z++)
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        for (let c = 0; c < 3; c++) {
          let s = 0,
            w = 0;
          for (let q = c ? 1 : 0; q < 4; q++) {
            const [p, ...a] = L[q];
            const am = [1, 0.55, 0.32, 0.22][q];
            s += vn3(a[c], p, (x / S) * p, (y / S) * p, (z / S) * p) * am;
            w += am;
          }
          d[o + c] = Math.max(0, Math.min(255, ((s / w - 0.5) * 1.75 + 0.5) * 255));
        }
        const sm = (vn3(L[0][1], 4, (x / S) * 4, (y / S) * 4, (z / S) * 4) + vn3(L[1][2], 8, (x / S) * 8, (y / S) * 8, (z / S) * 8) * 0.5) / 1.5;
        d[o + 3] = Math.max(0, Math.min(255, ((sm - 0.5) * 1.75 + 0.5) * 255));
        o += 4;
      }
  const t = new THREE.Data3DTexture(d, S, S, S);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
export function concrete() {
  // R tone, G aggregate/scuff, B gloss variation
  const S = 512,
    R = rng(7),
    d = new Uint8Array(S * S * 4),
    per = [6, 14, 32, 80, 200],
    a = per.map((p) =>
      [0, 1, 2].map(() => {
        const q = new Float32Array(p * p);
        for (let i = 0; i < q.length; i++) q[i] = R();
        return q;
      }),
    );
  const s2 = (q, p, x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const i1 = (i + 1) % p,
      j1 = ((j + 1) % p) * p;
    const A = q[i + j * p],
      B = q[i1 + j * p],
      C = q[i + j1],
      D = q[i1 + j1];
    return A + (B - A) * u + (C - A + (A - B - C + D) * u) * v;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const o = (x + y * S) * 4;
      for (let c = 0; c < 3; c++) {
        let v = 0,
          w = 0;
        for (let k = 0; k < 5; k++) {
          const p = per[k],
            am = c === 1 ? [0.3, 0.4, 0.6, 0.9, 0.8][k] : [1, 0.8, 0.5, 0.35, 0.25][k];
          v += s2(a[k][c], p, (x / S) * p, (y / S) * p) * am;
          w += am;
        }
        d[o + c] = Math.max(0, Math.min(255, ((v / w - 0.5) * 2.1 + 0.5) * 255));
      }
      d[o + 3] = 255;
    }
  const t = new THREE.DataTexture(d, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
export async function flipbook(url) {
  // greyscale 3x4 sheet -> RGBA array: E, A, extra
  const im = new Image();
  im.src = url;
  await im.decode();
  const FW = 1024,
    FH = 1536,
    c = document.createElement('canvas');
  c.width = FW;
  c.height = FH;
  const g = c.getContext('2d', { willReadFrequently: true }),
    out = new Uint8Array(FW * FH * 4 * 4);
  for (let l = 0; l < 4; l++)
    for (let k = 0; k < 3; k++) {
      if (k === 2 && l < 3) continue;
      g.drawImage(im, k * FW, l * FH, FW, FH, 0, 0, FW, FH);
      const d = g.getImageData(0, 0, FW, FH).data;
      const o = l * FW * FH * 4;
      for (let i = 0; i < FW * FH; i++) out[o + i * 4 + k] = d[i * 4];
      await tick();
    }
  const t = new THREE.DataArrayTexture(out, FW, FH, 4);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  t.onUpdate = () => {
    t.image.data = null;
    t.onUpdate = null;
  };
  return t;
}
export { tick };
