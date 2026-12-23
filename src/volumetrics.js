// Sky, supercell, precipitation and tornado: one front-to-back ray march.
//
//  noise bake     128^3 tiling Perlin-Worley, once at start-up
//  macro bake     160x160x56 volume following the storm: signed distance to every cloud mass in the
//                 region, sun transmittance, sky visibility, softness. A few slices are refreshed per
//                 frame, so towers grow, anvils spread and shadows move for almost no cost.
//  march          low-resolution, sphere-traced through the macro volume, detail from noise,
//                 analytic wall cloud / funnel / debris cloud / rain curtains
//  resolve        temporal reprojection; the composite pass (pipeline.js) upsamples against depth
import { T, pass, blit, half } from './gl.js';
import { SHAPES } from './storm.js';
import { lerp } from './util.js';

export const MAC = { N: 160, H: 56, SIZE: 72000, LOW: -750, HIGH: 15200 };

export const NOISE_FRAG = /* glsl */`
in vec2 vUv; out vec4 o; uniform float uZ;
vec3 h3(ivec3 c, int per){ c = ((c % per) + per) % per; uvec3 q = uvec3(c) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = q.x ^ q.y ^ q.z; uvec3 r = n * uvec3(1597334673u, 3812015801u, 2798796415u); r ^= r >> 15; r *= 2246822519u; return vec3(r) / 4294967295.; }
float worley(vec3 p, int per){ p *= float(per); ivec3 c = ivec3(floor(p)); vec3 f = fract(p); float d = 1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 g = ivec3(x,y,z); vec3 r = vec3(g) + h3(c+g, per) - f; d = min(d, dot(r,r)); } return 1. - sqrt(d); }
float perlin(vec3 p, int per){ p *= float(per); ivec3 c = ivec3(floor(p)); vec3 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.); float v = 0.;
  for(int i=0;i<8;i++){ ivec3 g = ivec3(i&1,(i>>1)&1,(i>>2)&1); vec3 w = mix(1.-u, u, vec3(g)); v += w.x*w.y*w.z*dot(h3(c+g, per)*2.-1., f - vec3(g)); } return v; }
void main(){ vec3 p = vec3(vUv, uZ);
  float pf = 0., a = .5; int fr = 4; for(int i=0;i<4;i++){ pf += a*perlin(p, fr); fr *= 2; a *= .5; } pf = clamp(pf*1.25 + .5, 0., 1.);
  float w1 = worley(p,4), w2 = worley(p,9), w3 = worley(p,18), w4 = worley(p,30);
  float bill = w1*.55 + w2*.28 + w3*.17;                       // billows: big cauliflower lobes
  float pw = clamp((pf - (1.-bill)*.62) / .62 + .22, 0., 1.);
  o = vec4(pw, bill, w2*.5 + w3*.32 + w4*.18, pf); }`;

// shared by bake and march
const COMMON = /* glsl */`
precision highp sampler3D;
#define PI 3.14159265
uniform sampler3D tNoise; uniform vec3 uS; uniform float uBase, uM, uWall, uSpin, uTime, uType; uniform vec2 uAx; uniform vec3 uSun; uniform vec4 uCells[3]; uniform vec2 uMacC;
const float MSIZE = ${MAC.SIZE}., MLOW = ${MAC.LOW}., MHIGH = ${MAC.HIGH}.;
float sq(float x){ return x*x; }
float sat(float x){ return clamp(x,0.,1.); }
float smin(float a,float b,float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
vec3 macUV(vec3 p){ vec2 q = (p.xz-uMacC)/MSIZE+.5; return vec3(q, (p.y-uS.y-uBase-MLOW)/(MHIGH-uBase-MLOW)); }
`;

const MACRO_FRAG = /* glsl */`${COMMON}
in vec2 vUv; out vec4 o; uniform float uZ, uCu, uAlto;
float ell(vec3 p, vec3 r){ float k0 = length(p/r), k1 = length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-5); }
float soft;                                                       // 0 crisp convection .. 1 fibrous ice
float supercell(vec3 p, float m, float S, bool full, float bump){             // p: x downshear, y above ground, z right of shear
  float b = uBase, g = smoothstep(.08,.8,m), H = mix(b+1500., 12600., g)*mix(.8,1.,S);
  float h = p.y, k = sat((h-b)/(H-b)); vec2 ax = p.xz - vec2(1.,-.18)*pow(k,1.7)*2300.*g; float r = length(ax);
  float R = S*mix(1500., mix(3700.,2900.,smoothstep(0.,.35,k)) + 900.*smoothstep(.55,1.,k), g);
  float an = atan(ax.y, ax.x); R *= 1. + .10*sin(an*3.+k*7.+1.) + .07*sin(an*5.-k*13.);
  float d = smax(r-R, h-H, 1700.);
  d = smin(d, ell(vec3(ax.x-200.,h-H-100.,ax.y), vec3(2300.,1500.,2200.)*S), 700.);                         // overshooting dome
  if(full){
    // shoulder towers feeding the main updraft
    d = smin(d, ell(vec3(p.x+2300.,h-b-2600.*g,p.z-1900.), vec3(1900.,3300.*g+500.,1700.)), 500.);
    d = smin(d, ell(vec3(p.x-600.,h-b-2900.*g,p.z-2700.), vec3(1700.,2800.*g+400.,1500.)), 450.);
    // broad rain-free base and forward-flank deck
    float deck = ell(vec3(p.x-1500.,h-b-1500.,p.z+500.), vec3(6900.,2500.,5300.)*mix(.35,1.,g)); 
    float ffd = ell(vec3(p.x-6600.,h-b-2300.,p.z+3300.), vec3(7600.,3900.,5600.)*mix(.2,1.,smoothstep(.35,.9,m)));
    d = smin(d, smin(deck, ffd, 1500.), 900.);
    // flanking line stepping down to the south-west
    for(int i=0;i<5;i++){ float f = float(i); vec2 c = vec2(-.86,.52)*(3700.+f*2050.) + vec2(0.,350.*sin(f*2.3)); float top = mix(6600.,1500.,f/4.)*mix(.35,1.,g);
      d = smin(d, ell(vec3(p.x-c.x,h-b-top*.42,p.z-c.y), vec3(1700.-f*170.,top*.62,1550.-f*170.)), 420.); }
    // inflow band curling in from the east-south-east
    vec2 q = p.xz; float s = sat((q.x*.80+q.y*.60-1500.)/9500.); vec2 ce = vec2(.80,.60)*(1500.+s*9500.) + vec2(-.6,.8)*sin(s*2.6)*1500.; 
    d = smin(d, length(vec2(length(q-ce)*.55, h-b-330.))-mix(520.,120.,s)*g, 600.);
  }
  d -= bump*mix(500.,1500.,k); float a = smoothstep(.42,.95,m);
  if(a>.01){ // anvil: thin, enormous, sheared downwind, with a crisp back edge
    vec3 q = vec3(p.x-(7600.*a+800.), h-(H-700.), p.z+1400.); float e = length(q.xz/(vec2(18500.,11500.)*S*(.25+.75*a)));
    float th = mix(1150.,160.,smoothstep(0.,1.,e)); float dn = (e-1.)*7000.*S; float da = smax(dn, abs(q.y-260.*e*e)-th, 500.);
    float w = smoothstep(500.,-900.,da-d); soft = max(soft, w*smoothstep(2500.,5200.,r)); d = smin(d, da, 1300.);
  }
  return d;
}
float macro(vec3 w){
  soft = 0.; float h = w.y-uS.y; vec2 l = w.xz-uS.xz; vec3 p = vec3(dot(l,uAx), h, dot(l,vec2(-uAx.y,uAx.x)));
  vec4 n = texture(tNoise, vec3(w.xz/21000., h/19000.)+.13);
  float bump = (n.w-.5);
  float d = supercell(p + vec3(n.x-.5,0.,n.z-.5)*900., uM, 1., true, bump*smoothstep(uBase+200.,uBase+2500.,h));
  for(int i=0;i<3;i++){ vec4 c = uCells[i]; vec2 q = w.xz-c.xy; if(dot(q,q) > 6.4e8) continue; vec3 pc = vec3(dot(q,uAx), h, dot(q,vec2(-uAx.y,uAx.x))); d = min(d, supercell(pc, c.z, c.w, false, bump)); }
  // fair-weather cumulus and mid-level cloud
  vec4 c1 = texture(tNoise, vec3((w.xz-uTime*vec2(9.,-4.))/30000., .37)); float cu = (.80-uCu*.32 - c1.x*.75 - c1.y*.22)*4200. + max(0.,h-uBase-250.)*1.35;
  d = min(d, max(cu, 700.-length(l)*.05));
  vec4 c2 = texture(tNoise, vec3((w.xz-uTime*vec2(16.,-6.))/52000., .71)); float al = max(abs(h-5600.-900.*c2.w)-260., (.86-uAlto*.6-c2.x)*6000.);
  if(al<d){ soft = max(soft,.75); d = al; }
  return smax(d, uBase-h, 140.);                                  // everything convective is cut off flat at the condensation level
}
float opt(float d){ return sat((-230.-d)/800.); }
void main(){
  float h = uBase+MLOW+(uZ)*(MHIGH-uBase-MLOW); vec3 p = vec3(uMacC.x+(vUv.x-.5)*MSIZE, uS.y+h, uMacC.y+(vUv.y-.5)*MSIZE);
  float d = macro(p), sf = soft; 
  float ts = 0., t = 160., st = 260.; for(int i=0;i<11;i++){ vec3 q = p+uSun*t; if(q.y-uS.y>MHIGH) break; ts += opt(macro(q))*st*mix(1.,.45,soft); t += st; st *= 1.36; }
  float ta = 0.; t = 250.; st = 520.; for(int i=0;i<5;i++){ vec3 q = p+vec3(.12,1.,-.1)*t; if(q.y-uS.y>MHIGH) break; ta += opt(macro(q))*st*mix(1.,.4,soft); t += st; st *= 1.5; }
  o = vec4(d/1000., exp(-ts/950.), exp(-ta/1700.), sf); }`;

const MEDIUM = /* glsl */`${COMMON}
uniform sampler3D tMacro; uniform sampler2D tSky, tEnv; uniform vec3 uSunC, uSunHi, uAmbT, uAmbH, uGroundC, uFlashC; uniform vec4 uFlash[3];
uniform vec4 uTG, uTC, uTR, uTD, uTX, uTM; uniform vec3 uDustC; uniform float uHookR, uHaze, uFrame;
// uTG xyz ground point, w on | uTC xyz cloud point, w tip | uTR base, top, curve, soft | uTD dust radius, height, amount, I | uTX bend, spin, seedAngle, windV | uTM multi, n, multiSpin, debris
vec2 eq(vec3 d){ return vec2(atan(d.z,d.x)/(2.*PI)+.5, acos(clamp(d.y,-1.,1.))/PI); }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }

vec4 M; float gB; // last macro sample, last detail value
float cloudDist(vec3 p, float h, float dist, bool fine){
  M = texture(tMacro, macUV(p)); float d = M.r*1000.; vec2 l = p.xz-uS.xz; float r = length(l);
  float low = 430.*uWall, wr = max(1250., uTR.y*1.9); bool core = r < wr*4.5 && h < uBase+3600.;
  if(core){
    // wall cloud: the lowered, rotating plinth under the updraft
    if(uWall>.02){ float k = sat((h-uBase+low)/max(low,1.)), ew = 1.+.16*sin(atan(l.y,l.x)*2.+uSpin*2.1)+.08*sin(atan(l.y,l.x)*5.+uSpin*3.7);
      float cr = length(p.xz-uTC.xz)/(uTR.y*1.5+120.); low += 110.*uTG.w*(1.-uTC.w)*exp(-cr*cr); float dw = smax(r-mix(wr*.66,wr*1.75,k*sqrt(k))*ew, uBase-low-h, 130.); dw = max(dw, h-uBase-500.); d = smin(d, dw, 260.);
      vec2 tl = vec2(dot(l,uAx), dot(l,vec2(-uAx.y,uAx.x))); vec2 td = normalize(vec2(.72,-.70)); float s = clamp(dot(tl,td),0.,wr+2100.); // tail cloud
      d = smin(d, length(vec2(length(tl-td*s), (h-uBase+low*.42)*1.7))-mix(330.,90.,s/(wr+2100.))*uWall, 220.); }
    // clear slot carved by the rear-flank downdraft
    vec2 a = vec2(dot(l,uAx), dot(l,vec2(-uAx.y,uAx.x))); float an = atan(a.y,-a.x); 
    d += 620.*uWall*exp(-sq((r-wr*1.75)/(wr*.42)))*smoothstep(-.7,.1,an)*smoothstep(2.3,1.2,an)*smoothstep(uBase+1300.,uBase+200.,h)*uType;
  }
  if(d > 900.) return d-420.;
  float under = smoothstep(uBase+500.,uBase-50.,h), sf = M.a;
  vec3 q = p + vec3(uTime*-3.,0.,uTime*1.5)*sf; q.y -= uTime*2.2*(1.-under)*(1.-sf);
  vec4 a = texture(tNoise, q/vec3(8200.,6900.,8200.)); 
  float disp = (a.y-.52)*mix(1450.,560.,under)*mix(1.,.16,sf) + (a.x-.5)*mix(300.,420.,sf);
  if(core){ // updraft banding: the corkscrew look of a rotating storm
    float th = atan(l.y,l.x), ph = h/mix(560.,410.,sat(uType-1.)) + (th+uSpin*2.6)/(2.*PI); float w = abs(fract(ph)-.5)*2.; w = w*w*(3.-2.*w);
    disp += (w-.5)*mix(170.,330.,sat(uType-1.))*smoothstep(wr*4.5,wr*2.2,r)*smoothstep(uBase-400.,uBase+250.,h)*smoothstep(uBase+3600.,uBase+1500.,h);
  }
  if(!fine) return d-disp;
  float fade = 1.-smoothstep(16000.,42000.,dist); vec4 b; gB = .5;
  if(core && h < uBase+1700.){ // rotate detail with the mesocyclone, two overlapping phases so shear never winds up
    float w = .055*smoothstep(wr*4.,wr*.5,r)*(.4+uWall), Pd = 46., f1 = fract(uTime/Pd), f2 = fract(uTime/Pd+.5);
    vec2 q1 = rot(l,(f1-.5)*Pd*w), q2 = rot(l,(f2-.5)*Pd*w); vec3 sc = vec3(1500.,900.,1500.); 
    b = mix(texture(tNoise, vec3(q1.x,h-uTime*3.,q1.y)/sc), texture(tNoise, vec3(q2.x,h-uTime*3.,q2.y)/sc+.37), abs(f1-.5)*2.);
  } else b = texture(tNoise, q/vec3(1950.,1700.,1950.)+.21);
  gB = b.y*.6+b.z*.4; disp += ((b.y-.5)*mix(430.,260.,under) + (b.z-.5)*130.)*mix(1.,.30,sf)*max(fade,.25*(1.-sf));
  if(sf>.3) disp += sf*(a.z-.55)*mix(0.,700.,smoothstep(.0,-.5,M.r*.5+.1))*step(h,11200.);     // mammatus under the anvil
  if(dist<9000.) disp += (texture(tNoise, q/vec3(430.,360.,430.)).z-.5)*110.*(1.-dist/9000.)*(1.-sf*.6);
  return d-disp;
}

float gRD; float rainMap(vec2 xz){ // mirrors Storm.rainAt
  vec2 l = xz-uS.xz, q = vec2(dot(l,uAx), dot(l,vec2(-uAx.y,uAx.x))); float hp = step(uType,.5), lp = step(1.5,uType);
  vec4 n = texture(tNoise, vec3(xz/9200., .5)); 
  float e = length((q+vec2(-mix(4700.,3600.,hp),mix(3500.,2300.,hp)))/vec2(5800.,4000.)) + (n.w-.5)*.42;
  float r = (1.-smoothstep(.42,1.,e))*mix(1.,.3,lp);
  float d = length(q), psi = mod(-atan(q.y,q.x),2.*PI), Rh = uHookR*(1.55-.62*sat((psi-.9)/3.4)), w = uHookR*mix(.24,.4,hp);
  gRD = min((e-1.12)*3700., abs(d-Rh)-2.1*w); float hk = exp(-sq((d-Rh)/w))*smoothstep(.6,1.3,psi)*(1.-smoothstep(mix(3.7,5.2,hp),mix(4.6,6.1,hp),psi))*mix(mix(.8,1.,hp),.12,lp)*(.45+1.1*n.w);
  return sat(max(r,hk*smoothstep(.75,.95,uM))*smoothstep(.45,.8,uM)); }

// ---------------------------------------------------------------- tornado
vec2 torAxis(float k){ vec2 a = mix(uTG.xz,uTC.xz,k*k*(3.-2.*k)*.55+k*.45); float s = sin(k*PI*min(1.,.6+uTX.x*.55)*1.7+uTX.z+uTime*.07), c = sin(k*PI*1.3+uTX.z*2.1-uTime*.05); float A = uTX.x*95.*sin(min(k,1.)*PI); return a+vec2(s,c)*A; }
float torRad(float k){ float fl = smoothstep(.72,1.12,k); return mix(uTR.x,uTR.y,pow(sat(k),uTR.z)) + uTR.y*.30*fl*fl; }
vec4 torNoise(float th, float r, float h, float R, float w, float str){ // cylindrical, helical, two-phase swirl
  float P = 5.5, f1 = fract(uTime/P), f2 = fract(uTime/P+.5), tl = max(R,18.)*2.1; float hx = h/tl*str - uTime*.05*uTX.w/tl*2.;
  float a = th/(2.*PI)*3. + h/tl*.42;
  vec4 A = texture(tNoise, vec3(a+(f1-.5)*P*w, hx, r/tl*.9)), B = texture(tNoise, vec3(a+(f2-.5)*P*w+.31, hx+.43, r/tl*.9)); float m = abs(f1-.5)*2.; 
  vec4 n = mix(A,B,m); return (n-.5)*(1.+.42*(1.-abs(m-.5)*2.))+.5; }
struct Tor { float cond, dust, r, R, k, step; vec2 q; };
Tor tornado(vec3 p, float t){
  Tor o; o.cond = o.dust = 0.; float h = p.y-uTG.y, Hc = uTC.y-uTG.y; float k = h/Hc; o.k = k; vec2 q = p.xz-torAxis(clamp(k,0.,1.2)); float r = length(q); o.q = q; o.r = r;
  float R = torRad(k), tip = uTC.w; R *= smoothstep(tip-.03,tip+.22,k+.0001); if(tip<.02) R = torRad(k); o.R = R;
  float hd = h/uTD.y, Rd = uTD.x*(.62+.62*sqrt(max(hd,0.)));
  float outer = max(R*1.5+14., hd<4.5 ? Rd*1.55*step(.02,uTD.z) : 0.); 
  if(uTD.z>.02 && hd<.7) outer = max(outer, uTD.x*2.6);
  if(r>outer){ o.step = max((r-outer)*.8, 14.+t*.004); return o; }
  if(k>1.1 || h<-6.){ o.step = 60.; return o; }
  float th = atan(q.y,q.x), wv = uTX.w; float w = clamp(wv/(2.*PI*max(R,25.)),.02,.55);
  o.step = clamp(min(abs(r-R)*.45+R*.07+3., max(R,uTD.x*.5)*.16+3.), 2.5+t*.0035, 70.); if(r>max(R*1.4,Rd*1.3)) o.step = max(o.step, uTD.x*.3);
  // condensation funnel (optionally split into sub-vortices orbiting the main axis)
  vec2 qq = q; float RR = R, thh = th;
  if(R > .5){
    vec4 n = torNoise(th, r, h, R, w*3., .55);
    float amp = uTR.w*(1.+.9*smoothstep(.35,0.,k)); float disp = ((n.y-.5)*1.1+(n.z-.5)*.7)*R*amp; 
    float d = r-R-disp;
    if(uTM.x>.03 && k<.8){ float sg = 2.*PI/uTM.y, a = th+uTM.z+k*2.2; float a0 = (fract(a/sg+.5)-.5)*sg; vec2 c = vec2(cos(a0),sin(a0))*r-vec2(R*.62,0.); float rs = R*(.20+.2*k)*(1.+(n.y-.5)*.9);
      float ds = length(c)-rs; float sel = uTM.x*smoothstep(.8,.45,k); d = mix(d, min(ds, d+R*.75), sel); }
    float ew = max(R*(.10+uTR.w*.42), 5.); float c = smoothstep(ew*.35,-ew,d);
    float strong = smoothstep(.35,.8,uTD.w); c *= mix(smoothstep(-.02,.16,k), 1., strong); 
    c *= .55+.9*n.x; c *= smoothstep(1.08,.90,k); o.cond = c*clamp(11./max(R,14.),.02,.5);
    // ragged scud torn off the edge
    o.cond += smoothstep(ew*3.2,0.,d)*sat(n.x*2.2-1.35)*.16*uTR.w*clamp(9./max(R,14.),.01,.3);
  }
  // debris cloud: soil, crops, timber
  if(uTD.z>.02){
    float pw = clamp(wv/(uTD.x*2.),.05,1.4); vec4 n = torNoise(th*1., r*.8, h*1.25, uTD.x*.8, pw*.55, .8); vec4 n2 = texture(tNoise, vec3(rot(q,uTime*pw*.35),h*1.2-uTime*wv*.12).xzy/max(uTD.x*1.25,90.));
    float bill = n.y*.55+n2.y*.45; float e = r/(Rd*(1.+.55*(bill-.5)*2.));
    float body = smoothstep(1.12,.45,e)*exp(-max(hd,0.)*1.15)*smoothstep(3.2,1.6,hd); 
    float dd = sat(body*1.9-(1.-bill)*1.05+.12*smoothstep(.5,0.,hd));
    float skirt = exp(-max(h,0.)/(8.+uTD.y*.11))*smoothstep(uTD.x*2.6,uTD.x*.7,r)*sat(n.x*1.9-.55+.4*sin(th*3.+log(max(r,1.))*5.+uTime*pw*3.))*.55;       // inflow streamers
    float sheath = smoothstep(R*1.35+10.,R*.9,r)*smoothstep(.75,.05,k)*sat(n.x*1.6-.45)*.35*smoothstep(.45,.95,uTD.w);
    o.dust = (dd*1.25+skirt+sheath)*uTD.z*clamp(3.6/max(uTD.x*.5,24.),.006,.11);
  }
  return o;
}
float cyl(vec2 q, vec2 s, float R){ float b = dot(q,s), c = dot(q,q)-R*R, D = b*b-c; if(D<=0.) return 0.; D = sqrt(D); return max(0.,-b+D)-max(0.,-b-D); }

uniform float uOver; // rain overhead means cloud overhead: no blue may leak through
vec3 skyCol(vec3 rd){ vec3 c = textureLod(tSky, eq(normalize(vec3(rd.x,max(rd.y,.012),rd.z))), 0.).rgb; float up = smoothstep(.02,.35,rd.y)*uOver; return mix(c, vec3(.92,.98,1.)*dot(c,vec3(.3333))*.45, up); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }

int CNT;
void march(vec3 ro, vec3 rd, float tmax, vec2 px, out vec3 L, out float Tr, out float zm){
  L = vec3(0.); Tr = 1.; zm = 0.; float zw = 1e-4; float j = fract(ign(px)+uFrame*.61803399), j2 = fract(ign(px.yx+17.)+uFrame*.7548777);
  float y0 = uS.y+uBase+MLOW+20., y1 = uS.y+MHIGH-100.; float t = 0.; vec3 sky = skyCol(rd); float cs = dot(rd,uSun);
  float hg = .55+.62*pow(max(cs,0.),5.)+1.5*pow(max(cs,0.),40.)+.12*cs*cs; tmax = min(tmax, 62000.);
  vec2 rc = uS.xz+uAx*3000.+vec2(-uAx.y,uAx.x)*-1900.; vec2 torB = (uTG.xz+uTC.xz)*.5; float torBR = length(uTG.xz-uTC.xz)*.5+max(uTR.y*3.,uTD.x*2.8)+uTX.x*110.;
  vec3 envU = textureLod(tEnv, vec2(.5,.12), 6.).rgb; bool first = true;
  for(int i=0;i<STEPS;i++){ CNT = i;
    vec3 p = ro+rd*t; float h = p.y-uS.y; float ds = 7000.; float sg = 0., sT = 0., flT = 1.; vec3 S = vec3(0.); vec4 mac = vec4(1.); 
    // --- cloud
    if(p.y<y0){ if(rd.y>.0005) ds = min(ds, max((y0-p.y)/rd.y+5., 60.)); mac = texture(tMacro, macUV(vec3(p.x,y0+40.,p.z)+vec3(uSun.x,0.,uSun.z)*(y0-p.y)/max(uSun.y,.1))); }
    else if(p.y>y1){ if(rd.y>=0.) break; ds = min(ds,(p.y-y1)/-rd.y+20.); }
    else {
      float d = cloudDist(p,h,t,true); mac = M; float mn = 42.+t*.0065; 
      if(d>0.) ds = min(ds, max(d*.78, mn)); else {
        float sf = M.a, ew = mix(95.,900.,sf); float den = smoothstep(0.,ew,-d); float sig = den*mix(.021,.0042,sf); ds = min(ds, mn*mix(1.,2.2,sf));
        if(sig>1e-5){
          vec4 m0 = M; float b0 = gB; float d1 = cloudDist(p+uSun*170.,h+uSun.y*170.,t,t<20000.), Ts = m0.g; float d2 = texture(tMacro, macUV(p+uSun*520.)).r*1000.-150.;
          float tau = max(-d1,0.)/130.*mix(1.,.35,sf)+max(-d2,0.)/650.*mix(1.,.3,sf); float lit = .72*exp(-tau*1.15)+.28*exp(-tau*.22);
          float rim = sat(d1-d)/1.; lit *= .72+.28*smoothstep(-60.,170.,d1-d);
          float hi = sat((h-1200.)/8500.); vec3 sun = mix(uSunC,uSunHi,hi)*Ts*lit*hg;
          float up = m0.b, un = smoothstep(uBase+900.,uBase-100.,h); float relief = .66+.62*smoothstep(-120.,140.,d1-d+(1.-uSun.y)*40.); float tex = mix(1., .34+1.35*smoothstep(.36,.64,b0), un);
          vec3 amb = uAmbT*(.10+.62*up)*(.75+.25*hi) + uAmbH*(.085+.20*(1.-un)*(.3+.7*up)) + uGroundC*un*.20; amb *= mix(1.,relief,.8)*tex;
          amb *= mix(vec3(1.), vec3(.80,1.,.93), un*.45*uM);
          S += (sun*1.0+amb)*sig; flT = .25+1.5*smoothstep(.34,.68,b0); sg += sig; mac = m0;
        } } }
    // --- rain shafts
    if(h<uBase+150.){ float rb = length(p.xz-rc)-10800.; if(rb>0.) ds = min(ds, max(rb*.9,220.)); else {
        float r = rainMap(p.xz-uAx*(uBase-h)*-.22); ds = min(ds, max(150.+t*.10, gRD*.85)); if(r>.004){ vec4 n = texture(tNoise, vec3(p.xz/2300.,h/16000.)); 
          float sig = r*r*(.0008+.0021*r)*(.30+1.4*n.x)*smoothstep(uBase+150.,uBase-120.,h); 
          vec3 e = textureLod(tEnv, eq(normalize(vec3(rd.x,.42,rd.z))), 4.6).rgb*.62+envU*.30; e *= mix(vec3(1.),vec3(.80,.98,.92),r*.6); 
          e += uSunC*mac.g*(.07+.5*pow(max(cs,0.),6.)); S += e*sig; sg += sig; } } }
    // --- tornado
    if(uTG.w>.5 && h<uBase+240.){ float db = length(p.xz-torB)-torBR; if(db>0.) ds = min(ds, max(db*.95,18.)); else {
        Tor o = tornado(p,t); ds = min(ds,o.step); float sc = o.cond, sd = o.dust; 
        if(sc+sd>1e-6){ sT = sc+sd;
          vec2 nq = o.q/max(o.r,1.); vec3 nn = normalize(vec3(nq.x,.28,nq.y)); vec2 sh = uSun.xz; float hr = length(sh);
          float ch = cyl(o.q, sh/max(hr,.01), max(o.R*1.02,2.))/max(hr,.2), cd = cyl(o.q, sh/max(hr,.01), uTD.x*1.1)*exp(-max(p.y-uTG.y,0.)/uTD.y)/max(hr,.2);
          float self = exp(-ch*clamp(5./max(o.R,14.),.004,.2)-cd*uTD.z*.0048);
          vec3 e = textureLod(tEnv, eq(nn), 4.7).rgb, e2 = textureLod(tEnv, eq(normalize(vec3(nq.x,.6,nq.y))), 6.).rgb;
          float dep = sat((o.R-o.r)/max(o.R*.5,8.)); vec3 amb = (e*.56+e2*.20)*(1.-.62*dep)*mix(1.,.55,smoothstep(.45,.95,o.k)); vec3 sun = uSunC*mac.g*self*(.50+.95*pow(max(cs,0.),5.)+.2*max(0.,dot(nn,uSun)));
          S += (amb+sun)*(sc*vec3(.93,.94,.95) + sd*uDustC*1.25); sg += sc+sd; } } }
    if(first){ first = false; t += ds*j*.9; ds *= .1; if(sg<=0.){ if(t>tmax) break; continue; } }
    ds *= (.82+.36*j2)*(1.+max(0.,float(i)-float(STEPS)*.35)*.11); ds = min(ds, tmax-t+1.);
    if(sg>1e-7){
      vec3 fl = vec3(0.); for(int k=0;k<3;k++) if(uFlash[k].w>.003){ vec3 q = (p-uFlash[k].xyz)/vec3(1.,1.25,1.); float d2 = dot(q,q); float q1 = 1./(1.+d2/3.2e6); fl += uFlashC*uFlash[k].w*(q1*q1+.045/(1.+d2/2.6e7)); } fl *= flT;
      S += fl*(sg-.72*sT); float a = exp(-sg*ds); float ae = exp(-t*uHaze*exp(-max(h,0.)/5200.)); vec3 c = mix(sky, S/sg, ae); L += Tr*(1.-a)*c; zw += Tr*(1.-a); zm += Tr*(1.-a)*t; Tr *= a;
    }
    t += ds; if(Tr<.012){ Tr = 0.; break; } if(t>=tmax) break;
  }
  zm /= zw;
}
`;

const MARCH_FRAG = /* glsl */`${MEDIUM}
in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 oz;
uniform sampler2D tDepth; uniform mat4 uInvVP; uniform vec3 uCam; uniform vec2 uNF; uniform mat4 uInvP;
void main(){ float z = texelFetch(tDepth, ivec2(vUv*vec2(textureSize(tDepth,0))), 0).r; 
  vec4 f = uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 rd = normalize(f.xyz/f.w-uCam); float tm = 1e6;
  if(z<1.){ vec4 v = uInvP*vec4(vUv*2.-1.,z*2.-1.,1.); tm = length(v.xyz/v.w); }
  vec3 L; float T, zm; march(uCam, rd, tm, gl_FragCoord.xy, L, T, zm); o = vec4(L,T);
#ifdef DBG
 o = vec4(vec3(float(CNT)/float(STEPS)),0.);
#endif
 oz = vec4(zm, min(tm,6e4), 0., 1.); }`;

const ENV_FRAG = /* glsl */`${MEDIUM}
in vec2 vUv; out vec4 o; uniform vec3 uCam; uniform vec3 uEnvFlash;
void main(){ float th = vUv.y*PI, ph = (vUv.x-.5)*2.*PI; vec3 rd = vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph)); vec3 L; float T, zm;
  vec3 r2 = rd; float g = smoothstep(.0,-.10,rd.y); if(rd.y<.006) r2 = normalize(vec3(rd.x,.006,rd.z)); 
  march(uCam, r2, 6e4, gl_FragCoord.xy, L, T, zm); vec3 c = skyCol(r2)*T+L; vec3 gr = uGroundC; o = vec4(mix(c, gr, g), 1.); if(any(isnan(o))||any(isinf(o))) o = vec4(0.,0.,0.,1.); o = min(o, vec4(60.)); }`;

const RESOLVE_FRAG = /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 oz; uniform sampler2D tCur, tCurZ, tHist, tHistZ; uniform mat4 uInvVP, uPrevVP; uniform vec3 uCam; uniform float uBlend;
void main(){ ivec2 c = ivec2(gl_FragCoord.xy), mx = textureSize(tCur,0)-1; vec4 cur = texelFetch(tCur,c,0), z = texelFetch(tCurZ,c,0); vec4 m1 = vec4(0.), m2 = vec4(0.); float n = 0.; 
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ ivec2 q = clamp(c+ivec2(x,y),ivec2(0),mx); float dz = texelFetch(tCurZ,q,0).y; if(abs(dz-z.y)>.6*min(dz,z.y)+20.) continue; vec4 s = texelFetch(tCur,q,0); m1 += s; m2 += s*s; n++; } n = max(n,1.); m1 /= n; m2 = sqrt(max(m2/n-m1*m1,0.));
  vec4 f = uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 rd = normalize(f.xyz/f.w-uCam); float d = z.x>1.? z.x : z.y; vec4 q = uPrevVP*vec4(uCam+rd*d,1.); vec2 pv = q.xy/q.w*.5+.5;
  float b = uBlend; if(q.w<=0.||any(lessThan(pv,vec2(0.)))||any(greaterThan(pv,vec2(1.)))) b = 0.;
  vec4 h = texture(tHist,pv), hz = texture(tHistZ,pv); if(abs(hz.y-z.y)>.25*max(z.y,30.) && min(hz.y,z.y)<4000.) b *= .25;
  h = clamp(h, m1-m2*1.35-.004, m1+m2*1.35+.004); o = mix(cur,h,b); if(any(isnan(o))||any(isinf(o))) o = vec4(0.,0.,0.,1.); oz = vec4(mix(z.x,hz.x,b*.5), z.y, 0., 1.); }`;

// clear-air atmosphere, single scattering plus a cheap multiple-scattering floor
const ATMO = /* glsl */`
const vec3 BR = vec3(5.8e-6,13.5e-6,33.1e-6); const float RE = 6.36e6, RA = 6.42e6;
float hitS(vec3 o, vec3 d, float R){ float b = dot(o,d), c = dot(o,o)-R*R; float D = b*b-c; return D<0.? 0. : -b+sqrt(D); }
vec2 dens(float h){ return exp(-max(h,0.)/vec2(8000.,1600.)); }`;
const SKY_FRAG = /* glsl */`${ATMO}
in vec2 vUv; out vec4 o; uniform vec3 uSun; uniform float uMie, uE, uNight; 
void main(){ float th = vUv.y*3.14159265, ph = (vUv.x-.5)*6.2831853; vec3 rd = vec3(sin(th)*cos(ph), max(cos(th),.004), sin(th)*sin(ph)); rd = normalize(rd); vec3 ro = vec3(0.,RE+300.,0.);
  float L = min(hitS(ro,rd,RA), 4.2e5), N = 24.; vec2 od = vec2(0.); vec3 R = vec3(0.), M = vec3(0.), MS = vec3(0.); float tp = 0.; float BM = 4.4e-6*uMie;
  for(float i=0.;i<N;i++){ float t = L*pow((i+.5)/N,2.), dt = L*(pow((i+1.)/N,2.)-pow(i/N,2.)); vec3 p = ro+rd*t; float h = length(p)-RE; vec2 dn = dens(h); od += dn*dt; 
    float ls = hitS(p,uSun,RA); vec2 ol = vec2(0.); for(float k=0.;k<6.;k++){ vec3 q = p+uSun*ls*(k+.5)/6.; ol += dens(length(q)-RE)*ls/6.; } float under = smoothstep(-.10,.02,dot(normalize(p),uSun)+h*4e-6);
    vec3 tau = BR*(od.x+ol.x)+BM*1.1*(od.y+ol.y)+vec3(.65e-6,1.88e-6,.085e-6)*(od.x+ol.x)*.9; vec3 T = exp(-tau)*under; R += T*dn.x*dt; M += T*dn.y*dt;
    MS += exp(-(BR*od.x+BM*od.y))*dn.x*dt*exp(-BR*ol.x*.35)*under; }
  float mu = dot(rd,uSun), g = .76; float pr = .0596831*(1.+mu*mu), pm = .1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  vec3 c = uE*(R*BR*pr + M*BM*pm + MS*BR*.030); c += vec3(.0009,.0014,.0031)*uNight*(.45+.5*(1.-rd.y)); o = vec4(c,1.); }`;

/** CPU twin of the sky shader for the handful of colours the lights need */
export function sunTransmittance(sy, alt, mie) {
  const RE = 6.36e6, RA = 6.42e6, BR = [5.8e-6, 13.5e-6, 33.1e-6], OZ = [.65e-6, 1.88e-6, .085e-6], BM = 4.4e-6 * mie; const oy = RE + alt, sx = Math.sqrt(Math.max(0, 1 - sy * sy));
  const b = oy * sy, D = Math.sqrt(b * b - oy * oy + RA * RA), L = -b + D; let r = 0, m = 0; const N = 24;
  for (let i = 0; i < N; i++) { const t = L * (i + .5) / N, x = sx * t, y = oy + sy * t, h = Math.max(0, Math.hypot(x, y) - RE); r += Math.exp(-h / 8000) * L / N; m += Math.exp(-h / 1600) * L / N; }
  const horizon = Math.min(1, Math.max(0, (sy + .03) / .05)); return BR.map((v, i) => Math.exp(-(v * r + OZ[i] * r * .9 + BM * 1.1 * m)) * horizon);
}

export class Volumetrics {
  constructor(renderer, U) {
    this.r = renderer; this.U = U;
    const o3 = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, generateMipmaps: false };
    const mk3 = (n, d, o) => { const t = new T.WebGL3DRenderTarget(n, n, d, o); t.texture.wrapR = o.wrapS; t.texture.minFilter = t.texture.magFilter = T.LinearFilter; return t; };
    this.noise = mk3(128, 128, { ...o3, type: T.UnsignedByteType, format: T.RGBAFormat });
    const cl = { ...o3, type: T.HalfFloatType, format: T.RGBAFormat, wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping };
    this.mac = [mk3(MAC.N, MAC.H, cl), mk3(MAC.N, MAC.H, cl)]; this.macC = [new T.Vector2(), new T.Vector2()]; this.cur = 0; this.slice = 0;
    this.sky = half(256, 128, { wrapS: T.RepeatWrapping });
    this.env = [0, 1].map(() => half(256, 128, { wrapS: T.RepeatWrapping, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter })); this.envI = 0; this.strip = 0; this.ENVN = 8;
    U.tNoise.value = this.noise.texture; U.tMacro.value = this.mac[0].texture; U.tSky.value = this.sky.texture; U.tEnv.value = this.env[0].texture;
    this.mNoise = pass(NOISE_FRAG, { uZ: { value: 0 } });
    this.uMacW = { value: new T.Vector2() };
    this.mMacro = pass(MACRO_FRAG, { ...U, uZ: { value: 0 }, uMacC: this.uMacW }); this.mSky = pass(SKY_FRAG, U);
    this.uOverE = { value: 0 }; this.mEnv = pass(ENV_FRAG, { ...U, uOver: this.uOverE, uFlash: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, 0)) } }, { defines: { STEPS: 56 } }); // lightning is added as its own light, so a strobe never sticks in the sky capture
  }
  *bakeNoise() { for (let z = 0; z < 128; z++) { this.mNoise.uniforms.uZ.value = (z + .5) / 128; blit(this.r, this.mNoise, this.noise, z); if (z % 8 === 7) yield z / 128; } }
  bakeSky() { blit(this.r, this.mSky, this.sky); }
  /** refresh n slices of the back volume; swap when it is complete */
  bakeMacro(n) {
    for (let i = 0; i < n; i++) {
      const w = 1 - this.cur; if (this.slice === 0) { this.macC[w].set(this.U.uS.value.x + 3000, this.U.uS.value.z - 1000); this.uMacW.value.copy(this.macC[w]); }
      this.mMacro.uniforms.uZ.value = (this.slice + .5) / MAC.H; blit(this.r, this.mMacro, this.mac[w], this.slice);
      if (++this.slice >= MAC.H) { this.slice = 0; this.cur = w; this.U.tMacro.value = this.mac[w].texture; this.U.uMacC.value.copy(this.macC[w]); }
    }
  }
  mips(t) { const gl = this.r.getContext(), p = this.r.properties.get(t.texture); this.r.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); this.r.state.unbindTexture(); }
  /** the capture feeds back into the storm's own ambient light, so start from black and let a few bounces converge */
  resetEnv(n = 4) { const r = this.r; r.setClearColor(0, 0); for (const t of this.env) { r.setRenderTarget(t); r.clear(true, false, false); this.mips(t); } r.setRenderTarget(null); this.strip = 0; for (let i = 0; i < n; i++) this.bakeEnv(true); }
  bakeEnv(all) {
    const w = 1 - this.envI, t = this.env[w], N = this.ENVN;
    for (let i = 0; i < (all ? N : 1); i++) {
      t.scissorTest = true; t.scissor.set(0, this.strip * 128 / N, 256, 128 / N); blit(this.r, this.mEnv, t); t.scissorTest = false;
      if (++this.strip >= N) { this.strip = 0; this.mips(t); this.envI = w; this.U.tEnv.value = t.texture; }
    }
  }
}

/** low-resolution march + temporal history for one camera */
export class VolumeView {
  constructor(renderer, U, steps, temporal = true) {
    this.r = renderer; this.temporal = temporal; this.uni = { ...U, tDepth: { value: null }, uInvVP: { value: new T.Matrix4() }, uInvP: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uNF: { value: new T.Vector2() } };
    this.m = pass(MARCH_FRAG, this.uni, { defines: { STEPS: steps } });
    this.ru = { tCur: { value: null }, tCurZ: { value: null }, tHist: { value: null }, tHistZ: { value: null }, uInvVP: this.uni.uInvVP, uPrevVP: { value: new T.Matrix4() }, uCam: this.uni.uCam, uBlend: { value: .9 } };
    this.mr = pass(RESOLVE_FRAG, this.ru); this.w = this.h = 0; this.vp = new T.Matrix4(); this.reset = true;
  }
  steps(n) { if (this.m.defines.STEPS !== n) { this.m.defines.STEPS = n; this.m.needsUpdate = true; } }
  size(w, h) {
    w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.rt?.forEach(t => t.dispose());
    this.rt = [0, 1, 2].slice(0, this.temporal ? 3 : 1).map(() => half(w, h, { count: 2 })); this.i = 1; this.reset = true;
  }
  render(cam, depthTex) {
    const u = this.uni; this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uInvVP.value.copy(this.vp).invert(); u.uInvP.value.copy(cam.projectionMatrixInverse); u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.tDepth.value = depthTex;
    blit(this.r, this.m, this.rt[0]); if (!this.temporal) return this.rt[0].textures;
    const a = this.rt[this.i], b = this.rt[3 - this.i], R = this.ru; R.tCur.value = this.rt[0].textures[0]; R.tCurZ.value = this.rt[0].textures[1]; R.tHist.value = b.textures[0]; R.tHistZ.value = b.textures[1]; { let fl = 0; for (const f of u.uFlash.value) fl += f.w; const j = Math.abs(fl - (this.fl || 0)) / (fl + (this.fl || 0) + .05); this.fl = fl; R.uBlend.value = this.reset ? 0 : lerp(.9, .45, Math.min(1, j * 3)); } this.reset = false;
    blit(this.r, this.mr, a); R.uPrevVP.value.copy(this.vp); this.i = 3 - this.i; return a.textures;
  }
}
export function stormUniforms(U, s, t) {
  const X = s.tor; U.uS.value.set(s.x, s.groundY, s.z); U.uBase.value = s.base; U.uM.value = s.m; U.uWall.value = s.wall; U.uSpin.value = s.spin; U.uTime.value = t; U.uType.value = s.cfg.type === 'hp' ? 0 : s.cfg.type === 'lp' ? 2 : 1;
  U.uAx.value.set(s.ax, s.az).normalize(); s.cells.forEach((c, i) => U.uCells.value[i].set(s.x + c.dx, s.z + c.dz, c.m, c.s)); U.uHookR.value = s.radius || 1500;
  const on = X.phase !== 'none'; U.uTG.value.set(X.gx, X.gy, X.gz, on ? 1 : 0); U.uTC.value.set(X.cx, s.groundY + s.base - 400 * s.wall + 40, X.cz, X.tip); U.uTR.value.set(X.rBase, X.rTop, X.curve, X.soft); U.uTD.value.set(X.dustR, X.dustH, X.dust, X.I);
  U.uTX.value.set(X.bend, X.spin, X.offA || 0, Math.max(12, X.V * .8)); U.uTM.value.set(X.multi, X.multiN || 4, X.spin * .55, X.debris); U.uDustC.value.set(...X.dustCol);
  s.flashes.forEach((f, i) => U.uFlash.value[i].set(f.x, f.y, f.z, f.i));
}
export const makeUniforms = () => { const v = x => ({ value: x }), V2 = () => v(new T.Vector2()), V3 = () => v(new T.Vector3()), V4 = () => v(new T.Vector4()); return {
  tNoise: v(null), tMacro: v(null), tSky: v(null), tEnv: v(null), uS: V3(), uBase: v(1000), uM: v(1), uWall: v(0), uSpin: v(0), uTime: v(0), uType: v(1), uAx: V2(), uSun: v(new T.Vector3(0, 1, 0)), uCells: v([0, 1, 2].map(() => new T.Vector4())), uMacC: V2(),
  uSunC: V3(), uSunHi: V3(), uAmbT: V3(), uAmbH: V3(), uGroundC: V3(), uFlashC: v(new T.Vector3(4.6, 5.0, 6.6)), uFlash: v([0, 1, 2].map(() => new T.Vector4())), uTG: V4(), uTC: V4(), uTR: V4(), uTD: V4(), uTX: V4(), uTM: V4(), uDustC: V3(), uHookR: v(1500), uHaze: v(1 / 52000), uFrame: v(0), uCam: V3(), uEnvFlash: V3(),
  uOver: v(0), uMie: v(1), uE: v(20), uNight: v(0), uCu: v(.5), uAlto: v(.3) }; };
