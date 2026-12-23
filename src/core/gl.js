// Thin WebGL2 layer: capabilities, programs, textures, targets, vertex arrays.
export let gl = null;
export const caps = {};
export function initGL(canvas) {
  const o = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, desynchronized: false };
  gl = canvas.getContext('webgl2', o); if (!gl) return null;
  const e = (n) => gl.getExtension(n);
  caps.cbf = e('EXT_color_buffer_float') || e('EXT_color_buffer_half_float');
  e('OES_texture_float_linear'); e('EXT_float_blend');
  caps.aniso = e('EXT_texture_filter_anisotropic'); caps.maxAniso = caps.aniso ? gl.getParameter(caps.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  caps.multi = e('WEBGL_multi_draw'); caps.par = e('KHR_parallel_shader_compile'); caps.timer = e('EXT_disjoint_timer_query_webgl2');
  caps.s3tc = e('WEBGL_compressed_texture_s3tc'); caps.s3srgb = e('WEBGL_compressed_texture_s3tc_srgb'); caps.rgtc = e('EXT_texture_compression_rgtc');
  const d = e('WEBGL_debug_renderer_info'); caps.renderer = String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  caps.units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS); caps.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE); caps.max3d = gl.getParameter(gl.MAX_3D_TEXTURE_SIZE); caps.maxDraw = gl.getParameter(gl.MAX_DRAW_BUFFERS);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  return gl;
}

// ---------------------------------------------------------------- programs
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;precision highp samplerCube;precision highp sampler2DShadow;precision highp sampler2DArrayShadow;precision highp usampler2D;\n';
let chunks = {};
export const setChunks = (c) => { chunks = c; };
const resolve = (s, seen = new Set()) => s.replace(/^[ \t]*#include "([^"]+)"/gm, (_, n) => { if (seen.has(n)) return ''; seen.add(n); if (chunks[n] == null) throw new Error('missing shader chunk ' + n); return resolve(chunks[n], seen); });
let current = null;
export const programs = [];
export class Program {
  constructor(name, src, defs = {}) {
    this.name = name; this.src = src; this.defs = defs; this.ok = false; this.loc = {}; this.unit = {}; this.nu = 0;
    const d = Object.entries(defs).filter(([, v]) => v !== false && v != null).map(([k, v]) => `#define ${k} ${v === true ? 1 : v}\n`).join('');
    const body = resolve(src);
    this.vs = this.sh(gl.VERTEX_SHADER, HEAD + '#define VERT 1\n' + d + body); this.fs = this.sh(gl.FRAGMENT_SHADER, HEAD + '#define FRAG 1\n' + d + body);
    const p = (this.p = gl.createProgram()); gl.attachShader(p, this.vs); gl.attachShader(p, this.fs); gl.linkProgram(p); programs.push(this);
  }
  sh(t, s) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); return h; }
  get ready() { return this.ok || !caps.par || gl.getProgramParameter(this.p, caps.par.COMPLETION_STATUS_KHR); }
  finish() {
    if (this.ok) return this; const p = this.p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = (h) => { const l = gl.getShaderInfoLog(h) || ''; const m = /ERROR: \d+:(\d+)/.exec(l); const src = gl.getShaderSource(h).split('\n'); return l + (m ? '\n' + src.slice(Math.max(0, m[1] - 3), +m[1] + 1).map((x, i) => (+m[1] - 2 + i) + ': ' + x).join('\n') : ''); };
      throw new Error(`Program ${this.name}: ${gl.getProgramInfoLog(p)}\nVS ${log(this.vs)}\nFS ${log(this.fs)}`);
    }
    gl.deleteShader(this.vs); gl.deleteShader(this.fs);
    gl.useProgram(p); current = this;
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''), l = gl.getUniformLocation(p, a.name); if (!l) continue;
      const S = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.UNSIGNED_INT_SAMPLER_2D];
      if (S.includes(a.type)) { this.unit[nm] = { u: this.nu, t: a.type }; gl.uniform1i(l, this.nu++); } else this.loc[nm] = { l, t: a.type, n: a.size };
    }
    const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
    this.ok = true; return this;
  }
  use() { if (!this.ok) this.finish(); if (current !== this) { gl.useProgram(this.p); current = this; } return this; }
  set(n, v) {
    const u = this.loc[n]; if (!u) return this; const l = u.l;
    switch (u.t) {
      case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break;
      case gl.INT: case gl.BOOL: typeof v === 'number' || typeof v === 'boolean' ? gl.uniform1i(l, +v) : gl.uniform1iv(l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break;
      default: throw new Error('uniform type ' + n);
    }
    return this;
  }
  once(n, v) { if ((this.last ||= {})[n] === v) return this; this.last[n] = v; return this.set(n, v); } // for tables that never change in place
  tex(n, t, sampler = null) { const u = this.unit[n]; if (!u) return this; if (!t) throw new Error(`${this.name}: null texture ${n}`); bindTex(u.u, t.target, t.id, sampler); return this; }
}
export const resetProgram = () => { current = null; };
const bound = [];
export function bindTex(unit, target, id, sampler = null) {
  const b = (bound[unit] ||= {}); if (b.id !== id) { gl.activeTexture(gl.TEXTURE0 + unit); if (b.target && b.target !== target) gl.bindTexture(b.target, null); gl.bindTexture(target, id); b.id = id; b.target = target; }
  if (b.s !== sampler) { gl.bindSampler(unit, sampler); b.s = sampler; }
}
export function unbindAll() { for (let i = 0; i < bound.length; i++) if (bound[i]?.id) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(bound[i].target, null); gl.bindSampler(i, null); bound[i] = {}; } }

// ---------------------------------------------------------------- textures
export const FMT = () => ({
  rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 4], srgb8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, 4], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 8], rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT, 4],
  r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT, 2], r32f: [gl.R32F, gl.RED, gl.FLOAT, 4], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT, 16], r11f: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT, 4], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE, 1], rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE, 2],
  d32f: [gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT, 4], d24: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, 4], d16: [gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, 2],
  bc1s: [caps.s3srgb?.COMPRESSED_SRGB_S3TC_DXT1_EXT, 0, 0, 0.5], bc3s: [caps.s3srgb?.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT, 0, 0, 1], rgba32ui: [gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 16],
});
export let gpuBytes = 0; export const texLog = [];
export class Tex {
  // opts: {w,h,d,layers,fmt,mips,filter:'linear'|'nearest',wrap:'clamp'|'repeat',aniso,data}
  constructor(o) {
    this.o = o; const F = FMT()[o.fmt]; this.f = F; this.w = o.w; this.h = o.h; this.d = o.d || o.layers || 0;
    this.target = o.d ? gl.TEXTURE_3D : o.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    this.levels = o.mips ? (o.mips === true ? 1 + Math.floor(Math.log2(Math.max(o.w, o.h))) : o.mips) : 1;
    this.id = gl.createTexture(); this.bind();
    if (this.d) gl.texStorage3D(this.target, this.levels, F[0], o.w, o.h, this.d); else gl.texStorage2D(this.target, this.levels, F[0], o.w, o.h);
    const lin = o.filter !== 'nearest'; const T = this.target;
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, this.levels > 1 ? (lin ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_NEAREST) : lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
    const w = o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, w); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w); if (o.d) gl.texParameteri(T, gl.TEXTURE_WRAP_R, w);
    if (o.aniso && caps.aniso) gl.texParameterf(T, caps.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, caps.maxAniso));
    if (o.data) this.data(o.data);
    this.bytes = o.w * o.h * (this.d || 1) * F[3] * (this.levels > 1 ? 1.33 : 1); gpuBytes += this.bytes; if (DEV) texLog.push([this.bytes / 1e6 | 0, `${o.w}x${o.h}x${this.d || 1} ${o.fmt}`]);
  }
  bind() { gl.activeTexture(gl.TEXTURE0); bindTex(0, this.target, this.id, null); return this; }
  data(a, lvl = 0) { this.bind(); const F = this.f; if (this.d) gl.texSubImage3D(this.target, lvl, 0, 0, 0, this.w >> lvl, this.h >> lvl, this.d, F[1], F[2], a); else gl.texSubImage2D(this.target, lvl, 0, 0, Math.max(1, this.w >> lvl), Math.max(1, this.h >> lvl), F[1], F[2], a); return this; }
  image(img, layer = 0, x = 0, y = 0) { this.bind(); gl.activeTexture(gl.TEXTURE0); const F = this.f; if (this.d) gl.texSubImage3D(this.target, 0, x, y, layer, img.width, img.height, 1, F[1], F[2], img); else gl.texSubImage2D(this.target, 0, x, y, img.width, img.height, F[1], F[2], img); return this; }
  mip() { this.bind(); gl.activeTexture(gl.TEXTURE0); gl.generateMipmap(this.target); return this; }
  free() { if (this.id) { for (const b of bound) if (b && b.id === this.id) b.id = null; gl.deleteTexture(this.id); gpuBytes -= this.bytes; this.id = null; } }
}
// ---------------------------------------------------------------- framebuffers
export class Target { // colour: [Tex | {tex, layer, level}], depth: Tex | {tex, layer}
  constructor(color = [], depth = null) {
    this.id = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.id); this.color = color; this.n = color.length;
    const at = (slot, c) => { const t = c.tex || c, l = c.level || 0; if (t.d) gl.framebufferTextureLayer(gl.FRAMEBUFFER, slot, t.id, l, c.layer || 0); else gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, t.id, l); };
    color.forEach((c, i) => at(gl.COLOR_ATTACHMENT0 + i, c)); if (depth) at(gl.DEPTH_ATTACHMENT, depth);
    gl.drawBuffers(color.length ? color.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    const c0 = color[0] || depth, t0 = c0.tex || c0, l0 = c0.level || 0; this.w = Math.max(1, t0.w >> l0); this.h = Math.max(1, t0.h >> l0);
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('incomplete framebuffer 0x' + s.toString(16));
  }
  bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, this.id); gl.viewport(0, 0, this.w, this.h); return this; }
  free() { gl.deleteFramebuffer(this.id); }
}
export const screen = (w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); };
let fsVao = null;
export function fullscreen() { if (!fsVao) fsVao = gl.createVertexArray(); gl.bindVertexArray(fsVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
export function buffer(data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); gpuBytes += typeof data === 'number' ? data : data.byteLength; return b; }
// attrs: [loc, size, type, normalized, stride, offset, divisor, integer]
export function vao(list, index) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v);
  for (const { buf, attrs } of list) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [l, n, t, nm, st, of, dv, int] of attrs) { gl.enableVertexAttribArray(l); int ? gl.vertexAttribIPointer(l, n, t, st, of) : gl.vertexAttribPointer(l, n, t, !!nm, st, of); if (dv) gl.vertexAttribDivisor(l, dv); } }
  if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); return v;
}
// ---------------------------------------------------------------- state cache
const st = {};
export function state({ depth = true, write = true, func = 'LEQUAL', cull = 'BACK', blend = null, color = true, offset = null } = {}) {
  if (st.depth !== depth) { depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); st.depth = depth; }
  if (st.write !== write) { gl.depthMask(write); st.write = write; }
  if (st.func !== func) { gl.depthFunc(gl[func]); st.func = func; }
  if (st.cull !== cull) { if (cull) { gl.enable(gl.CULL_FACE); gl.cullFace(gl[cull]); } else gl.disable(gl.CULL_FACE); st.cull = cull; }
  if (st.color !== color) { gl.colorMask(color, color, color, color); st.color = color; }
  const k = blend ? blend.join() : null; if (st.blend !== k) { if (blend) { gl.enable(gl.BLEND); blend.length === 4 ? gl.blendFuncSeparate(gl[blend[0]], gl[blend[1]], gl[blend[2]], gl[blend[3]]) : gl.blendFunc(gl[blend[0]], gl[blend[1]]); } else gl.disable(gl.BLEND); st.blend = k; }
  const o = offset ? offset.join() : null; if (st.offset !== o) { if (offset) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(offset[0], offset[1]); } else gl.disable(gl.POLYGON_OFFSET_FILL); st.offset = o; }
}
