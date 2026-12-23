// HDR pipeline: MSAA scene target -> half-res ambient occlusion -> mip bloom -> filmic composite (vignette, grain, lens dirt, focus blur, damage/horror looks).
import * as THREE from 'three';
import { gfx, settings } from '../core/settings.js';
import { U } from './uniforms.js';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const V = 'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms, extra = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra }); const q = new THREE.Mesh(tri, m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); s.userData.m = m; return s; };
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
const t = v => ({ value: v });
export class Post {
  constructor(r) {
    this.r = r; this.fx = { vignette: .55, sat: 1, tint: new THREE.Color(1, 1, 1), focus: 0, focusDist: 3, black: 1, aberr: .0012, grain: 1, exposure: 1.15, wave: 0, letterbox: 0, hurt: 0 };
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ return texture2D(t, u + o * px).rgb; } void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.))) * .0625; if (first > .5) { c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 2.4, l) + .035; } gl_FragColor = vec4(max(c, 0.), 1.); }`, { t: t(null), px: t(new THREE.Vector2()), first: t(0) });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; vec3 s(float x, float y){ return texture2D(t, u + vec2(x, y) * px).rgb; } void main(){ vec3 c = s(0., 0.) * 4. + (s(-1., 0.) + s(1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.); gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: t(null), px: t(new THREE.Vector2()), k: t(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.ao = pass(`uniform sampler2D d; uniform mat4 ip; uniform vec2 px; uniform float time;
      vec3 pos(vec2 q){ vec4 c = ip * vec4(q * 2. - 1., texture2D(d, q).r * 2. - 1., 1.); return c.xyz / c.w; }
      void main(){ vec3 p = pos(u); if (-p.z > 45.) { gl_FragColor = vec4(1.); return; } vec3 a = pos(u + vec2(px.x, 0.)) - p, b = p - pos(u - vec2(px.x, 0.)), c = pos(u + vec2(0., px.y)) - p, e = p - pos(u - vec2(0., px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
        float an = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, o = 0., rad = .42 / max(-p.z, .35); for (int i = 0; i < 10; i++) { float r = sqrt((float(i) + .5) / 10.), th = an + float(i) * 2.39996; vec3 v = pos(u + vec2(cos(th), sin(th) * px.y / px.x) * r * rad * .8) - p; float l = dot(v, v); o += max(0., dot(v, n) - .02) / (l + .015) * smoothstep(.5, .0, l); }
        gl_FragColor = vec4(vec3(clamp(1. - o * .11, 0., 1.)), 1.); }`, { d: t(null), ip: t(new THREE.Matrix4()), px: t(new THREE.Vector2()), time: U.uTime });
    this.blur = pass(`uniform sampler2D t; uniform vec2 px; void main(){ float s = 0.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) s += texture2D(t, u + (vec2(x, y) + .5) * px).r; gl_FragColor = vec4(vec3(s / 16.), 1.); }`, { t: t(null), px: t(new THREE.Vector2()) });
    this.comp = pass(`uniform sampler2D t, b, ao, d, n; uniform vec2 px; uniform float time, vig, sat, focus, fdist, black, aberr, grain, expo, hasAO, near, far, wave, box, hurt, bright; uniform vec3 tint;
      float dep(vec2 q){ float z = texture2D(d, q).r * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
      vec3 film(vec3 x){ x *= .82; vec3 a = x * (x + .0245786) - .000090537, c = x * (.983729 * x + .4329510) + .238081; return a / c; }
      const mat3 MI = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), MO = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
      void main(){ vec2 q = u, c2 = u - .5; q += vec2(sin(u.y * 9. + time * 1.7), cos(u.x * 7. + time * 1.3)) * wave * .008; float r2 = dot(c2, c2); vec2 ab = c2 * r2 * aberr * 9.;
        vec3 c = vec3(texture2D(t, q + ab).r, texture2D(t, q).g, texture2D(t, q - ab).b);
        if (focus > .01) { float z = dep(q), coc = clamp(abs(1. / z - 1. / fdist) * fdist * 1.4, 0., 1.) * focus; vec3 s = c; float w = 1.; for (int i = 0; i < 22; i++) { float a = float(i) * 2.39996, r = sqrt(float(i) + .5) * 2.6 * coc; vec2 o = vec2(cos(a), sin(a)) * r * px * 1.6; float z2 = dep(q + o); float k = z2 < z - .3 ? clamp(abs(1. / z2 - 1. / fdist) * fdist * 1.4, 0., 1.) : 1.; s += texture2D(t, q + o).rgb * k; w += k; } c = s / w; }
        if (hasAO > .5) c *= mix(1., texture2D(ao, q).r, .85);
        vec3 bl = texture2D(b, q).rgb; float dirt = texture2D(n, u * vec2(1.7, 1.)).g; dirt = smoothstep(.5, .85, dirt); c = c + bl * (.12 + dirt * .1);
        c *= expo * bright * black; c = MO * film(MI * c); c = clamp(c, 0., 1.);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c *= mix(vec3(1.), tint, .6); c += (1. - l) * (1. - l) * vec3(-.004, .0, .006); c = mix(c, vec3(l * 1.1, l * .25, l * .2), hurt * smoothstep(.05, .5, r2));
        c *= 1. - vig * smoothstep(.08, .62, r2) * .95; c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
        float g = fract(sin(dot(gl_FragCoord.xy + fract(time * 7.13) * 431., vec2(12.9898, 78.233))) * 43758.5453) - .5; c += g * grain * (.05 - .025 * l); if (abs(u.y - .5) > .5 - box * .11) c *= 0.; gl_FragColor = vec4(c, 1.); }`,
      { t: t(null), b: t(null), ao: t(null), d: t(null), n: U.uNoise, px: t(new THREE.Vector2()), time: U.uTime, vig: t(0), sat: t(1), focus: t(0), fdist: t(3), black: t(1), aberr: t(0), grain: t(1), expo: t(1), hasAO: t(0), near: t(.05), far: t(300), wave: t(0), box: t(0), hurt: t(0), bright: t(1), tint: t(new THREE.Color(1, 1, 1)) });
  }
  resize(w, h) {
    this.main?.dispose(); this.main?.depthTexture?.dispose(); this.mips?.forEach(m => m.dispose()); this.aoA?.dispose(); this.aoB?.dispose(); this.w = w; this.h = h;
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.main = rt(w, h, { samples: gfx.msaa, depthBuffer: true, depthTexture }); this.mips = []; let a = w / 2, b = h / 2; for (let i = 0; i < 6 && b > 6; i++) { this.mips.push(rt(a, b)); a /= 2; b /= 2; } this.aoA = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.aoB = rt(w / 2, h / 2, { type: THREE.UnsignedByteType });
  }
  run(s, target) { this.r.setRenderTarget(target); this.r.render(s, cam); }
  render(scene, camera, target = null) {
    const r = this.r, f = this.fx; r.setRenderTarget(this.main); r.autoClear = true; r.render(scene, camera); const info = { calls: r.info.render.calls, tris: r.info.render.triangles }; r.autoClear = false;
    if (gfx.ssao) { const m = this.ao.userData.m.uniforms; m.d.value = this.main.depthTexture; m.ip.value.copy(camera.projectionMatrixInverse); m.px.value.set(2 / this.w, 2 / this.h); this.run(this.ao, this.aoA); const q = this.blur.userData.m.uniforms; q.t.value = this.aoA.texture; q.px.value.set(2 / this.w, 2 / this.h); this.run(this.blur, this.aoB); }
    if (gfx.bloom) { const m = this.down.userData.m.uniforms; let src = this.main; this.mips.forEach((d, i) => { m.t.value = src.texture; m.px.value.set(1 / src.width, 1 / src.height); m.first.value = i ? 0 : 1; this.run(this.down, d); src = d; }); const k = this.up.userData.m.uniforms; for (let i = this.mips.length - 1; i > 0; i--) { k.t.value = this.mips[i].texture; k.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); k.k.value = 1; this.run(this.up, this.mips[i - 1]); } }
    const c = this.comp.userData.m.uniforms; c.t.value = this.main.texture; c.b.value = this.mips[0].texture; c.ao.value = this.aoB.texture; c.d.value = this.main.depthTexture; c.px.value.set(1 / this.w, 1 / this.h); c.vig.value = f.vignette; c.sat.value = f.sat; c.tint.value.copy(f.tint); c.focus.value = f.focus; c.fdist.value = f.focusDist; c.black.value = f.black; c.aberr.value = f.aberr; c.grain.value = settings.grain ? f.grain : 0; c.expo.value = f.exposure; c.hasAO.value = gfx.ssao ? 1 : 0; c.near.value = camera.near; c.far.value = camera.far; c.wave.value = f.wave; c.box.value = f.letterbox; c.hurt.value = f.hurt; c.bright.value = settings.brightness;
    this.run(this.comp, target); r.setRenderTarget(null); r.autoClear = true; return info;
  }
}
