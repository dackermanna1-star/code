// Thin WebGL2 helpers.
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return null;
  gl.ext = { cbf: gl.getExtension('EXT_color_buffer_float'), chf: gl.getExtension('EXT_color_buffer_half_float'), lin: gl.getExtension('OES_texture_float_linear'), aniso: gl.getExtension('EXT_texture_filter_anisotropic') };
  return gl;
}
export function program(gl, vs, fs, name = '') {
  const p = gl.createProgram(), H = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp samplerCube;\n';
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, H + src); gl.compileShader(s); gl.attachShader(p, s); p[t] = s; }
  for (const [i, n] of ['aPos', 'aN', 'aT', 'aM', 'aLM', 'aFace'].entries()) gl.bindAttribLocation(p, i, n);
  gl.linkProgram(p); p.label = name; return p;
}
// Link status is queried late so drivers can compile in parallel.
export function finish(gl, p) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map(t => gl.getShaderInfoLog(p[t])).join('\n') + gl.getProgramInfoLog(p); throw new Error(`shader ${p.label}: ${log}`);
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
  p.u = u; return p;
}
export function texture(gl, w, h, ifmt, fmt, type, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, data = null, min = filter, levels = 1 } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, ifmt, w, h);
  if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, fmt, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  t.w = w; t.h = h; return t;
}
export function target(gl, texs, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  if (texs.length > 1) gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, depth);
  f.w = texs[0].w; f.h = texs[0].h; return f;
}
export const bind = (gl, unit, t, target = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); };
export const TRI_VS = 'out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,1.,1.);}';
