// Loads baked geometry, material arrays and lightmaps; places mirrored copies; walkable surfaces and collisions.
import * as THREE from '../vendor/three.module.min.js';
import { VERT, FRAG, SFRAG, SVERT, NPROBE } from './shaders.js';
const LAYERS = 'floor wtile tactile cream concrete trackbed paint rust mezz stair rubber plastic galv rail body bench tie'.split(' ');
const TILE = [1.8288, 1.2192, .6096, 2.4, 3, 2.4, 1.5, 1.2, 1.8288, 1.2, 1, 1.2, 1, 1, 2.4, 1.4, 1.4], METAL = [0, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0, 0, .55, .85, .72, 0, 0];
export const HALF = 80.01, MOD = 22.86, NT = 6;

// Lettering that would read backwards on a mirrored copy: [layer, u0, v0, u1, v1] in atlas units.
const TEXT = [[33,1.21875,1.4375,2.26953,2.48828],[34,0.02344,4.28125,1.82812,4.67578],[49,0.03125,0.03125,2.625,1.29688],[49,2.6875,0.03125,5.28125,1.29688],[49,5.34375,0.03125,7.9375,1.29688],[49,0.03125,1.35938,2.625,2.625],[49,2.6875,1.35938,5.28125,2.625],[49,5.34375,1.35938,7.9375,2.625],[49,0.03125,4.03125,0.96875,4.71875],[49,1.03125,4.03125,1.96875,4.71875],[49,2.03125,4.03125,2.96875,4.71875],[49,3.03125,4.03125,3.96875,4.71875]];
export function unmirror(e) {
  const g = new THREE.BufferGeometry(), A = e.geo.attributes, uv = A.aUv.array.slice(), M = A.aM.array, k = 1 / e.u, q = .012; let n = 0;
  for (let i = 0; i < e.v; i++) { const ly = M[i * 4]; if (ly < 32) continue; const u = uv[i * 2] * k, v = uv[i * 2 + 1] * k; for (const t of TEXT) if (t[0] === ly && u > t[1] - q && u < t[3] + q && v > t[2] - q && v < t[4] + q) { uv[i * 2] = Math.round((t[1] + t[3] - u) / k); n++; break; } }
  if (!n) return e.geo; for (const a in A) g.setAttribute(a, a === 'aUv' ? new THREE.BufferAttribute(uv, 2) : A[a]); g.setIndex(e.geo.index); g.boundingSphere = e.geo.boundingSphere; return g;
}

export class Loader {
  constructor(renderer, base, on) { this.r = renderer; this.gl = renderer.getContext(); this.base = base; this.on = on; this.done = 0; this.total = 0; }
  async get(path, size) { this.total += size; const res = await fetch(this.base + path); if (!res.ok) throw new Error(`${path}: ${res.status}`); const b = await res.blob(); this.done += size; this.on(this.done / this.total); return b; }
  async raw(path, size) {
    const b64 = await (await this.get(path, size)).text(); let u; if (Uint8Array.fromBase64) u = Uint8Array.fromBase64(b64); else { const t = atob(b64); u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); }
    const buf = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return buf;
  }
  async bin(path, size) {
    const buf = await this.raw(path, size), n = new DataView(buf).getUint32(0, true), man = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    return man.map(e => this.geom(e, buf, 4 + n));
  }
  geom(e, buf, b) {
    const g = new THREE.BufferGeometry(), at = (T, i, n, k, norm) => new THREE.BufferAttribute(new T(buf, b + e.o[i], n), k, norm); const v = e.v;
    g.setAttribute('position', at(Int16Array, 0, v * 4, 4)); g.setAttribute('aN', at(Int8Array, 1, v * 4, 4, true)); g.setAttribute('aUv', at(Int16Array, 2, v * 2, 2)); g.setAttribute('aLm', at(Uint16Array, 3, v * 2, 2, true)); g.setAttribute('aC', at(Uint8Array, 4, v * 4, 4, true)); g.setAttribute('aM', at(Uint8Array, 5, v * 4, 4));
    g.setIndex(at(v > 65535 ? Uint32Array : Uint16Array, 6, e.i, 1)); const c = e.lo.map((l, i) => ((l + e.hi[i]) / 2 - e.c[i]) / e.s), r = Math.hypot(...e.hi.map((h, i) => h - e.lo[i])) / 2 / e.s + 1300; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), r); return { ...e, geo: g };
  }
  async array(files, size, { mips = true, fmt = 'rgba', wrap = true, scale = 1 } = {}) {
    const gl = this.gl, S = Math.round(size * scale), t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY, st = this.r.state, wr = new THREE.DataArrayTexture(null, S, S, files.length), lv = mips ? Math.log2(S) + 1 : 1; st.activeTexture(gl.TEXTURE0); st.bindTexture(T, t);
    const [int, f, ty] = fmt === '565' ? [gl.RGB565, gl.RGB, gl.UNSIGNED_SHORT_5_6_5] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; gl.texStorage3D(T, lv, int, S, S, files.length);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, w); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w);
    const an = this.r.extensions.get('EXT_texture_filter_anisotropic'); if (an && mips) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const p = this.r.properties.get(wr); p.__webglTexture = t; p.__webglInit = true; wr.version = 0; wr.generateMipmaps = false;
    await Promise.all(files.map(async ([path, bytes], i) => {
      const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (scale !== 1) Object.assign(o, { resizeWidth: S, resizeHeight: S, resizeQuality: 'high' }); const bm = await createImageBitmap(await this.get(path, bytes), o); st.activeTexture(gl.TEXTURE0); st.bindTexture(T, t); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(T, 0, 0, 0, i, S, S, 1, f, ty, bm); bm.close();
    }));
    if (mips) { st.activeTexture(gl.TEXTURE0); st.bindTexture(T, t); gl.generateMipmap(T); } return wr;
  }
}

export async function loadWorld(renderer, scene, opt, on) {
  const M = await (await fetch('assets/manifest.json')).json(), L = new Loader(renderer, 'assets/', on), sz = p => [p, M[p] || 1e5], J = JSON.parse(await (await L.get(...sz('geo/world.json'))).text());
  L.total = Object.entries(M).filter(([k]) => !k.startsWith('audio')).reduce((a, [, v]) => a + v, 0) - M['geo/world.json']; const add = L.get.bind(L); L.get = async (p, s) => { L.total -= s; return add(p, s); };
  const pages = [0, 1, 2, 3], ts = opt.lowmem ? .5 : 1;
  const [st, cA, cBc, cBm, mc, mn, sg, dc, lb, ld, la, lc, mac] = await Promise.all([
    L.bin(...sz('geo/station.txt')), L.bin(...sz('geo/carA.txt')), L.bin(...sz('geo/carBc.txt')), L.bin(...sz('geo/carBm.txt')),
    L.array(LAYERS.map(n => sz(`tex/${n}_c.webp`)), 1024, { scale: ts }), L.array(LAYERS.map(n => sz(`tex/${n}_n.jpg`)), 1024, { scale: ts }), L.array([0, 1, 2].map(i => sz(`tex/sign${i}.webp`)), 2048, { wrap: false, scale: ts }), L.array([0, 1].map(i => sz(`tex/decal${i}.webp`)), 1024, { wrap: false }),
    L.array(pages.map(i => sz(`lm/base${i}.webp`)), 2048, { mips: false, wrap: false }), L.array(pages.map(i => sz(`lm/dir${i}.webp`)), 2048, { mips: false, wrap: false, fmt: '565' }), L.array(pages.map(i => sz(`lm/aux${i}.webp`)), 2048, { mips: false, wrap: false }), L.array([0, 1, 2, 3, 4].map(i => sz(`lm/car${i}.webp`)), 1024, { mips: false, wrap: false }),
    L.get(...sz('tex/macro.jpg')).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })),
  ]);
  const mt = new THREE.Texture(mac); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.flipY = false; mt.anisotropy = 4; mt.needsUpdate = true;
  const v4 = (...a) => new THREE.Vector4(...a), U = {
    uMC: { value: mc }, uMN: { value: mn }, uSg: { value: sg }, uDc: { value: dc }, uLB: { value: lb }, uLD: { value: ld }, uLA: { value: la }, uLC: { value: lc }, uMac: { value: mt }, uPA: { value: null }, uRf: { value: null },
    uTile: { value: TILE }, uMet: { value: METAL }, uEye: { value: new THREE.Vector3() }, uT: { value: 0 }, uLite: { value: 0 }, uFl: { value: 1 }, uClipY: { value: -99 },
    uCE: { value: v4(1e4, 1e4, 1e4, 1e4) }, uCL: { value: v4(1e4, 1e4, 1e4, 1e4) }, uCF: { value: v4(1e4, 1e4, 1e4, 1e4) }, uHP: { value: [v4(0, 0, 0, 0), v4(0, 0, 0, 0)] }, uHD: { value: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 0)] },
    uPP: { value: Array.from({ length: NPROBE }, () => v4(0, 0, 0, 0)) }, uTM: { value: new THREE.Matrix4() }, uPl: { value: new THREE.Vector3(-99, 0, 7) }, uHz: { value: new THREE.Vector3(.052, .053, .048) }, uHazeK: { value: .0055 }, uDbg: { value: 0 }, uStat: { value: 1 },
  };
  const cache = new Map();
  const mk = (kind, key, extra = {}) => {
    const id = kind + '|' + key; if (cache.has(id)) return cache.get(id); const D = {}; if (kind === 'dyn') D.DYN = 1; else if (kind !== 'st' && kind !== 'std') D.TRAIN = 1; if (kind === 'glass') D.GLASS = 1; if (kind === 'dec' || kind === 'std') D.DECAL = 1;
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: D, uniforms: { ...U, uQ: { value: v4(0, 0, 0, 1) }, uUv: { value: new THREE.Vector3(1, 0, 0) }, uSlot: { value: 0 }, uIn: { value: 1 }, uDoor: { value: v4(0, 0, 0, 0) }, uLamp: { value: v4(0, 0, 0, 0) }, uCarProbe: { value: 0 }, uCarInv: { value: new THREE.Matrix4() }, ...extra } });
    if (D.GLASS || D.DECAL) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; } if (D.DECAL) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; } if (D.GLASS) m.side = THREE.DoubleSide;
    cache.set(id, m); return m;
  };
  // ---- station placement
  const groups = {}, tun = []; const put = (e, sx, sz, loc, grp) => {
    const d = e.n.endsWith(':d'), m = new THREE.Mesh((e.n[0] === 'F' || e.n === 'TF' ? -1 : 1) * sx * sz < 0 ? (e.flip ||= unmirror(e)) : e.geo, mk(d ? 'std' : 'st', e.u, { uUv: { value: new THREE.Vector3(1 / e.u, 0, 0) } })); m.matrixAutoUpdate = false; m.matrix.makeScale(e.s * sx, e.s, e.s * sz).setPosition(e.c[0] * sx + loc[0], e.c[1], e.c[2] * sz + loc[2]); m.matrixWorldNeedsUpdate = true; m.layers.set(d ? 1 : 0); if (d) m.renderOrder = 2; m.name = e.n; (groups[grp] ||= new THREE.Group()).add(m); return m;
  };
  for (const e of st) {
    const n = e.n; if (n === 'T7' || n === 'TF') continue; const G = n[0] === 'U' ? (n[2] === 'S' ? 'S' : n[2] === 'F' ? 'F' : n[2] === 'L' ? 'L' : 'M') : n === 'M:low' ? 'L' : n[0];
    for (const [sx, sz] of n[0] === 'U' ? [[1, 1]] : n[0] === 'F' ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 1], [1, -1]]) put(e, sx, sz, [0, 0, 0], G);
  }
  const T7 = st.find(e => e.n === 'T7'), TF = st.find(e => e.n === 'TF');
  for (const end of [1, -1]) for (let k = 0; k < NT; k++) for (const s of [1, -1]) { tun.push({ end, k, zone: 'S', m: put(T7, 1, s, [0, 0, 0], 'TS'), e: T7 }); tun.push({ end, k, zone: 'F', m: put(TF, s, 1, [0, 0, 0], 'TF'), e: TF, s }); }
  function tunnels(zone, end, first) { for (const t of tun) if (t.zone === zone && t.end === end) { const o = end > 0 ? HALF + (first + t.k) * MOD : -HALF - (first + t.k + 1) * MOD; if (t.o === o) continue; t.o = o; const e = t.m.matrix.elements; if (zone === 'S') e[12] = t.e.c[0] + o; else e[14] = t.e.c[2] + o; t.m.matrixWorldNeedsUpdate = true; } }
  for (const z of ['S', 'F']) for (const e of [1, -1]) tunnels(z, e, 0);
  for (const g of Object.values(groups)) { g.matrixAutoUpdate = false; scene.add(g); }
  return { U, mk, J, groups, tunnels, cars: { A: cA, Bc: cBc, Bm: cBm }, st, L, M };
}

// ------------------------------------------------------------------ walking
export class Nav {
  constructor(J) {
    const mir = z => z === 'F' ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : z === 'U' ? [[1, 1]] : [[1, 1], [1, -1]], fl = (a, b, s) => s > 0 ? [a, b] : [-b, -a];
    this.F = []; this.R = []; this.B = [];
    for (const [x0, x1, z0, z1, y, zn, holes] of J.floors) for (const [sx, sz] of mir(zn)) { const X = fl(x0, x1, sx), Z = fl(z0, z1, sz); this.F.push({ x0: X[0] - .03, x1: X[1] + .03, z0: Z[0], z1: Z[1], y, h: holes.map(h => [...fl(h[0], h[1], sx), ...fl(h[2], h[3], sz)]) }); }
    for (const [x0, x1, z0, z1, y0, y1, zn] of J.ramps) for (const [sx, sz] of mir(zn[0])) { const X = fl(x0, x1, sx), Z = fl(z0, z1, sz), al = zn.length > 1; const f = al ? sz < 0 : sx < 0; this.R.push({ x0: X[0], x1: X[1], z0: Z[0], z1: Z[1], y0: f ? y1 : y0, y1: f ? y0 : y1, al }); }
    // handrails and side walls that climb with each stair: both edges, and down the middle of the wide ones (the Flushing stair is two halves, so its edges already include the middle)
    this.S = this.R.flatMap(r => { const [a, b, c, d] = r.al ? [r.z0, r.z1, r.x0, r.x1] : [r.x0, r.x1, r.z0, r.z1]; return [[c - .08, c + (r.al ? .06 : .02)], [d - (r.al ? .06 : .02), d + .08], ...(r.al ? [] : [[(c + d) / 2 - .03, (c + d) / 2 + .03]])].map(([m, n]) => ({ r, a, b, q: r.al ? [m, n, 0, 0, a - .4, b + .4] : [a - .4, b + .4, 0, 0, m, n] })); });
    for (const [x0, x1, y0, y1, z0, z1, zn] of J.block) for (const [sx, sz] of mir(zn)) this.B.push([...fl(x0, x1, sx), y0, y1, ...fl(z0, z1, sz)]);
  }
  // stairs win over the ground, and the ground underneath a staircase is not somewhere you can stand
  height(x, z, y, up = .5, dn = .62) {
    let b = null, bd = 9, under = -99; this.ramp = 0;
    for (const r of this.R) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const t = r.al ? (z - r.z0) / (r.z1 - r.z0) : (x - r.x0) / (r.x1 - r.x0), h = r.y0 + (r.y1 - r.y0) * t, d = h - y; if (d < up && d > -dn && Math.abs(d) < bd) { bd = Math.abs(d); b = h; this.ramp = r; } under = Math.max(under, Math.min(r.y0, r.y1)); }
    if (b !== null) return b;
    for (const f of this.F) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && Math.abs(f.y - under) > .2 && !f.h.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3])) { const d = f.y - y; if (d < up && d > -dn && Math.abs(d) < bd) { bd = Math.abs(d); b = f.y; } }
    return b;
  }
  push(p, r) {
    for (let it = 0; it < 2; it++) {
      for (const b of this.B) if (p.y + 1.55 >= b[2] && p.y + .35 <= b[3]) this.shove(p, r, b);
      for (const s of this.S) { const t = Math.min(1, Math.max(0, ((s.r.al ? p.z : p.x) - s.a) / (s.b - s.a))); if (Math.abs(s.r.y0 + (s.r.y1 - s.r.y0) * t - p.y) < 1) this.shove(p, r, s.q); }
    }
  }
  shove(p, r, b) {
    const cx = Math.max(b[0], Math.min(p.x, b[1])), cz = Math.max(b[4], Math.min(p.z, b[5])), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) return;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; } else { const e = [p.x - b[0] + r, b[1] - p.x + r, p.z - b[4] + r, b[5] - p.z + r], i = e.indexOf(Math.min(...e)); if (i === 0) p.x = b[0] - r; else if (i === 1) p.x = b[1] + r; else if (i === 2) p.z = b[4] - r; else p.z = b[5] + r; }
  }
}

export function screenMat(U, map, gain) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SVERT, fragmentShader: SFRAG, uniforms: { uMap: { value: map }, uGain: { value: gain }, uLite: U.uLite } }); }
