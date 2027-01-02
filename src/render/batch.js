// One multi-draw batch for every object, fixture, fragment and shard in the world. Per-instance state lives in a float texture
// (affine matrix + tint/burn/aux/glow + seed/heat), uploaded by dirty row only.
import * as THREE from '../../vendor/three.module.js';
import { wrapTexture, bind, resetUnpack } from './gl.js';
import { COMMON, LIGHTS } from './glsl.js';

const CAP = 16384, ROW = 256, TX = 5;
const VERT = `#extension GL_ANGLE_multi_draw : enable
precision highp float; precision highp int; precision highp usampler2D;
#ifndef GL_ANGLE_multi_draw
uniform int _gl_DrawID;
#define gl_DrawID _gl_DrawID
#endif
in vec3 position, normal; in vec2 uv; in vec4 aMat; in vec3 aCol; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uInst; uniform usampler2D batchingIdTexture;
out vec3 vP, vN, vO; out vec2 vU; flat out vec4 vM, vD, vE; out vec3 vC; flat out vec3 vS; invariant gl_Position;
void main(){ int id=int(texelFetch(batchingIdTexture,ivec2(gl_DrawID&127,gl_DrawID>>7),0).r); ivec2 b=ivec2((id&255)*${TX},id>>8);
  vec4 r0=texelFetch(uInst,b,0),r1=texelFetch(uInst,b+ivec2(1,0),0),r2=texelFetch(uInst,b+ivec2(2,0),0); vD=texelFetch(uInst,b+ivec2(3,0),0); vE=texelFetch(uInst,b+ivec2(4,0),0);
  vec4 p=vec4(position,1.); vP=vec3(dot(r0,p),dot(r1,p),dot(r2,p)); vS=vec3(length(vec3(r0.x,r1.x,r2.x)),length(vec3(r0.y,r1.y,r2.y)),length(vec3(r0.z,r1.z,r2.z)));
  vec3 n=normal/(vS*vS); vN=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n)); vO=position*vS; vU=uv; vM=aMat; 
  vec3 t=vec3(mod(vD.x,256.),mod(floor(vD.x/256.),256.),floor(vD.x/65536.))/255.; vC=aCol*mix(vec3(1.),t*t*2.,aMat.y);
  if(aMat.x>19.5){ vec3 a=abs(normal); vU=a.y>.9?vO.xz:(a.x>a.z?vO.zy:vO.xy); }
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;

const FRAG = `
${COMMON}
in vec3 vP, vN, vO; in vec2 vU; flat in vec4 vM, vD, vE; in vec3 vC; flat in vec3 vS;
#ifdef PREPASS
out vec4 oC; void main(){ oC=vec4(1.); }
#else
${LIGHTS}
uniform sampler2DArray uAlb, uNrm, uPAlb, uPNrm; uniform sampler2D uAtlas; uniform sampler3D uPrA, uPrB; uniform vec2 uFlick;
layout(location=0) out vec4 oC;
#ifndef GLASS
layout(location=1) out vec4 oN;
#else
uniform sampler2D tDepth;
#endif
vec3 probe(vec3 p, vec3 n){ vec3 c=vec3((p.x-.3)/1.2+.5,(p.y-.4)/1.2+.5,(p.z-.3)/1.2+.5)/vec3(160.,4.,160.); vec4 a=textureLod(uPrA,c,0.); vec3 b=textureLod(uPrB,c,0.).xyz*2.; vec3 e=a.rgb+a.a*uFlick.x*vec3(1.,.97,.74); return e*max(0.,1.+dot(n,b)); }
float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 N=normalize(vN), V=uCam-vP; float dist=length(V); V/=dist; if(dot(N,V)<-.02&&false) N=-N; int L=int(vM.x+.5); float seed=vE.x, glow=vD.w*vM.z, metal=vM.w; vec3 alb=vC, em=vec3(0.); float rough=.5,cav=1.; vec2 g=vec2(0.); vec4 a,nr; float frag=0.;
#ifdef GLASS
  if(gl_FragCoord.z>texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r) discard; float nv=abs(dot(N,V)),F=.04+.96*pow(1.-nv,5.); if(dot(N,V)<0.) N=-N; vec4 k=texture(uNoise,vU*.6+seed); vec3 D=vec3(0.),S=vec3(0.); dynLights(vP,N,N,V,.1,vec3(.04),D,S);
  vec3 E=probe(vP,N); float dirt=.03+.16*smoothstep(.45,.8,k.r)+.1*smoothstep(.5,.9,k.g); vec3 c=lampSpec(vP,N,V,.07,2.75)*F+probe(vP,reflect(-V,N))*F*.6+S+(E+D)*vec3(.5,.49,.38)*dirt; oC=vec4(c,clamp(F*.6+dirt,0.,1.)); return;
#else
  if(L>=20){ frag=1.; int al=int(vD.z+.5); if(L==21){ L=17; } else if(L==22){ L=11; alb=vec3(.62,.5,.36); } else if(L==11){ alb=vec3(1.); } else { if(L==23){ alb=mix(alb,vec3(1.1,1.02,.9),al==1||al==2?.7:.12); if(al==2) al=1; } L=al; } }
  if(L<=13&&L!=9){ vec2 tu=vU*(L==1||L==2?1.25:L==4||L==5?1.9:1.6)+seed*vec2(3.1,7.7); a=texture(uPAlb,vec3(tu,L)); nr=texture(uPNrm,vec3(tu,L)); alb*=pow(a.rgb,vec3(2.2)); rough=nr.z; cav=nr.w; g=(nr.xy-.5)*2.; }
  else if(L==9){ vec2 u=frag>.5?vU:vU; a=texture(uAtlas,u); alb*=pow(a.rgb,vec3(2.2)); rough=.7; em=alb*glow*3.; }
  else if(L==16){ a=texture(uAlb,vec3(vU/1.2+seed,9.)); nr=texture(uNrm,vec3(vU/1.2+seed,9.)); alb=pow(a.rgb,vec3(2.2)); rough=.95; g=(nr.xy-.5)*1.4; if(abs(vO.y)*0.+abs(N.y)*0.>1.) alb*=.5; }
  else if(L==17){ vec3 u=vec3(vU/1.06+seed*.37,clamp(vD.z,0.,5.)); a=texture(uAlb,u); nr=texture(uNrm,u); alb=pow(a.rgb,vec3(2.2))*.92; rough=.75; g=(nr.xy-.5)*1.5; }
  else if(L==15){ vec2 u=vU; float on=vD.w; alb=vec3(.012,.015,.013); rough=.09; if(on>.01){ float f=floor(uTime*24.); float st=rnd(floor(u*vec2(210.,150.))+f*vec2(1.7,9.2)); float roll=smoothstep(.0,.12,abs(fract(u.y+uTime*.11)-.5)-.38); float sl=.72+.28*sin(u.y*900.); float bar=smoothstep(.45,.5,texture(uNoise,vec2(u.y*.3+f*.37,f*.11)).r); vec3 t=vec3(.72,.86,1.)*(st*st*1.3+.05)*sl*(1.-.35*roll)*(.75+.4*bar); em=t*on*1.5*smoothstep(1.5,.6,length(u*2.-1.)); } }
  else if(L==14){ vec3 t=lampTint(vD.z); float e=abs(vO.x)*0.; em=(vM.z>.5?(vC.b<.9?vC*vec3(1.,.8,.5)*14.*vD.w:t*9.*vD.w):vec3(0.)); alb=vec3(.7,.69,.62); rough=.3; }
  else if(L==19){ vec2 u=vU; vec3 t=lampTint(vD.z); float y=u.y*3.; float tb=0.; for(int i=0;i<3;i++){ float d=(u.y-(float(i)+.5)/3.)*.56; tb+=exp(-d*d/.0016); } float ends=smoothstep(0.,.09,min(u.x,1.-u.x)); vec2 pr=fract(u*vec2(116.,56.))-.5; float pz=.9+.22*(pr.x*pr.y*4.)+.1*(abs(pr.x)-.25); float lf=1.-smoothstep(3.,7.,dist); pz=mix(1.,pz,lf); vec4 dn=texture(uNoise,u*vec2(1.1,.5)+seed*3.7); float dirt=1.-.5*smoothstep(.55,.85,dn.r)*.6-.35*smoothstep(.88,.95,dn.a)*lf; float old=smoothstep(.16,.0,min(u.x,1.-u.x)); em=t*(.62+.62*tb*ends)*pz*dirt*3.1*vD.w; em*=mix(vec3(1.),vec3(1.,.8,.5),old*.5); alb=vec3(.52,.5,.42)*dirt; rough=.25; }
  alb*=.96+.08*rnd(vec2(seed,3.));
  // dust settles on what faces up
  vec4 no=texture(uNoise,vO.xz*.9+seed*5.+vO.y*.7), n2=texture(uNoise,vO.xy*1.7+vO.z*1.3+seed); float du=smoothstep(.35,.95,N.y)*(.18+.5*no.r)*(1.-frag*.8)*vE.w; alb=mix(alb,vec3(.34,.31,.23),du*.55); rough=mix(rough,.95,du*.8); metal*=1.-du*.7; alb*=1.-.22*smoothstep(.5,.8,n2.r)*vE.w;
  // burning
  float bu=vD.y; if(bu>.003){ float q=bu*1.35-no.r*.45-n2.g*.3; float br=smoothstep(-.22,.02,q),bl=smoothstep(.0,.16,q),ash=smoothstep(.5,.85,q+(n2.a-.5)*.4); if(metal>.4||L==3||L==10){ alb=mix(alb,alb*vec3(.5,.36,.3),br); alb=mix(alb,vec3(.06,.05,.05)*(1.+n2.r),bl*.85); rough=mix(rough,.75,bl); metal*=1.-.6*bl; float h=vE.y; em+=blackbody(clamp(h*.75-.05,0.,.9))*h*1.6*bl; }
    else { alb=mix(alb,alb*vec3(.5,.3,.15),br); alb=mix(alb,vec3(.013,.011,.01)*(.6+1.6*n2.g)*(1.+2.5*smoothstep(.55,.75,n2.a)),bl); alb=mix(alb,vec3(.17,.165,.16)*(.5+no.g),ash*.5); rough=mix(rough,.8,bl); g+=(vec2(n2.a,no.a)-.5)*bl*1.5; cav*=1.-.35*bl*(1.-n2.a); float h=vE.y; if(h>.01){ float pu=.6+.4*sin(uTime*4.+no.g*21.); em+=blackbody(clamp(h*1.1*pu+.05,0.,1.))*h*6.*(smoothstep(.2,.0,abs(q-.06))+.5*smoothstep(.6,.8,n2.a)*bl); } } }
  else if(vE.y>.01) em+=blackbody(clamp(vE.y,0.,1.))*vE.y*2.*metal;
  // tangent frame from derivatives
  vec3 n=N; if(dist<14.){ vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 du1=dFdx(vU),du2=dFdy(vU); vec3 c1=cross(dp2,N),c2=cross(N,dp1); vec3 T=c1*du1.x+c2*du2.x,B=c1*du1.y+c2*du2.y; float iv=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); n=normalize(N+(T*g.x+B*g.y)*iv*.7*smoothstep(14.,7.,dist)); }
  vec3 pp=vP+N*.16; vec3 E=probe(pp,n); float oc=dist<17.?mix(overhead(vP+V*.01,N),1.,smoothstep(12.,17.,dist)):1.; if(vM.z>.05&&L>=14) oc=1.; E*=oc;
  vec3 f0=mix(vec3(.04),alb,metal), D=vec3(0.), S=vec3(0.); dynLights(vP,n,N,V,rough,f0,D,S); float nv=max(0.,dot(n,V)); vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.); vec3 R=reflect(-V,n);
  vec3 sp=probe(pp,normalize(mix(R,n,rough*rough)))*F*mix(.75,.5,rough)*oc; if(rough<.66&&dist<22.) sp+=lampSpec(vP,n,V,rough,uOccR.w>0.?max(2.4,textureLod(uTile,(floor(vP.xz/.6)+.5)/512.,0.).b*6.375):2.7)*F*mix(oc,1.,.3);
  vec3 c=alb*(1.-metal)*(E+D)*cav+sp*cav+S*cav+em; oC=vec4(c,1.); oN=vec4(n*.5+.5,L==19||L==14||L==15?1.:rough);
#endif
}
#endif`;

export const packTint = (r, g, b) => { const q = v => Math.max(0, Math.min(255, Math.round(Math.sqrt(v / 2) * 255))); return q(r) + q(g) * 256 + q(b) * 65536; };

export class Batch {
  constructor(renderer, shared) {
    this.r = renderer; const gl = this.gl = renderer.getContext(); this.geos = []; this.acc = { p: [], n: [], u: [], m: [], c: [], i: [] }; this.nv = 0;
    this.d = new Float32Array(CAP * TX * 4); this.sph = new Float32Array(CAP * 4); this.geo = new Int16Array(CAP).fill(-1); this.flag = new Uint8Array(CAP); this.free = []; this.top = 0; this.rows = new Uint8Array(CAP / ROW);
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, ROW * TX, CAP / ROW); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.tex = wrapTexture(renderer, t, '2d'); renderer.resetState();
    const mk = (defs, o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: defs, uniforms: { ...shared, uInst: { value: this.tex } }, ...o });
    this.mats = { main: mk({}, { depthFunc: THREE.EqualDepth, depthWrite: false }), pre: mk({ PREPASS: 1 }, { colorWrite: false }), occ: mk({ PREPASS: 1 }, { colorWrite: false, side: THREE.DoubleSide }), glass: mk({ GLASS: 1 }, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }) };
  }
  /** add geometry; returns id. lo optional low detail version */
  add(hi, lo, o = {}) { const put = g => { const a = this.acc, k = a.p.length / 3, s = a.i.length; for (const q of 'pnumc') for (const v of g[q]) a[q].push(v); for (const v of g.i) a.i.push(v + k); return [s, g.i.length]; }; const b = hi.bounds(), c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], r = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2, H = put(hi), Lq = lo && lo.i.length < hi.i.length * 0.8 ? put(lo) : H; this.geos.push({ H, L: Lq, c, r, glass: !!o.glass }); return this.geos.length - 1; }
  /** several pieces sharing one vertex range: returns {full, pieces[]}; panes of glass must come last */
  addProp(pieces) {
    const a = this.acc, span = (list, lo) => { const r = []; for (const p of list) { const g = lo ? p.lo : p.hi, k = a.p.length / 3, s = a.i.length; for (const q of 'pnumc') for (const v of g[q]) a[q].push(v); for (const v of g.i) a.i.push(v + k); r.push([s, g.i.length]); } return r; };
    const H = span(pieces, false), L = span(pieces, true), bd = list => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of list) { const q = p.hi.bounds(); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], q[k]); b[k + 3] = Math.max(b[k + 3], q[k + 3]); } } return b; };
    const reg = (h, l, list, glass) => { const b = bd(list); this.geos.push({ H: h, L: l[1] ? l : h, c: [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], r: Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2, glass }); return this.geos.length - 1; };
    const body = pieces.filter(p => p.cls !== 'pane'), n = body.length, sum = q => [q[0][0], q.slice(0, n).reduce((s, v) => s + v[1], 0)], full = n ? reg(sum(H), sum(L), body, false) : -1;
    return { full, pieces: pieces.map((p, i) => n === 1 && i === 0 ? full : reg(H[i], L[i], [p], p.cls === 'pane')) };
  }
  finish() {
    const a = this.acc, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(a.n, v => Math.round(v * 127)), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(a.u), 2)); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(a.m), 4)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(a.c), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(a.i), 1)); this.acc = null;
    const mk = mat => { const m = new THREE.Mesh(g, mat); m.isBatchedMesh = true; m.frustumCulled = false; m._multiDrawStarts = new Int32Array(CAP); m._multiDrawCounts = new Int32Array(CAP); m._multiDrawCount = 0; m._multiDrawInstances = null; m._colorsTexture = null; m.colorTexture = null; const t = new THREE.DataTexture(new Uint32Array(128 * 128), 128, 128, THREE.RedIntegerFormat, THREE.UnsignedIntType); m._indirectTexture = t; m._matricesTexture = this.tex; return m; };
    this.mesh = mk(this.mats.main); this.occ = mk(this.mats.occ); this.glass = mk(this.mats.glass); return this;
  }
  alloc(geo) { const i = this.free.length ? this.free.pop() : this.top < CAP ? this.top++ : -1; if (i < 0) return -1; this.geo[i] = geo; this.flag[i] = 1; const o = i * TX * 4; this.d.fill(0, o, o + 20); this.d[o + 19] = 1; this.d[o + 12] = 11859124; return i; }
  release(i) { if (i < 0 || this.geo[i] < 0) return; this.geo[i] = -1; this.flag[i] = 0; this.free.push(i); }
  // affine from position, quaternion, scale
  set(i, px, py, pz, qx, qy, qz, qw, sx = 1, sy = 1, sz = 1) { const d = this.d, o = i * 20, x2 = qx + qx, y2 = qy + qy, z2 = qz + qz, xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2, wx = qw * x2, wy = qw * y2, wz = qw * z2; d[o] = (1 - yy - zz) * sx; d[o + 1] = (xy - wz) * sy; d[o + 2] = (xz + wy) * sz; d[o + 3] = px; d[o + 4] = (xy + wz) * sx; d[o + 5] = (1 - xx - zz) * sy; d[o + 6] = (yz - wx) * sz; d[o + 7] = py; d[o + 8] = (xz - wy) * sx; d[o + 9] = (yz + wx) * sy; d[o + 10] = (1 - xx - yy) * sz; d[o + 11] = pz; const g = this.geos[this.geo[i]], c = g.c, s = i * 4; this.sph[s] = d[o] * c[0] + d[o + 1] * c[1] + d[o + 2] * c[2] + px; this.sph[s + 1] = d[o + 4] * c[0] + d[o + 5] * c[1] + d[o + 6] * c[2] + py; this.sph[s + 2] = d[o + 8] * c[0] + d[o + 9] * c[1] + d[o + 10] * c[2] + pz; this.sph[s + 3] = g.r * Math.max(sx, sy, sz); this.rows[i >> 8] = 1; }
  data(i, k, v) { this.d[i * 20 + 12 + k] = v; this.rows[i >> 8] = 1; }   // 0 tint 1 burn 2 aux 3 glow 4 seed 5 heat 6 - 7 dust
  setData(i, tint, burn, aux, glow, seed, heat = 0, dust = 1) { const o = i * 20 + 12, d = this.d; d[o] = tint; d[o + 1] = burn; d[o + 2] = aux; d[o + 3] = glow; d[o + 4] = seed; d[o + 5] = heat; d[o + 7] = dust; this.rows[i >> 8] = 1; }
  upload() { const gl = this.gl; let b = false; const n = CAP / ROW; for (let r = 0; r < n; r++) if (this.rows[r]) { let e = r; while (e + 1 < n && this.rows[e + 1]) e++; if (!b) { bind(this.r, '2d', this.tex); resetUnpack(gl); b = true; } gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r, ROW * TX, e - r + 1, gl.RGBA, gl.FLOAT, this.d.subarray(r * ROW * 20, (e + 1) * ROW * 20)); for (let q = r; q <= e; q++) this.rows[q] = 0; r = e; } }
  /** planes: Float32Array(24); vis(x,z,r) -> bool; q: detail multiplier */
  cull(cx, cy, cz, planes, vis, q, occX, occZ, occR, occTop) {
    const A = this.mesh, O = this.occ, K = this.glass, sph = this.sph; let n = 0, m = 0, k = 0; const ia = A._indirectTexture.image.data, io = O._indirectTexture.image.data, ik = K._indirectTexture.image.data; let tris = 0;
    for (let i = 0; i < this.top; i++) {
      if (!this.flag[i]) continue; const s = i * 4, x = sph[s], y = sph[s + 1], z = sph[s + 2], r = sph[s + 3], dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz, g = this.geos[this.geo[i]];
      if (Math.abs(x - occX) < occR + r && Math.abs(z - occZ) < occR + r && y - r < occTop && !g.glass && r > 0.03) { O._multiDrawStarts[m] = g.L[0] * 4; O._multiDrawCounts[m] = g.L[1]; io[m++] = i; }
      if (r * r * 90000 * q < d2) continue; let out = false; for (let p = 0; p < 24; p += 4) if (planes[p] * x + planes[p + 1] * y + planes[p + 2] * z + planes[p + 3] < -r) { out = true; break; } if (out || !vis(x, z, r)) continue;
      if (g.glass) { K._multiDrawStarts[k] = g.H[0] * 4; K._multiDrawCounts[k] = g.H[1]; ik[k++] = i; continue; }
      const L = d2 > r * r * 190 * q && d2 > 6 ? g.L : g.H; A._multiDrawStarts[n] = L[0] * 4; A._multiDrawCounts[n] = L[1]; ia[n++] = i; tris += L[1] / 3;
    }
    A._multiDrawCount = n; O._multiDrawCount = m; K._multiDrawCount = k; A._indirectTexture.needsUpdate = O._indirectTexture.needsUpdate = K._indirectTexture.needsUpdate = true; A.visible = n > 0; O.visible = m > 0; K.visible = k > 0; this.stats = { n, tris };
  }
}
