import * as THREE from 'three';
import { buildWorld, paletteData, SIZE, FIRE } from './world.js';
import * as SH from './shaders.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const canvas = $('view');
const say = t => { $('status').textContent = t; };
const nextFrame = () => new Promise(r => setTimeout(r, 30));

// ---------------------------------------------------------------- settings
const state = { time: .3, fire: 1, fog: .42, pixel: 0, bounces: 2, cell: 1, view: 0, denoise: true, retro: false, orbit: false, sound: false };
const cam = { yaw: .14, pitch: .15, dist: 84, target: new THREE.Vector3(131, 22, 134) };
const HOME = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, target: cam.target.clone() };

// Sky keyframes: time, zenith, horizon, glow, light colour, light direction, stars, exposure.
// The light fades to black wherever its direction jumps from sun to moon and back.
const DAY = [
  [0,   [.10,.13,.34], [.62,.26,.20], [1.5,.50,.14], [2.6,1.05,.42], [-.80,.20,-.56], .1, .95],
  [.13, [.030,.040,.13], [.17,.09,.14], [.30,.10,.06], [0,0,0], [-.80,.06,-.56], .6, 1.1],
  [.131,[.030,.040,.13], [.17,.09,.14], [.30,.10,.06], [0,0,0], [-.42,.34,-.84], .6, 1.1],
  [.28, [.012,.022,.060], [.034,.056,.105], [.04,.06,.09], [.42,.56,.92], [-.42,.40,-.84], 1, 1.6],
  [.44, [.012,.022,.060], [.034,.056,.105], [.04,.06,.09], [.42,.56,.92], [.05,.62,-.80], 1, 1.6],
  [.58, [.05,.08,.20], [.24,.17,.22], [.4,.16,.12], [0,0,0], [.3,.7,-.7], .4, 1.05],
  [.581,[.05,.08,.20], [.24,.17,.22], [.4,.16,.12], [0,0,0], [.86,.10,-.42], .4, 1.05],
  [.72, [.16,.28,.58], [.86,.60,.44], [1.6,.75,.3], [6.2,3.5,1.7], [.80,.34,-.42], 0, .62],
  [1,   [.17,.36,.82], [.62,.76,.92], [.5,.45,.35], [5.2,4.7,3.9], [.42,.86,.30], 0, .42],
];
function daylight(t) {
  let i = 0; while (i < DAY.length - 2 && t > DAY[i + 1][0]) i++;
  const a = DAY[i], b = DAY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), v = n => new THREE.Vector3(...a[n].map((x, j) => mix(x, b[n][j], k)));
  return { zen: v(1), hor: v(2), glow: v(3), sun: v(4), dir: v(5).normalize(), stars: mix(a[6], b[6], k), exposure: mix(a[7], b[7], k) };
}

// ---------------------------------------------------------------- engine
class Engine {
  constructor(renderer, world, fullFloat) {
    this.wide = fullFloat ? THREE.FloatType : THREE.HalfFloatType; this.r = renderer; this.world = world;
    this.camera = new THREE.PerspectiveCamera(50, 1, .5, 1000);
    this.quadCam = new THREE.Camera(); this.scene = new THREE.Scene();
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.scene.add(this.quad);

    const vox = new THREE.Data3DTexture(world.data, SIZE.x, SIZE.y, SIZE.z);
    vox.format = THREE.RGFormat; vox.type = THREE.UnsignedByteType; vox.minFilter = vox.magFilter = THREE.NearestFilter; vox.unpackAlignment = 1; vox.needsUpdate = true;
    const pal = paletteData(), v3 = () => new THREE.Vector3(), u = x => ({ value: x });
    // one shared uniform pool; every material picks what its shader declares
    this.u = {
      uTime: u(0), uFog: u(0), uCam: u(v3()), uCamRot: u(new THREE.Matrix3()), uTan: u(new THREE.Vector2()),
      uZen: u(v3()), uHor: u(v3()), uGlow: u(v3()), uSunDir: u(v3()), uSunCol: u(v3()),
      uVox: u(vox), uPal: u(Array.from({ length: 64 }, (_, i) => new THREE.Vector4().fromArray(pal.base, i * 4))), uVary: u(pal.vary),
      uCell: u(1), uFrame: u(0), uBounces: u(2), uLightN: u(0), uL: u(Array.from({ length: 16 }, () => new THREE.Vector4())), uLC: u(Array.from({ length: 16 }, v3)),
      uPrevVP: u(new THREE.Matrix4()), uPrevCam: u(v3()), uPrevRot: u(new THREE.Matrix3()), uStatic: u(0), uMaxF: u(1024), uMaxO: u(48), uRes: u(new THREE.Vector2()),
      uStep: u(1), uFireA: u(v3()), uFireB: u(v3()), uFlame: u(1), uStars: u(1), uSunSize: u(.06), uView: u(0),
      uTexel: u(new THREE.Vector2()), uFirst: u(0), uCanvas: u(new THREE.Vector2()), uPixel: u(3), uExposure: u(1), uBloom: u(.11), uRetro: u(0), uPx: u(1),
    };
    for (const t of ['tG', 'tA', 'tGp', 'tF', 'tO', 'tV', 'hF', 'hO', 'hV', 'tC', 'tB']) this.u[t] = u(null);
    const mat = (frag, vert = SH.VERT, extra = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: this.u, depthTest: false, depthWrite: false, ...extra });
    this.m = { gbuffer: mat(SH.GBUFFER), light: mat(SH.LIGHT), accum: mat(SH.ACCUM), atrous: mat(SH.ATROUS), composite: mat(SH.COMPOSITE), down: mat(SH.DOWN), up: mat(SH.UP), final: mat(SH.FINAL) };

    // embers + fireflies
    this.nEmber = 90; this.nFly = 9; const n = this.nEmber + this.nFly;
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.sparks = new THREE.Points(this.sparkGeo, mat(SH.SPARK_FRAG, SH.SPARK_VERT, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    this.sparks.frustumCulled = false; this.sparkScene = new THREE.Scene(); this.sparkScene.add(this.sparks);
    this.embers = Array.from({ length: this.nEmber }, () => ({ life: Math.random() * 3 - 3, p: v3(), v: v3() }));
    this.fly = Array.from({ length: this.nFly }, (_, i) => ({ a: i * 2.4, s: .5 + Math.random() * .5, c: [[146, 160], [104, 152], [166, 148], [150, 104], [118, 104], [170, 176], [112, 178], [152, 186], [98, 128]][i] }));
    this.frame = 0; this.samples = 0; this.flare = 0; this.maxOHold = 0;
  }
  async compile(report) {
    const entries = Object.entries(this.m); let i = 0;
    for (const [name, m] of entries) { report(name, i++ / entries.length); this.quad.material = m; await this.r.compileAsync(this.scene, this.quadCam); }
  }
  resize(w, h, pixel) {
    this.canvasW = w; this.canvasH = h; this.pixel = pixel;
    const W = Math.ceil(w / pixel), H = Math.ceil(h / pixel);
    if (this.W === W && this.H === H) return;
    this.W = W; this.H = H; (this.rts || []).forEach(t => t.dispose()); this.rts = [];
    const rt = (count, types, filter = THREE.NearestFilter, ww = W, hh = H) => {
      const t = new THREE.WebGLRenderTarget(ww, hh, { count, type: types[0], format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: false, generateMipmaps: false });
      t.textures.forEach((x, i) => { x.type = types[i] ?? types[0]; }); this.rts.push(t); return t;
    };
    const F = this.wide, h16 = THREE.HalfFloatType, L = THREE.LinearFilter;
    this.g = [rt(2, [F, h16]), rt(2, [F, h16])]; this.lightRT = rt(3, [h16, h16, h16]);
    this.hist = [rt(3, [h16, h16, F]), rt(3, [h16, h16, F])]; this.ping = [rt(3, [h16, h16, h16]), rt(3, [h16, h16, h16])];
    this.hdr = rt(1, [h16], L); this.mips = []; this.ups = [];
    for (let i = 1, a = W, b = H; i <= 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(rt(1, [h16], L, a, b)); if (i < 6) this.ups.push(rt(1, [h16], L, a, b)); }
    this.reset();
  }
  reset() { this.samples = 0; this.fresh = true; }
  pass(material, target) { this.quad.material = material; this.r.setRenderTarget(target); this.r.render(this.scene, this.quadCam); }
  updateSparks(t, dt, night) {
    const P = this.sparkGeo.attributes.position.array, C = this.sparkGeo.attributes.color.array; let k = 0;
    for (const e of this.embers) {
      e.life -= dt * .55;
      if (e.life <= 0 && Math.random() < dt * (1.1 * state.fire + this.flare * 9)) {
        const a = Math.random() * 6.283, r = Math.random() * 3; e.life = 1; e.seed = Math.random() * 99;
        e.p.set(FIRE.x + Math.cos(a) * r, FIRE.y + 6 + Math.random() * 5, FIRE.z + Math.sin(a) * r); e.v.set(Math.cos(a) * 2.5, 9 + Math.random() * 11 + this.flare * 9, Math.sin(a) * 2.5);
      }
      if (e.life > 0) { e.v.x += Math.sin(t * 3 + e.seed) * dt * 11; e.v.z += Math.cos(t * 2.6 + e.seed * 2) * dt * 11; e.v.multiplyScalar(1 - dt * .55); e.p.addScaledVector(e.v, dt); }
      const b = e.life > 0 ? Math.min(1, e.life * 1.6) * 9 : 0;
      P.set([e.p.x, e.p.y, e.p.z], k * 3); C.set([b, b * .36 * (e.life + .3), b * .05, .5], k * 4); k++;
    }
    const L = this.u.uL.value, LC = this.u.uLC.value; let n = 0;
    for (const l of this.world.lights) { L[n].set(...l.p, l.r * l.r + 1); LC[n].set(...l.c).multiplyScalar(l.i); n++; }
    for (const f of this.fly) {
      const s = t * .16 * f.s + f.a, x = f.c[0] + Math.sin(s * 1.7) * 9 + Math.sin(s * 4.1) * 3, z = f.c[1] + Math.cos(s * 1.3) * 8 + Math.cos(s * 3.7) * 3;
      const y = Math.max(this.world.floor(x, z) + 1, 13) + 5 + Math.sin(s * 5.3 + f.a) * 2.6, on = night * clamp(.45 + Math.sin(t * 1.1 * f.s + f.a * 3) * .9, 0, 1);
      P.set([x, y, z], k * 3); C.set([on * 5, on * 7.5, on * 1.2, .8], k * 4); k++;
      if (n < 15) { L[n].set(x, y, z, 1.5); LC[n].set(.62, 1, .18).multiplyScalar(on * 6.5); n++; }
    }
    this.u.uLightN.value = n;
    this.sparkGeo.attributes.position.needsUpdate = this.sparkGeo.attributes.color.needsUpdate = true;
  }
  render(t, dt) {
    const u = this.u, c = this.camera, { W, H } = this, d = daylight(state.time);
    // camera, plus last frame's camera for reprojection
    u.uPrevCam.value.copy(u.uCam.value); u.uPrevRot.value.copy(u.uCamRot.value);
    c.aspect = this.canvasW / this.canvasH; c.fov = c.aspect < .8 ? 62 : 48; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const vp = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), still = !this.fresh && this.lastVP && vp.equals(this.lastVP);
    u.uPrevVP.value.copy(this.lastVP || vp); this.lastVP = vp; u.uStatic.value = still ? 1 : 0;
    u.uCam.value.copy(c.position); u.uCamRot.value.setFromMatrix4(c.matrixWorld);
    const tan = Math.tan(c.fov * Math.PI / 360); u.uTan.value.set(tan * c.aspect, tan);
    // sky and light
    u.uTime.value = t; u.uFog.value = state.fog * .0125 * mix(.4, 1, d.stars); u.uZen.value.copy(d.zen); u.uHor.value.copy(d.hor); u.uGlow.value.copy(d.glow); u.uSunDir.value.copy(d.dir); u.uSunCol.value.copy(d.sun);
    u.uStars.value = d.stars; u.uSunSize.value = d.stars > .3 ? .062 : .05; u.uExposure.value = d.exposure;
    u.uFrame.value = this.frame++; u.uRes.value.set(W, H); u.uCell.value = state.cell; u.uBounces.value = state.bounces;
    u.uMaxO.value = this.maxOHold > 0 ? 6 : 64; this.maxOHold -= dt;
    // The flames flicker as two lobes. Both are applied after denoising, so the
    // light dances without ever disturbing the accumulated samples.
    const n = (a, b) => Math.sin(t * a + b) * .5 + Math.sin(t * a * 2.17 + b * 3) * .3 + Math.sin(t * a * 4.7 + b * 7) * .2, I = state.fire * (1 + this.flare * .9);
    const A = I * (1 + .20 * n(7.3, 1) + .1 * n(2.1, 4)), B = I * (1 + .20 * n(6.1, 5) + .1 * n(2.4, 2));
    u.uFireA.value.set(A, A * (.93 + A * .07), A); u.uFireB.value.set(B, B * (.93 + B * .07), B); u.uFlame.value = clamp(.35 + .65 * Math.sqrt(I), .3, 1.5); this.flare *= Math.exp(-dt * 1.3);
    this.updateSparks(t, dt, d.stars);

    const [G, Gp] = this.g, [Hn, Hp] = this.hist;
    this.pass(this.m.gbuffer, G); u.tG.value = G.textures[0]; u.tA.value = G.textures[1]; u.tGp.value = this.fresh ? G.textures[0] : Gp.textures[0];
    this.pass(this.m.light, this.lightRT);
    let src = this.lightRT; const bind = r => { u.tF.value = r.textures[0]; u.tO.value = r.textures[1]; u.tV.value = r.textures[2]; };
    bind(src);
    if (state.view !== 4) {
      if (this.fresh) { this.r.setRenderTarget(Hp); this.r.clear(); }
      u.hF.value = Hp.textures[0]; u.hO.value = Hp.textures[1]; u.hV.value = Hp.textures[2];
      this.pass(this.m.accum, Hn); src = Hn; bind(src);
      if (state.denoise) for (let i = 0; i < 4; i++) { u.uStep.value = 1 << i; const dst = this.ping[i & 1]; this.pass(this.m.atrous, dst); src = dst; bind(src); }
    }
    u.uView.value = state.view === 4 ? 0 : state.view; this.pass(this.m.composite, this.hdr);
    if (state.view === 0 || state.view === 4) { u.uPx.value = H / (2 * tan); this.r.setRenderTarget(this.hdr); this.r.render(this.sparkScene, c); }
    // bloom pyramid
    let from = this.hdr; this.mips.forEach((m, i) => { u.tC.value = from.texture; u.uTexel.value.set(1 / from.width, 1 / from.height); u.uFirst.value = i ? 0 : 1; this.pass(this.m.down, m); from = m; });
    for (let i = this.ups.length - 1; i >= 0; i--) { u.tC.value = from.texture; u.tB.value = this.mips[i].texture; u.uTexel.value.set(1 / from.width, 1 / from.height); this.pass(this.m.up, this.ups[i]); from = this.ups[i]; }
    u.tC.value = this.hdr.texture; u.tB.value = from.texture; u.uPixel.value = this.pixel; u.uCanvas.value.set(this.canvasW, this.canvasH); u.uRetro.value = state.retro ? 1 : 0;
    this.pass(this.m.final, null);
    this.g.reverse(); this.hist.reverse(); this.fresh = false; this.samples = still ? this.samples + 1 : 1;
  }
}

// ---------------------------------------------------------------- camera control
const keys = new Set(); const ptr = new Map(); let pinch = 0, pulled = cam.dist, dragged = 0;
function placeCamera(engine, dt) {
  const c = engine.camera, fwd = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x), v = 34 * dt * (keys.has('shift') ? 2 : 1);
  if (keys.has('w')) cam.target.addScaledVector(fwd, v); if (keys.has('s')) cam.target.addScaledVector(fwd, -v);
  if (keys.has('d')) cam.target.addScaledVector(right, v); if (keys.has('a')) cam.target.addScaledVector(right, -v);
  if (keys.has('e')) cam.target.y += v * .7; if (keys.has('q')) cam.target.y -= v * .7;
  if (state.orbit && !ptr.size) cam.yaw += dt * .07;
  const T = cam.target; T.x = clamp(T.x, 40, 216); T.z = clamp(T.z, 40, 216); T.y = clamp(T.y, engine.world.floor(T.x, T.z) + 5, 70);
  const dir = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  // pull the camera in if something solid is in the way of its far end
  const p = new THREE.Vector3(), free = r => { p.copy(T).addScaledVector(dir, r); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) if (engine.world.solid(p.x + a * 1.5, p.y + b * 1.5, p.z + e * 1.5)) return false; return p.y > 14.5; };
  let r = cam.dist; while (r > 4 && !free(r)) r -= .5;
  pulled = Math.abs(r - pulled) < .02 ? r : mix(pulled, r, 1 - Math.exp(-dt * (r < pulled ? 14 : 4))); if (!free(pulled)) pulled = r;
  c.position.copy(T).addScaledVector(dir, pulled); c.lookAt(T);
}
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; dragged = 0; canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); dragged += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 1) { cam.yaw -= dx * .005; cam.pitch = clamp(cam.pitch + dy * .004, -.12, 1.35); }
  else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.dist = clamp(cam.dist * pinch / d, 10, 105); pinch = d; }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(clamp(e.deltaY, -120, 120) * .0012), 10, 105); }, { passive: false });
const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox';
addEventListener('keydown', e => { if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); keys.add(k); if (k === 'f' && !e.repeat) stoke(); if (k === 'h' && !e.repeat) document.body.classList.toggle('bare'); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); ptr.clear(); });

// ---------------------------------------------------------------- interface
let engine; const sound = createSound(() => state.fire);
function stoke() { if (engine) { engine.flare = Math.min(1.6, engine.flare + 1); sound.pop(); } }
function clock(t) { const h = (18.5 + t * 17.5) % 24, m = Math.floor(h % 1 * 4) * 15; return `${String(Math.floor(h)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
const labels = { time: () => clock(state.time), fire: () => state.fire === 0 ? 'out' : Math.round(state.fire * 100) + '%', fog: () => state.fog === 0 ? 'none' : Math.round(state.fog * 100) + '%', pixel: () => state.pixel ? state.pixel + 'x' : 'auto', bounces: () => String(state.bounces) };
for (const id of Object.keys(labels)) {
  const el = $(id), show = () => { $(id + '-v').textContent = labels[id](); };
  el.value = state[id]; show();
  el.addEventListener('input', () => { state[id] = +el.value; show(); if (!engine) return; if (id === 'time') engine.maxOHold = 1; if (id === 'fog') engine.maxOHold = .5; if (id === 'bounces') engine.reset(); if (id === 'pixel') fit(); });
}
for (const id of ['view', 'cell']) $(id + '-s').addEventListener('change', e => { state[id] = +e.target.value; engine?.reset(); });
for (const id of ['denoise', 'retro', 'orbit', 'sound']) { $(id).checked = state[id]; $(id).addEventListener('change', e => { state[id] = e.target.checked; if (id === 'sound') sound.set(state.sound).then(ok => { if (!ok) { state.sound = false; e.target.checked = false; } }); }); }
$('stoke').addEventListener('click', stoke);
$('home').addEventListener('click', () => { Object.assign(cam, { yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist }); cam.target.copy(HOME.target); });
$('tune').addEventListener('click', () => { const open = $('panel').hidden; $('panel').hidden = !open; $('tune').setAttribute('aria-expanded', open); });

// ---------------------------------------------------------------- sizing: pixels grow until the GPU keeps up
let autoPixel = 0, floorPixel = 1, times = [];
function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 3), w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
  if (!autoPixel) { autoPixel = Math.max(1, Math.round(Math.sqrt(w * h / 190000))); floorPixel = Math.max(1, Math.floor(Math.sqrt(w * h / 420000))); }
  if (canvas.width !== w || canvas.height !== h) engine.r.setSize(w, h, false);
  engine.resize(w, h, state.pixel || autoPixel);
}
function pace(ms) {
  if (document.hidden || ms > 3000) return; times.push(ms); if (times.length < 45) return;
  const s = times.sort((a, b) => a - b), mid = s[s.length >> 1]; times = [];
  const rays = engine.W * engine.H * (1 + 2 + (state.bounces + 1) * 2 + state.bounces) * 1000 / mid;
  $('stats').textContent = `${engine.W} × ${engine.H} · ${Math.round(1000 / mid)} fps · about ${rays > 1e6 ? Math.round(rays / 1e6) + ' million' : Math.round(rays / 1e3) + ' thousand'} rays a second · ${Math.min(engine.samples, 1024)} samples per pixel`;
  if (state.pixel) return;
  if (mid > 27 && autoPixel < 14) { floorPixel = autoPixel + 1; autoPixel += mid > 60 ? 2 : 1; fit(); }
  else if (mid < 12.5 && autoPixel > floorPixel) { autoPixel--; fit(); }
}

// ---------------------------------------------------------------- start
async function start() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); }
  catch { return fail('This scene needs WebGL 2, which this browser has turned off or doesn’t support.'); }
  const gl = renderer.getContext(), fullFloat = !!gl.getExtension('EXT_color_buffer_float');
  if (!fullFloat && !gl.getExtension('EXT_color_buffer_half_float')) return fail('This graphics chip can’t draw to floating-point textures, which the ray tracer needs.');
  renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(1); renderer.setClearColor(0, 0);
  say('Growing the forest'); await nextFrame();
  const world = buildWorld(); engine = new Engine(renderer, world, fullFloat); fit();
  await engine.compile((name, f) => { say('Compiling the light'); $('bar').style.width = 25 + f * 75 + '%'; });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); fail('The graphics driver stopped the scene. Reload the page and pick a larger pixel size.'); });
  new ResizeObserver(() => fit()).observe(canvas);
  let last = performance.now(), clockT = 20;
  renderer.setAnimationLoop(now => { const ms = now - last; last = now; const dt = clamp(ms / 1000, .001, .1); clockT += dt; placeCamera(engine, dt); engine.render(clockT, dt); pace(ms); if (!document.body.classList.contains('lit')) document.body.classList.add('lit'); });
  window.campfire = { engine, state, cam, fit, step: (t, dt = .016) => { placeCamera(engine, dt); engine.render(t, dt); } };   // for the console
}
function fail(msg) { document.body.classList.remove('lit'); document.body.classList.add('failed'); say(msg); }
start().catch(e => { console.error(e); fail('The scene failed to start: ' + e.message); });
