// GLSL for every pass. Units are voxels; irradiance is stored divided by pi,
// so outgoing diffuse radiance is simply albedo * irradiance.
import { SIZE, WATER_TOP, FIRE, MAT } from './world.js';

export const VERT = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;

const HEAD = `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
const float PI = 3.14159265;
const vec3 FIRE = vec3(${FIRE.x}, ${FIRE.y.toFixed(1)}, ${FIRE.z});
const vec3 FIRE_COL = vec3(1., .40, .105);
const float FIRE_E = 1150.;
const float WATER_Y = ${WATER_TOP.toFixed(1)};
const ivec3 GRID = ivec3(${SIZE.x}, ${SIZE.y}, ${SIZE.z});
const int M_WATER = ${MAT.water}, M_METAL = ${MAT.metal};
in vec2 vUv;
uniform float uTime, uFog;
uniform vec3 uCam; uniform mat3 uCamRot; uniform vec2 uTan;   // camera
uniform vec3 uZen, uHor, uGlow, uSunDir, uSunCol;             // sky
vec3 viewRay(vec2 uv){ vec2 n = (uv*2.-1.)*uTan; return normalize(uCamRot*vec3(n, -1.)); }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }

uint pcg(uint v){ uint s = v*747796405u+2891336453u; uint w = ((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h31(ivec3 p){ return float(pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z))))>>8u)/16777216.; }
float vnoise(vec3 p){
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f = f*f*(3.-2.*f);
  #define NZ(a,b,c) h31(i+ivec3(a,b,c))
  return mix(mix(mix(NZ(0,0,0),NZ(1,0,0),f.x),mix(NZ(0,1,0),NZ(1,1,0),f.x),f.y),mix(mix(NZ(0,0,1),NZ(1,0,1),f.x),mix(NZ(0,1,1),NZ(1,1,1),f.x),f.y),f.z);
}
vec3 sky(vec3 d){
  float h = max(d.y, 0.);
  vec3 c = mix(uHor, uZen, pow(h, .42));
  c += uGlow*pow(max(dot(normalize(vec3(d.x,h*.6,d.z)), normalize(vec3(uSunDir.x,uSunDir.y*.6,uSunDir.z))),0.), 7.);
  return c*mix(.3, 1., smoothstep(-.02, .22, d.y));   // more forest beyond the edge of the map
}
float missDist(vec3 d){ return mix(110., 260., smoothstep(.06, .28, d.y)); }
// pond ripples, held constant over half-voxel cells so reflections break into pixels
vec3 rippleNormal(vec3 x){
  vec2 p = floor(x.xz*2.)*.5; float t = uTime*.9;
  vec2 s = vec2(sin(p.x*.55+t*1.3+sin(p.y*.31+t)), cos(p.y*.62-t*1.1+sin(p.x*.27-t*.8)));
  s += .5*vec2(sin(p.x*1.3-p.y*.9+t*2.1), cos(p.y*1.5+p.x*.7-t*1.7));
  return normalize(vec3(s.x*.018, 1., s.y*.018));
}
float fresnel(float c){ return .02+.98*pow(1.-clamp(c,0.,1.), 5.); }
`;

const TRACE = `
uniform sampler3D uVox;
uniform vec4 uPal[64]; uniform float uVary[64];
struct Hit { float t; ivec3 v; vec3 n; int m; };
// Distance-field accelerated DDA. Each step exits the largest cube known to be empty,
// so with distance 1 it is a plain voxel walk and with distance d it leaps d voxels.
bool trace(vec3 ro, vec3 rd, float tMax, bool wet, out Hit h){
  rd = mix(rd, vec3(1e-6), lessThan(abs(rd), vec3(1e-6)));
  vec3 inv = 1./rd, pos = step(0., rd), G = vec3(GRID);
  vec3 a = -ro*inv, b = (G-ro)*inv, lo = min(a,b), hi = max(a,b);
  float t = max(max(lo.x,lo.y),max(lo.z,0.)), tEnd = min(min(hi.x,hi.y),min(hi.z,tMax));
  h.t = -1.; h.m = 0; h.n = vec3(0.); h.v = ivec3(0);
  if(t >= tEnd) return false;
  vec3 v = clamp(floor(ro+rd*t), vec3(0.), G-1.), n = vec3(0.);
  if(t > 0.) n = -sign(rd)*vec3(equal(lo, vec3(t)));
  for(int i=0;i<220;i++){
    vec2 c = texelFetch(uVox, ivec3(v), 0).rg*255.;
    int m = int(c.r+.5);
    if(m != 0 && !(wet && m == M_WATER)){ h.t = t; h.v = ivec3(v); h.n = n; h.m = m; return true; }
    float r = max(floor(c.g+.5), 1.);
    vec3 mn = v-(r-1.), mx = v+r, tt = (mix(mn, mx, pos)-ro)*inv;
    t = min(tt.x, min(tt.y, tt.z));
    if(t >= tEnd) return false;
    vec3 nv = clamp(floor(ro+rd*t), mn, mx-1.), out_ = mix(mn-1., mx, pos);
    if(t == tt.x){ nv.x = out_.x; n = vec3(-sign(rd.x),0.,0.); }
    else if(t == tt.y){ nv.y = out_.y; n = vec3(0.,-sign(rd.y),0.); }
    else { nv.z = out_.z; n = vec3(0.,0.,-sign(rd.z)); }
    if(any(lessThan(nv, vec3(0.))) || any(greaterThanEqual(nv, G))) return false;
    v = nv;
  }
  return false;
}
vec4 surface(Hit h){          // rgb albedo, a emission; each voxel gets one of 5 tones
  vec4 c = uPal[h.m]; float k = floor(h31(h.v)*5.)/4.;
  c.rgb *= 1.+(k-.5)*uVary[h.m]*1.5;
  if(c.a > 0.) c.a *= 1.+(k-.5)*uVary[h.m]*2.;
  return c;
}
int faceId(vec3 n){ return n.x>.5?0:n.x<-.5?1:n.y>.5?2:n.y<-.5?3:n.z>.5?4:5; }
`;

const DECODE = `
vec3 faceN(float code){ int f = int(code+.5)&7; float s = (f&1)==0?1.:-1.; return f<2?vec3(s,0,0):f<4?vec3(0,s,0):vec3(0,0,s); }
int kindOf(float code){ return int(code+.5)>>3; }   // 0 diffuse, 1 water, 2 metal
`;

// ---- pass 1: primary visibility -------------------------------------------
export const GBUFFER = HEAD + TRACE + `
uniform float uCell;
layout(location=0) out vec4 oG;    // distance, face+kind, face hash, distance along the mirror ray
layout(location=1) out vec4 oA;    // albedo, emission
void main(){
  vec3 rd = viewRay(vUv); Hit h;
  if(!trace(uCam, rd, 1e4, false, h)){ oG = vec4(-1.,0.,0.,-1.); oA = vec4(0.); return; }
  int kind = h.m==M_WATER ? 1 : h.m==M_METAL ? 2 : 0;
  vec3 x = uCam+rd*h.t; float rt = -1.;
  if(kind > 0){
    vec3 n = kind==1 ? rippleNormal(x) : h.n; Hit r;
    vec3 rr = reflect(rd, n); if(kind==1) rr.y = abs(rr.y);
    if(trace(x+h.n*.003, rr, 1e4, false, r)) rt = r.t;
  }
  int f = faceId(h.n);
  ivec3 key = h.v*8+f;
  if(uCell > 0.){ ivec3 q = ivec3(floor((x-h.n*.01)*uCell)); key = q*8+f; }
  oG = vec4(h.t, float(f+kind*8), h31(key)*8192.+1., rt);
  oA = kind==0 ? surface(h) : vec4(1.,1.,1.,0.);
}`;

// ---- pass 2: path tracing, one path per pixel per frame ---------------------
export const LIGHT = HEAD + TRACE + DECODE + `
uniform sampler2D tG; uniform int uFrame, uBounces, uLightN; uniform float uCell;
uniform vec4 uL[16]; uniform vec3 uLC[16];
layout(location=0) out vec4 oF;    // firelight irradiance, a = share from flame lobe A
layout(location=1) out vec4 oO;    // moon, sky and small lights
layout(location=2) out vec4 oV;    // fog in-scatter (fire, moon), luminance moments
uint S; int gDim = 0; vec4 gRot;
float rnd(){ S = pcg(S); return float(S>>8u)/16777216.; }
// first dimensions walk a golden-ratio sequence over time, the rest are plain random
vec2 rnd2(){ if(gDim < 2){ vec2 r = fract((gDim==0?gRot.xy:gRot.zw)+float(uFrame&4095)*(gDim==0?vec2(.7548776662,.5698402910):vec2(.8191725134,.6710436067))); gDim++; return r; } return vec2(rnd(), rnd()); }

vec3 cosDir(vec3 n, vec2 u){ float a = u.x*2.*PI, z = u.y*2.-1., r = sqrt(max(0.,1.-z*z)); return normalize(n*1.0001+vec3(r*cos(a), r*sin(a), z)); }
vec3 firePoint(vec2 u, out float lobe){
  float a = u.x*2.*PI, h = u.y, r = 3.2*(1.-.75*h)*sqrt(rnd());
  vec3 o = vec3(cos(a)*r, 3.+h*h*9., sin(a)*r);
  lobe = clamp(.5+dot(o.xz, vec2(.35,-.2)), 0., 1.);
  return FIRE+o;
}
vec3 sunPoint(){ float a = rnd()*2.*PI, r = sqrt(rnd())*.022; vec3 u = normalize(cross(uSunDir, vec3(.3,1.,.2))), w = cross(uSunDir, u); return normalize(uSunDir+(u*cos(a)+w*sin(a))*r); }
bool blocked(vec3 o, vec3 d, float t, bool wet){ Hit h; return trace(o, d, t, wet, h); }

// Irradiance at x by next-event estimation to every light, then follow the path.
void gather(vec3 x, vec3 n, bool wet, vec3 T, inout vec4 F, inout vec3 O){
  for(int b=0;b<=uBounces;b++){
    float cap = b==0 ? 1e4 : 6.;
    float lobe; vec3 q = firePoint(rnd2(), lobe), l = q-x; float d2 = dot(l,l), d = sqrt(d2), c = dot(n,l)/d;
    if(c > 0. && !blocked(x, l/d, d, wet)){ vec3 e = T*FIRE_COL*min(FIRE_E*c/(d2+8.), cap); F.rgb += e; F.a += lum(e)*lobe; }
    // second shadow ray: the sun or moon, or one small light chosen by resampling
    float wSum = 0.; int pick = -1; vec3 pc = vec3(0.);
    for(int i=0;i<uLightN;i++){
      vec3 v = uL[i].xyz-x; float r2 = dot(v,v), k = max(dot(n,v),0.)/(sqrt(r2)*(r2+uL[i].w)); vec3 e = uLC[i]*k; float w = lum(e);
      wSum += w; if(w > 0. && rnd()*wSum < w){ pick = i; pc = e/w; }
    }
    vec3 sd = sunPoint(); float sc = max(dot(n,sd),0.), sw = lum(uSunCol)*sc, total = sw+wSum;
    if(total > 0.){
      float ps = b==0 ? clamp(sw/total,.25,.75) : sw/total; if(wSum<=0.) ps = 1.; if(sw<=0.) ps = 0.;
      if(rnd() < ps){ if(!blocked(x, sd, 1e4, wet)) O += T*uSunCol*sc/ps; }
      else { vec3 v = uL[pick].xyz-x; float r = length(v); if(!blocked(x, v/r, max(r-1.8,.01), wet)) O += T*min(pc*wSum/(1.-ps), vec3(cap)); }
    }
    if(b == uBounces) return;
    vec3 dir = cosDir(n, rnd2()); Hit h;
    if(!trace(x, dir, 1e4, wet, h)){ O += T*sky(dir); return; }
    if(h.m == M_WATER || h.m == M_METAL) T *= .3; else T *= surface(h).rgb;
    n = h.n; x = x+dir*h.t+n*.003;
  }
}
float mist(vec3 p){ return uFog*(.35+1.1*exp(-max(p.y-13.,0.)/11.))*(.55+.9*vnoise(p*.07+vec3(uTime*.05,0.,uTime*.03))); }
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 g = texelFetch(tG, px, 0);
  uint s0 = pcg(uint(px.x)+pcg(uint(px.y)*8191u)); S = s0; gRot = vec4(rnd(),rnd(),rnd(),rnd()); S = pcg(s0^uint(uFrame)*2654435769u);
  vec3 rd = viewRay(vUv); vec4 F = vec4(0.); vec3 O = vec3(0.);
  float tMax = g.x > 0. ? g.x : missDist(rd);

  // single scattering: equi-angular samples around the flames, uniform for the moon
  float D = dot(FIRE+vec3(0.,6.,0.)-uCam, rd), H = max(length(uCam+rd*D-FIRE-vec3(0.,6.,0.)), .5);
  float a0 = atan(-D/H), a1 = atan((tMax-D)/H), tt = H*tan(mix(a0,a1,rnd())), lobe; vec3 p = uCam+rd*(D+tt);
  vec3 q = firePoint(vec2(rnd(),rnd()), lobe)-p; float qd = length(q); vec2 V = vec2(0.);
  if(D+tt > 0. && !blocked(p, q/qd, qd, false)) V.x = min(mist(p)*FIRE_E/(qd*qd+20.)*(a1-a0)*(H*H+tt*tt)/H, 40.)*exp(-uFog*(D+tt)*.5)*.25;
  float ts = rnd()*tMax; p = uCam+rd*ts;
  float mu = dot(rd, uSunDir), hg = .25+.75*.51/pow(1.49-1.4*mu, 1.5);
  if(!blocked(p, sunPoint(), 1e4, false)) V.y = mist(p)*tMax*hg*exp(-uFog*ts*.5)*.25;

  if(g.x > 0.){
    vec3 n = faceN(g.y), x = uCam+rd*g.x; int kind = kindOf(g.y);
    if(kind == 0){
      if(uCell > 0.){            // light whole texels: jitter the shading point across the cell
        vec3 r = vec3(rnd(),rnd(),rnd()), c = (floor((x-n*.01)*uCell)+r)/uCell;
        x = mix(c, floor(x+.5), abs(n));
      }
      gather(x+n*.003, n, x.y < WATER_Y-.01, vec3(1.), F, O);
    } else {
      vec3 rn = kind==1 ? rippleNormal(x) : normalize(n+(vec3(rnd(),rnd(),rnd())-.5)*.12);
      float fr = kind==1 ? fresnel(-dot(rd,rn)) : 1.;
      for(int s=0;s<3-kind;s++){
        bool under = s==1; vec3 dir = under ? refract(rd, rn, .75) : reflect(rd, rn); Hit h;
        if(!under && kind==1) dir.y = abs(dir.y);
        vec3 w = kind==2 ? vec3(.82,.85,.9) : vec3(under ? 1.-fr : fr), o = x+(under ? -.003 : .003)*n;
        if(!trace(o, dir, 1e4, under, h)) continue;
        if(under) w *= exp(-h.t*vec3(.24,.10,.085));
        vec4 c = surface(h); if(h.m==M_WATER) c = vec4(.02,.03,.03,0.);
        if(c.a > 0.) O += w*c.rgb*c.a;
        gather(o+dir*h.t+h.n*.003, h.n, under, w*c.rgb, F, O);
      }
    }
  }
  float L = min(lum(F.rgb+O), 60.); if(!(L < 1e5)){ F = vec4(0.); O = vec3(0.); L = 0.; }
  oF = F; oO = vec4(O, 1.); oV = vec4(V, L, L*L);
}`;

// ---- pass 3: temporal reprojection and accumulation -------------------------
export const ACCUM = HEAD + DECODE + `
uniform sampler2D tG, tGp, tF, tO, tV, hF, hO, hV; uniform mat4 uPrevVP; uniform vec3 uPrevCam; uniform mat3 uPrevRot;
uniform float uStatic, uMaxF, uMaxO; uniform vec2 uRes;
layout(location=0) out vec4 oF; layout(location=1) out vec4 oO; layout(location=2) out vec4 oV;
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 g = texelFetch(tG, px, 0);
  vec4 F = texelFetch(tF,px,0), O = texelFetch(tO,px,0), V = texelFetch(tV,px,0), pf = vec4(0.), po = vec4(0.), pv = vec4(0.); float w = 0.;
  if(uStatic > .5){ pf = texelFetch(hF,px,0); po = texelFetch(hO,px,0); pv = texelFetch(hV,px,0); w = 1.; }
  else {
    vec3 rd = viewRay(vUv), x = uCam+rd*(g.x > 0. ? g.x : 200.), n = faceN(g.y); vec4 c = uPrevVP*vec4(x,1.);
    vec2 f = (c.xy/c.w*.5+.5)*uRes-.5; ivec2 b = ivec2(floor(f)); f = fract(f);
    if(c.w > 0.) for(int i=0;i<4;i++){
      ivec2 o = ivec2(i&1,i>>1), q = b+o; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(uRes)))) continue;
      vec4 r = texelFetch(tGp,q,0); float k = (o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.001;
      if((r.x > 0.) != (g.x > 0.)) continue;
      if(g.x > 0. && r.z != g.z){
        if(int(r.y+.5) != int(g.y+.5)) continue;
        vec2 m = ((vec2(q)+.5)/uRes*2.-1.)*uTan; vec3 y = uPrevCam+normalize(uPrevRot*vec3(m,-1.))*r.x;
        if(abs(dot(n,y-x)) > .3 || length(y-x) > 1.5+g.x*.012) continue;
      }
      pf += k*texelFetch(hF,q,0); po += k*texelFetch(hO,q,0); pv += k*texelFetch(hV,q,0); w += k;
    }
    if(w > .01){ pf /= w; po /= w; pv /= w; } else { pf = po = pv = vec4(0.); }
  }
  float N = (w > .01 ? po.a : 0.)+1.;
  if(g.x > 0. && kindOf(g.y)==1) N = min(N, 14.);
  if(uStatic < .5) N = min(N, 90.);
  N = min(N, uMaxF);
  float aF = 1./N, aO = 1./min(N, uMaxO);
  oF = mix(pf, F, aF); oO = vec4(mix(po.rgb, O.rgb, aO), N); oV = mix(pv, V, vec4(aF, aO, aF, aF));
}`;

// ---- pass 4: variance-guided a-trous filter, run several times ---------------
export const ATROUS = HEAD + DECODE + `
uniform sampler2D tG, tF, tO, tV; uniform int uStep; uniform vec2 uRes;
layout(location=0) out vec4 oF; layout(location=1) out vec4 oO; layout(location=2) out vec4 oV;
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 g = texelFetch(tG,px,0), F = texelFetch(tF,px,0), O = texelFetch(tO,px,0), V = texelFetch(tV,px,0);
  float N = O.a, l0 = lum(F.rgb+O.rgb), var = V.z;
  if(uStep == 1){ var = max(V.w-V.z*V.z, 0.)/max(N,1.); if(N < 5.) var = max(var, (l0*l0+.02)*(1.-N/6.)); }
  vec3 rd = viewRay(vUv), x = uCam+rd*g.x, n = faceN(g.y); int kind = kindOf(g.y); bool hit = g.x > 0.;
  float sL = 2.2*sqrt(var)+.012*l0+1e-4, vKeep = exp(-N/70.);
  vec4 sF = F*.25, sO = vec4(O.rgb*.25, var*.0625); float w = .25, wv = .25; vec2 sV = V.xy*.25;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    if(i==0&&j==0) continue;
    ivec2 q = px+ivec2(i,j)*uStep; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(uRes)))) continue;
    float k = (i==0||j==0) ? .125 : .0625; vec4 r = texelFetch(tG,q,0), v = texelFetch(tV,q,0);
    float zr = r.x > 0. ? r.x : 260., zg = hit ? g.x : 260., kv = k*exp(-abs(zr-zg)/(zg*.12+3.))*vKeep;
    sV += kv*v.xy; wv += kv;
    if(!hit || r.x < 0. || int(r.y+.5) != int(g.y+.5) || (kind==1 && uStep>2)) continue;
    vec4 f = texelFetch(tF,q,0), o = texelFetch(tO,q,0);
    if(r.z != g.z){
      vec3 y = uCam+viewRay((vec2(q)+.5)/uRes)*r.x;
      k *= exp(-abs(dot(n,y-x))*2.5)*exp(-abs(lum(f.rgb+o.rgb)-l0)/sL);
    }
    float vq = uStep==1 ? max(v.w-v.z*v.z,0.)/max(o.a,1.) : v.z;
    sF += k*f; sO.rgb += k*o.rgb; sO.a += k*k*vq; w += k;
  }
  oF = sF/w; oO = vec4(sO.rgb/w, N); oV = vec4(sV/wv, sO.a/(w*w), 0.);
}`;

// ---- pass 5: put light, albedo, sky, fog and flames together -----------------
export const COMPOSITE = HEAD + DECODE + `
uniform sampler2D tG, tA, tF, tO, tV; uniform vec3 uFireA, uFireB; uniform float uFlame, uStars, uSunSize; uniform int uView;
out vec4 o;
vec3 skyFull(vec3 d){
  vec3 c = sky(d); if(d.y < 0.) return c;
  // stars live on a coarse grid so they are square, like everything else
  vec3 a = abs(d); vec2 p = (a.x>a.y&&a.x>a.z ? d.yz/a.x : a.y>a.z ? d.xz/a.y : d.xy/a.z)*150.; float side = a.x>a.y&&a.x>a.z?d.x:a.y>a.z?2.:d.z+5.;
  ivec3 id = ivec3(floor(p), int(floor(side*1.01))); float r = h31(id), b = h31(id.zxy+7);
  if(r > .9935) c += uStars*mix(vec3(.6,.75,1.2), vec3(1.2,.95,.7), b)*(.25+3.*pow(b,5.))*(.7+.3*sin(uTime*(1.+b*3.)+b*40.))*smoothstep(0.,.25,d.y);
  vec3 u = normalize(cross(vec3(0,1,0), uSunDir)), v = cross(uSunDir, u); vec2 m = vec2(dot(d,u), dot(d,v))/uSunSize;
  if(dot(d,uSunDir) > 0.){ vec2 k = (floor(m*8.)+.5)/8.; if(length(k) < 1.){
    float cr = uStars > .2 ? .72+.28*step(.42, vnoise(vec3(k*2.6+4.,2.))) : 1.;
    c = uSunCol*cr*(uStars > .2 ? 22. : 12.); } }
  return c;
}
// Voxel flames: a noise field evaluated once per half-voxel cell and marched with a DDA.
vec4 flame(vec3 ro, vec3 rd, float tMax){
  vec3 lo = FIRE+vec3(-7.,-1.,-7.), hi = FIRE+vec3(7.,21.,7.); rd = mix(rd, vec3(1e-5), lessThan(abs(rd), vec3(1e-5)));
  vec3 inv = 1./rd, a = (lo-ro)*inv, b = (hi-ro)*inv, n = min(a,b), f = max(a,b);
  float t = max(max(n.x,n.y),max(n.z,0.)), e = min(min(f.x,f.y),min(f.z,tMax)); if(t >= e) return vec4(0.);
  const float C = .5; vec3 p = (ro+rd*(t+.001))/C, c = floor(p), st = sign(rd), dt = abs(inv)*C, nx = (c+step(0.,rd)-ro/C)*C*inv;
  vec3 sum = vec3(0.); float T = 1., q = floor(uTime*14.)/14.;
  for(int i=0;i<90;i++){
    vec3 r = (c+.5)*C-FIRE; float y = r.y/(15.*uFlame), rad = length(r.xz);
    if(y < 1.35 && rad < 6.5){
      float sway = (vnoise(vec3(q*1.7, r.y*.12-q*1.5, 3.))-.5)*r.y*.42, sway2 = (vnoise(vec3(9., r.y*.12-q*1.4, q*1.6))-.5)*r.y*.42;
      vec3 s = r+vec3(sway,0.,sway2);
      float nz = vnoise(vec3(s.x*.48, s.y*.26-q*4.6, s.z*.48))*.65+vnoise(vec3(s.x*.95+7., s.y*.5-q*7.5, s.z*.95))*.35;
      float w = 4.6*sqrt(uFlame)*(1.-smoothstep(-.15,1.25,y))*smoothstep(-.18,.12,y)+.4;
      float heat = 1.15-length(s.xz)/w*.72-max(y,0.)*.62+(nz-.5)*1.75;
      if(heat > .30){
        heat = floor(heat*7.)/7.;
        vec3 col = heat > .95 ? vec3(9.5,6.6,2.3) : heat > .8 ? vec3(8.2,3.9,.75) : heat > .65 ? vec3(6.6,2.2,.26) : heat > .5 ? vec3(4.6,1.05,.09) : vec3(2.2,.30,.03);
        float al = heat > .65 ? .42 : .26; sum += T*al*col; T *= 1.-al; if(T < .04) break;
      }
    }
    float m = min(nx.x,min(nx.y,nx.z)); if(m > e) break; vec3 k = vec3(equal(nx, vec3(m))); if(k.x>0.) k.yz = vec2(0.); else if(k.y>0.) k.z = 0.;
    c += k*st; nx += k*dt;
  }
  return vec4(sum*(.6+.4*uFlame), 1.-T);
}
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 g = texelFetch(tG,px,0), al = texelFetch(tA,px,0), F = texelFetch(tF,px,0), O = texelFetch(tO,px,0), V = texelFetch(tV,px,0);
  vec3 rd = viewRay(vUv), c; float a = clamp(F.a/max(lum(F.rgb),1e-6),0.,1.); vec3 fire = F.rgb*mix(uFireB,uFireA,a), L = fire+O.rgb;
  bool hit = g.x > 0.; vec3 n = faceN(g.y);
  if(uView == 2){ o = vec4(hit ? n*.5+.5 : vec3(.02), 1.); return; }
  if(uView == 3){ o = vec4(hit ? vec3(.25)*L : vec3(0.), 1.); o.rgb += V.x*FIRE_COL*uFireA*.5; return; }
  if(hit){
    int kind = kindOf(g.y); float em = al.a; if(em > 4.) em *= .55+.6*vnoise(floor(uCam+rd*g.x-n*.1)*.6+vec3(0.,uTime*1.3,0.));
    c = al.rgb*(L+em);
    if(kind > 0){
      vec3 x = uCam+rd*g.x, rn = kind==1 ? rippleNormal(x) : n, rr = reflect(rd,rn); if(kind==1) rr.y = abs(rr.y);
      float fr = kind==1 ? fresnel(-dot(rd,rn)) : .85;
      vec4 fl = flame(x, rr, g.w > 0. ? g.w : 1e4); if(g.w < 0.) c += fr*skyFull(rr);
      c = c*(1.-fl.a*fr)+fl.rgb*fr;
    }
  } else c = skyFull(rd);
  float tz = hit ? g.x : missDist(rd)*(1.-.75*smoothstep(.25,.6,rd.y)), Tr = exp(-uFog*tz*.62);
  c = c*Tr+(uHor*.45+uZen*.3)*(1.-Tr);
  c += V.x*FIRE_COL*mix(uFireA,uFireB,.5)+V.y*uSunCol;
  vec4 fl = flame(uCam, rd, hit ? g.x : 1e4);
  o = vec4(c*(1.-fl.a)+fl.rgb, 1.);
}`;

// ---- embers and fireflies: three.js points, depth-tested against the G-buffer --
export const SPARK_VERT = `precision highp float;
in vec3 position; in vec4 color; uniform mat4 modelViewMatrix, projectionMatrix; uniform float uPx; out vec4 vC; out float vT;
void main(){ vec4 v = modelViewMatrix*vec4(position,1.); vC = color; vT = length(v.xyz); gl_Position = projectionMatrix*v; gl_PointSize = clamp(floor(uPx*color.a/-v.z+.5), 1., 5.); }`;
export const SPARK_FRAG = `precision highp float; precision highp sampler2D;
in vec4 vC; in float vT; uniform sampler2D tG; out vec4 o;
void main(){ float d = texelFetch(tG, ivec2(gl_FragCoord.xy), 0).x; if(d > 0. && d < vT-.4) discard; o = vec4(vC.rgb, 0.); }`;

// ---- bloom and final grade ----------------------------------------------------
export const DOWN = `precision highp float; precision highp sampler2D; in vec2 vUv; uniform sampler2D tC; uniform vec2 uTexel; uniform float uFirst; out vec4 o;
vec3 s(float x,float y){ vec3 c = texture(tC, vUv+vec2(x,y)*uTexel).rgb; if(uFirst > .5){ float m = max(c.r,max(c.g,c.b)); c *= smoothstep(.25,1.6,m); c = min(c, vec3(14.)); } return c; }
void main(){ o = vec4((s(0.,0.)*4.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.)+2.*(s(-1.5,0.)+s(1.5,0.)+s(0.,-1.5)+s(0.,1.5)))/16., 1.); }`;
export const UP = `precision highp float; precision highp sampler2D; in vec2 vUv; uniform sampler2D tC, tB; uniform vec2 uTexel; out vec4 o;
void main(){ vec3 c = vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c += texture(tC, vUv+vec2(x,y)*uTexel).rgb*float((2-abs(x))*(2-abs(y))); o = vec4(texture(tB,vUv).rgb+c/16.*.85, 1.); }`;
export const FINAL = `precision highp float; precision highp sampler2D; in vec2 vUv; uniform sampler2D tC, tB; uniform vec2 uRes, uCanvas; uniform float uPixel, uExposure, uBloom, uRetro; uniform int uView; out vec4 o;
vec3 aces(vec3 c){   // Stephen Hill's fit of the ACES reference transform
  c = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;
  c = (c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c, 0., 1.);
}
float bayer(ivec2 p){ int v = 0; for(int i=0;i<3;i++){ int x = (p.x>>i)&1, y = (p.y>>i)&1; v |= ((x^y)<<(5-2*i))|(y<<(4-2*i)); } return (float(v)+.5)/64.; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy/uPixel); vec2 uv = (vec2(p)+.5)/uRes;
  vec3 c = texelFetch(tC, min(p, ivec2(uRes)-1), 0).rgb;
  if(uView == 2){ o = vec4(c,1.); return; }
  c += texture(tB, uv).rgb*uBloom;
  vec2 q = uv-.5; c *= 1.-dot(q,q)*.75;
  c = aces(c*uExposure);
  c = mix(12.92*c, 1.055*pow(max(c,1e-5),vec3(1./2.4))-.055, step(.0031308,c));
  float d = bayer(p)-.5;
  if(uRetro > .5){ vec3 lv = vec3(11.,11.,9.); c = floor(c*lv+.5+d*.8)/lv; } else c += d/200.;
  o = vec4(c, 1.);
}`;
