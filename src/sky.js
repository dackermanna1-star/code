// Low winter cloud, falling snow, breath and the steam that leaks out of basements.
import * as THREE from '../vendor/three.module.min.js';
import { COMMON } from './glsl.js';
import { U } from './materials.js';
const G3 = THREE.GLSL3, RAW = THREE.RawShaderMaterial;

export const SKYF = /* glsl */`
uniform vec3 uSkyA, uSkyB, uGlowC;
vec3 skyc(vec3 r){
  float h = max(r.y, 0.); vec2 q = r.xz/(h+.22); float n = texture(uNoise, q*.035+uTime*.0006).r*.55+texture(uNoise, q*.11-uTime*.0009).g*.3+texture(uNoise, q*.31).b*.15;
  vec3 c = mix(uSkyB, uSkyA, smoothstep(-.02,.75,h)); c *= .84+.34*n*smoothstep(0.,.25,h)+.08; c += uGlowC*exp(-h*3.2)*(.7+.6*n); return mix(uFogC, c, smoothstep(.0,.22,h));
}`;

export function makeSky() {
  const m = new RAW({ glslVersion: G3, uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'precision highp float; uniform mat4 projectionMatrix, viewMatrix; in vec3 position; out vec3 vR; void main(){ vR = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = p.xyww; }', fragmentShader: 'layout(location=0) out highp vec4 o;\n' + COMMON + SKYF + 'in vec3 vR; void main(){ o = vec4(skyc(normalize(vR)),1.); }' });
  const e = new THREE.Mesh(new THREE.IcosahedronGeometry(50, 3), m); e.frustumCulled = false; e.renderOrder = 5; return e;
}

export function makeSnow(count, roof) {
  const a = new Float32Array(count * 4); let s = 1234567; const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; for (let i = 0; i < count * 4; i++) a[i] = r();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const m = new RAW({ glslVersion: G3, transparent: true, depthWrite: false, uniforms: { ...U, uRoof: { value: roof.tex }, uRM: { value: roof.map }, uFall: { value: 1 }, uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() } }, vertexShader: 'precision highp int; ' + COMMON + /* glsl */`
uniform mat4 projectionMatrix, viewMatrix; uniform vec2 uRes; uniform sampler2D uRoof; uniform vec4 uRM; uniform vec3 uOff, uVel; uniform float uFall; in vec3 position; in vec4 aR; out vec2 vQ; out vec4 vC;
void main(){
  vec3 B = aR.w < .45 ? vec3(7.,5.,7.) : vec3(30.,16.,30.); vec3 p = aR.xyz*B; float sp = .7+.6*fract(aR.w*37.); p += uOff*vec3(1.,sp,1.); p.x += .25*sin(uTime*(.6+aR.x)+aR.y*40.)+.1*sin(uTime*2.3+aR.z*30.); p.z += .25*cos(uTime*(.5+aR.y)+aR.x*50.);
  vec3 c = uEye+vec3(0.,B.y*.18,0.); p = mod(p-c+B*.5, B)-B*.5; float ed = smoothstep(.5,.38,max(abs(p.x)/B.x,abs(p.z)/B.z)); p += c;
  float d = distance(p,uEye); float r = mix(.0022,.0064, sq(fract(aR.w*91.))); float px = d*2./(projectionMatrix[1][1]*uRes.y); float w = max(r, px*.55); float al = min(1., pow(r/w, 1.35))*ed*smoothstep(.25,.7,d);
  vec2 ru = (p.xz-uRM.xy)/uRM.zw; if(ru.x>0.&&ru.y>0.&&ru.x<1.&&ru.y<1.&&texture(uRoof,ru).r > p.y) al = 0.; if(fract(aR.w*7.7) > uFall) al = 0.;
  vec3 e = vec3(0); for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-p; float d2 = max(dot(l,l),.5); float f = dot(normalize(l), normalize(p-uEye)); e += uLC[i]*uLP[i].w/d2*(.45+1.3*pow(max(f,0.),6.)); }
  vC = vec4(uSky*.62+e*uLampK, al); vQ = position.xy; if(al < .004){ gl_Position = vec4(2.,2.,2.,1.); return; }
  vec4 v = viewMatrix*vec4(p,1.); vec3 vv = mat3(viewMatrix)*(vec3(0.,-.8,0.)+uVel)*.012; vec2 ax = length(vv.xy) > 1e-5 ? normalize(vv.xy) : vec2(0,1); v.xy += (vec2(-ax.y,ax.x)*position.x+ax*position.y)*w+vv.xy*position.y*.5*step(d,6.); gl_Position = projectionMatrix*v;
}`, fragmentShader: 'precision highp float; in vec2 vQ; in vec4 vC; layout(location=0) out highp vec4 o; void main(){ float a = smoothstep(1.,.25,length(vQ))*vC.a; o = vec4(vC.rgb,a*.95); }' });
  const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.renderOrder = 40; return e;
}

// one pool of soft sprites for breath and vents
export function makePuffs(vents) {
  const N = 128, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const P = new Float32Array(N * 4), Q = new Float32Array(N * 4); const aP = new THREE.InstancedBufferAttribute(P, 4).setUsage(THREE.DynamicDrawUsage), aQ = new THREE.InstancedBufferAttribute(Q, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aQ', aQ);
  const m = new RAW({ glslVersion: G3, transparent: true, depthWrite: false, uniforms: U, vertexShader: 'precision highp int; ' + COMMON + `uniform mat4 projectionMatrix, viewMatrix; in vec3 position; in vec4 aP, aQ; out vec2 vQ; out vec4 vC; out vec2 vS; void main(){ float c = cos(aQ.y), s = sin(aQ.y); vec2 q = vec2(position.x*c-position.y*s, position.x*s+position.y*c); vec4 v = viewMatrix*vec4(aP.xyz,1.); v.xy += q*aP.w; vec3 e = vec3(0); for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-aP.xyz; float d2 = max(dot(l,l),.6); e += uLC[i]*uLP[i].w/d2*.55; } vC = vec4(fogged(uSky*.72+e*uLampK, distance(uEye,aP.xyz)), aQ.x); vQ = position.xy; vS = vec2(aQ.z, -v.z); gl_Position = projectionMatrix*v; }`, fragmentShader: COMMON + 'in vec2 vQ, vS; in vec4 vC; layout(location=0) out highp vec4 o; void main(){ float r = length(vQ); vec4 n = texture(uNoise, vQ*.13+vS.x), k = texture(uNoise, vQ*.34-vS.x+uTime*.02); float a = smoothstep(1.,.1,r+(n.r-.5)*.9+(k.g-.5)*.45)*vC.a*smoothstep(.12,.5,vS.y); o = vec4(vC.rgb,a); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 41; const L = []; let ring = 0;
  const spawn = (p, v, size, grow, life, alpha) => { L.push({ p: p.clone(), v: v.clone(), s: size, g: grow, l: life, t: 0, a: alpha, r: Math.random() * 6.28, w: (Math.random() - .5) * .6, n: Math.random() }); if (L.length > N) L.shift(); };
  const tV = vents.map(() => Math.random()); const tmp = new THREE.Vector3(), vel = new THREE.Vector3();
  const update = (dt, eye, wind) => {
    vents.forEach((v, i) => { const d = Math.hypot(v[0] - eye.x, v[2] - eye.z); if (d > 45) return; tV[i] -= dt; if (tV[i] < 0) { tV[i] = .35 + Math.random() * .5; tmp.fromArray(v); tmp.x += (Math.random() - .5) * .25; tmp.z += v[1] < 2 ? .1 : 0; vel.set((Math.random() - .5) * .1, .28 + Math.random() * .15, v[1] < 2 ? .22 : 0); spawn(tmp, vel, .14, v[1] < 2 ? .34 : .5, 3.4, .13); } });
    let n = 0; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t > q.l) { L.splice(i, 1); continue; } }
    for (const q of L) { const k = q.t / q.l; q.v.x += (wind.x * .5 - q.v.x) * dt * .9; q.v.z += (wind.y * .5 - q.v.z) * dt * .9; q.v.y *= 1 - dt * .25; q.p.addScaledVector(q.v, dt); q.r += q.w * dt; const al = q.a * Math.min(1, k * 7) * (1 - k) ** 1.5; P.set([q.p.x, q.p.y, q.p.z, q.s + q.g * Math.sqrt(k)], n * 4); Q.set([al, q.r, q.n, 0], n * 4); n++; }
    g.instanceCount = n; aP.needsUpdate = aQ.needsUpdate = true; mesh.visible = n > 0;
  };
  return { mesh, spawn, update };
}
