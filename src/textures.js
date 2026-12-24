import * as THREE from '../vendor/three.module.min.js';
import { fetchBin } from './heightfield.js';

// 256^2 tileable fbm, four independent channels, also kept on the CPU so scattering agrees with the shaders.
export function makeNoise(n = 256) {
  const out = new Uint8Array(n * n * 4);
  for (let c = 0; c < 4; c++) {
    const f = new Float32Array(n * n); let s = 1234567 + c * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let per = 4, a = 1; per <= 128; per *= 2, a *= .56) {
      const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = rnd() * 6.2832;
      const k = per / n; for (let y = 0; y < n; y++) { const v = y * k, j = Math.floor(v), fy = v - j, wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), j1 = (j + 1) % per; for (let x = 0; x < n; x++) { const u = x * k, i = Math.floor(u), fx = u - i, wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), i1 = (i + 1) % per, d = (a1, b1, px, py) => { const t = g[b1 * per + a1]; return Math.cos(t) * px + Math.sin(t) * py; }; const p = d(i, j, fx, fy) * (1 - wx) + d(i1, j, fx - 1, fy) * wx, q = d(i, j1, fx, fy - 1) * (1 - wx) + d(i1, j1, fx - 1, fy - 1) * wx; f[y * n + x] += a * (p * (1 - wy) + q * wy); } }
    }
    let m = 0, v = 0; for (const x of f) m += x; m /= f.length; for (const x of f) v += (x - m) ** 2; v = Math.sqrt(v / f.length);
    for (let i = 0; i < f.length; i++) out[i * 4 + c] = Math.max(0, Math.min(255, (.5 + (f[i] - m) / v * .165) * 255));
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return { tex: t, n, data: out };
}

export async function loadVolume(url, onBytes) { const d = await fetchBin(url, onBytes), t = new THREE.Data3DTexture(d, 64, 64, 64); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

// Images are decoded off the main thread and uploaded one layer at a time, straight into GL storage: no canvas
// round trip (which would premultiply alpha) and no JS-side copy of the pixels left behind.
async function bitmap(url, size, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const b = await r.blob(); onBytes?.(b.size);
  const o = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (size) Object.assign(o, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
  return createImageBitmap(b, o);
}
export async function loadTex(renderer, urls, { array = true, repeat = true, max = 0, aniso = 4, onBytes } = {}) {
  const gl = renderer.getContext(), T = array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, id = gl.createTexture(); let w = 0;
  const jobs = urls.map(async (u, i) => {
    let b = await bitmap(u, 0, onBytes); if (max && b.width > max) { b.close(); b = await bitmap(u, max); }
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(T, id); if (!w) { w = b.width; const l = Math.floor(Math.log2(w)) + 1; array ? gl.texStorage3D(T, l, gl.RGBA8, w, b.height, urls.length) : gl.texStorage2D(T, l, gl.RGBA8, w, b.height); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    array ? gl.texSubImage3D(T, 0, 0, 0, i, w, b.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, b) : gl.texSubImage2D(T, 0, 0, 0, w, b.height, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close();
  });
  await Promise.all(jobs); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(T, id); gl.generateMipmap(T); const wr = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wr); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(T, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const t = array ? new THREE.DataArrayTexture(null, w, w, urls.length) : new THREE.Texture(); t.version = 0; const p = renderer.properties.get(t); p.__webglTexture = id; p.__webglInit = true; p.__version = 0; return t;
}
