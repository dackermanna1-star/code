import * as THREE from '../vendor/three.module.min.js';
import { COMMON, LIT, TBN } from './glsl.js';

const V = { RAW: THREE.RawShaderMaterial, G3: THREE.GLSL3 };
const HEAD = /* glsl */`precision highp float; precision highp int;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
`;
const OUT = 'layout(location=0) out highp vec4 o;\n';

export const U = {
  uEye: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3(1, 1, 1) }, uFogC: { value: new THREE.Vector3(.8, .8, .8) }, uFogD: { value: .006 }, uLampK: { value: 0 }, uT: { value: 0 }, uTime: { value: 0 },
  uLP: { value: [] }, uLC: { value: [] }, uNoise: { value: null }, uEnv: { value: null }, uAlb: { value: null }, uNor: { value: null }, uTile: { value: [] }, uRes: { value: new THREE.Vector2(1, 1) },
  uWallPaint: { value: null }, uWallSky: { value: null }, uWallLamp: { value: null }, uDecals: { value: null }, uRooms: { value: null }, uShopT: { value: null }, uCurt: { value: null }, uFir: { value: null },
  uRelief: { value: null }, uGN: { value: null }, uSplat: { value: null }, uGSky: { value: null }, uGLamp: { value: null }, uOut: { value: null }, uStamp: { value: null }, uSkyA: { value: new THREE.Vector3() }, uSkyB: { value: new THREE.Vector3() }, uGlowC: { value: new THREE.Vector3() },
  uLitN: { value: .3 }, uWarm: { value: 1 }, uWind: { value: new THREE.Vector2(.4, .1) }, uCapture: { value: 0 }, uShop: { value: 1 },
};
const M = (o) => new V.RAW({ glslVersion: V.G3, uniforms: { ...U, ...(o.uniforms || {}) }, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'uniforms')) });

// ------------------------------------------------------------------ static world: tinted texture-array surfaces
const solidVS = HEAD + /* glsl */`
in vec3 position; in vec4 aN; in vec2 aUV; in vec4 aMat; in vec4 aLit;
#ifdef WALL
in vec2 aUV2; out vec2 vUV2;
#endif
#ifdef TREE
in mat4 instanceMatrix;
#endif
out vec3 vP, vN; out vec2 vUV; flat out float vLay; out vec4 vTS, vLit;
void main(){
  vec4 p = vec4(position,1.); vec3 n = aN.xyz;
#ifdef TREE
  p = instanceMatrix*p; n = mat3(instanceMatrix)*n;
#else
  p = modelMatrix*p; n = mat3(modelMatrix)*n;
#endif
  vP = p.xyz; vN = n; vUV = aUV; vLay = aMat.x; vTS = vec4(aMat.yzw/255., aN.w); vLit = aLit;
#ifdef WALL
  vUV2 = aUV2;
#endif
  gl_Position = projectionMatrix*viewMatrix*p;
}`;

const solidFS = OUT + COMMON + LIT + TBN + /* glsl */`
uniform sampler2DArray uAlb, uNor; uniform float uTile[23];
#ifdef WALL
in vec2 vUV2; uniform sampler2D uWallPaint, uWallSky, uWallLamp;
#endif
in vec3 vP, vN; in vec2 vUV; flat in float vLay; in vec4 vTS, vLit;
void main(){
  vec3 v = uEye-vP; float d = length(v); v /= d;
  vec3 ng = normalize(vN); if(!gl_FrontFacing) ng = -ng;
  int L = int(vLay+.5); vec2 uv = vUV/uTile[L]; uv.y = -uv.y; vec3 tint = vTS.rgb;
#ifndef WALL
  if(L == 15 && vTS.b > .75){ // snow caught in spruce: ragged clumps with needles between them
    float c1 = texture(uNoise, vP.xz*.95+vP.y*.8).g, c2 = texture(uNoise, vP.zx*3.1+vP.y*2.3).r; float cov = .86-.62*pow(abs(vUV.x),1.6)-.50*smoothstep(.55,1.,vUV.y)-.25*smoothstep(.25,0.,vUV.y)+(c1-.5)*1.15+(c2-.5)*.95; if(cov < .30) discard; uv = vP.xz/1.5; tint = vec3(.5); }
#endif

  vec4 nz = texture(uNoise, vec2(vP.x+vP.z*.7, vP.y+vP.z*.3)*.11), nf = texture(uNoise, vec2(vP.x+vP.z*.83, vP.y*.9-vP.x*.2)*.9);
  vec3 a = texture(uAlb, vec3(uv, vLay)).rgb; vec3 m = texture(uNor, vec3(uv, vLay)).rgb; float rough = m.b; vec2 nt = (m.rg*2.-1.);
#ifdef WALL
  // a second, larger copy breaks the tile rhythm on whole facades
  vec3 a2 = texture(uAlb, vec3(uv.yx*.37+.31, vLay)).rgb; if(L != 3 && L != 4 && L != 5) a *= mix(1., lum(a2)/.46, .45);
#endif
  a *= a; // textures are stored with gamma 2
  float mx = max(a.r,max(a.g,a.b)), mn = min(a.r,min(a.g,a.b)), sat = sqrt(max(mx-mn,0.)/max(mx,1e-3)); vec3 t = tint*2.; t = pow(t, vec3(1.9));
  a *= mix(t, vec3(1), smoothstep(.34,.62,sat)*(L==8||L==7||L==9||L==12 ? 1. : .0));
  a *= .86+.28*mix(nz.r,nz.g,.5);
  vec4 bk;
#ifdef WALL
  vec2 u2 = vec2(vUV2.x, 1.-vUV2.y); vec3 w = texture(uWallPaint, u2).rgb*2.; w *= w; a *= mix(w, vec3(lum(w)), .15); 
  float rime = smoothstep(1.9,2.9,lum(w)); a = mix(a, vec3(.80,.83,.87), rime);
  vec3 ll = texture(uWallLamp, u2).rgb; bk = vec4(sq(texture(uWallSky, u2).r)*1.25, ll*ll*ll*3.);
#else
  bk = vec4(sq(vLit.x)*1.25, vLit.yzw*vLit.yzw*vLit.yzw*5.);
#endif
  float k = 1.; vec3 n = bump(ng, vP, vUV*vec2(1.,1.), nt*k); float f0 = .04;
  if(L == 10) { f0 = .22; }                          // galvanised sheet
  // snow that settled by itself on anything facing up
  float s = vTS.a*smoothstep(.50,.80, ng.y+(nf.g-.5)*.55+(nz.b-.5)*.3); bool sn = L == 15;
  // hoar frost: thin white bloom on cold metal and wood, strongest low down and on edges
  vec4 nh = texture(uNoise, vec2(vP.x+vP.z*.8, vP.y-vP.z*.35)*3.7); float fr = (L>=6 && L<=12 || L==20) ? smoothstep(.25,1.0, .12+.75*ng.y+(nh.r-.5)*.5+(nh.g-.5)*.4)*.26 : 0.; a = mix(a, vec3(.55,.585,.62), fr*(1.-s));
  // road dirt creeping up from the ground
  float gr = exp(-max(vP.y-.15,0.)*2.4)*(.35+.5*nz.g); if(!sn && L!=13) a = mix(a, a*vec3(.62,.58,.53), gr*.7);
  float wrap = 0.;
  if(sn) s = 1.;
  if(s > .01){
    vec3 st = texture(uAlb, vec3(vP.xz/1.5+vP.y*.2, 15.)).rgb; vec2 sm = texture(uNor, vec3(vP.xz/1.5+vP.y*.2, 15.)).rg*2.-1.; vec3 ns = normalize(ng+vec3(sm.x,0.,-sm.y)*.32+vec3(nf.r-.5,0.,nf.b-.5)*.22);
    a = mix(a, vec3(.80,.835,.875)*(.9+.14*nz.r)*(.55+.45*st), s); n = normalize(mix(n, ns, s)); rough = mix(rough, .74, s); f0 = mix(f0, .025, s); wrap = .28*s;
  }
#ifdef TREE
  bk = vec4(.80+.15*ng.y, lampsAt(vP)*.0); float h = clamp(.5+.5*dot(ng, vec3(0,1,0)),0.,1.); 
  vec3 e = vec3(0); for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-vP; float d2 = dot(l,l); e += uLC[i]*uLP[i].w/max(d2,.1)*max(dot(ng,l)*inversesqrt(d2)*.9+.1,0.); } bk.yzw = e*.75;
#endif
  Surf S = Surf(a, n, ng, clamp(rough,.06,1.), f0, wrap); vec3 sp; vec3 c = shade(S, vP, v, bk, sp)+sp;
  o = vec4(fogged(c, d), 1.);
}`;

export const solid = M({ vertexShader: solidVS, fragmentShader: solidFS });
export const wall = M({ vertexShader: solidVS, fragmentShader: solidFS, defines: { WALL: 1 } });
export const wood = M({ vertexShader: solidVS, fragmentShader: solidFS, defines: { TREE: 1 } });

// ------------------------------------------------------------------ printed matter
export const decal = M({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: solidVS, fragmentShader: OUT + COMMON + LIT + /* glsl */`
uniform sampler2D uDecals; uniform float uShop; in vec3 vP, vN; in vec2 vUV; flat in float vLay; in vec4 vTS, vLit;
void main(){
  vec3 v = uEye-vP; float d = length(v); v /= d; vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; vec4 t = texture(uDecals, vUV, -.6); if(t.a < .01) discard;
  vec3 a = t.rgb*t.rgb; vec4 bk = vec4(sq(vLit.x)*1.25, vLit.yzw*vLit.yzw*vLit.yzw*5.); float nz = texture(uNoise, vP.xy*.7+vP.z*.5).g; a *= .86+.2*nz;
  Surf S = Surf(a, n, n, .55, .04, 0.); vec3 sp; vec3 c = shade(S, vP, v, bk, sp)+sp*.7;
  if(vLay > .5) c += a*uShop*(smoothstep(.02,.5,lum(a))*.95+.06);
  o = vec4(fogged(c, d), t.a);
}` });

// ------------------------------------------------------------------ windows: a real room behind every pane
export const glass = M({ vertexShader: HEAD + /* glsl */`
in vec3 position; in vec4 aN; in vec2 aUV; in vec4 aMat, aLit, aX; out vec3 vP, vN; out vec2 vUV; flat out vec4 vX; flat out vec3 vW; out vec4 vLit;
void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vN = aN.xyz; vUV = aUV; vX = aX; vW = aMat.yzw/255.; vLit = aLit; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: OUT + COMMON + LIT + /* glsl */`
uniform sampler2D uRooms, uCurt, uShopT; uniform float uLitN, uShop; in vec3 vP, vN; in vec2 vUV; flat in vec4 vX; flat in vec3 vW; in vec4 vLit;
vec3 room(float id, vec3 p, vec3 r, vec3 sz, float cy, float tn, vec2 gx, vec2 gy){
  vec3 lo = vec3(-sz.x*.5,0.,0.), hi = vec3(sz.x*.5,sz.y,sz.z); vec3 a = (hi-p)/r, b = (lo-p)/r, m = max(a,b); float t = min(min(m.x,m.z), r.y > 0. ? a.y : 99.); vec3 q = p+r*t;
  vec2 u = vec2(q.x, q.z-1.35)/(q.y+cy)/tn*.5+.5; u = clamp(u, .02, .98); u.y = 1.-u.y; if(id > 11.5) return textureGrad(uShopT, vec2((id-12.+u.x)/3., u.y), gx*vec2(.333,1.), gy*vec2(.333,1.)).rgb; vec2 c = vec2(mod(id,4.), floor(id/4.)); vec2 k = vec2(.25,1./3.); return textureGrad(uRooms, (c+u)*k, gx*k, gy*k).rgb;
}
void main(){
  vec3 v = uEye-vP; float d = length(v); v /= d; vec3 n = normalize(vN); vec3 T = normalize(cross(vec3(0,1,0), n)); vec3 r = -v; vec3 rt = vec3(dot(r,T), -dot(r,n), r.y); rt.y = max(rt.y, .02); rt += vec3(1e-4,0.,1e-4);
  vec2 wsz = vW.xy*8.; float store = step(1.5, vX.w), bal = step(.5, vX.w)-store; vec2 uv = vUV; vec2 gx = dFdx(uv)*wsz/3., gy = dFdy(uv)*wsz/3.;
  vec3 wp = vec3((uv.x-.5)*wsz.x, .01, (store>.5 ? .7 : .85)+uv.y*wsz.y);
  float id = store > .5 ? 12.+mod(vX.x,3.) : mod(vX.x, 12.); vec3 rm = store > .5 ? room(id, wp, rt, vec3(7.,6.,2.8), 2.6, .966, gx*.5, gy*.5) : room(id, wp, rt, vec3(3.2,4.4,2.55), 1.9, .7813, gx, gy); rm *= rm;
  float on = store > .5 ? uShop : smoothstep(.02,-.02, vX.z-uLitN*(1.-.45*bal)); float bri = mix(.9, 2.7, fract(vX.y*7.3)); if(store > .5) bri = 1.35;
  float k = mod(id,6.); float tv = (store < .5 && (k==1.||k==3.)) ? (.6+.4*sin(uTime*2.3+vX.y*40.)*sin(uTime*7.1+vX.y*9.)*texture(uNoise, vec2(uTime*.13+vX.y,.3)).r*2.) : 1.;
  vec3 inside = rm*bri*on*mix(1., tv, .35); vec3 day = uSky*sq(vLit.x)*1.25;
  inside += rm*vec3(.30,.34,.38)*day*.55*(store>.5?1.6:1.)*exp(-.1*float(1));
  // curtains hang 12 cm behind the glass
  vec2 cu = uv+rt.xz/rt.y*.12/wsz; float ci = floor(fract(vX.y*13.7)*12.); vec4 cr = vec4(0);
  if(store < .5 && fract(vX.y*5.1) > .13 && abs(cu.x-.5) < .5 && abs(cu.y-.5) < .5){ vec2 c = vec2(mod(ci,4.), floor(ci/4.)); cr = textureGrad(uCurt, (c+vec2(cu.x,1.-cu.y))/vec2(4.,3.), gx*.3, gy*.3); if(bal > .5) cr.a *= .8; }
  vec3 cc = cr.rgb*cr.rgb; vec3 back = vec3(1.,.66,.36)*mix(1., .75, step(2.5,k))*on*bri*.16; inside = mix(inside, cc*(day*.42+back*1.5+.15*vLit.yzw*uLampK), cr.a);
  // condensation low on the pane, frost ferns out of the corners
  vec2 e = min(uv,1.-uv)*wsz; vec4 f1 = texture(uNoise, uv*wsz*1.3+vX.y*7.), f2 = texture(uNoise, uv*wsz*5.1+vX.y*3.); float cold = fract(vX.y*3.7);
  float fern = smoothstep(.16*cold+.03, 0., min(e.x+.03, uv.y*wsz.y*.8)-.20*cold*f1.r*f2.g-.03*f2.b)*(.5+.6*f2.g)*(.4+.6*cold); float mist = smoothstep(.55,0.,uv.y+.25*f1.g-.1)*.35*step(.4,cold);
  fern = clamp(fern,0.,1.)*(store>.5?.5:1.); vec3 ext = day*.8+vLit.yzw*vLit.yzw*vLit.yzw*5.*uLampK; vec3 dif = (store > .5 ? vec3(.62) : textureLod(uRooms, (vec2(mod(id,4.),floor(id/4.))+vec2(.5,.45))*vec2(.25,1./3.), 6.).rgb); dif *= dif*bri*on;
  inside = mix(inside, vec3(.74,.79,.84)*ext*.55+dif*.9, clamp(fern*.85+mist*.5,0.,.92));
  inside *= .86; 
  vec2 wob = (textureLod(uNoise, uv*wsz*.10+vW.z*9., 3.5).rg-.5)*.030+(f1.rg-.5)*.0012+(vec2(fract(vW.z*17.3),fract(vW.z*39.7))-.5)*.02; vec3 nr = normalize(n+T*wob.x+vec3(0,1,0)*wob.y); vec3 R = reflect(-v, nr); float F = .045+.9*pow(1.-max(dot(nr,v),0.),5.); F = min(F*1.9, 1.);
  vec3 c = inside*(1.-F)+envAt(vP, R, .03+.5*fern)*F*(.35+.65*smoothstep(0.,.35,sq(vLit.x)*1.25))*(1.-.7*fern);
  for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-vP; float d2 = dot(l,l); float q = max(dot(R, l*inversesqrt(d2)),0.); c += uLC[i]*uLP[i].w/d2*uLampK*F*600.*pow(q, 9000.)*clamp(lum(vLit.yzw)*4.,0.,1.); }
  o = vec4(fogged(c, d), 1.);
}` });

// ------------------------------------------------------------------ lamps themselves
export const glow = M({ vertexShader: solidVS, fragmentShader: OUT + COMMON + /* glsl */`
in vec3 vP, vN; in vec2 vUV; flat in float vLay; in vec4 vTS, vLit;
void main(){ float d = distance(uEye,vP); float k = clamp(uLampK*2.2,0.,1.); vec3 c = mix(mix(vec3(.55),vTS.rgb,.2)*uSky*.5, pow(vTS.rgb, vec3(1.6))*11., k); o = vec4(fogged(c, d*.6), 1.); }`, side: THREE.DoubleSide });

// ------------------------------------------------------------------ chain link and spruce
export const net = M({ vertexShader: solidVS, side: THREE.DoubleSide, alphaToCoverage: true, fragmentShader: OUT + COMMON + LIT + /* glsl */`
uniform sampler2D uFir; in vec3 vP, vN; in vec2 vUV; flat in float vLay; in vec4 vTS, vLit;
void main(){
  vec3 v = uEye-vP; float d = length(v); v /= d; vec3 n = normalize(vN); vec4 bk = vec4(sq(vLit.x)*1.25, vLit.yzw*vLit.yzw*vLit.yzw*5.); vec3 a; float al; float r = .6;
  if(vLay > .5){ vec4 t = texture(uFir, vec2(vUV.x,1.-vUV.y), -1.); al = t.a; vec4 fz = texture(uNoise, vP.xz*1.3+vP.y*1.1), fy = texture(uNoise, vUV*vec2(3.1,5.3)+vP.y); a = t.rgb*t.rgb*(2.6+2.2*fy.g)+vec3(.012,.018,.014); a = mix(a, vec3(.50,.54,.57), clamp((fz.g-.42)*1.1+(fy.r-.5)*.9+.25*smoothstep(.6,1.,vUV.y),0.,.62)*smoothstep(-.2,.5,n.y)); al = smoothstep(.18,.5,al); n = normalize(n+vec3(0,.6,0)); r = .8; }
  else { vec2 q = vUV/.055; q = vec2(q.x+q.y, q.x-q.y)*.5; vec2 f = abs(fract(q)-.5), w = fwidth(q); float th = .045; vec2 l = smoothstep(vec2(.5-th)-w, vec2(.5-th)+w*.2, f)*min(vec2(1.), vec2(th*2.)/max(w,1e-4)+.15); al = max(l.x,l.y); a = vec3(.25,.25,.25)*(.6+.6*texture(uNoise,vP.xy*2.).r); a = mix(a, vec3(.7), .25); }
  if(al < .05) discard; Surf S = Surf(a, n, n, r, .04, .4); vec3 sp; vec3 c = shade(S, vP, v, bk, sp)+sp*.5; o = vec4(fogged(c, d), al);
}` });

// ------------------------------------------------------------------ cars
export const carMat = (c, n, paint) => M({ uniforms: { uC: { value: c }, uNn: { value: n }, uPaint: { value: new THREE.Vector4(...(paint ? paint.to : [0, 0, 0]), paint ? 1 : 0) }, uFrom: { value: new THREE.Vector3(...(paint ? paint.from : [0, 0, 0])) }, uSeed: { value: 0 } }, side: THREE.DoubleSide, vertexShader: HEAD + /* glsl */`
in vec3 position; in vec4 aN; in vec2 aUV; in vec4 aMat, aLit; out vec3 vP, vN, vO; out vec2 vUV; flat out float vG; out vec4 vLit;
void main(){ vO = position; vP = (modelMatrix*vec4(position,1.)).xyz; vN = mat3(modelMatrix)*aN.xyz; vUV = aUV; vG = aMat.x/200.; vLit = aLit; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: OUT + COMMON + LIT + TBN + /* glsl */`
uniform sampler2D uC, uNn; uniform vec4 uPaint; uniform vec3 uFrom; uniform float uSeed; uniform sampler2DArray uAlb, uNor;
in vec3 vP, vN, vO; in vec2 vUV; flat in float vG; in vec4 vLit;
void main(){
  vec3 v = uEye-vP; float d = length(v); v /= d; vec3 ng = normalize(vN); if(!gl_FrontFacing) ng = -ng; vec4 bk = vec4(sq(vLit.x)*1.25, vLit.yzw*vLit.yzw*vLit.yzw*5.); vec3 a, n = ng; float rough, f0 = .04, wrap = 0.;
  vec4 n1 = texture(uNoise, vO.xy*.35+vO.z*.4+uSeed), n2 = texture(uNoise, vO.xz*1.7+vO.y+uSeed*2.);
  if(vG > .7 && vG < .8){                               // settled snow
    vec2 q = vP.xz/1.5; vec2 m = texture(uNor, vec3(q,15.)).rg*2.-1.; n = normalize(ng+vec3(m.x,0.,-m.y)*.35+vec3(n2.r-.5,0.,n2.g-.5)*.16); a = vec3(.80,.835,.875)*(.92+.1*n1.r); rough = .75; f0 = .025; wrap = .28;
  } else if(vG > .9){                                   // glazing: black inside, frosted outside
    vec4 n3 = texture(uNoise, vec2(vO.x+vO.z*.6, vO.y-vO.z*.3)*6.5+uSeed*3.), n4 = texture(uNoise, vec2(vO.x-vO.z*.5, vO.y+vO.z*.4)*1.15+uSeed*5.); float fr = .34+.55*smoothstep(1.45,.85,vO.y+.22*(n4.r-.5))+.38*(n4.g-.5)+.18*(n3.r-.5); fr = clamp(fr,0.,1.); a = mix(vec3(.016,.018,.02), vec3(.50,.54,.58)*(.85+.3*n3.g), fr*fr*(3.-2.*fr)*.58); rough = mix(.10,.62,fr); f0 = mix(.07,.03,fr);
  } else {
    vec2 uv = vec2(vUV.x, 1.-vUV.y); a = texture(uC, uv).rgb; vec3 m = texture(uNn, uv).rgb; rough = mix(m.b, .5, .25);
    if(uPaint.w > .5){ float l0 = max(lum(uFrom),.02); vec3 c0 = a/max(lum(a),.02), c1 = uFrom/l0; float k = smoothstep(.55,.25, length(c0-c1))*smoothstep(.25,.5,lum(a)/l0); a = mix(a, uPaint.rgb*pow(lum(a)/l0, .8), k); }
    a *= a; n = bump(ng, vP, vUV*3., (m.rg*2.-1.)*.8); f0 = .045;
    if(vG > .4){ rough = .12; f0 = .08; a = max(a, vec3(.25)); }
    // winter film: salt haze low down, thick spray behind the wheels
    float ax = min(abs(abs(vO.x)-1.25), 9.); float low = smoothstep(1.05,.20, vO.y+.25*(n1.r-.5)); float arch = exp(-sq(ax/.45))*smoothstep(.95,.35,vO.y); float g = clamp(low*.62+arch*.55+.16*n1.g, 0., .93)*(.65+.5*n2.g); 
    a = mix(a, mix(vec3(.17,.158,.142), vec3(.36,.35,.335), n2.r*.8), g*.84); rough = mix(rough, .86, g); n = normalize(mix(n, ng, g*.5));
    float fr = smoothstep(.35,.9,ng.y)*.5+.12*n2.b; a = mix(a, vec3(.60,.63,.67), fr*.55*step(.3,vO.y));
  }
  Surf S = Surf(a, n, ng, clamp(rough,.05,1.), f0, wrap); vec3 sp; vec3 c = shade(S, vP, v, bk, sp)+sp; o = vec4(fogged(c, d), 1.);
}` });

// ------------------------------------------------------------------ twigs and wires: ribbons that never get thinner than a pixel
export const twig = M({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: HEAD + COMMON + /* glsl */`
in vec2 position; in vec4 aA, aB; in vec2 aC; uniform vec2 uRes, uWind; uniform float uLod; out float vV, vHz, vA; out vec3 vL; out float vD; flat out float vS;
void main(){
  vec3 a = aA.xyz, b = aB.xyz; vec3 p = mix(a, b, position.x); float r = mix(aA.w, aB.w, position.x)*uLod; vec3 dr = b-a; float len = length(dr); dr /= max(len,1e-5);
  float sw = aC.y*(sin(uTime*1.7+p.x*.9+p.z*.7)*.5+sin(uTime*3.9+p.x*2.1+p.y)*.3+.6); p.xz += uWind*sw*.012;
  vec3 vw = uEye-p; float d = length(vw); vw /= d; vec3 sd = normalize(cross(dr, vw)); float up = sign(sd.y+1e-4); float hz = smoothstep(.45,.85, length(dr.xz))*aC.x;
  float px = d*2./(projectionMatrix[1][1]*uRes.y); float w = r+hz*(.0028+r*.55); float hw = max(w, px*.62); vA = clamp(w/hw, 0., 1.); vV = position.y*up; vHz = hz; vS = clamp(r/w,0.,1.);
  p += sd*position.y*hw+vec3(0,1,0)*hz*(hw-r)*.5; p += dr*(position.x*2.-1.)*min(.5*r,.004); vD = d;
  vec3 e = vec3(0); for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-p; float d2 = max(dot(l,l),.6); e += uLC[i]*uLP[i].w/d2*.62; } vL = uSky*.80+e*uLampK*.8;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}`, fragmentShader: OUT + COMMON + /* glsl */`
in float vV, vHz, vA, vD; in vec3 vL; flat in float vS;
void main(){ float s = vHz*smoothstep(vS*2.-1.-.35, vS*2.-1.+.35, vV); vec3 c = mix(vec3(.060,.050,.043), vec3(.80,.83,.87), s)*vL; o = vec4(fogged(c, vD), vA); }` });

// ------------------------------------------------------------------ neighbouring blocks seen through the haze
export const far = M({ vertexShader: HEAD + /* glsl */`
in vec3 position, aN; in vec2 aUV; in vec4 aMat; out vec3 vP, vN; out vec2 vUV; flat out vec4 vM; void main(){ vP = position; vN = aN; vUV = aUV; vM = aMat; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: OUT + COMMON + /* glsl */`
uniform float uLitN; uniform sampler2DArray uAlb; in vec3 vP, vN; in vec2 vUV; flat in vec4 vM;
float bx(vec2 p, vec2 a, vec2 b, vec2 w){ vec2 q = smoothstep(a-w, a+w, p)*smoothstep(b+w, b-w, p); return q.x*q.y; }
void main(){
  float d = distance(uEye,vP); vec2 w = fwidth(vUV)*.6+.004; float fl = vM.w; vec2 bay = vec2(3.15,2.75); vec2 q = vUV/bay; vec2 id = floor(q), f = fract(q)*bay; float top = fl*bay.y; float ty = vM.y;
  vec3 wl = ty < .5 ? vec3(.30,.29,.275) : ty < 1.5 ? vec3(.34,.34,.335) : vec3(.33,.315,.29); wl *= .9+.2*hash(id+vM.z); wl *= .8+.4*texture(uNoise, vUV*vec2(.3,.03)+vM.z).r;
  vec3 tx = texture(uAlb, vec3(vUV/2.2, ty < .5 ? 3. : ty < 1.5 ? 0. : 1.)).rgb; wl *= mix(1., lum(tx)/.47, .75);
  float h3 = hash(id*1.7+vM.z*11.), h4 = hash(id.yx*2.3+vM.z*23.); vec4 gr = texture(uNoise, vUV*vec2(.9,.05)+vM.z*3.); wl *= 1.-.34*smoothstep(.45,.85,gr.g)*smoothstep(.35,.7,texture(uNoise, vUV*.035+vM.z).b+.1);      // soot and rain streaks
  wl = mix(wl, wl*mix(vec3(1.22,1.18,1.08), vec3(.80,.83,.88), step(.5,h4)), step(.91,h3));                                         // a panel somebody had insulated
  float jt = max(smoothstep(.05+w.x,.03,min(f.x,bay.x-f.x))*min(1.,.08/w.x), smoothstep(.05+w.y,.03,min(f.y,bay.y-f.y))*min(1.,.08/w.y)); wl *= 1.-.4*jt;
  vec3 c; vec3 em = vec3(0); float amb = .62+.16*clamp(vP.y/20.,0.,1.);
  if(vN.y > .5) c = vec3(.82,.85,.89)*uSky;
  else {
    float kind = hash(vec2(id.x,vM.z*3.)); bool log_ = kind > .58 && ty > .5; float gab = vM.x; float inb = step(0.,vUV.y)*step(vUV.y,top)*(1.-gab); float h = hash(id+vM.z*17.), h2 = hash(id.yx+vM.z*5.);
    if(log_ && inb > .5){ float op = bx(f, vec2(.15,1.05), vec2(3.0,2.62), w); float par = bx(f, vec2(.08,.05), vec2(3.07,1.03), w); wl = mix(wl, mix(vec3(.14,.20,.17), vec3(.25,.13,.11), step(1.5,ty))*(.9+.3*h), par); float fr = max(bx(f,vec2(1.05,1.05),vec2(1.12,2.62),w), bx(f,vec2(2.02,1.05),vec2(2.1,2.62),w)); vec3 in_ = vec3(.035,.038,.045)+vec3(.20,.19,.17)*step(.55,h3)*smoothstep(1.1,2.5,f.y)*(.7+.3*sin(f.x*38.)); em = vec3(1.,.62,.30)*.55*step(h2,uLitN*.6)*op*(1.-fr*.8)*(.5+h); wl = mix(wl, h > .35 ? mix(in_,vec3(.5),fr) : in_, op); wl = mix(wl, vec3(.76,.79,.83), bx(f,vec2(.05,1.0),vec2(3.1,1.08),w)*.8); }
    else if(inb > .5){ float wd = kind > .3 ? .98 : .66; float op = bx(f, vec2(1.57-wd,.85), vec2(1.57+wd,2.25), w); float gl = bx(f, vec2(1.57-wd+.06,.91), vec2(1.57-.03,2.19), w)+bx(f, vec2(1.57+.03,.91), vec2(1.57+wd-.06,2.19), w); vec3 fc = h4 < .5 ? vec3(.52,.53,.54) : h4 < .8 ? vec3(.34,.32,.28) : vec3(.15,.085,.05);
      float un = smoothstep(.10,.0,abs(f.x-1.57)-wd)*smoothstep(.05,.8,f.y)*step(f.y,.84); wl *= 1.-.30*un*gr.r;                       // grime under the sill
      vec3 cur = mix(vec3(.040,.045,.055), mix(vec3(.30,.30,.29), vec3(.22,.17,.11), step(.7,h4))*(.72+.28*sin(f.x*41.+h*9.)), step(.42,h3)*max(smoothstep(.10,.35,abs(f.x-1.57)/wd-.35*h), step(.75,h3))); cur = mix(cur, vec3(.24,.27,.31)*lum(uSky), .28+.25*h*smoothstep(1.,2.2,f.y));
      float vent = bx(f, vec2(1.57-wd+.06,1.80), vec2(1.57-.03,1.85), w)*step(.5,h4); wl = mix(wl, fc, op); wl = mix(wl, cur, gl*(1.-vent));
      float ac = step(.90,hash(id*3.3+vM.z))*bx(f, vec2(1.57+wd+.08,.95), vec2(1.57+wd+.50,1.45), w); wl = mix(wl, vec3(.44)*(1.-.55*smoothstep(.17,.13,length(f-vec2(1.57+wd+.27,1.2)))), ac); em = mix(vec3(1.,.60,.27), vec3(.95,.86,.66), step(.8,h))*(.22+.95*h*h)*step(h2,uLitN*.8)*gl*(.35+.65*smoothstep(.9,2.2,f.y))*(.55+.45*smoothstep(.2,.9,abs(f.x-1.57)+.3*hash(id*3.1)))*mix(vec3(1),vec3(.75,.35,.25),step(.86,fract(h*9.7))); wl = mix(wl, vec3(.76,.79,.83), bx(f, vec2(1.5-wd,.80), vec2(1.64+wd,.875+.03*gr.r), w)*.95); }
    c = wl*uSky*amb; c += wl*lampsAt(vP)*uLampK*.25+wl*vec3(1.,.5,.16)*uLampK*.10*exp(-max(vP.y,0.)*.16);
  }
  o = vec4(fogged(c+em*min(1.,uLampK*1.5+.12), d), 1.);
}` });
