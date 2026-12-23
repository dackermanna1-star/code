// Block-compresses finished sRGB texture arrays on the graphics card (BC1, or BC3 where alpha matters): an eighth to a quarter of the memory, and far fewer cache misses.
// The result is compared with the original; if anything about it looks wrong the uncompressed array is kept.
import { gl, caps, Program, Tex, Target, fullscreen, state } from '../core/gl.js';
import S from '../shaders/index.js';
const P = {};
export function compress(t, alpha = false) {
  if (!caps.s3srgb || t.w !== t.h || t.w < 64) return t; while (gl.getError()) { /* clear */ }
  const pr = (P[+alpha] ||= new Program('bc', S.bc, alpha ? { ALPHA: 1 } : {})), n = t.w >> 2, W = alpha ? n : n >> 1, size = alpha ? 16 : 8, L = []; let y = 0, off = 0;
  for (let l = 0; l < t.levels; l++) { const s = Math.max(1, t.w >> l), b = Math.max(1, (s + 3) >> 2), w = alpha ? b : Math.max(1, b >> 1); L.push({ s, b, w, y, off, bytes: b * b * size }); y += b; off += Math.max(16, b * b * size); }
  const at = new Tex({ w: W, h: y, fmt: 'rgba32ui', filter: 'nearest' }), fb = new Target([at]), out = new Tex({ ...t.o, data: null, fmt: alpha ? 'bc3s' : 'bc1s' }), buf = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, off, gl.STREAM_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  for (let k = 0; k < t.d; k++) {
    fb.bind(); state({ depth: false, write: false, cull: null, blend: null }); pr.use().tex('tS', t); for (const [l, m] of L.entries()) { gl.viewport(0, m.y, m.w, m.b); pr.set('uA', [l, k, m.y, 0]); fullscreen(); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); for (const m of L) gl.readPixels(0, m.y, m.w, m.b, gl.RGBA_INTEGER, gl.UNSIGNED_INT, m.off); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    out.bind(); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buf); L.forEach((m, l) => gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, k, m.s, m.s, 1, out.f[0], m.bytes, m.off)); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  }
  const ck = (P.check ||= new Program('bccheck', S.bc, { CHECK: 1 })), ct = new Tex({ w: t.d, h: 1, fmt: 'rgba8', filter: 'nearest' }), cf = new Target([ct]), px = new Uint8Array(t.d * 4); cf.bind(); state({ depth: false, write: false, cull: null, blend: null }); ck.use().tex('tS', t).tex('tC', out).set('uLast', t.levels - 1); fullscreen(); gl.readPixels(0, 0, t.d, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const err = gl.getError(), worst = Math.max(...px); for (const x of [cf, ct, fb, at]) x.free(); gl.deleteBuffer(buf); if (DEV) console.log(`compressed ${t.w}x${t.h}x${t.d} ${alpha ? 'bc3' : 'bc1'} worst ${worst} err ${err}`); if (err || worst > 26) { out.free(); return t; } t.free(); return out;
}
