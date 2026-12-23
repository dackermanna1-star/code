// Loads the packed school (geometry, baked light, probes) and streams textures straight into GPU texture arrays.
import * as THREE from '../vendor/three.module.js';
const TYPES = { f32: Float32Array, i16: Int16Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array, u32: Uint32Array };

export async function fetchBytes(url, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  if (!r.body || !onBytes) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}

async function fromJson(url, onBytes) {
  const L = JSON.parse(new TextDecoder().decode(await fetchBytes(url, onBytes))), parts = L.map(s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; });
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}

export async function loadSchool(url, onBytes) {
  let b = await fetchBytes(url, onBytes).catch(() => null);
  if (!b || b[0] !== 0x1f || b[1] !== 0x8b) b = await fromJson(url.replace(/\.bin$/, '.json'), onBytes);   // some hosts do not serve .bin files (see tools/web_json.py)
  b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const head = new Uint32Array(b.buffer, b.byteOffset, 2), jl = head[1], meta = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + jl)).trimEnd()), base = 8 + jl, sec = {};
  for (const [k, [o, n, t]] of Object.entries(meta.sec)) sec[k] = new TYPES[t](b.buffer, b.byteOffset + base + o, n);
  return { meta, sec };
}

const attr = (a, n, norm = false) => new THREE.BufferAttribute(a, n, norm);
function geom(attrs, index) { const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, attrs[k]); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; }

/** Architecture: one shared vertex buffer, one index range per cell and layer (base, painted overlay, decals). */
export function buildArch({ meta, sec }) {
  const A = { position: attr(sec.aP, 3), aN: attr(sec.aN, 4, true), aT: attr(sec.aT, 4, true), uv: attr(sec.aU, 2), uv2: attr(sec.a2, 2, true), aC: attr(sec.aC, 4), aS: attr(sec.aS, 2) };
  return meta.arch.map(([cell, kind, start, count]) => ({ cell, kind, geometry: geom(A, sec.aI.slice(start, start + count)) }));
}

/** Props: expand every instance into merged per-cell buffers so that a whole room draws in a handful of calls. */
export function buildProps({ meta, sec }) {
  const { protos, inst, cellNames } = meta, NV = sec.pP.length / 4, NL = sec.lC.length / 4, P = (s, n, c, i) => s[c * n + i], out = [], buckets = new Map();
  let lo = 0; const lofs = inst.map(i => { const o = lo; lo += protos[i[0]][1]; return o; });
  inst.forEach((i, k) => { const key = i[8] >= 0 ? 'door' + i[8] : cellNames[i[1]]; if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(k); });
  for (const [key, list] of buckets) {
    list.sort((a, b) => inst[a][7] - inst[b][7]);
    let nv = 0; const ni = [0, 0, 0, 0, 0], big = [0, 0, 0, 0, 0]; for (const k of list) { const p = protos[inst[k][0]]; nv += p[1]; for (let g = 0; g < 5; g++) { ni[g] += p[8 + g]; if (!inst[k][7]) big[g] += p[8 + g]; } }
    const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), col = new Uint8Array(nv * 4), li = new Uint8Array(nv * 4), ld = new Int8Array(nv * 4), idx = ni.map(n => new Uint32Array(n)), w = [0, 0, 0, 0, 0]; let v = 0;
    for (const k of list) {
      const [pi, , x, y, z, ry, sc, , dyn] = inst[k], p = protos[pi], [vo, vc, io, , sz, u0, v0, us] = p, a = dyn >= 0 ? 0 : ry * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), q = sz / 32767 * sc, tx = dyn >= 0 ? 0 : x, ty = dyn >= 0 ? 0 : y, tz = dyn >= 0 ? 0 : z, L = lofs[k];
      for (let i = 0; i < vc; i++) {
        const j = vo + i, o = v + i, px = P(sec.pP, NV, 0, j) * q, py = P(sec.pP, NV, 1, j) * q, pz = P(sec.pP, NV, 2, j) * q, nx = P(sec.pN, NV, 0, j), nz = P(sec.pN, NV, 2, j);
        pos[o * 3] = c * px + s * pz + tx; pos[o * 3 + 1] = py + ty; pos[o * 3 + 2] = -s * px + c * pz + tz;
        nrm[o * 4] = Math.round(c * nx + s * nz); nrm[o * 4 + 1] = P(sec.pN, NV, 1, j); nrm[o * 4 + 2] = Math.round(-s * nx + c * nz); nrm[o * 4 + 3] = P(sec.pP, NV, 3, j);
        uv[o * 2] = P(sec.pU, NV, 0, j) / 32767 * us + u0; uv[o * 2 + 1] = P(sec.pU, NV, 1, j) / 32767 * us + v0;
        for (let m = 0; m < 4; m++) { col[o * 4 + m] = P(sec.pC, NV, m, j); li[o * 4 + m] = P(sec.lC, NL, m, L + i); ld[o * 4 + m] = P(sec.lD, NL, m, L + i); }
      }
      let r = io; for (let g = 0; g < 5; g++) { const n = p[8 + g], d = idx[g]; let e = w[g]; for (let i = 0; i < n; i++) d[e++] = sec.pI[r++] + v; w[g] = e; }
      v += vc;
    }
    const A = { position: attr(pos, 3), aN: attr(nrm, 4), uv: attr(uv, 2), aC: attr(col, 4), aL: attr(li, 4), aD: attr(ld, 4) };
    out.push({ key, door: key.startsWith('door') && key !== 'doors' ? +key.slice(4) : -1, groups: idx.map((ix, g) => ix.length ? { g, geometry: geom(A, ix), big: big[g], all: ix.length } : null).filter(Boolean) });
  }
  return out;
}

const pool = async (jobs, n) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) await jobs[i++](); })); };
export class Textures {
  constructor(renderer, onBytes) { this.r = renderer; this.gl = renderer.getContext(); this.onBytes = onBytes; this.aniso = this.gl.getExtension('EXT_texture_filter_anisotropic'); this.jobs = []; }
  array(w, h, n, fmt, { mips = true, repeat = true, aniso = 1, maxLod } = {}) {
    const gl = this.gl, t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY, lv = mips ? Math.min(maxLod ? maxLod + 1 : 99, Math.floor(Math.log2(Math.max(w, h))) + 1) : 1; gl.bindTexture(T, t); gl.texStorage3D(T, lv, gl[fmt], w, h, n);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const s of ['S', 'T']) gl.texParameteri(T, gl['TEXTURE_WRAP_' + s], repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (this.aniso && aniso > 1) gl.texParameterf(T, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); this.r.state.reset(); const e = new THREE.ExternalTexture(t); e.userData = { t, w, h, mips }; return e;
  }
  layer(tex, url, i) {
    this.jobs.push(async () => {
      const { t, w, h } = tex.userData, gl = this.gl, blob = new Blob([await fetchBytes(url, this.onBytes)], { type: url.endsWith('jpg') ? 'image/jpeg' : 'image/webp' }), opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
      let bm = await createImageBitmap(blob, opt); if (bm.width !== w) { const b2 = await createImageBitmap(bm, { ...opt, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); bm.close(); bm = b2; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); for (const [k, v] of [['UNPACK_PREMULTIPLY_ALPHA_WEBGL', false], ['UNPACK_FLIP_Y_WEBGL', false], ['UNPACK_COLORSPACE_CONVERSION_WEBGL', gl.NONE], ['UNPACK_ALIGNMENT', 4]]) gl.pixelStorei(gl[k], v);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, bm); bm.close(); this.r.state.reset();
    });
  }
  async run(n = 6) { await pool(this.jobs, n); this.jobs = []; }
  mip(tex) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.userData.t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this.r.state.reset(); }
}

const half = (() => { const f = new Float32Array(1), i = new Uint32Array(f.buffer); return v => { f[0] = v; const x = i[0], e = (x >> 23 & 255) - 112; if (e <= 0) return 0; return e >= 31 ? 0x7bff : (e << 10) | (x >> 13 & 1023); }; })();
/** Reflection probes: octahedral maps with a pre-integrated roughness lobe per mip level, traced offline. */
export function probeArray(tx, { meta, sec }) {
  const n = meta.probes.length, gl = tx.gl, tex = tx.array(128, 128, n, 'RGBA16F', { repeat: false, maxLod: 4 }), N = sec.pr.length / 4; let o = 0; gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.userData.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (let l = 0; l < 5; l++) { const R = 128 >> l, m = R * R * n, d = new Uint16Array(m * 4); for (let i = 0; i < m; i++) { const e = 2 ** (sec.pr[3 * N + o + i] - 128) / 255; for (let c = 0; c < 3; c++) d[i * 4 + c] = half(sec.pr[c * N + o + i] * e); d[i * 4 + 3] = 0x3c00; } gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, 0, R, R, n, gl.RGBA, gl.HALF_FLOAT, d); o += m; }
  tx.r.state.reset(); return tex;
}
/** Tileable four-channel fractal noise used for grime, gloss variation and dust density. */
export function noiseTexture(S = 256) {
  const d = new Uint8Array(S * S * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) { const f = new Float32Array(S * S); let amp = 1, tot = 0; for (let g = 4; g <= 128; g *= 2) { const t = Float32Array.from({ length: g * g }, rnd), s = S / g; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / s, v = y / s, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), k = (m, n) => t[(n % g) * g + (m % g)]; f[y * S + x] += amp * ((k(i, j) * (1 - p) + k(i + 1, j) * p) * (1 - q) + (k(i, j + 1) * (1 - p) + k(i + 1, j + 1) * p) * q); } tot += amp; amp *= .55; } for (let i = 0; i < S * S; i++) d[i * 4 + c] = Math.max(0, Math.min(255, ((f[i] / tot - .5) * 1.9 + .5) * 255)); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
