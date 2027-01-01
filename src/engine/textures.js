// Procedural PBR texture library, rendered on the GPU at load time into two texture arrays.
//   array A (sRGB) : albedo.rgb + height      array B : normal.xy, roughness, tint mask
import { gl, texture, target, to, tri, Program, FS_VS, mipmap, bind, freeTex } from './gl.js';

const LIB = `
uniform float uSeed;
uint uh(uvec3 p){p=p*uvec3(374761393u,668265263u,2246822519u);uint h=p.x^p.y^p.z;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
float h1(ivec2 p,int s){return float(uh(uvec3(p,s)))/4294967295.;}
vec2 h2(ivec2 p,int s){return vec2(h1(p,s),h1(p,s+77));}
ivec2 md(ivec2 p,ivec2 m){return ((p%m)+m)%m;}
float vn(vec2 p,ivec2 per,int s){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h1(md(i,per),s),h1(md(i+ivec2(1,0),per),s),f.x),mix(h1(md(i+ivec2(0,1),per),s),h1(md(i+ivec2(1,1),per),s),f.x),f.y);}
float fbm(vec2 uv,ivec2 per,int oct,int s){float a=.5,r=0.,n=0.;vec2 p=uv*vec2(per);for(int i=0;i<oct;i++){r+=a*vn(p,per,s+i*13);n+=a;a*=.5;p*=2.;per*=2;}return r/n;}
float rdg(vec2 uv,ivec2 per,int oct,int s){float a=.5,r=0.,n=0.;vec2 p=uv*vec2(per);for(int i=0;i<oct;i++){r+=a*(1.-abs(2.*vn(p,per,s+i*13)-1.));n+=a;a*=.5;p*=2.;per*=2;}return r/n;}
// worley: x=F1, y=edge distance, z=cell id
vec3 wor(vec2 uv,ivec2 per,int s,float jit){vec2 p=uv*vec2(per);ivec2 b=ivec2(floor(p));vec2 f=fract(p);float d=9.;vec2 mr;ivec2 mg;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 g=ivec2(i,j);vec2 o=mix(vec2(.5),h2(md(b+g,per),s),jit);vec2 r=vec2(g)+o-f;float q=dot(r,r);if(q<d){d=q;mr=r;mg=g;}}
 float e=9.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ivec2 g=mg+ivec2(i,j);vec2 o=mix(vec2(.5),h2(md(b+g,per),s),jit);vec2 r=vec2(g)+o-f;if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}
 return vec3(sqrt(d),e,h1(md(b+mg,per),s+5));}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 hex(int h){vec3 c=vec3(h>>16&255,h>>8&255,h&255)/255.;return pow(c,vec3(2.2));}
struct M{vec3 c;float h;float r;float m;};
// bricks: 8 x 16 courses per tile, running bond matching the destruction lattice
M bricks(vec2 uv,vec3 c0,vec3 c1,vec3 c2,vec3 mort,int s,float rough){
 vec2 p=uv*vec2(8,16);int row=int(floor(p.y));p.x+=(row&1)==1?.5:0.;ivec2 id=md(ivec2(floor(p)),ivec2(8,16));vec2 f=fract(p);
 vec2 wob=(vec2(fbm(uv,ivec2(24),3,s),fbm(uv+.37,ivec2(24),3,s+9))-.5)*vec2(.05,.16);f+=wob;
 vec2 d=min(f,1.-f)*vec2(.25,.0743);float e=min(d.x,d.y);float k=h1(id,s),k2=h1(id,s+3);
 float n=fbm(uv,ivec2(40),4,s+2),g=fbm(uv,ivec2(140),2,s+4);float pit=ss(.66,.8,fbm(uv,ivec2(90),2,s+8));
 float face=ss(.0035,.0085,e+(n-.5)*.006);M m;vec3 b=mix(c0,c1,k);b=mix(b,c2,ss(.72,1.,k2)*.8);b*=.72+.56*n;b*=.9+.2*g;
 m.c=mix(mort*(.75+.5*g),b,face);m.h=mix(.28+.12*g,.72+.10*(k-.5)+.12*(n-.5)-.25*pit,face);m.r=mix(.96,rough,face);m.m=1.;
 m.c*=mix(1.,.7,pit*face);return m;}
M wood(vec2 uv,vec3 a,vec3 b,vec3 dk,float rings,int s,float gls){float w=fbm(uv*vec2(1,1),ivec2(2,5),4,s);float g=uv.y*rings+w*rings*.55+fbm(uv,ivec2(2,24),2,s+4)*1.2;
 float r=fract(g);float band=ss(0.,.7,r)*ss(1.,.86,r);float fine=fbm(uv,ivec2(6,220),3,s+7);float pores=ss(.62,.8,fbm(uv,ivec2(14,380),2,s+9));
 M m;m.c=mix(a,b,band);m.c*=.82+.36*fine;m.c=mix(m.c,dk,pores*.45);m.c*=.85+.3*fbm(uv,ivec2(3),3,s+11);m.h=.5+.18*(fine-.5)-.16*pores;m.r=gls+.12*pores;m.m=1.;return m;}
`;
// Each entry: body computing M m from uv. Order defines the layer index (see LAYER below).
const BODY = {
  plaster: `float n=fbm(uv,ivec2(5),5,1),g=fbm(uv,ivec2(70),3,2),b=ss(.55,.9,fbm(uv,ivec2(34),3,5));m.c=vec3(.80,.79,.765)*(.90+.14*n)*(.96+.08*g);m.h=.5+.25*(n-.5)+.16*(g-.5)+.1*b;m.r=.93;`,
  oilpaint: `float n=fbm(uv,ivec2(4),5,3),o=fbm(uv,ivec2(52,40),3,8),br=fbm(uv,ivec2(6,160),3,4);float run=ss(.78,.9,fbm(uv,ivec2(30,3),2,6));m.c=vec3(.80)*(.93+.12*n);m.h=.5+.22*(o-.5)+.18*(br-.5)+.12*run+.35*(n-.5);m.r=.30+.16*n;
    vec3 w=wor(uv+.02*vec2(fbm(uv,ivec2(20),2,1)),ivec2(7),4,1.);float ck=(1.-ss(.0,.018,w.y))*ss(.5,.68,fbm(uv,ivec2(3),2,19));m.c*=1.-.45*ck;m.h-=.25*ck;`,
  brick: `m=bricks(uv,hex(0x9c4a31),hex(0xb5603f),hex(0x6e3326),hex(0x9b948a),11,.9);`,
  silicate: `m=bricks(uv,hex(0xc9c3b4),hex(0xb9b2a2),hex(0xa39a88),hex(0x7d7870),12,.88);float d=fbm(uv,ivec2(3),5,40);m.c*=.72+.42*d;`,
  concreteRough: `float n=fbm(uv,ivec2(5),6,21),g=fbm(uv,ivec2(60),3,22);vec3 w=wor(uv,ivec2(17),23,.95),w2=wor(uv,ivec2(43),24,1.);float st=ss(.06,.16,w.y)*step(.42,w.z),s2=ss(.08,.2,w2.y)*step(.55,w2.z);
    vec3 sc=mix(hex(0x8d8880),hex(0x6b6058),fract(w.z*7.));sc=mix(sc,hex(0xa89c8b),step(.8,fract(w.z*13.)));m.c=vec3(.40,.39,.37)*(.7+.6*n)*(.85+.3*g);m.c=mix(m.c,sc*(.8+.3*g),st*.85);m.c=mix(m.c,vec3(.5,.48,.45),s2*.3*(1.-st));m.h=.35+.5*(n-.5)+.25*(g-.5)+.3*st*(1.-w.x)+.1*s2;m.r=.95;`,
  concrete: `float n=fbm(uv,ivec2(3),6,31),g=fbm(uv,ivec2(90),3,32),st=fbm(uv,ivec2(6,2),4,33);float pit=ss(.70,.80,fbm(uv,ivec2(64),2,34));vec3 w=wor(uv+.03*fbm(uv,ivec2(14),3,3),ivec2(4),35,1.);float ck=(1.-ss(.0,.010,w.y))*ss(.52,.6,fbm(uv,ivec2(4),2,39));
    m.c=mix(vec3(.36,.355,.34),vec3(.50,.49,.465),n)*(.88+.24*g);m.c*=mix(1.,.74,ss(.5,.75,st));m.c*=1.-.35*pit-.6*ck;m.h=.55+.2*(n-.5)+.1*(g-.5)-.35*pit-.4*ck;m.r=.84+.1*g;`,
  metlakh: `vec2 p=uv*8.;ivec2 id=md(ivec2(floor(p)),ivec2(8));vec2 f=fract(p);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));float n=fbm(uv,ivec2(9),5,41),k=h1(id,42);bool fl=((id.x+id.y)&1)==1;vec2 q=fl?f:vec2(1.-f.x,f.y);float dg=abs(fract((q.x+q.y)*3.)-.5);
    float gr=(1.-ss(.05,.12,dg))*ss(.06,.12,e);float face=ss(.012,.03,e);vec3 c=mix(hex(0xb99a62),hex(0xa9854c),k);c=mix(c,hex(0x8a6a40),step(.85,h1(id,49)));c*=.72+.5*n;float dirt=ss(.42,.75,fbm(uv,ivec2(4),5,44));m.c=mix(hex(0x4a443a),c*(1.-.35*gr),face);m.c=mix(m.c,hex(0x4b4436),dirt*.45);
    m.h=mix(.3,.62-.12*gr+.05*(k-.5),face);m.r=mix(.95,.40+.3*dirt,face);float ck=step(.90,h1(id,47))*(1.-ss(.0,.02,abs(f.x*.8+f.y*.6-.7+.15*(fbm(uv,ivec2(40),2,6)-.5))));m.c*=1.-.6*ck;m.h-=.2*ck;`,
  planks: `float r=uv.y*16.;int id=int(floor(r));float f=fract(r);float k=h1(ivec2(id,3),51);vec2 q=vec2(fract(uv.x+k),uv.y);float e=min(f,1.-f)*.125;float jn=abs(fract(uv.x+k)-.5);float n=fbm(uv,ivec2(5),5,52),g=fbm(q,ivec2(5,190),3,53);float wr=ss(.64,.84,fbm(uv,ivec2(7,22),5,54)+.16*g-.03);
    float gap=ss(.0012,.0045,e)*ss(.0006,.0016,jn);vec3 pt=vec3(.74)*(.82+.2*k)*(.88+.2*n);vec3 wd=hex(0x8a6748)*(.6+.7*g);m.c=mix(pt,vec3(.40,.31,.24)*(.6+.7*g),wr);m.m=1.-.35*wr;m.c*=mix(.10,1.,gap);float nl=1.-ss(.0028,.0042,length(vec2((jn-.018)*2.,(abs(f-.5)-.27)*.125)));m.c=mix(m.c,vec3(.6),nl*.5);
    m.h=mix(.12,.62+.05*(k-.5)+.12*(g-.5)-.06*wr+.22*(ss(0.,.035,e)-.9),gap)-.06*nl;m.r=.24+.16*n+.34*wr;`,
  parquet: `vec2 p=uv*8.;vec2 q=p;float x=floor(q.x),y=floor(q.y);int kx=int(mod(x-y,8.));bool hz=kx<4;ivec2 id;vec2 f;if(hz){float s0=x-float(kx);id=ivec2(int(mod(s0,8.)),int(y));f=vec2((q.x-s0)/4.,fract(q.y));}else{float s0=y-float(7-kx);id=ivec2(int(x)+100,int(mod(s0,8.)));f=vec2((q.y-s0)/4.,fract(q.x));}
    float k=h1(id,61),e=min(min(f.x,1.-f.x)*4.,min(f.y,1.-f.y));vec2 gu=vec2(f.x*.5+k,f.y*.12+k*3.);float g=fbm(fract(gu),ivec2(5,40),4,62),fi=fbm(hz?uv.xy:uv.yx,ivec2(10,260),2,64);float gap=ss(.012,.035,e);float wr=ss(.5,.72,fbm(uv,ivec2(4),5,66));
    vec3 c=mix(hex(0xa8713c),hex(0x7d4d27),k);c*=.66+.55*g;c*=.85+.3*fi;c=mix(c,c*vec3(.72,.70,.68)+.03,wr*.7);m.c=c*mix(.22,1.,gap);m.h=mix(.3,.6+.07*(k-.5)+.05*(g-.5),gap);m.r=.26+.32*wr+.08*k;`,
  lino: `vec2 p=uv*6.;vec2 f=fract(p)-.5;ivec2 id=md(ivec2(floor(p)),ivec2(6));float d=abs(f.x)+abs(f.y);float a=1.-ss(.30,.32,abs(d-.0)),b=ss(.40,.415,d)*(1.-ss(.47,.485,d)),c=1.-ss(.10,.115,length(f));float n=fbm(uv,ivec2(5),5,71),sp=ss(.62,.7,fbm(uv,ivec2(120),2,72));
    float wr=ss(.5,.75,fbm(uv,ivec2(3),5,73));m.c=mix(vec3(.60,.55,.46),vec3(.42,.30,.20),a);m.c=mix(m.c,vec3(.30,.20,.13),b);m.c=mix(m.c,vec3(.66,.58,.42),c);m.c*=.85+.22*n;m.c=mix(m.c,m.c*.8,sp*.6);m.c=mix(m.c,vec3(.42,.39,.34),wr*.45);m.h=.5+.05*n-.03*(a+b);m.r=.34+.3*wr;`,
  walltile: `vec2 p=uv*8.;ivec2 id=md(ivec2(floor(p)),ivec2(8));vec2 f=fract(p);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),k=h1(id,81),n=fbm(uv,ivec2(8),4,82);float face=ss(.010,.026,e);float cr=(1.-ss(.0,.010,wor(uv,ivec2(44),83,1.).y))*step(.55,k)*.20;m.c=mix(vec3(.42,.40,.36)*(.6+.6*n),vec3(.84)*(.95+.07*(k-.5))*(1.-cr),face);m.m=face;
    m.h=mix(.34,.60+.10*ss(.0,.10,e)+.05*(k-.5),face);m.r=mix(.9,.10+.06*n,face);m.c*=.95+.05*n;`,
  floortile: `vec2 p=uv*8.;ivec2 id=md(ivec2(floor(p)),ivec2(8));vec2 f=fract(p);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),k=h1(id,91),n=fbm(uv,ivec2(7),5,92);float face=ss(.014,.034,e);bool b=((id.x+id.y)&1)==0;vec3 c=b?hex(0x8c4a34):hex(0xb9a684);c*=(.8+.35*n)*(.92+.16*k);m.c=mix(hex(0x3f3a33),c,face);m.h=mix(.3,.62+.06*(k-.5),face);m.r=mix(.95,.30+.25*n,face);`,
  veneer: `m=wood(uv,hex(0x7a4423),hex(0x52290f),hex(0x24110a),9.,101,.20);`,
  birch: `m=wood(uv,hex(0xcda06a),hex(0xb98a55),hex(0x7b5430),7.,111,.42);`,
  paintwood: `float n=fbm(uv,ivec2(4),5,121),g=fbm(uv,ivec2(5,90),3,122);vec3 w=wor(uv*vec2(1.,1.)+.015*fbm(uv,ivec2(30),2,2),ivec2(5,22),123,1.);float z=fbm(uv,ivec2(5),4,124);float ck=(1.-ss(.0,.05,w.y))*ss(.45,.62,z);float chip=ss(.80,.83,fbm(uv,ivec2(18,26),4,126));m.c=vec3(.82,.80,.76)*(.93+.1*n);m.c*=1.-.3*ck;m.c=mix(m.c,hex(0x7d6044)*(.6+.7*g),chip);m.m=1.-chip;m.h=.6+.14*(g-.5)+.1*(n-.5)-.25*ck-.3*chip;m.r=mix(.34+.15*n,.8,chip);`,
  fabric: `vec2 p=uv*64.;vec2 f=fract(p)-.5;ivec2 id=md(ivec2(floor(p)),ivec2(64));bool o=((id.x+id.y)&1)==0;float a=o?cos(f.x*3.1416)*(1.-.5*abs(f.y)*2.):cos(f.y*3.1416)*(1.-.5*abs(f.x)*2.);float n=fbm(uv,ivec2(6),4,131),k=h1(id,132);m.c=vec3(.72)*(.62+.42*a)*(.86+.2*k)*(.9+.2*n);m.h=.25+.55*a;m.r=.96;`,
  pile: `float n=fbm(uv,ivec2(8),4,141),g=vn(uv*128.,ivec2(128),142),g2=vn(uv*256.,ivec2(256),143);m.c=vec3(.66)*(.55+.5*g)*(.8+.3*g2)*(.85+.3*n);m.h=.3+.5*g+.2*g2;m.r=1.;`,
  leather: `vec2 p=uv*4.;vec2 a=vec2(p.x+p.y,p.x-p.y);vec2 f=abs(fract(a)-.5);float s=min(.5-f.x,.5-f.y);float puff=pow(clamp(s*2.,0.,1.),.45);vec2 q=fract(a)-.5;vec2 c0=abs(q);float bt=length(.5-c0);float but=1.-ss(.055,.07,bt);float n=fbm(uv,ivec2(5),4,151);vec3 w=wor(uv,ivec2(70),152,1.);m.c=vec3(.56)*(.72+.3*puff)*(.9+.2*n);m.c=mix(m.c,hex(0xb08d4a),but);m.m=1.-but;m.h=.12+.75*puff+.035*ss(0.,.3,w.y)+.35*but*(1.-bt*8.);m.r=mix(.44+.1*n,.3,but);`,
  rust: `float n=fbm(uv,ivec2(4),6,161),g=fbm(uv,ivec2(60),3,162);float r=ss(.70,.77,n+.16*(g-.5));float ed=ss(.64,.71,n+.16*(g-.5))-r;vec3 rc=mix(hex(0x7a3d1c),hex(0x3b1d10),fbm(uv,ivec2(24),4,163));rc=mix(rc,hex(0xa9602c),ss(.6,.8,g)*.6);float br=fbm(uv,ivec2(4,90),2,165);m.c=mix(vec3(.72)*(.9+.14*g),rc,r);m.m=1.-r;m.c=mix(m.c,hex(0x8d5a38),ed*.6);m.h=.6+.05*(br-.5)-.22*r+.25*r*g+.12*ed;m.r=mix(.40,.93,r);`,
  enamel: `float n=fbm(uv,ivec2(4),5,171),o=fbm(uv,ivec2(40),3,172);float sc=ss(.985,.995,rdg(uv+.02*n,ivec2(7),3,173));float ch=ss(.872,.885,fbm(uv,ivec2(20),4,174));m.c=vec3(.82,.81,.79)*(.95+.07*n);m.c=mix(m.c,hex(0x3a2a22),ch);m.m=1.-ch;m.c*=1.-.12*sc;m.h=.6+.03*(o-.5)-.12*ch;m.r=.16+.10*n+.2*sc+.5*ch;`,
  steel: `float n=fbm(uv,ivec2(4),4,181),b=fbm(uv,ivec2(3,300),3,182);m.c=vec3(.62,.61,.60)*(.85+.25*b)*(.9+.2*n);m.h=.5+.08*(b-.5);m.r=.28+.14*b+.16*ss(.5,.8,n);`,
  asphalt: `float n=fbm(uv,ivec2(3),6,191);vec3 w=wor(uv,ivec2(70),192,1.);float st=ss(.05,.2,w.y);vec3 cw=wor(uv+.03*fbm(uv,ivec2(12),3,7),ivec2(3),194,1.);float ck=(1.-ss(0.,.012,cw.y))*ss(.45,.6,fbm(uv,ivec2(4),2,195));m.c=mix(vec3(.10),vec3(.20,.195,.19)*(.6+.8*w.z),st)*(.7+.6*n);m.c*=1.-.7*ck;m.c=mix(m.c,hex(0x5b5242),ss(.6,.8,n)*.35);m.h=.3+.35*st*(1.-w.x)-.35*ck+.2*n;m.r=.88-.2*ss(.6,.7,n);`,
  ground: `float n=fbm(uv,ivec2(3),6,201),g=fbm(uv,ivec2(50),4,202);float bl=rdg(uv+.02*vec2(n),ivec2(120,40),2,203),bl2=rdg(uv.yx,ivec2(110,50),2,204);float gr=ss(.40,.60,n+.2*(g-.5));vec3 gc=mix(hex(0x6d6a3a),hex(0x8c7d4c),g)*(.45+.75*max(bl,bl2)*max(bl,bl2));vec3 dc=mix(hex(0x5a4c36),hex(0x7a6a4c),g)*(.8+.35*n);
    vec3 w=wor(uv,ivec2(26),205,1.);float lf=step(.84,w.z)*(1.-ss(.20,.30,w.x+.12*fbm(uv,ivec2(90),2,3)));m.c=mix(dc,gc,gr);m.c=mix(m.c,mix(hex(0xa5702c),hex(0x7b4a22),fract(w.z*31.)),lf);m.h=.3+.3*gr*max(bl,bl2)+.2*g+.2*lf;m.r=.95;`,
  bark: `float n=fbm(uv,ivec2(3,8),5,211);float b=ss(.62,.72,fbm(uv,ivec2(3,26),3,212));m.c=mix(hex(0xd8d3c6),hex(0x2c2622),b)*(.8+.3*n);m.h=.6-.35*b+.2*n;m.r=.9;`,
  wpDamask: `vec2 p=uv*vec2(4.,3.);p.x+=mod(floor(p.y),2.)*.5;vec2 f=fract(p)-.5;f.x=abs(f.x);float a=atan(f.y,f.x),r=length(f*vec2(1.25,1.));float pet=r-.30*(.65+.35*cos(a*6.)),in_=r-.15*(.7+.3*cos(a*4.+3.14));float st=max(f.x-.008,abs(f.y)-.48);float leaf=length(vec2(f.x-.20-.5*f.y*f.y,abs(f.y)-.34)*vec2(2.6,1.2))-.11;float oz=min(pet,leaf);m.c=vec3(1.-ss(0.,.012,oz),1.-ss(0.,.010,in_),(1.-ss(.0,.008,abs(oz+.022)-.004))+(1.-ss(0.,.006,st)));m.h=.5+.12*m.c.x;m.r=.82;`,
  wpFloral: `m.c=vec3(0);for(int i=0;i<2;i++){vec3 w=wor(uv+float(i)*.31,ivec2(5+i*3),221+i*10,.7);}vec2 p=uv*6.;ivec2 b=ivec2(floor(p));float fl=0.,ce=0.,lf=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 g=md(b+ivec2(i,j),ivec2(6));vec2 o=.2+.6*h2(g,223);vec2 d=p-(vec2(b+ivec2(i,j))+o);float s=.55+.6*h1(g,225);float a=atan(d.y,d.x)+h1(g,226)*6.28,r=length(d)/s;fl=max(fl,1.-ss(0.,.03,r-.26*(.72+.28*cos(a*5.))));ce=max(ce,1.-ss(0.,.02,r-.07));for(int q=0;q<3;q++){float t=h1(g,227)*6.28+float(q)*2.1;vec2 e=vec2(cos(t),sin(t));vec2 v=d/s-e*.36;vec2 z=vec2(dot(v,e),dot(v,vec2(-e.y,e.x)));lf=max(lf,1.-ss(0.,.02,length(z*vec2(1.,2.6))-.13));}}
    m.c=vec3(lf*(1.-fl),fl,ce);m.h=.5+.05*fl;m.r=.86;`,
  wpStripe: `float x=uv.x*10.;float f=fract(x);float a=ss(.08,.095,f)*(1.-ss(.50,.515,f)),t=(1.-ss(.008,.016,abs(f-.60)))+(1.-ss(.008,.016,abs(f-.985)));vec2 p=vec2(f-.29,(fract(uv.y*9.+.5*mod(floor(x),2.))-.5)*1.1);float r=length(p*vec2(1.6,1.)),an=atan(p.y,p.x*1.6);float d=1.-ss(0.,.02,r-.22*(.6+.4*abs(cos(an*2.))));m.c=vec3(a,d*a,clamp(t,0.,1.));m.h=.5+.06*a+.05*d;m.r=.78;`,
  wpGeo: `vec2 p=uv*5.;vec2 f=fract(p)-.5;vec2 g=fract(p+.5)-.5;float a=length(f),b=length(g);float r1=1.-ss(0.,.012,abs(a-.40)-.05),r2=1.-ss(0.,.012,abs(a-.24)-.04),c=1.-ss(0.,.012,a-.10);float s=1.-ss(0.,.012,b-.14);m.c=vec3(clamp(r1+c,0.,1.),r2,s);m.h=.5+.04*r1;m.r=.84;`,
  bitumen: `float n=fbm(uv,ivec2(3),6,231),g=fbm(uv,ivec2(110),3,232);float sm=1.-ss(.0,.01,abs(fract(uv.x*2.+.02*n)-.5)*.5);vec3 w=wor(uv,ivec2(5),233,1.);float bu=1.-ss(.1,.4,w.x);m.c=vec3(.115,.11,.105)*(.6+.9*n)*(.8+.4*g);m.c=mix(m.c,vec3(.03),sm*.7);m.h=.4+.15*(g-.5)+.15*bu+.15*sm;m.r=.9-.25*sm;`,
  gypsum: `float n=fbm(uv,ivec2(6),6,241),g=fbm(uv,ivec2(80),3,242);float p=ss(.60,.75,fbm(uv,ivec2(40),3,244));vec3 w=wor(uv,ivec2(30),245,1.);float sl=step(.8,w.z)*(1.-ss(.12,.3,w.x));m.c=vec3(.68,.665,.63)*(.72+.45*n)*(.9+.2*g);m.c=mix(m.c,vec3(.30,.27,.24),sl*.7);m.h=.4+.6*(n-.5)+.2*(g-.5)-.3*p;m.r=.97;`,
  rugA: `vec2 p=abs(uv-.5)*2.;float ed=max(p.x,p.y);RUG(hex(0x7d1620),hex(0x18203c),hex(0xc9a25c),hex(0xd8c8a4),hex(0x2f5a62),251)`,
  rugB: `vec2 p=abs(uv-.5)*2.;float ed=max(p.x,p.y);RUG(hex(0x5a1a14),hex(0x3a0f12),hex(0xb98248),hex(0xd9c39a),hex(0x40523a),261)`,
  rugC: `vec2 p=abs(uv-.5)*2.;float ed=max(p.x,p.y);RUG(hex(0x1e3554),hex(0x5c1620),hex(0xbf9a5a),hex(0xd5cbb4),hex(0x7c2a28),271)`,
  paper: `float n=fbm(uv,ivec2(4),5,281);vec2 p=uv*vec2(6.,64.);float col=fract(p.x);ivec2 id=ivec2(floor(vec2(uv.x*150.,p.y)));float ln=step(.3,fract(p.y))*step(.34,h1(md(id,ivec2(150,64)),282))*step(.05,col)*step(col,.95);vec2 q=floor(uv*vec2(3.,4.));float pic=step(.72,h1(ivec2(q),283));vec2 pf=fract(uv*vec2(3.,4.));float in_=step(.06,pf.x)*step(pf.x,.94)*step(.1,pf.y)*step(pf.y,.9);float ph=fbm(uv,ivec2(18),4,284);m.c=vec3(.68,.63,.51)*(.85+.2*n);m.c*=1.-.55*ln*(1.-pic*in_);m.c=mix(m.c,vec3(.55,.52,.44)*(.2+1.1*ph),pic*in_);m.h=.5+.1*(n-.5);m.r=.95;`,
  char: `vec3 w=wor(uv+.02*fbm(uv,ivec2(12),3,1),ivec2(9,14),291,.9);float n=fbm(uv,ivec2(30),4,292);float c=ss(.0,.16,w.y);m.c=mix(vec3(.006),vec3(.035,.033,.032)*(.5+n),c);m.c=mix(m.c,vec3(.22,.21,.20),ss(.68,.85,fbm(uv,ivec2(7),5,293))*.5*c);m.h=.15+.6*c*(1.-.5*w.x)+.15*n;m.r=.92-.25*c;m.m=0.;`,
  cardboard: `float n=fbm(uv,ivec2(4),5,301),l=.5+.5*sin(uv.x*6.2832*64.),g=fbm(uv,ivec2(120,20),2,302);m.c=hex(0xa8814f)*(.82+.25*n)*(.95+.05*l)*(.9+.2*g);m.h=.5+.05*l;m.r=.92;`,
  lace: `vec2 p=uv*vec2(5.,5.);vec2 f=fract(p)-.5;vec2 t=fract(uv*80.)-.5;float net=1.-ss(.10,.20,min(abs(t.x),abs(t.y)));float a=atan(f.y,f.x),r=length(f);float fl=1.-ss(0.,.02,r-.34*(.62+.38*cos(a*6.))),h_=ss(.07,.09,r);float d=1.-ss(0.,.02,length(fract(p+.5)-.5)-.10);m.c=vec3(.88,.86,.80);m.h=clamp(net*.75+fl*h_*.9+d*.9,0.,1.);m.r=.95;`,
  dial: `m.c=vec3(.8);m.h=.5;m.r=.5;`,
  stair: `float n=fbm(uv,ivec2(3),6,311),g=fbm(uv,ivec2(80),3,312);vec3 w=wor(uv,ivec2(46),313,1.);float st=ss(.05,.18,w.y)*step(.35,w.z);vec3 sc=mix(hex(0xb8b0a2),hex(0x6d655c),fract(w.z*9.));sc=mix(sc,hex(0x8a5a44),step(.88,fract(w.z*17.)));m.c=vec3(.46,.445,.42)*(.72+.5*n);m.c=mix(m.c,sc,st*.42);float d=ss(.45,.75,fbm(uv,ivec2(5),5,315));m.c*=1.-.32*d;m.c*=.9+.2*g;m.h=.5+.18*(n-.5)+.10*(g-.5)+.05*st;m.r=.70+.15*n-.18*st*(1.-d);`,
};
const RUG = `#define RUG(F,B,G,I,T,S) float n_=fbm(uv,ivec2(200),2,S);vec3 c=F;vec2 q=uv*vec2(1.,1.5);\\
 {vec2 v=fract(uv*vec2(14.,21.))-.5;ivec2 id=ivec2(floor(vec2(.5-abs(uv.x-.5),.5-abs(uv.y-.5))*vec2(14.,21.)));float a=atan(v.y,v.x),r=length(v);float k=h1(id,S);float fl=1.-ss(0.,.05,r-.34*(.66+.34*cos(a*(k>.5?8.:5.))));c=mix(c,k<.35?G:(k<.7?T:I),fl*.85);c=mix(c,B,1.-ss(0.,.05,r-.10));float vine=1.-ss(.02,.06,abs(v.y-.28*sin(v.x*6.28)));c=mix(c,G*.7,vine*(1.-fl)*.55);}\\
 float med=length(p*vec2(1.,.92))+.035*cos(atan(p.y,p.x)*16.);float m1=1.-ss(.50,.507,med),m2=1.-ss(.40,.407,med),m3=1.-ss(.19,.197,med+.03*cos(atan(p.y,p.x)*8.));\\
 vec3 mc=B;{vec2 v=fract(vec2(atan(p.y,p.x)*16./6.2832*2.,med*12.))-.5;float r=length(v);mc=mix(mc,G,1.-ss(.22,.30,abs(r-.22)));mc=mix(mc,F*1.3,1.-ss(.1,.16,r));}c=mix(c,G,m1);c=mix(c,mc,1.-ss(.485,.492,med));c=mix(c,T,m2*(1.-ss(.36,.367,med)*0.));c=mix(c,mix(T,I,ss(.3,.5,fract(med*18.))*.5),1.-ss(.39,.397,med));c=mix(c,F,m3);c=mix(c,I,1.-ss(.06,.067,med));\\
 float cn=length((1.-p)*vec2(1.,1.15));float cm=(1.-ss(.52,.527,cn+.03*cos(atan(1.-p.y,1.-p.x)*20.)))*step(ed,.80);c=mix(c,B,cm);c=mix(c,G,cm*(1.-ss(.0,.02,abs(cn-.44))));\\
 float bx=ed;float al=p.x>p.y*1.0?uv.y*1.5:uv.x;if(bx>.80){c=B;vec2 v=vec2(fract(al*18.)-.5,(bx-.885)/.11);float a=atan(v.y,v.x),r=length(v);float fl=1.-ss(0.,.05,r-.42*(.68+.32*cos(a*6.)));c=mix(c,F*1.2,fl);c=mix(c,I,1.-ss(0.,.05,r-.16));float z=1.-ss(.03,.08,abs(v.y-.55*sin(al*18.*3.1416)));c=mix(c,G,z*(1.-fl)*.8);}\\
 float l1=max(1.-ss(.005,.009,abs(bx-.805)),max(1.-ss(.005,.009,abs(bx-.955)),1.-ss(.004,.007,abs(bx-.825))));c=mix(c,I,l1);if(bx>.965){c=mix(F,G,step(.5,fract(al*40.)));}\\
 float kn=vn(uv*vec2(260.,390.),ivec2(260,390),S+3);float fd=fbm(uv,ivec2(3),5,S+6);c*=.60+.55*kn;c*=.78+.4*fd;m.c=c*(.9+.2*n_);m.h=.4+.4*kn;m.r=1.;`;

export const LAYERS = Object.keys(BODY);
export const LAYER = Object.fromEntries(LAYERS.map((k, i) => [k, i]));

/** Renders all layers. `onStep(f)` is awaited between layers so the loading screen stays alive. */
export async function buildTextures(size, nsize, onStep) {
  const n = LAYERS.length;
  const alb = texture({ w: size, h: size, d: n, array: true, fmt: 'srgb8', mips: true, wrap: 'repeat', aniso: 8 });
  const nrm = texture({ w: nsize, h: nsize, d: n, array: true, fmt: 'rgba8', mips: true, wrap: 'repeat', aniso: 4 });
  const tmp = texture({ w: size, h: size, fmt: 'rgba16f', wrap: 'repeat' });
  const progs = LAYERS.map(k => new Program('tex:' + k, FS_VS, `${RUG}\n${LIB}\nin vec2 vUV;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){vec2 uv=vUV;M m;m.c=vec3(.5);m.h=.5;m.r=.8;m.m=1.;${BODY[k]}\no0=vec4(clamp(m.c,0.,1.),clamp(m.h,0.,1.));o1=vec4(m.h,m.r,m.m,1);}`));
  const pn = new Program('tex:normal', FS_VS, `in vec2 vUV;out vec4 o;uniform sampler2D uTex;uniform float uPx,uK;void main(){float e=uPx;float l=texture(uTex,vUV-vec2(e,0)).x,r=texture(uTex,vUV+vec2(e,0)).x,d=texture(uTex,vUV-vec2(0,e)).x,u=texture(uTex,vUV+vec2(0,e)).x;vec3 n=normalize(vec3((l-r)*uK,(d-u)*uK,1.));vec3 t=texture(uTex,vUV).xyz;o=vec4(n.xy*.5+.5,clamp(t.y,0.,1.),t.z);}`);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  for (let i = 0; i < n; i++) {
    const a = target([[alb, i], tmp]); to(a); progs[i].use(); tri(); gl.deleteFramebuffer(a.f);
    const b = target([[nrm, i]]); to(b); bind(21, tmp); pn.use().f1('uPx', 1 / nsize).f1('uK', 5.5 * nsize / 512 * (NK[LAYERS[i]] || 1)); tri(); gl.deleteFramebuffer(b.f);
    await onStep?.((i + 1) / n);
  }
  mipmap(alb); mipmap(nrm); freeTex(tmp);
  return { alb, nrm };
}
const NK = { brick: 1.1, silicate: 1, plaster: .35, oilpaint: .32, concrete: .5, enamel: .35, steel: .4, fabric: .55, pile: .7, leather: 1.5, concreteRough: 1.1, gypsum: 1.1, planks: .5, wpDamask: .3, wpFloral: .25, wpStripe: .3, wpGeo: .25, rugA: .6, rugB: .6, rugC: .6, asphalt: .7, ground: 1, walltile: .7, metlakh: .7, veneer: .25, birch: .35, char: 1.2, lace: .6, stair: .45, paintwood: .5 };

/** Grunge (fbm, crack distance, fine noise, blotches) 2-D tile and a small 3-D noise for smoke. */
export function buildNoise() {
  const g = texture({ w: 512, h: 512, fmt: 'rgba8', mips: true, wrap: 'repeat' });
  const p = new Program('grunge', FS_VS, `${LIB}\nin vec2 vUV;out vec4 o;void main(){vec2 uv=vUV;vec2 w=uv+.05*(vec2(fbm(uv,ivec2(8),4,1),fbm(uv,ivec2(8),4,2))-.5);vec3 a=wor(w,ivec2(6),3,1.),b=wor(w+.013,ivec2(15),4,1.);float ck=min(a.y*1.,b.y*.9+.035);o=vec4(fbm(uv,ivec2(8),6,5),clamp(ck*3.,0.,1.),fbm(uv,ivec2(64),3,6),fbm(uv,ivec2(3),6,7));}`);
  const t = target([g]); to(t); p.use(); tri(); gl.deleteFramebuffer(t.f); mipmap(g);
  const N = 32, d = new Uint8Array(N * N * N * 2), lat = [4, 8, 16].map((q, s) => { const a = new Float32Array(q * q * q); let x = 1234 + s; for (let i = 0; i < a.length; i++) { x = Math.imul(x ^ (x >>> 15), 2246822519) + 3266489917 | 0; a[i] = ((x ^ (x >>> 13)) >>> 0) / 4294967296; } return [q, a]; });
  const sm = (q, a, x, y, z) => { const X = x / N * q, Y = y / N * q, Z = z / N * q, i = X | 0, j = Y | 0, k = Z | 0; const s = f => f * f * (3 - 2 * f), u = s(X - i), v = s(Y - j), w = s(Z - k), g_ = (i, j, k) => a[(i % q) + q * ((j % q) + q * (k % q))], L = (a, b, t) => a + (b - a) * t; return L(L(L(g_(i, j, k), g_(i + 1, j, k), u), L(g_(i, j + 1, k), g_(i + 1, j + 1, k), u), v), L(L(g_(i, j, k + 1), g_(i + 1, j, k + 1), u), L(g_(i, j + 1, k + 1), g_(i + 1, j + 1, k + 1), u), v), w); };
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = sm(...lat[0], x, y, z), b = sm(...lat[1], x, y, z), c = sm(...lat[2], x, y, z); d[o++] = (a * .5 + b * .32 + c * .18) * 255; d[o++] = (b * .55 + c * .45) * 255; }
  return { grunge: g, noise3: texture({ w: N, h: N, d: N, fmt: 'rg8', wrap: 'repeat', data: d }) };
}
