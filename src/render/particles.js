// Flame + smoke sprites (baked fluid flipbooks), stateless GPU embers, extinguisher / sprinkler spray.
import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { clamp, lerp } from '../util.js';
const FL_VERT = /* glsl */ `precision highp float; precision highp sampler3D; in vec3 position; in vec4 iP,iS,iT; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam; uniform sampler3D uSmoke,uScat; out vec2 vQ; flat out vec4 vT; flat out float vK,vAt; out float vZ; flat out vec3 vLit; vec3 vu(vec3 p){ vec3 q=(p-vec3(-48.,0.,-36.))/vec3(96.,10.4,72.); return q.xzy; }
void main(){ vec3 p=iP.xyz; vec3 to=uCam-p; vec3 f=normalize(vec3(to.x,0.,to.z)+1e-4); vec3 rt=vec3(f.z,0.,-f.x); vec3 up=vec3(0.,1.,0.); if(iT.x>2.5){ vec3 v=normalize(to); rt=normalize(cross(up,v)); up=cross(v,rt); float a=iS.z; vec3 r2=rt*cos(a)+up*sin(a); up=-rt*sin(a)+up*cos(a); rt=r2; } vec2 q=position.xy; float y=q.y; vec3 w=p+rt*(q.x*iS.x*.5)*(iT.w<0.?-1.:1.)+up*(iT.x>2.5?(y-.5)*iS.y:y*iS.y); if(iT.x<2.5){ w.xz+=vec2(cos(iS.w),sin(iS.w))*iS.z*y*y*iS.y; w+=normalize(to)*.12; } vQ=vec2(q.x*.5+.5,1.-y); vT=iT; vK=iP.w; float T=0.; for(int i=0;i<6;i++){ vec4 s=texture(uSmoke,vu(mix(p,uCam,(float(i)+.7)/6.5))); T+=s.r*2.6+s.a; } vAt=exp(-T/6.*length(to)*.62); vLit=texture(uScat,vu(p+vec3(0.,.4,0.))).rgb; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vZ=gl_Position.w; }`;
const FL_FRAG =
  COMMON +
  /* glsl */ `in vec2 vQ; flat in vec4 vT; flat in float vK,vAt; in float vZ; flat in vec3 vLit; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH; uniform sampler2DArray uFlip; uniform sampler2D uDepth; uniform vec4 uProj; uniform vec2 uFxRes; uniform float uTime;
vec3 fr(float f,vec2 q,float l){ f=mod(f,64.); vec2 g=vec2(mod(f,8.),floor(f/8.)); return texture(uFlip,vec3((g+clamp(q,.004,.996))/8.,l)).rgb; }
void main(){ float d=textureLod(uDepth,gl_FragCoord.xy/uFxRes,0.).r; float sz=uProj.z*uProj.w/(uProj.w-d*(uProj.w-uProj.z)); float soft=clamp((sz-vZ)/(vT.x>2.5?.55:.16),0.,1.)*clamp((vZ-.15)/.6,0.,1.); if(soft<=0.) discard; float f=abs(vT.w); if(vT.x>2.5) f=min(f,62.9); float fi=floor(f); vec3 t=mix(fr(fi,vQ,vT.x),fr(fi+1.,vQ,vT.x),f-fi);
  if(vT.x>2.5){ float a=t.g*vK*soft; vec3 alb=mix(vec3(.14,.125,.115),vec3(.95),vT.z); float top=t.r*t.r/max(t.g,.05), bot=t.b*t.b/max(t.g,.05); float gy=dot(vLit,vec3(.3,.55,.15)); vec3 c=alb*mix(vec3(gy),vLit,.55)*(top*1.15+.22)+vec3(1.,.30,.05)*bot*vT.y*.55; oC=vec4(c*a*vAt,a); oH=vec4(0.,0.,0.,a*.4); return; }
  float e=t.r*t.r*3.4; float k=vK; vec3 c=blackbody(clamp(.10+e*.40,0.,1.1))*(e*1.05+.12*t.g); float tint=vT.y; if(tint>1.5){ c*=vec3(1.,.72,.5); } else if(tint>.5){ vec3 bl=vec3(.10,.28,1.)*e*1.3+vec3(1.,.55,.18)*max(e-1.1,0.)*.9; c=mix(c,bl,.8*smoothstep(1.,.25,1.-vQ.y)+.35); } c+=vec3(.03,.09,.35)*smoothstep(.93,1.,vQ.y)*e*.4; float a=clamp(t.g*.62*vT.z+min(e,1.)*.62,0.,.94)*k; oC=vec4(c*k*vAt*soft,a*soft); oH=vec4(min(e*.16+.10*smoothstep(1.,.2,vQ.y)*t.g,1.)*soft*k,0.,0.,a*soft); }`;
const EM_VERT = /* glsl */ `precision highp float; precision highp sampler3D; in vec3 position; in vec4 iA,iB; uniform mat4 viewMatrix,projectionMatrix; uniform float uTime; uniform vec3 uCam; uniform sampler3D uNoise; out vec2 vQ; out float vB;
vec3 at(float t){ vec3 v=iB.xyz; float dr=1.15; vec3 p=iA.xyz+v*(1.-exp(-dr*t))/dr; float buo=iB.w>1.5?-4.9*1.6:.55; p.y+=iB.w>1.5?buo*t*t:buo*t*(1.-.35*t*.2); vec3 n=texture(uNoise,p*.11+vec3(0.,-t*.10,0.)).rgb-.5; p+=n*min(t*t*.6,t*1.5)*(iB.w>1.5?.1:2.2); if(iB.w>1.5&&p.y<.02) p.y=.02; return p; }
void main(){ float life=fract(iB.w)*5.+.4; float t=uTime-iA.w; vQ=position.xy; if(t<0.||t>life){ gl_Position=vec4(2.,2.,2.,1.); vB=0.; return; } vec3 p=at(t),q=at(max(t-.028,0.)); vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(q,1.); vec2 d=a.xy-b.xy; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.); vec2 n=vec2(-d.y,d.x); float s=max(.0065,-a.z*.0011)*(.7+fract(iB.w*7.)*.8); a.xy+=n*position.x*s+d*position.y*(s+l*.6); gl_Position=projectionMatrix*a; float k=t/life; vB=(1.-k*k)*(.65+.35*sin(uTime*31.+iA.w*77.)); }`;
const EM_FRAG =
  COMMON +
  /* glsl */ `in vec2 vQ; in float vB; layout(location=0) out vec4 oC; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; oC=vec4(blackbody(.35+.75*vB)*vB*(1.-r)*9.,0.); }`;
const SP_VERT = /* glsl */ `precision highp float; in vec3 position; in vec4 iA; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam; uniform float uTime; uniform vec4 uHeads[32]; uniform int uNH; out float vA,vM; out vec2 vQ; void main(){ vM=0.; int hi=gl_InstanceID%max(uNH,8); if(hi>=uNH){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; vQ=vec2(0.); return; } vec4 H=uHeads[hi]; float ph=fract(iA.w+uTime*(1.0+iA.z*.35)); float a=iA.x*3.14159; float r=(.35+2.6*sqrt(abs(iA.y)))*(1.-(1.-ph)*(1.-ph)); vec3 p=vec3(H.x+cos(a)*r,H.y*(1.-ph*ph*.75-ph*.25),H.z+sin(a)*r); vec3 to=normalize(vec3(uCam.x-p.x,0.,uCam.z-p.z)); vec3 side=vec3(to.z,0.,-to.x); float d=length(uCam-p); if(gl_InstanceID%24==7){ /* drifting mist sheet */ vM=1.; p+=side*position.x*.55+vec3(0.,position.y*.75,0.); vA=.05*H.w*smoothstep(1.2,3.5,d); } else { p+=side*position.x*max(.0055,d*.0011)+vec3(0.,position.y*.2,0.); vA=.62*H.w; } vQ=position.xy; gl_Position=vA>0.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.); }`;
const SP_FRAG =
  COMMON +
  `in float vA,vM; in vec2 vQ; uniform float uLamp; layout(location=0) out vec4 oC; void main(){ float a=vA*(vM>.5?smoothstep(1.,0.,dot(vQ,vQ)):(1.-vQ.y*vQ.y)*(1.-abs(vQ.x)*.7)); oC=vec4(vec3(.75,.8,.85)*(.25+.75*uLamp)*a,a); }`;
export class Particles {
  constructor(pipe, flipTex, q) {
    this.pipe = pipe;
    this.time = 0;
    const quad = (a) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      return g;
    };
    const ia = (g, n, k) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(k * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
      return b;
    };
    this.maxS = 1100;
    const g = quad([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
    this.sP = ia(g, 'iP', this.maxS);
    this.sS = ia(g, 'iS', this.maxS);
    this.sT = ia(g, 'iT', this.maxS);
    this.sg = g;
    const fxr = { value: new THREE.Vector2() };
    this.fxr = fxr;
    this.sm = pipe.mat(
      FL_VERT,
      FL_FRAG,
      {},
      { uFlip: { value: flipTex }, uFxRes: fxr },
      {
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      },
    );
    this.smesh = new THREE.Mesh(g, this.sm);
    this.smesh.frustumCulled = false;
    pipe.fxScene.add(this.smesh);
    const e = quad([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
    this.maxE = 3000;
    this.eA = ia(e, 'iA', this.maxE);
    this.eB = ia(e, 'iB', this.maxE);
    this.eA.array.fill(-1e3);
    this.eh = 0;
    const add = {
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    };
    this.emesh = new THREE.Mesh(e, pipe.mat(EM_VERT, EM_FRAG, {}, {}, add));
    this.emesh.frustumCulled = false;
    this.emesh.renderOrder = 2000;
    e.instanceCount = this.maxE;
    pipe.main.add(this.emesh);
    const w = quad([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
    const wn = 5200,
      wa = ia(w, 'iA', wn);
    for (let i = 0; i < wn; i++) wa.array.set([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random(), Math.random()], i * 4);
    w.instanceCount = wn;
    this.wmesh = new THREE.Mesh(
      w,
      pipe.mat(
        SP_VERT,
        SP_FRAG,
        {},
        { uHeads: (this.heads = { value: Array.from({ length: 32 }, () => new THREE.Vector4()) }), uNH: (this.nHeads = { value: 0 }) },
        add,
      ),
    );
    this.wmesh.frustumCulled = false;
    this.wmesh.visible = false;
    this.wmesh.renderOrder = 2100;
    pipe.main.add(this.wmesh);
    this.puffs = [];
    this.lastEmber = -99;
  }
  ember(x, y, z, vx, vy, vz, life, spark) {
    const i = this.eh;
    this.eh = (i + 1) % this.maxE;
    this.eA.array.set([x, y, z, this.time], i * 4);
    this.eB.array.set([vx, vy, vz, (spark ? 2 : 0) + clamp(life / 5, 0.01, 0.98)], i * 4);
    this.lo = Math.min(this.lo ?? i, i);
    this.hi = Math.max(this.hi ?? i, i);
    this.lastEmber = this.time;
  }
  // smoke/steam/powder puff. kind 0 black smoke .. 1 white
  puff(x, y, z, vx, vy, vz, size, grow, life, alpha, white, hot) {
    if (this.puffs.length >= (this.pipe.qname === 'low' ? 170 : 380)) return;
    this.puffs.push({ x, y, z, vx, vy, vz, size, grow, life, t: 0, alpha, white, hot, r: Math.random() * 6.28, dr: (Math.random() - 0.5) * 0.25 });
  }
  update(dt, flames, wind) {
    this.time += dt;
    const c = this.pipe.cam.position,
      L = (this.list = this.list || []);
    L.length = 0;
    const max = this.pipe.q.sprites;
    for (const f of flames) L.push(f);
    if (flames.length > max) {
      L.sort((a, b) => b.pri - a.pri);
      L.length = max;
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.t += dt;
      if (p.t >= p.life) {
        this.puffs[i] = this.puffs[this.puffs.length - 1];
        this.puffs.pop();
        continue;
      }
      const k = Math.exp(-dt * 1.1);
      p.vx = p.vx * k + (wind ? wind(p.x, p.y, p.z, 0) : 0) * (1 - k);
      p.vz = p.vz * k + (wind ? wind(p.x, p.y, p.z, 2) : 0) * (1 - k);
      p.vy = p.vy * k + (p.rise ?? 1.4) * (1 - p.white * 0.75) * (1 - k);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y > 9.2) {
        p.y = 9.2;
        p.vy = 0;
      }
      p.r += p.dr * dt;
      p.d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2;
      p.isPuff = true;
      L.push(p);
    }
    for (const f of L) if (!f.isPuff) f.d = (f.x - c.x) ** 2 + (f.z - c.z) ** 2 + (f.y - c.y) ** 2;
    L.sort((a, b) => b.d - a.d);
    const n = Math.min(L.length, this.maxS),
      P = this.sP.array,
      S = this.sS.array,
      T = this.sT.array;
    for (let i = 0; i < n; i++) {
      const f = L[i],
        o = i * 4;
      P[o] = f.x;
      P[o + 1] = f.y;
      P[o + 2] = f.z;
      if (f.isPuff) {
        const u = f.t / f.life,
          s = f.size + f.grow * f.t;
        P[o + 3] = f.alpha * Math.min(1, u * 7) * (1 - u) ** 1.2;
        S[o] = s;
        S[o + 1] = s;
        S[o + 2] = f.r;
        S[o + 3] = 0;
        T[o] = 3;
        T[o + 1] = f.hot * Math.max(0, 1 - u * 2.2);
        T[o + 2] = f.white;
        T[o + 3] = (u * 50 + 2) * (f.dr > 0 ? 1 : -1);
      } else {
        P[o + 3] = f.a;
        S[o] = f.w;
        S[o + 1] = f.h;
        S[o + 2] = f.lean;
        S[o + 3] = f.dir;
        T[o] = f.v;
        T[o + 1] = f.tint;
        T[o + 2] = f.soot;
        T[o + 3] = ((this.time * f.sp + f.ph) % 64) * (f.flip ? -1 : 1) || 0.001;
      }
    }
    this.sg.instanceCount = n;
    this.smesh.visible = n > 0;
    if (n)
      for (const a of [this.sP, this.sS, this.sT]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 4);
        a.needsUpdate = true;
      }
    if (this.hi !== undefined) {
      for (const a of [this.eA, this.eB]) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4);
        a.needsUpdate = true;
      }
      this.lo = this.hi = undefined;
    }
    this.emesh.visible = this.time - this.lastEmber < 6;
    if (this.pipe.fx) this.fxr.value.set(this.pipe.fx.width, this.pipe.fx.height);
    this.wmesh.visible = this.nHeads.value > 0;
    void lerp;
  }
}
