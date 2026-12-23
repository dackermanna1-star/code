// Night sky dome: moonlit cloud deck that thickens with the storm, lit from within by lightning. Also builds the two reflection environments.
import * as THREE from 'three';
import { U } from '../render/uniforms.js';
import { setEnv } from '../render/materials.js';
export class Sky {
  constructor(scene) {
    this.u = { uTime: U.uTime, uNoise: U.uNoise, storm: { value: 0 }, flash: { value: 0 }, fogc: U.uFogCol, moon: { value: new THREE.Vector3(-.45, .52, -.72).normalize() }, dawn: { value: 0 }, fdir: { value: new THREE.Vector3(1, .2, .4) } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `varying vec3 d; uniform float uTime, storm, flash, dawn; uniform vec3 moon, fogc, fdir; uniform sampler2D uNoise;
      float f(vec2 p){ return texture2D(uNoise, p).g * .6 + texture2D(uNoise, p * 2.3 + .2).g * .28 + texture2D(uNoise, p * 6.1).r * .12; }
      void main(){ vec3 v = normalize(d); float h = max(v.y, .0); vec2 q = v.xz / (h + .22) * .11; float t = uTime * .0016 * (1. + storm * 2.); float c = f(q + t), c2 = f(q * 1.7 - t * .7 + .4); float cov = smoothstep(.62 - storm * .3, .82 - storm * .25, c * .62 + c2 * .42); float m = max(dot(v, moon), 0.);
        vec3 base = mix(vec3(.0085, .013, .022), vec3(.0022, .0035, .0075), pow(h, .6)); float star = step(.9975, fract(sin(dot(floor(v.xz / (h + .3) * 260.), vec2(12.98, 78.23))) * 43758.5)) * smoothstep(.1, .5, h); vec3 col = base + star * .16 * (1. - cov) * (1. - storm);
        float disc = smoothstep(.99955, .9997, m); col += (vec3(.85, .88, .8) * disc * 1.6 + vec3(.05, .06, .07) * pow(m, 90.) + vec3(.015, .019, .026) * pow(m, 7.)) * (1. - storm * .85) * (1. - cov * .82);
        vec3 cl = vec3(.0095, .0125, .0175) * (.5 + c2) + vec3(.045, .052, .06) * pow(m, 5.) * (1. - storm * .8) * (1.2 - cov * .5); col = mix(col, cl * (1. - storm * .25), cov * .9); float fl = flash * (.25 + 1.6 * pow(max(dot(v, normalize(fdir)), 0.), 3.)) * (.4 + c * 1.1); col += vec3(.5, .58, .85) * fl;
        vec3 dw = mix(vec3(.62, .42, .32), vec3(.22, .3, .42), smoothstep(0., .5, h)) * (.55 + .6 * c2) * (.6 + .7 * pow(max(dot(v, normalize(vec3(1., .1, .35))), 0.), 2.)); col = mix(col, dw * .75, dawn); col = mix(fogc, col, smoothstep(.0, .2, v.y)); gl_FragColor = vec4(col, 1.); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; scene.add(this.mesh);
  }
  buildEnvs(renderer) { // small light-box scenes prefiltered once: strip lights over warm shelves inside, canopy panels and neon outside
    const pm = new THREE.PMREMGenerator(renderer), mk = (list, bg) => { const s = new THREE.Scene(); s.background = new THREE.Color(...bg); for (const [x, y, z, w, h, d, c] of list) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); } const t = pm.fromScene(s, .012, .1, 60); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t.texture; };
    const inn = [[0, -1.6, 0, 16, .1, 10, [.2, .17, .11]], [0, 1.5, 0, 16, .1, 10, [.3, .3, .28]], [-6.5, 0, 0, .1, 3.2, 10, [.22, .2, .16]], [6.5, 0, 0, .1, 3.2, 10, [.26, .23, .17]], [0, 0, -5, 16, 3.2, .1, [.2, .23, .25]], [0, 0, 5, 16, 3.2, .1, [.02, .025, .03]]]; for (let x = -4.5; x <= 4.5; x += 3) for (const z of [-2.4, 1.2]) inn.push([x, 1.42, z, 1.2, .06, .3, [11, 12, 11.4]]); for (let y = -1; y < 1; y += .5) inn.push([0, y, -4.9, 9, .16, .1, [.5, .45, .35]]);
    const out = [[0, -1.7, 0, 60, .1, 60, [.006, .007, .008]], [0, 3, 6, 11, .1, 6, [.05, .055, .05]], [0, .2, -9, 13, 2, .1, [.5, .52, .46]], [0, 2.6, -8.6, 5, .5, .1, [2.6, .25, .12]], [0, 2, -25, 60, 6, .1, [.003, .004, .005]]]; for (let x = -4; x <= 4; x += 2.7) for (const z of [4.6, 7.6]) out.push([x, 2.9, z, .9, .06, .9, [9, 10, 8.4]]);
    const a = mk(inn, [.05, .05, .045]), b = mk(out, [.006, .009, .013]); setEnv(a, b); U.uEnvLum.value.set(.34, .16); pm.dispose();
  }
}
