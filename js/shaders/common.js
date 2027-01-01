// GLSL shared by every pass.
export const HEAD = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
uniform float uTime, uFrame, uWindT, uWet, uRain, uPuddle; uniform vec2 uRes; uniform vec3 uCam; uniform vec4 uWind, uPlayer;
#define PI 3.14159265
float sat(float x){ return clamp(x,0.,1.); } vec3 sat3(vec3 x){ return clamp(x,0.,1.); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float dith(vec2 p){ return ign(p+5.588238*mod(uFrame,64.)); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h12(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h31(float p){ vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);
 return mix(mix(mix(h12(a),h12(a+vec2(1,0)),f.x),mix(h12(a+vec2(0,1)),h12(a+vec2(1,1)),f.x),f.y),mix(mix(h12(b),h12(b+vec2(1,0)),f.x),mix(h12(b+vec2(0,1)),h12(b+vec2(1,1)),f.x),f.y),f.z); }
vec2 octE(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return e*.5+.5; }
vec3 octD(vec2 e){ e=e*2.-1.; vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return normalize(n); }
// expanding rings left by drops, as a height gradient (xz). p in metres.
vec2 ripples(vec2 p,float amt){ vec2 g=vec2(0.); for(int l=0;l<2;l++){ float s=l==0?5.5:8.5; vec2 q=p*s+float(l)*17.3,c=floor(q); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=c+vec2(i,j); float r=h12(o+float(l)*9.1),t=uTime*(1.05+.5*r)+r*13.; vec2 h=h22(o+floor(t)*7.7); if(h.x*.999>amt) continue; float a=fract(t); vec2 d=q-(o+.2+.6*h22(o+floor(t)*3.1)); float L=length(d)+1e-4,w=(L-a*1.05)*13.; g+=d/L*sin(w)*exp(-w*w*.16)*(1.-a)*(1.-a); } } return g; }
`;
// wind: whole-stem sway + travelling gusts + leaf flutter + drops knocking leaves + the walker pushing through
export const WIND = /* glsl */`
uniform vec4 uSway;                      // height, sway amplitude, flutter amplitude, compliance to the player
float gustAt(vec2 p){ vec2 q=p*.05-uWind.xy*uWindT*.35; return .5+.5*sin(q.x*1.7+1.3*sin(q.y*2.1+uWindT*.21))*sin(q.y*1.3+1.7*sin(q.x*.9-uWindT*.13)); }
vec3 wind(vec3 w,vec3 root,vec3 n,float h,float flex,float ph,float seed){
 float g=gustAt(root.xz),s=uWind.z*(.22+.78*g),k=sat(h/uSway.x); k*=k;
 float a=uWindT*(.62+.3*fract(seed*7.31))+seed*40.; vec3 o=vec3(0.);
 o.xz+=uWind.xy*(s*1.1+.35*s*sin(a*1.9)+.1*sin(a))*k*uSway.y; o.xz+=vec2(-uWind.y,uWind.x)*(.35*s+.06)*sin(a*1.31+1.)*k*uSway.y;
 float f=uWindT*(3.1+1.7*fract(ph*5.7))+ph*6.283+dot(w,vec3(1.1,.7,.9)); float e=flex*flex;
 o+=n*(sin(f)+.5*sin(f*2.17+1.3))*e*uSway.z*(.1+1.1*s); o.y+=sin(f*.53+2.)*e*uSway.z*(.14+1.2*s);
 float q=uTime*(.5+.9*fract(ph*13.7+seed))+ph*31.+seed*7.; o.y-=step(.35,h11(floor(q)+ph*97.))*uRain*e*uSway.z*1.6*exp(-fract(q)*7.)*cos(fract(q)*26.);
 vec2 d=w.xz-uPlayer.xz; float r=length(d)+1e-3,p=smoothstep(uPlayer.w,.12,r)*uSway.w*sat(h*1.6)*(1.-smoothstep(1.7,2.5,w.y-uPlayer.y)); o.xz+=d/r*p*.38; o.y-=p*.16;
 return o; }
mat3 rotI(vec3 r){ float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y),e=cos(r.z),f=sin(r.z); return mat3(a,0,-b,0,1,0,b,0,a)*mat3(1,0,0,0,c,d,0,-d,c)*mat3(e,f,0,-f,e,0,0,0,1); }
`;
export const INST_VS = (shadow, leaf) => /* glsl */`${HEAD}${WIND}
in vec3 position,normal; in vec2 uv; in vec4 aDat,iA,iB; uniform mat4 uVP; uniform vec4 uFade;
out vec2 vUv; flat out float vL;
${shadow ? '' : 'out vec3 vN,vW,vQ; out vec3 vD; flat out vec3 vF;'}
void main(){ mat3 R=rotI(iB.xyz); vec3 lp=position*iA.w, r=R*lp, n=R*normal, w=iA.xyz+r; float d=distance(iA.xz,uCam.xz);
 w+=wind(w,iA.xyz,n,r.y,${leaf ? 'aDat.y' : '0.'},aDat.w,iB.w); vUv=uv; vL=aDat.x;
 gl_Position=uVP*vec4(w,1.);
 ${shadow ? '' : `float fi=uFade.y>0.?sat((d-uFade.x)/(uFade.y-uFade.x)):1., fo=1.-sat((d-uFade.z)/(uFade.w-uFade.z)); vN=n; vW=w; vQ=r; vD=vec3(aDat.y,aDat.z,r.y); vF=vec3(fi,fo,iB.w); if(fi<=0.||fo<=0.) gl_Position=vec4(2.,2.,2.,1.);`} }`;
export const QUAD_VS = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
