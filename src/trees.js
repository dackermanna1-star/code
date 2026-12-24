import * as THREE from '../vendor/three.module.min.js';
import { HEAD, EVENT, TERRAIN_FN, LIGHT, WIND } from './glsl.js';
import { fetchBin } from './heightfield.js';

const AZ = 8;                       // impostor azimuth frames
const rnd = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; h = Math.imul(h, 2654435769); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

const TREE_VS = /* glsl */`${HEAD}${EVENT}${WIND}
in vec3 position; in vec4 aN,aT; in vec2 uv; in vec4 aX;   // aX: flex, phase, random, bark layer
#ifdef BAKE
uniform float uBakeStrip;
#else
in vec4 iA,iB,iC,iD;       // position+scale | quaternion | seed, part, break height, strip | fade, burn
#endif
uniform float uQuake;
out vec3 vW,vN,vT; out vec4 vA; flat out vec4 vI; out vec2 vUv;
void main(){
  vec3 p=position; vec3 n=aN.xyz, t=aT.xyz; vUv=uv; vA=vec4(aN.w*.5+.5,aX.z,aX.w*255.,p.y);
#ifdef BAKE
  vI=vec4(.5,0.,0.,0.); 
  #ifdef LEAF
  if(uBakeStrip>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  #endif
  vW=p; vN=n; vT=t; gl_Position=uVP*vec4(p,1.);
#else
  float s=iA.w, part=iC.y, bh=iC.z; vI=vec4(iC.x,iD.x,iD.y,part);
  #ifdef LEAF
  #ifdef ORTHO
  if(aX.z>.66){ gl_Position=vec4(2.,2.,2.,1.); return; }   // cards are solid at shadow-map scale; thin them so light reaches the floor
  #endif
  if(aX.z<iC.w){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(part>1.5&&p.y<bh||part>.5&&part<1.5&&p.y>bh){ gl_Position=vec4(2.,2.,2.,1.); return; }
  #else
  // splintered break: collapse everything beyond the fracture onto the trunk axis
  if(part>.5){ float j=bh+(hash1(floor(atan(p.x,p.z)*3.)+iC.x*17.)-.5)*.9; bool cut=part<1.5?p.y>j:p.y<j; if(cut){ p=vec3(p.x*.12,j+(part<1.5?.35:-.35)*hash1(aX.z*91.+iC.x),p.z*.12); if(abs(position.x)+abs(position.z)>2.5) p=vec3(0.,bh,0.); } }
  #endif
  float up=1.-2.*(iB.x*iB.x+iB.z*iB.z); float alive=smoothstep(.75,.95,up)*step(part,1.5);
  if(part>1.5) p.y-=bh;
  vec3 w=windAt(iA.xz); float ph=aX.y*6.2832+iC.x*20., H=max(position.y,0.);
  float ag=blastAge(iA.xz); float gust=ag>0.?exp(-ag*.35)*9.:0.; float amp=(.25+w.z*1.0+gust*.8)*alive;
  vec3 q=rotQ(iB,p*s); vec3 wo=iA.xyz+q;
  vec2 lean=w.xy*H*H*.00042*alive; if(ag>0.&&alive>0.) lean+=blastDir(iA.xz)*min(1.,ag*7.)*exp(-ag*.55)*pow(H/16.,1.7)*7.; 
  wo.xz+=lean*s; wo.y-=dot(lean,lean)*.03;
  wo+=vec3(sin(uTime*1.55+ph),.7*sin(uTime*2.2+ph*1.7),cos(uTime*1.35+ph*2.3))*aX.x*aX.x*.16*amp*s;
  if(uQuake>0.) wo.xz+=vec2(sin(uTime*23.+iC.x*40.+H*.4),cos(uTime*19.+iC.x*70.+H*.5))*uQuake*H*H*.0011*alive;
  #ifdef LEAF
  wo+=n*sin(uTime*(5.+4.*aX.z)+ph*5.+uv.x*30.)*.022*amp*(1.+gust);
  #endif
  wo.y+=groundWave(iA.xz);
  vW=wo; vN=rotQ(iB,n); vT=rotQ(iB,t); gl_Position=project(wo);
#endif
}`;

const FADE = /* glsl */`void lodFade(float f, vec2 frag){ if(f>=1.) return; float n=ign(frag); if(f>0.){ if(n>f) discard; } else if(n<1.+f) discard; }
float crisp(float a, vec2 uv, float sz){ vec2 dx=dFdx(uv*sz), dy=dFdy(uv*sz); float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); a*=1.+l*.22; return a; }`;
const CHAR = /* glsl */`
// scorching: green -> brown -> char, with glowing margins while it burns
vec3 scorch(vec3 a, float b, float r, out vec3 emi){ float br=smoothstep(.05,.45,b), ch=smoothstep(.35,.9,b); emi=vec3(1.,.22,.03)*smoothstep(.25,.5,b)*(1.-smoothstep(.7,1.,b))*smoothstep(.45,.8,r)*4.; return mix(mix(a,vec3(.095,.05,.018)*(.5+r),br),vec3(.012,.0105,.0095)*(.6+.8*r),ch); }`;

const BARK_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}${FADE}${CHAR}
uniform sampler2DArray tBC,tBN; in vec3 vW,vN,vT; in vec4 vA; flat in vec4 vI; in vec2 vUv; layout(location=0) out vec4 o;
#ifdef BAKE
layout(location=1) out vec4 o1;
#endif
void main(){ float L=floor(vA.z+.5);
#ifndef BAKE
  lodFade(vI.y,gl_FragCoord.xy);
#endif
  vec4 c=texture(tBC,vec3(vUv,L)); vec3 nm=texture(tBN,vec3(vUv,L)).xyz; vec3 a=c.rgb*c.rgb; a*=L<.5?vec3(.95,.92,.86):L<1.5?vec3(.42,.42,.40):vec3(1.1,1.05,1.); vec3 N=normalize(vN), T=normalize(vT), B=normalize(cross(N,T)); 
  float moss=smoothstep(.45,.75,texture(tNoise,vUv*.13+vI.x).g+.35*N.y-.1*N.x+max(0.,.35-vA.w*.12)*step(vA.w,4.)); a=mix(a,vec3(.036,.050,.013)*(.5+nm.z),moss*.65);
  N=normalize(N+(B*(nm.x*2.-1.)+T*(nm.y*2.-1.))*1.15);
#ifdef BAKE
  o=vec4(sqrt(a),1.); o1=vec4(N*.5+.5,vA.x*.7+.3);
#else
  vec3 emi=vec3(0.); float b=vI.z; if(b>0.){ float r=texture(tNoise,vUv*.7+vI.x*3.).r; a=scorch(a,b*.95,r,emi); emi*=.35; float r2=texture(tNoise,vUv*2.7+vI.x*5.).g, r3=texture(tNoise,vUv*9.+vI.x).b; float g=smoothstep(.52,.86,r*.62+r2*.42+.07*sin(uTime*1.7+vI.x*50.+vA.w))*smoothstep(.36,.62,r3*.55+(1.-nm.z)*.5); emi+=mix(vec3(.75,.07,.006),vec3(1.,.27,.035),g)*g*g*b*2.4*exp(-max(blastAge(vW.xz),0.)/80.); if(vI.w>.5) a=mix(a,vec3(.20,.13,.07),smoothstep(.5,0.,abs(vA.w-0.))*0.); }
  vec3 V=normalize(uCam-vW); float dist=length(uCam-vW); float sh=shadowAt(vW,normalize(vN),TAPS,gl_FragCoord.xy); float ao=mix(.32,1.,vA.x)*(.35+.65*nm.z)*mix(.45,1.,smoothstep(-.3,1.6,vA.w)); 
  o=vec4(fog(lit(N,V,a,.85,.35,ao,0.,vec3(0.),sh,1.)+emi,vW),1.);
#endif
}`;

const LEAF_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}${FADE}${CHAR}
uniform sampler2D tLC,tLN; in vec3 vW,vN,vT; in vec4 vA; flat in vec4 vI; in vec2 vUv; layout(location=0) out vec4 o;
#ifdef BAKE
layout(location=1) out vec4 o1;
#endif
void main(){
#ifndef BAKE
  lodFade(vI.y,gl_FragCoord.xy);
#endif
  vec4 c=texture(tLC,vUv); float al=crisp(c.a,vUv,2048.); float r=0., b=0.;
#ifndef BAKE
  b=vI.z; if(b>0.){ r=texture(tNoise,vUv*9.+vA.y*7.).r; b=sat(b*1.7-vA.y*.7); al-=smoothstep(.55,1.,b)*step(.40,r)*1.2; }
#endif
  if(al<.42) discard;
  vec3 nm=texture(tLN,vUv).xyz; vec3 a=c.rgb*c.rgb; float row=floor((1.-vUv.y)*4.); 
  a*=vec3(.158,.172,.215)*(row>1.5&&row<2.5?vec3(1.42,1.12,.80):vec3(1.))*mix(.78,1.22,vA.y); a=mix(a,a*vec3(1.35,1.02,.62),smoothstep(.55,1.,fract(vI.x*7.3))*.55); a*=mix(.86,1.12,fract(vI.x*13.7)); 
  vec3 N=normalize(vN), T=normalize(vT); vec3 S=normalize(cross(T,N)); N=normalize(N+(S*(nm.x*2.-1.)+T*(nm.y*2.-1.))*.75);
  float ao=(.10+.90*smoothstep(.0,.70,vA.x))*mix(.42,1.,nm.z);
#ifdef BAKE
  o=vec4(sqrt(a*4.),1.); o1=vec4(N*.5+.5,ao);
#else
  vec3 emi=vec3(0.); vec3 tr=a*vec3(1.25,1.45,.35)*1.1; if(b>0.){ a=scorch(a,b,r,emi); tr*=1.-smoothstep(.1,.6,b); }
  a*=mix(vec3(1.18,1.06,.58),vec3(1.),smoothstep(.15,.8,ao)); // light inside a crown has already passed through leaves
  vec3 V=normalize(uCam-vW); float sh=shadowAt(vW,N,LTAPS,gl_FragCoord.xy); o=vec4(fog(lit(N,V,a,.52,.55*(1.-b),ao,.12,tr*ao,sh,1.)+emi,vW),1.);
#endif
}`;
const SH_BARK_FS = `precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`;
const SH_LEAF_FS = /* glsl */`precision highp float; uniform sampler2D tLC; in vec2 vUv; out vec4 o; void main(){ if(texture(tLC,vUv,-1.).a<.6) discard; o=vec4(1.); }`;

// ---------------------------------------------------------------- distant trees
const IMP_VS = /* glsl */`${HEAD}${EVENT}${WIND}
in vec2 position; in vec4 iA,iB;   // pos+scale | yaw, variant, seed, tint
uniform vec4 uFrame3[8]; uniform float uNear,uNVar; out vec2 vUv; out vec3 vW; flat out vec3 vI; flat out vec2 vYaw; out float vY; out float vFade;
#ifdef SHADOW
uniform vec3 uLDir;
#endif
void main(){ vec3 c=iA.xyz; vec3 rel=c-uCam; float d=length(rel.xz); float seed=iB.z; int v=int(iB.y+.5); vec4 F=uFrame3[v]; float S=F.x*iA.w; float cy=F.y*iA.w;
  vFade=1.;
#ifdef SHADOW
  vec3 tc=uLDir;   // every tree casts here, also those drawn as full meshes: the far cascade has no other casters
#else
  float k=(d-uNear)/5.; if(k<0.||S/d<.0016){ gl_Position=vec4(2.,2.,2.,1.); return; } vFade=min(k,1.); vec3 tc=-normalize(rel+vec3(0.,cy,0.));
#endif
  float ag=blastAge(c.xz), dead=0.; vec3 U=vec3(0.,1.,0.);
  if(ag>0.){ float th=fract(seed*17.3)<.86?mix(1.15,1.52,fract(seed*7.7)):.2; float k2=smoothstep(.02,.5+.7*fract(seed*3.1),ag); th*=k2; vec2 bd=blastDir(c.xz); U=vec3(bd.x*sin(th),cos(th),bd.y*sin(th)); dead=step(.3,ag); }
  float el=dead>.5?0.:step(.56,tc.y); float az=atan(tc.x,tc.z)-iB.x; float fi=mod(floor(az/(2.*PI)*${AZ}.+.5),${AZ}.); 
  vec3 R=normalize(cross(U,tc)); vec3 Up=el>.5?normalize(cross(tc,R)):U; vec2 q=position; 
  vec3 w=windAt(c.xz); vec3 p=c+Up*(q.y*S-(el>.5?0.:0.))+R*(q.x*S); p+=Up*(cy-S*.0); p.xz+=w.xy*(q.y+.5)*(q.y+.5)*S*.010*(1.-dead);
  p.y+=groundWave(c.xz); float row=dead>.5?2.*uNVar+float(v):float(v)+el*uNVar; vUv=(vec2(fi,row)+vec2(q.x+.5,q.y+.5)*.992+.004)/vec2(${AZ}.,3.*uNVar); vW=p; vI=vec3(seed,iB.w,dead); vYaw=vec2(cos(iB.x),sin(iB.x)); vY=q.y+.5; 
  gl_Position=project(p+tc*F.z*iA.w*.35); }`;
const IMP_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}${FADE}${CHAR}
uniform sampler2D tIC,tIN; in vec2 vUv; in vec3 vW; flat in vec3 vI; flat in vec2 vYaw; in float vY; in float vFade; out vec4 o;
void main(){
#ifdef SHADOW
  if(texture(tIC,vUv).a<.4) discard; o=vec4(1.);
#else
  lodFade(vFade,gl_FragCoord.xy); vec4 c=texture(tIC,vUv,-.8); if(crisp(c.a,vUv*vec2(1.,ATLASR),ATLASW)<.46) discard; c.rgb/=max(c.a,.3); vec4 n=texture(tIN,vUv,-.8); n/=max(c.a,.3); vec3 a=c.rgb*c.rgb*(vI.z>.5?1.:.25);
  vec3 N=normalize(n.xyz*2.-1.); N=vec3(N.x*vYaw.x+N.z*vYaw.y,N.y,-N.x*vYaw.y+N.z*vYaw.x);
  a=mix(a,a*vec3(1.35,1.02,.62),smoothstep(.55,1.,fract(vI.x*7.3))*.55); a*=mix(.86,1.12,fract(vI.x*13.7)); vec3 emi=vec3(0.); float dist=length(vW-uCam); float ao=min(n.w,1.); vec4 k4=texture(tNoise,vUv*vec2(9.,9.*ATLASR)+vI.x*7.); float clump=k4.r*.6+texture(tNoise,vUv*vec2(31.,31.*ATLASR)+vI.x*3.).g*.55; ao*=mix(1.,.18+1.5*smoothstep(.30,.80,clump),.80)*mix(.45,1.1,smoothstep(-.5,.7,N.y)); a*=.80+.40*k4.b; vec3 tr=a*vec3(1.2,1.4,.35)*.8;
  float b=max(uBurn*step(0.,uT),vI.z); if(b>0.){ float r=texture(tNoise,vUv*vec2(13.,13.*ATLASR)+vI.x*5.).r*.6+texture(tNoise,vUv*vec2(41.,41.*ATLASR)+vI.x*9.).g*.4; b=sat(b*1.7-fract(vI.x*3.3)*.6-.2*r); a=scorch(a,vI.z>.5?.95:b,r,emi); tr*=1.-smoothstep(.1,.6,b); if(vI.z>.5) emi=vec3(1.,.2,.025)*smoothstep(.6,.8,r)*1.6*exp(-max(blastAge(vW.xz),0.)/60.); }
  // forest interior falls dark towards the ground
  ao*=mix(1.,smoothstep(-.05,.62,vY),.72*vI.y); vec3 V=normalize(uCam-vW); float sh=dist<uSC[2].w?shadowAt(vW+N*.6,N,3,gl_FragCoord.xy):1.; sh*=mix(1.,smoothstep(.0,.5,vY),vI.y*.8);
  o=vec4(fog(lit(N,V,a,.6,.25*(1.-b),ao,.15,tr*ao,sh,1.)+emi,vW),1.);
#endif
}`;

export class Forest {
  static async load(base, shared, q, hf, onBytes) {
    const f = new Forest(); f.shared = shared; f.hf = hf; f.q = q;
    f.meta = await (await fetch(base + 'trees.json')).json(); f.bin = await fetchBin(base + 'trees.bin', onBytes); f.nv = f.meta.length;
    f.geos(); return f;
  }
  geos() {
    const b = this.bin.buffer; this.parts = this.meta.map(m => {
      const out = {}; for (const [k, p] of Object.entries(m.parts)) {
        const g = {}, u16 = new Uint16Array(b, p.off[0], p.nv * 3), pos = new Float32Array(p.nv * 3), uv16 = new Uint16Array(b, p.off[1], p.nv * 2), uv = new Float32Array(p.nv * 2), x = new Uint8Array(b, p.off[4], p.nv * 4);
        for (let i = 0; i < pos.length; i++) { const a = i % 3; pos[i] = p.lo[a] + u16[i] / 65535 * (p.hi[a] - p.lo[a]); } for (let i = 0; i < uv.length; i++) uv[i] = uv16[i] / 65535 * p.uv; for (let i = 3; i < x.length; i += 4) x[i] = m.bark;
        g.position = new THREE.BufferAttribute(pos, 3); g.uv = new THREE.BufferAttribute(uv, 2); g.aN = new THREE.BufferAttribute(new Int8Array(b, p.off[2], p.nv * 4), 4, true); g.aT = new THREE.BufferAttribute(new Int8Array(b, p.off[3], p.nv * 4), 4, true); g.aX = new THREE.BufferAttribute(x, 4, true);
        g.index = new THREE.BufferAttribute(new Uint16Array(b, p.off[5], p.ni), 1); out[k] = g;
      } return out;
    });
  }
  geo(v, k) { const g = new THREE.InstancedBufferGeometry(), p = this.parts[v][k]; for (const n of ['position', 'uv', 'aN', 'aT', 'aX']) g.setAttribute(n, p[n]); g.setIndex(p.index); return g; }

  scatter() {
    const hf = this.hf, A = [], N = this.meta.map(m => m.name), V = n => N.indexOf(n);
    const add = (x, z, v, s, tint, r) => A.push(x, hf.height(x, z) - (N[v] === 'shrub' ? .32 : .05) * s, z, s, r * 6.2832, v, (r * 7919) % 1, tint);
    // hand-placed specimens in the start meadow
    this.solo = [[17, -39, 'oak_open', .50], [-37, -74, 'beech_b', .55], [58, -92, 'oak_open', .82], [128, -128, 'oak_open', .98], [-96, -52, 'beech_b', .72], [176, -64, 'oak_open', .9], [-150, -112, 'young', 1.1], [92, 34, 'oak_open', 1.05], [-128, 30, 'young', 1.2], [214, -150, 'young', 1.0], [-28, 62, 'beech_b', .8]];
    for (const [x, z, n, s] of this.solo) add(x, z, V(n), s, .15, rnd(x | 0, z | 0, 5));
    const near = (x, z, d) => this.solo.some(o => Math.hypot(o[0] - x, o[1] - z) < d);
    const G = 9.1, W = 2040, n = Math.floor(W * 2 / G);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const r = rnd(i, j, 1), x = -W + (i + .5 + (rnd(i, j, 2) - .5) * .9) * G, z = -W + (j + .5 + (rnd(i, j, 3) - .5) * .9) * G, f = hf.mask(x, z, 0);
      if (f < .3 + .5 * rnd(i, j, 4) * .9 || near(x, z, 11)) continue;
      const edge = f < .8, sp = rnd(i >> 3, j >> 3, 9) * .5 + rnd(i, j, 6) * .5, v = edge ? (r < .4 ? 'oak_open' : r < .7 ? 'beech_b' : r < .9 ? 'oak_b' : 'young') : sp < .30 ? 'oak_a' : sp < .52 ? 'oak_b' : sp < .74 ? 'beech_a' : sp < .94 ? 'beech_b' : 'young';
      add(x, z, V(v), (.74 + .46 * rnd(i, j, 7)) * (edge ? .82 : 1), edge ? .45 : 1, rnd(i, j, 8));
    }
    const G2 = 5.3, W2 = 700, n2 = Math.floor(W2 * 2 / G2);
    for (let j = 0; j < n2; j++) for (let i = 0; i < n2; i++) {
      const x = -W2 + (i + rnd(i, j, 12)) * G2, z = -W2 + (j + rnd(i, j, 13)) * G2, f = hf.mask(x, z, 0), p = rnd(i, j, 11), edge = f > .16 && f < .82;
      if (p > (edge ? .55 : f >= .82 ? .13 : 0) || near(x, z, 8)) continue; const y = rnd(i, j, 14) < (edge ? .16 : .45); add(x, z, V(y ? 'young' : 'shrub'), y ? .55 + .6 * rnd(i, j, 15) : .5 + .75 * rnd(i, j, 15), edge ? .35 : .8, rnd(i, j, 16));
    }
    const G3 = 27, W3 = 5400, n3 = Math.floor(W3 * 2 / G3);
    for (let j = 0; j < n3; j++) for (let i = 0; i < n3; i++) {
      const x = -W3 + (i + rnd(i, j, 22)) * G3, z = -W3 + (j + rnd(i, j, 23)) * G3; if (Math.max(Math.abs(x), Math.abs(z)) < W + 4) continue; const f = hf.mask(x, z, 0); if (rnd(i, j, 21) > f * 1.05 - .1) continue;
      add(x, z, (rnd(i, j, 24) * 5) | 0, 1.25 + .75 * rnd(i, j, 25), .8, rnd(i, j, 26));
    }
    // sort into 32 m cells inside 256 m chunks
    const K = 8, T = this.data = new Float32Array(A), m = this.n = T.length / K, C = 32, H = 5632, gc = this.gc = H * 2 / C, key = new Uint32Array(m), chunk = 256, per = chunk / C, gk = H * 2 / chunk;
    for (let i = 0; i < m; i++) { const cx = Math.min(gc - 1, Math.max(0, ((T[i * K] + H) / C) | 0)), cz = Math.min(gc - 1, Math.max(0, ((T[i * K + 2] + H) / C) | 0)); key[i] = cz * gc + cx; }
    const cnt = new Uint32Array(gc * gc + 1); for (let i = 0; i < m; i++) cnt[key[i] + 1]++; for (let i = 0; i < gc * gc; i++) cnt[i + 1] += cnt[i];
    const list = this.list = new Uint32Array(m), at = cnt.slice(); for (let i = 0; i < m; i++) list[at[key[i]]++] = i; this.cell = cnt; this.H = H; this.C = C;
    this.chunks = [];
    for (let cz = 0; cz < gk; cz++) for (let cx = 0; cx < gk; cx++) {
      const ids = []; for (let z = 0; z < per; z++) for (let x = 0; x < per; x++) { const k = (cz * per + z) * gc + cx * per + x; for (let e = cnt[k]; e < cnt[k + 1]; e++) ids.push(list[e]); } if (!ids.length) continue;
      ids.sort((a, b) => T[a * K + 6] - T[b * K + 6]); const d = new Float32Array(ids.length * 8); let lo = 1e9, hi = -1e9; ids.forEach((id, i) => { for (let k = 0; k < 8; k++) d[i * 8 + k] = T[id * 8 + k]; const y = T[id * 8 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); });
      this.chunks.push({ d, n: ids.length, x: -H + (cx + .5) * chunk, z: -H + (cz + .5) * chunk, y: (lo + hi) / 2, r: Math.hypot(chunk * .71 + 12, (hi - lo) / 2 + 26) });
    }
  }

  build(renderer, scenes) {
    const S = this.shared, q = this.q, RM = (vs, fs, defines, extra = {}, opt = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...S, ...extra }, defines, ...opt });
    const T = { TAPS: q.taps, LTAPS: Math.max(3, q.taps - 2) };
    this.mats = { bark: RM(TREE_VS, BARK_FS, T), leaf: RM(TREE_VS, LEAF_FS, { ...T, LEAF: 1 }, {}, { side: THREE.DoubleSide }) };
    this.bake(renderer, RM, T);
    const sm = scenes.shadowU; const sb = RM(TREE_VS, SH_BARK_FS, { ORTHO: 1 }, sm), sl = RM(TREE_VS, SH_LEAF_FS, { LEAF: 1, ORTHO: 1 }, sm, { side: THREE.DoubleSide });
    // instance pools: [pass][lod][variant]
    const caps = [Math.ceil(700 * (q.lod0 / 24)), Math.ceil(1500 * (q.lod1 / 82))]; this.pools = [];
    const mkPool = (scene, mb, ml, lod, v, cap, order) => {
      const arr = new Float32Array(cap * 16), ib = new THREE.InstancedInterleavedBuffer(arr, 16).setUsage(THREE.DynamicDrawUsage), at = [0, 4, 8, 12].map(o => new THREE.InterleavedBufferAttribute(ib, 4, o)), ms = [];
      for (const [k, m] of [['b' + lod, mb], ['l' + lod, ml]]) { const g = this.geo(v, k);['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, at[i])); g.instanceCount = 0; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order + (k[0] === 'l' ? 10 : 0); scene.add(o); ms.push(o); }
      return { arr, ib, ms, cap, n: 0, tris: ms.reduce((a, o) => a + o.geometry.index.count / 3, 0) };
    };
    const per = [Math.ceil(caps[0] / 3), Math.ceil(caps[1] / 2.2)];
    this.main = [0, 1].map(l => this.meta.map((m, v) => mkPool(scenes.main, this.mats.bark, this.mats.leaf, l, v, per[l], 10 + l * 2)));
    this.shad = [0, 1].map(c => [0, 1].map(l => this.meta.map((m, v) => mkPool(scenes.shadow[c], sb, sl, l, v, per[l], 0))));
    // impostors
    const qg = new THREE.PlaneGeometry(1, 1); const p2 = new Float32Array(8); for (let i = 0; i < 4; i++) { p2[i * 2] = qg.attributes.position.getX(i); p2[i * 2 + 1] = qg.attributes.position.getY(i); } const pa = new THREE.BufferAttribute(p2, 2);
    const u = this.impU = { tIC: { value: this.atlas.textures[0] }, tIN: { value: this.atlas.textures[1] }, uFrame3: { value: this.frames }, uNear: { value: q.lod1 }, uNVar: { value: this.nv } }, D = { ATLASW: (AZ * q.atlas).toFixed(1), ATLASR: (3 * this.nv / AZ).toFixed(4) };
    const im = RM(IMP_VS, IMP_FS, { ...T, ...D }, u, { side: THREE.DoubleSide }), is = RM(IMP_VS, IMP_FS, { ...D, SHADOW: 1, ORTHO: 1 }, { ...u, ...sm }, { side: THREE.DoubleSide });
    for (const c of this.chunks) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pa); g.setIndex([0, 2, 1, 2, 3, 1]); const ib = new THREE.InstancedInterleavedBuffer(c.d, 8); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = c.n;
      c.mesh = new THREE.Mesh(g, im); c.mesh.frustumCulled = false; scenes.main.add(c.mesh); if (Math.hypot(c.x, c.z) < 3100) { c.sh = new THREE.Mesh(g, is); c.sh.frustumCulled = false; scenes.shadow[2].add(c.sh); }
    }
  }

  bake(renderer, RM, T) { // impostor atlas: albedo+alpha and object-space normal+occlusion
    const F = this.q.atlas, nv = this.nv, W = AZ * F, H = 3 * nv * F, rt = this.atlas = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2 });
    const uVP = { value: new THREE.Matrix4() }, strip = { value: 0 }, u = { uVP, uBakeStrip: strip }, mb = RM(TREE_VS, BARK_FS, { ...T, BAKE: 1 }, u), ml = RM(TREE_VS, LEAF_FS, { ...T, BAKE: 1, LEAF: 1 }, u, { side: THREE.DoubleSide }), cam = new THREE.Camera(); this.frames = []; for (let i = 0; i < 8; i++) this.frames.push(new THREE.Vector4());
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); rt.scissorTest = false; rt.viewport.set(0, 0, W, H); renderer.clear(true, true, false);
    for (let v = 0; v < nv; v++) {
      const m = this.meta[v], S = Math.max(m.h * 1.06, m.cr * 2.75), cy = m.h * .5; this.frames[v].set(S, cy, m.cr, m.h); const sc = new THREE.Scene(), a = new THREE.Mesh(this.geo(v, 'b0'), mb), b = new THREE.Mesh(this.geo(v, 'l0'), ml); a.geometry.instanceCount = b.geometry.instanceCount = 1; a.frustumCulled = b.frustumCulled = false; sc.add(a, b);
      for (let e = 0; e < 3; e++) for (let i = 0; i < AZ; i++) {
        const az = i / AZ * Math.PI * 2, el = e === 1 ? .95 : e === 0 ? .12 : 0, D = 60, d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), c = new THREE.Vector3(0, cy, 0);
        const view = new THREE.Matrix4().lookAt(d.clone().multiplyScalar(D).add(c), c, new THREE.Vector3(0, 1, 0)).setPosition(d.clone().multiplyScalar(D).add(c)).invert(); uVP.value.makeOrthographic(-S / 2, S / 2, S / 2, -S / 2, 1, 120).multiply(view); strip.value = e === 2 ? 1 : 0;
        // each frame is its own render() call, so uniforms are re-sent
        const y = (e * nv + v) * F; rt.viewport.set(i * F, y, F, F); rt.scissor.set(i * F, y, F, F); rt.scissorTest = true; const last = v === nv - 1 && e === 2 && i === AZ - 1; rt.texture.generateMipmaps = last; rt.textures.forEach(t => t.generateMipmaps = last); renderer.setRenderTarget(rt); renderer.render(sc, cam);
      }
    }
    rt.scissorTest = false; rt.viewport.set(0, 0, W, H); renderer.setRenderTarget(null); mb.dispose(); ml.dispose();
  }

  // Rigid pose of tree i at sim time; writes one or two instances (stump + flying crown)
  emit(pool, i, fade, sim) {
    const T = this.data, o = i * 8, x = T[o], y = T[o + 1], z = T[o + 2], s = T[o + 3], yaw = T[o + 4], v = T[o + 5], seed = T[o + 6], hY = yaw / 2;
    const put = (px, py, pz, qx, qy, qz, qw, part, bh, strip) => { if (pool.n >= pool.cap) return; const a = pool.arr, k = pool.n++ * 16; a[k] = px; a[k + 1] = py; a[k + 2] = pz; a[k + 3] = s; a[k + 4] = qx; a[k + 5] = qy; a[k + 6] = qz; a[k + 7] = qw; a[k + 8] = seed; a[k + 9] = part; a[k + 10] = bh; a[k + 11] = strip; a[k + 12] = fade; a[k + 13] = burn; };
    let burn = sim.t > 0 ? Math.min(1, sim.burn * (.75 + .5 * ((seed * 31) % 1))) : 0; const sy = Math.sin(hY), cw = Math.cos(hY); const age = sim.t > 0 ? sim.t - sim.arrival(x, z) : -1;
    if (age <= .04) return put(x, y, z, 0, sy, 0, cw, 0, 0, 0);
    // blast has arrived
    burn = Math.max(burn, Math.min(1, .55 + age * .1)); const m = this.meta[v], h = m.h * s, dx0 = x - sim.imp.x, dz0 = z - sim.imp.z, dl = Math.hypot(dx0, dz0), j = ((seed * 53) % 1 - .5) * .5, cj = Math.cos(j), sj = Math.sin(j), bx = (dx0 * cj - dz0 * sj) / dl, bz = (dx0 * sj + dz0 * cj) / dl;
    const strip = Math.min(1, age * (.9 + 1.6 * ((seed * 11) % 1))) * 1.01, cls = (seed * 97) % 1, small = h < 7;
    // rotation by th about the horizontal axis that tips "up" towards the blast direction, then yaw
    const rot = (th) => { const s2 = Math.sin(th / 2), c2 = Math.cos(th / 2), ax = bz * s2, az = -bx * s2; return [ax * cw - az * sy, c2 * sy, az * cw + ax * sy, c2 * cw]; };
    const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - (1 - t) ** 3, gnd = (a, b) => this.hf.height(a, b) + sim.hitDepth(a, b);
    if (cls < .40 || small) { // uprooted
      const d = .06 + .22 * ((seed * 19) % 1), tf = .45 + .7 * ((seed * 23) % 1), k = Math.min(1, Math.max(0, (age - d) / tf)), sl = (small ? 26 : 9) * ((seed * 29) % 1) * ease((age - d) / 2.2), px = x + bx * sl, pz = z + bz * sl, g0 = gnd(px, pz), g1 = gnd(px + bx * h * .6, pz + bz * h * .6), al = Math.atan2(g1 - g0, h * .6), th = (1.47 - al) * k * k * (k < 1 ? 1 : 1 - .03 * Math.exp(-(age - d - tf) * 3) * Math.sin((age - d - tf) * 14)), r = rot(th);
      return put(px, g0 + m.tr * s * 1.1 * k + (small ? Math.sin(k * 3.14) * 3 : 0), pz, r[0], r[1], r[2], r[3], 0, 0, strip);
    }
    if (cls < .88) { // snapped
      const f = .12 + .42 * ((seed * 37) % 1), bh = m.h * f, d = .10 + .25 * ((seed * 41) % 1), r0 = rot(.05 + .16 * ((seed * 43) % 1) * ease(age / .4)); put(x, y, z, r0[0], r0[1], r0[2], r0[3], 1, bh, strip);
      const fl = .9 + 1.5 * ((seed * 47) % 1), k = Math.min(1, Math.max(0, (age - d) / fl)), L = (9 + 46 * ((seed * 59) % 1) ** 1.6) * (1 - (1 - k) ** 1.6), px = x + bx * L, pz = z + bz * L, len = (m.h - bh) * s, g0 = gnd(px, pz), g1 = gnd(px + bx * len * .6, pz + bz * len * .6), al = Math.atan2(g1 - g0, len * .6), spin = cls > .72 ? 6.283 : 0;
      const ht = (y + bh * s) * (1 - k) + (g0 + .35 + m.cr * .10 * s) * k + 4 * (2 + 7 * ((seed * 61) % 1)) * k * (1 - k), r = rot((1.44 - al + spin) * (k < 1 ? k : 1)); return put(px, ht, pz, r[0], r[1], r[2], r[3], 2, bh, strip);
    }
    const r = rot(.08 + .28 * ((seed * 67) % 1) * ease(age / .5)); put(x, y, z, r[0], r[1], r[2], r[3], 0, 0, strip);
  }

  update(cam, fr, sim, force) {
    const T = this.data, q = this.q, R1 = this.lod1 = q.lod1 * (this.scaleLod || 1), R0 = q.lod0 * (this.scaleLod || 1), B0 = 3, B1 = 5, C = this.C, gc = this.gc; this.impU.uNear.value = R1;
    const all = [this.main, this.shad[0], this.shad[1]]; for (const p of all) for (const l of p) for (const v of l) v.n = 0;
    const Rm = R1 + B1, c0 = sim.shR[0], c1 = sim.shR[1], x0 = Math.max(0, Math.floor((cam.x - Rm + this.H) / C)), x1 = Math.min(gc - 1, Math.floor((cam.x + Rm + this.H) / C)), z0 = Math.max(0, Math.floor((cam.z - Rm + this.H) / C)), z1 = Math.min(gc - 1, Math.floor((cam.z + Rm + this.H) / C));
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) { const k = cz * gc + cx; for (let e = this.cell[k]; e < this.cell[k + 1]; e++) {
      const i = this.list[e], o = i * 8, dx = T[o] - cam.x, dz = T[o + 2] - cam.z, d = Math.hypot(dx, dz); if (d > Rm) continue; const m = this.meta[T[o + 5]], s = T[o + 3], v = T[o + 5], h = m.h * s, dy = T[o + 1] + h * .5 - cam.y, dead = sim.t > 0 && sim.t - sim.arrival(T[o], T[o + 2]) > 0, rad = h * .62 + (dead ? 45 : 2);
      if (fr.sphereRel(dx, dy, dz, rad)) { if (d < R0 + B0) this.emit(this.main[0][v], i, d > R0 ? 1 - (d - R0) / B0 : 1, sim); if (d > R0) this.emit(this.main[1][v], i, d < R0 + B0 ? -(1 - (d - R0) / B0) : d > R1 ? 1 - (d - R1) / B1 : 1, sim); }
      const sr = h * .8 + (dead ? 30 : 0); if (sim.shDirty[0] && d < c0 + sr + 12) this.emit(this.shad[0][d < 14 ? 0 : 1][v], i, 1, sim); if (sim.shDirty[1] && d < Math.min(c1 + sr + 16, Rm)) this.emit(this.shad[1][1][v], i, 1, sim);
    } }
    let tris = 0; all.forEach((p, a) => { if (a && !sim.shDirty[a - 1]) return; for (const l of p) for (const b of l) { for (const m of b.ms) { m.geometry.instanceCount = b.n; m.visible = b.n > 0; } if (b.n) { b.ib.clearUpdateRanges(); b.ib.addUpdateRange(0, b.n * 16); b.ib.needsUpdate = true; } if (!a) tris += b.n * b.tris; } });
    // impostor chunks: frustum culling, thinning with distance, front-to-back order
    let vis = 0; for (const c of this.chunks) { const dx = c.x - cam.x, dz = c.z - cam.z, dy = c.y + 8 - cam.y, d = Math.hypot(dx, dz); const on = d - 181 < 7000 && fr.sphereRel(dx, dy, dz, c.r); c.mesh.visible = on; if (c.sh) c.sh.visible = d < sim.shR[2] + 200; if (on) { const f = Math.min(1, Math.max(.42, 1.25 - d / 3600)); c.mesh.geometry.instanceCount = Math.ceil(c.n * f); c.mesh.renderOrder = 30 + d / 1000; vis += c.mesh.geometry.instanceCount; } else c.mesh.geometry.instanceCount = c.n; }
    this.stats = { tris, vis };
  }
  // trunk collision: push the walker out of standing trunks
  collide(p, sim) {
    const C = this.C, gc = this.gc, cx = Math.floor((p.x + this.H) / C), cz = Math.floor((p.z + this.H) / C), T = this.data;
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { if (x < 0 || z < 0 || x >= gc || z >= gc) continue; const k = z * gc + x; for (let e = this.cell[k]; e < this.cell[k + 1]; e++) { const o = this.list[e] * 8, m = this.meta[T[o + 5]]; if (m.name === 'shrub') continue; const seed = T[o + 6], cls = (seed * 97) % 1; if (sim.t > 0 && sim.t > sim.arrival(T[o], T[o + 2]) && (cls < .4 || m.h * T[o + 3] < 7)) continue; const r = m.tr * T[o + 3] * 1.15 + .28, dx = p.x - T[o], dz = p.z - T[o + 2], d = dx * dx + dz * dz; if (d < r * r && d > 1e-6) { const q = r / Math.sqrt(d); p.x = T[o] + dx * q; p.z = T[o + 2] + dz * q; } } }
  }
  nearList(cam, R, max) { // positions for fires and smoke
    const out = [], C = this.C, gc = this.gc, T = this.data; for (let z = Math.floor((cam.z - R + this.H) / C); z <= (cam.z + R + this.H) / C; z++) for (let x = Math.floor((cam.x - R + this.H) / C); x <= (cam.x + R + this.H) / C; x++) { if (x < 0 || z < 0 || x >= gc || z >= gc) continue; const k = z * gc + x; for (let e = this.cell[k]; e < this.cell[k + 1] && out.length < max * 4; e++) { const o = this.list[e] * 8; if (T[o + 6] < .5) out.push([T[o], T[o + 1], T[o + 2], T[o + 6], this.meta[T[o + 5]].h * T[o + 3], this.meta[T[o + 5]].cr * T[o + 3]]); } } return out;
  }
}
