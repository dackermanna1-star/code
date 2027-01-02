// Thin WebGL2 layer: programs with cached uniforms, textures, targets, static/dynamic meshes.
export let gl = null;
export const caps = { maxSamples: 4, aniso: 1, anisoExt: null, renderer: '' };

/** Fixed texture units shared by all programs, so binding once per frame is enough. */
export const UNIT = { uAlb: 0, uNrm: 1, uDamage: 2, uGI0: 3, uGI1: 4, uCells: 5, uVis: 6, uShadow: 7, uShadowDyn: 8, uPrev: 9, uPrevDepth: 10, uMats: 11, uGrunge: 12, uNoise3: 13, uDecals: 14, uWet: 15,
  uInst: 16, uSmoke: 17, uFire: 18, uBlast: 19, uPuff: 20, uTex: 21, uTex2: 22, uDepth: 23, uAO: 24, uVol: 25, uBloom: 26, uExpo: 27, uDistort: 28, uBits: 29 };
const SCRATCH = 31;

export function initGL(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Floating point render targets are not supported.');
  caps.maxSamples = gl.getParameter(gl.MAX_SAMPLES);
  const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) { caps.anisoExt = a; caps.aniso = gl.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT); }
  const d = gl.getExtension('WEBGL_debug_renderer_info'); caps.renderer = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  return gl;
}

const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp usampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
export class Program {
  constructor(name, vs, fs, defs = '') {
    this.name = name; this.u = new Map();
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, HEAD + defs + '\n' + s); gl.compileShader(o); return o; };
    this.v = sh(gl.VERTEX_SHADER, vs); this.f = sh(gl.FRAGMENT_SHADER, fs); this.src = [vs, fs, defs];
    const p = this.p = gl.createProgram(); gl.attachShader(p, this.v); gl.attachShader(p, this.f); gl.linkProgram(p);
  }
  /** Link status is queried lazily so the driver can compile in parallel. */
  ready() {
    if (this.ok) return this;
    const p = this.p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const bad = [this.v, this.f].filter(s => !gl.getShaderParameter(s, gl.COMPILE_STATUS)).map(s => { const log = gl.getShaderInfoLog(s), src = gl.getShaderSource(s).split('\n'); const n = +(log.match(/0:(\d+)/) || [])[1]; return log + '\n' + src.slice(Math.max(0, n - 3), n + 2).map((l, i) => `${n - 2 + i}: ${l}`).join('\n'); });
      throw new Error(`Shader "${this.name}": ${bad.join('\n') || gl.getProgramInfoLog(p)}`);
    }
    gl.useProgram(p);
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''), l = gl.getUniformLocation(p, a.name); if (!l) continue; this.u.set(nm, l); if (nm in UNIT) gl.uniform1i(l, UNIT[nm]); }
    const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
    this.ok = true; return this;
  }
  use() { this.ready(); gl.useProgram(this.p); return this; }
  f1(n, a) { const l = this.u.get(n); if (l) gl.uniform1f(l, a); return this; }
  i1(n, a) { const l = this.u.get(n); if (l) gl.uniform1i(l, a); return this; }
  f2(n, a, b) { const l = this.u.get(n); if (l) gl.uniform2f(l, a, b); return this; }
  f3(n, a, b, c) { const l = this.u.get(n); if (l) gl.uniform3f(l, a, b, c); return this; }
  f4(n, a, b, c, d) { const l = this.u.get(n); if (l) gl.uniform4f(l, a, b, c, d); return this; }
  fv4(n, v) { const l = this.u.get(n); if (l) gl.uniform4fv(l, v); return this; }
  mat(n, m) { const l = this.u.get(n); if (l) gl.uniformMatrix4fv(l, false, m); return this; }
}

const FMT = {
  rgba8: ['RGBA8', 'RGBA', 'UNSIGNED_BYTE'], srgb8: ['SRGB8_ALPHA8', 'RGBA', 'UNSIGNED_BYTE'], r8: ['R8', 'RED', 'UNSIGNED_BYTE'], rg8: ['RG8', 'RG', 'UNSIGNED_BYTE'], r8ui: ['R8UI', 'RED_INTEGER', 'UNSIGNED_BYTE'],
  rgba16f: ['RGBA16F', 'RGBA', 'HALF_FLOAT'], r11: ['R11F_G11F_B10F', 'RGB', 'HALF_FLOAT'], rg16f: ['RG16F', 'RG', 'HALF_FLOAT'], r16f: ['R16F', 'RED', 'HALF_FLOAT'], rgba32f: ['RGBA32F', 'RGBA', 'FLOAT'],
  depth: ['DEPTH_COMPONENT32F', 'DEPTH_COMPONENT', 'FLOAT'], depth24: ['DEPTH_COMPONENT24', 'DEPTH_COMPONENT', 'UNSIGNED_INT'], depth16: ['DEPTH_COMPONENT16', 'DEPTH_COMPONENT', 'UNSIGNED_SHORT'],
};
/** o: {w,h,d?,fmt,array?,mips?,filter?:'nearest'|'linear',wrap?:'repeat'|'clamp',compare?,data?,aniso?} */
export function texture(o) {
  const t = { ...o, tex: gl.createTexture(), target: o.array ? gl.TEXTURE_2D_ARRAY : o.d ? gl.TEXTURE_3D : gl.TEXTURE_2D };
  const [i, f, ty] = FMT[o.fmt].map(k => gl[k]); t.f = f; t.ty = ty;
  gl.activeTexture(gl.TEXTURE0 + SCRATCH); gl.bindTexture(t.target, t.tex);
  const lv = o.mips ? Math.floor(Math.log2(Math.max(o.w, o.h))) + 1 : 1;
  if (t.target === gl.TEXTURE_2D) gl.texStorage2D(t.target, lv, i, o.w, o.h); else gl.texStorage3D(t.target, lv, i, o.w, o.h, o.d);
  const lin = (o.filter || 'linear') === 'linear', w = o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(t.target, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(t.target, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(t.target, gl.TEXTURE_WRAP_S, w); gl.texParameteri(t.target, gl.TEXTURE_WRAP_T, w); if (o.d) gl.texParameteri(t.target, gl.TEXTURE_WRAP_R, w);
  if (o.compare) { gl.texParameteri(t.target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(t.target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  if (o.aniso && caps.anisoExt) gl.texParameterf(t.target, caps.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, caps.aniso));
  if (o.data) upload(t, o.data);
  return t;
}
export function upload(t, data) {
  gl.activeTexture(gl.TEXTURE0 + SCRATCH); gl.bindTexture(t.target, t.tex);
  if (t.target === gl.TEXTURE_2D) gl.texSubImage2D(t.target, 0, 0, 0, t.w, t.h, t.f, t.ty, data); else gl.texSubImage3D(t.target, 0, 0, 0, 0, t.w, t.h, t.d, t.f, t.ty, data);
}
export const mipmap = t => { gl.activeTexture(gl.TEXTURE0 + SCRATCH); gl.bindTexture(t.target, t.tex); gl.generateMipmap(t.target); };
export function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(t.target, t.tex); }
export const freeTex = t => t && gl.deleteTexture(t.tex);

/** Framebuffer from colour textures (or [tex, layer]) and an optional depth texture. */
export function target(colors, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  const att = (a, t) => Array.isArray(t) ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, a, t[0].tex, 0, t[1]) : gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, t.tex, 0);
  colors.forEach((c, i) => att(gl.COLOR_ATTACHMENT0 + i, c));
  if (colors.length > 1) gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); else if (!colors.length) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  if (depth) att(gl.DEPTH_ATTACHMENT, depth);
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer incomplete 0x' + s.toString(16));
  const r = colors[0] ? (Array.isArray(colors[0]) ? colors[0][0] : colors[0]) : depth;
  return { f, w: r.w, h: r.h };
}
export function msaaTarget(w, h, samples, colorFmt) {
  const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl[FMT[colorFmt][0]], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('MSAA target incomplete');
  return { f, w, h, free() { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); } };
}
export function to(t, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, w || t.w, h || t.h); }
let fsVao = null;
export function tri() { if (!fsVao) fsVao = gl.createVertexArray(); gl.bindVertexArray(fsVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
export const FS_VS = `out vec2 vUV;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUV=p*.5+.5;gl_Position=vec4(p,0,1);}`;

/** Indexed mesh. attrs: [[loc, size, type, normalized, offset, integer?]...] */
export function mesh(vdata, idata, stride, attrs, usage = gl.STATIC_DRAW) {
  const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, vdata, usage); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idata, usage);
  for (const [l, n, t, no, off, int] of attrs) { gl.enableVertexAttribArray(l); int ? gl.vertexAttribIPointer(l, n, t, stride, off) : gl.vertexAttribPointer(l, n, t, no, stride, off); }
  gl.bindVertexArray(null);
  return { vao, vb, ib, n: idata.length, t32: idata instanceof Uint32Array, set(v, i) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, usage); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, usage); gl.bindVertexArray(null); this.n = i.length; this.t32 = i instanceof Uint32Array; },
    draw() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, this.n, this.t32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
}
