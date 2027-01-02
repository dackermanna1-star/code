// Smoke and dust: a real 3D stable-fluids solver in a slice atlas, with the building as boundary.
// channels of the scalar atlas: r smoke, g dust, b temperature. velocity atlas: xyz in m/s.
import * as THREE from '../../vendor/three.module.js';
import { Pass, rt } from './gl.js';
export const NX = 80, NY = 20, NZ = 80, H = 0.3, TX = 5, TY = 4; // 24 x 6 x 24 m, 5x4 slices over y
const AW = NX * TX, AH = NZ * TY;
const ATL = `
const vec3 GN=vec3(${NX}.,${NY}.,${NZ}.); const vec2 AS=vec2(${AW}.,${AH}.);
vec4 at3(sampler2D t, vec3 g){ // g in cells (centre = n+.5); manual y interpolation
  g.xz=clamp(g.xz,vec2(.5),GN.xz-.5); float y=clamp(g.y-.5,0.,GN.y-1.); float y0=floor(y),f=y-y0,y1=min(y0+1.,GN.y-1.); vec2 o0=vec2(mod(y0,${TX}.),floor(y0/${TX}.))*GN.xz,o1=vec2(mod(y1,${TX}.),floor(y1/${TX}.))*GN.xz; return mix(textureLod(t,(o0+g.xz)/AS,0.),textureLod(t,(o1+g.xz)/AS,0.),f); }
`;
export const FLUID_SAMPLE = `uniform sampler2D tFl; uniform vec3 uFO,uFS; uniform float uFOn; ${ATL}
vec4 fluid(vec3 p){ vec3 q=(p-uFO)/uFS; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return vec4(0.); vec3 e=min(q,1.-q)*vec3(12.,40.,12.); float f=clamp(min(e.x,e.z),0.,1.); return at3(tFl,q*GN)*f; }`;

export class Fluid {
  constructor(renderer, shared) {
    this.r = renderer; this.s = shared; this.on = 0; const mk = () => rt(AW, AH); this.vel = [mk(), mk()]; this.sca = [mk(), mk()]; this.prs = [mk(), mk()]; this.div = mk(); this.org = new THREE.Vector3(-12, 0, -12); this.emit = []; this.push = [];
    shared.tFl.value = this.sca[0].texture; shared.uFO.value.copy(this.org); shared.uFS.value.set(NX * H, NY * H, NZ * H);
    const C = `uniform sampler2D uSdf; uniform sampler2D uTile; uniform vec3 uO; ${ATL}
      vec3 cell(){ vec2 p=gl_FragCoord.xy; vec2 s=floor(p/GN.xz); return vec3(mod(p.x,GN.x),s.y*${TX}.+s.x+.5,mod(p.y,GN.z)); }
      float solid(vec3 g){ if(g.y<0.) return 1.; vec3 p=uO+g*${H}; float c=texelFetch(uTile,ivec2(floor(p.xz/.6))&511,0).b*6.375; if(c<1.) c=2.7; if(p.y>c) return 1.; return textureLod(uSdf,p.xz/204.8,0.).r*6.375<.09?1.:0.; }`;
    const U = () => ({ uSdf: shared.uSdf, uTile: shared.uTile, uO: { value: this.org }, tV: { value: null }, tS: { value: null }, tP: { value: null }, tD: { value: null }, uDt: { value: 0.016 }, uT: shared.uTime, uNoise: shared.uNoise, uSh: { value: new THREE.Vector3() } });
    this.pV = new Pass(`${C} uniform sampler2D tV,tS,uNoise; uniform float uDt,uT; void main(){ vec3 g=cell(); if(solid(g)>.5){ o=vec4(0.); return; } vec3 v=at3(tV,g).xyz; v=at3(tV,g-v*uDt*.5/${H}).xyz; vec3 q=g-v*uDt/${H}; if(solid(q)>.5) q=g; vec3 u=at3(tV,q).xyz; vec4 s=at3(tS,g); u.y+=uDt*(s.b*9.5-s.g*.35-s.r*.12); 
      // vorticity-like turbulence where there is heat or density
      float a=min(1.,s.b*1.3+s.r*.5+s.g*.3); vec2 n=vec2(textureLod(uNoise,(uO.xz+g.xz*${H})*.19+vec2(g.y*.07,uT*.13),0.).r,textureLod(uNoise,(uO.zx+g.zx*${H})*.17+vec2(uT*.11,g.y*.09),0.).g)-.5; u.xz+=n*a*uDt*7.; u*=exp(-uDt*.35); o=vec4(clamp(u,-18.,18.),1.); }`, U());
    this.pS = new Pass(`${C} uniform sampler2D tV,tS; uniform float uDt; void main(){ vec3 g=cell(); if(solid(g)>.5){ o=vec4(0.); return; } vec3 v=at3(tV,g).xyz; v=at3(tV,g-v*uDt*.5/${H}).xyz; vec3 q=g-v*uDt/${H}; for(int i=0;i<3;i++) if(solid(q)>.5) q=mix(q,g,.5); vec4 s=at3(tS,q); s.r*=exp(-uDt*.035); s.g*=exp(-uDt*.16); s.b*=exp(-uDt*1.25); s=mix(s,(at3(tS,g+vec3(1,0,0))+at3(tS,g-vec3(1,0,0))+at3(tS,g+vec3(0,0,1))+at3(tS,g-vec3(0,0,1)))*.25,.02); o=max(s-vec4(.00004,.00015,.0004,0.),0.); }`, U());
    this.pD = new Pass(`${C} uniform sampler2D tV; vec3 V(vec3 g){ return solid(g)>.5?vec3(0.):at3(tV,g).xyz; } void main(){ vec3 g=cell(); float d=V(g+vec3(1,0,0)).x-V(g-vec3(1,0,0)).x+V(g+vec3(0,1,0)).y-V(g-vec3(0,1,0)).y+V(g+vec3(0,0,1)).z-V(g-vec3(0,0,1)).z; o=vec4(d*.5,0.,0.,1.); }`, U());
    this.pP = new Pass(`${C} uniform sampler2D tP,tD; float P(vec3 g,float c){ return solid(g)>.5?c:at3(tP,g).r; } void main(){ vec3 g=cell(); float c=at3(tP,g).r; float s=P(g+vec3(1,0,0),c)+P(g-vec3(1,0,0),c)+P(g+vec3(0,1,0),c)+P(g-vec3(0,1,0),c)+P(g+vec3(0,0,1),c)+P(g-vec3(0,0,1),c); o=vec4((s-at3(tD,g).r)/6.,0.,0.,1.); }`, U());
    this.pG = new Pass(`${C} uniform sampler2D tV,tP; float P(vec3 g,float c){ return solid(g)>.5?c:at3(tP,g).r; } void main(){ vec3 g=cell(); if(solid(g)>.5){ o=vec4(0.); return; } float c=at3(tP,g).r; vec3 G=vec3(P(g+vec3(1,0,0),c)-P(g-vec3(1,0,0),c),P(g+vec3(0,1,0),c)-P(g-vec3(0,1,0),c),P(g+vec3(0,0,1),c)-P(g-vec3(0,0,1),c))*.5; o=vec4(at3(tV,g).xyz-G,1.); }`, U());
    this.pShift = new Pass(`${C} uniform sampler2D tS; uniform vec3 uSh; void main(){ vec3 g=cell()+uSh; if(any(lessThan(g,vec3(0.)))||any(greaterThan(g,GN))) { o=vec4(0.); return; } o=at3(tS,g); }`, U());
    // splats: each source covers a small ball; drawn as one instanced quad per slice
    const SP = (vel) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { uO: { value: this.org } }, defines: vel ? { VEL: 1 } : {},
      vertexShader: `precision highp float; in vec3 position; in vec4 aP, aV; uniform vec3 uO; out vec3 q; flat out vec4 v; void main(){ vec3 c=(aP.xyz-uO)/${H}; float r=aP.w/${H}+1.; float s=floor(c.y)+float(gl_InstanceID%7)-3.; vec2 xz=c.xz+position.xy*r; q=(vec3(xz.x,s+.5,xz.y)-c)/r; v=aV; if(s<0.||s>=${NY}.||abs(s+.5-c.y)>r){ gl_Position=vec4(2.,2.,0.,1.); return; } xz=clamp(xz,vec2(.5),vec2(${NX}.,${NZ}.)-.5); q.xz=(xz-c.xz)/r; vec2 a=(vec2(mod(s,${TX}.),floor(s/${TX}.))*vec2(${NX}.,${NZ}.)+xz)/vec2(${AW}.,${AH}.); gl_Position=vec4(a*2.-1.,0.,1.); }`,
      fragmentShader: `precision highp float; in vec3 q; flat in vec4 v; out vec4 o; void main(){ float d=length(q); if(d>1.) discard; float w=(1.-d*d); w*=w;
#ifdef VEL
        vec3 n=q/(d+1e-3); o=vec4(v.xyz*w+n*v.w*w*min(1.,d*3.),0.);
#else
        o=vec4(v.rgb*w,0.);
#endif
      }` });
    const MAXS = 64 * 7, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.aP = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4); this.aV = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4); g.setAttribute('aP', this.aP); g.setAttribute('aV', this.aV); this.sg = g; this.mS = SP(false); this.mV = SP(true); this.sm = new THREE.Mesh(g, this.mS); this.sm.frustumCulled = false; this.ss = new THREE.Scene(); this.ss.add(this.sm); this.cam = new THREE.Camera();
  }
  /** smoke/dust/heat per second at a point */
  source(x, y, z, r, smoke, dust, heat) { if (this.emit.length < 64) this.emit.push([x, y, z, r, smoke, dust, heat, 0]); }
  /** velocity impulse: directional + radial */
  impulse(x, y, z, r, vx, vy, vz, radial) { if (this.push.length < 64) this.push.push([x, y, z, r, vx, vy, vz, radial]); }
  splat(list, mat, target) { const n = list.length; if (!n) return; for (let i = 0; i < n; i++) { const e = list[i]; for (let k = 0; k < 7; k++) { const o = (i * 7 + k) * 4; this.aP.array.set([e[0], e[1], e[2], e[3]], o); this.aV.array.set([e[4], e[5], e[6], e[7]], o); } } this.aP.needsUpdate = this.aV.needsUpdate = true; this.sg.instanceCount = n * 7; this.sm.material = mat; this.r.setRenderTarget(target); this.r.render(this.ss, this.cam); }
  clear() { for (const t of [...this.vel, ...this.sca, ...this.prs, this.div]) { this.r.setRenderTarget(t); this.r.setClearColor(0, 0); this.r.clear(true, false, false); } }
  step(dt, px, pz) {
    if (this.emit.length || this.push.length) { if (this.on <= 0) { this.clear(); this.org.set((Math.round(px / H) - NX / 2) * H, 0, (Math.round(pz / H) - NZ / 2) * H); } if (this.emit.length) this.on = 45; }
    this.s.uFOn.value = this.on > 0 ? 1 : 0; if (this.on <= 0) { this.emit.length = this.push.length = 0; return; } this.on -= dt; dt = Math.min(dt, 0.033);
    const run = (p, tgt) => p.render(this.r, tgt), sw = a => a.reverse();
    const cx = px - NX * H / 2 - this.org.x, cz = pz - NZ * H / 2 - this.org.z; if (Math.abs(cx) > 3 || Math.abs(cz) > 3) { const sx = Math.round(cx / H), sz = Math.round(cz / H); this.org.x += sx * H; this.org.z += sz * H; this.pShift.u.uSh.value.set(sx, 0, sz); for (const a of [this.vel, this.sca]) { this.pShift.u.tS.value = a[0].texture; run(this.pShift, a[1]); sw(a); } }
    for (const p of [this.pV, this.pS]) p.u.uDt.value = dt;
    for (const e of this.emit) { e[4] *= dt; e[5] *= dt; e[6] *= dt; } this.splat(this.emit, this.mS, this.sca[0]); this.splat(this.push, this.mV, this.vel[0]); this.emit.length = this.push.length = 0;
    this.pV.u.tV.value = this.vel[0].texture; this.pV.u.tS.value = this.sca[0].texture; run(this.pV, this.vel[1]); sw(this.vel);
    this.pD.u.tV.value = this.vel[0].texture; run(this.pD, this.div); this.pP.u.tD.value = this.div.texture; for (let i = 0; i < 12; i++) { this.pP.u.tP.value = this.prs[0].texture; run(this.pP, this.prs[1]); sw(this.prs); }
    this.pG.u.tV.value = this.vel[0].texture; this.pG.u.tP.value = this.prs[0].texture; run(this.pG, this.vel[1]); sw(this.vel);
    this.pS.u.tV.value = this.vel[0].texture; this.pS.u.tS.value = this.sca[0].texture; run(this.pS, this.sca[1]); sw(this.sca); this.s.tFl.value = this.sca[0].texture; this.s.uFO.value.copy(this.org);
  }
}
