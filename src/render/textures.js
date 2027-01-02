// Procedural material library. Everything the building is made of is synthesised on the
// GPU at start-up: no image files. One RGBA8 array: R albedo (x2), G roughness, BA normal.
import { program, finish, texture, target, bind, TRI_VS } from './gl.js';

const NOISE = `
uint hu(uvec3 p){p=p*uvec3(1597334673u,3812015801u,2798796415u);uint n=p.x^p.y^p.z;n=(n^(n>>15))*2246822519u;n^=n>>13;n*=3266489917u;return n^(n>>16);}
float H(ivec2 p,ivec2 per,int s){p=((p%per)+per)%per;return float(hu(uvec3(uvec2(p),uint(s))))/4294967295.;}
float vn(vec2 p,ivec2 per,int s){vec2 i=floor(p),f=p-i;ivec2 q=ivec2(i);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(H(q,per,s),H(q+ivec2(1,0),per,s),f.x),mix(H(q+ivec2(0,1),per,s),H(q+ivec2(1,1),per,s),f.x),f.y);}
float fbm(vec2 u,ivec2 per,int s,int o){float a=.5,t=0.,w=0.;vec2 p=u*vec2(per);for(int i=0;i<o;i++){t+=a*vn(p,per,s+i*17);w+=a;a*=.5;p*=2.;per*=2;}return t/w;}
// pits: cells of N, probability pr, max radius R (cell units). returns depth
float pits(vec2 u,int N,int s,float pr,float R){vec2 p=u*float(N);ivec2 c=ivec2(floor(p));float o=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=c+ivec2(x,y);float e=H(q,ivec2(N),s);if(e>pr)continue;
  vec2 j=vec2(H(q,ivec2(N),s+1),H(q,ivec2(N),s+2));float k=H(q,ivec2(N),s+3);float r=R*(.18+.82*k*k*k);vec2 d=p-vec2(q)-.15-.7*j;d.x*=1.+.5*(j.x-.5);
  o=max(o,smoothstep(r,r*.45,length(d))*(.5+.5*j.y));}return o;}
vec3 cells(vec2 u,int N,int s){vec2 p=u*float(N);ivec2 c=ivec2(floor(p));float a=9.,b=9.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=c+ivec2(x,y);vec2 j=vec2(H(q,ivec2(N),s),H(q,ivec2(N),s+1));float d=length(p-vec2(q)-j);if(d<a){b=a;a=d;id=H(q,ivec2(N),s+2);}else if(d<b)b=d;}return vec3(a,b,id);}
`;

const SURF = `
uniform int uL;in vec2 vUv;out vec4 o;
void main(){vec2 u=vUv;float a=.5,r=.5,h=0.;
if(uL==0){ // cast concrete
 float c=fbm(u,ivec2(3),1,5),m=fbm(u,ivec2(10),2,5),f=fbm(u,ivec2(80),3,4),s=fbm(u,ivec2(26,2),5,4),g=vn(u*420.,ivec2(420),9);
 float p=max(pits(u,34,20,.34,.17),pits(u,90,30,.30,.20)*.8);
 a=.5+(c-.5)*.34+(m-.5)*.30+(f-.5)*.16+(s-.5)*.12+(g-.5)*.06;a+=smoothstep(.54,.68,m)*smoothstep(.46,.62,c)*.055;a*=1.-p*.62;
 h=c*1.2+m*.8+f*.42+g*.10-p*1.5;r=.62-(m-.5)*.9+(f-.5)*.5+p*.3;
}else if(uL==1){ // board-marked concrete
 float N=18.,x=u.x*N;float id=floor(x);float fx=x-id;float t=H(ivec2(id,0),ivec2(18,1),41),t2=H(ivec2(id,0),ivec2(18,1),42);
 float w=fbm(vec2(u.x,u.y+t),ivec2(54,3),43,4);float ln=.5+.5*sin((fx*3.+w*5.+t*9.)*12.);float fi=fbm(vec2(u.x,u.y+t2),ivec2(380,5),44,4);
 float kx=(fx-.3-.4*t),ky=(fract(u.y+t2)-.5)*9.;float kn=exp(-(kx*kx*40.+ky*ky*3.))*step(.55,H(ivec2(id,0),ivec2(18,1),47));
 float grain=mix(fi,ln,.24+.2*t)+kn*(.5+.5*sin(length(vec2(kx*6.,ky*1.6))*22.))*.5;
 float c=fbm(u,ivec2(4),45,5),m=fbm(u,ivec2(16,7),46,5);float e=min(fx,1.-fx)*(2.4/18.);float ragged=.0022+.0045*fbm(u,ivec2(36,60),48,3);
 float fin=smoothstep(ragged,0.,e);float lime=smoothstep(.50,.66,m)*(.35+.65*fi);float p=pits(u,46,50,.3,.16);
 a=.46+(t-.5)*.16+(grain-.5)*.24+(c-.5)*.34+lime*.16-fin*.20;a*=1.-p*.6;
 h=grain*1.25+(t2-.5)*1.1+c*.5+fin*1.6*step(.4,t)-fin*1.3*step(t,.4)-p*1.3;r=.66+(grain-.5)*.4-lime*.2;
}else if(uL==2){ // fine vertical flutes
 float x=u.x*24.;float fx=fract(x);float pr=pow(abs(sin(fx*3.14159)),.55);float c=fbm(u,ivec2(3),61,5),m=fbm(u,ivec2(24,18),62,4),f=fbm(u,ivec2(120),63,3);float ch=smoothstep(.60,.70,m)*smoothstep(.5,1.,pr);
 a=.5+(c-.5)*.34+(f-.5)*.2+ch*.07;a*=.62+.38*pr;h=pr*5.+f*.5-ch*.9;r=.66+(f-.5)*.4;
}else if(uL==3){ // power-floated, polished floor
 float c=fbm(u,ivec2(3),71,6),m=fbm(u+vec2(c*.14),ivec2(7),72,6),f=fbm(u,ivec2(160),73,3);vec3 ce=cells(u,150,74);float ag=smoothstep(.34,.2,ce.x)*step(.72,ce.z);
 float sc=0.;for(int i=0;i<3;i++){float an=float(i)*1.1+.4;vec2 q=u+float(i)*.37;float l=fbm(vec2(q.x+q.y*float(i-1),q.y),ivec2(300,3),80+i,2);sc+=smoothstep(.80,.86,l);}
 a=.5+(c-.5)*.46+(m-.5)*.44+(f-.5)*.08+(ce.z-.5)*ag*.14+sc*.03;h=m*.5+f*.10-sc*.12;r=.34+(m-.5)*1.5+(c-.5)*.8+sc*.2+(f-.5)*.2;
}else if(uL==4){ // plaster
 float c=fbm(u,ivec2(3),91,5),t=fbm(u,ivec2(14,9),92,4),f=fbm(u,ivec2(130),93,3),g=fbm(u,ivec2(44),94,3);
 a=.5+(c-.5)*.12+(t-.5)*.08+(f-.5)*.05;h=t*.9+g*.55+f*.3;r=.6+(t-.5)*.6;
}else if(uL==5){ // brushed steel
 float s=fbm(u,ivec2(460,3),101,3),s2=fbm(u,ivec2(90,2),102,3),c=fbm(u,ivec2(4),103,4);a=.5+(s-.5)*.22+(c-.5)*.16;h=s*.5+s2*.2;r=.3+(s-.5)*.8+(c-.5)*.9+(s2-.5)*.3;
}else if(uL==6){ // painted metal, chipped
 float c=fbm(u,ivec2(4),111,5),g=fbm(u,ivec2(90),112,3),m=fbm(u,ivec2(22),113,5);float ch=smoothstep(.70,.73,m);float sc=smoothstep(.80,.85,fbm(vec2(u.x+u.y*.0,u.y),ivec2(3,260),114,2));
 a=.5+(c-.5)*.16+(g-.5)*.05;a=mix(a,.30,ch*.8);a+=sc*.05;h=g*.35+c*.2-ch*.5;r=.4+(c-.5)*.7+ch*.4;
}else if(uL==7){ // studded rubber
 vec2 q=fract(u*24.)-.5;float d=length(q);float st=smoothstep(.34,.27,d);float c=fbm(u,ivec2(3),121,5),f=fbm(u,ivec2(120),122,3),w=fbm(u,ivec2(9),123,4);a=.5+(c-.5)*.5+(w-.5)*.5*st+(f-.5)*.2+st*.10;h=st*3.+f*.3;r=.55-st*.15+(w-.5)*.8;
}else if(uL==8){ // ceramic tile
 vec2 q=u*8.;ivec2 id=ivec2(floor(q));vec2 f=q-floor(q);vec2 e=min(f,1.-f)*.15;float d=min(e.x,e.y);float g=smoothstep(.0018,.0034,d);float t=H(id,ivec2(8),131),tx=H(id,ivec2(8),132),ty=H(id,ivec2(8),133);
 float c=fbm(u,ivec2(40),134,3),w=fbm(u,ivec2(4),135,4);a=mix(.30+(c-.5)*.2,.5+(t-.5)*.09+(w-.5)*.06,g);h=g*2.2+smoothstep(.0034,.008,d)*.6+((f.x-.5)*(tx-.5)+(f.y-.5)*(ty-.5))*1.6*g+c*.06;r=mix(.95,.12+(w-.5)*.35+(t-.5)*.08,g);
}else{ // bush-hammered aggregate
 vec3 c1=cells(u,46,141),c2=cells(u,110,145);float c=fbm(u,ivec2(3),149,5),f=fbm(u,ivec2(60),150,4);float s=smoothstep(.55,.15,c1.x);a=.48+(c-.5)*.34+(c1.z-.5)*.26*s+(c2.z-.5)*.12+(f-.5)*.22;h=s*1.4*(.4+c1.z)+smoothstep(.5,.1,c2.x)*.6+f*1.6;r=.75+(f-.5)*.4;
}
o=vec4(a,r,h,1.);}`;

const NORMAL = `uniform sampler2D uS;uniform float uK;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uS,0);
#define T(x,y) texelFetch(uS,((p+ivec2(x,y))%s+s)%s,0).z
vec4 c=texelFetch(uS,p,0);float gx=(T(-1,0)-T(1,0))*2.+T(-1,1)-T(1,1)+T(-1,-1)-T(1,-1),gy=(T(0,-1)-T(0,1))*2.+T(1,-1)-T(1,1)+T(-1,-1)-T(-1,1);vec2 n=vec2(gx,gy)*uK*float(s.x)/1024.;n/=sqrt(1.+dot(n,n));o=vec4(c.x,c.y,n*.5+.5);}`;

// weathering: R clouds, G water runs, B hairline cracks, A blotches
const MACRO = `in vec2 vUv;out vec4 o;void main(){vec2 u=vUv;float c=fbm(u,ivec2(3),201,6);
float col=fbm(vec2(u.x,0.),ivec2(64,1),202,4),fi=fbm(u,ivec2(150,3),203,4),len=fbm(u,ivec2(40,2),204,3);float dr=smoothstep(.52,.72,col)*smoothstep(.38,.66,fi)*smoothstep(.40,.62,len);
vec2 w=u+.018*vec2(fbm(u,ivec2(14),205,4),fbm(u,ivec2(14),215,4))+.004*vec2(fbm(u,ivec2(70),206,3),fbm(u,ivec2(70),216,3));vec3 k=cells(w,5,207);float ed=k.y-k.x;float cr=smoothstep(.016,.003,ed)*smoothstep(.52,.60,fbm(u,ivec2(4),208,3));
float b=fbm(u+c*.1,ivec2(9),209,6);o=vec4(c,dr,cr,b);}`;

const K = [.10, .11, .11, .05, .07, .045, .05, .12, .12, .13];

export function makeMaterials(gl, size) {
  const N = K.length, levels = Math.floor(Math.log2(size)) + 1;
  const arr = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, N);
  const P = program(gl, TRI_VS, NOISE + SURF, 'surf'), Q = program(gl, TRI_VS, NORMAL, 'normal'), R = program(gl, TRI_VS, NOISE + MACRO, 'macro');
  const tmp = texture(gl, size, size, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, { filter: gl.NEAREST }), F = target(gl, [tmp]), G = gl.createFramebuffer();
  const vao = gl.createVertexArray();
  const ms = 1024, macro = texture(gl, ms, ms, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR, levels: 11 }), M = target(gl, [macro]);
  const jobs = [];
  for (let i = 0; i < N; i++) jobs.push(() => {
    if (!P.u) { finish(gl, P); finish(gl, Q); }
    gl.bindVertexArray(vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, size, size);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.useProgram(P); gl.uniform1i(P.u.uL, i); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, arr, 0, i); gl.useProgram(Q); bind(gl, 0, tmp); gl.uniform1i(Q.u.uS, 0); gl.uniform1f(Q.u.uK, K[i]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
  jobs.push(() => {
    finish(gl, R); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, M); gl.viewport(0, 0, ms, ms); gl.useProgram(R); gl.drawArrays(gl.TRIANGLES, 0, 3); bind(gl, 0, macro); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const t of [F, G, M]) gl.deleteFramebuffer(t); gl.deleteTexture(tmp); for (const p of [P, Q, R]) gl.deleteProgram(p); gl.deleteVertexArray(vao);
  });
  return { arr, macro, jobs, bytes: size * size * 4 * N * 1.33 + ms * ms * 5.3 };
}
export function setAniso(gl, tex, n) { const e = gl.ext.aniso; if (!e) return; const m = Math.min(n, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)); for (const [t, x] of [[gl.TEXTURE_2D_ARRAY, tex.arr], [gl.TEXTURE_2D, tex.macro]]) { gl.bindTexture(t, x); gl.texParameterf(t, e.TEXTURE_MAX_ANISOTROPY_EXT, m); } }
