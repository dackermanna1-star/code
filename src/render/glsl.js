// Shared GLSL. Every realtime light is shadowed by sphere-tracing the building's 2D distance field.
export const NL = 8;
export const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D;
#define NL ${NL}
#define PI 3.14159265
uniform vec3 uCam; uniform float uTime, uFrame; uniform sampler2D uSdf, uTile, uNoise;
uniform vec4 uLP[NL], uLC[NL], uLD[NL]; uniform int uLN;
float ign(vec2 p){ p+=5.588238*mod(uFrame,32.); return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float sdf2(vec2 p){ return textureLod(uSdf,p/204.8,0.).r*6.375; }
float shadow2(vec2 a, vec2 b, float size, int steps){ vec2 d=b-a; float L=length(d); if(L<.35) return 1.; d/=L; float t=.06,r=1.;
  for(int i=0;i<steps;i++){ float h=sdf2(a+d*t)-.05; if(h<.01) return 0.; r=min(r,h/(size*t/L+.015)); t+=max(h*.92,.07); if(t>L-.32) break; } return smoothstep(0.,1.,r); }
vec3 lampTint(float t){ return vec3(1.+t*.06,.97-t*.03,.74-t*.27); }
vec3 blackbody(float t){ return vec3(1.,.36*t*t+.06*t,.1*t*t*t*t)*t*t; }
`;
export const LIGHTS = `
uniform sampler2D uOcc; uniform vec4 uOccR; // centre xz, half size, top y
float overhead(vec3 p, vec3 n){ p+=n*.03; vec2 uv=(p.xz-uOccR.xy)/(2.*uOccR.z)+.5; if(any(greaterThan(abs(uv-.5),vec2(.485)))) return 1.;
  float rg=uOccR.w+.1,a=ign(gl_FragCoord.xy)*6.2832,c=0.,s=0.; vec2 px=vec2(.5/uOccR.z);
  for(int i=0;i<7;i++){ float r=sqrt((float(i)+.5)/7.)*.62,t=a+float(i)*2.39996; float h=uOccR.w-textureLod(uOcc,uv+vec2(cos(t),sin(t))*r*px,0.).r*rg; if(h>p.y+.035){ s+=h; c+=1.; } }
  if(c<.5) return 1.; float rad=clamp((s/c-p.y)*.6,.025,.95),o=0.;
  for(int i=0;i<9;i++){ float r=sqrt((float(i)+.5)/9.)*rad,t=a+1.+float(i)*2.39996; float h=uOccR.w-textureLod(uOcc,uv+vec2(cos(t),sin(t))*r*px,0.).r*rg; o+=step(p.y+.035,h); }
  return 1.-o/9.*.86; }
float D_G(float nh,float r){ float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
void dynLights(vec3 p, vec3 n, vec3 gn, vec3 v, float rough, vec3 f0, inout vec3 D, inout vec3 S){
  for(int i=0;i<uLN;i++){ vec3 l=uLP[i].xyz-p; float R=uLP[i].w,d2=dot(l,l); if(d2>R*R) continue; float d=sqrt(d2); l/=d; float q=d2/(R*R),att=(1.-q*q); att=att*att/(d2+.06);
    vec4 sp=uLD[i]; if(sp.w>-1.){ float c=dot(-l,sp.xyz); att*=smoothstep(sp.w,mix(sp.w,1.,.55),c)+.012; }
    float sh=uLC[i].w>0.?shadow2(p.xz+gn.xz*.13,uLP[i].xz,uLC[i].w,13):1.; float nl=dot(n,l),w=max(0.,nl); vec3 e=uLC[i].rgb*att;
    D+=e*(w*sh+.07*(.35+.65*sh)*(1.+.4*nl)); if(sh*w>0.){ vec3 h=normalize(l+v); float nh=max(0.,dot(n,h)),vh=max(0.,dot(v,h)); float rr=max(rough,.08); S+=e*w*sh*min(D_G(nh,rr)*(f0+(1.-f0)*pow(1.-vh,5.))*.25/max(.1,mix(1.,max(dot(n,v),.05),.5)),vec3(40.)); } } }
// mirror image of the fluorescent panels, straight from the ceiling map
vec3 lampSpec(vec3 p, vec3 n, vec3 v, float rough, float Hc){ vec3 r=reflect(-v,n); if(r.y<.05) return vec3(0.); float t=(Hc-p.y)/r.y; if(t>18.||t<.02) return vec3(0.); vec2 h=p.xz+r.xz*t; float b0=.03+rough*rough*t*.9,bl=min(b0,.55),en=(bl*bl)/(b0*b0); ivec2 c=ivec2(floor(h/.6)); vec3 s=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 q=c+ivec2(x,y); vec4 k=texelFetch(uTile,ivec2(q.x&511,q.y&511),0); if(k.g<.01) continue; vec2 e=abs(h-(vec2(q)+.5)*.6)-.3; float cv=smoothstep(bl,-bl,e.x)*smoothstep(bl,-bl,e.y); s+=cv*k.g*lampTint(k.a*1.); }
  if(s.g<=0.) return s; return s*3.1*en*smoothstep(18.,9.,t)*shadow2(p.xz+n.xz*.14,h,.3,8); }
`;
