// Streaming quadtree terrain on the survey grid, one ground material for fields, verges, ditches and roads.
import { T } from './gl.js';
import { mat } from './light.js';
import { SEC, QTR, PERIOD, fromUV, groundHeight, roadType, fieldType, land } from './land.js';
import { hash2, mod } from './util.js';

const V = x => ({ value: x });
export const GROUND_FRAG = /* glsl */`
uniform highp sampler2DArray tG, tGN; uniform highp sampler2D tFieldT, tRoadT, tTrack, tWet; uniform highp sampler3D tNoise; uniform float uRed, uRain; uniform vec4 uWorldMap; uniform vec2 uWindV; 
varying vec4 vSec; float gRough; vec2 gBump; float gSpec; vec2 gdx, gdy; float gFar;
#ifdef PATCH
varying vec4 vPatch;
#endif
vec3 lay(int l, float s, inout vec3 nr){ float k = 1./s; vec3 uv = vec3(vWP.xz*k, float(l)); nr = textureGrad(tGN, uv, gdx*k, gdy*k).rgb; return textureGrad(tG, uv, gdx*k, gdy*k).rgb; }
vec3 lay2(int l, float s, inout vec3 nr){ vec3 a = lay(l,s,nr); float k = 1./(s*4.7); vec3 b = textureGrad(tG, vec3(vWP.zx*k+.37, float(l)), gdy.yx*k, gdx.yx*k).rgb; return a*mix(vec3(1.), b/max(vec3(dot(b,vec3(.3333))),.04), .5)*(.6+.4*smoothstep(.0,.5,dot(b,vec3(.6)))); }
float sq(float x){ return x*x; }
float nz(vec2 p){ return textureLod(tNoise, vec3(p,.5), 0.).w; }
float line(float d, float w){ float f = fwidth(d)*.7+.004; return smoothstep(w+f, w-f, abs(d)); }
float ripple(vec2 p, float t){ vec2 c = floor(p); vec2 f = fract(p)-.5; float h = fract(sin(dot(c,vec2(127.1,311.7)))*43758.5453); float a = fract(t+h); vec2 o = (vec2(fract(h*17.3),fract(h*41.7))-.5)*.5; float d = length(f-o); return sin((d-a*.45)*60.)*smoothstep(.07,.0,abs(d-a*.45))*(1.-a); }
vec3 ground(){
  gdx = dFdx(vWP.xz); gdy = dFdy(vWP.xz); vec2 w = vWP.xz; float px = max(length(gdx),length(gdy)); gFar = smoothstep(.02,.5,px); gSpec = 1.;
  vec2 cell = vSec.zw+floor(vSec.xy/1600.), f = mod(vSec.xy,1600.), L = floor(f/1600.+.5), dl = f-L*1600.; vec2 ad = abs(dl);
  int tn = int(texelFetch(tRoadT, ivec2(int(mod(cell.x+L.x,128.)),0),0).r*255.+.5), te = int(texelFetch(tRoadT, ivec2(int(mod(cell.y+L.y,128.)),1),0).r*255.+.5);
  vec2 q = cell*2.+floor(f/800.); vec4 ft = texelFetch(tFieldT, ivec2(mod(q,256.)),0); int F = int(ft.r*255.+.5); vec2 fq = mod(f,800.);
  float n1 = nz(w/310.), n2 = nz(w/71.+.3), n3 = nz(w/19.+.7); vec3 n4 = textureLod(tNoise, vec3(w/900.,.2),0.).xyw; vec3 nr = vec3(.5,.5,.9), nb; vec3 col; float rough = .95, bump = 1.; 
  vec3 soilT = mix(vec3(1.05,1.,.95), vec3(1.75,.95,.62), uRed); float wide = n1*.6+n2*.4;
  float row = ft.b>.5? f.x : f.y; float gust = smoothstep(.42,.66,nz((w-uWindV*uTime*1.3)/95.)*.65+nz((w-uWindV*uTime*2.1)/37.)*.35);
  int gt = F; 
#ifdef PATCH
  gt = 20+int(vPatch.z+.5);
#endif
  float verge = 0.; bool isRoad = false; float wetHold = .5; float rut = 0.;
  // ------------ land cover
  if(gt==2 || gt==8){ vec3 g = lay2(2,2.6,nr); vec3 d = lay(3,3.1,nb); float m = smoothstep(.36,.62,wide+.18*(n3-.5)+ft.g*.25-.12)*(gt==8? .35:1.); col = mix(g*vec3(.78,.95,.6), d*vec3(.86,.74,.5), m); nr = mix(nr,nb,m); }
  else if(gt==3 || gt==4){ col = lay2(4,2.7,nr)*soilT*1.55; vec3 r2 = lay(5,2.9,nb)*vec3(1.,.93,.88); col = mix(col, r2, uRed*.75); float fr = sin(row*6.2831853/.76); float a = 1.-smoothstep(.08,.3,px); col *= 1.+.20*fr*a; col *= .82+.4*wide; 
    if(gt==4){ float rw = smoothstep(.15,.75,fr); vec3 gr = vec3(.055,.115,.022)*(.8+.5*n3); col = mix(col, gr, mix(.62*(.8+.4*n1), rw*.75, a)); } }
  else if(gt==0||gt==7||gt==5){ vec3 g = lay(2,2.1,nr); float lum = dot(g,vec3(.333)); vec3 a = gt==5? vec3(.085,.14,.035) : mix(vec3(.10,.165,.045), vec3(.21,.21,.075), smoothstep(.4,.75,wide+ft.g*.3-.1)); col = a*(.62+lum*1.6)*(.82+.36*n2); col *= .84+.34*gust; float dr = smoothstep(.12,.0,px); col *= 1.-.12*dr*smoothstep(.3,.9,sin(row*6.2831853/.3)); float tr = min(abs(mod(row,24.)-.9),abs(mod(row,24.)-2.9)); col *= 1.-.30*smoothstep(.55,.2,tr)*(1.-smoothstep(.2,1.4,px));
    if(gt==7){ vec2 pc = fq-400.; float rr = length(pc); vec3 d = lay(3,3.1,nb)*vec3(.62,.58,.40); float o = smoothstep(386.,390.,rr); col = mix(col*(.92+.12*sin(rr*.1155)), d, o); } }
  else if(gt==1){ vec3 g = lay(3,2.3,nr); float lum = dot(g,vec3(.333)); col = mix(vec3(.46,.315,.125), vec3(.36,.265,.12), n2)*(.55+.85*lum)*(.86+.3*n1); col = mix(col, vec3(.22,.21,.075), smoothstep(.62,.8,n4.z+ft.g*.1)*.6); col *= .85+.32*gust; float tr = min(abs(mod(row,24.)-.9),abs(mod(row,24.)-2.9)); col *= 1.-.32*smoothstep(.5,.2,tr)*(1.-smoothstep(.2,1.4,px)); }
  else if(gt==6){ vec3 g = lay(2,2.1,nr); col = mix(vec3(.62,.50,.03),vec3(.14,.20,.03), .22+.35*smoothstep(.5,.75,n3))*(.7+.45*n2)*(.88+.24*gust); }
#ifdef PATCH
  else if(gt==20){ col = lay2(1,2.2,nr)*mix(vec3(.60,.545,.46),vec3(.52,.36,.25),uRed); wetHold = .8; }
  else if(gt==21){ col = lay(0,3.2,nr)*.62; rough = .86; wetHold = 1.; }
  else if(gt==22){ col = lay(7,3.4,nr)*vec3(1.12,1.02,.9)*mix(vec3(1.),vec3(1.3,.8,.55),uRed); wetHold = .8; }
  else if(gt==23){ vec3 a = lay(7,5.,nr); col = vec3(.36,.35,.325)*(.7+a*.9)*(.85+.25*n3); vec2 j = abs(fract(vPatch.xy/4.)-.5); col *= 1.-.45*smoothstep(.494,.499,max(j.x,j.y))*(1.-gFar); rough = .82; bump = .35; wetHold = 1.; }
  else if(gt==24){ vec3 g = lay2(6,2.2,nr); col = g*vec3(.62,.84,.42)*(.85+.3*n2); }
#endif
  else { col = lay2(2,2.6,nr)*vec3(.75,.92,.58); }
#ifndef PATCH
  float edge = min(min(fq.x,800.-fq.x),min(fq.y,800.-fq.y)); float wn = tn>0? (tn==3?5.6:tn==2?3.5:3.7):0., we = te>0? (te==3?5.6:te==2?3.5:3.7):0.; 
  float vg = smoothstep(3.6+n3*2.,2.6+n3*2.,edge); if(tn>0) vg = max(vg, smoothstep(wn+10.4,wn+9.2,ad.x)); if(te>0) vg = max(vg, smoothstep(we+10.4,we+9.2,ad.y));
  if(vg>0. && F!=8){ vec3 g = lay2(6,2.4,nb); vec3 d = lay(3,2.7,nr); float m = smoothstep(.38,.62,n2*.7+n3*.3); vec3 vc = mix(g*vec3(.55,.80,.36), d*vec3(.72,.62,.40), m*.75); col = mix(col, vc, vg); verge = vg; }
  if(F==8){ vec2 au = abs(vSec.zw*1600.+vSec.xy-floor((vSec.zw*1600.+vSec.xy)/vec2(8000.,6400.)+.5)*vec2(8000.,6400.)); if(max(au.x,au.y)<322.){ vec2 k = floor(au/105.+.5); vec2 e = abs(au-k*105.); float s = min(k.x>.5? e.x:99., k.y>.5? e.y:99.); if(s<5.){ vec3 a = lay(0,3.4,nb)*.60*(.8+.4*n3); float in_ = smoothstep(4.1,3.9,s+n3*.3-.15); vec3 cb = vec3(.34,.33,.30); a = mix(cb*(.8+.3*n3), a, smoothstep(3.75,3.65,s)); col = mix(col,a,in_); nr = mix(nr,nb,in_); if(in_>.5){ rough = .85; wetHold = 1.; isRoad = true; rut = smoothstep(2.4,3.6,s); } } } }
  // ------------ roads
  bool useE = te>0 && ad.y<we+3. && (te>=tn || ad.x>wn); float d = useE? dl.y : dl.x, s = useE? f.x : f.y; int t = useE? te : tn; float hw = useE? we : wn; float aw = abs(d); bool cross_ = tn>0&&te>0&&ad.x<wn+2.&&ad.y<we+2.;
  if(t>0 && aw<hw+3.){
    float en = (n3-.5)*1.1+(nz(w/4.3)-.5)*1.1; vec3 rc; float rr; float bl;
    if(t>=2){
      rc = lay(0,3.3,nr)*vec3(.63,.635,.65); vec3 big = textureGrad(tG, vec3(w/21.,0.), gdx/21., gdy/21.).rgb; rc *= .72+big*.95; rr = .87; 
      float lane = t==3? 1.85 : 1.6; float wt = exp(-sq((abs(aw-lane)-.80)/.30)); rut = wt; rc *= mix(1.,.80,wt*.75); rc *= 1.-.22*exp(-sq((aw-lane)/.28));                                        // polished wheel tracks, oil line
      float ck = smoothstep(.60,.64,nz(vec2(d*.09,s*.011)+3.)); rc = mix(rc, rc*.55, ck*.6*smoothstep(.45,.6,n2));                                                                                        // patched sections
      float jt = abs(mod(s+sin(d*.9)*.25,17.3)-8.6); rc *= 1.-.55*smoothstep(.05,.015,jt)*(1.-smoothstep(.05,.2,px));                                                                                    // tar-sealed cracks
      float wear = smoothstep(.30,.52,n3*.6+nz(w/2.1)*.4+.06); vec3 yel = vec3(.62,.385,.045), wht = vec3(.62,.61,.57);
      if(!cross_){ float zone = nz(vec2(floor(s/400.)*.37, vSec.z*.13)); float dash = smoothstep(.0,.05,mod(s,12.))*smoothstep(3.05,3.,mod(s,12.)); float yl = t==3 && zone>.5? max(line(d-.10,.055),line(d+.10,.055)*max(step(.56,zone),dash)) : line(d,.055)*dash; rc = mix(rc, yel, yl*(.45+.5*wear)); if(t==3) rc = mix(rc, wht, line(aw-3.62,.06)*(.45+.5*wear)); }
      else if(min(useE?ad.x-wn:ad.y-we, 9.)>.3 && min(useE?ad.x-wn:ad.y-we, 9.)<.75 && d*sign(useE? dl.x:dl.y)*(useE?1.:-1.)>.3 && aw<3.6) rc = mix(rc, wht, .6*wear);
      if(t==3){ vec3 g = lay(1,1.9,nb)*mix(vec3(.50,.47,.42),vec3(.50,.36,.27),uRed); float sh = smoothstep(4.5,4.8,aw+en*.25); rc = mix(rc,g,sh); nr = mix(nr,nb,sh); }
      bl = smoothstep(hw+.35,hw-.1,aw+en*.45); wetHold = 1.;
    } else {
      rc = lay2(1,2.1,nr)*mix(vec3(.66,.60,.50),vec3(.60,.40,.27),uRed); vec3 r2 = lay(uRed>.5?5:7,2.8,nb)*mix(vec3(1.05,.95,.82),vec3(1.05,.95,.9),uRed); float wt = exp(-sq((aw-1.05)/.42)); rut = wt; float pk = sat(wt*.8+.25*n3); rc = mix(rc, r2, pk*.8)*(.86+.3*n2); nr = mix(nr,nb,pk*.7); rr = .95; float ce = exp(-sq(aw/.35)); rc = mix(rc, rc*.82, ce); bl = smoothstep(hw+.9,hw-.6,aw+en*1.3); wetHold = .85; }
    col = mix(col, rc, bl); rough = mix(rough, rr, bl); if(bl>.5) isRoad = true; else rut = 0.; }
  float ditchW = 0.; if(tn>0) ditchW = max(ditchW, smoothstep(1.3,.2,abs(ad.x-wn-4.6))*step(we+2.,te>0?ad.y:99.)); if(te>0) ditchW = max(ditchW, smoothstep(1.3,.2,abs(ad.y-we-4.6))*step(wn+2.,tn>0?ad.x:99.));
#else
  float ditchW = 0.;
#endif
  // ------------ tornado scour, litter
  vec2 mu = (w-uWorldMap.xy)*uWorldMap.z; vec4 tk = texture(tTrack, mu+.5); if(tk.r>.01){ float m = smoothstep(.12,.62,tk.r+(n3-.5)*.35+(n2-.5)*.25)*(isRoad?.25:1.); vec3 so = lay(4,2.7,nb)*soilT*1.7*(.8+.4*n2); so = mix(so, lay(5,2.9,nr)*.9, uRed*.7); col = mix(col, so, m); nr = mix(nr,nb,m); }
  if(tk.g>.02){ vec2 c = floor(w*2.6); float h = fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453); float p = step(1.-tk.g*.30,h)*(1.-smoothstep(.1,.6,px))+tk.g*.10*smoothstep(.1,.6,px); vec3 lc = h>.97? vec3(.42,.37,.30) : fract(h*91.)>.6? vec3(.30,.10,.07) : vec3(.34,.27,.18); col = mix(col, lc, p*.8); }
  // ------------ water and hail
  vec4 we4 = texture(tWet, (w-uWorldMap.xy)*uWorldMap.w+.5); float wet = we4.r, hail = we4.g; float cam = length(vViewPosition);
  float por = isRoad && wetHold>.9 ? .58 : .42; col *= mix(1.,por,smoothstep(0.,.55,wet)); rough = mix(rough, isRoad? mix(.30,.52,1.-wetHold) : .62, smoothstep(.1,.7,wet)); 
  float pn = nz(w/7.3)*.6+nz(w/27.)*.4; float pud = isRoad? smoothstep(.60,.52,pn-rut*.055-wet*.09+.03)*smoothstep(.35,.85,wet)*wetHold : max(ditchW*smoothstep(.55,.95,wet)*smoothstep(.35,.5,n3+.1), smoothstep(.40,.34,pn)*smoothstep(.7,1.,wet)*.8*(1.-verge)); 
  if(pud>0.){ vec3 mud = isRoad&&wetHold>.9? col*.7 : mix(vec3(.075,.062,.045),vec3(.13,.062,.035),uRed); col = mix(col, mud, pud*.8); rough = mix(rough,.035,pud); bump *= 1.-pud; }
  if(hail>.03){ float hh = nz(w*1.9)*.5+nz(w*.61)*.5; float hc = smoothstep(.72-hail*.42,.66-hail*.42,1.-hh)*(isRoad?.55:.9); col = mix(col, vec3(.70,.74,.78), hc*mix(1.,.6,gFar)); rough = mix(rough,.45,hc); }
  gRough = rough; gBump = (nr.xy*2.-1.)*bump*mix(1.,.45,gFar)*(isRoad&&wet>.3? .6 : 1.); if(pud<.5 && !isRoad) gRough = max(gRough, .5); gRough = mix(gRough, gRough*mix(.75,1.25,nr.z), .5*(1.-pud));
  if(uRain>.05 && wet>.3 && cam<28.){ float r = ripple(w*5.3,uTime*1.7)+ripple(w*4.1+7.7,uTime*1.4+.5); vec2 g = vec2(dFdx(r),dFdy(r)); gBump += clamp(g,-1.,1.)*.32*uRain*max(pud,.35*float(isRoad))*smoothstep(28.,6.,cam); }
  return col;
}
#define sat(x) clamp(x,0.,1.)
`.replace('#define sat(x) clamp(x,0.,1.)\n', '').replace('varying vec4 vSec;', '#define sat(x) clamp(x,0.,1.)\nvarying vec4 vSec;');

export function groundMaterial(U, W, patch) {
  const m = mat(U, { color: 0xffffff, roughness: 1, metalness: 0, transparent: !!patch, polygonOffset: !!patch, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }, {
    key: 'ground', defines: patch ? { PATCH: 1 } : {}, uniforms: { ...W, tNoise: U.tNoise },
    vpars: 'attribute vec4 aSec; varying vec4 vSec;\n' + (patch ? 'attribute vec4 aPatch; varying vec4 vPatch;\n' : ''), vert: [['#include <begin_vertex>', '#include <begin_vertex>\n vSec = aSec;' + (patch ? 'vPatch = aPatch;' : '')]], fpars: GROUND_FRAG,
    frag: [['#include <map_fragment>', 'diffuseColor.rgb = ground();' + (patch ? 'diffuseColor.a = smoothstep(0.,1.,vPatch.w*1.6-.25+(nz(vWP.xz/3.1)-.5)*1.1); if(diffuseColor.a<.02) discard;' : '')], ['#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;'],
      ['#include <normal_fragment_maps>', '{ vec3 wn = inverseTransformDirection(normal, viewMatrix); wn = normalize(wn+vec3(gBump.x,0.,gBump.y)*.85); normal = normalize((viewMatrix*vec4(wn,0.)).xyz); }']] });
  return m;
}
/** crop map again after a change of region */
export function refreshFields(W) { const f = W.tFieldT.value.image.data; for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) f[(j * 256 + i) * 4] = fieldType(i, j); W.tFieldT.value.needsUpdate = true; W.uRed.value = land.red; }
export function worldUniforms(tex, U) {
  const f = new Uint8Array(256 * 256 * 4); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * 4; f[k] = fieldType(i, j); f[k + 1] = hash2(i, j, 77) * 255; f[k + 2] = (i ^ j) & 1 ? 255 : 0; f[k + 3] = 255; }
  const dt = (d, w, h, near = true) => { const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.minFilter = t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.needsUpdate = true; return t; };
  const r = new Uint8Array(128 * 2 * 4); for (let i = 0; i < 128; i++) { r[i * 4] = roadType(0, i); r[(128 + i) * 4] = roadType(1, i); }
  return { tG: V(tex.G), tGN: V(tex.GN), tFieldT: V(dt(f, 256, 256)), tRoadT: V(dt(r, 128, 2)), tTrack: V(null), tWet: V(null), uRed: V(land.red), uRain: V(0), uWorldMap: V(new T.Vector4(0, 0, 1 / 20480, 1 / 20480)), uWindV: V(new T.Vector2(6, -3)) };
}

const NEARO = [0, 1.9, 3.7, 5.6, 7, 8.6, 10.4, 12.6, 15.5, 20, 28, 40], FARO = [0, 5.6, 9.5, 15.5];
function gridLines(a0, size, axis) { // finer lines hugging roads so ditches and crowns are real geometry
  const n = 16, st = size / n, out = []; const off = size <= 200 ? NEARO : size <= 400 ? FARO : null; const lo = mod(a0, SEC) === 0 && roadType(axis, a0 / SEC), hi = mod(a0 + size, SEC) === 0 && roadType(axis, (a0 + size) / SEC); const mx = off ? off[off.length - 1] : 0;
  if (off && lo) out.push(...off); else out.push(0); for (let i = 1; i < n; i++) { const x = i * st; if (off && lo && x < mx + st * .4) continue; if (off && hi && size - x < mx + st * .4) continue; out.push(x); } if (off && hi) for (let i = off.length - 1; i >= 0; i--) out.push(size - off[i]); else out.push(size); return out;
}
export class Terrain {
  constructor(scene, U, W, farRoots) {
    this.scene = scene; this.mat = groundMaterial(U, W, false); this.chunks = new Map(); this.queue = []; this.root = 3200; this.R = farRoots; this.frame = 0; this.made = 0; this.idx = new Map(); this.drawn = new Set();
  }
  build(size, a, b) {
    const U0 = a * size, V0 = b * size, us = gridLines(U0, size, 0), vs = gridLines(V0, size, 1), n = us.length, m = vs.length, N = (n + 2) * (m + 2), o = fromUV(U0 + size / 2, V0 + size / 2), ox = o[0], oz = o[1], si = Math.floor(U0 / SEC), sj = Math.floor(V0 / SEC);
    const P = new Float32Array(N * 3), S = new Float32Array(N * 4), Nn = new Float32Array(N * 3), H = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), t = [0, 0], sk = size * .012 + 1.2; let lo = 1e9, hi = -1e9; const U = i => i === 0 ? us[0] : i === n + 1 ? us[n - 1] : us[i - 1], Vv = j => j === 0 ? vs[0] : j === m + 1 ? vs[m - 1] : vs[j - 1];
    for (let j = 0; j < m + 2; j++) for (let i = 0; i < n + 2; i++) { const k = j * (n + 2) + i, u = U0 + U(i), v = V0 + Vv(j); fromUV(u, v, t); X[k] = t[0]; Z[k] = t[1]; const edge = i === 0 || j === 0 || i === n + 1 || j === m + 1; if (!edge) H[k] = groundHeight(t[0], t[1]); S[k * 4] = u - si * SEC; S[k * 4 + 1] = v - sj * SEC; S[k * 4 + 2] = si; S[k * 4 + 3] = sj; }
    const e = size <= 200 ? .5 : size / 40; for (let j = 0; j < m + 2; j++) for (let i = 0; i < n + 2; i++) {
      const k = j * (n + 2) + i, ii = Math.min(n, Math.max(1, i)), jj = Math.min(m, Math.max(1, j)), c = jj * (n + 2) + ii, edge = c !== k; const y = H[c]; if (!edge) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
      P[k * 3] = X[k] - ox; P[k * 3 + 1] = y - (edge ? sk : 0); P[k * 3 + 2] = Z[k] - oz; let nx, nz; const interior = ii > 1 && ii < n && jj > 1 && jj < m;
      if (interior && size > 200) { nx = (H[c - 1] - H[c + 1]) / (X[c + 1] - X[c - 1]); nz = (H[c - n - 2] - H[c + n + 2]) / (Z[c + n + 2] - Z[c - n - 2]); } else { const x = X[c], z = Z[c]; nx = (groundHeight(x - e, z) - groundHeight(x + e, z)) / (2 * e); nz = (groundHeight(x, z - e) - groundHeight(x, z + e)) / (2 * e); }
      const l = 1 / Math.hypot(nx, 1, nz); Nn[k * 3] = nx * l; Nn[k * 3 + 1] = l; Nn[k * 3 + 2] = nz * l;
    }
    const key = n + '_' + m; let ix = this.idx.get(key); if (!ix) { const a = []; const w = n + 2; for (let j = 0; j < m + 1; j++) for (let i = 0; i < n + 1; i++) { const p = j * w + i; a.push(p, p + w, p + 1, p + 1, p + w, p + w + 1); } ix = new T.BufferAttribute(new Uint16Array(a), 1); this.idx.set(key, ix); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setAttribute('aSec', new T.BufferAttribute(S, 4)); g.setIndex(ix); g.boundingSphere = new T.Sphere(new T.Vector3(0, (lo + hi) / 2, 0), size * .74 + (hi - lo) / 2);
    const M = new T.Mesh(g, this.mat); M.position.set(ox, 0, oz); M.receiveShadow = true; M.matrixAutoUpdate = false; M.updateMatrix(); M.updateMatrixWorld(true); this.made++; return M;
  }
  get(size, a, b, d) { const k = size + '|' + a + '|' + b; let c = this.chunks.get(k); if (!c) { c = { k, size, a, b, mesh: null, d }; this.chunks.set(k, c); this.queue.push(c); } c.used = this.frame; c.d = d; return c; }
  visit(size, a, b, u, v, out) {
    const cu = (a + .5) * size, cv = (b + .5) * size, du = Math.max(0, Math.abs(u - cu) - size / 2), dv = Math.max(0, Math.abs(v - cv) - size / 2), d = Math.hypot(du, dv), c = this.get(size, a, b, d);
    if (size > 100 && d < size * (size > 200 ? .95 : .8)) { const n = size / 2, ch = []; let ok = true; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const cc = this.get(n, a * 2 + i, b * 2 + j, d); ch.push([a * 2 + i, b * 2 + j]); if (!cc.mesh) ok = false; } if (ok) { for (const [i, j] of ch) this.visit(n, i, j, u, v, out); return; } }
    if (c.mesh) out.add(c);
  }
  clear() { for (const c of this.drawn) this.scene.remove(c.mesh); this.drawn = new Set(); for (const c of this.chunks.values()) c.mesh?.geometry.dispose(); this.chunks.clear(); this.queue = []; }
  update(u, v, budget) {
    this.frame++; const out = new Set(), s = this.root, ci = Math.floor(u / s), cj = Math.floor(v / s), R = this.R >> 1; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) this.visit(s, ci + i, cj + j, u, v, out);
    this.queue.sort((a, b) => (b.d + b.size * .2) - (a.d + a.size * .2)); const t = performance.now(); let n = 0; while (this.queue.length && (n === 0 || performance.now() - t < budget)) { const c = this.queue.pop(); if (c.used < this.frame - 60) { this.chunks.delete(c.k); continue; } c.mesh = this.build(c.size, c.a, c.b); n++; }
    for (const c of this.drawn) if (!out.has(c)) this.scene.remove(c.mesh); for (const c of out) if (!this.drawn.has(c)) this.scene.add(c.mesh); this.drawn = out;
    if (this.frame % 120 === 0) for (const [k, c] of this.chunks) if (c.mesh && c.used < this.frame - 400) { c.mesh.geometry.dispose(); this.chunks.delete(k); }
    return this.queue.length;
  }
}
