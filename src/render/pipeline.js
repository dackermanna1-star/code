// Frame graph: shadows → opaque MRT (colour + velocity) → transparents → half-res depth, GTAO, volumetrics → TAA → bloom → grade.
import * as THREE from 'three';
import { U } from './materials.js';
import { NOISE, PROBE, LIGHTS } from './glsl.js';
const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const u = v => ({ value: v });
const pass = (fs, uniforms = {}, o = {}) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VS,
    fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; layout(location=0) out vec4 o;\n' + fs,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...o,
  });
const LINZ = 'uniform vec2 uNF; float linZ(float d){ float z=d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }';
export class Pipeline {
  constructor(r) {
    this.r = r;
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quadMesh.frustumCulled = false;
    this.quadScene.add(this.quadMesh);
    this.quad = (m, rt = null, clear = false) => {
      r.setRenderTarget(rt);
      this.quadMesh.material = m;
      if (clear) r.clear();
      r.render(this.quadScene, this.quadCam);
    };
    const sh = n => {
      const t = new THREE.WebGLRenderTarget(n, n, {
        format: THREE.RedFormat,
        type: THREE.UnsignedByteType,
        depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType),
      });
      t.depthTexture.compareFunction = THREE.LessEqualCompare;
      t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter;
      return t;
    };
    this.sunRT = sh(2048);
    this.sunDynRT = sh(1024);
    this.flRT = sh(1024);
    for (const t of [this.sunRT, this.sunDynRT, this.flRT]) {
      r.setRenderTarget(t);
      r.clear(true, true, false);
    }
    r.setRenderTarget(null);
    U.tSun.value = this.sunRT.depthTexture;
    U.tSunDyn.value = this.sunDynRT.depthTexture;
    U.tFl.value = this.flRT.depthTexture;
    this.sunCam = new THREE.OrthographicCamera(-23, 23, 23, -23, 1, 70);
    this.flCam = new THREE.PerspectiveCamera(74, 1, 0.22, 36);
    this.sunDirty = true;
    this.opt = { ao: 1, vol: 1, ssr: 1, bloom: 1, taa: 1, scale: 1, grain: 1, exposure: 1, sharpen: 0.35 };
    this.frame = 0;
    this.exp = { v: 1 };
    this.fx = { hurt: 0, low: 0, fade: 1, focus: 0, bloodSeed: 0, desat: 0 };
    this.mZ = pass(`${LINZ} uniform sampler2D tD; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2; float a=linZ(texelFetch(tD,p,0).r); o=vec4(a,0.,0.,1.); }`, {
      tD: u(null),
      uNF: U.uNF,
    });
    this.mAO = pass(
      `${NOISE} uniform sampler2D tZ; uniform vec2 uRes2; uniform vec4 uProj; uniform float uFrame, uProjY;
      vec3 vp(vec2 uv){ float z=textureLod(tZ,uv,0.).r; return vec3((uv*2.-1.)*uProj.xy*z,-z); }
      void main(){ vec3 P=vp(vUv); if(-P.z>60.){ o=vec4(1.); return; } vec2 px=1./uRes2; vec3 dl=P-vp(vUv-vec2(px.x,0.)), dr=vp(vUv+vec2(px.x,0.))-P, db=P-vp(vUv-vec2(0.,px.y)), dt=vp(vUv+vec2(0.,px.y))-P; vec3 N=normalize(cross(abs(dl.z)<abs(dr.z)?dl:dr, abs(db.z)<abs(dt.z)?db:dt)); vec3 V=normalize(-P); float R=1.15; float rp=min(R*uProjY/-P.z*.5,.28); float jn=fract(ign(gl_FragCoord.xy)+uFrame*.61803), j2=fract(ign(gl_FragCoord.yx+17.)+uFrame*.7548); float vis=0.; P+=N*.004*-P.z*.2;
        for(int s=0;s<2;s++){ float a=(float(s)+jn)*1.570796; vec2 d=vec2(cos(a),sin(a)); vec3 dv=vec3(d,0.); vec3 od=dv-dot(dv,V)*V, ax=normalize(cross(dv,V)); vec3 pn=N-ax*dot(N,ax); float pl=length(pn); float g=sign(dot(od,pn))*acos(clamp(dot(pn,V)/max(pl,1e-4),-1.,1.)); float h[2]; h[0]=-1.; h[1]=-1.; for(int k=0;k<2;k++){ float sg=k==0?-1.:1.; for(int i=0;i<5;i++){ float t=(float(i)+j2)/5.; t*=t; vec2 q=vUv+sg*d*vec2(uRes2.y/uRes2.x,1.)*(t*rp+px.y*1.5); if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))) continue; vec3 D=vp(q)-P; float l=length(D); float c=dot(D/l,V); float f=clamp(1.-l*l/(R*R),0.,1.); h[k]=max(h[k],mix(-1.,c,f)); } }
          float h0=-acos(clamp(h[0],-1.,1.)), h1=acos(clamp(h[1],-1.,1.)); h0=g+max(h0-g,-1.5708); h1=g+min(h1-g,1.5708); vis+=pl*.25*((-cos(2.*h0-g)+cos(g)+2.*h0*sin(g))+(-cos(2.*h1-g)+cos(g)+2.*h1*sin(g))); }
        vis=clamp(vis*.5,0.,1.); o=vec4(pow(vis,1.35),0.,0.,1.); }`,
      { tZ: u(null), uRes2: u(new THREE.Vector2()), uProj: u(new THREE.Vector4()), uFrame: U.uFrame, uProjY: u(1) },
    );
    this.mAOb = pass(
      `uniform sampler2D tA,tZ; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(tA,0)-1; float z=texelFetch(tZ,p,0).r, s=0., w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ ivec2 q=clamp(p+ivec2(x,y),ivec2(0),m); float zz=texelFetch(tZ,q,0).r, k=exp(-abs(zz-z)/(z*.02+.01)); s+=texelFetch(tA,q,0).r*k; w+=k; } o=vec4(s/max(w,1e-4)); }`,
      { tA: u(null), tZ: u(null) },
    );
    this.mVol = pass(
      `${NOISE} ${PROBE} ${LIGHTS} uniform sampler2D tZ; uniform mat4 uCW; uniform vec4 uProj; uniform float uFrame, uTime, uDens; uniform vec3 uCam; uniform vec4 uFogC;
      void main(){ float z=texelFetch(tZ,ivec2(gl_FragCoord.xy),0).r; vec3 dv=vec3((vUv*2.-1.)*uProj.xy,-1.); vec3 d=mat3(uCW)*dv; float dl=length(d); vec3 rd=d/dl; float L=min(z*dl,46.); float j=fract(ign(gl_FragCoord.xy)+uFrame*.61803399); const int N=14; vec3 S=vec3(0.); float T=1.; float t0=.15; float g=.55; float cs=dot(rd,uSunDir), ps=(1.-g*g)/pow(1.+g*g-2.*g*cs,1.5)*.6;
        for(int i=0;i<N;i++){ float a=(float(i)+j)/float(N); float t=t0+(L-t0)*a*a; float dt=(L-t0)*2.*a/float(N); vec3 p=uCam+rd*t; vec3 np=p*.55+vec3(uTime*.03,uTime*-.012,uTime*.02); float den=uDens*(.55+.9*vn3(np)); vec3 q=p; if(q.y>4.59&&q.y<5.67) q.y=q.y<5.15?4.59:5.67; vec3 c=(q-uP0)/uPC; c=((clamp(c,vec3(0.),uPN-1.)+.5)/uPN).xzy; vec3 li=max(vec3(texture(tSHR,c).x,texture(tSHG,c).x,texture(tSHB,c).x),0.)*.55;
          if(uSunCol.x+uSunCol.y>0.){ vec4 s=uSunM*vec4(p,1.); vec3 e=s.xyz*.5+.5; if(all(greaterThan(e.xy,vec2(0.)))&&all(lessThan(e.xy,vec2(1.)))) li+=uSunCol*texture(tSun,vec3(e.xy,e.z-.001))*ps*.9; }
          if(uFlOn>0.){ vec3 l=p-uFlPos; float r=length(l); l/=r; float k=flCone(l,r); if(k>1e-4){ vec4 s=uFlM*vec4(p,1.); vec3 e=s.xyz/s.w*.5+.5; li+=uFlCol*k*(s.w>0.?texture(tFl,vec3(e.xy,e.z-.0004)):1.)*.34; } }
          for(int k=0;k<uPtN;k++){ vec3 l=uPt[k].xyz-p; float d2=dot(l,l), r=uPt[k].w; if(d2<r*r){ float f=1.-d2/(r*r); li+=uPtC[k]*f*f/(d2+.25)*.22; } }
          float ex=exp(-den*dt); S+=T*(1.-ex)*li*.95; T*=ex; }
        o=vec4(S,T); }`,
      {
        tSHR: U.tSHR,
        tSHG: U.tSHG,
        tSHB: U.tSHB,
        tRoom: U.tRoom,
        uP0: U.uP0,
        uPC: U.uPC,
        uPN: U.uPN,
        uSunDir: U.uSunDir,
        uSunCol: U.uSunCol,
        uSunM: U.uSunM,
        tSun: U.tSun,
        tSunDyn: U.tSunDyn,
        uSunDyn: U.uSunDyn,
        uFlPos: U.uFlPos,
        uFlDir: U.uFlDir,
        uFlCol: U.uFlCol,
        uFlM: U.uFlM,
        tFl: U.tFl,
        uFlOn: U.uFlOn,
        uPt: U.uPt,
        uPtC: U.uPtC,
        uPtN: U.uPtN,
        tZ: u(null),
        uCW: u(new THREE.Matrix4()),
        uProj: u(new THREE.Vector4()),
        uFrame: U.uFrame,
        uTime: U.uTime,
        uDens: u(0.02),
        uCam: u(new THREE.Vector3()),
        uFogC: u(new THREE.Vector4()),
      },
    );
    this.mTAA = pass(
      `${LINZ} uniform sampler2D tC,tV,tH,tD,tVol,tZ; uniform vec2 uR; uniform float uA, uVolOn;
      vec3 Y(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 iY(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); } vec3 tm(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 itm(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),.004); }
      vec4 vol(ivec2 p){ if(uVolOn<.5) return vec4(0.,0.,0.,1.); float z=linZ(texelFetch(tD,p,0).r); ivec2 m=textureSize(tZ,0)-1, b=(p-1)/2; vec4 s=vec4(0.); float w=0.; vec2 f=fract((vec2(p)-.5)*.5); for(int k=0;k<4;k++){ ivec2 o_=ivec2(k&1,k>>1), q=clamp(b+o_,ivec2(0),m); float zz=texelFetch(tZ,q,0).r; float g=(o_.x==1?f.x:1.-f.x)*(o_.y==1?f.y:1.-f.y); float e=(g+.02)/(abs(zz-z)/z*30.+.05); s+=texelFetch(tVol,q,0)*e; w+=e; } return s/w; }
      vec3 cur(ivec2 p){ vec4 v=vol(p); return tm(max(texelFetch(tC,p,0).rgb,0.)*v.a+v.rgb); }
      vec3 hist(vec2 uv){ vec2 s=uv*uR, c=floor(s-.5)+.5, f=s-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, tc=(c+w2/w12)/uR, t0=(c-1.)/uR, t3=(c+2.)/uR; vec4 r=vec4(0.); r+=vec4(textureLod(tH,vec2(tc.x,t0.y),0.).rgb,1.)*(w12.x*w0.y); r+=vec4(textureLod(tH,vec2(t0.x,tc.y),0.).rgb,1.)*(w0.x*w12.y); r+=vec4(textureLod(tH,tc,0.).rgb,1.)*(w12.x*w12.y); r+=vec4(textureLod(tH,vec2(t3.x,tc.y),0.).rgb,1.)*(w3.x*w12.y); r+=vec4(textureLod(tH,vec2(tc.x,t3.y),0.).rgb,1.)*(w12.x*w3.y); return max(r.rgb/r.a,0.); }
      void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=ivec2(uR)-1; vec3 c=cur(p); if(uA>=1.){ o=vec4(itm(c),1.); return; } vec3 m1=vec3(0.), m2=vec3(0.); float bz=2.; ivec2 bp=p; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=clamp(p+ivec2(x,y),ivec2(0),m); vec3 s=Y(x==0&&y==0?c:tm(max(texelFetch(tC,q,0).rgb,0.)*vec3(1.))); if(!(x==0&&y==0)&&uVolOn>.5){ s=Y(cur(q)); } m1+=s; m2+=s*s; float z=texelFetch(tD,q,0).r; if(z<bz){ bz=z; bp=q; } } m1/=9.; vec3 sg=sqrt(max(m2/9.-m1*m1,0.)); vec2 v=texelFetch(tV,bp,0).xy; vec2 h=vUv-v; if(any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.)))){ o=vec4(itm(c),1.); return; } vec3 H=Y(tm(hist(h))); float vl=length(v*uR); vec3 e=sg*mix(1.35,1.,min(vl*.15,1.))+.0015; vec3 dH=H-m1; vec3 a=abs(dH/e); float k=max(a.x,max(a.y,a.z)); if(k>1.) H=m1+dH/k; float al=uA*(1.+min(vl*.08,1.2)); vec3 r=mix(iY(H),c,clamp(al,0.,1.)); o=vec4(itm(max(r,0.)),1.); }`,
      { tC: u(null), tV: u(null), tH: u(null), tD: u(null), tVol: u(null), tZ: u(null), uR: u(new THREE.Vector2()), uA: u(0.08), uNF: U.uNF, uVolOn: u(1) },
    );
    this.mDown = pass(
      `uniform sampler2D tC; uniform vec2 px; uniform float uFirst; void main(){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 c=textureLod(tC,vUv+vec2(x,y)*px,0.).rgb; float k=(x==0?2.:1.)*(y==0?2.:1.); if(uFirst>.5) k/=1.+max(c.r,max(c.g,c.b))*.6; s+=c*k; w+=k; } o=vec4(s/w,1.); }`,
      { tC: u(null), px: u(new THREE.Vector2()), uFirst: u(0) },
    );
    this.mUp = pass(
      `uniform sampler2D tC; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=textureLod(tC,vUv+vec2(x,y)*px,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.); o=vec4(s/16.,1.); }`,
      { tC: u(null), px: u(new THREE.Vector2()) },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation },
    );
    this.mCopy = pass(`uniform sampler2D tC; void main(){ o=vec4(min(textureLod(tC,vUv,0.).rgb,vec3(20.)),1.); }`, { tC: u(null) });
    this.mExp = pass(
      `uniform sampler2D tC, tP; uniform float uDt; void main(){ float s=0., w=0.; for(int y=0;y<8;y++) for(int x=0;x<12;x++){ vec2 q=(vec2(x,y)+.5)/vec2(12.,8.); float k=exp(-dot(q-.5,q-.5)*3.5); float l=dot(textureLod(tC,q,3.).rgb,vec3(.2126,.7152,.0722)); s+=log2(max(l,.0004))*k; w+=k; } float t=exp2(s/w), p=texelFetch(tP,ivec2(0),0).r; if(p<=0.||!(p<100.)) p=t; float r=t>p?2.2:.75; o=vec4(p+(t-p)*(1.-exp(-uDt*r)),0.,0.,1.); }`,
      { tC: u(null), tP: u(null), uDt: u(0.016) },
    );
    this.mFinal = pass(
      `${NOISE} uniform sampler2D tC,tB,tE,tH5; uniform vec2 uR,uOut; uniform float uTime,uGrain,uExp,uSharp,uBloom,uHurt,uLow,uFade,uFocus,uDesat,uSeed;
      vec3 agx(vec3 c){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104), B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); c=A*c; c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.10)); c=l+(c-l)*1.16; c=B*c; return pow(max(c,0.),vec3(2.2)); }
      vec3 samp(vec2 uv){ return textureLod(tC,uv,0.).rgb; }
      void main(){ vec2 uv=vUv, d=uv-.5; float r2=dot(d,d); vec2 px=1./uR; vec3 c; vec2 ca=d*r2*.0045*(1.+uLow*4.+uHurt*5.); c=vec3(samp(uv-ca).r,samp(uv).g,samp(uv+ca).b); if(uSharp>0.){ vec3 a=samp(uv+vec2(px.x,0.)), b=samp(uv-vec2(px.x,0.)), e=samp(uv+vec2(0.,px.y)), f=samp(uv-vec2(0.,px.y)); vec3 mn=min(c,min(min(a,b),min(e,f))), mx=max(c,max(max(a,b),max(e,f))); vec3 k=clamp(min(mn,1./(mx+1e-3)-mn)/(mx+1e-3),0.,1.); vec3 s=c+(c*4.-a-b-e-f)*uSharp*.42; c=clamp(s,mn*.92,mx*1.08); }
        if(uFocus>0.){ vec3 s=vec3(0.); for(int i=0;i<10;i++){ float a=float(i)*2.4, q=sqrt(float(i)+.5)*.0032*uFocus*smoothstep(.02,.30,r2); s+=samp(uv+vec2(cos(a),sin(a))*q); } c=mix(c,s*.1,min(1.,uFocus)); }
        vec3 bl=textureLod(tB,uv,0.).rgb; c=mix(c,bl/6.,uBloom); float ev=texelFetch(tE,ivec2(0),0).r; float target=.125, ex=clamp(target/max(ev,1e-4),.55,4.5); ex=pow(ex,.66); c*=ex*uExp; { vec2 e2=vec2(1.5/16.,1.5/9.); vec3 lo=textureLod(tH5,uv,4.5).rgb*.4+(textureLod(tH5,uv+e2*vec2(.5,0.),4.5).rgb+textureLod(tH5,uv-e2*vec2(.5,0.),4.5).rgb+textureLod(tH5,uv+e2*vec2(0.,.5),4.5).rgb+textureLod(tH5,uv-e2*vec2(0.,.5),4.5).rgb)*.15; float ll=dot(lo,vec3(.2126,.7152,.0722)); c*=pow(clamp(ev/max(ll,1e-4),.5,3.),.28); } /* local exposure: the eye adapts across the picture, not only over time */ float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,l*vec3(.80,.98,1.12),.30*smoothstep(.12,.0,l)); c=mix(c,vec3(l),clamp(.10+uDesat+uLow*.45,0.,1.)); c*=1.-smoothstep(.12,.62,r2)*(.55+.25*uLow);
        if(uHurt+uLow>0.){ float n=vn3(vec3(uv*vec2(9.,6.),uSeed))*.6+vn3(vec3(uv*vec2(26.,17.),uSeed+4.))*.4; float e=smoothstep(.10,.52,r2+(n-.5)*.30)*clamp(uHurt*.9+uLow*.55,0.,1.); c=mix(c,c*vec3(.55,.05,.04)+vec3(.012,0.,0.)*e,e*.9); }
        c=agx(c*1.15); c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); float g=h12(gl_FragCoord.xy+fract(uTime*7.13)*vec2(311.,173.))-.5, g2=h12(gl_FragCoord.yx+fract(uTime*5.7)*vec2(97.,271.))-.5; float L=dot(c,vec3(.3,.6,.1)); c+=(g+g2)*.022*uGrain*(1.-L*.6); o=vec4(c*uFade,1.); }`,
      {
        tC: u(null),
        tB: u(null),
        tE: u(null),
        tH5: u(null),
        uR: u(new THREE.Vector2()),
        uOut: u(new THREE.Vector2()),
        uTime: U.uTime,
        uGrain: u(1),
        uExp: u(1),
        uSharp: u(0.35),
        uBloom: u(0.08),
        uHurt: u(0),
        uLow: u(0),
        uFade: u(1),
        uFocus: u(0),
        uDesat: u(0),
        uSeed: u(0),
      },
    );
    const f1 = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.f1 = f1;
    this.expRT = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...f1, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.jit = Array.from({ length: 8 }, (_, i) => [hal(i + 1, 2) - 0.5, hal(i + 1, 3) - 0.5]);
  }
  resize(w, h) {
    w = Math.max(64, Math.round(w));
    h = Math.max(64, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    for (const t of this.rts || []) t.dispose();
    const f1 = this.f1;
    this.main = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      count: 2,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
    const w2 = Math.ceil(w / 2),
      h2 = Math.ceil(h / 2);
    this.z2 = new THREE.WebGLRenderTarget(w2, h2, {
      type: THREE.FloatType,
      format: THREE.RedFormat,
      depthBuffer: false,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.ao = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(w2, h2, {
          type: THREE.UnsignedByteType,
          format: THREE.RedFormat,
          depthBuffer: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
        }),
    );
    this.vol = new THREE.WebGLRenderTarget(w2, h2, { ...f1, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.his = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, f1));
    this.prev = new THREE.WebGLRenderTarget(w2, h2, { ...f1, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.bl = [];
    for (let i = 0, a = w2, b = h2; i < 6; i++) {
      this.bl.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), f1));
      a >>= 1;
      b >>= 1;
    }
    this.rts = [this.main, this.z2, ...this.ao, this.vol, ...this.his, this.prev, ...this.bl];
    this.reset = true;
    U.tAO.value = this.ao[1].texture;
    U.tPrev.value = this.prev.texture;
    U.tPrevZ.value = this.z2.texture;
    U.uRes.value.set(w, h);
  }
  // Compiles every shader behind the loading bar. Browsers build them on several threads when nobody asks for the result too early.
  async warm(jobs, tick) {
    const r = this.r,
      passes = new THREE.Scene(),
      props = r.properties,
      mats = new Set();
    for (const m of Object.values(this)) if (m?.isShaderMaterial) passes.add(new THREE.Mesh(this.quadMesh.geometry, m));
    for (const [scene, cam, rt] of [...jobs, [passes, this.quadCam, (this.f1RT ||= new THREE.WebGLRenderTarget(4, 4, this.f1))]]) {
      r.setRenderTarget(rt);
      for (const m of r.compile(scene, cam)) mats.add(m);
    }
    r.setRenderTarget(null);
    const all = [...mats].map(m => props.get(m).currentProgram).filter(Boolean);
    for (;;) {
      const n = all.filter(p => p.isReady()).length;
      tick(n / all.length);
      if (n === all.length) return;
      await new Promise(done => setTimeout(done, 15));
    }
  }
  shadowPass(scene, cam, rt) {
    const r = this.r;
    r.setRenderTarget(rt);
    r.clear(true, true, false);
    r.render(scene, cam);
  }
  // ctx: {scene, trans, shadow, cam, time, dt, sunOn, showSun(fn), charsOnly(fn), playerHide(fn)}
  render(ctx) {
    const r = this.r,
      { cam } = ctx,
      o = this.opt,
      gl = r.getContext();
    this.frame++;
    const vp = (this.vpNow ||= new THREE.Matrix4());
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const P = cam.projectionMatrix;
    U.uPV.value.copy(this.pV || cam.matrixWorldInverse);
    U.uPP.value.copy(this.pP || P);
    U.uPVP.value.copy(this.pVP || vp.multiplyMatrices(P, cam.matrixWorldInverse));
    vp.multiplyMatrices(P, cam.matrixWorldInverse);
    U.uVP.value.copy(vp);
    this.pV = (this.pV || new THREE.Matrix4()).copy(cam.matrixWorldInverse);
    this.pP = (this.pP || new THREE.Matrix4()).copy(P);
    this.pVP = (this.pVP || new THREE.Matrix4()).copy(vp);
    U.uNF.value.set(cam.near, cam.far);
    U.uTime.value = ctx.time;
    U.uFrame.value = o.taa ? this.frame % 64 : 0;
    const proj = [1 / P.elements[0], 1 / P.elements[5]];
    if (o.taa) {
      const [jx, jy] = this.jit[this.frame % 8];
      P.elements[8] += (jx * 2) / this.w;
      P.elements[9] += (jy * 2) / this.h;
    }
    if (ctx.sunOn && this.sunDirty) {
      this.sunDirty = false;
      ctx.sunStatic?.(() => {
        const c = this.sunCam,
          d = U.uSunDir.value;
        c.position.set(d.x * 34, 6 + d.y * 34, d.z * 34);
        c.up.set(0, 0, 1);
        c.lookAt(0, 6, 0);
        c.updateMatrixWorld();
        c.updateProjectionMatrix();
        U.uSunM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
        this.shadowPass(ctx.shadow, c, this.sunRT);
      });
    }
    U.uSunDyn.value = 0;
    if (ctx.sunOn && ctx.dynShadow) {
      this.shadowPass(ctx.dynShadow, this.sunCam, this.sunDynRT);
      U.uSunDyn.value = 1;
    }
    if (U.uFlOn.value > 0) {
      const c = this.flCam;
      c.position.copy(U.uFlPos.value);
      c.up.set(0, 1, 0);
      c.lookAt(U.uFlPos.value.x + U.uFlDir.value.x, U.uFlPos.value.y + U.uFlDir.value.y, U.uFlPos.value.z + U.uFlDir.value.z);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      U.uFlM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      r.setRenderTarget(this.flRT);
      r.clear(true, true, false);
      r.render(ctx.shadow, c);
      if (ctx.dynShadow) {
        ctx.hidePlayer?.(true);
        r.render(ctx.dynShadow, c);
        ctx.hidePlayer?.(false);
      }
    }
    U.uAOn.value = o.ao && !this.reset ? 1 : 0;
    U.uSSR.value = o.ssr && !this.reset ? 1 : 0;
    r.setRenderTarget(this.main);
    r.setClearColor(ctx.clear || 0, 1);
    r.clear(true, true, false);
    r.render(ctx.scene, cam);
    if (ctx.dyn) r.render(ctx.dyn, cam);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    r.render(ctx.trans, cam);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const D = this.main.depthTexture;
    this.mZ.uniforms.tD.value = D;
    this.quad(this.mZ, this.z2);
    if (o.ao) {
      const m = this.mAO.uniforms;
      m.tZ.value = this.z2.texture;
      m.uRes2.value.set(this.z2.width, this.z2.height);
      m.uProj.value.set(proj[0], proj[1], 0, 0);
      m.uProjY.value = 1 / proj[1];
      this.quad(this.mAO, this.ao[0]);
      this.mAOb.uniforms.tA.value = this.ao[0].texture;
      this.mAOb.uniforms.tZ.value = this.z2.texture;
      this.quad(this.mAOb, this.ao[1]);
    }
    if (o.vol) {
      const m = this.mVol.uniforms;
      m.tZ.value = this.z2.texture;
      m.uCW.value.copy(cam.matrixWorld);
      m.uProj.value.set(proj[0], proj[1], 0, 0);
      m.uCam.value.copy(cam.position);
      m.uDens.value = ctx.density ?? 0.016;
      this.quad(this.mVol, this.vol);
    }
    {
      const m = this.mTAA.uniforms;
      m.tC.value = this.main.textures[0];
      m.tV.value = this.main.textures[1];
      m.tH.value = this.his[0].texture;
      m.tD.value = D;
      m.tVol.value = this.vol.texture;
      m.tZ.value = this.z2.texture;
      m.uR.value.set(this.w, this.h);
      m.uA.value = this.reset || !o.taa ? 1 : 0.085;
      m.uVolOn.value = o.vol;
      this.quad(this.mTAA, this.his[1]);
      this.his.reverse();
    }
    const H = this.his[0].texture;
    this.mCopy.uniforms.tC.value = H;
    this.quad(this.mCopy, this.prev);
    this.mExp.uniforms.tC.value = this.prev.texture;
    this.mExp.uniforms.tP.value = this.expRT[0].texture;
    this.mExp.uniforms.uDt.value = this.reset ? 10 : ctx.dt;
    this.quad(this.mExp, this.expRT[1]);
    this.expRT.reverse();
    let src = H,
      sw = this.w,
      sh = this.h;
    const n = this.bl.length;
    for (let i = 0; i < n; i++) {
      const m = this.mDown.uniforms;
      m.tC.value = src;
      m.px.value.set(1 / sw, 1 / sh);
      m.uFirst.value = i === 0 ? 1 : 0;
      this.quad(this.mDown, this.bl[i]);
      src = this.bl[i].texture;
      sw = this.bl[i].width;
      sh = this.bl[i].height;
    }
    for (let i = n - 1; i > 0; i--) {
      const m = this.mUp.uniforms;
      m.tC.value = this.bl[i].texture;
      m.px.value.set(1 / this.bl[i].width, 1 / this.bl[i].height);
      this.quad(this.mUp, this.bl[i - 1]);
    }
    {
      const m = this.mFinal.uniforms,
        f = this.fx;
      m.tC.value = H;
      m.tB.value = this.bl[0].texture;
      m.tE.value = this.expRT[0].texture;
      m.tH5.value = this.prev.texture;
      m.uR.value.set(this.w, this.h);
      m.uGrain.value = o.grain;
      m.uExp.value = o.exposure;
      m.uSharp.value = o.sharpen;
      m.uBloom.value = o.bloom ? 0.085 : 0;
      m.uHurt.value = f.hurt;
      m.uLow.value = f.low;
      m.uFade.value = f.fade;
      m.uFocus.value = f.focus;
      m.uDesat.value = f.desat;
      m.uSeed.value = f.bloodSeed;
      this.quad(this.mFinal, null);
    }
    this.reset = false;
  }
}
const hal = (i, b) => {
  let f = 1,
    r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
};
// Room reflection probes stored as octahedral maps in a texture array.
export class EnvProbes {
  constructor(r, n) {
    this.r = r;
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.CubeCamera(0.1, 60, this.cube);
    this.arr = new THREE.WebGLArrayRenderTarget(128, 128, n, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      generateMipmaps: false,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    U.tEnv.value = this.arr.texture;
    this.n = n;
    this.mat = pass(
      `uniform samplerCube tC; void main(){ vec2 e=vUv*2.-1.; vec3 d=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(d.y<0.) d.xz=(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); d=normalize(d); d.x=-d.x; o=vec4(min(textureLod(tC,d,0.).rgb,vec3(30.)),1.); }`,
      { tC: u(this.cube.texture) },
    );
  }
  capture(i, pos, scene, quad, last) {
    this.cam.position.set(...pos);
    this.cam.updateMatrixWorld();
    const s = [U.uEnvOn.value, U.uAOn.value, U.uSSR.value, U.uFlOn.value, U.uOccN.value];
    U.uEnvOn.value = U.uAOn.value = U.uSSR.value = U.uFlOn.value = U.uOccN.value = 0;
    this.cam.update(this.r, scene);
    [U.uEnvOn.value, U.uAOn.value, U.uSSR.value, U.uFlOn.value, U.uOccN.value] = s;
    this.arr.texture.generateMipmaps = last;
    this.r.setRenderTarget(this.arr, i);
    this.r.clear();
    quad.quadMesh.material = this.mat;
    this.r.render(quad.quadScene, quad.quadCam);
    this.r.setRenderTarget(null);
  }
}
