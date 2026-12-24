import * as THREE from 'three';
import { type V3, type Q4, qslerp, qmul, qaxis, qrot, qirot, add, sub, sat, clamp, lerp, damp, norm } from '../core/math.ts';
import { P, REST, COM, type Build } from '../sim/anatomy.ts';
import { sculpt, bindOf, restOf, NB, B_JAW, B_SHL, B_SHR, B_ELL, B_ELR, B_HIL, B_HIR, B_KNL, B_KNR, JAW_PIVOT, type MeshData, type Sculpted } from './sculpt.ts';
import { type Wound } from '../sim/fighter.ts';

export const MAXCUT = 12;
export interface BodyPose { p: V3[]; q: Q4[]; jaw: number; lid: number; gaze: V3; breath: number; mus: Float32Array; sweat: number; pain: number }

const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17;}`;

/** Adds the light that bleeds through skin at the terminator. */
export function addSSS(s: { fragmentShader: string }) {
  const chunk = THREE.ShaderChunk.lights_physical_pars_fragment, line = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  if (!chunk.includes(line)) { console.warn('three changed: SSS patch skipped'); return; }
  s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', chunk.replace(line, 'float ndl = dot( geometryNormal, directLight.direction ); vec3 wrapD = max( ( ndl + vec3(.42,.16,.09) ) / vec3(1.42,1.16,1.09), 0. ); reflectedLight.directDiffuse += mix( vec3( dotNL ), wrapD * wrapD, uSss ) * directLight.color * BRDF_Lambert( material.diffuseColor );'));
}

export function skinMaterial(b: Build, kind: 'head' | 'body' | 'hands' | 'feet') {
  const L = b.look, m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .52, metalness: 0, clearcoat: 0, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(L.skin[0], L.skin[1] * .7, L.skin[2] * .6) });
  const u = { uSkin: { value: new THREE.Color().setRGB(...L.skin, THREE.SRGBColorSpace) }, uHair: { value: new THREE.Color().setRGB(...L.hair, THREE.SRGBColorSpace) }, uTape: { value: new THREE.Color().setRGB(...L.tape, THREE.SRGBColorSpace) }, uBeard: { value: L.beard }, uScalp: { value: L.hairStyle === 'bald' ? .22 : 1 }, uSweat: { value: 0 }, uSss: { value: 1 }, uBreath: { value: 0 }, uMus: { value: new Float32Array(24) }, uCut: { value: Array.from({ length: MAXCUT }, () => new THREE.Vector4(0, -9, 0, 0)) }, uCutD: { value: Array.from({ length: MAXCUT }, () => new THREE.Vector4(1, 0, 0, 0)) }, uRip: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -9, 0, 0)) }, uRipT: { value: new THREE.Vector3() }, uK: { value: b.height / 1.83 } };
  m.userData.u = u; const D = m as unknown as { defines: Record<string, unknown> }; D.defines = { ...D.defines, [kind.toUpperCase()]: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aRest; attribute vec2 aMus; attribute float aAO; attribute vec4 aDyn; uniform float uMus[24]; uniform float uBreath; uniform vec4 uRip[3]; uniform vec3 uRipT; varying vec3 vRest; varying vec4 vDyn; varying float vAO;`)
      .replace('#include <begin_vertex>', `vRest=aRest; vDyn=aDyn; vAO=aAO; float push=aDyn.y+uMus[int(aMus.x+.5)]*aMus.y;
if(abs(aRest.x)<1.) push+=uBreath*.006*smoothstep(1.16,1.30,aRest.y)*smoothstep(1.50,1.38,aRest.y)+uBreath*.004*smoothstep(1.02,1.1,aRest.y)*smoothstep(1.24,1.14,aRest.y)*step(0.,position.z);
for(int i=0;i<3;i++){float d=distance(aRest,uRip[i].xyz),t=uRipT[i]; if(d<.16&&t<.5){push+=uRip[i].w*exp(-t*9.)*cos(d*95.-t*85.)*exp(-d*d*220.)-uRip[i].w*1.6*exp(-t*16.)*exp(-d*d*900.);}}
vec3 transformed=position+normal*push;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${NOISE}
uniform vec3 uSkin,uHair,uTape; uniform float uBeard,uScalp,uSweat,uSss; uniform vec4 uCut[${MAXCUT}],uCutD[${MAXCUT}]; varying vec3 vRest; varying vec4 vDyn; varying float vAO; float gRough,gBump,gWet;`)
      .replace('#include <color_fragment>', `
vec3 r=vRest; if(abs(r.x)>5.) r.x-=sign(r.x)*10.; vec3 am=vec3(abs(r.x),r.yz);
float n1=fbm(r*42.),n2=fbm(r*170.+5.),n3=vn(r*620.); vec3 c=uSkin*mix(.86,1.12,n1)*mix(.95,1.05,n2); float dark=1.-dot(uSkin,vec3(.33)); vec3 flush=mix(vec3(1.16,.80,.76),vec3(1.12,.90,.88),smoothstep(.55,.85,dark));
gRough=.56-.06*n2; gBump=n3*.5+n2*.5; gWet=0.; float hairM=0.,lip=0.;
#ifdef HEAD
float fr=smoothstep(.0,.05,r.z); c=mix(c,c*flush,fr*(smoothstep(.022,.006,distance(am,vec3(0.,1.684,.115)))*.8+smoothstep(.035,.01,distance(am,vec3(.046,1.69,.07)))*.45)); c=mix(c,c*flush,smoothstep(.02,.008,abs(am.x-.082))*step(r.z,.02)*.6);
c*=mix(1.,.80,smoothstep(.02,.012,distance(am.xy*vec2(.8,1.),vec2(.026,1.7165)))*fr);
float up=1.6655-.17*am.x-.0016*smoothstep(.006,.0,am.x)+.0007*sin(am.x*400.),lo=1.6408+.42*am.x*am.x*22.; lip=smoothstep(.0285,.025,am.x)*smoothstep(up+.0014,up-.0008,r.y)*smoothstep(lo-.0012,lo+.0016,r.y)*step(.06,r.z);
vec3 lipC=mix(uSkin*vec3(.86,.52,.50),uSkin*vec3(.80,.60,.62),smoothstep(.55,.85,dark)); c=mix(c,lipC*mix(.9,1.08,vn(vec3(r.x*900.,r.y*120.,0.))),lip*.85); gRough=mix(gRough,.36,lip);
float cav=smoothstep(.026,.022,am.x)*smoothstep(.0062,.0036,abs(r.y-1.6535))*smoothstep(.0955,.0885,r.z)*step(.05,r.z); c=mix(c,vec3(.055,.008,.01),cav);
float bx=(am.x-.012)/.044,by=1.7405+.0062*sin(clamp(bx,0.,1.)*2.1)-.0045*smoothstep(.6,1.,bx); float brow=smoothstep(0.,.12,bx)*smoothstep(1.03,.8,bx)*smoothstep(.0052,.0022,abs(r.y-by)*(1.+.8*bx))*fr; brow*=.55+.6*vn(vec3(r.x*520.,r.y*260.+am.x*500.,0.)); c=mix(c,uHair*.8,clamp(brow,0.,.93));
float line=1.778-.35*max(0.,-r.z+.04)-.1*am.x+.01*cos(r.x*70.)+.006*(n2-.5); float side=smoothstep(.045,.0,r.z); float sc=max(smoothstep(line-.004,line+mix(.008,.036,side),r.y+(vn(r*820.)-.5)*.022*side),side*smoothstep(line-.062,line+.004,r.y)*smoothstep(.62,.38,vn(r*820.)-.45*smoothstep(line-.05,line,r.y)+.18)*step(abs(am.x-.08),.0)+side*smoothstep(line-.055,line+.004,r.y)*.75*smoothstep(.090,.074,am.x+.2*max(0.,1.725-r.y))); float strand=vn(vec3(r.x*420.,r.y*300.,r.z*110.)); c=mix(c,uHair*mix(.55,1.5,strand),sc*(uScalp>.5?.97:uScalp*.8+.15*strand)); hairM=sc*step(.5,uScalp);
float bm=smoothstep(1.672,1.655,r.y+.012*(n1-.5))*smoothstep(-.012,.02,r.z)*smoothstep(1.592,1.604,r.y); bm=max(bm,smoothstep(1.664,1.667,r.y)*smoothstep(1.6765,1.673,r.y)*smoothstep(.03,.024,am.x)*step(.07,r.z)); bm=max(bm,smoothstep(.02,.0,abs(r.z))*smoothstep(1.735,1.71,r.y)*smoothstep(1.655,1.67,r.y)*step(.06,am.x)*.8); bm*=1.-lip; float st=mix(smoothstep(.45,.75,vn(r*900.)),1.,smoothstep(.3,.8,uBeard)); c=mix(c,uHair*mix(.7,1.4,vn(vec3(r.x*600.,r.y*130.,r.z*600.))),bm*st*clamp(uBeard*1.25,0.,.95)); hairM=max(hairM,bm*step(.45,uBeard));
#endif
#ifdef BODY
if(abs(vRest.x)<5.){ if(r.y>.69&&r.y<1.03) discard; float np=distance(am,vec3(.088,1.357,.105)); if(r.z>0.){ c=mix(c,uSkin*vec3(.62,.44,.42),smoothstep(.0125,.0095,np)*.85);} c*=1.-.35*smoothstep(.011,.004,distance(r.xy,vec2(0.,1.092)))*step(0.,r.z); c=mix(c,c*flush,smoothstep(.05,.02,distance(am,vec3(.093,.517,.05)))*.5); }
else { c=mix(c,c*flush,smoothstep(.04,.015,distance(r.yz,vec2(1.155,-.045)))*.6); }
#endif
#ifdef HANDS
c=mix(c,c*flush,smoothstep(.835,.812,r.y)*.7);
#endif
#ifdef FEET
c=mix(c,c*flush,smoothstep(.12,.17,r.z)*.5); c*=mix(.72,1.,smoothstep(.0,.018,r.y+.01*n1));
#endif
float tp=0.;
#if defined(HANDS) || defined(BODY)
if(abs(vRest.x)>5.){ float ang=atan(r.z+.004,abs(r.x)-.187),w=r.y*150.+ang*.8; tp=smoothstep(.8445,.8465,r.y+.0016*sin(ang*3.)+.002*(n2-.5))*smoothstep(.978,.975,r.y+.003*sin(ang*2.)); float seam=smoothstep(.0,.13,abs(fract(w)-.5)); c=mix(c,uTape*mix(.72,1.05,seam)*mix(.85,1.05,n2)*(.93+.1*sin(r.y*5200.)*sin(ang*170.)),tp); gRough=mix(gRough,.93,tp); gBump=mix(gBump,seam*1.5+n3*.6,tp); }
#endif
// --- trauma
float bru=vDyn.z*mix(.55,1.2,n1),red=vDyn.w*mix(.6,1.15,n2); c=mix(c,c*vec3(1.02,.50,.46)+vec3(.045,.0,.0),clamp(red,0.,1.)*(1.-tp)*.85); vec3 bc=mix(vec3(.62,.30,.36),vec3(.34,.20,.36),smoothstep(.35,.95,bru+.25*(n1-.5))); c=mix(c,c*bc+vec3(.012,.0,.008),clamp(bru,0.,1.)*(1.-tp)); gRough-=.1*clamp(red+vDyn.y*60.,0.,1.);
float scr=clamp(red,0.,1.)*smoothstep(.56,.74,vn(vec3(r.x*150.,r.y*340.,r.z*150.)))*smoothstep(.45,.9,vDyn.w); c=mix(c,vec3(.24,.03,.025),scr*.75*(1.-tp));
float cut=0.; for(int i=0;i<${MAXCUT};i++){ float sv=uCutD[i].w; if(sv<=0.) continue; vec3 d=vRest-uCut[i].xyz; float l=uCut[i].w; if(dot(d,d)>l*l*5.) continue; float a=dot(d,uCutD[i].xyz); vec3 q=d-uCutD[i].xyz*a; float s=a/l, wd=(.0009+.0021*sv)*max(0.,1.-s*s)*(.55+.9*vn(vRest*700.)); float e=length(q)+.0011*(vn(vec3(a*620.,float(i),2.))-.5); cut=max(cut,smoothstep(wd+.0007,wd*.55,e)*step(abs(s),1.)); c=mix(c,c*vec3(.95,.38,.36),smoothstep(.011,.001,e)*smoothstep(1.35,.7,abs(s))*.75*sv); } c=mix(c,vec3(.10,.004,.006),cut); gRough=mix(gRough,.2,cut);
float bl=smoothstep(.20,.46,vDyn.x+(vn(r*vec3(330.,120.,330.))-.5)*.30+(n2-.5)*.16); vec3 bCol=mix(vec3(.30,.012,.014),vec3(.115,.002,.004),smoothstep(.35,1.1,vDyn.x)); c=mix(c,bCol,bl*mix(.93,.8,tp)); gRough=mix(gRough,mix(.17,.7,tp),bl); gWet=bl;
float dr=smoothstep(.76,.86,vn(r*vec3(560.,430.,560.)))*uSweat*(1.-hairM)*(1.-tp); gRough=mix(gRough,.30,uSweat*.62*(1.-tp)*(1.-hairM*.7)); gRough=mix(gRough,.08,dr*.8); gBump+=dr*.8; if(hairM>0.) gRough=mix(gRough,.62,hairM);
c*=mix(.42,1.,vAO); diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.06,1.);')
      .replace('#include <normal_fragment_maps>', `{ vec2 dh=vec2(dFdx(gBump),dFdy(gBump))*.00055*(1.-.6*gWet); vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx); float det=dot(sx,R1)*faceDirection; vec3 g=sign(det)*(dh.x*R1+dh.y*R2); normal=normalize(abs(det)*normal+g*smoothstep(3.5,.6,length(vViewPosition)*.55)); }`)
      .replace('#include <aomap_fragment>', 'float ao_=mix(.35,1.,vAO); reflectedLight.indirectDiffuse*=ao_; reflectedLight.indirectSpecular*=ao_*ao_;');
    addSSS(s);
  };
  m.customProgramCacheKey = () => 'skin-' + kind; return m;
}

function clothMaterial(b: Build) {
  const L = b.look, m = new THREE.MeshStandardMaterial({ roughness: .86, side: THREE.DoubleSide }), u = { uA: { value: new THREE.Color().setRGB(...L.shorts, THREE.SRGBColorSpace) }, uB: { value: new THREE.Color().setRGB(...L.trim, THREE.SRGBColorSpace) }, uFlap: { value: new THREE.Vector4(0, 0, 0, 0) } }; m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute float aAO; attribute vec4 aDyn; uniform vec4 uFlap; varying vec3 vRest; varying float vAO; varying float vBl;').replace('#include <begin_vertex>', 'vRest=aRest; vAO=aAO; vBl=aDyn.x; float hm=smoothstep(.98,.70,aRest.y); vec3 transformed=position+uFlap.xyz*hm*hm+normal*hm*uFlap.w*sin(aRest.x*60.+aRest.y*40.+uFlap.w*300.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform vec3 uA,uB; varying vec3 vRest; varying float vAO; varying float vBl; float gR;`)
      .replace('#include <color_fragment>', `vec3 r=vRest; float n=fbm(r*60.),wv=sin(r.x*2600.)*sin(r.y*2600.); vec3 c=uA*mix(.8,1.15,n)*(1.+.05*wv); float band=smoothstep(1.012,1.014,r.y); float hem=smoothstep(.707,.705,r.y); float sx=abs(atan(r.z+.005,abs(r.x)-.02)); float stripe=smoothstep(.17,.155,sx); c=mix(c,uB*mix(.85,1.1,n),max(max(band*(.85+.15*sin(r.x*900.+r.z*900.)),hem),stripe)); if(r.y<.6845) c*=.05; float bl=smoothstep(.2,.5,vBl+(n-.5)*.4); c=mix(c,c*vec3(.35,.06,.06)+vec3(.05,0.,0.),bl); gR=mix(.86,.5,bl); diffuseColor.rgb=c*mix(.4,1.,vAO);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;');
  }; m.customProgramCacheKey = () => 'cloth'; return m;
}

function eyeTexture(b: Build) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, col = b.look.eyes; g.fillStyle = '#bdb0a6'; g.fillRect(0, 0, 256, 256); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = 'rgba(170,50,40,.28)'; for (let i = 0; i < 46; i++) { let a = R() * 6.28, r = 120; g.lineWidth = .4 + R() * .8; g.beginPath(); g.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); while (r > 62 + R() * 30) { r -= 7; a += (R() - .5) * .16; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); }
  const rgb = (k: number) => `rgb(${col.map(v => Math.min(255, v * 255 * k) | 0).join()})`, gr = g.createRadialGradient(128, 128, 10, 128, 128, 52); gr.addColorStop(0, rgb(1.7)); gr.addColorStop(.6, rgb(1)); gr.addColorStop(.93, rgb(.35)); gr.addColorStop(1, 'rgba(30,20,18,.2)'); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 51, 0, 6.3); g.fill();
  for (let i = 0; i < 90; i++) { const a = R() * 6.28; g.strokeStyle = `rgba(${R() > .5 ? '255,240,210' : '0,0,0'},.13)`; g.lineWidth = 1; g.beginPath(); g.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); g.lineTo(128 + Math.cos(a) * 47, 128 + Math.sin(a) * 47); g.stroke(); } g.fillStyle = '#050303'; g.beginPath(); g.arc(128, 128, 20, 0, 6.3); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Sphere whose +Z cap maps a planar texture, so the iris stays round. */
function eyeGeo(r: number) { const g = new THREE.SphereGeometry(r, 28, 20), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, a = Math.acos(clamp(z, -1, 1)) / 1.75, l = Math.hypot(x, y) || 1; uv.setXY(i, .5 + x / l * a * .5, .5 + y / l * a * .5); } return g; }

interface Part { mesh: THREE.SkinnedMesh; data: MeshData; dyn: THREE.BufferAttribute; nrm: THREE.BufferAttribute; adjO: Uint32Array; adj: Uint32Array; u: Record<string, { value: any }>; kind: string; base: Float32Array; swell: Float32Array; tgt: Float32Array; wet: Set<number> }
const cache = new Map<string, Sculpted>();
export const haveBody = (b: Build) => cache.has(b.name), storeBody = (b: Build, s: Sculpted) => { cache.set(b.name, s); };
export function prepareBody(b: Build, onProgress?: (f: number) => void) { let s = cache.get(b.name); if (!s) cache.set(b.name, s = sculpt(b, onProgress)); return s; }

export class BodyView {
  group = new THREE.Group(); parts: Part[] = []; bones: THREE.Bone[] = []; skel: THREE.Skeleton; k: number; eyes: THREE.Mesh[] = []; lids: [THREE.Mesh, THREE.Mesh][] = []; guard: THREE.Mesh; cloth!: THREE.MeshStandardMaterial;
  private lidSwell = [0, 0]; private flap: V3 = [0, 0, 0]; private flapV: V3 = [0, 0, 0]; private lastPel: V3 | null = null; private known = 0; private rip = 0; private tm = new THREE.Matrix4(); private wounds: Wound[] = []; private headM = new THREE.Matrix4(); private shortsMesh!: THREE.SkinnedMesh; bleedAt: { part: Part; v: number; rate: number; w: Wound }[] = [];
  constructor(public build: Build) {
    const S = prepareBody(build); this.k = build.height / 1.83; for (let i = 0; i < NB; i++) { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; this.bones.push(b); }
    const inv = this.bones.map((_, i) => { const t = bindOf(i), c = i < 17 ? COM[i] : pivotOf(i); // bind -> neutral -> bone local (in metres, scaled)
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...t.pivot), new THREE.Quaternion(...t.q), new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-t.pivot[0], -t.pivot[1], -t.pivot[2])).invert(); return new THREE.Matrix4().makeScale(this.k, this.k, this.k).multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2])).multiply(m); });
    this.skel = new THREE.Skeleton(this.bones, inv);
    for (const kind of ['head', 'body', 'hands', 'feet', 'shorts'] as const) {
      const d = S[kind], g = new THREE.BufferGeometry(), dyn = new THREE.BufferAttribute(new Float32Array(d.ao.length * 4), 4), nrm = new THREE.BufferAttribute(d.nrm.slice(), 3); dyn.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', nrm); g.setAttribute('aRest', new THREE.BufferAttribute(d.rest, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(d.skinI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(d.skinW, 4)); g.setAttribute('aMus', new THREE.BufferAttribute(d.mus, 2)); g.setAttribute('aAO', new THREE.BufferAttribute(d.ao, 1)); g.setAttribute('aDyn', dyn); g.setIndex(new THREE.BufferAttribute(d.idx, 1));
      const mat = kind === 'shorts' ? (this.cloth = clothMaterial(build)) : skinMaterial(build, kind), mesh = new THREE.SkinnedMesh(g, mat); mesh.bind(this.skel, new THREE.Matrix4()); mesh.bindMode = THREE.DetachedBindMode; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh);
      const n = d.ao.length, cnt = new Uint32Array(n + 1); for (const i of d.idx) cnt[i + 1] += 2; for (let i = 0; i < n; i++) cnt[i + 1] += cnt[i]; const adj = new Uint32Array(cnt[n]), f = cnt.slice(); for (let i = 0; i < d.idx.length; i += 3) for (let j = 0; j < 3; j++) { const v = d.idx[i + j]; adj[f[v]++] = d.idx[i + (j + 1) % 3]; adj[f[v]++] = d.idx[i + (j + 2) % 3]; }
      this.parts.push({ mesh, data: d, dyn, nrm, adjO: cnt, adj, u: mat.userData.u, kind, base: d.nrm, swell: new Float32Array(n), tgt: new Float32Array(n), wet: new Set() }); if (kind === 'shorts') this.shortsMesh = mesh;
    }
    const tex = eyeTexture(build), em = new THREE.MeshPhysicalMaterial({ map: tex, roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }), lidC = new THREE.Color().setRGB(...build.look.skin, THREE.SRGBColorSpace).multiplyScalar(.74), lm = new THREE.MeshStandardMaterial({ color: lidC, roughness: .5, side: THREE.DoubleSide });
    for (const _ of [0, 1]) { const e = new THREE.Mesh(eyeGeo(.0123), em); e.matrixAutoUpdate = false; e.frustumCulled = false; const mk = () => { const l = new THREE.Mesh(new THREE.SphereGeometry(.0136, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2), lm); l.matrixAutoUpdate = false; l.castShadow = false; l.receiveShadow = true; l.frustumCulled = false; return l; }; const u = mk(), d = mk(); this.eyes.push(e); this.lids.push([u, d]); this.group.add(e, u, d); }
    const arc = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -.7, -.35, 0, .35, .7, 1].map(t => new THREE.Vector3(t * .0205, 0, -.019 * t * t))), 18, .0042, 7); arc.scale(1, 1.15, 1); this.guard = new THREE.Mesh(arc, new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...build.look.trim, THREE.SRGBColorSpace), roughness: .3, clearcoat: .6 })); this.guard.matrixAutoUpdate = false; this.guard.frustumCulled = false; this.group.add(this.guard);
  }

  /** Poses the skin from physics transforms. */
  update(s: BodyPose, dt: number) {
    const set = (i: number, p: V3, q: Q4) => { this.bones[i].matrixWorld.compose(V.set(p[0], p[1], p[2]), Q.set(q[0], q[1], q[2], q[3]), ONE); }, k = this.k;
    for (let i = 0; i < 17; i++) set(i, s.p[i], s.q[i]); const at = (b: number, r: V3): V3 => add(s.p[b], qrot(s.q[b], [(r[0] - COM[b][0]) * k, (r[1] - COM[b][1]) * k, (r[2] - COM[b][2]) * k])), mir = (v: V3): V3 => [-v[0], v[1], v[2]];
    const mid = (bone: number, a: number, b: number, r: V3) => set(bone, at(b, r), qslerp(s.q[a], s.q[b], .5));
    mid(B_SHL, 2, 5, REST.shoulder); mid(B_SHR, 2, 8, mir(REST.shoulder)); mid(B_ELL, 5, 6, REST.elbow); mid(B_ELR, 8, 9, mir(REST.elbow)); mid(B_HIL, 0, 11, REST.hip); mid(B_HIR, 0, 14, mir(REST.hip)); mid(B_KNL, 11, 12, REST.knee); mid(B_KNR, 14, 15, mir(REST.knee));
    const hq = s.q[4]; set(B_JAW, at(4, JAW_PIVOT), qmul(hq, qaxis([1, 0, 0], -.012 + s.jaw * .3))); this.skel.update();
    // eyes, lids, gum shield
    const hm = this.headM.compose(V.set(...s.p[4]), Q.set(...hq), ONE.clone().multiplyScalar(k)).multiply(this.tm.makeTranslation(-COM[4][0], -COM[4][1], -COM[4][2])), g = s.gaze, gy = clamp(Math.atan2(g[0], g[2]), -.55, .55), gp = clamp(-Math.asin(clamp(g[1], -1, 1)), -.4, .4);
    for (const i of [0, 1]) { const x = i ? -1 : 1, c = [x * .0315, 1.72, .0788], sw = this.lidSwell[i], close = Math.max(s.lid, sat(sw * 1.15)), up = lerp(.15, -.2, close), lo = lerp(.17, .2, close); const T = (m: THREE.Mesh, ry: number, rx: number, sc: number, z = 0) => { m.matrix.copy(hm).multiply(this.tm.compose(V.set(c[0], c[1], c[2] + z), Q.setFromEuler(E.set(rx, ry, 0, 'YXZ')), V2.setScalar(sc))); m.matrixWorldNeedsUpdate = true; }; T(this.eyes[i], gy - x * .02, gp, 1); T(this.lids[i][0], x * .16, -up + gp * .5 * (1 - close), 1 + .16 * sw, .001 * sw); T(this.lids[i][1], x * .16, Math.PI + lo, 1 + .2 * sw, .001 * sw); }
    this.guard.matrix.copy(hm).multiply(this.tm.makeTranslation(0, 1.6575, .0865)); this.guard.matrixWorldNeedsUpdate = true;
    // muscles, breath, sweat, flesh ripple
    for (const p of this.parts) if (p.u.uMus) { for (let i = 0; i < 24; i++) p.u.uMus.value[i] = damp(p.u.uMus.value[i], s.mus[i] ?? 0, 16, dt); p.u.uBreath.value = s.breath; p.u.uSweat.value = s.sweat; const t = p.u.uRipT.value as THREE.Vector3; t.x += dt; t.y += dt; t.z += dt; }
    if (this.lastPel && dt > 0) { const v = sub(s.p[0], this.lastPel).map(x => x / dt) as V3, a = qirot(s.q[0], v); for (let i = 0; i < 3; i++) { this.flapV[i] += (-a[i] * .55 - this.flap[i] * 160 - this.flapV[i] * 11) * Math.min(dt, .03); this.flap[i] = clamp(this.flap[i] + this.flapV[i] * Math.min(dt, .03), -.03, .03); } (this.cloth.userData.u.uFlap.value as THREE.Vector4).set(this.flap[0], this.flap[1] * .4, this.flap[2], Math.hypot(...this.flapV) * .006); } this.lastPel = [...s.p[0]] as V3;
  }
  /** Sends a damped wave through the flesh where a strike landed. */
  ripple(part: number, local: V3, amp: number) { const r = restOf(part, local, this.k); for (const p of this.parts) if (p.u.uRip) { (p.u.uRip.value[this.rip] as THREE.Vector4).set(r[0], r[1], r[2], amp); (p.u.uRipT.value as THREE.Vector3).setComponent(this.rip, 0); } this.rip = (this.rip + 1) % 3; }

  // ------------------------------------------------------------------ trauma on the skin
  private partFor(part: number) { return part === 4 || part === 3 ? this.parts[0] : part === 7 || part === 10 ? this.parts[2] : part === 13 || part === 16 ? this.parts[3] : this.parts[1]; }
  private near = new WeakMap<Wound, { best: number; size: number; idx: Uint32Array; d2: Float32Array }>();
  /** Skin around a wound. Searched once per wound, then reused while it ages. */
  private reach(p: Part, w: Wound) {
    const r = restOf(w.part, w.p, this.k), R = p.data.rest, size = w.size * 1.25, m = (size * 1.12) ** 2 * 2.2; let best = -1, bd = 1e9; for (let i = 0; i < R.length; i += 3) { const d = (R[i] - r[0]) ** 2 + (R[i + 1] - r[1]) ** 2 + (R[i + 2] - r[2]) ** 2; if (d < bd) { bd = d; best = i; } }
    const idx: number[] = [], d2: number[] = []; if (best >= 0 && w.kind !== 'cut') for (let i = 0; i < R.length; i += 3) { const dx = R[i] - R[best]; if (dx > .14 || dx < -.14) continue; const d = dx * dx + (R[i + 1] - R[best + 1]) ** 2 + (R[i + 2] - R[best + 2]) ** 2; if (d < m) { idx.push(i / 3); d2.push(d); } } return { best, size, idx: Uint32Array.from(idx), d2: Float32Array.from(d2) };
  }
  /** Rebuilds bruising, swelling and cuts from the fighter's wound list. `age` lets bruises darken over time. */
  setWounds(list: Wound[], now: number) {
    this.wounds = list; const cuts = new Map<Part, number>(); this.bleedAt.length = 0; let el = 0, er = 0; const touched = new Set<Part>();
    for (const p of this.parts) if (p.kind !== 'shorts') { const a = p.dyn.array as Float32Array; for (let i = 0; i < p.tgt.length; i++) { a[i * 4 + 2] = 0; a[i * 4 + 3] = 0; } p.tgt.fill(0); if (p.u.uCutD) for (const c of p.u.uCutD.value) c.w = 0; }
    for (const w of list) {
      const p = this.partFor(w.part), R = p.data.rest, a = p.dyn.array as Float32Array; touched.add(p); let near = this.near.get(w); if (!near || near.size < w.size) this.near.set(w, near = this.reach(p, w)); const best = near.best; if (best < 0) continue; const c: V3 = [R[best], R[best + 1], R[best + 2]], n: V3 = [p.base[best], p.base[best + 1], p.base[best + 2]];
      const age = now - w.at, dark = sat(age / 14), head = w.part === 4;
      if (w.kind !== 'cut') { const rad = w.size * (w.kind === 'scrape' ? .75 : 1.12), eye = /eye/.test(w.region), sw = w.kind === 'bruise' ? w.sev * (head ? (eye ? .0105 : /cheek|jaw|mouth/.test(w.region) ? .0085 : .006) : .0045) * sat(.25 + age / 9) : 0; if (eye) { const s = w.sev * sat(.2 + age / 9); if (w.region === 'eyeL') el = Math.max(el, s); else er = Math.max(er, s); }
        for (let q = 0; q < near.idx.length; q++) { const d2 = near.d2[q]; if (d2 > rad * rad * 2.2) continue; const j = near.idx[q], e = Math.exp(-d2 / (rad * rad) * 2.4); if (w.kind === 'bruise') { a[j * 4 + 2] = Math.min(1, a[j * 4 + 2] + e * w.sev * (.18 + .95 * dark)); a[j * 4 + 3] = Math.min(1, a[j * 4 + 3] + e * w.sev * 1.25 * (1 - .65 * dark)); p.tgt[j] = Math.min(.013, p.tgt[j] + Math.exp(-d2 / (rad * rad) * 3.4) * sw); } else a[j * 4 + 3] = Math.min(1, a[j * 4 + 3] + e * w.sev * 1.5); } }
      else { const i = cuts.get(p) ?? 0; if (i < MAXCUT) { cuts.set(p, i + 1); const d = norm(sub(w.dir, [n[0] * dotv(w.dir, n), n[1] * dotv(w.dir, n), n[2] * dotv(w.dir, n)]), [1, 0, 0]); (p.u.uCut.value[i] as THREE.Vector4).set(c[0], c[1], c[2], w.size); (p.u.uCutD.value[i] as THREE.Vector4).set(d[0], d[1], d[2], w.sev); } if (w.bleed > .02) this.bleedAt.push({ part: p, v: best / 3, rate: w.bleed, w }); }
      if (w.region === 'nose' && w.bleed > .02 && w.kind === 'cut') { /* nostrils */ let b2 = 1e9, bi = 0; for (let i = 0; i < R.length; i += 3) { const d = (R[i] - .006) ** 2 + (R[i + 1] - 1.6745) ** 2 + (R[i + 2] - .113) ** 2; if (d < b2) { b2 = d; bi = i / 3; } } this.bleedAt.push({ part: p, v: bi, rate: w.bleed, w }); }
    }
    this.lidSwell = [sat(el * 1.35 - .15), sat(er * 1.35 - .15)]; for (const p of this.parts) p.dyn.needsUpdate = true; this.known = list.length;
  }
  /** Flat blood stain, for spray that lands on somebody. */
  stain(part: number, local: V3, rad: number, amt: number) { const p = this.partFor(part), r = restOf(part, local, this.k), R = p.data.rest, a = p.dyn.array as Float32Array; for (let i = 0; i < R.length; i += 3) { const d = Math.hypot(R[i] - r[0], R[i + 1] - r[1], R[i + 2] - r[2]); if (d < rad) { a[i / 3 * 4] = Math.min(1.1, a[i / 3 * 4] + amt * (1 - d / rad)); if (a[i / 3 * 4] > .3) p.wet.add(i / 3); } } p.dyn.needsUpdate = true; }
  /** Bleeding: sources well up, blood creeps downhill over the actual skin mesh and leaves a film behind. */
  bleed(dt: number, q: Q4[], drip: (p: V3, bone: number) => void) {
    for (const s of this.bleedAt) { if (s.w.bleed <= 0) continue; const a = s.part.dyn.array as Float32Array; a[s.v * 4] = Math.min(1.7, a[s.v * 4] + s.rate * dt * 5.5); s.part.wet.add(s.v); }
    for (const p of this.parts) {
      // ease swelling in and refresh the shading normals around it
      let moved = false; const a = p.dyn.array as Float32Array; if (p.kind !== 'shorts') { for (let i = 0; i < p.tgt.length; i++) { const d = p.tgt[i] - p.swell[i]; if (Math.abs(d) > 1e-5) { p.swell[i] += d * Math.min(1, dt * 1.6); a[i * 4 + 1] = p.swell[i]; moved = true; } } if (moved) this.renormal(p); }
      if (!p.wet.size && !moved) continue; const R = p.data, add: [number, number][] = [];
      for (const v of p.wet) { const b = a[v * 4]; if (b < .46) { p.wet.delete(v); continue; } const g = qirot(q[R.part[v]] ?? q[4], [0, -1, 0]), t = bindOf(R.part[v]).q, gb = qrot(t, g); let bi = -1, bd = .15; for (let e = p.adjO[v]; e < p.adjO[v + 1]; e++) { const w = p.adj[e], x = R.pos[w * 3] - R.pos[v * 3], y = R.pos[w * 3 + 1] - R.pos[v * 3 + 1], z = R.pos[w * 3 + 2] - R.pos[v * 3 + 2], l = Math.hypot(x, y, z) || 1, d = (x * gb[0] + y * gb[1] + z * gb[2]) / l + (a[w * 4] > .3 ? .22 : 0) + .16 * (hash1(w) - .5); if (d > bd) { bd = d; bi = w; } }
        const flow = Math.min(b - .44, dt * 7 * (b - .36)); a[v * 4] -= flow; if (bi >= 0) add.push([bi, flow * .965]); else if (flow > .012 && Math.random() < dt * 3) drip([R.pos[v * 3], R.pos[v * 3 + 1], R.pos[v * 3 + 2]], R.part[v]); }
      for (const [w, f] of add) { a[w * 4] = Math.min(1.7, a[w * 4] + f); p.wet.add(w); } p.dyn.needsUpdate = true;
    }
  }
  private renormal(p: Part) {
    const R = p.data, n = p.nrm.array as Float32Array, s = p.swell; for (let v = 0; v < s.length; v++) { if (s[v] < 2e-5 && p.tgt[v] < 2e-5) continue; const x = p.base[v * 3], y = p.base[v * 3 + 1], z = p.base[v * 3 + 2]; let gx = 0, gy = 0, gz = 0, w = 0; for (let e = p.adjO[v]; e < p.adjO[v + 1]; e++) { const u = p.adj[e], dx = R.pos[u * 3] - R.pos[v * 3], dy = R.pos[u * 3 + 1] - R.pos[v * 3 + 1], dz = R.pos[u * 3 + 2] - R.pos[v * 3 + 2], l2 = dx * dx + dy * dy + dz * dz + 1e-12, d = (s[u] - s[v]) / l2; gx += dx * d; gy += dy * d; gz += dz * d; w++; } w = 2 / (w || 1); const a = x - gx * w, b = y - gy * w, c = z - gz * w, l = Math.hypot(a, b, c) || 1; n[v * 3] = a / l; n[v * 3 + 1] = b / l; n[v * 3 + 2] = c / l; } p.nrm.needsUpdate = true;
  }
  /** World position of a skin vertex (rigid approximation), for drips. */
  worldOf(bind: V3, bone: number): V3 { V.set(...bind).applyMatrix4(this.skel.boneInverses[bone]).applyMatrix4(this.bones[bone].matrixWorld); return [V.x, V.y, V.z]; }
  dispose() { this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.skel.dispose(); }
}
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
const dotv = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hash1 = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
function pivotOf(b: number): V3 { const m = (v: V3): V3 => [-v[0], v[1], v[2]]; switch (b) { case B_JAW: return JAW_PIVOT; case B_SHL: return REST.shoulder; case B_SHR: return m(REST.shoulder); case B_ELL: return REST.elbow; case B_ELR: return m(REST.elbow); case B_HIL: return REST.hip; case B_HIR: return m(REST.hip); case B_KNL: return REST.knee; case B_KNR: return m(REST.knee); } return [0, 0, 0]; }
void P;
