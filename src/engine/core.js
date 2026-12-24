// Shared helpers: maths, seeded random, noise, texture + model loading.
import * as THREE from 'three';
export { THREE };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  const f = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    let t = s ^ (s >>> 13);
    t = Math.imul(t, 3266489917);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = n => Math.floor(f() * n);
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
const hash2 = (x, y) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise2(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b) * 2 - 1;
}
export function fbm2(x, y, o = 4) {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * noise2(x, y);
    const t = x * 1.6 - y * 1.2;
    y = x * 1.2 + y * 1.6;
    x = t;
    a *= 0.5;
  }
  return s;
}

export const shared = {
  renderer: null,
  aniso: 8,
  time: { value: 0 },
  dt: { value: 0 },
  res: new THREE.Vector2(1, 1),
  base: new URL('../../', import.meta.url).href,
};
// Assets are loose files while developing. A published build (tools/pack_web.mjs) gathers them into one pack per universe and lists them in packs.json.
let packs = null;
const packed = document.querySelector('meta[name=assets]')?.content === 'packed',
  blobs = new Map();
const TYPES = { webp: 'image/webp', jpg: 'image/jpeg', json: 'application/json' };
export const transfer = { got: 0, need: 0 }; // bytes of packs, for the progress bar
const index = () => (packs ||= fetch(shared.base + 'packs.json').then(r => r.json()));
async function download(name, tries = 3) {
  let got = 0;
  try {
    const r = await fetch(shared.base + name);
    if (!r.ok) throw new Error(name + ' ' + r.status);
    const rd = r.body.getReader(),
      parts = [];
    for (let c; !(c = await rd.read()).done; ) {
      parts.push(c.value);
      got += c.value.length;
      transfer.got += c.value.length;
    }
    return new Blob(parts);
  } catch (e) {
    transfer.got -= got;
    if (tries < 2) throw e;
    await new Promise(f => setTimeout(f, 700));
    return download(name, tries - 1);
  }
}
const pack = name => {
  if (!blobs.has(name)) {
    const b = download(name);
    b.catch(() => blobs.delete(name));
    blobs.set(name, b);
  }
  return blobs.get(name);
};
export async function prefetch(group) {
  // start every pack of a universe at once rather than when its first file is asked for
  if (!packed) return;
  const sizes = {};
  for (const [name, at, size] of Object.values(await index())) sizes[name] = Math.max(sizes[name] || 0, at + size);
  for (const name in sizes)
    if (!blobs.has(name) && (name.startsWith(`packs/${group}`) || (group !== 'house' && name.startsWith('packs/shared')))) {
      transfer.need += sizes[name];
      pack(name).catch(() => {});
    }
}
export async function fetchAsset(p) {
  if (!packed) return fetch(shared.base + 'assets/' + p);
  const e = (await index())[p];
  if (!e) return new Response(null, { status: 404 });
  const [name, at, size] = e;
  return new Response((await pack(name)).slice(at, at + size, TYPES[p.split('.').pop()] || ''));
}

// ---- textures: decoded off the main thread, cached, reference counted per world so distant universes can be evicted
const texCache = new Map();
let pending = 0;
export const loading = {
  get n() {
    return pending;
  },
  done: 0,
};
async function decode(url, res = 0) {
  // never enlarges; res only ever trims an image down
  const r = await fetchAsset(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none' },
    b = await createImageBitmap(await r.blob(), o);
  if (!res || b.width <= res) return b;
  const c = await createImageBitmap(b, {
    ...o,
    resizeWidth: res,
    resizeHeight: Math.max(1, Math.round((b.height * res) / b.width)),
    resizeQuality: 'high',
  });
  c.full = b.width;
  b.close();
  return c;
}
export const bitmap = url => decode(url); // pixels for drawing with, as opposed to a texture whose pixels are handed to the GPU and let go
const queue = [];
let active = 0;
const MAXJ = 8;
function pump() {
  while (active < MAXJ && queue.length) {
    active++;
    queue
      .shift()()
      .finally(() => {
        active--;
        pump();
      });
  }
}
const enqueue = fn =>
  new Promise((res, rej) => {
    pending++;
    queue.push(() =>
      fn()
        .then(res, rej)
        .finally(() => {
          pending--;
          loading.done++;
        })
    );
    pump();
  });
const px = (r, g, b, a = 255) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  t.needsUpdate = true;
  return t;
};
export const flatNormal = px(128, 128, 190),
  white = px(255, 255, 255),
  black = px(0, 0, 0);
// res: decode at this width, for things too small to need more. stream: start at this width and sharpen only while somebody is close (see sharpen).
export function texture(url, { srgb = false, wrap = true, mip = true, owner = null, aniso, res = 0, stream = 0 } = {}) {
  let e = texCache.get(url);
  if (!e) {
    const t = new THREE.Texture();
    t.name = url;
    t.flipY = false;
    t.premultiplyAlpha = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.generateMipmaps = mip;
    t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.anisotropy = aniso ?? shared.aniso;
    e = { t, url, owners: new Set(), pins: new Set(), ready: null, lo: stream, max: res, w: 0, h: 0, busy: false };
    t.onUpdate = () => t.image?.close?.();
    e.ready = enqueue(() => decode(url, res || stream)).then(
      b => {
        setImage(e, b);
        return t;
      },
      err => {
        console.warn('texture failed', url, err);
        const c = document.createElement('canvas');
        c.width = c.height = 1;
        t.image = c;
        t.needsUpdate = true;
        return t;
      }
    );
    texCache.set(url, e);
  }
  if (owner) {
    e.owners.add(owner);
    if (!stream) {
      e.pins.add(owner);
      if (e.lo && !e.max) refine(e, true);
    }
    owner.pending?.add(e.ready);
    e.ready.then(() => owner.pending?.delete(e.ready));
  }
  return e.t;
}
function setImage(e, b) {
  e.w = b.width;
  e.h = b.height;
  e.full = b.full || b.width;
  e.t.image = b;
  e.t.needsUpdate = true;
}
// ---- texture streaming: rooms keep a half size copy of everything, and full detail only where someone is standing
const swaps = [];
function refine(e, hi) {
  if (e.busy || e.hi === hi) return;
  e.busy = true;
  e.ready
    .then(() => {
      if (hi && e.full <= e.w) {
        e.busy = false;
        e.hi = hi;
        return;
      }
      return decode(e.url, hi ? 0 : e.lo).then(b => swaps.push([e, b, hi]));
    })
    .catch(() => {
      e.busy = false;
    });
}
export function sharpen(want, owner) {
  for (const e of texCache.values()) if (e.lo && !e.max && e.owners.has(owner)) refine(e, e.pins.size > 0 || want.has(e.t));
}
export function streamTextures() {
  const s = swaps.shift();
  if (!s) return;
  const [e, b, hi] = s;
  e.busy = false;
  if (texCache.get(e.url) !== e) {
    b.close();
    return;
  }
  e.hi = hi;
  e.t.dispose();
  setImage(e, b);
  shared.renderer?.initTexture(e.t);
}
export const textureBytes = () => {
  let n = 0;
  for (const e of texCache.values()) n += e.w * e.h * 4 * (e.t.generateMipmaps ? 4 / 3 : 1);
  return n;
};
export function releaseOwner(owner) {
  for (const [u, e] of texCache) {
    e.pins.delete(owner);
    if (e.owners.delete(owner) && !e.owners.size) {
      e.t.dispose();
      e.t.image?.close?.();
      texCache.delete(u);
    }
  }
}
export const fetchJson = p =>
  fetchAsset(p).then(r => {
    if (!r.ok) throw new Error(p + ' ' + r.status);
    return r.json();
  });
const bufCache = new Map();
export const fetchBuf = p => {
  if (!bufCache.has(p))
    bufCache.set(
      p,
      enqueue(() =>
        fetchAsset(p).then(r => {
          if (!r.ok) throw new Error(p + ' ' + r.status);
          return r.arrayBuffer();
        })
      )
    );
  return bufCache.get(p);
};

// ---- HIU1 packed meshes (see tools/build_models.mjs)
export function decodePack(ab) {
  const n = new DataView(ab).getUint32(4, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n))),
    o = 8 + n;
  const geo = e => {
    const g = new THREE.BufferGeometry(),
      P = new Uint16Array(ab, o + e.p, e.nv * 3),
      U = new Uint16Array(ab, o + e.u, e.nv * 2),
      p = new Float32Array(e.nv * 3),
      u = new Float32Array(e.nv * 2);
    for (let k = 0; k < 3; k++) {
      const a = e.mn[k],
        s = (e.mx[k] - a) / 65535;
      for (let i = k; i < p.length; i += 3) p[i] = P[i] * s + a;
    }
    for (let k = 0; k < 2; k++) {
      const a = e.um[k],
        s = (e.ux[k] - a) / 65535;
      for (let i = k; i < u.length; i += 2) u[i] = U[i] * s + a;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(ab, o + e.n, e.nv * 3), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    g.setIndex(new THREE.BufferAttribute(e.big ? new Uint32Array(ab, o + e.i, e.ni) : new Uint16Array(ab, o + e.i, e.ni), 1));
    if (e.l != null) g.setAttribute('uv1', new THREE.BufferAttribute(new Uint16Array(ab, o + e.l, e.nv * 2), 2, true));
    if (e.c != null) g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(ab, o + e.c, e.nv * 3), 3, true));
    if (e.d0 != null) {
      g.setAttribute('aDay', new THREE.BufferAttribute(new Uint8Array(ab, o + e.d0, e.nv * 3), 3, true));
      g.setAttribute('aLamp', new THREE.BufferAttribute(new Uint8Array(ab, o + e.d1, e.nv * 3), 3, true));
    }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...e.mn), new THREE.Vector3(...e.mx));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  };
  return { h, geo };
}
// Remove everything inside an axis-aligned box from a mesh, splitting triangles on its faces and interpolating every attribute.
export function carve(g, b0, b1) {
  const P = g.attributes.position,
    I = g.index,
    names = Object.keys(g.attributes),
    A = names.map(n => g.attributes[n]),
    keep = [],
    add = [],
    get = i => A.map(a => Array.from({ length: a.itemSize }, (_, k) => a.array[i * a.itemSize + k])),
    pi = names.indexOf('position'),
    mix = (u, v, t) => u.map((x, i) => x.map((y, k) => y + (v[i][k] - y) * t));
  const split = (poly, ax, c, s) => {
    const inn = [],
      out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        da = (a[pi][ax] - c) * s,
        db = (b[pi][ax] - c) * s;
      (da > 0 ? inn : out).push(a);
      if (da > 0 !== db > 0) {
        const m = mix(a, b, da / (da - db));
        inn.push(m);
        out.push(m);
      }
    }
    return [inn, out];
  };
  for (let t = 0; t < I.count; t += 3) {
    const q = [I.getX(t), I.getX(t + 1), I.getX(t + 2)];
    let off = false;
    for (let k = 0; k < 3; k++) {
      const v = q.map(i => P.array[i * 3 + k]);
      if (Math.max(...v) <= b0[k] || Math.min(...v) >= b1[k]) {
        off = true;
        break;
      }
    }
    if (off) {
      keep.push(...q);
      continue;
    }
    let poly = q.map(get);
    for (let k = 0; k < 3 && poly.length > 2; k++)
      for (const [c, s] of [
        [b0[k], 1],
        [b1[k], -1],
      ]) {
        const [i, o] = split(poly, k, c, s);
        if (o.length > 2) add.push(o);
        poly = i;
        if (poly.length < 3) break;
      }
  }
  if (keep.length === I.count) return false;
  const nv = P.count,
    extra = add.reduce((n, p) => n + p.length, 0);
  names.forEach((n, j) => {
    const a = A[j],
      arr = new a.array.constructor((nv + extra) * a.itemSize);
    arr.set(a.array.subarray(0, nv * a.itemSize));
    let o = nv * a.itemSize;
    for (const p of add) for (const v of p) for (const x of v[j]) arr[o++] = a.array instanceof Float32Array ? x : Math.round(x);
    g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  });
  let b = nv;
  for (const p of add) {
    for (let i = 2; i < p.length; i++) keep.push(b, b + i - 1, b + i);
    b += p.length;
  }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
  return true;
}
const modelCache = new Map();
export function loadModel(name) {
  if (!modelCache.has(name))
    modelCache.set(
      name,
      fetchBuf(`models/${name}.bin`).then(ab => {
        bufCache.delete(`models/${name}.bin`);
        const { h, geo } = decodePack(ab);
        for (const v of h.variants) {
          let s = 0;
          for (let a = 0; a < 3; a++) s = Math.max(s, Math.max(...v.prims.map(e => e.mx[a])) - Math.min(...v.prims.map(e => e.mn[a])));
          for (const e of v.prims) {
            const m = h.mats[e.mat];
            m.size = Math.max(m.size || 0, s);
          }
        }
        return {
          name,
          variants: h.variants.map(v => ({
            name: v.name,
            prims: v.prims.map(e => {
              let g;
              return {
                get geo() {
                  return (g ||= geo(e));
                },
                info: h.mats[e.mat],
                mn: e.mn,
                mx: e.mx,
              };
            }),
          })),
        };
      })
    );
  return modelCache.get(name);
}
export function mergeGeos(list) {
  // list of {geo, m?:Matrix4, tint?}
  let nv = 0,
    ni = 0;
  for (const { geo } of list) {
    nv += geo.attributes.position.count;
    ni += geo.index.count;
  }
  const names = Object.keys(list[0].geo.attributes),
    out = new THREE.BufferGeometry(),
    I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni),
    A = {};
  for (const n of names) A[n] = new Float32Array(nv * list[0].geo.attributes[n].itemSize);
  let v = 0,
    k = 0;
  const p = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  for (const { geo, m } of list) {
    if (m) nm.getNormalMatrix(m);
    for (const n of names) {
      const a = geo.attributes[n],
        s = a.itemSize;
      for (let i = 0; i < a.count; i++) {
        if (n === 'position' || n === 'normal') {
          p.fromBufferAttribute(a, i);
          if (m) n === 'position' ? p.applyMatrix4(m) : p.applyMatrix3(nm).normalize();
          p.toArray(A[n], (v + i) * 3);
        } else for (let c = 0; c < s; c++) A[n][(v + i) * s + c] = a.getComponent(i, c);
      }
    }
    const ix = geo.index;
    for (let i = 0; i < ix.count; i++) I[k++] = ix.getX(i) + v;
    v += geo.attributes.position.count;
  }
  for (const n of names) out.setAttribute(n, new THREE.BufferAttribute(A[n], list[0].geo.attributes[n].itemSize));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}
export const mat4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)
  );
