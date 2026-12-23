import * as THREE from 'three';
import { U } from './shared';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const tex = () => ({ value: null as THREE.Texture | null });
const NF = { value: new THREE.Vector2(0.1, 1000) };
const LIN = 'uniform vec2 uNF; float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }';
const mk = (fs: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });

export interface PostSettings { ao: boolean; bloom: boolean; motionBlur: number; ssr: boolean; msaa: number; scale: number; grain: boolean }
/** Scene to HDR target, then history/AO/bloom and one combined finishing pass. */
export class Post {
  rt!: THREE.WebGLRenderTarget; hist!: THREE.WebGLRenderTarget; hist2!: THREE.WebGLRenderTarget; ao!: THREE.WebGLRenderTarget; ao2!: THREE.WebGLRenderTarget; bl: THREE.WebGLRenderTarget[] = [];
  w = 0; h = 0;
  s: PostSettings = { ao: true, bloom: true, motionBlur: 0.55, ssr: true, msaa: 4, scale: 1, grain: true };
  private quad: THREE.Mesh; private sc = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private prevVP = new THREE.Matrix4(); private vp = new THREE.Matrix4(); private inv = new THREE.Matrix4(); private first = true;
  /** player car box for object motion blur */
  boxInv = new THREE.Matrix4(); boxPrev = new THREE.Matrix4(); boxHalf = new THREE.Vector3(); private boxM = new THREE.Matrix4();
  look = { exposure: 1, cine: 0, damage: 0, sat: 1, warm: 0, fade: 0, wetLens: 0, flash: 0 };
  mHist = mk(`varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 uPx; ${LIN}
    void main(){ vec3 c=vec3(0.); float z=1e9; for(int i=0;i<4;i++){ vec2 o=(vec2(i&1,i>>1)-.5)*uPx; vec3 s=min(texture2D(tC,vUv+o).rgb,vec3(60.)); c+=s; z=min(z,lin(texture2D(tD,vUv+o).r)); } gl_FragColor=vec4(c*.25,z); }`, { tC: tex(), tD: tex(), uPx: { value: new THREE.Vector2() }, uNF: NF });
  mAO = mk(`varying vec2 vUv; uniform sampler2D tH; uniform vec2 uPx,uTan; uniform float uR;
    vec3 P(vec2 u){ float z=textureLod(tH,u,0.).a; return vec3((u*2.-1.)*uTan*z,-z); }
    void main(){ vec3 p=P(vUv); if(-p.z>180.){ gl_FragColor=vec4(1.); return; }
      vec3 l=p-P(vUv-vec2(uPx.x,0.)), r=P(vUv+vec2(uPx.x,0.))-p, d=p-P(vUv-vec2(0.,uPx.y)), u=P(vUv+vec2(0.,uPx.y))-p;
      vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
      float a0=6.2831*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), o=0., rad=uR/(-p.z*uTan.y*2.); rad=min(rad,.16);
      for(int i=0;i<10;i++){ float f=(float(i)+.5)/10., a=a0+float(i)*2.4; vec2 s=vec2(cos(a),sin(a))*rad*f*vec2(uTan.y/uTan.x,1.); vec3 v=P(vUv+s)-p; float vv=dot(v,v), vn=dot(v,n)-.012*-p.z*.12-.015; o+=max(0.,vn)/(vv+.06)*max(0.,1.-vv/(uR*uR)); }
      gl_FragColor=vec4(clamp(1.-o*.34,0.,1.),0.,0.,1.); }`, { tH: tex(), uPx: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uR: { value: 1.5 } });
  mBlur = mk(`varying vec2 vUv; uniform sampler2D tA,tH; uniform vec2 uPx; void main(){ float z=textureLod(tH,vUv,0.).a, s=0., w=0.; for(int x=-2;x<2;x++) for(int y=-2;y<2;y++){ vec2 u=vUv+(vec2(x,y)+.5)*uPx; float q=exp(-abs(textureLod(tH,u,0.).a-z)*6./(1.+z*.12)); s+=texture2D(tA,u).r*q; w+=q; } gl_FragColor=vec4(s/max(w,1e-4)); }`, { tA: tex(), tH: tex(), uPx: { value: new THREE.Vector2() } });
  mDown = mk(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uFirst; vec3 S(float x,float y){ vec3 c=texture2D(tC,vUv+vec2(x,y)*uPx).rgb; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,l)*1./(1.+l*.06); } return c; }
    void main(){ vec3 c=S(0.,0.)*.125+(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125+(S(-2.,0.)+S(2.,0.)+S(0.,-2.)+S(0.,2.))*.0625+(S(-2.,-2.)+S(2.,-2.)+S(-2.,2.)+S(2.,2.))*.03125; gl_FragColor=vec4(min(c,vec3(40.)),1.); }`, { tC: tex(), uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  mUp = mk(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; void main(){ vec3 c=texture2D(tC,vUv).rgb*4.; c+=(texture2D(tC,vUv+uPx*vec2(1.,0.)).rgb+texture2D(tC,vUv-uPx*vec2(1.,0.)).rgb+texture2D(tC,vUv+uPx*vec2(0.,1.)).rgb+texture2D(tC,vUv-uPx*vec2(0.,1.)).rgb)*2.; c+=texture2D(tC,vUv+uPx).rgb+texture2D(tC,vUv-uPx).rgb+texture2D(tC,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(tC,vUv+uPx*vec2(-1.,1.)).rgb; gl_FragColor=vec4(c/16.,1.); }`, { tC: tex(), uPx: { value: new THREE.Vector2() } });
  mFinal = mk(`varying vec2 vUv; uniform sampler2D tC,tD,tA,tB,tH,uNoise; uniform mat4 uInv,uPVP,uBoxI,uBoxP; uniform vec3 uBoxH; uniform vec2 uRes; uniform float uMB,uExp,uCine,uDmg,uSat,uWarm,uFade,uTime,uLens,uAOk,uGrain,uSharp,uFlash,uFogD; ${LIN}
    vec3 agx(vec3 v){
      const mat3 i=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
      const mat3 o=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
      v=i*max(v,1e-9); v=clamp((log2(v)+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
      float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.55))*1.16; l=dot(v,vec3(.2126,.7152,.0722)); v=l+(v-l)*(1.18*uSat); v=o*v; return clamp(v,0.,1.); }
    vec2 vel(vec2 uv,float d){ vec4 w=uInv*vec4(vec3(uv,d)*2.-1.,1.); vec3 p=w.xyz/w.w; vec3 b=(uBoxI*vec4(p,1.)).xyz; if(all(lessThan(abs(b),uBoxH))) p=(uBoxP*vec4(b,1.)).xyz; vec4 q=uPVP*vec4(p,1.); if(q.w<.05) return vec2(0.); return uv-(q.xy/q.w*.5+.5); }
    void main(){
      vec2 uv=vUv; vec2 cc=uv-.5;
      if(uLens>.01){ // rain on the lens
        vec2 g=uv*vec2(uRes.x/uRes.y,1.)*7.; for(int k=0;k<2;k++){ vec2 id=floor(g); vec4 n=texture2D(uNoise,(id+.5)/256.+float(k)*.37); float life=fract(uTime*(.08+n.x*.12)+n.y*7.); vec2 c=vec2(.25)+n.zw*.5; c.y-=life*.18; vec2 q=fract(g)-c; q.y*=.8; float r=(.05+.14*n.x)*(1.-life)*step(.55,n.y*uLens+.28); if(r>.004){ float m=1.-smoothstep(r*.55,r,length(q)); uv+=q*m*-.55*min(1.,uLens*1.5); } g=g*1.9+3.1; }
      }
      float d=texture2D(tD,uv).r; vec2 v=uMB>0.?vel(uv,d)*uMB:vec2(0.); float vl=length(v*uRes); v*=min(1.,uRes.y*.05/max(vl,1e-3));
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+fract(uTime*13.)*.7)); vec3 c;
      if(vl>.8){ c=vec3(0.); float w=0.; float z0=lin(d); for(int i=0;i<9;i++){ float t=(float(i)+j)/9.-.5; vec2 q=uv+v*t; float zs=lin(texture2D(tD,q).r); float k=zs<z0-1.5&&length(vel(q,texture2D(tD,q).r)*uRes)*uMB<vl*.35?.0:1.; c+=min(texture2D(tC,q).rgb,vec3(30.))*k; w+=k; } c=w>0.?c/w:texture2D(tC,uv).rgb; }
      else { c=texture2D(tC,uv).rgb; if(uSharp>0.){ vec2 px=1./uRes; vec3 b=(texture2D(tC,uv+vec2(px.x,0.)).rgb+texture2D(tC,uv-vec2(px.x,0.)).rgb+texture2D(tC,uv+vec2(0.,px.y)).rgb+texture2D(tC,uv-vec2(0.,px.y)).rgb)*.25; vec3 e=c/(1.+c)-b/(1.+b); vec3 t=clamp(c/(1.+c)+e*uSharp,0.,.985); c=t/(1.-t); } }
      if(uCine>.01){ float k=(.0016*uCine)*dot(cc,cc)*4.; c.r=texture2D(tC,uv+cc*k).r; c.b=texture2D(tC,uv-cc*k).b; }
      float z=lin(d); if(uAOk>0.&&z<180.){ float a=texture2D(tA,uv).r; float fogT=exp(-uFogD*z*1.5); float l=dot(c,vec3(.3,.6,.1))*uExp; a=mix(1.,a,uAOk*fogT*(1.-.55*smoothstep(.6,3.,l))); c*=mix(vec3(a),vec3(1.),0.); }
      c+=texture2D(tB,uv).rgb*(.085+.06*uCine);
      c*=uExp*(1.+uFlash); c=agx(c);
      // split tone, then display encode
      float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c*mix(vec3(.94,1.,1.07),vec3(1.),smoothstep(0.,.35,l)),c*vec3(1.03,1.,.955),smoothstep(.25,.9,l)*(.35+uWarm)); 
      float vg=1.-dot(cc,cc)*(.62+.9*uCine+.5*uDmg); c*=vg; c=mix(c,vec3(l)*vec3(1.05,.95,.92),uDmg*.45+uCine*.12);
      if(uGrain>0.) c+=(texture2D(uNoise,gl_FragCoord.xy/256.+fract(vec2(uTime*7.13,uTime*3.71))).a-.5)*.035*uGrain*(1.-l*.6);
      float bar=uCine*.085; c*=smoothstep(bar-.0015,bar,vUv.y)*smoothstep(bar-.0015,bar,1.-vUv.y);
      c*=1.-uFade; gl_FragColor=vec4(c,1.); }`,
    { tC: tex(), tD: tex(), tA: tex(), tB: tex(), tH: tex(), uNoise: U.uNoise, uInv: { value: this.inv }, uPVP: { value: this.prevVP }, uBoxI: { value: this.boxInv }, uBoxP: { value: this.boxPrev }, uBoxH: { value: this.boxHalf }, uRes: { value: new THREE.Vector2() }, uMB: { value: 0 }, uExp: { value: 1 }, uCine: { value: 0 }, uDmg: { value: 0 }, uSat: { value: 1 }, uWarm: { value: 0 }, uFade: { value: 0 }, uTime: U.uTime, uLens: { value: 0 }, uAOk: { value: 1 }, uGrain: { value: 1 }, uSharp: { value: 0.25 }, uFlash: { value: 0 }, uFogD: U.uFogD, uNF: NF });

  constructor(private r: THREE.WebGLRenderer) {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad); r.info.autoReset = false;
  }
  resize(w: number, h: number) {
    const W = Math.max(64, Math.round(w * this.s.scale)), H = Math.max(64, Math.round(h * this.s.scale)); if (W === this.w && H === this.h && this.rt?.samples === this.s.msaa) return; this.w = W; this.h = H; this.dispose();
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter } as const;
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: this.s.msaa }); this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const hw = W >> 1, hh = H >> 1, mkH = () => { const t = new THREE.WebGLRenderTarget(hw, hh, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); return t; };
    this.hist = mkH(); this.hist2 = mkH(); this.ao = new THREE.WebGLRenderTarget(hw, hh, { ...o, type: THREE.UnsignedByteType, format: THREE.RedFormat }); this.ao2 = this.ao.clone();
    this.bl = []; let a = W >> 2, b = H >> 2; for (let k = 0; k < 5 && b > 6; k++) { this.bl.push(new THREE.WebGLRenderTarget(a, b, o)); a >>= 1; b >>= 1; } this.first = true; U.uHistMip.value = Math.max(3, Math.floor(Math.log2(hh)) - 3);
  }
  dispose() { for (const t of [this.rt, this.hist, this.hist2, this.ao, this.ao2, ...this.bl]) if (t) { t.depthTexture?.dispose(); t.dispose(); } }
  private pass(m: THREE.Material, t: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  /** boxNow = player car matrix this frame. */
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, dt: number, boxNow: THREE.Matrix4 | null) {
    const r = this.r, s = this.s; cam.updateMatrixWorld(); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.inv.copy(this.vp).invert(); if (this.first) this.prevVP.copy(this.vp);
    U.uHist.value = this.hist.texture; U.uPrevVP.value.copy(this.prevVP); U.uSSR.value = s.ssr && !this.first ? 1 : 0; U.uRes.value.set(this.w, this.h); NF.value.set(cam.near, cam.far);
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    const H = this.mHist.uniforms; H.tC.value = this.rt.texture; H.tD.value = this.rt.depthTexture; H.uPx.value.set(1 / this.w, 1 / this.h);
    const next = this.hist2; this.pass(this.mHist, next);
    if (s.ao) { const A = this.mAO.uniforms, t = Math.tan((cam.fov * Math.PI) / 360); A.tH.value = next.texture; A.uPx.value.set(2 / this.w, 2 / this.h); A.uTan.value.set(t * cam.aspect, t); this.pass(this.mAO, this.ao); const B = this.mBlur.uniforms; B.tA.value = this.ao.texture; B.tH.value = next.texture; B.uPx.value.set(2 / this.w, 2 / this.h); this.pass(this.mBlur, this.ao2); }
    if (s.bloom) { let src: THREE.Texture = next.texture, w = this.w >> 1, h = this.h >> 1; const D = this.mDown.uniforms; this.bl.forEach((t, k) => { D.tC.value = src; D.uPx.value.set(1 / w, 1 / h); D.uFirst.value = k ? 0 : 1; this.pass(this.mDown, t); src = t.texture; w = t.width; h = t.height; }); this.mUp.blending = THREE.CustomBlending; this.mUp.blendSrc = THREE.OneFactor; this.mUp.blendDst = THREE.OneFactor; this.mUp.transparent = true; r.autoClear = false; for (let k = this.bl.length - 1; k > 0; k--) { const Q = this.mUp.uniforms, t = this.bl[k]; Q.tC.value = t.texture; Q.uPx.value.set(1 / t.width, 1 / t.height); this.pass(this.mUp, this.bl[k - 1]); } r.autoClear = true; }
    const F = this.mFinal.uniforms, L = this.look; F.tC.value = this.rt.texture; F.tD.value = this.rt.depthTexture; F.tA.value = this.ao2.texture; F.tB.value = this.bl[0].texture; F.tH.value = next.texture; F.uRes.value.set(this.w, this.h); F.uMB.value = this.first ? 0 : s.motionBlur * Math.min(1.6, (1 / 60) / Math.max(dt, 1e-3)) ; F.uExp.value = L.exposure; F.uCine.value = L.cine; F.uDmg.value = L.damage; F.uSat.value = L.sat; F.uWarm.value = L.warm; F.uFade.value = L.fade; F.uLens.value = L.wetLens; F.uAOk.value = s.ao ? 1 : 0; F.uGrain.value = s.grain ? 1 : 0; F.uSharp.value = s.scale < 0.95 ? 0.55 : 0.25; F.uFlash.value = L.flash;
    if (boxNow) { this.boxInv.copy(boxNow).invert(); if (this.first) this.boxM.copy(boxNow); this.boxPrev.copy(this.boxM); this.boxM.copy(boxNow); } else this.boxHalf.set(0, 0, 0);
    this.pass(this.mFinal, null);
    if (!s.bloom) { r.setRenderTarget(this.bl[0]); r.clear(); r.setRenderTarget(null); }
    this.prevVP.copy(this.vp); this.hist2 = this.hist; this.hist = next; this.first = false;
  }
  cut() { this.first = true; }
}
