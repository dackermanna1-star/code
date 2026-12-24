import * as THREE from '../vendor/three.module.min.js';
import { HEAD, EVENT, TERRAIN_FN, LIGHT } from './glsl.js';

const M = 192, Q = M / 4, S0 = .4, LEVELS = 13;   // clipmap: 192 quads across per ring, 0.4 m .. 1.6 km spacing

const VS = /* glsl */`${HEAD}${EVENT}${TERRAIN_FN}
in vec2 position; in vec4 iBlock;   // block origin xz (grid units), spacing, ring level
out vec3 vW; out vec2 vP; out float vMelt;
void main(){
  float s=iBlock.z; vec2 org=floor(uCam.xz/(2.*s))*2.*s; vec2 g=iBlock.xy+position;
  g-=2.*vec2(lessThan(g,vec2(-95.5)));   // widen the first row/column to cover the parent ring's snap offset
  vec2 p=org+g*s;
  // geomorph towards the coarser ring to hide seams
  vec2 e=abs(p-uCam.xz)/(s*${(M / 2).toFixed(1)}); float m=smoothstep(.74,.96,max(e.x,e.y)); vec2 fr=fract(g*.5)*2.; p-=fr*s*m;
  float h=baseH(p); float sc; if(uHitN>0) h+=hitDepth(p,sc); h+=groundWave(p);
  h=craterH(p,h,vMelt); vec2 d=p-uCam.xz; vP=p; vW=vec3(p.x,h-dot(d,d)/(2.*6.371e6),p.y); gl_Position=project(vW);
}`;

const FS = /* glsl */`${HEAD}${EVENT}${TERRAIN_FN}${LIGHT}
uniform sampler2DArray tGC, tGN; in vec3 vW; in vec2 vP; in float vMelt; out vec4 o;
struct Lay{ vec3 c; vec2 n; float h; };
Lay layer(float id, vec2 uv, float mixv){ vec2 u2=mat2(.8,.6,-.6,.8)*uv*.71+.37;
  vec4 a=texture(tGC,vec3(uv,id)), b=texture(tGC,vec3(u2,id)); vec3 na=texture(tGN,vec3(uv,id)).xyz, nb=texture(tGN,vec3(u2,id)).xyz;
  float k=smoothstep(.35,.65,mixv+(nb.z-na.z)*.35); Lay l; l.c=mix(a.rgb,b.rgb,k); l.c*=l.c; vec2 n2=(nb.xy*2.-1.)*mat2(.8,.6,-.6,.8); l.n=mix(na.xy*2.-1.,n2,k); l.h=mix(na.z,nb.z,k); return l; }
void main(){
  vec3 rel=vW-uCam; float dist=length(rel); vec3 V=-rel/dist; vec2 p=vP;
  vec4 m=baseM(p); vec3 N=baseN(p); float hs=0.; vec3 w=mapW(p);
  vec4 n1=texture(tNoise,p/613.), n2=texture(tNoise,p/83.), n3=texture(tNoise,p/11.);
  if(uHitN>0){ float a,b2,c2; float e=.5; float h0=hitDepth(p,hs), hx=hitDepth(p+vec2(e,0.),a), hz=hitDepth(p+vec2(0.,e),b2); N=normalize(N+vec3(h0-hx,0.,h0-hz)/e); }
  if(uCraterG>0. && dist>9000.){ vec3 dn=normalize(cross(dFdy(vW),dFdx(vW))); if(dn.y<0.) dn=-dn; N=normalize(mix(N,dn,smoothstep(9000.,14000.,dist))); }
  float forest=m.r, grass=m.g, rock=sat(max(m.b*1.25,smoothstep(.70,.95,length(N.xz)/N.y)));
  float crown=0.; vec3 alb; vec2 nd=vec2(0.); float ao=1., rough=.9, spec=.35, hgt=.5; float farK=smoothstep(60.,260.,dist);
  float fe=sat(forest+ (n2.r-.5)*.5);
  // --- near field: photo-scanned layers with height blending
  vec3 cn=vec3(.05);
  if(dist<270.){ vec2 u=p*.42; float mv=n3.g;
    Lay g=layer(0.,u,mv), ms=layer(1.,u*.8,mv), lf=layer(2.,u*.9,mv);
    float wl=smoothstep(.25,.6,fe+(lf.h-.5)*.35), wm=smoothstep(.45,.7,n2.g+(ms.h-.5)*.3)*(.35+.65*wl);
    cn=g.c*vec3(.30,.56,.16)*mix(.46,1.,smoothstep(12.,90.,dist)); nd=g.n; hgt=g.h; vec3 mo=ms.c*vec3(.55,.78,.42); vec3 li=lf.c*vec3(.72,.70,.62);
    cn=mix(cn,li,wl); nd=mix(nd,lf.n,wl); hgt=mix(hgt,lf.h,wl); cn=mix(cn,mo,wm*.8); nd=mix(nd,ms.n,wm*.8);
    if(rock>.02){ vec3 an=pow(abs(N),vec3(4.)); an/=an.x+an.y+an.z; Lay r1=layer(3.,vW.xz*.22,mv); vec3 c1=texture(tGC,vec3(vW.zy*.22,3.)).rgb, c2=texture(tGC,vec3(vW.xy*.22,3.)).rgb;
      vec3 rc=(r1.c*an.y+c1*c1*an.x+c2*c2*an.z)*vec3(.74,.90,1.10); float wr=smoothstep(.25,.6,rock+(r1.h-.5)*.4); cn=mix(cn,rc*.95,wr); nd=mix(nd,r1.n,wr); } }
  // --- far field: averaged ground plus unresolved canopy
  vec3 gFar=vec3(.086,.152,.026)*(.72+.55*n2.r)*(.8+.4*n1.g); gFar=mix(gFar,vec3(.128,.158,.045),smoothstep(.5,.8,n1.b+n2.b*.3-.12)*.45);
  vec3 cFar=vec3(.0165,.0275,.0100)*(.65+.7*n2.g);
  if(dist>900.){ vec2 q=p/ (dist>16000.?70.:14.); vec4 c=texture(tNoise,q*.11), c0=texture(tNoise,q*.031); crown=c.r-.5; float am=smoothstep(900.,2600.,dist)*sat(fe*1.6); N=normalize(N+vec3((c.g-.5),0.,(c.b-.5))*1.5*am); cFar*=.55+1.0*c.r+.35*(c0.g-.5); }
  vec3 far=mix(gFar,cFar,smoothstep(.12,.5,fe)); 
  if(rock>.01&&farK>0.){ vec2 rs=vec2(dot(p,vec2(.7,.7)),vW.y*1.7); vec3 a=texture(tGC,vec3(rs/47.,6.)).rgb, b=texture(tGC,vec3(vec2(p.x-p.y,vW.y*2.)/19.,3.)).rgb; vec3 q3=vec3(p,vW.y); float ck=texture(tNoise,vec2(dot(p,vec2(.7,-.7)),vW.y*2.6)/210.).r*.55+texture(tNoise,vec2(dot(p,vec2(.7,-.7))*1.6,vW.y*.55)/61.).g*.5+texture(tNoise,p/23.).b*.25; vec3 rk=mix(a*a*1.5,b*b*1.25,.6); rk=mix(vec3(dot(rk,vec3(.33))),rk,.55)*vec3(.80,.765,.71)*mix(.28,1.45,smoothstep(.38,.86,ck)); float wr=smoothstep(.22,.55,rock+(b.g-.4)*.5+(ck-.6)*.5); far=mix(far,rk,wr); N=normalize(N+vec3(texture(tNoise,vec2(p.x+p.y,vW.y*2.)/97.).r-.5,(ck-.65)*.5,texture(tNoise,vec2(p.x-p.y,vW.y*2.)/83.).g-.5)*2.2*wr*farK); }
  vec3 gn=mix(cn,gFar,smoothstep(14.,80.,dist)*(1.-smoothstep(.12,.5,fe))*(1.-smoothstep(.2,.5,rock)));
  alb=mix(gn,far,farK); ao=mix(.55+.45*hgt,1.,farK);
  // shade under a closed canopy that the shadow cascades no longer cover
  float canopy=smoothstep(.35,.85,forest)*(1.-rock); float vis=mix(m.a,1.,smoothstep(1000.,300.,dist)); ao*=1.-.62*canopy*(1.-farK*.55*step(900.,dist)); 
  vis*=1.-canopy*smoothstep(uSC[2].w*.7,uSC[2].w,dist)*(1.-smoothstep(900.,2200.,dist))*.8;
  vec3 up=abs(N.y)>.99?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 T=normalize(vec3(N.y,-N.x,0.)), B=cross(N,T); N=normalize(N+(T*nd.x-B*nd.y)*.85*(1.-farK));   // +v is +z here
  // --- event damage
  vec3 emi=vec3(0.); float age=blastAge(p); float ch=max(sat(uBurn*1.35-n2.b*.55-.2*n3.r)*step(0.,uT),smoothstep(-.05,.35,age));
  ch*=1.-smoothstep(.8,1.,rock)*.15; ch=max(ch,hs);
  if(ch>.001){ vec3 bc=vec3(.018,.015,.013); if(dist<270.){ Lay b=layer(5.,p*.4,n3.g); Lay dt=layer(4.,p*.33,n3.r); bc=mix(b.c*vec3(.30,.27,.25),dt.c*.40,smoothstep(.55,.8,n2.r+hs*.6)); nd=b.n; } bc=mix(bc,vec3(.052,.049,.047),smoothstep(.45,.75,n2.a)*.7);
    alb=mix(alb,bc*(.75+.5*n2.r),ch); spec*=1.-ch*.7;
    float em=smoothstep(.50,.68,n3.b*.55+n2.r*.45)*smoothstep(.56,.74,texture(tNoise,p/1.1).g*.55+texture(tNoise,p/.37).r*.45)*1.5; float cool=exp(-max(age,0.)/70.); emi+=vec3(1.,.20,.025)*em*ch*(.5+.5*sin(uTime*2.3+n3.r*40.))*2.2*max(cool,.10)*smoothstep(900.,200.,dist);
    emi+=vec3(1.,.16,.02)*smoothstep(.50,.75,n2.b+n1.r*.35-.1)*smoothstep(.45,.75,texture(tNoise,p/17.).a)*ch*cool*2.0*smoothstep(150.,900.,dist)*(1.-smoothstep(5000.,14000.,dist)); }
  if(hs>0.){ float hot=0.; for(int i=0;i<uHitN;i++){ vec4 q=uHits[i]; if(q.w<0.) continue; float r=length(p-q.xy)/q.z; hot=max(hot,(1.-smoothstep(.2,1.1,r+n3.r*.5))*exp(-q.w/16.)); } emi+=vec3(1.,.24,.03)*hot*hot*9.; }
  if(vMelt>0.){ float cr=texture(tNoise,p/7100.).r+.5*texture(tNoise,p/2300.).g+.25*texture(tNoise,p/700.).b; float vein=smoothstep(.065,.0,abs(cr-.93))*smoothstep(.35,.75,texture(tNoise,p/11000.).a); float heat=exp(-max(uT-8.,0.)/160.); alb=mix(alb,vec3(.022,.018,.016),vMelt); emi+=blackbody(1.25+.9*heat*vMelt)*(vein*5.+.55)*vMelt*heat*2.2; }
  float sh=dist<uSC[2].w?shadowAt(vW,normalize(baseN(p)),TAPS,gl_FragCoord.xy):1.;
  vec3 c=lit(N,V,alb,rough,spec*.5,ao,0.,vec3(0.),sh,vis)+emi; o=vec4(fog(c,vW),1.);
}`;

export class Terrain {
  constructor(shared, q) {
    const n = Q + 1, pos = new Float32Array(n * n * 2), idx = new Uint16Array(Q * Q * 6); let k = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { pos[(y * n + x) * 2] = x; pos[(y * n + x) * 2 + 1] = y; }
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) { const a = y * n + x, b = a + 1, c = a + n, d = c + 1; if ((x + y) & 1) idx.set([a, c, b, b, c, d], k); else idx.set([a, c, d, a, d, b], k); k += 6; }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.blocks = []; for (let l = 0; l < LEVELS; l++) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (l === 0 || i === 0 || i === 3 || j === 0 || j === 3) this.blocks.push([(i - 2) * Q, (j - 2) * Q, S0 * 2 ** l, l]);
    this.arr = new Float32Array(this.blocks.length * 4); this.att = new THREE.InstancedBufferAttribute(this.arr, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iBlock', this.att); g.instanceCount = 0;
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...shared }, defines: { TAPS: q.taps }, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60;
  }
  // block-level frustum culling (2.5D: generous vertical bounds)
  update(cam, frustum) {
    let n = 0; const a = this.arr;
    for (const [bx, bz, s, l] of this.blocks) {
      const ox = Math.floor(cam.x / (2 * s)) * 2 * s + (bx + Q / 2) * s, oz = Math.floor(cam.z / (2 * s)) * 2 * s + (bz + Q / 2) * s, r = Q * s * .72, v = l < 6 ? 200 : 2600;
      if (l > 1 && !frustum.sphereRel(ox - cam.x, 0, oz - cam.z, r + v)) continue;
      a[n * 4] = bx; a[n * 4 + 1] = bz; a[n * 4 + 2] = s; a[n * 4 + 3] = l; n++;
    }
    this.att.clearUpdateRanges(); this.att.addUpdateRange(0, n * 4); this.att.needsUpdate = true; this.geo.instanceCount = n; this.count = n;
  }
}
