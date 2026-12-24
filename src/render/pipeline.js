// Deferred renderer: G-buffer -> shadows -> GI -> AO -> lighting -> reflections -> sky/haze -> glass -> TAA -> photographic post.
import { gl, caps, Program, Tex, Target, screen, fullscreen, state, bindTex, setChunks, unbindAll, resetProgram } from '../core/gl.js';
import { mat4, mul, perspective, ortho, lookDir, invert, frustum, clamp, smooth, lerp, sat } from '../core/math.js';
import { Occlusion } from './occlusion.js';
import S from '../shaders/index.js';

setChunks(S);
const F = { vp: 0, vpnj: 16, pvp: 32, ivp: 48, view: 64, proj: 80, iproj: 96, cam: 112, pcam: 116, sun: 120, sunc: 124, res: 128, jit: 132, wind: 136, misc: 140, svp: 144, split: 208, texel: 212, gimin: 216, gisize: 220, fog: 224, night: 228, sh: 232, ground: 268, shz: 272, rainvp: 276, wet: 292, wx: 296, over: 300, n: 304 };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// CPU copy of the atmosphere's transmittance, for the colour of direct sunlight
function sunTransmittance(mu, haze, alt = 0.08) {
  const RG = 6360, RT = 6460, r = RG + alt, L = -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + RT * RT)), od = [0, 0, 0], N = 60;
  const b = r * mu, c = r * r - RG * RG; if (mu < 0 && b * b - c > 0) return [0, 0, 0];
  for (let i = 0; i < N; i++) { const t = L * (i + 0.5) / N, h = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG), ra = Math.exp(-h / 8), m = Math.exp(-h / 1.2) * haze * 4.4e-3, o = Math.max(0, 1 - Math.abs(h - 25) / 15); od[0] += (5.802e-3 * ra + m + 0.65e-3 * o) * L / N; od[1] += (13.558e-3 * ra + m + 1.881e-3 * o) * L / N; od[2] += (33.1e-3 * ra + m + 0.085e-3 * o) * L / N; }
  return od.map((x) => Math.exp(-x));
}

export class Renderer {
  constructor(canvas, q) {
    this.canvas = canvas; this.q = q; this.f = new Float32Array(F.n); this.ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);
    this.layers = []; this.frameNo = 0; this.time = 0; this.reset = true; this.view = mat4(); this.proj = mat4(); this.projJ = mat4(); this.vpNJ = mat4(); this.vp = mat4(); this.pvp = mat4(); this.casc = [0, 1, 2, 3].map(() => ({ vp: mat4(), fr: new Float32Array(24), z: 100, texel: 0.01 }));
    this.lights = []; this.flares = []; this.beams = []; this.beamCars = []; this.stats = { draws: 0, tris: 0 }; this.env = { haze: 0.45, cover: 0.35, fog: 1.4e-4, wind: 0.5 }; this.grade = { exp: 0.375, con: 1.26, sat: 1.18, warm: 0.12, vig: 0.35, grain: 0.016, sharp: 0.55, bloom: 0.045 };
    this.overAt = F.over + 1; this.wx = { over: 0, dark: 0, rain: 0, wet: 0, pud: 0, flash: 0, az: 0, seed: 0, bolt: 0 }; this.compile(); this.fixed(); this.shadowRes = 0; this.occ = new Occlusion();
  }
  compile() {
    const P = (n, k, d) => (this.pr[n] = new Program(n, S[k], d)); this.pr = {};
    P('trans', 'atmo_lut', { MODE: 0 }); P('multi', 'atmo_lut', { MODE: 1 }); P('skyview', 'atmo_lut', { MODE: 2 }); P('cloud', 'cloud'); P('env0', 'envmap', { MODE: 0 }); P('env1', 'envmap', { MODE: 1 }); P('env2', 'envmap', { MODE: 2 }); P('sh', 'envmap', { MODE: 3 });
    P('z', 'gtao', { MODE: 0 }); P('ao', 'gtao', { MODE: 1 }); P('aob', 'gtao', { MODE: 2 }); P('light', 'lighting'); P('spec', 'specular'); P('ssr', 'ssr'); P('wet', 'wet'); for (let i = 0; i < 4; i++) P('rain' + i, 'rain', { MODE: i }); P('sky', 'sky'); P('shaft', 'fog', { MODE: 0 }); P('fog', 'fog', { MODE: 1 }); P('gi', 'gi_update'); P('taa', 'taa'); P('down', 'post', { MODE: 0 }); P('up', 'post', { MODE: 1 }); P('expo', 'post', { MODE: 2 }); P('final', 'post', { MODE: 3 }); P('debug', 'debug');
  }
  fixed() {
    const T = (o) => new Tex(o), R = (t, l) => new Target([l == null ? t : { tex: t, level: l }]);
    this.t = { trans: T({ w: 256, h: 64, fmt: 'rgba16f' }), multi: T({ w: 32, h: 32, fmt: 'rgba16f' }), sky: T({ w: 256, h: 192, fmt: 'rgba16f' }), cloud: T({ w: 1024, h: 1024, fmt: 'rgba16f' }), env: T({ w: 256, h: 256, layers: 1, fmt: 'rgba16f', mips: 7 }), env2: T({ w: 256, h: 256, fmt: 'rgba16f', mips: 7 }), sh: T({ w: 9, h: 1, fmt: 'rgba32f', filter: 'nearest' }), white: T({ w: 1, h: 1, fmt: 'rgba8', data: new Uint8Array([255, 255, 255, 255]) }), black: T({ w: 1, h: 1, fmt: 'rgba8', data: new Uint8Array(4) }), ex: [0, 1].map(() => T({ w: 1, h: 1, fmt: 'r32f', filter: 'nearest', data: new Float32Array([0.5]) })) };
    gl.activeTexture(gl.TEXTURE0); this.t.sky.bind(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    this.fb = { trans: R(this.t.trans), multi: R(this.t.multi), sky: R(this.t.sky), cloud: R(this.t.cloud), sh: R(this.t.sh), ex: this.t.ex.map((t) => R(t)), env: [...Array(7)].map((_, i) => new Target([{ tex: this.t.env, level: i, layer: 0 }])), env2: [...Array(7)].map((_, i) => R(this.t.env2, i)) };
    this.cmpS = gl.createSampler(); for (const [k, v] of [['TEXTURE_COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'], ['TEXTURE_COMPARE_FUNC', 'LEQUAL'], ['TEXTURE_MIN_FILTER', 'LINEAR'], ['TEXTURE_MAG_FILTER', 'LINEAR'], ['TEXTURE_WRAP_S', 'CLAMP_TO_EDGE'], ['TEXTURE_WRAP_T', 'CLAMP_TO_EDGE']]) gl.samplerParameteri(this.cmpS, gl[k], gl[v]);
    this.t.rain = T({ w: 1, h: 1, fmt: 'd16', filter: 'nearest' }); this.rawS = gl.createSampler(); for (const [k, v] of [['TEXTURE_MIN_FILTER', 'NEAREST'], ['TEXTURE_MAG_FILTER', 'NEAREST'], ['TEXTURE_WRAP_S', 'CLAMP_TO_EDGE'], ['TEXTURE_WRAP_T', 'CLAMP_TO_EDGE']]) gl.samplerParameteri(this.rawS, gl[k], gl[v]);
  }
  get programsReady() { return Object.values(this.pr).filter((p) => p.ready).length / Object.keys(this.pr).length; }
  shadowMaps(res) { if (this.shadowRes === res) return; this.shadowRes = res; this.t.shadow?.free(); this.fb.shadow?.forEach((f) => f.free()); this.t.shadow = new Tex({ w: res, h: res, layers: 4, fmt: 'd16', filter: 'nearest' }); this.fb.shadow = [0, 1, 2, 3].map((i) => new Target([], { tex: this.t.shadow, layer: i })); this.staticShadow = false; }
  resize(W, H) {
    const s = this.q.scale, w = Math.max(64, Math.round(W * s)), h = Math.max(64, Math.round(H * s)); if (this.W === W && this.H === H && this.w === w && this.h === h) return;
    const outSame = this.W === W && this.H === H; this.W = W; this.H = H; this.w = w; this.h = h; const t = this.t, f = this.fb; if (!outSame) { this.canvas.width = W; this.canvas.height = H; }
    for (const k of ['gA', 'gN', 'gM', 'gE', 'depth', 'lit', 'z', 'ao0', 'ao1', 'shaft', 'ssr']) t[k]?.free(); for (const k of ['g', 'gAo', 'lit', 'litD', 'z', 'ao0', 'ao1', 'shaft', 'ssr']) f[k]?.free(); this.dropWet(!outSame);
    const T = (fmt, a = w, b = h, filter = 'nearest') => new Tex({ w: a, h: b, fmt, filter }), hw = (w + 1) >> 1, hh = (h + 1) >> 1;
    t.gA = T('srgb8'); t.gN = T('rgba16f'); t.gM = T('rgba8'); t.gE = T('r11f'); t.depth = T('d32f'); t.lit = T('rgba16f', w, h, 'linear'); t.z = T('r32f', hw, hh); t.ao0 = T('r8', hw, hh); t.ao1 = T('r8', hw, hh); t.shaft = T('r16f', hw, hh); t.ssr = T('rgba16f', hw, hh, 'linear');
    f.g = new Target([t.gA, t.gN, t.gM, t.gE], t.depth); f.gAo = new Target([t.gA]); f.lit = new Target([t.lit]); f.litD = new Target([t.lit], t.depth); f.z = new Target([t.z]); f.ao0 = new Target([t.ao0]); f.ao1 = new Target([t.ao1]); f.shaft = new Target([t.shaft]); f.ssr = new Target([t.ssr]);
    if (!outSame) { t.hist?.forEach((x) => x.free()); f.hist?.forEach((x) => x.free()); t.bloom?.forEach((x) => x.free()); f.bloom?.forEach((x) => x.free()); t.hist = [0, 1].map(() => T('rgba16f', W, H, 'linear')); f.hist = t.hist.map((x) => new Target([x])); t.bloom = []; for (let i = 1; i <= 6; i++) t.bloom.push(T('r11f', Math.max(2, W >> i), Math.max(2, H >> i), 'linear')); f.bloom = t.bloom.map((x) => new Target([x])); this.reset = true; }
  }
  // ------------------------------------------------------------------ weather
  dropWet(all) { const t = this.t, f = this.fb; if (this.wetT) { for (const k of ['gA', 'gN', 'gM']) this.wetT[k].free(); f.wet.free(); this.wetT = null; } if (all && t.comp) { t.comp.free(); f.comp.free(); t.comp = null; } if (all && t.bent) { t.bent.free(); f.bent.free(); t.bent = null; } }
  wetTargets() { if (this.wetT) return; const T = (fmt) => new Tex({ w: this.w, h: this.h, fmt, filter: 'nearest' }), t = this.t, x = (this.wetT = { gA: T('srgb8'), gN: T('rgba16f'), gM: T('rgba8'), gE: t.gE, depth: t.depth }); this.fb.wet = new Target([x.gA, x.gN, x.gM]); }
  wetPass(fb, g, live) { fb.bind(); state({ depth: false, write: false, cull: null }); this.pr.wet.use().tex('tAlb', g.gA).tex('tNrm', g.gN).tex('tMat', g.gM).tex('tEmi', g.gE).tex('tDepth', g.depth).tex('tRain', this.t.rain, this.cmpS).set('uLive', live); fullscreen(); }
  rainMap(cam) { // depth of everything solid as the falling rain sees it; follows the viewer in steps
    const w = this.env.wind, D = norm([0.82 * w * 0.24, -1, 0.57 * w * 0.24]), H = 52, Z = 34, res = this.q.rainRes || 1024, c = this.rainC; if (c && !this.recast && c.res === res && Math.hypot(cam.pos[0] - c.p[0], cam.pos[2] - c.p[2]) < (cam.up ? 16 : 6) && Math.abs(D[0] - c.D[0]) < 0.02) return; if (this.t.rain.w !== res) { this.t.rain.free(); this.fb.rain?.free(); this.t.rain = new Tex({ w: res, h: res, fmt: 'd16', filter: 'nearest' }); this.fb.rain = new Target([], this.t.rain); }
    const V = lookDir(mat4(), [0, 0, 0], D, [1, 0, 0]), p = cam.pos, tx = (2 * H) / res, q = [0, 1, 2].map((k) => V[k] * p[0] + V[k + 4] * p[1] + V[k + 8] * p[2]); q[0] = Math.floor(q[0] / tx) * tx; q[1] = Math.floor(q[1] / tx) * tx; const vp = mul(mat4(), ortho(mat4(), q[0] - H, q[0] + H, q[1] - H, q[1] + H, -(q[2] + Z), -(q[2] - Z)), V);
    this.recast = false; this.rainC = { p: [...p], D, res, vp, range: 2 * Z }; this.f.set(vp, F.rainvp); this.fb.rain.bind(); state({ cull: null }); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); const v = { pass: 'shadow', rain: true, vp, fr: frustum(vp, new Float32Array(24)), cam: p, cascade: 1, lod: this.q.lod * 0.6, stats: this.stats, skipNear: true, r: this }; for (const l of this.layers) if (!l.noRain) l.draw(v); state({ offset: null });
  }
  bent(src) { const t = this.t, f = this.fb; if (!t.bent) { t.bent = new Tex({ w: this.W, h: this.H, fmt: 'rgba16f' }); f.bent = new Target([t.bent]); } this.air.bend(this, src, f.bent); return t.bent; }
  rainPass(src, dt, pane) { // over the resolved picture, so that the temporal filter cannot smear single drops
    const t = this.t, f = this.fb, x = this.wx, k = this.q.rainK ?? 1; if (!t.comp) { t.comp = new Tex({ w: this.W, h: this.H, fmt: 'rgba16f' }); f.comp = new Target([t.comp]); } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.hist[this.frameNo & 1].id); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.comp.id); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); f.comp.bind(); state({ depth: false, write: false, cull: null, blend: ['ONE', 'SRC_ALPHA'] });
    const go = (i, n) => { if (n < 1) return; const p = this.pr['rain' + i].use(); p.tex('tRain', t.rain, this.cmpS).tex('tRainD', t.rain, this.rawS).tex('tDepth', t.depth).set('uFall', [...this.rainC.D, this.rainC.range]).set('uRn', [2 / (this.proj[5] * this.H), 1 / 54, Math.min(1, x.rain * 1.15), Math.max(dt, 1e-3)]).set('uOutS', [this.W, this.H]); this.cabin?.visible ? p.set('uCarI', this.cabin.inv).set('uQ', this.cabin.cur.Q).set('uQB', this.cabin.cur.QB) : p.set('uQB', [0, 0, 0, 0]); this.setLights(p); if (i === 3) fullscreen(); else { gl.bindVertexArray((this.rva ||= gl.createVertexArray())); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n)); } this.stats.draws++; };
    if (x.rain > 0.01) { go(3, 1); go(1, 3600 * k * x.rain); go(0, 22000 * k * Math.pow(x.rain, 0.9)); } if (x.wet > 0.35) go(2, 1300 * k); if (pane) this.cabin.pane(this, src, this.W, this.H); state({ blend: null }); return t.comp;
  }
  // ------------------------------------------------------------------ sun, sky, ambient
  setTime(o) { // {dir:[x,y,z], soft: only the weather moved}
    const e = this.env, E0 = 20; this.sunDir = o.dir; const mu = o.dir[1], wx = this.wx; let T = sunTransmittance(Math.max(mu, -0.02), e.haze); const fade = smooth(-0.012, 0.03, mu); this.night = 1 - smooth(-0.13 + 0.01 * wx.over, 0.015 + 0.02 * wx.over + 0.03 * wx.dark, mu); const f = this.f; const moon = this.night > 0.92 && mu < -0.02;
    this.lightDir = moon ? norm([0.45, 0.62, 0.35]) : mu < 0.02 ? norm([o.dir[0], 0.02, o.dir[2]]) : o.dir; const veil = 1 - smooth(0.12, 0.88, wx.over), c = (moon ? [0.0045, 0.0058, 0.0085] : T.map((x) => x * E0 * fade / Math.PI)).map((x) => x * veil);
    { const G = (E0 / Math.PI) * ((T[0] * 0.21 + T[1] * 0.72 + T[2] * 0.07) * fade * Math.max(mu, 0) + 0.13 * smooth(-0.13, 0.35, mu) ** 1.25), Lz = (G * 0.36 * Math.exp(-1.15 * wx.dark)) / 0.84, warm = smooth(0.25, -0.02, mu) * 0.06; f.set([Lz * (0.955 + warm), Lz * 0.995, Lz * (1.055 - warm), wx.over], F.over); } // light under a closed cloud deck

    this.sunCol = c; this.skyL = o.dir; this.E0 = E0; f.set([...this.lightDir, 0.0088], F.sun); f.set([...c, moon ? 0 : 1], F.sunc); f.set([this.night, this.night > 0.02 ? smooth(0.05, 0.6, this.night) * 0.9 : 0, smooth(0.15, 0.8, this.night) * 0.55, 1], F.night);
    this.skyDirty = true; this.giN = Math.min(this.giN || 0, o.soft ? 8 : 3); this.giBoost = o.soft ? 30 : 140; if (!o.soft) this.staticShadow = false; this.stale(o.soft ? 1 : 2);
  }
  renderSky() {
    const p = this.pr, t = this.t, f = this.fb; state({ depth: false, write: false, cull: null });
    if (this.lutHaze !== this.env.haze) { f.trans.bind(); p.trans.use().set('uHaze', this.env.haze); fullscreen(); f.multi.bind(); p.multi.use().set('uHaze', this.env.haze).tex('tTrans', t.trans); fullscreen(); this.lutHaze = this.env.haze; }
    f.sky.bind(); const L = this.skyL, h = Math.hypot(L[0], L[2]); p.skyview.use().set('uHaze', this.env.haze).set('uL', [h, L[1], 0]).set('uE', [this.E0, this.E0, this.E0]).tex('tTrans', t.trans).tex('tMulti', t.multi); fullscreen();
    // sky lookups are relative to the true sun azimuth even when the shadowing light is clamped/moon
    this.uboSet(F.sun, [...this.lightDir, 0.0088]); this.clouds(); this.envmap(); this.readSH(); this.skyDirty = false;
  }
  clouds() { const t = this.t; this.fb.cloud.bind(); state({ depth: false, write: false, cull: null }); this.pr.cloud.use().set('uCover', this.env.cover).set('uCT', this.time).tex('tSkyView', t.sky); fullscreen(); }
  envmap() {
    const p = this.pr, t = this.t, f = this.fb; state({ depth: false, write: false, cull: null }); f.env[0].bind(); p.env0.use().tex('tSkyView', t.sky).tex('tCloud', t.cloud); fullscreen(); this.prefilter(t.env, 0, f.env);
    for (let i = 0; i < 7; i++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.env[i].id); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.env2[i].id); const s = 256 >> i; gl.blitFramebuffer(0, 0, s, s, 0, 0, s, s, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  }
  prefilter(tex, layer, fbs) { // each mip is convolved from the one above; BASE/MAX level guard avoids feedback
    const p = this.pr.env1.use(); for (let i = 1; i < fbs.length; i++) { fbs[i].bind(); p.tex('tSrc', tex); gl.activeTexture(gl.TEXTURE0 + p.unit.tSrc.u); gl.texParameteri(tex.target, gl.TEXTURE_BASE_LEVEL, i - 1); gl.texParameteri(tex.target, gl.TEXTURE_MAX_LEVEL, i - 1); p.set('uLod', 0).set('uLayer', layer).set('uRough', 0.12 + i * 0.09); fullscreen(); }
    gl.activeTexture(gl.TEXTURE0 + p.unit.tSrc.u); gl.texParameteri(tex.target, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(tex.target, gl.TEXTURE_MAX_LEVEL, fbs.length - 1);
  }
  readSH() { const t = this.t; this.fb.sh.bind(); this.pr.sh.use().tex('tEnv', t.env2); fullscreen(); const a = new Float32Array(36); gl.readPixels(0, 0, 9, 1, gl.RGBA, gl.FLOAT, a); const n = this.night; for (let i = 0; i < 9; i++) { const l = a[i * 4] * 0.2126 + a[i * 4 + 1] * 0.7152 + a[i * 4 + 2] * 0.0722; for (let k = 0; k < 3; k++) a[i * 4 + k] = l + (a[i * 4 + k] - l) * 0.68; }
    this.f.set(a, F.sh); const up = Math.max(0, this.lightDir[1]), irr = [0, 1, 2].map((k) => a[k] * 0.282 + a[4 + k] * 0.4886); this.f.set([0, 1, 2].map((k) => (this.sunCol[k] * up + irr[k]) * [0.21, 0.20, 0.17][k]), F.ground); this.uboAll();
    const T = [0, 1, 2].map((k) => this.sunCol[k] * up + irr[k]), amb = (this.amb = T[0] * 0.21 + T[1] * 0.72 + T[2] * 0.07 + 0.004 + 0.012 * n); this.probeK?.forEach((_, i) => { this.probeK[i] = clamp(amb / this.probeAmb[i], 0.002, 6); }); const s = lerp(0.92, 0.42, 1 - smooth(0.12, 0.6, this.skyL[1])) * (1 - 0.5 * n) * (1 - 0.30 * this.wx.over); this.wb = T.map((x) => Math.pow(T[1] / Math.max(x, 1e-6), s)); } // a camera's automatic white balance: neutral at midday, only partly corrected when the light itself is the subject
  uboAll() { gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.f); }
  uboSet(o, a) { this.f.set(a, o); this.uboAll(); }
  // ------------------------------------------------------------------ cascades
  cascades(cam) {
    const q = this.q, near = cam.near, sp = q.splits, L = this.lightDir, res = this.shadowRes, up = Math.abs(L[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], V = lookDir(mat4(), [0, 0, 0], [-L[0], -L[1], -L[2]], up), th = Math.tan(cam.fov / 2), k2 = th * th * (1 + cam.aspect * cam.aspect);
    for (let c = 0; c < 3; c++) {
      if (c && this.casc[c].ok && !this.reset && !(this.moving < sp[c]) && (this.frameNo + c) % 2 && cam.dir[0] * this.casc[c].d[0] + cam.dir[1] * this.casc[c].d[1] + cam.dir[2] * this.casc[c].d[2] > 0.9994) continue; /* outer cascades take turns while the view is steady */ const n = c ? sp[c - 1] * 0.86 : near, f = sp[c]; let cz = 0.5 * (n + f) * (1 + k2); cz = Math.min(cz, f); const r = Math.ceil(Math.sqrt(Math.max((f - cz) ** 2 + f * f * k2, (n - cz) ** 2 + n * n * k2)) * 8) / 8;
      const C = [cam.pos[0] + cam.dir[0] * cz, cam.pos[1] + cam.dir[1] * cz, cam.pos[2] + cam.dir[2] * cz], tx = (2 * r) / res; let x = V[0] * C[0] + V[4] * C[1] + V[8] * C[2], y = V[1] * C[0] + V[5] * C[1] + V[9] * C[2], z = V[2] * C[0] + V[6] * C[1] + V[10] * C[2]; x = Math.floor(x / tx) * tx; y = Math.floor(y / tx) * tx;
      const O = ortho(mat4(), x - r, x + r, y - r, y + r, -(z + r + 70), -(z - r - 6)), s = this.casc[c]; mul(s.vp, O, V); frustum(s.vp, s.fr); s.z = 2 * r + 76; s.texel = tx; s.ok = s.dirty = true; s.d = cam.dir;
    }
    if (!this.staticShadow && this.world) { const b = this.world.bounds; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < 8; i++) { const p = [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]], x = V[0] * p[0] + V[4] * p[1] + V[8] * p[2], y = V[1] * p[0] + V[5] * p[1] + V[9] * p[2], z = V[2] * p[0] + V[6] * p[1] + V[10] * p[2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const s = this.casc[3]; mul(s.vp, ortho(mat4(), x0, x1, y0, y1, -z1 - 1, -z0 + 1), V); frustum(s.vp, s.fr); s.z = z1 - z0 + 2; s.texel = Math.max(x1 - x0, y1 - y0) / res; s.dirty = true; }
    for (let c = 0; c < 4; c++) this.f.set(this.casc[c].vp, F.svp + c * 16); this.f.set([sp[0], sp[1], sp[2], 1e6], F.split); this.f.set(this.casc.map((s) => s.texel), F.texel); this.f.set(this.casc.map((s) => s.z), F.shz);
  }
  get sunless() { return Math.max(...this.sunCol) < 1e-5; } // closed cloud: every use of the shadow maps is multiplied by zero, so they need not be drawn
  drawShadows(cam) {
    if (this.sunless) return;
    for (let c = 0; c < 4; c++) { const s = this.casc[c]; if (!s.dirty) continue; s.dirty = false; this.fb.shadow[c].bind(); state({ cull: null, color: true, offset: [c === 3 ? 2.0 : 1.4, 2] }); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); const v = { pass: 'shadow', vp: s.vp, fr: s.fr, cam: cam.pos, cascade: c, lod: this.q.lod * (c === 0 ? 1 : c === 1 ? 0.7 : 0.4), stats: this.stats, skipNear: true, r: this }; for (const l of this.layers) { l.draw(v); DEV && this.mark?.('s' + c + ' ' + this.layers.indexOf(l) + l.constructor.name); } if (c === 3) this.staticShadow = true; }
    state({ offset: null });
  }
  // ------------------------------------------------------------------ lamps of moving cars
  drawBeams() { // what the head lamps of the nearest cars can see: everything else lies in shadow
    const n = Math.min(this.q.beamSh ?? 2, 3, this.beamCars.length); if (!n) return; if (!this.t.hs) { this.t.hs = new Tex({ w: 1024, h: 512, layers: 3, fmt: 'd24', filter: 'nearest' }); this.fb.hs = [0, 1, 2].map((i) => new Target([], { tex: this.t.hs, layer: i })); this.hv = new Float32Array(48); }
    for (let i = 0; i < n; i++) { const b = this.beamCars[i], V = lookDir(mat4(), b.p, b.d, [0, 1, 0]), vp = mul(mat4(), perspective(mat4(), 0.55, 3.4, 0.4, 70), V); this.hv.set(vp, i * 16); this.fb.hs[i].bind(); state({ cull: null, offset: [1.5, 2] }); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); const v = { pass: 'shadow', beam: b, vp, fr: frustum(vp, new Float32Array(24)), cam: b.p, cascade: 1, lod: this.q.lod * 0.6, stats: this.stats, skipNear: false, r: this }; for (const l of this.layers) if (!l.noBeam) l.draw(v); } state({ offset: null });
  }
  setBeams(p) { const B = this.beams, n = Math.min(12, B.length); p.set('uNH', n); if (!n) { if (p.unit.tHS) p.tex('tHS', this.t.shadow, this.cmpS); return; } if (this.beamF !== this.frameNo || !this.bu) { this.beamF = this.frameNo; const a = (this.bu = [new Float32Array(48), new Float32Array(48), new Float32Array(48)]); B.slice(0, 12).forEach((b, i) => { a[0].set([...b.p, b.r], i * 4); a[1].set([...b.d, b.k], i * 4); a[2].set([...b.c, b.sh ?? -1], i * 4); }); } p.set('uHP', this.bu[0]).set('uHD', this.bu[1]).set('uHC', this.bu[2]); if (p.unit.tHS) { p.tex('tHS', this.t.hs || this.t.shadow, this.cmpS); if (this.hv) p.set('uHV', this.hv); } }
  // ------------------------------------------------------------------ world hookup
  setWorld(w) {
    this.world = w; const t = this.t, g = w.gi; const T = (o) => new Tex(o);
    if (g) { const [nx, ny, nz] = g.n; t.vox = T({ w: nx * 2, h: nz * 2, d: ny * 2, fmt: 'rgba8', filter: 'nearest', data: g.vox }); t.voxN = T({ w: nx * 2, h: nz * 2, d: ny * 2, fmt: 'rgba8', filter: 'nearest', data: g.voxN }); this.gA = [0, 1, 2].map(() => T({ w: nx, h: nz, d: ny, fmt: 'rgba16f' })); this.gB = [0, 1, 2].map(() => T({ w: nx, h: nz, d: ny, fmt: 'rgba16f' })); this.giFB = [...Array(ny)].map((_, k) => [new Target(this.gA.map((x) => ({ tex: x, layer: k }))), this.gA.map((x) => new Target([{ tex: x, layer: k }])), this.gB.map((x) => new Target([{ tex: x, layer: k }]))]); this.giN = 0; this.giK = 0; this.f.set([...g.min, 1], F.gimin); this.f.set([nx * g.spacing, ny * g.spacing, nz * g.spacing, g.spacing], F.gisize); }
    const P = w.probes, M = Math.max(1, P.length), ps = this.q.probeRes, fs = (this.probeFace = Math.round(ps * 0.6)); t.probe = T({ w: ps, h: ps, layers: M, fmt: 'rgba16f', mips: 7 }); this.fb.probe = [...Array(M)].map((_, i) => [...Array(7)].map((_, l) => new Target([{ tex: t.probe, layer: i, level: l }]))); t.faces = T({ w: fs, h: fs, layers: 6, fmt: 'rgba16f' }); const X = (fmt) => T({ w: fs, h: fs, fmt, filter: 'nearest' }); const pt = (this.pt = { gA: X('srgb8'), gN: X('rgba16f'), gM: X('rgba8'), gE: X('r11f'), depth: X('d32f') }); this.fb.pg = new Target([pt.gA, pt.gN, pt.gM, pt.gE], pt.depth); this.fb.face = [0, 1, 2, 3, 4, 5].map((i) => new Target([{ tex: t.faces, layer: i }])); this.fb.faceD = [0, 1, 2, 3, 4, 5].map((i) => new Target([{ tex: t.faces, layer: i }], pt.depth));
    this.probePos = new Float32Array(32 * 4); P.forEach((p, i) => this.probePos.set(p, i * 4)); this.probeAmb = new Float32Array(32).fill(0.9); this.probePend = new Uint8Array(32); this.stale(); this.probeK = new Float32Array(32).fill(1); const m = w.probeMap; t.pidx = T({ w: m.w, h: m.h, fmt: 'rgba8', filter: 'nearest', data: m.data }); this.probeMap = m.xf; this.probeI = 0; this.probeFaceI = 0;
    for (const fb of this.fb.probe.flat()) { fb.bind(); gl.clearBufferfv(gl.COLOR, 0, [0.3, 0.35, 0.4, 1]); }
  }
  updateGI(layers, rays) {
    const g = this.world?.gi; if (!g || !this.q.gi) return; const N = this.q.giConv; if (this.giN >= N) return; const p = this.pr.gi, t = this.t, ny = g.n[1]; state({ depth: false, write: false, cull: null, blend: ['CONSTANT_ALPHA', 'ONE_MINUS_CONSTANT_ALPHA'] });
    for (let k = 0; k < layers; k++) {
      p.use(); const L = this.giK; gl.blendColor(0, 0, 0, 1 / (Math.min(this.giN, this.giFast ? 12 : N) + 1)); this.giFB[L][0].bind(); p.tex('tVox', t.vox).tex('tVoxN', t.voxN).tex('tG0', this.gB[0]).tex('tG1', this.gB[1]).tex('tG2', this.gB[2]).tex('tSkyView', t.sky).tex('tCloud', t.cloud).tex('tShC', t.shadow, this.cmpS); p.set('uLayer', L).set('uRay0', (this.giRay || 0) % 512).set('uRays', rays).set('uVoxel', g.spacing / 2); gl.uniform3i(p.loc.uVN.l, g.n[0] * 2, g.n[2] * 2, g.n[1] * 2); fullscreen();
      if (++this.giK >= ny) { this.giK = 0; this.giN++; this.giRay = (this.giRay || 0) + rays; const w = g.n[0], h = g.n[2]; for (let y = 0; y < ny; y++) for (let c = 0; c < 3; c++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.giFB[y][1][c].id); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.giFB[y][2][c].id); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); } if (this.giN >= N) break; }
    }
    state({ blend: null });
  }
  // something between x0..x1, z0..z1 has changed: only that part of the street is traced again
  giTouch(x0, z0, x1, z1) {
    const g = this.world?.gi; if (!g || !this.q.gi) return; const f = (v, k, n) => Math.max(0, Math.min(n, Math.floor((v - g.min[k]) / g.spacing))), i = f(x0, 0, g.n[0]), k = f(z0, 2, g.n[2]), w = f(x1, 0, g.n[0] - 1) - i + 1, h = f(z1, 2, g.n[2] - 1) - k + 1; if (w <= 0 || h <= 0) return; const L = (this.giJobs ||= []), o = L.find((q) => q.i === i && q.k === k && q.w === w && q.h === h); if (o) { o.n = Math.min(o.n, 2); return; } L.push({ i, k, w, h, n: 1, y: 0 });
  }
  giLocal() {
    const J = this.giJobs?.[0]; if (!J) return; const g = this.world.gi, p = this.pr.gi, t = this.t, ny = g.n[1], rays = this.q.giRays * 2; state({ depth: false, write: false, cull: null, blend: ['CONSTANT_ALPHA', 'ONE_MINUS_CONSTANT_ALPHA'] }); gl.enable(gl.SCISSOR_TEST); gl.scissor(J.i, J.k, J.w, J.h); gl.blendColor(0, 0, 0, 1 / (J.n + 1));
    for (let c = 0; c < 4; c++) { p.use(); this.giFB[J.y][0].bind(); gl.scissor(J.i, J.k, J.w, J.h); p.tex('tVox', t.vox).tex('tVoxN', t.voxN).tex('tG0', this.gB[0]).tex('tG1', this.gB[1]).tex('tG2', this.gB[2]).tex('tSkyView', t.sky).tex('tCloud', t.cloud).tex('tShC', t.shadow, this.cmpS); p.set('uLayer', J.y).set('uRay0', (J.n * rays) % 512).set('uRays', rays).set('uVoxel', g.spacing / 2); gl.uniform3i(p.loc.uVN.l, g.n[0] * 2, g.n[2] * 2, g.n[1] * 2); fullscreen();
      if (++J.y >= ny) { J.y = 0; J.n++; for (let y = 0; y < ny; y++) for (let q = 0; q < 3; q++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.giFB[y][1][q].id); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.giFB[y][2][q].id); gl.blitFramebuffer(J.i, J.k, J.i + J.w, J.k + J.h, J.i, J.k, J.i + J.w, J.k + J.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); } if (J.n > 30) this.giJobs.shift(); break; } }
    gl.disable(gl.SCISSOR_TEST); state({ blend: null });
  }
  stale(n = 2) { this.probePend?.fill(this.q.oneProbePass ? 1 : n); this.probeDirty = true; }
  pickProbe() { // the nearest probe that is out of date comes first; a second round for everybody follows, so that probes see each other's light
    const c = this.camPos, near = this.q.probeNear || 1e9; let best = 1e9, k = -1; this.world.probes.forEach((p, i) => { const d = Math.hypot(p[0] - c[0], p[2] - c[2]), n = this.probePend[i]; if (n && d <= near && d + (2 - n) * 400 < best) { best = d + (2 - n) * 400; k = i; } }); if (k < 0) this.probeDirty = false; else this.probeI = k; return k >= 0;
  }
  updateProbe() { // renders one cube face; every sixth call resolves an octahedral layer
    const w = this.world; if (!w || !w.probes.length || !this.probeDirty || (this.probeFaceI === 0 && !this.pickProbe())) return false; const i = this.probeI, k = this.probeFaceI, p = w.probes[i], D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][k], U = [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]][k], save = this.f.slice(), sv = [this.vp, this.vpNJ, this.fr].map((a) => a.slice());
    const cam = { pos: [p[0], p[1], p[2]], dir: D, up: U, fov: Math.PI / 2, aspect: 1, near: 0.15, far: 3000 }, s = this.probeFace; this.probing = true; this.camera(cam, s, s, 0, 0, true); const pt = this.pt; this.gbuffer(this.fb.pg, cam, { lod: this.q.lod * 0.3, probe: true }); if (this.wx.wet > 0.001) { if (!this.pw) { const X = (fmt) => new Tex({ w: s, h: s, fmt, filter: 'nearest' }); this.pw = { gA: X('srgb8'), gN: X('rgba16f'), gM: X('rgba8'), gE: pt.gE, depth: pt.depth }; this.fb.pw = new Target([this.pw.gA, this.pw.gN, this.pw.gM]); } this.wetPass(this.fb.pw, pt, 0); this.lighting(this.fb.face[k], this.pw, 1); } else this.lighting(this.fb.face[k], pt, 1); this.skyPass(this.fb.faceD[k]); this.probing = false; this.f.set(save); this.uboAll(); this.vp.set(sv[0]); this.vpNJ.set(sv[1]); this.fr.set(sv[2]);
    if (++this.probeFaceI === 6) { this.probeFaceI = 0; state({ depth: false, write: false, cull: null }); this.fb.probe[i][0].bind(); this.pr.env2.use().tex('tFaces', this.t.faces); fullscreen(); this.prefilter(this.t.probe, i, this.fb.probe[i]); this.probeAmb[i] = this.amb; this.probeK[i] = 1; this.probePend[i]--; }
    return true;
  }
  mirrorView(F3, g, i, cam, own) { // the scene as a mirror plate shows it: a small deferred render through a slanted window
    const save = this.f.slice(), sv = [this.vp, this.vpNJ, this.fr].map((a) => a.slice()), w = F3[0][0].w, h = F3[0][0].h, eye = this.camPos, t = this.t; this.probing = true; this.lowBeam = true; this.f.set([0, 0, 0, 1e6], F.split); this.camera(cam, w, h, 0, 0, true); this.gbuffer(F3[0][0], cam, { lod: this.q.lod * 0.5, probe: true, mirror: true }); let G = g; if (this.wx.wet > 0.001) { if (!own.mw) { const X = (fmt) => new Tex({ w, h, fmt, filter: 'nearest' }); own.mw = { gA: X('srgb8'), gN: X('rgba16f'), gM: X('rgba8'), gE: g.gE, depth: g.depth }; own.mwf = new Target([own.mw.gA, own.mw.gN, own.mw.gM]); } this.wetPass(own.mwf, g, 0); G = own.mw; }
    this.probing = false; this.lighting(F3[1][i], G, 2); this.skyPass(F3[2][i]); F3[2][i].bind(); const v = { pass: 'glass', occ: null, probe: true, mirror: true, vp: this.vp, fr: this.fr, cam: cam.pos, dir: cam.dir, lod: this.q.lod * 0.5, stats: this.stats, r: this }; for (const l of this.layers) if (l.glassy) l.draw(v); state({}); void t; this.camPos = eye; this.f.set(save); this.uboAll(); this.vp.set(sv[0]); this.vpNJ.set(sv[1]); this.fr.set(sv[2]);
  }
  // ------------------------------------------------------------------ passes
  camera(cam, w, h, jx, jy, cut) {
    const f = this.f, P = perspective(this.proj, cam.fov, cam.aspect, cam.near, cam.far); if (cam.win) { const [l, r, b, t] = cam.win; P[0] = (2 * cam.near) / (r - l); P[5] = (2 * cam.near) / (t - b); P[8] = (r + l) / (r - l); P[9] = (t + b) / (t - b); } lookDir(this.view, cam.pos, cam.dir, cam.up || [0, 1, 0]); mul(this.vpNJ, P, this.view); const J = this.projJ; J.set(P); J[8] += (2 * jx) / w; J[9] += (2 * jy) / h; mul(this.vp, J, this.view);
    f.set(this.vp, F.vp); f.set(this.vpNJ, F.vpnj); f.set(cut ? this.vpNJ : this.pvp, F.pvp); f.set(invert(mat4(), this.vp), F.ivp); f.set(this.view, F.view); f.set(J, F.proj); f.set(invert(mat4(), J), F.iproj); f.set([...cam.pos, this.time], F.cam); f.set([w, h, 1 / w, 1 / h], F.res); f.set([-jx / w, -jy / h, 0, 0], F.jit); f.set([cam.near, cam.far, this.frameNo, this.exposure || 1], F.misc); this.uboAll(); this.fr = frustum(this.vpNJ, this.fr);
  }
  gbuffer(fb, cam, o = {}) {
    fb.bind(); state({}); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); for (let i = 0; i < 4; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]);
    const v = { pass: 'gbuf', occ: o.probe || this.reset || this.noOcc ? null : this.occ, vp: this.vp, fr: this.fr, cam: cam.pos, dir: cam.dir, lod: o.lod ?? this.q.lod, probe: !!o.probe, mirror: !!o.mirror, stats: this.stats, r: this, bias: o.probe ? 0 : this.q.bias }; if (!o.probe) { v.step = Math.min(this.dt, 0.1) / 0.4; v.frame = this.frameNo; v.snap = this.reset; } this.layers.forEach((l, i) => { l.draw(v); DEV && !o.probe && this.mark?.('g' + i + ' ' + l.constructor.name); }); state({});
  }
  lighting(fb, g, probe) {
    const t = this.t, p = this.pr.light; fb.bind(); state({ depth: false, write: false, cull: null }); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); p.use().tex('tAlb', g.gA).tex('tNrm', g.gN).tex('tMat', g.gM).tex('tEmi', g.gE).tex('tDepth', g.depth).tex('tAO', probe || !this.q.ao ? t.white : t.ao1).tex('tAOZ', probe || !this.q.ao ? t.white : t.z).tex('tShC', t.shadow, this.cmpS).tex('tShD', t.shadow, this.rawS); this.bindGI(p); p.set('uShTaps', this.q.shTaps).set('uContact', probe ? -probe : this.q.contact); this.setLights(p); if (p.unit.tO) { const B = this.air?.on && this.air.F; p.tex('tO', B ? B.O : t.black); if (B) { const u = (this.airU ||= new Float32Array(24)); u.set(B.uni(this.time), 0); p.set('uG', u); } else p.set('uG', new Float32Array(24)); } fullscreen();
  }
  bindReflect(p) { const t = this.t; p.tex('tEnv', t.env2).tex('tShC', t.shadow, this.cmpS).tex('tZ', t.z).tex('tRain', t.rain, this.cmpS); this.bindGI(p); this.bindProbes(p); }
  bindProbes(p) { const t = this.t; if (t.probe) p.tex('tProbe', t.probe).tex('tProbeIdx', t.pidx).set('uProbePos', this.probePos).set('uProbeK', this.probeK).set('uProbeMap', this.probeMap); else p.tex('tProbe', t.env).tex('tProbeIdx', t.black).set('uProbeMap', [0, 0, 0, 0]); }
  bindGI(p) { const G = this.gB || this.dummyGI(); p.tex('tG0', G[0]).tex('tG1', G[1]).tex('tG2', G[2]); }
  dummyGI() { return (this._dg ||= [0, 1, 2].map(() => new Tex({ w: 1, h: 1, d: 1, fmt: 'rgba16f' }))); }
  setLights(p) { this.probing ? p.set('uNH', 0) && p.unit.tHS && p.tex('tHS', this.t.shadow, this.cmpS) : this.setBeams(p); // the lamps that matter most from here: distance relative to reach, faded near the cut-off so nothing pops
    const c = this.camPos || [0, 0, 0], L = this.lights, N = 40, K = this.f[F.night + 1], fl = this.flares; if (this.night < 0.01 || !L.length) this.lit = null; else if (!this.lit || this.frameNo % 6 === 0 || this.reset) { const s = L.filter((l) => !l.off).map((l) => [l, Math.hypot(l.p[0] - c[0], l.p[2] - c[2]) / l.r]).sort((a, b) => a[1] - b[1]), m = s[N]?.[1] ?? 1e9, P = new Float32Array(N * 4), C = new Float32Array(N * 4); s.slice(0, N).forEach(([l, d], i) => { const f = (m > 1e8 ? 1 : 1 - smooth(m * 0.75, m, d)) * K; P.set([...l.p, l.r], i * 4); C.set([l.c[0] * f, l.c[1] * f, l.c[2] * f, l.cone || 0], i * 4); }); this.lit = [Math.min(N, s.length), P, C]; }
    const n = Math.min(12, fl.length), A = this.lit; if (!n) { p.set('uNF', 0); if (!A) { p.set('uNL', 0); return; } p.set('uNL', A[0]).set('uLP', A[1]).set('uLC', A[2]); return; } if (this.flN !== this.frameNo) { this.flN = this.frameNo; const P = (this.flP ||= new Float32Array(N * 4)), C = (this.flC ||= new Float32Array(N * 4)); for (let i = 0; i < n; i++) { const l = fl[i]; P.set([...l.p, l.r], i * 4); C.set([...l.c, 0], i * 4); } if (A) { P.set(A[1].subarray(0, (N - n) * 4), n * 4); C.set(A[2].subarray(0, (N - n) * 4), n * 4); } this.flM = Math.min(N, n + (A?.[0] || 0)); }
    p.set('uNF', Math.min(n, 5)).set('uNL', this.flM).set('uLP', this.flP).set('uLC', this.flC);
  }
  skyPass(fb) { const t = this.t; fb.bind(); state({ write: false, cull: null }); const T = sunTransmittance(this.skyL[1], this.env.haze), k = 520; this.pr.sky.use().tex('tSkyView', t.sky).tex('tCloud', t.cloud).set('uDisc', this.f[F.sunc + 3] ? T.map((x) => x * k) : [0.5, 0.55, 0.6]).set('uStars', smooth(0.75, 1, this.night) * 0.12 * (1 - this.wx.over)); fullscreen(); }
  frame(cam, dt) {
    const t = this.t, f = this.fb, p = this.pr, q = this.q, F0 = this.f; this.time += dt; this.dt = dt; this.stats.draws = 0; this.stats.tris = 0; this.camPos = cam.pos; this.shadowMaps(q.shadowRes); if (this.reset) this.occ.drop(); this.occ.poll(); this.occ.hidden = 0; if (!caps.cbf) throw new Error('float render targets unavailable');
    cam.aspect = this.W / this.H; F0.set([0.82, 0.57, this.env.wind, 0.6], F.wind); const hz = this.env.fog = (this.baseFog ?? 1.4e-4) + (this.wx.mist || 0); F0.set([hz, 1 / 260, 0.74, 1.0], F.fog); const wx = this.wx, wet = wx.wet > 0.001; F0.set([wx.wet, wx.pud, wx.rain, this.env.wind], F.wet); F0.set([wx.flash, wx.az, wx.seed, wx.bolt], F.wx); if (this.skyDirty) { this.camera(cam, this.w, this.h, 0, 0, true); this.renderSky(); } else if (this.frameNo % (wx.over > 0.02 ? 24 : 90) === 5) { this.clouds(); }
    const n = this.frameNo % 32 + 1, jx = q.taa ? halton(n, 2) - 0.5 : 0, jy = q.taa ? halton(n, 3) - 0.5 : 0; for (const l of this.layers) l.update?.(cam, this); this.camera(cam, this.w, this.h, jx, jy, this.reset); F0.set([...(this.prevCam || cam.pos), this.time - dt], F.pcam); this.cascades(cam); this.uboAll(); if (this.air) { this.air.step(dt); DEV && this.mark?.('airsim'); }
    this.drawShadows(cam); if (wet || wx.rain > 0) { this.rainMap(cam); this.f.set(this.rainC.vp, F.rainvp); this.uboAll(); } this.drawBeams(); DEV && this.mark?.('shadows'); this.updateGI(q.giLayers * (this.giBoost > 0 && !this.q.oneProbePass ? (this.giBoost--, 3) : 1), q.giRays); if (this.giJobs?.length) this.giLocal(); DEV && this.mark?.('gi'); for (let i = 0; i < q.probeFaces + (this.probeBoost || 0); i++) if (!this.updateProbe()) break; this.cabin?.mirrors(this, cam); DEV && this.mark?.('probe'); this.gbuffer(f.g, cam); for (const l of this.layers) l.shadeUnder?.(this, cam); DEV && this.mark?.('gbuffer');
    state({ depth: false, write: false, cull: null });
    f.z.bind(); p.z.use().tex('tDepth', t.depth); fullscreen(); this.occ.capture(t.z, this.vpNJ, this.cabin?.visible ? 2.4 : 0);
    if (q.ao) { f.ao0.bind(); p.ao.use().tex('tZ', t.z).tex('tNrm', t.gN).set('uRad', 1.35); fullscreen(); f.ao1.bind(); p.aob.use().tex('tAOi', t.ao0).tex('tZ', t.z); fullscreen(); } DEV && this.mark?.('ao');
    let g = t; if (wet) { this.wetTargets(); this.wetPass(f.wet, t, 1); g = this.wetT; DEV && this.mark?.('wet'); }
    this.lighting(f.lit, g, false); DEV && this.mark?.('lighting');
    // reflections
    const H = this.frameNo & 1; if (q.ssr) { f.ssr.bind(); p.ssr.use().tex('tNrm', g.gN).tex('tMat', g.gM).tex('tDepth', t.depth).tex('tZ', t.z).tex('tHist', t.hist[1 - H]); fullscreen(); } DEV && this.mark?.('ssr');
    f.lit.bind(); // tLit alpha carries AO: copy through ao1 to avoid feedback
    state({ depth: false, write: false, cull: null, blend: ['ONE', 'ONE'] }); const s = p.spec.use().tex('tAlb', g.gA).tex('tNrm', g.gN).tex('tMat', g.gM).tex('tDepth', t.depth).tex('tLit', q.ao ? t.ao1 : t.white).tex('tSSR', q.ssr ? t.ssr : t.black).tex('tEnv', t.env2).set('uUseSSR', q.ssr && !this.reset ? 1 : 0); this.bindGI(s); this.bindProbes(s); fullscreen(); state({ blend: null }); DEV && this.mark?.('specular');
    this.skyPass(f.litD); DEV && this.mark?.('sky');
    if (this.air?.on) { f.lit.bind(); this.air.shade(this); }
    // haze + sun shafts
    state({ depth: false, write: false, cull: null }); f.shaft.bind(); if (q.shafts && !this.sunless) { p.shaft.use().tex('tZ', t.z).tex('tShC', t.shadow, this.cmpS); fullscreen(); } else gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    f.lit.bind(); state({ depth: false, write: false, cull: null, blend: ['ONE', 'SRC_ALPHA'] }); p.fog.use().tex('tDepth', t.depth).tex('tShaft', t.shaft).tex('tZ', t.z).tex('tSkyView', t.sky).tex('tCloud', t.cloud); this.setLights(p.fog); fullscreen(); state({ blend: null }); DEV && this.mark?.('fog'); if (this.air?.on) { this.air.view(this, f.lit); DEV && this.mark?.('air'); }
    // forward: car glass and other transparents
    f.litD.bind(); const v = { pass: 'glass', occ: this.reset || this.noOcc ? null : this.occ, vp: this.vp, fr: this.fr, cam: cam.pos, dir: cam.dir, lod: q.lod, stats: this.stats, r: this }; for (const l of this.layers) l.draw(v); DEV && this.mark?.('glass');
    // temporal resolve
    state({ depth: false, write: false, cull: null }); f.hist[H].bind(); p.taa.use().tex('tCur', t.lit).tex('tHist', t.hist[1 - H]).tex('tNrm', t.gN).tex('tDepth', t.depth).tex('tMat', g.gM).set('uOut', [this.W, this.H, 1 / this.W, 1 / this.H]).set('uReset', this.reset || !q.taa ? 1 : 0); fullscreen(); const pane = this.cabin?.visible, src0 = wx.rain > 0.01 || wx.wet > 0.35 || pane ? this.rainPass(t.hist[H], dt, pane) : t.hist[H], src = this.air?.bends ? this.bent(src0) : src0; DEV && this.mark?.('taa+rain');
    // exposure + bloom
    f.ex[H].bind(); p.expo.use().tex('tSrc', t.bloom[3] && !this.reset ? t.bloom[3] : src).tex('tPrev', t.ex[1 - H]).tex('tDepth', t.depth).set('uTx', [pane ? 2.2 : 0, 0, this.frameNo < 3 || this.expReset ? 1 : 0, 1 - Math.exp(-dt * 1.6)]); fullscreen(); this.expReset = false;
    let a = src; for (let i = 0; i < f.bloom.length; i++) { f.bloom[i].bind(); p.down.use().tex('tSrc', a).set('uTx', [1 / a.w, 1 / a.h, i ? 0 : 1, 0]); fullscreen(); a = t.bloom[i]; } state({ depth: false, write: false, cull: null, blend: ['ONE', 'ONE'] }); for (let i = f.bloom.length - 2; i >= 0; i--) { f.bloom[i].bind(); const b = t.bloom[i + 1]; p.up.use().tex('tSrc', b).set('uTx', [1 / b.w, 1 / b.h, 0.62, 0]); fullscreen(); } state({ blend: null }); DEV && this.mark?.('bloom');
    screen(this.W, this.H); if (this.debug) { p.debug.use().tex('tAlb', g.gA).tex('tNrm', g.gN).tex('tMat', g.gM).tex('tDepth', t.depth).tex('tAO', t.ao1).tex('tLit', t.lit).set('uMode', this.debug); fullscreen(); }
    else { const g = this.grade; /* film */ p.final.use().tex('tSrc', src).tex('tBloom', t.bloom[0]).tex('tExp', t.ex[H]).set('uTx', [1 / this.W, 1 / this.H, 0, 0]).set('uWB', this.wb || [1, 1, 1]).set('uGr0', [g.exp, g.con, g.sat, g.warm]).set('uGr1', [g.vig, g.grain, g.sharp, g.bloom]); fullscreen(); }
    DEV && this.mark?.('final'); this.pvp.set(this.vpNJ); this.prevCam = [...cam.pos]; this.reset = false; this.frameNo++;
  }
}
const norm = (a) => { const l = 1 / Math.hypot(...a); return a.map((x) => x * l); };
