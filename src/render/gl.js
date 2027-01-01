// Thin WebGL2 layer: programs with cached uniforms, textures, targets, one big uniform block.
export let gl = null; export const caps = {};
export function initGL(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
  caps.float = gl.getExtension('EXT_color_buffer_float'); caps.linear = gl.getExtension('OES_texture_float_linear'); caps.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); caps.par = gl.getExtension('KHR_parallel_shader_compile'); caps.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const d = gl.getExtension('WEBGL_debug_renderer_info'); caps.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; caps.units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS); caps.tex3d = gl.getParameter(gl.MAX_3D_TEXTURE_SIZE); return gl;
}
// fixed texture units, so shared maps are bound once per frame
export const UNIT = Object.fromEntries(['texA', 'texN', 'giSky', 'giSun', 'shadow', 'lshadow', 'skyLUT', 'cloudMap', 'gm', 'gnrm', 'roomMap', 'rainMap', 'noiseT', 'leafT', 'inst', 'hmT', 'tA', 'tB', 'tC', 'tD', 'tE', 'tF', 'noise3', 'milky', 'cloudOld'].map((n, i) => [n, i]));
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;
`;
const src = (type, s) => { const h = gl.createShader(type); gl.shaderSource(h, s); gl.compileShader(h); return h; };
export class Prog {
  constructor(name, vs, fs, def = '') { this.name = name; this.v = src(gl.VERTEX_SHADER, HEAD + def + vs); this.f = src(gl.FRAGMENT_SHADER, HEAD + def + fs); this.p = gl.createProgram(); gl.attachShader(this.p, this.v); gl.attachShader(this.p, this.f); gl.linkProgram(this.p); this.ok = false; }
  ready() { return this.ok || !caps.par || gl.getProgramParameter(this.p, caps.par.COMPLETION_STATUS_KHR); }
  finish() {
    if (this.ok) return this; if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) { const log = (gl.getShaderInfoLog(this.v) || '') + (gl.getShaderInfoLog(this.f) || '') + (gl.getProgramInfoLog(this.p) || ''); const m = /ERROR: \d+:(\d+)/.exec(log), s = gl.getShaderSource(gl.getShaderInfoLog(this.v) ? this.v : this.f).split('\n'); throw new Error(`shader ${this.name}: ${log}\n${m ? s.slice(Math.max(0, m[1] - 2), +m[1] + 1).join('\n') : ''}`); }
    this.u = {}; gl.useProgram(this.p); this.ns = 0; const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(this.p, i), loc = gl.getUniformLocation(this.p, a.name); if (!loc) continue; const nm = a.name.replace('[0]', ''); if (nm in UNIT) { gl.uniform1i(loc, UNIT[nm]); this.ns++; } else this.u[nm] = [loc, a.type]; }
    const b = gl.getUniformBlockIndex(this.p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(this.p, b, 0); gl.deleteShader(this.v); gl.deleteShader(this.f); this.ok = true; return this;
  }
  use() { gl.useProgram(this.p); return this; }
  set(n, ...v) { const q = this.u[n]; if (!q) return this; const a = v.length === 1 && v[0].length !== undefined ? v[0] : v; switch (q[1]) { case gl.FLOAT: gl.uniform1fv(q[0], a); break; case gl.FLOAT_VEC2: gl.uniform2fv(q[0], a); break; case gl.FLOAT_VEC3: gl.uniform3fv(q[0], a); break; case gl.FLOAT_VEC4: gl.uniform4fv(q[0], a); break; case gl.INT: case gl.BOOL: gl.uniform1iv(q[0], a); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(q[0], false, a instanceof Float32Array ? a : new Float32Array(a)); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(q[0], false, a); break; default: throw new Error('uniform type ' + n); } return this; }
}
const F = () => ({ R8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], RG8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE], RGBA8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], SRGBA8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE], R11: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT], R16F: [gl.R16F, gl.RED, gl.HALF_FLOAT], RG16F: [gl.RG16F, gl.RG, gl.HALF_FLOAT], RGBA16F: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], R32F: [gl.R32F, gl.RED, gl.FLOAT], RGBA32F: [gl.RGBA32F, gl.RGBA, gl.FLOAT], HALF4: [gl.RGBA16F, gl.RGBA, gl.FLOAT], D24: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], D16: [gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT] });
let FM = null; export const fmt = f => (FM ??= F())[f];
/** o: {w,h,d,f,data,filter:'n'|'l'|'m',wrap:'r'|'c',cmp,layers,levels,aniso} */
export function tex(o) {
  const t = gl.createTexture(), T = o.layers ? gl.TEXTURE_2D_ARRAY : o.d ? gl.TEXTURE_3D : gl.TEXTURE_2D, [I, E, Y] = fmt(o.f); gl.activeTexture(gl.TEXTURE0 + 31); gl.bindTexture(T, t);
  const lv = o.levels || (o.filter === 'm' ? Math.floor(Math.log2(Math.max(o.w, o.h))) + 1 : 1); if (o.d || o.layers) gl.texStorage3D(T, lv, I, o.w, o.h, o.d || o.layers); else gl.texStorage2D(T, lv, I, o.w, o.h);
  if (o.data) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (o.d || o.layers) gl.texSubImage3D(T, 0, 0, 0, 0, o.w, o.h, o.d || o.layers, E, Y, o.data); else gl.texSubImage2D(T, 0, 0, 0, o.w, o.h, E, Y, o.data); }
  const mag = o.filter === 'n' || !o.filter ? gl.NEAREST : gl.LINEAR; gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, o.filter === 'm' ? gl.LINEAR_MIPMAP_LINEAR : mag); const w = o.wrap === 'r' ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, o.wrapS === 'r' ? gl.REPEAT : w); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w); if (o.d) gl.texParameteri(T, gl.TEXTURE_WRAP_R, w);
  if (o.cmp) { gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } if (o.aniso && caps.aniso) gl.texParameterf(T, caps.aniso.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); if (o.filter === 'm' && o.data) gl.generateMipmap(T);
  return { t, T, w: o.w, h: o.h, f: o.f, E, Y };
}
export const bind = (name, t) => { gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(t.T, t.t); };
export function target(cols, depth = null) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0); if (cols.length) gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer ' + s.toString(16)); const r = cols[0] || depth; return { fb, w: r.w, h: r.h, cols, depth, c: cols[0] }; }
export const rt = (w, h, f, filter = 'l', o = {}) => target([tex({ w, h, f, filter, ...o })]);
export function free(...ts) { for (const t of ts) { if (!t) continue; if (t.fb) { gl.deleteFramebuffer(t.fb); t.cols.forEach(c => gl.deleteTexture(c.t)); if (t.depth) gl.deleteTexture(t.depth.t); } else gl.deleteTexture(t.t); } }
export const to = (t, w = t?.w, h = t?.h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, w, h); };
let evao = null; export const FSQ = `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;
export const tri = () => { evao ??= gl.createVertexArray(); gl.bindVertexArray(evao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
/** std140 block from [name,type,count] rows; all members are vec4 or mat4 so offsets are trivial */
export class Block {
  constructor(rows) { let o = 0; this.at = {}; let s = 'layout(std140) uniform Frame {\n'; for (const [n, t, c] of rows) { this.at[n] = o; o += (t === 'mat4' ? 16 : 4) * (c || 1); s += `  ${t} ${n}${c ? `[${c}]` : ''};\n`; } this.glsl = s + '};\n'; this.d = new Float32Array(o); this.b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.b); gl.bufferData(gl.UNIFORM_BUFFER, o * 4, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.b); }
  set(n, v, i = 0) { this.d.set(v, this.at[n] + i); }
  flush() { gl.bindBuffer(gl.UNIFORM_BUFFER, this.b); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.d); }
}
