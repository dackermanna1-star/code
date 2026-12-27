// Thin WebGL2 helpers.
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
  const clip = gl.getExtension('EXT_clip_control'); if (clip) clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT);
  gl.rev = !!clip; gl.multi = gl.getExtension('WEBGL_multi_draw'); gl.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); gl.getExtension('EXT_color_buffer_float'); return gl;
}
export function program(gl, vs, fs, name = '') {
  const p = gl.createProgram(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;precision highp sampler3D;\n' + s); gl.compileShader(o); gl.attachShader(p, o); return o; };
  const a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader ${name}: ${gl.getShaderInfoLog(a) || ''} ${gl.getShaderInfoLog(b) || ''} ${gl.getProgramInfoLog(p) || ''}`);
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(p, i).name; u[q.replace('[0]', '')] = gl.getUniformLocation(p, q); } return { p, u };
}
export function buffer(gl, data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b; }
// attribs: [location, size, type, normalized, stride, offset, divisor, integer]
export function vao(gl, sets, index) { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [buf, list] of sets) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [l, n, t, nz, st, of, dv] of list) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nz, st, of); if (dv) gl.vertexAttribDivisor(l, dv); } } if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); return v; }
export const MESH = gl => [[0, 4, gl.SHORT, false, 24, 0], [1, 3, gl.BYTE, true, 24, 8], [2, 1, gl.UNSIGNED_BYTE, true, 24, 11], [3, 2, gl.SHORT, false, 24, 12], [4, 3, gl.UNSIGNED_BYTE, true, 24, 16], [5, 1, gl.UNSIGNED_BYTE, false, 24, 19], [6, 4, gl.UNSIGNED_BYTE, false, 24, 20]];
export function mesh(gl, m) { const vb = buffer(gl, m.v), ib = buffer(gl, m.i, gl.ELEMENT_ARRAY_BUFFER), va = vao(gl, [[vb, MESH(gl)]], ib); return { va, vb, ib, n: m.ni, type: m.w === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, w: m.w, bytes: m.v.byteLength + m.i.byteLength, free() { gl.deleteVertexArray(va); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } }; }
export function texture(gl, w, h, ifmt, fmt, type, data, o = {}) {
  const t = gl.createTexture(), T = gl.TEXTURE_2D; gl.bindTexture(T, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const lv = o.mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(T, lv, ifmt, w, h); if (data) gl.texSubImage2D(T, 0, 0, 0, w, h, fmt, type, data);
  if (o.mip && data) gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : o.near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR); const w2 = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, w2); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w2); if (o.aniso && gl.aniso) gl.texParameterf(T, gl.aniso.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); return t;
}
export function target(gl, w, h, ifmt, depth) {
  const f = gl.createFramebuffer(), t = texture(gl, w, h, ifmt, 0, 0, null, {}); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d = null;
  if (depth) { d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); } return { f, t, d, w, h, free() { gl.deleteFramebuffer(f); gl.deleteTexture(t); if (d) gl.deleteTexture(d); } };
}
