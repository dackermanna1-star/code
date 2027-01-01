// Shared GLSL: light model, fog, noise. All radiance is linear and relative to a white overcast sky = 1.
export const NL = 16;

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
#define NL ${NL}
uniform vec3 uEye;
uniform vec3 uSky;        // irradiance colour of the dome
uniform vec3 uFogC; uniform float uFogD;
uniform float uLampK, uT, uTime;
uniform vec4 uLP[NL];     // position, peak value
uniform vec3 uLC[NL];
uniform sampler2D uNoise; // tiling value noise, 4 octaves in rgba
float sq(float x){ return x*x; }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 fogged(vec3 c, float d){ c = clamp(c, 0., 40.); return mix(uFogC, c, exp(-d*uFogD)); } // one overflowing glint would smear through the bloom
// every lamp, unshadowed: what a small patch facing n would receive
vec3 lampsAt(vec3 p){ vec3 s = vec3(0); for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-p; s += uLC[i]*uLP[i].w/max(dot(l,l),.05); } return s; }
`;

export const LIT = /* glsl */`
uniform samplerCube uEnv;
const vec3 BX0 = vec3(-28.,-.5,-21.), BX1 = vec3(28.,19.,21.);
vec3 envAt(vec3 p, vec3 r, float rough){
  vec3 a = (BX1-p)/r, b = (BX0-p)/r, m = max(a,b); float t = min(min(m.x,m.y),m.z);
  vec3 q = (t > 0. && all(greaterThan(p,BX0)) && all(lessThan(p,BX1)) && r.y*t+p.y < 18.5) ? p+r*t-vec3(0.,4.,2.) : r;
  return textureLod(uEnv, q, rough*7.3).rgb;
}
struct Surf { vec3 alb; vec3 n; vec3 ng; float rough; float f0; float wrap; };
// baked = (sky, lamp rgb). The bake knows visibility, the analytic loop knows direction.
vec3 shade(Surf s, vec3 p, vec3 v, vec4 baked, out vec3 spec){
  vec3 Lk = baked.yzw*uLampK, Eg = vec3(0), En = vec3(0), sp = vec3(0);
  // normals that change within a pixel become roughness, so thin pipes do not sparkle
  vec3 nx = dFdx(s.n), ny = dFdy(s.n); float a = max(s.rough*s.rough, .02), a2 = min(a*a+min(.5*(dot(nx,nx)+dot(ny,ny)), .22), 1.), nv = max(dot(s.n,v), .04);
  for(int i=0;i<NL;i++){
    vec3 l = uLP[i].xyz-p; float d2 = max(dot(l,l), .04); float e = uLP[i].w/d2; if(e < .0015) continue; l *= inversesqrt(d2);
    vec3 c = uLC[i]*e; float g = max(dot(s.ng,l),0.), nl = dot(s.n,l); Eg += c*g; En += c*max((nl+s.wrap)/(1.+s.wrap),0.); nl = max(nl,0.);
    vec3 h = normalize(l+v); float nh = max(dot(s.n,h),0.), dn = nh*nh*(a2-1.)+1.; float D = a2/(dn*dn), k = a*.5+.02;
    float F = s.f0+(1.-s.f0)*pow(1.-max(dot(h,v),0.),5.); sp += c*min(D*F*.25*nl/((nl*(1.-k)+k)*(nv*(1.-k)+k)), 60.);
  }
  a = sqrt(a2); float V = clamp(lum(baked.yzw)/max(lum(Eg),1e-4), 0., 1.);
  Lk = max(Lk*.25, Lk+V*(En-Eg)*uLampK);
  float up = .5+.5*s.n.y, ug = .5+.5*s.ng.y; float sk = baked.x*clamp((up+.25)/(ug+.25), .45, 1.35);
  float F = s.f0+(max(1.-s.rough,s.f0)-s.f0)*pow(1.-nv,5.);
  vec3 r = reflect(-v, s.n); r.y = max(r.y, -.2);
  spec = sp*V*uLampK + envAt(p, r, s.rough)*F*clamp(baked.x*1.6+.15*lum(baked.yzw),0.,1.);
  return s.alb*(uSky*sk+Lk);
}
`;

export const TBN = /* glsl */`
vec3 bump(vec3 n, vec3 p, vec2 uv, vec2 m){
  vec3 dx = dFdx(p), dy = dFdy(p); vec2 tx = dFdx(uv), ty = dFdy(uv); float det = tx.x*ty.y-tx.y*ty.x; if(abs(det) < 1e-14) return n;
  vec3 T = (dx*ty.y-dy*tx.y)/det, B = (dy*tx.x-dx*ty.x)/det; T = T-n*dot(n,T); B = B-n*dot(n,B);
  T /= max(length(T),1e-5); B /= max(length(B),1e-5); return normalize(n*sqrt(max(1.-dot(m,m),.05))+T*m.x+B*m.y);
}
`;
