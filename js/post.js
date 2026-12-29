// Film finish: soft bloom around lamps, filmic tone curve, vignette, fine grain, and eyelids.
import * as T from '../vendor/three.module.js';
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new T.Scene(); this.s.add(this.q);
    const o = { type: T.HalfFloatType, depthBuffer: false }; this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); this.mips = [0, 1, 2, 3, 4].map(() => new T.WebGLRenderTarget(4, 4, o)); this.ups = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, o));
    const mk = (u, f, x = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false, ...x });
    this.down = mk({ a: { value: null }, p: { value: new T.Vector2() }, first: { value: 0 } }, 'uniform sampler2D a; uniform vec2 p; uniform float first; vec3 s(vec2 o){ vec3 c = texture2D(a, u + o*p).rgb; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c = min(c, vec3(6.)) * smoothstep(.75, 2.2, l); } return c; } void main(){ gl_FragColor = vec4(s(vec2(0.))*.25 + (s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125 + (s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625, 1.); }', { toneMapped: false });
    this.up = mk({ a: { value: null }, b: { value: null }, p: { value: new T.Vector2() } }, 'uniform sampler2D a, b; uniform vec2 p; vec3 s(vec2 o){ return texture2D(a, u + o*p).rgb; } void main(){ gl_FragColor = vec4(texture2D(b, u).rgb + (s(vec2(0.))*4. + 2.*(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.))) + s(vec2(1.))+s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.)))/16., 1.); }', { toneMapped: false });
    this.fin = mk({ a: { value: null }, b: { value: null }, t: { value: 0 }, lids: { value: 1 }, dim: { value: 1 }, tense: { value: 0 }, asp: { value: 1.6 } }, `uniform sampler2D a, b; uniform float t, lids, dim, tense, asp; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + t)*43758.5453); }
      void main(){ vec2 d = u - .5; float r2 = dot(d*vec2(min(asp,1.7),1.), d*vec2(min(asp,1.7),1.)); vec3 c = texture2D(a, u).rgb; c.r = mix(c.r, texture2D(a, u + d*.0016).r, .7); c.b = mix(c.b, texture2D(a, u - d*.0016).b, .7); c += texture2D(b, u).rgb * .085;
        c *= 1. - r2*(.42 + tense*.5); float g = dot(c, vec3(.3,.59,.11)); c = mix(c, vec3(g)*vec3(.94,1.,1.06), tense*.22); c *= dim;
        float lid = smoothstep(lids*.62 + .02, lids*.62 - .06, abs(d.y) + d.x*d.x*.25*(1.-lids)); c *= mix(lid, 1., step(.999, lids));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (h(gl_FragCoord.xy) - .5) * (.028 + .012*tense); }`);
  }
  size(w, h) { this.main.setSize(w, h); this.mips.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))); this.ups.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))); this.fin.uniforms.asp.value = w / h; }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.cam); }
  render(scene, cam, t) {
    this.r.setRenderTarget(this.main); this.r.render(scene, cam); let src = this.main;
    this.mips.forEach((m, i) => { const u = this.down.uniforms; u.a.value = src.texture; u.p.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = 3; i >= 0; i--) { const u = this.up.uniforms; u.a.value = src.texture; u.b.value = this.mips[i].texture; u.p.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.ups[i]); src = this.ups[i]; }
    const f = this.fin.uniforms; f.a.value = this.main.texture; f.b.value = src.texture; f.t.value = (t * 7.13) % 10; this.pass(this.fin, null);
  }
}
