// Frame graph: overhead occlusion map, depth prepass, HDR colour + normals, AO, volumetrics, composite, transparents,
// temporal AA, bloom, eye adaptation, final grade.
import * as THREE from '../../vendor/three.module.js';
import { Pass, rt } from './gl.js';
import { COMMON } from './glsl.js';
import { FLUID_SAMPLE } from './fluid.js';

const V2 = () => ({ value: new THREE.Vector2() }), M4 = () => ({ value: new THREE.Matrix4() }), TX = () => ({ value: null });

export class Pipeline {
  constructor(renderer, shared, q) {
    this.r = renderer; this.s = shared; this.q = q; this.frame = 0; this.cam = new THREE.PerspectiveCamera(74, 1, 0.06, 170); this.prevVP = new THREE.Matrix4(); this.VP = new THREE.Matrix4(); this.first = true;
    this.opaque = new THREE.Scene(); this.trans = new THREE.Scene(); this.opaque.matrixWorldAutoUpdate = false; this.trans.matrixWorldAutoUpdate = false;
    // overhead map
    this.occSize = 15; this.occTop = 2.0; this.occRT = new THREE.WebGLRenderTarget(q.occ, q.occ, { depthTexture: new THREE.DepthTexture(q.occ, q.occ, THREE.UnsignedIntType), generateMipmaps: false }); this.occRT.depthTexture.minFilter = this.occRT.depthTexture.magFilter = THREE.NearestFilter;
    this.occCam = new THREE.Camera(); this.occScene = new THREE.Scene(); this.occScene.matrixWorldAutoUpdate = false; shared.uOcc.value = this.occRT.depthTexture;
    const S = shared;
    this.cu = { uInvVP: M4(), uInvP: M4(), uPrev: M4(), uCur: M4(), uRes: V2() };
    const G = { ...S, ...this.cu, tC: TX(), tN: TX(), tD: TX() };
    const POS = `uniform mat4 uInvVP; uniform sampler2D tD; vec3 wpos(vec2 uv,float d){ vec4 p=uInvVP*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }`;
    this.ao = new Pass(`${COMMON}${POS} uniform sampler2D tN; uniform vec2 uRes; uniform mat4 uCur;
      void main(){ float d=texture(tD,vUv).r; if(d>=1.){ o=vec4(1.); return; } vec3 p=wpos(vUv,d),n=normalize(texture(tN,vUv).xyz*2.-1.); float dist=distance(p,uCam); p+=n*(.004+dist*.0012);
        float R=.5,pr=min(.16,.5/dist)*1.; float a0=ign(gl_FragCoord.xy)*PI,oc=0.; float j=fract(ign(gl_FragCoord.yx+7.)+.5);
        for(int s=0;s<AO_S;s++){ float a=a0+float(s)*PI/float(AO_S); vec2 dir=vec2(cos(a)*uRes.y/uRes.x,sin(a)); for(int g=-1;g<=1;g+=2){ float h=0.; for(int k=0;k<AO_K;k++){ vec2 uv=vUv+dir*float(g)*pr*(float(k)+j+.15)/float(AO_K)*1.1; vec3 v=wpos(uv,textureLod(tD,uv,0.).r)-p; float l=length(v); float f=clamp(1.-l*l/(R*R),0.,1.); h=max(h,(dot(n,v)/(l+1e-4)-.06)*f); } oc+=h; } }
        float ao=1.-oc/float(AO_S*2)*1.35; o=vec4(clamp(ao,0.,1.),dist/170.,0.,1.); }`, { ...G }, { defines: { AO_S: q.aoS, AO_K: q.aoK } });
    this.aoB = new Pass(`uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 c=texture(tA,vUv); float s=0.,w=0.; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec4 q=texture(tA,vUv+(vec2(x,y)-.5)*uPx); float k=max(0.,1.-abs(q.g-c.g)*170./(.05+c.g*6.)); s+=q.r*k; w+=k; } o=vec4(s/max(w,1e-3),c.g,0.,1.); }`, { tA: TX(), uPx: V2() });
    this.vol = new Pass(`${COMMON}${POS}${FLUID_SAMPLE} uniform sampler3D uPrA; uniform vec2 uFlick; uniform float uHaze;
      vec3 pr(vec3 p){ vec3 c=vec3((p.x-.3)/1.2+.5,(p.y-.4)/1.2+.5,(p.z-.3)/1.2+.5)/vec3(160.,4.,160.); vec4 a=textureLod(uPrA,c,0.); return a.rgb+a.a*uFlick.x*vec3(1.,.97,.74); }
      void main(){ float d=texture(tD,vUv).r; vec3 p1=wpos(vUv,d),rd=p1-uCam; float L=length(rd); rd/=L; L=min(L,55.); float T=1.,j=ign(gl_FragCoord.xy); vec3 S=vec3(0.); float pt=0.,heat=0.;
        vec3 inv=1./(rd+vec3(1e-5)); vec3 a=(uFO-uCam)*inv,b=(uFO+uFS-uCam)*inv,mn=min(a,b),mx=max(a,b); float t0=max(0.,max(mn.x,max(mn.y,mn.z))),t1=min(L,min(mx.x,min(mx.y,mx.z))); bool fl=uFOn>.5&&t1>t0;
        // pass 1: clear haze
        for(int i=0;i<VOL_N;i++){ float t=pow((float(i)+j)/float(VOL_N),1.55)*L,dt=t-pt; pt=t; vec3 p=uCam+rd*t; float n=textureLod(uNoise,p.xz*.045+p.y*.05+uTime*.0016,0.).r; float den=uHaze*(.35+1.3*n); vec3 li=pr(p);
          for(int k=0;k<uLN;k++){ vec3 l=uLP[k].xyz-p; float R=uLP[k].w,d2=dot(l,l); if(d2>R*R) continue; float q=d2/(R*R),at=(1.-q*q); at=at*at/(d2+.15); vec4 sp=uLD[k]; if(sp.w>-1.) at*=smoothstep(sp.w,mix(sp.w,1.,.55),dot(-l,sp.xyz)/sqrt(d2)); li+=uLC[k].rgb*at*.3*(uLC[k].w>0.?shadow2(p.xz,uLP[k].xz,uLC[k].w,6):1.); }
          float e=exp(-den*dt); S+=T*(1.-e)*li; T*=e; }
        // pass 2: simulated smoke and dust
        if(fl){ float n=float(VOL_F),dt=(t1-t0)/n; for(int i=0;i<VOL_F;i++){ float t=t0+(float(i)+j)*dt; vec3 p=uCam+rd*t; vec4 f=fluid(p); float dn=textureLod(uNoise,p.xz*.31+p.y*.23+vec2(uTime*.02,-uTime*.05),0.).r+.5*textureLod(uNoise,p.zx*.83-p.y*.61-uTime*.03,0.).g; float ed=clamp(.15+1.7*(dn-.38),.0,1.6); float sm=f.r*ed*7.,du=f.g*ed*3.2; heat+=f.b*dt; float den=sm+du; if(den<.0015&&f.b<.02) continue;
            vec4 up=fluid(p+vec3(0.,.45,0.)); float sh=exp(-(up.r*7.+up.g*3.)*.55); vec3 alb=(vec3(.17,.16,.15)*sm+vec3(.78,.72,.56)*du)/max(den,1e-4); vec3 li=pr(p)*(.25+.75*sh)*1.1;
            for(int k=0;k<uLN;k++){ vec3 l=uLP[k].xyz-p; float R=uLP[k].w,d2=dot(l,l); if(d2>R*R) continue; float q=d2/(R*R),at=(1.-q*q); at=at*at/(d2+.2); vec4 sp=uLD[k]; if(sp.w>-1.) at*=smoothstep(sp.w,mix(sp.w,1.,.55),dot(-l,sp.xyz)/sqrt(d2)); li+=uLC[k].rgb*at*.34*(uLC[k].w>0.?shadow2(p.xz,uLP[k].xz,uLC[k].w,5):1.); }
            float e=exp(-den*dt); S+=T*(1.-e)*li*alb*1.6; S+=T*blackbody(clamp(f.b*.9,0.,1.))*f.b*f.b*dt*1.6; T*=e; if(T<.01) break; } }
        oA=vec4(S,T); oB=vec4(heat,L/170.,0.,1.); }`, { ...G }, { out: 'layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;\n', defines: { VOL_N: q.volN, VOL_F: q.volF } });
    this.comp = new Pass(`${POS} uniform vec3 uCam; uniform sampler2D tC,tA,tV,tW; uniform vec2 uAp,uVp;
      void main(){ vec4 c=texture(tC,vUv); float d=texture(tD,vUv).r; float z=distance(wpos(vUv,d),uCam)/170.; 
        float ao=0.,aw=0.; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i&1,i>>1)-.5)*uAp; vec2 q=texture(tA,u).rg; float k=1./(1e-4+abs(q.g-z)*170./(.02+z*3.)); ao+=q.r*k; aw+=k; } ao/=aw; if(d>=1.) ao=1.;
        vec4 v=vec4(0.); float vw=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 u=vUv+vec2(x,y)*uVp; float q=texture(tW,u).g; float k=(x==0&&y==0?1.:x*y==0?.6:.36)/(.02+abs(q-min(z,.3235))*170./(.1+z*8.)); v+=texture(tV,u)*k; vw+=k; } v/=vw;
        float lum=dot(c.rgb,vec3(.3,.6,.1)); ao=mix(ao,1.,smoothstep(1.2,3.,lum)); vec3 aoc=pow(vec3(ao),vec3(1.,1.06,1.18)); o=vec4(min(c.rgb*aoc*v.a+v.rgb,vec3(200.)),1.); }`, { ...G, tA: TX(), tV: TX(), tW: TX(), uAp: V2(), uVp: V2() });
    this.taa = new Pass(`${POS} uniform sampler2D tC,tH; uniform mat4 uPrev,uCur; uniform vec2 uRes; uniform float uReset;
      vec3 yc(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 cy(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); } vec3 tm(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 it(vec3 c){ return c/max(1e-3,1.-max(c.r,max(c.g,c.b))); }
      vec3 hist(vec2 uv){ vec2 p=uv*uRes,c=floor(p-.5)+.5,f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f); vec2 w12=w1+w2,t0=(c-1.)/uRes,t3=(c+2.)/uRes,t12=(c+w2/w12)/uRes; vec3 r=vec3(0.); float w=0.; 
        float a=w12.x*w0.y; r+=texture(tH,vec2(t12.x,t0.y)).rgb*a; w+=a; a=w0.x*w12.y; r+=texture(tH,vec2(t0.x,t12.y)).rgb*a; w+=a; a=w12.x*w12.y; r+=texture(tH,t12).rgb*a; w+=a; a=w3.x*w12.y; r+=texture(tH,vec2(t3.x,t12.y)).rgb*a; w+=a; a=w12.x*w3.y; r+=texture(tH,vec2(t12.x,t3.y)).rgb*a; w+=a; return max(r/w,vec3(0.)); }
      void main(){ vec2 px=1./uRes; float d=1.; vec2 du=vec2(0.); vec3 m1=vec3(0.),m2=vec3(0.),c0=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 u=vec2(x,y)*px; float q=texture(tD,vUv+u).r; if(q<d){ d=q; du=u; } vec3 c=yc(tm(texture(tC,vUv+u).rgb)); if(x==0&&y==0) c0=c; m1+=c; m2+=c*c; }
        m1/=9.; m2/=9.; vec3 sg=sqrt(max(vec3(0.),m2-m1*m1)); vec3 w=wpos(vUv+du,d); vec4 a=uCur*vec4(w,1.),b=uPrev*vec4(w,1.); vec2 vel=(a.xy/a.w-b.xy/b.w)*.5; vec2 hu=vUv-vel; if(uReset>.5||any(lessThan(hu,vec2(0.)))||any(greaterThan(hu,vec2(1.)))||b.w<0.){ o=vec4(it(cy(c0)),1.); return; }
        vec3 h=yc(tm(hist(hu))); float g=1.15; vec3 e=sg*g+.0015,q=(h-m1)/e; float mq=max(abs(q.x),max(abs(q.y),abs(q.z))); if(mq>1.) h=m1+(h-m1)/mq; float k=mix(.07,.2,clamp(length(vel*uRes)*.06,0.,1.)); float wc=k/(1.+c0.x*1.),wh=(1.-k)/(1.+h.x*1.); o=vec4(it(cy((c0*wc+h*wh)/(wc+wh))),1.); if(any(isnan(o))||any(isinf(o))) o=vec4(0.,0.,0.,1.); }`, { ...this.cu, tC: TX(), tD: TX(), tH: TX(), uReset: { value: 0 } });
    this.down = new Pass(`uniform sampler2D t; uniform vec2 uPx; uniform float uF; vec3 s(vec2 q){ return min(texture(t,vUv+q*uPx).rgb,vec3(60.)); } float k(vec3 c){ return uF>.5?1./(1.+max(c.r,max(c.g,c.b))*.35):1.; }
      void main(){ vec3 a=s(vec2(-1.)),b=s(vec2(1.,-1.)),c=s(vec2(-1.,1.)),d=s(vec2(1.)),e=s(vec2(0.)),f=(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.25,g=(s(vec2(-2.))+s(vec2(2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.)))*.25; vec3 i=(a+b+c+d)*.25; float wi=k(i)*.5,we=k(e)*.125,wf=k(f)*.25,wg=k(g)*.125; o=vec4((i*wi+e*we+f*wf+g*wg)/(wi+we+wf+wg),1.); }`, { t: TX(), uPx: V2(), uF: { value: 0 } });
    this.up = new Pass(`uniform sampler2D t; uniform vec2 uPx; uniform float uW; void main(){ vec3 c=texture(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(t,vUv+d*uPx).rgb; c+=texture(t,vUv+(i<2?vec2(d.x,0.):vec2(0.,d.x))*uPx).rgb*2.; } o=vec4(c/16.*uW,1.); }`, { t: TX(), uPx: V2(), uW: { value: 1 } }, { blending: THREE.AdditiveBlending, blend: { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } });
    this.expo = new Pass(`uniform sampler2D t,tP; uniform float uDt; void main(){ float s=0.,w=0.; for(int y=0;y<5;y++)for(int x=0;x<8;x++){ vec2 u=(vec2(x,y)+.5)/vec2(8.,5.); float k=exp(-dot(u-.5,u-.5)*3.); s+=log2(max(dot(texture(t,u).rgb,vec3(.3,.6,.1)),.0008))*k; w+=k; } float a=exp2(s/w); float e=clamp(.215/pow(a,.72)*.6,.55,4.2); float p=texture(tP,vec2(.5)).r; if(!(p>.01&&p<50.)) p=e; o=vec4(mix(p,e,1.-exp(-uDt*(e>p?.9:2.2))),a,0.,1.); }`, { t: TX(), tP: TX(), uDt: { value: 0.016 } });
    this.fin = new Pass(`${COMMON} uniform sampler2D tC,tB,tE,tW,tD; uniform vec2 uRes,uOut; uniform vec4 uOrb[4],uOrc[4]; uniform vec4 uFx; uniform float uVhs,uGrain,uSharp; uniform vec3 uTint; uniform float uExpo;
      vec3 aces(vec3 v){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
      float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 uv=vUv,asp=vec2(uRes.x/uRes.y,1.); vec2 cc=uv-.5; uv=.5+cc*(1.+dot(cc*asp,cc*asp)*.018*(1.+uVhs)); float ca=.0009+.0012*uVhs+uFx.y*.012; vec2 off=vec2(0.);
        // heat shimmer over fires
        float heat=texture(tW,uv).r; if(heat>.02){ float h=clamp(heat*.5,0.,1.); vec2 n=vec2(textureLod(uNoise,uv*vec2(3.,2.)*1.4+vec2(0.,-uTime*.55),0.).r,textureLod(uNoise,uv*vec2(3.,2.)*1.7+vec2(.3,-uTime*.7),0.).g)-.5; off+=n*h*.012; }
        // space bending around energy: each orb (xy screen, z radius, w distance) / (strength, ring radius, ring width, ring strength)
        for(int i=0;i<4;i++){ vec4 q=uOrb[i],k=uOrc[i]; if(q.z<=0.) continue; vec2 v=(uv-q.xy)*asp; float r=length(v)+1e-4,x=r/q.z; vec2 n=v/r; float bend=k.x*exp(-x*x*.35)*(.5+.5*smoothstep(0.,.8,x)); float a=atan(v.y,v.x); bend*=1.+.18*sin(a*5.+uTime*7.)+.12*sin(a*9.-uTime*11.); off-=n/asp*bend*q.z*.55; off+=vec2(-n.y,n.x)/asp*bend*q.z*.35; if(k.w>0.){ float e=(r-k.y)/max(k.z,1e-3); off-=n/asp*exp(-e*e)*k.w; } }
        off+=vec2(h2(vec2(uTime,1.))-.5,h2(vec2(uTime,2.))-.5)*uFx.z*.004;
        if(uVhs>0.){ float l=floor(uv.y*240.); uv.x+=(h2(vec2(l,floor(uTime*30.)))-.5)*.0011*uVhs; float tr=smoothstep(.985,1.,sin(uv.y*3.+uTime*.7)); uv.x+=tr*.006*uVhs*(h2(vec2(l,uTime))-.3); uv.x+=sin(uv.y*700.)*.0002*uVhs; float bt=smoothstep(.03,.0,uv.y); uv.x+=bt*.02*(h2(vec2(l,uTime))-.5)*uVhs; }
        vec2 u=uv+off; vec2 dir=cc*ca; vec3 c=vec3(texture(tC,u+dir).r,texture(tC,u).g,texture(tC,u-dir).b);
        if(uSharp>0.){ vec2 p=1./uRes; vec3 b=(texture(tC,u+vec2(p.x,0.)).rgb+texture(tC,u-vec2(p.x,0.)).rgb+texture(tC,u+vec2(0.,p.y)).rgb+texture(tC,u-vec2(0.,p.y)).rgb)*.25; vec3 dlt=c-b; c=max(c+clamp(dlt,-b*.35,b*.35)*uSharp,vec3(0.)); }
        vec3 bl=texture(tB,u).rgb; c=mix(c,bl,.055+.05*uVhs); float e=texture(tE,vec2(.5)).r*uExpo; c*=e; c*=uTint; float vg=dot(cc*asp,cc*asp); c*=1.-clamp(vg*(.34+.25*uFx.x),0.,.9);
        c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),uFx.w);
        c=aces(c*1.35); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.02); c=mix(c,c*c*(3.-2.*c),.16); c*=vec3(1.005,1.,.985); c+=vec3(.006,.006,.003)*(1.-l);
        if(uVhs>0.){ vec3 s=vec3(0.); c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.12*uVhs); c=c*(1.-.06*uVhs*(.5+.5*sin(vUv.y*uOut.y*3.14159)))+.018*uVhs; c=mix(c,smoothstep(-.02,1.03,c),uVhs*.7); }
        float g=h2(vUv*uOut+fract(uTime)*91.7)+h2(vUv*uOut+fract(uTime)*37.1+5.)-1.; c+=g*(.014+.03*uVhs)*uGrain*(1.-.6*l); c+=(h2(gl_FragCoord.xy+.5)-.5)/255.; o=vec4(c,1.); }`,
      { ...S, tC: TX(), tB: TX(), tE: TX(), tW: TX(), tD: TX(), uRes: V2(), uOut: V2(), uOrb: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uOrc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uFx: { value: new THREE.Vector4() }, uVhs: { value: 0 }, uGrain: { value: 1 }, uSharp: { value: 0.55 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uExpo: { value: 1 } });
    this.copy = new Pass(`uniform sampler2D t; void main(){ o=texture(t,vUv); }`, { t: TX() });
    this.ex = [0, 1].map(() => rt(1, 1, { filter: THREE.NearestFilter })); this.ei = 0;
  }
  resize(w, h, scale) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); this.out = [w, h]; const W = this.w = Math.max(16, Math.round(w * scale)), H = this.h = Math.max(16, Math.round(h * scale)), q = this.q;
    for (const t of this.all || []) t.dispose(); const dt = new THREE.DepthTexture(W, H, THREE.FloatType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.HalfFloatType, depthTexture: dt, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.main.textures[1].type = THREE.UnsignedByteType; this.main.textures[1].minFilter = this.main.textures[1].magFilter = THREE.NearestFilter;
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2), vw = Math.ceil(W / q.volDiv), vh = Math.ceil(H / q.volDiv); this.aoT = [0, 1].map(() => rt(hw, hh, { type: THREE.UnsignedByteType })); this.aoT[0].texture.type = this.aoT[1].texture.type = THREE.HalfFloatType;
    this.volT = rt(vw, vh, { count: 2 }); this.cmp = rt(W, H); this.hist = [rt(W, H), rt(W, H)]; this.hi = 0; this.bloom = []; let bw = hw, bh = hh; for (let i = 0; i < 6; i++) { this.bloom.push(rt(bw, bh)); bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); }
    this.all = [this.main, ...this.aoT, this.volT, this.cmp, ...this.hist, ...this.bloom]; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.r.setSize(w, h, false); this.first = true;
  }
  occUpdate(x, z) { const s = this.occSize, t = this.q.occ, px = 2 * s / t, cx = Math.round(x / px) * px, cz = Math.round(z / px) * px, top = this.occTop, rg = top + 0.1; this.s.uOccR.value.set(cx, cz, s, top); this.ocx = cx; this.ocz = cz;
    this.occCam.projectionMatrix.set(1 / s, 0, 0, -cx / s, 0, 0, 1 / s, -cz / s, 0, -2 / rg, 0, 2 * top / rg - 1, 0, 0, 0, 1); this.occCam.matrixWorldInverse.identity(); this.occCam.matrixWorld.identity(); this.occCam.matrixAutoUpdate = false; this.occCam.matrixWorldAutoUpdate = false; }
  // swap between prepass and main materials
  mode(k) { for (const o of this.opaque.children) o.material = o.userData.m[k]; }
  begin(dt) { // camera set by caller
    const c = this.cam, s = this.s; this.frame++; c.updateMatrixWorld(true); c.updateProjectionMatrix(); this.VP.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const i = (this.frame % 16) + 1, hal = (n, b) => { let f = 1, r = 0; while (n > 0) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; }; this.jx = (hal(i, 2) - 0.5) * 2 / this.w; this.jy = (hal(i, 3) - 0.5) * 2 / this.h; c.projectionMatrix.elements[8] += this.jx; c.projectionMatrix.elements[9] += this.jy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.cu.uInvVP.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); this.cu.uInvP.value.copy(c.projectionMatrixInverse); this.cu.uCur.value.copy(this.VP); this.cu.uPrev.value.copy(this.first ? this.VP : this.prevVP); this.cu.uRes.value.set(this.w, this.h); s.uCam.value.setFromMatrixPosition(c.matrixWorld); s.uFrame.value = this.frame; this.dt = dt;
  }
  render() {
    const r = this.r, c = this.cam, q = this.q; r.autoClear = false;
    r.setRenderTarget(this.occRT); r.clear(true, true, false); r.render(this.occScene, this.occCam);
    r.setRenderTarget(this.main); r.setClearColor(0x000000, 1); r.clear(true, true, false); this.mode('pre'); r.render(this.opaque, c); this.mode('main'); r.render(this.opaque, c);
    const D = this.main.depthTexture, C = this.main.textures[0], N = this.main.textures[1]; const a = this.ao.u; a.tD.value = D; a.tN.value = N; this.ao.render(r, this.aoT[0]); const b = this.aoB.u; b.tA.value = this.aoT[0].texture; b.uPx.value.set(1 / this.aoT[0].width, 1 / this.aoT[0].height); this.aoB.render(r, this.aoT[1]);
    this.vol.u.tD.value = D; this.vol.render(r, this.volT); const m = this.comp.u; m.tC.value = C; m.tD.value = D; m.tA.value = this.aoT[1].texture; m.tV.value = this.volT.textures[0]; m.tW.value = this.volT.textures[1]; m.uAp.value.set(1 / this.aoT[0].width, 1 / this.aoT[0].height); m.uVp.value.set(1 / this.volT.width, 1 / this.volT.height); this.comp.render(r, this.cmp);
    r.setRenderTarget(this.cmp); if (this.s.tDepth) this.s.tDepth.value = D; r.render(this.trans, c);
    const t = this.taa.u, h0 = this.hist[this.hi], h1 = this.hist[this.hi ^= 1]; t.tC.value = this.cmp.texture; t.tD.value = D; t.tH.value = h0.texture; t.uReset.value = this.first ? 1 : 0; this.taa.render(r, h1);
    let src = h1; const d = this.down.u; for (let i = 0; i < 6; i++) { d.t.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uF.value = i === 0 ? 1 : 0; this.down.render(r, this.bloom[i]); src = this.bloom[i]; }
    const e = this.expo.u; e.t.value = this.bloom[5].texture; e.tP.value = this.ex[this.ei].texture; e.uDt.value = this.first ? 10 : this.dt; this.ei ^= 1; this.expo.render(r, this.ex[this.ei]);
    const u = this.up.u; for (let i = 5; i > 0; i--) { u.t.value = this.bloom[i].texture; u.uPx.value.set(1 / this.bloom[i].width, 1 / this.bloom[i].height); u.uW.value = 0.85; this.up.render(r, this.bloom[i - 1]); }
    const f = this.fin.u; f.tC.value = h1.texture; f.tB.value = this.bloom[0].texture; f.tE.value = this.ex[this.ei].texture; f.tW.value = this.volT.textures[1]; f.tD.value = D; f.uRes.value.set(this.w, this.h); f.uOut.value.set(...this.out); this.fin.render(r, null);
    this.prevVP.copy(this.VP); this.first = false;
  }
}
