// HDR target -> lamp halos in the haze -> bloom -> film response. Four small passes.
import * as THREE from '../vendor/three.module.min.js';
import { COMMON } from './glsl.js';
import { U } from './materials.js';

export function makePost(renderer) {
  const HF = THREE.HalfFloatType, L = THREE.LinearFilter; const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const cam = new THREE.Camera(), scn = new THREE.Scene(), quad = new THREE.Mesh(tri); quad.frustumCulled = false; scn.add(quad);
  const vs = 'precision highp float; in vec3 position; out vec2 vU; void main(){ vU = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
  const mk = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: 'layout(location=0) out highp vec4 o;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
  const draw = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(scn, cam); };
  let main, half, bl = [], W = 0, Hh = 0, samples = 4;
  const uInv = { value: new THREE.Matrix4() };
  const halo = mk(COMMON + `uniform sampler2D uD; uniform mat4 uInv; uniform float uDen; in vec2 vU;
  void main(){ float z = texture(uD, vU).r; vec4 p = uInv*vec4(vU*2.-1., z*2.-1., 1.); vec3 w = p.xyz/p.w, r = w-uEye; float d = min(length(r), 160.); r = normalize(r); vec3 s = vec3(0);
  for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-uEye; float b = dot(l,r), h2 = max(dot(l,l)-b*b, .012), h = sqrt(h2); float k = (atan((d-b)/h)+atan(b/h))/h; s += uLC[i]*uLP[i].w*k*(.75+.25*exp(-h)); } o = vec4(s*uDen*uLampK, 1.); }`, { ...U, uD: { value: null }, uInv, uDen: { value: .004 } });
  const down = mk('precision highp float; uniform sampler2D uA; uniform float uTh; in vec2 vU; void main(){ vec2 t = 1./vec2(textureSize(uA,0)); vec3 c = texture(uA,vU).rgb*4.; for(int i=0;i<4;i++){ vec2 s = vec2(i&1, i>>1)*2.-1.; c += texture(uA,vU+s*t).rgb*2.+texture(uA,vU+s*vec2(2.,0.)*t*step(.5,float((i+1)&1))+s*vec2(0.,2.)*t*step(.5,float(i&1))).rgb; } c /= 16.; if(uTh > 0.){ c = min(c, vec3(24.)); float l = max(c.r,max(c.g,c.b)); c *= smoothstep(uTh*.5,uTh*2.5,l)*.9+.1; } o = vec4(c,1.); }', { uA: { value: null }, uTh: { value: 0 } });
  const up = mk('precision highp float; uniform sampler2D uA; in vec2 vU; void main(){ vec2 t = 1./vec2(textureSize(uA,0)); vec3 c = texture(uA,vU).rgb*4.; c += (texture(uA,vU+vec2(t.x,0)).rgb+texture(uA,vU-vec2(t.x,0)).rgb+texture(uA,vU+vec2(0,t.y)).rgb+texture(uA,vU-vec2(0,t.y)).rgb)*2.; c += texture(uA,vU+t).rgb+texture(uA,vU-t).rgb+texture(uA,vU+t*vec2(1,-1)).rgb+texture(uA,vU+t*vec2(-1,1)).rgb; o = vec4(c/16.*.95,1.); }', { uA: { value: null } }); up.transparent = true; up.blending = THREE.CustomBlending; up.blendSrc = THREE.OneFactor; up.blendDst = THREE.OneFactor;
  const fin = mk(`precision highp float; uniform sampler2D uA, uB, uH; uniform float uExp, uBl, uTime, uFade, uSat, uGrain, uCon; uniform vec3 uWB; in vec2 vU;
  vec3 agx(vec3 v){ v = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v = clamp((log2(max(v,1e-7))+12.47393)/16.5,0.,1.); vec3 x2 = v*v, x4 = x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
  float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){ vec2 c = vU-.5; vec3 a = texture(uA, vU).rgb; a = max(a, 0.)+texture(uH, vU).rgb; a = mix(a, texture(uB, vU).rgb, uBl); a *= uExp*uWB*(1.-.34*dot(c,c)*1.6); vec3 x = agx(a); float l = dot(x, vec3(.2126,.7152,.0722)); x = l+(x-l)*uSat; x = pow(max(x,0.), vec3(uCon)); x = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*x;
  vec2 g = gl_FragCoord.xy; float n = h(g+fract(uTime)*311.)+h(g*.5+fract(uTime*1.3)*97.)*.6-.8; x += n*uGrain*(1.-.55*l)*(.35+l*.65); x += (h(g+7.)-.5)/255.; o = vec4(clamp(x,0.,1.)*uFade, 1.); }`, { uA: { value: null }, uB: { value: null }, uH: { value: null }, uExp: { value: 1 }, uBl: { value: .07 }, uTime: U.uTime, uFade: { value: 1 }, uSat: { value: 1.18 }, uGrain: { value: .035 }, uCon: { value: 1.32 }, uWB: { value: new THREE.Vector3(1, 1, 1) } });
  const resize = (w, h, s = samples) => { if (w === W && h === Hh && s === samples && main) return; W = w; Hh = h; samples = s; main?.depthTexture?.dispose(); main?.dispose(); half?.dispose(); bl.forEach(b => b.dispose()); main = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: s, minFilter: L, magFilter: L }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); half = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: HF, depthBuffer: false, minFilter: L, magFilter: L }); bl = []; for (let i = 0, x = w >> 1, y = h >> 1; i < 6 && y > 6; i++, x >>= 1, y >>= 1) bl.push(new THREE.WebGLRenderTarget(x, y, { type: HF, depthBuffer: false, minFilter: L, magFilter: L })); U.uRes.value.set(w, h); };
  const render = (scene, camera, out = null) => {
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); halo.uniforms.uD.value = main.depthTexture; draw(halo, half);
    let src = main.texture; down.uniforms.uTh.value = 1.2 / fin.uniforms.uExp.value; for (const b of bl) { down.uniforms.uA.value = src; draw(down, b); down.uniforms.uTh.value = 0; src = b.texture; }
    const ac = renderer.autoClear; renderer.autoClear = false; for (let i = bl.length - 1; i > 0; i--) { up.uniforms.uA.value = bl[i].texture; draw(up, bl[i - 1]); } renderer.autoClear = ac;
    fin.uniforms.uA.value = main.texture; fin.uniforms.uB.value = bl[0].texture; fin.uniforms.uH.value = half.texture; draw(fin, out); renderer.setRenderTarget(null);
  };
  return { resize, render, fin: fin.uniforms, halo: halo.uniforms, get main() { return main; } };
}
