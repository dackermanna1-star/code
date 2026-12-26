// Deferred WebGL2 renderer: G-buffer > shadows > AO > lights > SSR > volumetrics > fog > transparents > TAA > DoF > bloom > grade
import { S } from './shaders.js';
import { mat4, v3, clamp, sat } from './math.js';

export const VSTRIDE = 32;
export class Renderer {
  constructor(canvas, opt = {}) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.preserve });
    if (!gl) throw new Error('This experience needs WebGL 2.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This device cannot render to floating point targets.');
    gl.getExtension('OES_texture_float_linear'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.q = { shadows: 3, shSize: 2048, ssr: true, dof: true, vol: 2, gi: 1, contact: 8, ...opt.quality }; this.scale = opt.scale ?? 1; this.frame = 0; this.reset = 1; this.W = this.H = 0; this.progs = {};
    this.ubo = gl.createBuffer(); this.ub = new Float32Array(136); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.ub.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);
    this.empty = gl.createVertexArray(); this.I = mat4.id(); this.stats = {};
    this.makeNoise(); this.makeShadows(); this.makeBones(); this.makeFx();
  }
  prog(name, vs, fs) {
    let p = this.progs[name]; if (p) return p; const gl = this.gl, P = gl.createProgram();
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(P, o); return o; }; const a = sh(gl.VERTEX_SHADER, S[vs]), b = sh(gl.FRAGMENT_SHADER, S[fs]); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(name + ': ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(P));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(P, i); if (k) { const l = gl.getUniformLocation(P, k.name); if (l) u[k.name.replace('[0]', '')] = l; } }
    const bi = gl.getUniformBlockIndex(P, 'Frame'); if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(P, bi, 0);
    return this.progs[name] = { P, u };
  }
  // names of everything, so programs can be compiled up front behind the loading screen
  static PROGS = [['geo', 'geoV', 'geoF'], ['skin', 'skinV', 'skinF'], ['dec', 'decV', 'decF'], ['sh', 'shV', 'nullF'], ['shL', 'shLV', 'shLF'], ['shSk', 'shSkV', 'nullF'], ['ao', 'fsv', 'aoF'], ['aoB', 'fsv', 'aoBlurF'], ['gi', 'fsv', 'giF'], ['giB', 'fsv', 'giBF'], ['amb', 'fsv', 'ambF'], ['light', 'fsv', 'lightF'], ['ssr', 'fsv', 'ssrF'], ['vol', 'fsv', 'volF'], ['comp', 'fsv', 'compF'], ['fx', 'fxV', 'fxF'], ['wat', 'watV', 'watF'], ['taa', 'fsv', 'taaF'], ['down', 'fsv', 'downF'], ['up', 'fsv', 'upF'], ['dof', 'fsv', 'dofF'], ['fin', 'fsv', 'finF']];
  tex(w, h, ifmt, fmt, type, filter, wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE); t.w = w; t.h = h; return t; }
  fbo(cols, depth) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); f.w = (cols[0] || depth).w; f.h = (cols[0] || depth).h; f.t = cols[0]; return f; }
  resize(cw, ch) {
    const gl = this.gl, w = Math.max(16, Math.round(cw * this.scale) & ~1), h = Math.max(16, Math.round(ch * this.scale) & ~1); if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; } this.cw = cw; this.ch = ch;
    if (w === this.W && h === this.H) return; this.W = w; this.H = h; this.reset = 1;
    if (this.rt) for (const k in this.rt) for (const f of [].concat(this.rt[k])) { if (f instanceof WebGLTexture) gl.deleteTexture(f); else { if (f.t) gl.deleteTexture(f.t); gl.deleteFramebuffer(f); } }
    const hf = (a, b, flt = gl.LINEAR) => this.tex(a, b, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, flt), dt = () => this.tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST), h2 = w >> 1, v2 = h >> 1;
    const r = this.rt = {}; r.t0 = this.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); r.t1 = hf(w, h, gl.NEAREST); r.t2 = hf(w, h, gl.NEAREST); r.d = dt(); r.d2 = dt(); r.g = this.fbo([r.t0, r.t1, r.t2], r.d); r.g.t = null; r.dec = this.fbo([r.t0, r.t1, r.t2], r.d); r.dec.t = null;
    r.hdr = this.fbo([hf(w, h)]); r.comp = this.fbo([hf(w, h)], r.d2); r.rain = this.fbo([hf(w, h)]); r.hist = [this.fbo([hf(w, h)]), this.fbo([hf(w, h)])]; r.copy = this.fbo([hf(h2, v2)]);
    r.ao = this.fbo([hf(h2, v2)]); r.ao2 = this.fbo([hf(h2, v2)]); r.ssr = this.fbo([hf(h2, v2)]); r.vol = this.fbo([hf(h2, v2)]); r.dof = this.fbo([hf(h2, v2)]); { const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); r.gi = [this.fbo([hf(a, b)]), this.fbo([hf(a, b)])]; r.gi2 = this.fbo([hf(a, b)]); } r.bl = []; for (let i = 0, a = h2, b = v2; i < 6; i++, a = Math.max(2, a >> 1), b = Math.max(2, b >> 1)) r.bl.push(this.fbo([hf(a, b)]));
  }
  makeNoise() {
    const gl = this.gl, N = 256, d = new Uint8Array(N * N * 4), rnd = s => { const o = new Float32Array(4096); let x = s; for (let i = 0; i < 4096; i++) { x = (x * 16807) % 2147483647; o[i] = x / 2147483647; } return o; };
    const L = rnd(77), val = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (m, n) => L[(((m % p) + p) % p * 61 + ((n % p) + p) % p * 127 + o * 331 + (((m % p) + p) % p) * (((n % p) + p) % p) * 7) & 4095]; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) { let s = 0, a = 1, t = 0; for (let o = 0, p = 4 << (c >> 1); o < 6 && p <= 128; o++, p *= 2) { s += val(x / N * p, y / N * p, p, o + c * 9) * a; t += a; a *= .55; } s = (s / t - .5) * 1.7 + .5; d[(y * N + x) * 4 + c] = clamp(s, 0, 1) * 255; }
    const t = this.tNoise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const M = 32, e = new Uint8Array(M * M * M), v3n = (x, y, z, p) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, q = z - k, h = (a, b, c) => L[((a % p) * 61 + (b % p) * 127 + (c % p) * 251 + (a % p) * (b % p) * 7 + (c % p) * (a % p) * 13) & 4095], s = u => u * u * (3 - 2 * u), a = s(f), b = s(g), c = s(q), m = (u, v, t) => u + (v - u) * t; return m(m(m(h(i, j, k), h(i + 1, j, k), a), m(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), m(m(h(i, j, k + 1), h(i + 1, j, k + 1), a), m(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c); };
    for (let z = 0; z < M; z++) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) e[(z * M + y) * M + x] = clamp(((v3n(x / 8, y / 8, z / 8, 4) * .6 + v3n(x / 4, y / 4, z / 4, 8) * .4) - .5) * 1.5 + .5, 0, 1) * 255;
    const u = this.tVol = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, u); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, M, M, M, 0, gl.RED, gl.UNSIGNED_BYTE, e); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  makeShadows() {
    const gl = this.gl, n = this.q.shadows, s = this.q.shSize, t = this.tSh = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, s, s, Math.max(1, n));
    this.shF = []; for (let i = 0; i < n; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, t, 0, i); gl.drawBuffers([gl.NONE]); this.shF.push(f); }
    const smp = (cmp) => { const o = gl.createSampler(); const l = cmp ? gl.LINEAR : gl.NEAREST; gl.samplerParameteri(o, gl.TEXTURE_MIN_FILTER, l); gl.samplerParameteri(o, gl.TEXTURE_MAG_FILTER, l); gl.samplerParameteri(o, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(o, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.samplerParameteri(o, gl.TEXTURE_COMPARE_MODE, cmp ? gl.COMPARE_REF_TO_TEXTURE : gl.NONE); if (cmp) gl.samplerParameteri(o, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return o; }; this.smpR = smp(false); this.smpC = smp(true);
  }
  makeBones() { const gl = this.gl; this.bw = 256; this.bh = 64; this.tB = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tB); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.bw, this.bh); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
  // data: bones*3*vec4 current followed by previous frame
  setBones(row, data) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, data.length / 4, 1, gl.RGBA, gl.FLOAT, data); }
  makeFx() { const gl = this.gl; this.fxB = gl.createBuffer(); this.fxV = gl.createVertexArray(); gl.bindVertexArray(this.fxV); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxB); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); }
  mesh(g) { // g: {v:ArrayBuffer, i:Uint32Array, lo, hi}
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);
    const a = (i, n, t, nm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, nm, VSTRIDE, o); }; a(0, 3, gl.FLOAT, false, 0); a(1, 4, gl.BYTE, true, 12); a(2, 2, gl.FLOAT, false, 16); a(3, 4, gl.UNSIGNED_BYTE, true, 24); a(4, 4, gl.UNSIGNED_BYTE, true, 28); gl.bindVertexArray(null);
    return { vao, n: g.i.length, lo: g.lo, hi: g.hi, vb, ib };
  }
  free(m) { const gl = this.gl; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); }
  skinMesh(c) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = (i, n, t, nm, d, int) => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); int ? gl.vertexAttribIPointer(i, n, t, 0, 0) : gl.vertexAttribPointer(i, n, t, nm, 0, 0); };
    b(0, 3, gl.FLOAT, false, c.pos); b(1, 4, gl.BYTE, true, c.nrm); b(2, 2, gl.FLOAT, false, c.uv); b(3, 4, gl.BYTE, false, c.si, true); b(4, 4, gl.UNSIGNED_BYTE, true, c.sw); b(5, 4, gl.UNSIGNED_BYTE, true, c.ex); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: c.idx.length };
  }
  image(bmp, { mip = true, wrap } = {}) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (!wrap) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); } if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
  imageArray(bmps, size) { const gl = this.gl, t = gl.createTexture(), n = bmps.length; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1, gl.RGBA8, size, size, n); bmps.forEach((b, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, b)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; }

  use(name) { const e = Renderer.PROGS.find(p => p[0] === name), p = this.prog(...e); this.gl.useProgram(p.P); return p.u; }
  bind(unit, t, loc, target, smp) { const gl = this.gl; if (loc === undefined) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, t); gl.bindSampler(unit, smp || null); gl.uniform1i(loc, unit); }
  target(f, clear) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, f.w, f.h); if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  // the eight lamps that matter most to what hangs in the air in front of the camera
  fxLamps(p, L, C) {
    const gl = this.gl, A = this.fl || (this.fl = [0, 1, 2, 3].map(() => new Float32Array(32))), M = this.fm || (this.fm = new Float32Array(64)); for (const a of A) a.fill(0);
    const S = L.filter(l => l.type !== 4 && l.type !== 2 && !l.soften && (l.spec ?? 1) > 0).map(l => [l, l.I * Math.max(...l.c) * (l._s >= 0 ? 2 : 1) / (4 + Math.max(0, v3.len(v3.sub(l.p, C.at)) - l.r * .3) ** 2)]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    S.forEach(([l], i) => { const d = l.d || [0, -1, 0]; A[0].set([...l.p, l.r], i * 4); A[1].set([l.c[0] * l.I, l.c[1] * l.I, l.c[2] * l.I, l._s], i * 4); A[2].set([d[0], d[1], d[2], l.co ?? 0], i * 4); A[3].set([l.ci ?? 1, l.type, 0, 0], i * 4); if (l._s >= 0) M.set(l._m, l._s * 16); });
    gl.uniform4fv(p.fA, A[0]); gl.uniform4fv(p.fB, A[1]); gl.uniform4fv(p.fC, A[2]); gl.uniform4fv(p.fD, A[3]); gl.uniformMatrix4fv(p.fM, false, M); gl.uniform1i(p.fN, S.length);
  }
  tri() { this.gl.bindVertexArray(this.empty); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  frustum(m) { const p = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const a = [m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]], l = Math.hypot(a[0], a[1], a[2]); p.push(a.map(x => x / l)); } return p; }
  boxIn(F, lo, hi) { for (const p of F) if (p[0] * (p[0] > 0 ? hi[0] : lo[0]) + p[1] * (p[1] > 0 ? hi[1] : lo[1]) + p[2] * (p[2] > 0 ? hi[2] : lo[2]) + p[3] < 0) return false; return true; }
  sphIn(F, c, r) { for (const p of F) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true; }
  // screen-space scissor for a light sphere
  sciss(c, r, w, h) { const m = this.VP; let x0 = 1, y0 = 1, x1 = -1, y1 = -1; for (let i = 0; i < 8; i++) { const p = [c[0] + (i & 1 ? r : -r), c[1] + (i & 2 ? r : -r), c[2] + (i & 4 ? r : -r)], q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (q < .1) return [0, 0, w, h]; const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / q, y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / q; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } x0 = clamp(x0, -1, 1); x1 = clamp(x1, -1, 1); y0 = clamp(y0, -1, 1); y1 = clamp(y1, -1, 1); const X = Math.floor((x0 * .5 + .5) * w), Y = Math.floor((y0 * .5 + .5) * h), W = Math.ceil((x1 * .5 + .5) * w) - X, H = Math.ceil((y1 * .5 + .5) * h) - Y; return W > 0 && H > 0 ? [X, Y, W, H] : null; }

  render(sc, time, dt) {
    const gl = this.gl, rt = this.rt, W = this.W, H = this.H, E = sc.env, C = sc.cam; this.frame++; this.stats = { draws: 0, tris: 0, lights: 0, sh: 0 };
    if (sc.cut) { this.reset = 1; sc.cut = false; }
    // --- camera
    const asp = W / H, near = C.near ?? .12, far = C.far ?? 260, P = mat4.persp(C.fov, asp, near, far); let V = mat4.look(C.eye, C.at); if (C.roll) V = mat4.mul(mat4.trs([0, 0, 0], [0, 0, Math.sin(C.roll / 2), Math.cos(C.roll / 2)]), V);
    const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, ji = this.frame % 16 + 1, Pj = P.slice(); Pj[8] += (hal(ji, 2) - .5) * 2 / W; Pj[9] += (hal(ji, 3) - .5) * 2 / H;
    const VP = this.VP = mat4.mul(P, V), VPj = mat4.mul(Pj, V), iVPj = mat4.inv(VPj), iV = mat4.inv(V); if (!this.pVP || this.reset) this.pVP = VP; const u = this.ub; u.set(VP, 0); u.set(VPj, 16); u.set(iVPj, 32); u.set(this.pVP, 48); u.set(V, 64); u.set(iV, 80);
    u.set([...C.eye, Math.tan(C.fov / 2), W, H, 1 / W, 1 / H, time, this.frame % 1024, dt, E.rain || 0, ...E.fogA, 1, ...E.fogB, 1, ...E.fogP, ...E.ambLo, E.pit?.[0] || 0, ...E.ambHi, E.pit?.[1] || 0, near, far, E.wet || 0, E.exposure, C.focus, this.q.dof ? C.dof ?? .6 : 0, 0, asp], 96);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, u); const F = this.frustum(VP);
    gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    // --- light selection
    const L = []; for (const l of sc.lights) { if (l.off || !(l.I > .0005)) continue; if (!this.sphIn(F, l.p, l.r)) continue; L.push(l); l._s = -1; }
    const Ls = L.filter(l => l.shadow && l.type === 0).sort((a, b) => (b.pri || 0) - (a.pri || 0) || v3.len(v3.sub(a.p, C.at)) / a.r - v3.len(v3.sub(b.p, C.at)) / b.r).slice(0, this.q.shadows);
    for (const l of L) l._c = 0; if (this.q.contact) L.filter(l => l.type !== 4 && !l.soften && (l.wrap ?? 0) < .75 && (l.spec ?? 1) > 0).map(l => [l, l.I * Math.max(...l.c) / (1 + v3.len(v3.sub(l.p, C.at)) ** 2 * .06)]).sort((a, b) => b[1] - a[1]).slice(0, this.q.contact).forEach(([l]) => { l._c = 1; });
    let two = 0; const TR = sc.lay && sc.lay.length > 7 ? new Float32Array(sc.lay.slice(0, 80)) : null, uW = [E.gust ?? E.wind ?? 0, time, time - dt, TR ? TR.length / 4 : 0], uPl = sc.feet || [0, -99, 0, 0], side = t => { t = t ? 1 : 0; if (t !== two) { two = t; t ? gl.disable(gl.CULL_FACE) : gl.enable(gl.CULL_FACE); } };
    // --- shadow maps
    Ls.forEach((l, i) => {
      l._s = i; if (l._c) l._c = 2; const fov = Math.min(2.9, 2 * Math.acos(clamp(l.co, -1, 1)) + .04), m = l._m = mat4.mul(mat4.persp(fov, 1, .15, l.r), mat4.look(l.p, v3.add(l.p, l.d))), FF = this.frustum(m); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF[i]); gl.viewport(0, 0, this.q.shSize, this.q.shSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.cullFace(gl.BACK);
      let p = this.use('sh'); gl.uniformMatrix4fv(p.uL, false, m); gl.uniformMatrix4fv(p.uM, false, this.I); gl.uniform4fv(p.uW, uW); gl.uniform4fv(p.uPl, uPl); if (TR) gl.uniform4fv(p.uTr, TR); two = 0;
      for (const c of sc.chunks) if (!c.two && !c.noShadow && this.boxIn(FF, c.lo, c.hi)) { side(c.two); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); this.stats.sh += c.n / 3; }
      for (const d of sc.dyn) if (!d.hide && !d.noShadow && this.sphIn(FF, [d.m[12], d.m[13], d.m[14]], d.rad)) { side(d.two); gl.uniformMatrix4fv(p.uM, false, d.m); gl.bindVertexArray(d.mesh.vao); gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_INT, 0); }
      const lv = sc.chunks.filter(c => c.two && !c.noShadow && this.boxIn(FF, c.lo, c.hi)); if (lv.length) { side(1); p = this.use('shL'); gl.uniformMatrix4fv(p.uL, false, m); gl.uniformMatrix4fv(p.uM, false, this.I); gl.uniform4fv(p.uW, uW); gl.uniform4fv(p.uPl, uPl); if (TR) gl.uniform4fv(p.uTr, TR); for (const c of lv) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); this.stats.sh += c.n / 3; } }
      side(0); p = this.use('shSk'); gl.uniformMatrix4fv(p.uL, false, m); this.bind(0, this.tB, p.tB); gl.disable(gl.CULL_FACE); for (const s of sc.skins) if (!s.hide && this.sphIn(FF, s.c, 1.4)) { gl.uniform2i(p.uB, s.row, s.bones); gl.bindVertexArray(s.mesh.vao); gl.drawElements(gl.TRIANGLES, s.mesh.n, gl.UNSIGNED_INT, 0); } gl.enable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
    });
    // --- G-buffer
    this.target(rt.g); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); let p = this.use('geo'); this.bind(0, this.tAlb, p.tA, gl.TEXTURE_2D_ARRAY); this.bind(1, this.tNrm, p.tN, gl.TEXTURE_2D_ARRAY); this.bind(2, this.tNoise, p.tNoise); gl.uniformMatrix4fv(p.uM, false, this.I); gl.uniformMatrix4fv(p.uMp, false, this.I); gl.uniform1f(p.uEm, 1); gl.uniform4fv(p.uW, uW); gl.uniform4fv(p.uPl, uPl); if (TR) gl.uniform4fv(p.uTr, TR); two = 0; let pw = -1;
    for (const c of sc.chunks) if (this.boxIn(F, c.lo, c.hi)) { const w = c.wet ?? 0; if (w !== pw) gl.uniform2f(p.uWet, pw = w, 0); side(c.two); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); this.stats.draws++; this.stats.tris += c.n / 3; }
    for (const d of sc.dyn) { if (d.hide) { d.pm = null; continue; } if (!this.sphIn(F, [d.m[12], d.m[13], d.m[14]], d.rad)) { d.pm = d.m.slice(); continue; } const w = d.wet ?? 0; if (w !== pw) gl.uniform2f(p.uWet, pw = w, 0); side(d.two); gl.uniformMatrix4fv(p.uM, false, d.m); gl.uniformMatrix4fv(p.uMp, false, d.pm && !this.reset ? d.pm : d.m); gl.uniform1f(p.uEm, d.em ?? 1); gl.bindVertexArray(d.mesh.vao); gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_INT, 0); d.pm = d.m.slice(); this.stats.draws++; }
    side(0); p = this.use('skin'); this.bind(0, this.tB, p.tB); this.bind(3, this.tNoise, p.tNoise); gl.disable(gl.CULL_FACE); for (const s of sc.skins) if (!s.hide && this.sphIn(F, s.c, 1.4)) { this.bind(1, s.tA, p.tA); this.bind(2, s.tN, p.tN); gl.uniform2i(p.uB, s.row, s.bones); gl.uniform4fv(p.uTint, s.tint || [1, 1, 1, 1]); gl.uniform4fv(p.uSk, s.sk || [0, -1e3, 0, 0]); gl.bindVertexArray(s.mesh.vao); gl.drawElements(gl.TRIANGLES, s.mesh.n, gl.UNSIGNED_INT, 0); this.stats.draws++; }
    // decals
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); p = this.use('dec'); this.bind(2, this.tNoise, p.tNoise); this.bind(3, this.tGraf, p.tG); for (const c of sc.decals) if (this.boxIn(F, c.lo, c.hi)) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    // --- ambient occlusion
    this.target(rt.ao); p = this.use('ao'); this.bind(0, rt.d, p.tD); this.bind(1, rt.t1, p.tG1); this.tri(); this.target(rt.ao2); p = this.use('aoB'); this.bind(0, rt.ao.t, p.tX); this.tri();
    // --- bounced light: rt.hdr still holds the lit picture of the last frame here
    if (this.q.gi) { const a = rt.gi[this.frame & 1], b = rt.gi[1 - (this.frame & 1)]; this.target(a); p = this.use('gi'); this.bind(0, rt.d, p.tD); this.bind(1, rt.t1, p.tG1); this.bind(2, rt.t2, p.tG2); this.bind(3, rt.hdr.t, p.tH, gl.TEXTURE_2D); this.bind(4, b.t, p.tHs); gl.uniform1f(p.uReset, this.reset); this.tri(); this.target(rt.gi2); p = this.use('giB'); this.bind(0, a.t, p.tX); this.bind(1, rt.t1, p.tG1); this.tri(); }
    const gb = p => { this.bind(0, rt.t0, p.tG0); this.bind(1, rt.t1, p.tG1); this.bind(2, rt.t2, p.tG2); this.bind(3, rt.d, p.tD); this.bind(4, rt.ao2.t, p.tAO); };
    // --- lighting
    this.target(rt.hdr, true); p = this.use('amb'); gb(p); this.bind(5, rt.gi2.t, p.tGI); gl.uniform1f(p.uGI, this.q.gi ? E.gi ?? 1.15 : 0); this.tri(); gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); p = this.use('light'); gb(p); this.bind(5, this.tSh, p.tSh, gl.TEXTURE_2D_ARRAY, this.smpR); this.bind(6, this.tSh, p.tShC, gl.TEXTURE_2D_ARRAY, this.smpC);
    const setL = (p, l) => { const c = l.c, I = l.I; gl.uniform4f(p.uL0, l.p[0], l.p[1], l.p[2], l.r); if (l.type === 4) gl.uniform4f(p.uL1, l.s[0], l.s[1], l.s[2], l.I); else gl.uniform4f(p.uL1, c[0] * I, c[1] * I, c[2] * I, l.spec ?? 1); const d = l.d || [0, -1, 0]; gl.uniform4f(p.uL2, d[0], d[1], d[2], l.co ?? 0); gl.uniform4f(p.uL3, l.ci ?? 1, l.soft ?? .004, l.type === 2 ? l.len : l.wrap ?? 0, l.ao ?? .35); gl.uniform4i(p.uLi, l.type, l._s, l._c || 0, l.bias || 1); if (l._s >= 0) gl.uniformMatrix4fv(p.uLM, false, l._m); };
    for (const l of L.sort((a, b) => (a.type === 4) - (b.type === 4))) { const s = this.sciss(l.p, l.type === 2 ? l.r + l.len : l.r, W, H); if (!s) continue; gl.scissor(...s); if (l.type === 4) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR); else gl.blendFunc(gl.ONE, gl.ONE); setL(p, l); this.tri(); this.stats.lights++; }
    // --- volumetrics (half res)
    gl.disable(gl.SCISSOR_TEST); this.target(rt.vol, true); if (this.q.vol) { gl.enable(gl.SCISSOR_TEST); gl.blendFunc(gl.ONE, gl.ONE); p = this.use('vol'); this.bind(3, rt.d, p.tD); this.bind(6, this.tSh, p.tShC, gl.TEXTURE_2D_ARRAY, this.smpC); this.bind(7, this.tVol, p.tV, gl.TEXTURE_3D); for (const l of L) if (l.vol > 0 && l.type !== 4) { const s = this.sciss(l.p, l.r, rt.vol.w, rt.vol.h); if (!s) continue; gl.scissor(...s); setL(p, l); gl.uniform1f(p.uVol, l.vol * (E.haze ?? 1)); this.tri(); } gl.disable(gl.SCISSOR_TEST); }
    gl.disable(gl.BLEND);
    // --- reflections
    this.target(rt.ssr, true); if (this.q.ssr) { p = this.use('ssr'); this.bind(0, rt.d, p.tD); this.bind(1, rt.t1, p.tG1); this.bind(2, rt.t2, p.tG2); this.bind(3, rt.hdr.t, p.tH); this.bind(4, this.tNoise, p.tNoise); this.tri(); }
    // --- fog + volumetric composite, then transparents with a copied depth buffer
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.g); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rt.comp); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    this.target(rt.comp); p = this.use('comp'); this.bind(0, rt.hdr.t, p.tH); this.bind(1, rt.ssr.t, p.tR); this.bind(2, rt.vol.t, p.tVo); this.bind(3, rt.d, p.tD); this.bind(4, rt.ao.t, p.tAO); this.bind(5, this.tNoise, p.tNoise); gl.uniform4f(p.uS0, ...(E.skyH || [0, 0, 0]), E.sky || 0); gl.uniform4f(p.uS1, ...(E.skyZ || [0, 0, 0]), E.cloud || 0); gl.uniform4f(p.uS2, ...v3.norm(E.sunD || [0, 1, -1]), E.sunR || 0); gl.uniform4f(p.uS3, ...(E.sunC || [0, 0, 0]), E.stars || 0); this.tri();
    if (sc.water.length) { const vis = sc.water.filter(w => !w.hide && this.boxIn(F, w.lo, w.hi)); if (vis.length) {
      this.target(rt.copy); p = this.use('down'); this.bind(0, rt.comp.t, p.tX); gl.uniform4f(p.uP, 0, 0, 0, 0); this.tri(); this.target(rt.comp); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); p = this.use('wat'); this.bind(0, rt.d, p.tD); this.bind(1, rt.copy.t, p.tH); this.bind(2, this.tNoise, p.tNoise); this.bind(3, rt.vol.t, p.tVo); const lt = new Float32Array(16), lc = new Float32Array(16), ld = new Float32Array(16); L.filter(l => l.type !== 4 && (l.spec ?? 1) > 0).sort((a, b) => b.I - a.I).slice(0, 4).forEach((l, i) => { lt.set([...l.p, l.r], i * 4); lc.set([l.c[0] * l.I, l.c[1] * l.I, l.c[2] * l.I, 0], i * 4); ld.set(l.type === 0 ? [...l.d, l.co] : [0, -1, 0, -2], i * 4); }); gl.uniform4fv(p.uLt, lt); gl.uniform4fv(p.uLc, lc); gl.uniform4fv(p.uLd, ld); gl.uniform4fv(p.uRp, sc.ripples);
      vis.sort((a, b) => (a.z ?? 0) - (b.z ?? 0)); for (const w of vis) { gl.uniformMatrix4fv(p.uM, false, w.m || this.I); gl.uniform4fv(p.uCol, w.col); gl.uniform4fv(p.uW, w.w); gl.bindVertexArray(w.mesh.vao); gl.drawElements(gl.TRIANGLES, w.mesh.n, gl.UNSIGNED_INT, 0); } } }
    const nR = sc.fxR || 0, drops = (o, n) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); p = this.use('fx'); this.bind(0, rt.d, p.tD); this.bind(1, rt.t1, p.tG1); this.bind(2, this.tNoise, p.tNoise); this.bind(6, this.tSh, p.tShC, gl.TEXTURE_2D_ARRAY, this.smpC); this.fxLamps(p, L, C); gl.bindVertexArray(this.fxV); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxB); gl.bufferData(gl.ARRAY_BUFFER, sc.fx.subarray(o * 12, (o + n) * 12), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); };
    if (sc.fxN > nR) { gl.enable(gl.DEPTH_TEST); drops(nR, sc.fxN - nR); }
    gl.disable(gl.DEPTH_TEST); if (nR) { this.target(rt.rain, true); drops(0, nR); } // falling rain is too quick for the temporal filter, it goes over the finished picture
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    // --- temporal resolve
    const a = rt.hist[this.frame & 1], b = rt.hist[1 - (this.frame & 1)]; this.target(a); p = this.use('taa'); this.bind(0, rt.comp.t, p.tC); this.bind(1, b.t, p.tHs); this.bind(2, rt.t2, p.tG2); this.bind(3, rt.d, p.tD); gl.uniform1f(p.uReset, this.reset); this.tri();
    this.target(rt.dof, true); if (this.q.dof) { p = this.use('dof'); this.bind(0, a.t, p.tC); this.bind(1, rt.d, p.tD); this.tri(); }
    p = this.use('down'); let s = a.t; rt.bl.forEach((f, i) => { this.target(f); this.bind(0, s, p.tX); gl.uniform4f(p.uP, i ? 0 : .5, i ? 0 : 2.2, 0, 0); this.tri(); s = f.t; });
    p = this.use('up'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = rt.bl.length - 1; i > 0; i--) { this.target(rt.bl[i - 1]); this.bind(0, rt.bl[i].t, p.tX); gl.uniform4f(p.uP, 1.2, .85, 0, 0); this.tri(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cw, this.ch); p = this.use('fin'); this.bind(0, a.t, p.tC); this.bind(1, rt.bl[0].t, p.tBl); this.bind(2, rt.dof.t, p.tDo); this.bind(3, nR ? rt.rain.t : null, p.tRn); gl.uniform1f(p.uRn, nR ? 1 : 0); gl.uniform4fv(p.uG0, E.lift); gl.uniform4fv(p.uG1, E.gain); gl.uniform4f(p.uG2, E.vig ?? .55, E.grain ?? .022, E.contrast ?? .35, .55); gl.uniform4fv(p.uFd, sc.fade); this.tri();
    for (let i = 0; i < 8; i++) gl.bindSampler(i, null); this.pVP = VP; this.reset = 0;
  }
}
