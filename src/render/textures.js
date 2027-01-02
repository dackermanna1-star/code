// All surface detail is synthesised on the GPU at start-up: two texture arrays (architecture, props),
// each with albedo+height and normal+roughness+cavity, plus a tileable noise texture.
import { program, resetUnpack } from './gl.js';

const NOISE = `
uint hs(uvec2 v){ v = v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x^v.y; }
float h1(vec2 p){ return float(hs(uvec2(ivec2(floor(p))+40000)))/4294967295.; }
vec2 h2(vec2 p){ uint h=hs(uvec2(ivec2(floor(p))+40000)); return vec2(float(h&65535u),float(h>>16u))/65535.; }
vec2 wr(vec2 p, vec2 n){ return mod(p,n); }
float vn(vec2 p, vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(wr(i,n)),h1(wr(i+vec2(1,0),n)),f.x),mix(h1(wr(i+vec2(0,1),n)),h1(wr(i+1.,n)),f.x),f.y); }
float vn(vec2 p,float n){ return vn(p,vec2(n)); }
float gr(vec2 i, vec2 f, vec2 n){ float a=h1(wr(i,n))*6.28318; return dot(vec2(cos(a),sin(a)),f); }
float pn(vec2 p, vec2 n){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(gr(i,f,n),gr(i+vec2(1,0),f-vec2(1,0),n),u.x),mix(gr(i+vec2(0,1),f-vec2(0,1),n),gr(i+1.,f-1.,n),u.x),u.y)*1.5; }
float fbm(vec2 p, vec2 n, int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*pn(p+float(i)*17.3*0.,n); p*=2.; n*=2.; a*=.5; } return s; }
float fbm(vec2 p,float n,int o){ return fbm(p,vec2(n),o); }
vec3 wor(vec2 p, vec2 n){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=wr(i+g,n); vec2 o=h2(c)*.8+.1; float d=length(g+o-f); if(d<a){b=a;a=d;id=h1(c+91.);} else if(d<b)b=d; } return vec3(a,b,id); }
vec3 wor(vec2 p,float n){ return wor(p,vec2(n)); }
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
vec3 sr(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
`;

// returns vec4(albedo, height) and roughness via out
const ARCH = `
vec4 wood(vec2 u, vec2 n, vec3 a, vec3 b, out float rg){ float w=fbm(u*vec2(2.,.5)*n,n*vec2(2.,.5),3); float r=sin((u.x*n.x*3.+w*3.2)*6.283); float f=fbm(u*vec2(60.,2.)*1.,vec2(60.,2.),3)*.5+.5; float p=ss(.62,.9,vn(u*vec2(220.,7.),vec2(220.,7.))); vec3 c=mix(a,b,clamp(.5+.32*r+.35*w+(f-.5)*.9,0.,1.)); c*=1.-.32*p; rg=.48+.2*p; return vec4(c,.5+.06*r-.2*p+.1*f); }
vec4 mat(int L, vec2 u, out float rg){
  float h=.5; vec3 c=vec3(.5); rg=.85;
  float fib=fbm(u*64.,64.,3), blot=fbm(u*4.,4.,4);
  if(L==0){ // the wallpaper: columns of faint chevrons between hairline stripes
    vec2 g=u*vec2(8.,10.); float col=floor(g.x); vec2 f=fract(g); float x=abs(f.x-.5);
    float y=fract(g.y+x*.9); float chev=ss(.05,.0,abs(y-.5)-.055)*ss(.33,.29,x); float y2=fract(g.y+x*.9+.17); chev=max(chev,.6*ss(.04,.0,abs(y2-.5)-.018)*ss(.33,.29,x));
    float line=ss(.012,.0,abs(x-.43)-.008)+ss(.01,.0,abs(x-.385)-.004)*.7; float dot1=ss(.03,.015,length(vec2(f.x-.5,(fract(g.y+.45)-.5)*.8)));
    float p=clamp(chev*.75+line*.8+dot1*.5,0.,1.); vec3 base=sr(203.,184.,118.); c=base*(1.-.17*p*(.7+.5*vn(u*40.,40.))); c*=1.+.05*blot+.035*fib; c=mix(c,c*vec3(1.03,.98,.86),.5+blot); h=.5+.12*p+.06*fib; rg=.72+.06*p; }
  else if(L==1){ float s=fract(u.x*10.); float w=ss(.02,.0,abs(s-.25)-.17)*.8+ss(.012,.0,abs(s-.62)-.015)+ss(.012,.0,abs(s-.88)-.015); c=mix(sr(212.,198.,146.),sr(186.,166.,104.),clamp(w,0.,1.)*.72); c*=1.+.05*blot+.03*fib; h=.5+.1*w+.05*fib; rg=.7; }
  else if(L==2){ vec2 g=u*vec2(6.,5.); g.x+=.5*floor(mod(floor(g.y),2.)); g.x+=0.; vec2 q=fract(g)-.5; q.x=abs(q.x); float r=length(q*vec2(1.,.82)),a=atan(q.x,q.y); float pet=.2+.1*cos(a*5.)+.05*cos(a*9.+1.); float d=ss(.02,-.01,abs(r-pet)-.018); d=max(d,ss(.02,.0,r-.075)); float st=ss(.02,.0,abs(q.x-.34-.07*sin(q.y*12.))-.012); d=max(d,st*.8); float leaf=ss(.02,.0,length((q-vec2(.34,.18))*mat2(.8,.6,-.6,.8)*vec2(1.,2.6))-.1); d=max(d,leaf*.75); c=mix(sr(208.,190.,130.),sr(178.,156.,92.),d*.55); c*=1.+.05*blot+.03*fib; h=.5+.14*d+.05*fib; rg=.74-.1*d; }
  else if(L==3){ float st=fbm(u*90.,90.,3); c=sr(216.,203.,160.)*(1.+.04*blot+.03*st); h=.5+.18*st; rg=.62+.08*st; }
  else if(L==4){ float wx=sin(u.x*6.28318*170.+fbm(u*20.,20.,2)*3.), wy=sin(u.y*6.28318*150.+fbm(u*24.+.0,24.,2)*3.); float w=max(wx*(.5+.5*sign(wy)),wy*.9); float sl=vn(u*vec2(170.,5.),vec2(170.,5.)); c=sr(198.,182.,136.)*(.9+.09*w+.16*(sl-.5)); c*=1.+.06*blot; h=.5+.22*w; rg=.92; }
  else if(L==5){ float pl=u.x*6.; float id=floor(pl),f=fract(pl); float grv=ss(.035,.01,min(f,1.-f)); vec2 q=vec2(f*.16+h1(vec2(id,3.))*5.,u.y); float r1=fbm(vec2(u.x*48.,u.y*2.)+0.,vec2(48.,2.),4); float ring=sin((q.x*9.+r1*1.8+.5*sin(u.y*6.283+id))*6.28); c=mix(sr(150.,112.,66.),sr(106.,72.,40.),clamp(.5+.28*ring+r1*.6,0.,1.))*(.88+.24*h1(vec2(id,7.))); float pore=ss(.6,.95,vn(u*vec2(360.,12.),vec2(360.,12.))); c*=1.-.3*pore; c*=1.-.8*grv; h=.5-.4*grv-.06*pore+.03*ring; rg=.42+.3*grv; }
  else if(L==6||L==7){ // loop-pile carpet
    vec2 q=u+.0016*vec2(pn(u*60.,vec2(60.)),pn(u*60.+31.,vec2(60.))); vec3 w=wor(q*190.,190.); float loop=1.-ss(.0,.75,w.x); float yarn=w.z; float fine=vn(u*512.,512.); float row=.5+.5*sin(u.y*6.283*95.); h=.18+.62*loop+.12*fine-.06*row; float soil=fbm(u*5.,5.,5);
    vec3 a=L==6?sr(178.,160.,112.):sr(150.,126.,84.), b=L==6?sr(140.,122.,78.):sr(104.,84.,54.); c=mix(b,a,clamp(.25+.75*yarn*.6+.35*loop,0.,1.)); if(L==7){ float fl=step(.86,w.z); c=mix(c,sr(176.,158.,120.),fl*.6); float fl2=step(w.z,.1); c=mix(c,sr(70.,58.,44.),fl2*.7);} c*=.62+.52*loop; c*=1.+.12*soil+.1*(fine-.5); rg=.97; }
  else if(L==8){ vec2 g=u*4.,f=fract(g),id=floor(g); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float seam=ss(.008,.003,e); float chip=vn(u*96.,96.)*.6+vn(u*200.,200.)*.4; float tone=h1(id+3.); c=mix(sr(188.,176.,140.),sr(206.,196.,166.),tone*.6+.2); c=mix(c,sr(140.,126.,92.),ss(.62,.75,chip)*.55); c=mix(c,sr(226.,220.,200.),ss(.3,.2,chip)*.4); c*=1.-.6*seam; float scuff=fbm(u*vec2(9.,13.),vec2(9.,13.),4); h=.5-.3*seam+.02*scuff; rg=.28+.16*clamp(scuff+.4,0.,1.)+.4*seam; }
  else if(L==9){ // fissured mineral fibre, 2x2 tiles
    vec2 q=u*vec2(22.,30.); float w1=pn(q*1.,vec2(22.,30.)),w2=pn(q*2.+11.,vec2(44.,60.)); float fis=ss(.085,.0,abs(w1+.5*w2))*ss(.25,.55,vn(u*26.,26.)); vec3 pin=wor(u*80.,80.); float ph=ss(.3,.16,pin.x)*step(.35,pin.z); float gr=fbm(u*120.,120.,2); c=sr(222.,212.,178.)*(1.+.04*gr+.03*blot); c*=1.-.62*fis*.9; c*=1.-.45*ph; h=.6-.45*fis-.3*ph+.07*gr; rg=.95; }
  else if(L==10){ vec3 p1=wor(u*100.,100.),p2=wor(u*54.+.37,54.); float a=ss(.28,.18,p1.x)*step(.25,p1.z),b=ss(.2,.12,p2.x)*step(.55,p2.z); float gr=fbm(u*150.,150.,2); c=sr(224.,215.,184.)*(1.+.05*gr+.03*blot)*(1.-.5*max(a,b)); h=.6-.4*max(a,b)+.1*gr; rg=.95; }
  else if(L==11){ // gypsum core and torn facing paper
    float g=fbm(u*24.,24.,5),g2=fbm(u*6.,6.,4); vec3 cr=wor(u*40.,40.); c=sr(214.,208.,192.)*(1.+.1*g); float pap=ss(.02,.1,g2+.25*g); c=mix(c,sr(158.,134.,98.)*(1.+.12*fib),pap*.75); h=.5+.3*g-.12*ss(.3,.1,cr.x)+.12*pap; rg=.97; }
  else if(L==12){ float g=fbm(u*10.,10.,6),b2=fbm(u*3.,3.,3); vec3 ho=wor(u*36.,36.); float pit=ss(.14,.05,ho.x)*step(.72,ho.z); c=sr(128.,122.,108.)*(1.+.3*g+.25*b2); c*=1.-.5*pit; h=.5+.2*g-.4*pit; rg=.88; }
  else if(L==13){ return wood(u,vec2(3.,3.),sr(128.,88.,52.),sr(84.,54.,30.),rg); }
  else { float b2=fbm(vec2(u.x*30.,u.y*3.),vec2(30.,3.),3); c=sr(206.,194.,158.)*(1.+.05*blot+.03*b2); h=.5+.08*b2+.03*fib; rg=.5; }
  return vec4(c,h);
}`;

const PROP = `
vec4 wood(vec2 u, float sc, vec3 a, vec3 b, out float rg){ float w=fbm(u*vec2(4.,1.),vec2(4.,1.),4); float r=sin((u.x*sc+w*2.6)*6.28318); float f=fbm(u*vec2(90.,3.),vec2(90.,3.),3)*.5+.5; float p=ss(.66,.92,vn(u*vec2(256.,10.),vec2(256.,10.))); vec3 c=mix(a,b,clamp(.5+.3*r+.3*w+(f-.5)*1.1,0.,1.)); c*=1.-.34*p; rg=.42+.25*p; return vec4(c,.5+.05*r-.25*p+.12*f); }
vec4 mat(int L, vec2 u, out float rg){
  float h=.5; vec3 c=vec3(.8); rg=.6; float fib=fbm(u*64.,64.,3), blot=fbm(u*4.,4.,4);
  if(L==0){ c=vec3(.82)*(1.+.05*blot+.02*fib); h=.5+.06*fib; rg=.5+.1*blot; }                       // paint / generic
  else if(L==1) return wood(u,5.,sr(190.,146.,92.),sr(146.,102.,58.),rg);                            // oak laminate
  else if(L==2) return wood(u,4.,sr(104.,68.,40.),sr(58.,35.,20.),rg);                               // walnut
  else if(L==3){ float sc=ss(.66,.8,vn(u*vec2(7.,140.)+blot*3.,vec2(7.,140.)))*ss(.1,.4,blot+.2); float ch=ss(.3,.42,fbm(u*9.,9.,5)); c=vec3(.78)*(1.+.05*blot); c=mix(c,vec3(.42,.38,.34),sc*.35); c=mix(c,sr(96.,58.,34.)*1.1,ch*.9); h=.55+.04*fib-.25*ch-.08*sc; rg=.42+.12*blot+.45*ch; } // painted steel
  else if(L==4){ float wx=sin(u.x*6.28318*72.),wy=sin(u.y*6.28318*72.); float ck=sign(sin(u.x*6.28318*36.)*sin(u.y*6.28318*36.)); float w=ck>0.?abs(wx):abs(wy); float sl=vn(u*vec2(72.,9.),vec2(72.,9.))*.5+vn(u*vec2(9.,72.),vec2(9.,72.))*.5; c=vec3(.74)*(.72+.34*w)*(.85+.35*sl); c*=1.+.1*blot; h=.3+.5*w; rg=.94; } // weave
  else if(L==5){ // sofa pattern: faded autumn floral stripe
    float st=fract(u.x*3.); vec3 a=sr(176.,150.,104.); float band=ss(.02,.0,abs(st-.5)-.2); c=mix(a,sr(150.,112.,70.),band*.55); vec2 g=u*vec2(6.,6.); vec2 id=floor(g); vec2 q=fract(g)-.5-(h2(id+5.)-.5)*.3; float an=atan(q.y,q.x)+h1(id)*6.; float r=length(q); float fl=ss(.03,-.01,r-(.2+.07*cos(an*5.))); float lf=ss(.03,-.01,length((q-vec2(.24,-.18))*mat2(.7,.7,-.7,.7)*vec2(1.,2.4))-.15); c=mix(c,sr(106.,112.,66.),lf*.7); c=mix(c,h1(id+9.)>.5?sr(150.,70.,42.):sr(186.,122.,54.),fl*.8); c=mix(c,sr(206.,172.,92.),ss(.07,.03,r)*.9); float w=abs(sin(u.x*6.283*90.))*.5+abs(sin(u.y*6.283*90.))*.5; c*=.74+.38*w; c*=1.+.12*blot; h=.4+.4*w; rg=.95; }
  else if(L==6){ vec3 w=wor(u*34.+.15*vec2(fib,blot),34.); float cr=ss(.0,.16,w.y-w.x); float lc=ss(.05,.0,abs(fbm(u*5.,5.,4)))*.5; c=vec3(.7)*(.82+.18*cr)*(1.-.35*lc)*(1.+.1*blot); h=.4+.25*cr-.25*lc; rg=.46+.25*(1.-cr)+.2*lc; } // leatherette
  else if(L==7){ float g=vn(u*200.,200.)*.6+vn(u*100.,100.)*.4; c=vec3(.8)*(1.+.03*blot); c*=1.-.12*ss(.25,.5,fbm(u*6.,6.,4)); h=.5+.14*(g-.5); rg=.48+.1*g; } // moulded plastic
  else if(L==8){ float fl=sin(u.y*6.28318*60.); float s=vn(u*vec2(40.,260.),vec2(40.,260.)),s2=ss(.7,.9,vn(u*vec2(90.,90.),90.)); c=sr(176.,136.,88.)*(1.+.05*fl+.1*(s-.5)+.07*blot)*(1.-.2*s2); h=.5+.07*fl+.05*s; rg=.9; } // cardboard
  else if(L==10){ float b=vn(u*vec2(4.,400.),vec2(4.,400.))*.6+vn(u*vec2(9.,230.),vec2(9.,230.))*.4; float sp=ss(.25,.5,fbm(u*11.,11.,5)); c=mix(vec3(.62,.61,.58)*(.85+.25*b),sr(110.,74.,44.),sp*.55); h=.5+.06*b; rg=.26+.16*b+.4*sp; } // bare metal
  else if(L==11){ float g=fbm(u*24.,24.,5); vec3 cr=wor(u*30.,30.); c=sr(216.,210.,194.)*(1.+.12*g); h=.5+.35*g-.15*ss(.3,.1,cr.x); rg=.97; } // gypsum
  else if(L==12){ float g=vn(u*vec2(30.,160.),vec2(30.,160.)); c=sr(92.,104.,52.)*(.7+.6*g); h=.5+.2*g; rg=.7; } // leaf
  else if(L==13){ float q=vn(u*120.,120.)*.5+vn(u*240.,240.)*.5; vec3 w=wor(u*60.,60.); c=vec3(.75)*(.7+.5*q)*(.8+.3*w.x); h=.3+.5*q; rg=1.; } // foam, mattress ticking
  else { c=vec3(.8); rg=.5; }
  return vec4(c,h);
}`;

const FRAG = (body, normScale) => `#version 300 es
precision highp float; precision highp int; uniform int uL; uniform float uR; in vec2 v; layout(location=0) out vec4 A; layout(location=1) out vec4 B;
${NOISE}${body}
void main(){ float r,r2; vec2 u=v; float e=1./uR; vec4 m=mat(uL,u,r); float hx=mat(uL,fract(u+vec2(e,0.)),r2).w, hy=mat(uL,fract(u+vec2(0.,e)),r2).w; float hm=mat(uL,fract(u-vec2(e*2.,0.)),r2).w+mat(uL,fract(u-vec2(0.,e*2.)),r2).w;
  vec2 g=vec2(m.w-hx,m.w-hy)*${normScale}; float cav=clamp(1.+(m.w*2.-hm-.0)*1.1,.35,1.); A=vec4(pow(clamp(m.rgb,0.,1.),vec3(1./2.2)),clamp(m.w,0.,1.)); B=vec4(clamp(g*.5+.5,0.,1.),clamp(r,0.03,1.),cav); }`;
const VERT = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); v=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const NOISEF = `#version 300 es
precision highp float; precision highp int; in vec2 v; out vec4 A; ${NOISE}
void main(){ float a=fbm(v*8.,8.,7)*.5+.5; float b=fbm(v*16.+.5,16.,6)*.5+.5; float r=1.-abs(fbm(v*6.+.25,6.,6))*2.; vec3 w=wor(v*24.,24.); A=vec4(a,b,clamp(r,0.,1.),clamp(w.y-w.x,0.,1.)); }`;

function makeArray(gl, frag, layers, size, aniso) {
  const mk = srgb => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1, gl.RGBA8, size, size, layers); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.e, aniso.n); return t; };
  const A = mk(1), B = mk(0), fb = gl.createFramebuffer(), p = program(gl, VERT, frag); gl.useProgram(p); gl.uniform1f(gl.getUniformLocation(p, 'uR'), size); const ul = gl.getUniformLocation(p, 'uL');
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, size, size); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
  for (let l = 0; l < layers; l++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, A, 0, l); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, B, 0, l); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.uniform1i(ul, l); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(p);
  for (const t of [A, B]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  return [A, B];
}

export const ARCH_LAYERS = 15, PROP_LAYERS = 14;
export function makeTextures(gl, q) {
  resetUnpack(gl);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic'), aniso = ext && { e: ext.TEXTURE_MAX_ANISOTROPY_EXT, n: Math.min(q.aniso, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) };
  gl.bindVertexArray(null);
  const [aA, aB] = makeArray(gl, FRAG(ARCH, (q.tex / 1024 * 5).toFixed(2)), ARCH_LAYERS, q.tex, aniso), [pA, pB] = makeArray(gl, FRAG(PROP, (q.tex / 2048 * 5).toFixed(2)), PROP_LAYERS, q.tex / 2, aniso);
  const n = gl.createTexture(), S = 512; gl.bindTexture(gl.TEXTURE_2D, n); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, S, S); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const fb = gl.createFramebuffer(), p = program(gl, VERT, NOISEF); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, n, 0); gl.viewport(0, 0, S, S); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(p); gl.bindTexture(gl.TEXTURE_2D, n); gl.generateMipmap(gl.TEXTURE_2D);
  return { aA, aB, pA, pB, n };
}
