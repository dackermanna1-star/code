import * as THREE from '../vendor/three.module.min.js';

export async function fetchBin(url, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  let buf = new Uint8Array(await r.arrayBuffer()); onBytes?.(buf.length);
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    buf = new Uint8Array(await new Response(s).arrayBuffer());
  }
  return buf;
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// zig-zag delta coded u16 raster -> metres
function decodeHeights(b, m) {
  const n = m.n, N = n * n, out = new Float32Array(N), k = (m.hi - m.lo) / 65535; let col = 0;
  for (let y = 0; y < n; y++) {
    let v = 0;
    for (let x = 0; x < n; x++) {
      const i = y * n + x, z = b[i] | (b[N + i] << 8), d = (z >>> 1) ^ -(z & 1);
      if (x === 0) { col = (col + d) & 65535; v = col; } else v = (v + d) & 65535;
      out[i] = m.lo + v * k;
    }
  }
  return out;
}
function decodeMask(b, n) {
  const N = n * n, out = new Uint8Array(N * 4);
  for (let c = 0; c < 4; c++) for (let y = 0; y < n; y++) { let v = 0; for (let x = 0; x < n; x++) { const i = y * n + x; v = (v + b[c * N + i]) & 255; out[i * 4 + c] = v; } }
  return out;
}
function gradients(h, n, cell) { // dh/dx, dh/dz in [-4,4] -> RG8 inside RGBA8 (RG8 has no guaranteed mips in all drivers)
  const o = new Uint8Array(n * n * 2), k = 1 / (2 * cell), q = v => v < -4 ? 0 : v > 4 ? 255 : ((v + 4) * 31.875 + .5) | 0;
  for (let y = 0; y < n; y++) { const u = (y ? y - 1 : 0) * n, d = (y < n - 1 ? y + 1 : y) * n, r = y * n; for (let x = 0; x < n; x++) { const i = r + x; o[i * 2] = q((h[r + (x < n - 1 ? x + 1 : x)] - h[r + (x ? x - 1 : 0)]) * k); o[i * 2 + 1] = q((h[d + x] - h[u + x]) * k); } }
  return o;
}
function tex(data, n, format, type, mips) {
  const t = new THREE.DataTexture(data, n, n, format, type); t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = mips; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = mips ? 4 : 1; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Heightfield {
  static async load(base, onBytes) {
    const h = new Heightfield(); h.info = await (await fetch(base + 'terrain.json')).json(); const L = ['near', 'mid', 'far'];
    const [hs, ms] = await Promise.all([Promise.all(L.map(k => fetchBin(`${base}h_${k}.bin`, onBytes))), Promise.all(L.map(k => fetchBin(`${base}m_${k}.bin`, onBytes)))]);
    h.maps = L.map((k, i) => ({ ...h.info[k], h: decodeHeights(hs[i], h.info[k]), m: decodeMask(ms[i], h.info[k].mask) }));
    h.uniforms = {};
    h.maps.forEach((m, i) => {
      h.uniforms['tH' + i] = { value: tex(m.h, m.n, THREE.RedFormat, THREE.FloatType, false) };
      h.uniforms['tN' + i] = { value: tex(gradients(m.h, m.n, m.cell), m.n, THREE.RGFormat, THREE.UnsignedByteType, true) };
      h.uniforms['tM' + i] = { value: tex(m.m, m.mask, THREE.RGBAFormat, THREE.UnsignedByteType, true) };
    });
    return h;
  }
  // identical cubic B-spline to the shader, so feet and tree roots meet the rendered ground
  cubic(k, x, z) {
    const M = this.maps[k], n = M.n, h = M.h; let u = (x + n * M.cell / 2) / M.cell - .5, v = (z + n * M.cell / 2) / M.cell - .5;
    const iu = Math.floor(u), iv = Math.floor(v); u -= iu; v -= iv; const w = (t) => { const a = 1 - t; return [a * a * a / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * a * a * a - 6 * a * a + 4) / 6, t * t * t / 6]; };
    const wx = w(u), wy = w(v); let s = 0;
    for (let j = 0; j < 4; j++) { const y = Math.min(n - 1, Math.max(0, iv - 1 + j)) * n; let r = 0; for (let i = 0; i < 4; i++) r += wx[i] * h[y + Math.min(n - 1, Math.max(0, iu - 1 + i))]; s += wy[j] * r; }
    return s;
  }
  height(x, z) {
    const m = Math.max(Math.abs(x), Math.abs(z)), a = 1 - smooth(1750, 2030, m), b = 1 - smooth(13000, 16000, m); let h = 0;
    if (a > 0) h += a * this.cubic(0, x, z); if (a < 1 && b > 0) h += (1 - a) * b * this.cubic(1, x, z); if (a < 1 && b < 1) h += (1 - a) * (1 - b) * this.cubic(2, x, z); return h;
  }
  mask(x, z, c) { // nearest texel is plenty for scattering
    const k = Math.max(Math.abs(x), Math.abs(z)) < 1890 ? 0 : 1, M = this.maps[k], s = M.n * M.cell, n = M.mask, i = Math.min(n - 1, Math.max(0, ((x + s / 2) / s * n) | 0)), j = Math.min(n - 1, Math.max(0, ((z + s / 2) / s * n) | 0)); return M.m[(j * n + i) * 4 + c] / 255;
  }
}
