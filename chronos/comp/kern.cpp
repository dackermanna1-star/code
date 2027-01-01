// Chronos compositor kernels: exact plate reprojection, wind, deferred water, fog, particles, lens.  g++ -O3 -march=native -ffast-math -fopenmp
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#include <algorithm>
#include <atomic>
using std::vector; using std::min; using std::max;
typedef float f32; static const f32 FAR_=3e4f, INFZ=1e9f;
struct Cam{ f32 p[3], R[9]; f32 fx; int W,H; };                       // R row-major world<-cam, cam looks down -z ; fx in pixels
static inline void ray(const Cam&c,f32 x,f32 y,f32*d){ f32 a=(x+.5f-c.W*.5f)/c.fx, b=-(y+.5f-c.H*.5f)/c.fx; for(int i=0;i<3;i++) d[i]=c.R[i*3]*a+c.R[i*3+1]*b-c.R[i*3+2]; } // z-depth 1
static inline bool proj(const Cam&c,const f32*P,f32&x,f32&y,f32&z){ f32 q[3]={P[0]-c.p[0],P[1]-c.p[1],P[2]-c.p[2]}; f32 X=c.R[0]*q[0]+c.R[3]*q[1]+c.R[6]*q[2],Y=c.R[1]*q[0]+c.R[4]*q[1]+c.R[7]*q[2]; z=-(c.R[2]*q[0]+c.R[5]*q[1]+c.R[8]*q[2]); if(z<1e-3f) return false; x=c.W*.5f+c.fx*X/z-.5f; y=c.H*.5f-c.fx*Y/z-.5f; return true; }
static inline uint32_t hs(int x,int y,int z){ uint32_t h=x*374761393u+y*668265263u+z*2147483647u*0+z*1274126177u; h=(h^(h>>13))*1274126177u; return h^(h>>16); }
static inline f32 h01(int x,int y,int z){ return (hs(x,y,z)&0xffffff)*(1.f/16777216.f); }
static inline f32 vn(f32 x,f32 y,f32 z){ int i=(int)floorf(x),j=(int)floorf(y),k=(int)floorf(z); f32 a=x-i,b=y-j,c=z-k; a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
  auto L=[](f32 p,f32 q,f32 t){return p+(q-p)*t;}; return L(L(L(h01(i,j,k),h01(i+1,j,k),a),L(h01(i,j+1,k),h01(i+1,j+1,k),a),b),L(L(h01(i,j,k+1),h01(i+1,j,k+1),a),L(h01(i,j+1,k+1),h01(i+1,j+1,k+1),a),b),c); }
static inline f32 fb(f32 x,f32 y,f32 z,int o){ f32 s=0,a=.5f,n=0; for(int i=0;i<o;i++){ s+=a*vn(x,y,z); n+=a; x=x*2.03f+17.1f; y=y*2.03f+3.7f; z=z*2.03f+9.2f; a*=.5f;} return s/n; }
// wind: horizontal displacement in metres for a unit-flexible thing at world P.  travelling gusts + individual flutter
static inline void wind(const f32*P,f32 t,f32 str,f32*d){ f32 g=.35f+1.3f*fb(P[0]*.11f-t*.55f,P[1]*.11f-t*.2f,t*.08f,2); f32 ph=vn(P[0]*1.7f,P[1]*1.7f,P[2]*.6f)*9.f; f32 a=sinf(t*1.9f+ph)*.55f+sinf(t*3.3f+ph*1.7f)*.28f+sinf(t*5.9f+ph*2.9f)*.12f; d[0]=str*g*(.35f*(g-.9f)+.5f*a); d[1]=str*g*.3f*(sinf(t*2.3f+ph*1.3f)*.6f+.3f*a); d[2]=-str*g*.10f*fabsf(a); }
static inline void cub(f32 t,f32*w){ // Catmull-Rom (a=-.5)
  f32 t2=t*t,t3=t2*t; w[0]=-.5f*t3+t2-.5f*t; w[1]=1.5f*t3-2.5f*t2+1; w[2]=-1.5f*t3+2*t2+.5f*t; w[3]=.5f*t3-.5f*t2; }
static inline void samp(const f32*I,int W,int H,f32 x,f32 y,f32*o){ // bicubic with anti-ringing clamp, RGB
  x=min(max(x,0.f),W-1.001f); y=min(max(y,0.f),H-1.001f); int ix=(int)x,iy=(int)y; f32 wx[4],wy[4]; cub(x-ix,wx); cub(y-iy,wy); f32 s[3]={0,0,0},lo[3]={1e9f,1e9f,1e9f},hi[3]={-1e9f,-1e9f,-1e9f};
  for(int j=0;j<4;j++){ int yy=min(max(iy+j-1,0),H-1); for(int i=0;i<4;i++){ int xx=min(max(ix+i-1,0),W-1); const f32*p=I+3*(yy*W+xx); f32 w=wx[i]*wy[j]; for(int c=0;c<3;c++){ s[c]+=w*p[c]; if((i==1||i==2)&&(j==1||j==2)){lo[c]=min(lo[c],p[c]);hi[c]=max(hi[c],p[c]);} } } }
  for(int c=0;c<3;c++) o[c]=min(max(s[c],lo[c]),hi[c]); }
static inline void bil(const f32*I,int W,int H,int C,f32 x,f32 y,f32*o){ x=min(max(x,0.f),W-1.001f); y=min(max(y,0.f),H-1.001f); int i=(int)x,j=(int)y; f32 a=x-i,b=y-j; const f32*p=I+C*(j*W+i); for(int c=0;c<C;c++) o[c]=(p[c]*(1-a)+p[c+C]*a)*(1-b)+(p[c+C*W]*(1-a)+p[c+C*W+C]*a)*b; }
extern "C" {
// Reproject one plate into the output camera.  zo: output depth (INFZ=sky) for this plate; wo: coverage/confidence; co: colour
void reproj(const f32*col,const f32*dep,const f32*sway,const Cam*pc,const Cam*oc,f32 t,f32 wstr,f32*co,f32*zo,f32*wo,f32*so){
  int W=oc->W,H=oc->H,PW=pc->W,PH=pc->H; vector<std::atomic<uint64_t>> zb((size_t)W*H); 
  #pragma omp parallel for
  for(int i=0;i<W*H;i++) zb[i].store(~0ull,std::memory_order_relaxed);
  auto put=[&](int x,int y,f32 z,f32 s){ if(x<0||y<0||x>=W||y>=H) return; uint32_t zi; memcpy(&zi,&z,4); uint64_t v=((uint64_t)zi<<32)|(uint32_t)min(65535.f,max(0.f,s)*16384.f); auto&a=zb[(size_t)y*W+x]; uint64_t o=a.load(std::memory_order_relaxed); while(v<o&&!a.compare_exchange_weak(o,v,std::memory_order_relaxed)); };
  f32 mag=max(1.f,oc->fx/pc->fx*1.02f);
  #pragma omp parallel for schedule(dynamic,16)
  for(int y=0;y<PH;y++) for(int x=0;x<PW;x++){ size_t k=(size_t)y*PW+x; f32 z=dep[k]; if(z>FAR_) continue; f32 d[3]; ray(*pc,x,y,d); f32 P[3]={pc->p[0]+d[0]*z,pc->p[1]+d[1]*z,pc->p[2]+d[2]*z}; f32 s=sway?sway[k]:0; if(s>.004f){ f32 w[3]; wind(P,t,wstr*s,w); for(int c=0;c<3;c++)P[c]+=w[c]; }
    f32 X,Y,Z; if(!proj(*oc,P,X,Y,Z)) continue; int r=mag>1.5f?1:0; int xa=(int)floorf(X),ya=(int)floorf(Y); for(int j=-r;j<=1+r;j++)for(int i=-r;i<=1+r;i++) if(fabsf(X-(xa+i))<.5f*mag+.28f&&fabsf(Y-(ya+j))<.5f*mag+.28f) put(xa+i,ya+j,Z,s); }
  #pragma omp parallel for schedule(dynamic,16)
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ size_t k=(size_t)y*W+x; uint64_t v=zb[k].load(std::memory_order_relaxed); f32 z=INFZ,s=0; int hole=0; auto get=[&](int i,int j,f32&zz,f32&ss){ uint64_t q=zb[(size_t)j*W+i].load(std::memory_order_relaxed); if(q==~0ull) return false; uint32_t zi=q>>32; memcpy(&zz,&zi,4); ss=(q&0xffff)/16384.f; return true; };
    if(v!=~0ull) get(x,y,z,s); else { int n=0; f32 zs[8],sm=0; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ int a=x+i,b=y+j; f32 zz,ss; if((i||j)&&a>=0&&b>=0&&a<W&&b<H&&get(a,b,zz,ss)){zs[n++]=zz;sm=max(sm,ss);} } if(n>=5){ std::nth_element(zs,zs+n/2,zs+n); z=zs[n/2]; s=sm; } else hole=1; }
    f32 d[3]; ray(*oc,x,y,d); f32 X,Y,Z,c[3]; wo[k]=0; zo[k]=z; so[k]=s;
    if(z>=INFZ){ f32 q[3]={pc->p[0]+d[0]*1e5f,pc->p[1]+d[1]*1e5f,pc->p[2]+d[2]*1e5f}; if(proj(*pc,q,X,Y,Z)){ int a=(int)lrintf(X),b=(int)lrintf(Y); bool in=a>=0&&b>=0&&a<PW&&b<PH; if(in||(X>-PW*.02f&&X<PW*1.02f&&Y>-PH*.02f&&Y<PH*1.02f)){ samp(col,PW,PH,X,Y,&co[3*k]); a=min(max(a,0),PW-1); b=min(max(b,0),PH-1); bool sk=dep[(size_t)b*PW+a]>FAR_; wo[k]=in?(sk?1.f:.02f):.01f; continue; } } co[3*k]=co[3*k+1]=co[3*k+2]=0; continue; }
    f32 P[3]={oc->p[0]+d[0]*z,oc->p[1]+d[1]*z,oc->p[2]+d[2]*z}; if(s>.004f){ f32 w[3],Q[3]={P[0],P[1],P[2]}; for(int it=0;it<2;it++){ wind(Q,t,wstr*s,w); for(int c2=0;c2<3;c2++)Q[c2]=P[c2]-w[c2]; } memcpy(P,Q,12); }
    if(!proj(*pc,P,X,Y,Z)||X<-.5f||Y<-.5f||X>PW-.5f||Y>PH-.5f){ co[3*k]=co[3*k+1]=co[3*k+2]=0; continue; }
    samp(col,PW,PH,X,Y,&co[3*k]); int a=min(max((int)lrintf(X),0),PW-1),b=min(max((int)lrintf(Y),0),PH-1); f32 zp=dep[(size_t)b*PW+a]; f32 e=fabsf(zp-Z)/(Z*.03f+.02f); f32 edge=min(min(X,PW-1-X)/(PW*.03f),min(Y,PH-1-Y)/(PH*.03f)); edge=min(1.f,max(.05f,edge)); f32 stretch=min(1.f,(pc->fx*Z>0?(oc->fx/z)/(pc->fx/Z):1)); stretch=1.f/max(.2f,stretch); wo[k]=edge*max(.03f,1.f-min(1.f,e*.8f))*min(1.f,stretch); (void)c;(void)hole; }
}
// blend N reprojected plates.  T: temporal weights.  nearest surface wins; residual holes flagged z=-1
void blend(int N,int n,const f32*const*C,const f32*const*Z,const f32*const*Wt,const f32*const*Sw,const f32*T,f32*co,f32*zo,f32*so){
  #pragma omp parallel for
  for(int k=0;k<n;k++){ f32 zm=INFZ*2,best=0; for(int i=0;i<N;i++) if(Wt[i][k]>.2f&&T[i]>.002f&&Z[i][k]<zm) zm=Z[i][k]; if(zm>INFZ) for(int i=0;i<N;i++) if(Wt[i][k]>0&&Z[i][k]<zm) zm=Z[i][k];
    f32 s[3]={0,0,0},w=0,z=0,sw=0,tol=zm>1e8f?1e9f:zm*.05f+.05f; for(int i=0;i<N;i++){ f32 a=Wt[i][k]*T[i]; if(a<=0) continue; if(Z[i][k]-zm>tol) a*=.02f; else if(a>best){best=a;z=Z[i][k];sw=Sw[i][k];} for(int c=0;c<3;c++) s[c]+=a*C[i][3*k+c]; w+=a; }
    if(w>1e-7f){ for(int c=0;c<3;c++) co[3*k+c]=s[c]/w; zo[k]=best>0?z:zm; so[k]=sw; } else { co[3*k]=co[3*k+1]=co[3*k+2]=0; zo[k]=-1; so[k]=0; } } }
// fill unflagged holes by pushing from neighbours (few sweeps)
void fill(f32*c,f32*z,int W,int H,int it){ for(int s=0;s<it;s++){ vector<int> id; for(int k=0;k<W*H;k++) if(z[k]<0) id.push_back(k); if(id.empty()) return; vector<f32> nc(id.size()*3),nz(id.size());
    #pragma omp parallel for
    for(size_t q=0;q<id.size();q++){ int k=id[q],x=k%W,y=k/W; f32 a[3]={0,0,0},n=0,zz=-1; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ int X=x+i,Y=y+j; if(X<0||Y<0||X>=W||Y>=H) continue; int m=Y*W+X; if(z[m]<0) continue; for(int e=0;e<3;e++)a[e]+=c[3*m+e]; n++; zz=max(zz,z[m]); } for(int e=0;e<3;e++) nc[3*q+e]=n?a[e]/n:0; nz[q]=zz; }
    for(size_t q=0;q<id.size();q++) if(nz[q]>=0){ memcpy(c+3*id[q],&nc[3*q],12); z[id[q]]=nz[q]; } } }

// ---- deferred water ------------------------------------------------------------------------------------------------
struct Water{ f32 zw, amp, scale, rough, flow[2], absorb[3], scat[3], caust, sund[3], sunc[3], fres, foam; };
static inline f32 wh(f32 x,f32 y,f32 t,const Water&w,f32 lod,f32*n){ // sum of dispersive ripples; returns height, accumulates slope
  f32 h=0; n[0]=n[1]=0; f32 L=w.scale; uint32_t s=7; f32 gx=x-w.flow[0]*t,gy=y-w.flow[1]*t; f32 warp=vn(gx*.35f/w.scale*.5f,gy*.35f/w.scale*.5f,t*.05f)*6.f; f32 patch=.25f+1.5f*fb(x*.05f/w.scale*.6f-t*.03f,y*.07f/w.scale*.6f,t*.04f,2); for(int i=0;i<11;i++){ s=s*1664525u+1013904223u; f32 a=((s>>8)&0xffff)/65535.f*6.2832f; s=s*1664525u+1013904223u; f32 p=((s>>8)&0xffff)/65535.f*6.28f; f32 k=6.2832f/L, om=sqrtf(9.81f*k+.00007f*k*k*k); f32 dx=cosf(a*.38f+.4f),dy=sinf(a*.38f+.4f); if(i%3==2){dx=cosf(a);dy=sinf(a);} f32 A=w.amp*L*(L<.25f?patch:1.f); f32 f=1.f/(1.f+lod*lod*k*k*.5f); f32 q=k*(dx*gx+dy*gy)+om*t+p+warp*(i&1?1.f:-.7f); h+=A*f*sinf(q); f32 c=A*f*k*cosf(q); n[0]+=c*dx; n[1]+=c*dy; L*=.66f; } return h; }
// light focused by the ripples onto the bed: iterated domain-warp caustic web, ~12 cm cells, noise-warped so that it never tiles visibly
static inline f32 caustic(f32 x,f32 y,f32 t,f32 blur){ f32 wx=vn(x*.9f,y*.9f,t*.11f)*1.3f,wy=vn(x*.9f+7,y*.9f+3,t*.09f)*1.3f; f32 out=0; for(int l=0;l<2;l++){ f32 sc=l?7.3f:4.6f,px=(x+wx*.35f)*sc+l*31.f-250.f,py=(y+wy*.35f)*sc*1.12f+l*17.f-250.f; px=fmodf(px,6.2832f)-250.f; py=fmodf(py,6.2832f)-250.f; f32 ix=px,iy=py,c=1,tt=t*(l?.62f:.5f)+23+l*5; for(int n=0;n<4;n++){ f32 q=tt*(1-3.5f/(n+1)); f32 nx=px+cosf(q-ix)+sinf(q+iy),ny=py+sinf(q-iy)+cosf(q+ix); ix=nx;iy=ny; f32 a=px/(sinf(ix+q)/.005f),b=py/(cosf(iy+q)/.005f); c+=1.f/sqrtf(a*a+b*b+1e-9f); } c*=.25f; c=1.17f-powf(c,1.4f); f32 v=powf(fabsf(c),5.5f+2.5f*(1-blur)); out+=v*(l?.45f:.8f); } return min(out,3.2f); }
// main colour/depth already hold the lake bed and everything above it; mc/mz: the mirrored view (flipped to match the screen), at its own resolution
void water(f32*c,const f32*z,const Cam*oc,const f32*mc,const f32*mz,int MW,int MH,const Water*w,f32 t,f32*zout,f32*mask){
  int W=oc->W,H=oc->H; vector<f32> src(c,c+(size_t)3*W*H);
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ size_t k=(size_t)y*W+x; mask[k]=0; zout[k]=z[k]; f32 d[3]; ray(*oc,x,y,d); if(d[2]>-1e-5f||oc->p[2]<=w->zw) continue; f32 s=(w->zw-oc->p[2])/d[2]; if(s>=z[k]||s>FAR_) continue;
    f32 P[3]={oc->p[0]+d[0]*s,oc->p[1]+d[1]*s,w->zw}; f32 L=sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]); f32 dist=s*L, cosv=-d[2]/L; f32 foot=s/oc->fx/max(.02f,cosv)*.5f; f32 g[2]; wh(P[0],P[1],t,*w,foot*1.2f,g); f32 nx=-g[0],ny=-g[1],nl=1.f/sqrtf(1+nx*nx+ny*ny); nx*=nl;ny*=nl; f32 nz=nl; f32 v[3]={d[0]/L,d[1]/L,d[2]/L};
    f32 vn_=-(v[0]*nx+v[1]*ny+v[2]*nz); vn_=max(.02f,vn_); f32 F=w->fres+(1-w->fres)*powf(1-vn_,5.f); F=min(1.f,F);
    f32 refl[3]={0,0,0}; int NS=dist<12?2:5; for(int q=0;q<NS;q++){ f32 jx=0,jy=0; if(q){ jx=(h01(x,y,q*7+1)-.5f); jy=(h01(x,y,q*7+2)-.5f); } f32 sl=w->rough*(.3f+min(1.f,foot*6.f)); f32 ax=nx+jx*sl,ay=ny+jy*sl*1.6f,az=nz; f32 dn=v[0]*ax+v[1]*ay+v[2]*az; f32 r[3]={v[0]-2*dn*ax,v[1]-2*dn*ay,v[2]-2*dn*az}; if(r[2]<.008f) r[2]=.008f+.3f*fabsf(r[2]);
      f32 D=40.f; { int a=min(max((int)((x+.5f)*MW/W),0),MW-1),b=min(max((int)((y+.5f)*MH/H),0),MH-1); f32 md=mz[(size_t)b*MW+a]; if(md>0) D=min(3000.f,max(.15f,(md-s)*L)); } f32 Q[3]={P[0]+r[0]*D,P[1]+r[1]*D,2*w->zw-(P[2]+r[2]*D)}; f32 X,Y,Zz,o[3]; if(proj(*oc,Q,X,Y,Zz)){ X=min(max(X,0.f),W-1.f); Y=min(max(Y,0.f),H-1.f); } else {X=x;Y=y;} bil(mc,MW,MH,3,(X+.5f)*MW/W-.5f,(Y+.5f)*MH/H-.5f,o); for(int e=0;e<3;e++) refl[e]+=min(o[e],60.f)/NS; }
    // refraction: shift the bed lookup, Beer-Lambert absorption plus in-scatter
    f32 depth0=(z[k]>FAR_?50.f:(z[k]-s)*L); f32 rf=min(1.f,depth0)*.30f; f32 X=x+nx*rf*oc->fx/max(.3f,s),Y=y-ny*rf*.5f*oc->fx/max(.3f,s); int Xi=min(max((int)lrintf(X),0),W-1),Yi=min(max((int)lrintf(Y),0),H-1); f32 dz=(z[(size_t)Yi*W+Xi]-s)*L; if(dz<0){X=x;Y=y;dz=depth0;} dz=min(dz,60.f); f32 bed[3]; bil(src.data(),W,H,3,X,Y,bed);
    f32 vert=dz*cosv; if(w->caust>0&&dz<40){ f32 bx=P[0]+v[0]*dz,by=P[1]+v[1]*dz; f32 ca=caustic(bx,by,t,min(1.f,vert*1.2f)); ca*=1.f/(1.f+foot*foot*900.f); ca+= .45f*(1-1.f/(1.f+foot*foot*900.f)); f32 m=1+w->caust*(ca-.45f)*min(1.f,vert*6)*expf(-vert*.5f); for(int e=0;e<3;e++) bed[e]*=m; }
    f32 path=dz+vert*1.1f; for(int e=0;e<3;e++){ f32 T=expf(-w->absorb[e]*path); bed[e]=bed[e]*T+w->scat[e]*(1-T); }
    f32 hx=w->sund[0]-v[0],hy=w->sund[1]-v[1],hz=w->sund[2]-v[2],hl=1.f/sqrtf(hx*hx+hy*hy+hz*hz+1e-9f); f32 nh=max(0.f,(hx*nx+hy*ny+hz*nz)*hl); f32 m2=.00012f+min(.02f,foot*foot*.5f*w->amp*40); f32 tn=(1-nh*nh)/(nh*nh+1e-6f); f32 D_=expf(-tn/m2)/(3.1416f*m2*nh*nh*nh*nh+1e-6f); f32 sp=min(D_*F*.25f/max(.06f,vn_),900.f);
    f32 shore=min(1.f,max(0.f,dz*cosv*18.f)); for(int e=0;e<3;e++) c[3*k+e]=(bed[e]*(1-F)+refl[e]*F)*shore+src[3*k+e]*(1-shore)*(.72f+.28f*(1-shore))+w->sunc[e]*sp*.02f*shore; zout[k]=s; mask[k]=shore; } }

// ---- participating media: height fog + drifting noise banks, single scattering with a sun phase lobe --------------------------------
struct Fog{ f32 dens,h0,hf, bank,bh0,bhf,bscale, vel[3], col[3], sunc[3], sund[3], g, maxd, warpn; };
void fog(f32*c,const f32*z,const Cam*oc,const Fog*f,f32 t,int step,int seed){
  int W=oc->W,H=oc->H,w=W/step+2,h=H/step+2; vector<f32> tr((size_t)w*h*5);          // low-res: T, rgb inscatter ; depth-aware upsample
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<h;j++) for(int i=0;i<w;i++){ int X=min(i*step,W-1),Y=min(j*step,H-1); f32 zz=z[(size_t)Y*W+X]; f32 d[3]; ray(*oc,X,Y,d); f32 L=sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]); f32 D=min(zz*L,f->maxd); for(int e=0;e<3;e++) d[e]/=L; f32 T=1,S=0,Sb=0; int N=f->bank>0?22:10; f32 jit=h01(i,j,seed); f32 pd=0; for(int q=0;q<N;q++){ f32 u=(q+jit)/N; f32 r=D*u*u*(u*.35f+.65f); f32 uu=(q+1.f)/N; f32 r1=D*uu*uu*(uu*.35f+.65f); f32 dr=r1-pd; pd=r1; f32 P[3]={oc->p[0]+d[0]*r,oc->p[1]+d[1]*r,oc->p[2]+d[2]*r}; f32 hh=max(0.f,P[2]-f->h0); f32 s=f->dens*expf(-hh/f->hf); if(f->bank>0){ f32 b=expf(-max(0.f,P[2]-f->bh0)/f->bhf); if(b>.01f){ f32 sc=f->bscale; f32 n=fb((P[0]-f->vel[0]*t)/sc,(P[1]-f->vel[1]*t)/sc,(P[2]*2.2f-f->vel[2]*t)/sc,4); n=max(0.f,n*2.6f-.95f-.25f*max(0.f,P[2]-f->bh0)/f->bhf); s+=f->bank*b*n; } } f32 a=expf(-s*dr); S+=T*(1-a); T*=a; if(T<.004f) break; }
    f32 cs=d[0]*f->sund[0]+d[1]*f->sund[1]+d[2]*f->sund[2]; f32 g=f->g; f32 ph=(1-g*g)/powf(1+g*g-2*g*cs,1.5f)*.25f; f32*o=&tr[((size_t)j*w+i)*5]; o[0]=T; for(int e=0;e<3;e++) o[1+e]=S*(f->col[e]+f->sunc[e]*ph); o[4]=zz; (void)Sb; }
  #pragma omp parallel for
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ size_t k=(size_t)y*W+x; f32 fx=(f32)x/step,fy=(f32)y/step; int i=(int)fx,j=(int)fy; f32 a=fx-i,b=fy-j,s=0,o[4]={0,0,0,0}; f32 zz=min(z[k],1e5f); for(int q=0;q<4;q++){ int I=i+(q&1),J=j+(q>>1); const f32*p=&tr[((size_t)J*w+I)*5]; f32 wt=((q&1)?a:1-a)*((q>>1)?b:1-b)+1e-4f; f32 dz=fabsf(min(p[4],1e5f)-zz)/(zz*.08f+.1f); wt/=(1+dz*dz*40); s+=wt; for(int e=0;e<4;e++) o[e]+=wt*p[e]; } for(int e=0;e<3;e++) c[3*k+e]=c[3*k+e]*o[0]/s+o[1+e]/s; } }

// ---- airborne particles (snow, dust, pollen, insects) in a camera-following torus volume, depth tested, motion-streaked -----------------
struct Part{ int n; f32 box,size,bright[3],vel[3],turb,alpha,glow; };
void particles(f32*c,const f32*z,const Cam*oc,const Cam*prev,const Part*q,f32 t,f32 dt,const f32*sund,int seed,f32 focus,f32 aper){
  int W=oc->W,H=oc->H; for(int i=0;i<q->n;i++){ f32 r0=h01(i,seed,1),r1=h01(i,seed,2),r2=h01(i,seed,3),r3=h01(i,seed,4); auto pos=[&](f32 tt,const Cam*cm,f32*P){ f32 b[3]={r0*q->box+q->vel[0]*tt*(.7f+.6f*r3),r1*q->box+q->vel[1]*tt*(.7f+.6f*r3),r2*q->box+q->vel[2]*tt*(.6f+.8f*r3)}; b[0]+=q->turb*(sinf(tt*1.3f+r1*40)+.5f*sinf(tt*2.9f+r2*50)); b[1]+=q->turb*(sinf(tt*1.1f+r2*40)+.5f*sinf(tt*2.3f+r0*50)); b[2]+=q->turb*.7f*sinf(tt*1.7f+r0*60); for(int e=0;e<3;e++){ f32 v=(b[e]-oc->p[e])/q->box+.5f; v-=floorf(v); P[e]=oc->p[e]+(v-.5f)*q->box; } }; f32 A[3],B[3]; pos(t,oc,A); pos(t-dt,prev,B); f32 x,y,zz,x1,y1,z1; if(fabsf(A[0]-B[0])+fabsf(A[1]-B[1])+fabsf(A[2]-B[2])>q->box*.3f) continue; if(!proj(*oc,A,x,y,zz)||!proj(*prev,B,x1,y1,z1)||zz<.25f) continue; if(x<-60||y<-60||x>W+60||y>H+60) continue;
    f32 rad=q->size*(.5f+r3)*oc->fx/zz*.5f; f32 coc=aper*fabsf(1.f/zz-1.f/focus)*oc->fx; f32 R=sqrtf(rad*rad+coc*coc+.25f); if(R>70) continue; f32 cov=rad*rad/(R*R); f32 len=hypotf(x1-x,y1-y); int ns=max(1,min(40,(int)(len/max(.7f,R*.6f)))); f32 v[3]={A[0]-oc->p[0],A[1]-oc->p[1],A[2]-oc->p[2]}; f32 vl=sqrtf(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]); f32 cs=max(0.f,(v[0]*sund[0]+v[1]*sund[1]+v[2]*sund[2])/vl); f32 gl=1+q->glow*powf(cs,12.f); f32 al=q->alpha*cov*min(1.f,(zz-.25f)*2.f)*min(1.f,(q->box*.5f-zz)*.4f); if(al<=0) continue;
    f32 per=min(1.f,(2*R)/(len+2*R)*1.0f); for(int s=0;s<ns;s++){ f32 u=(s+.5f)/ns; f32 cx=x+(x1-x)*u,cy=y+(y1-y)*u; f32 w=al*per*(ns>1?max(1.f/ns,min(1.f,len/ns/(2*R))):1.f); int xa=max(0,(int)(cx-R-1)),xb=min(W-1,(int)(cx+R+1)),ya=max(0,(int)(cy-R-1)),yb=min(H-1,(int)(cy+R+1)); for(int yy=ya;yy<=yb;yy++)for(int xx=xa;xx<=xb;xx++){ size_t k=(size_t)yy*W+xx; if(z[k]<zz) continue; f32 dd=hypotf(xx-cx,yy-cy)/R; f32 m=coc>1.5f?min(1.f,max(0.f,(1-dd)*R)):expf(-dd*dd*1.6f); f32 a=w*m; for(int e=0;e<3;e++) c[3*k+e]=c[3*k+e]*(1-a)+q->bright[e]*gl*a; } } } }

// ---- lens: disc bokeh (uniform CoC, separable-free spiral gather), used behind the watch -----------------------------------------
void bokeh(const f32*in,f32*out,int W,int H,f32 R,int ns,int seed){ vector<f32> ox(ns),oy(ns); for(int i=0;i<ns;i++){ f32 r=R*sqrtf((i+.5f)/ns),a=i*2.39996323f; ox[i]=r*cosf(a); oy[i]=r*sinf(a)*.98f; }
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ f32 s[3]={0,0,0},w=0; f32 a=h01(x,y,seed)*6.2832f,ca=cosf(a),sa=sinf(a); f32 mix_=min(1.f,R*.03f); ca=ca*mix_+(1-mix_); sa*=mix_; f32 nl=1/sqrtf(ca*ca+sa*sa+1e-6f); ca*=nl; sa*=nl; for(int i=0;i<ns;i++){ f32 u=x+ox[i]*ca-oy[i]*sa,v=y+ox[i]*sa+oy[i]*ca; u=u<0?-u:(u>W-1.01f?2*(W-1.01f)-u:u); v=v<0?-v:(v>H-1.01f?2*(H-1.01f)-v:v); f32 o[3]; bil(in,W,H,3,min(max(u,0.f),W-1.01f),min(max(v,0.f),H-1.01f),o); for(int e=0;e<3;e++) s[e]+=o[e]; w++; } for(int e=0;e<3;e++) out[3*((size_t)y*W+x)+e]=s[e]/w; } }
// camera-motion blur from depth: average along the exact screen-space path between shutter open and close
void mblur(const f32*in,const f32*z,f32*out,const Cam*oc,const Cam*c1,int ns){ int W=oc->W,H=oc->H;
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ size_t k=(size_t)y*W+x; f32 d[3]; ray(*oc,x,y,d); f32 zz=min(max(z[k],.05f),1e5f); f32 P[3]={oc->p[0]+d[0]*zz,oc->p[1]+d[1]*zz,oc->p[2]+d[2]*zz},X,Y,Z; if(!proj(*c1,P,X,Y,Z)){X=x;Y=y;} f32 dx=X-x,dy=Y-y,l=hypotf(dx,dy); if(l<.35f){ memcpy(out+3*k,in+3*k,12); continue; } if(l>220){dx*=220/l;dy*=220/l;} int n=min(ns,max(3,(int)(l*1.2f))); f32 s[3]={0,0,0},j=h01(x,y,3); for(int i=0;i<n;i++){ f32 u=(i+j)/n-.5f; f32 o[3]; bil(in,W,H,3,min(max(x+dx*u,0.f),W-1.01f),min(max(y+dy*u,0.f),H-1.01f),o); for(int e=0;e<3;e++) s[e]+=o[e]; } for(int e=0;e<3;e++) out[3*k+e]=s[e]/n; } }
// generic displacement lookup (refraction): out(x,y)=in(x+dx,y+dy), dispersion scales displacement per channel
void warp(const f32*in,f32*out,int W,int H,const f32*dx,const f32*dy,f32 disp){
  #pragma omp parallel for schedule(dynamic,16)
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ size_t k=(size_t)y*W+x; for(int e=0;e<3;e++){ f32 s=1+(e-1)*disp; f32 u=x+dx[k]*s,v=y+dy[k]*s; u=u<0?-u:(u>W-1.01f?2*(W-1.01f)-u:u); v=v<0?-v:(v>H-1.01f?2*(H-1.01f)-v:v); f32 o[3]; bil(in,W,H,3,min(max(u,0.f),W-1.01f),min(max(v,0.f),H-1.01f),o); out[3*k+e]=o[e]; } } }
// small anti-aliased rasteriser for living / moving things.  V,N world space, C linear albedo; lit by sun + two-tone sky. 3x3 supersampled tile, depth tested against the plate
void raster(f32*c,f32*z,const Cam*oc,const f32*V,const f32*N,const f32*C,int nv,const int*T,int nt,const f32*sund,const f32*sunc,const f32*sky,const f32*gnd,f32 spec,f32 trans,f32 opacity){
  const int S=3; vector<f32> X(nv),Y(nv),Z(nv); f32 xa=1e9f,xb=-1e9f,ya=1e9f,yb=-1e9f; for(int i=0;i<nv;i++){ if(!proj(*oc,V+3*i,X[i],Y[i],Z[i])||Z[i]<.05f){Z[i]=-1;continue;} xa=min(xa,X[i]);xb=max(xb,X[i]);ya=min(ya,Y[i]);yb=max(yb,Y[i]); } if(xb<xa) return; int x0=max(0,(int)floorf(xa)-1),x1=min(oc->W-1,(int)ceilf(xb)+1),y0=max(0,(int)floorf(ya)-1),y1=min(oc->H-1,(int)ceilf(yb)+1); if(x0>x1||y0>y1) return; int w=(x1-x0+1)*S,h=(y1-y0+1)*S; vector<f32> zb((size_t)w*h,1e9f),cb((size_t)w*h*3);
  vector<f32> L((size_t)nv*3); for(int i=0;i<nv;i++){ const f32*n=N+3*i; f32 v[3]={oc->p[0]-V[3*i],oc->p[1]-V[3*i+1],oc->p[2]-V[3*i+2]}; f32 vl=1/sqrtf(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]+1e-9f); f32 nn[3]={n[0],n[1],n[2]}; f32 fv=(n[0]*v[0]+n[1]*v[1]+n[2]*v[2]); if(trans>0&&fv<0) for(int e=0;e<3;e++) nn[e]=-nn[e]; f32 d=nn[0]*sund[0]+nn[1]*sund[1]+nn[2]*sund[2]; f32 dl=max(0.f,d)+trans*max(0.f,-d); f32 u=.5f+.5f*nn[2]; f32 hx=sund[0]+v[0]*vl,hy=sund[1]+v[1]*vl,hz=sund[2]+v[2]*vl,hl=1/sqrtf(hx*hx+hy*hy+hz*hz+1e-9f); f32 s=spec*powf(max(0.f,(nn[0]*hx+nn[1]*hy+nn[2]*hz)*hl),48.f)*(d>0); for(int e=0;e<3;e++) L[3*i+e]=C[3*i+e]*(sunc[e]*dl+sky[e]*u+gnd[e]*(1-u))+sunc[e]*s; }
  for(int t=0;t<nt;t++){ int a=T[3*t],b=T[3*t+1],d=T[3*t+2]; if(Z[a]<0||Z[b]<0||Z[d]<0) continue; f32 ax=(X[a]-x0+.5f)*S,ay=(Y[a]-y0+.5f)*S,bx=(X[b]-x0+.5f)*S,by=(Y[b]-y0+.5f)*S,dx=(X[d]-x0+.5f)*S,dy=(Y[d]-y0+.5f)*S; f32 ar=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax); if(fabsf(ar)<1e-6f) continue; int ia=max(0,(int)(min(ax,min(bx,dx))-.5f)),ib=min(w-1,(int)(max(ax,max(bx,dx))+.5f)),ja=max(0,(int)(min(ay,min(by,dy))-.5f)),jb=min(h-1,(int)(max(ay,max(by,dy))+.5f)); for(int j=ja;j<=jb;j++)for(int i=ia;i<=ib;i++){ f32 px=i+.5f,py=j+.5f; f32 w0=((bx-px)*(dy-py)-(by-py)*(dx-px))/ar,w1=((dx-px)*(ay-py)-(dy-py)*(ax-px))/ar,w2=1-w0-w1; if(w0<-.001f||w1<-.001f||w2<-.001f) continue; f32 zz=w0*Z[a]+w1*Z[b]+w2*Z[d]; size_t k=(size_t)j*w+i; if(zz<zb[k]){ zb[k]=zz; for(int e=0;e<3;e++) cb[3*k+e]=w0*L[3*a+e]+w1*L[3*b+e]+w2*L[3*d+e]; } } }
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){ size_t k=(size_t)y*oc->W+x; f32 s[3]={0,0,0},n=0,zm=1e9f; for(int j=0;j<S;j++)for(int i=0;i<S;i++){ size_t q=(size_t)((y-y0)*S+j)*w+(x-x0)*S+i; if(zb[q]<1e8f&&zb[q]<z[k]*1.002f+.01f){ n++; for(int e=0;e<3;e++) s[e]+=cb[3*q+e]; zm=min(zm,zb[q]); } } if(n<=0) continue; f32 a=opacity*n/(S*S); for(int e=0;e<3;e++) c[3*k+e]=c[3*k+e]*(1-a)+s[e]/n*a; if(a>.5f) z[k]=zm; } }
// soft contact shadow: darkens surfaces inside an ellipsoid (world space)
void shade_blob(f32*c,const f32*z,const Cam*oc,const f32*p,f32 rx,f32 ry,f32 rz,f32 ang,f32 k){ f32 X,Y,Z; if(!proj(*oc,p,X,Y,Z)) return; f32 R=max(rx,ry)*3*oc->fx/Z+4; int x0=max(0,(int)(X-R)),x1=min(oc->W-1,(int)(X+R)),y0=max(0,(int)(Y-R)),y1=min(oc->H-1,(int)(Y+R)); f32 cs=cosf(ang),sn=sinf(ang); for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){ size_t q=(size_t)y*oc->W+x; if(z[q]>FAR_) continue; f32 d[3]; ray(*oc,x,y,d); f32 a=oc->p[0]+d[0]*z[q]-p[0],b=oc->p[1]+d[1]*z[q]-p[1],e=oc->p[2]+d[2]*z[q]-p[2]; f32 u=(a*cs+b*sn)/rx,v=(-a*sn+b*cs)/ry,w=e/rz; f32 m=1-k*expf(-(u*u+v*v)*1.1f-w*w); for(int g=0;g<3;g++) c[3*q+g]*=m; } }
void noise2(f32*o,int W,int H,f32 sx,f32 sy,f32 ox,f32 oy,f32 t,int oct){
  #pragma omp parallel for
  for(int y=0;y<H;y++) for(int x=0;x<W;x++) o[(size_t)y*W+x]=fb(x*sx+ox,y*sy+oy,t,oct); }
void wpos(const f32*z,const Cam*oc,f32*P){ 
  #pragma omp parallel for
  for(int y=0;y<oc->H;y++) for(int x=0;x<oc->W;x++){ size_t k=(size_t)y*oc->W+x; f32 d[3]; ray(*oc,x,y,d); f32 zz=min(z[k],1e5f); for(int e=0;e<3;e++) P[3*k+e]=oc->p[e]+d[e]*zz; } }

// rigid layer (gloves, watch): RGBA premultiplied plate whose parts may each have moved (M[p]: 3x4 rig->rig).  forward z-splat with part ids, exact inverse gather
void reprojL(const f32*col,const f32*dep,const f32*part,const Cam*pc,const Cam*oc,const f32*M,int np,f32*co,f32*zo,f32*wo){
  int W=oc->W,H=oc->H,PW=pc->W,PH=pc->H; vector<std::atomic<uint64_t>> zb((size_t)W*H); vector<f32> IM(np*12);
  for(int p=0;p<np;p++){ const f32*m=M+12*p; f32*q=&IM[12*p]; for(int i=0;i<3;i++){ for(int j=0;j<3;j++) q[i*4+j]=m[j*4+i]; q[i*4+3]=-(m[0*4+i]*m[3]+m[1*4+i]*m[7]+m[2*4+i]*m[11]); } }
  auto ap=[](const f32*m,const f32*P,f32*Q){ for(int i=0;i<3;i++) Q[i]=m[i*4]*P[0]+m[i*4+1]*P[1]+m[i*4+2]*P[2]+m[i*4+3]; };
  #pragma omp parallel for
  for(int i=0;i<W*H;i++) zb[i].store(~0ull,std::memory_order_relaxed);
  f32 mag=max(1.f,oc->fx/pc->fx*1.02f);
  #pragma omp parallel for schedule(dynamic,16)
  for(int y=0;y<PH;y++) for(int x=0;x<PW;x++){ size_t k=(size_t)y*PW+x; f32 z=dep[k]; if(!(z<50.f)||col[4*k+3]<.004f) continue; int p=min(np-1,max(0,(int)lrintf(part[k]*16))); f32 d[3]; ray(*pc,x,y,d); f32 P[3]={pc->p[0]+d[0]*z,pc->p[1]+d[1]*z,pc->p[2]+d[2]*z},Q[3]; ap(M+12*p,P,Q); f32 X,Y,Z; if(!proj(*oc,Q,X,Y,Z)) continue; f32 mg=mag*min(3.f,max(1.f,(oc->fx/Z)/(pc->fx/z))); int r=mg>1.5f?2:1; int xa=(int)floorf(X),ya=(int)floorf(Y); uint32_t zi; memcpy(&zi,&Z,4); uint64_t v=((uint64_t)zi<<32)|(uint32_t)p;
    for(int j=-r+1;j<=r;j++)for(int i=-r+1;i<=r;i++){ int a=xa+i,b=ya+j; if(a<0||b<0||a>=W||b>=H||fabsf(X-a)>.5f*mg+.3f||fabsf(Y-b)>.5f*mg+.3f) continue; auto&q=zb[(size_t)b*W+a]; uint64_t o=q.load(std::memory_order_relaxed); while(v<o&&!q.compare_exchange_weak(o,v,std::memory_order_relaxed)); } }
  #pragma omp parallel for schedule(dynamic,16)
  for(int y=0;y<H;y++) for(int x=0;x<W;x++){ size_t k=(size_t)y*W+x; uint64_t v=zb[k].load(std::memory_order_relaxed); for(int c=0;c<4;c++) co[4*k+c]=0; zo[k]=INFZ; wo[k]=0; if(v==~0ull) continue; uint32_t zi=v>>32; f32 z; memcpy(&z,&zi,4); int p=v&0xff; f32 d[3]; ray(*oc,x,y,d); f32 Q[3]={oc->p[0]+d[0]*z,oc->p[1]+d[1]*z,oc->p[2]+d[2]*z},P[3],X,Y,Z; ap(&IM[12*p],Q,P); if(!proj(*pc,P,X,Y,Z)) continue; if(X<-1||Y<-1||X>PW||Y>PH) continue;
    X=min(max(X,0.f),PW-1.001f); Y=min(max(Y,0.f),PH-1.001f); int ix=(int)X,iy=(int)Y; f32 wx[4],wy[4],s[4]={0,0,0,0},lo[4],hi[4]; for(int c=0;c<4;c++){lo[c]=1e9f;hi[c]=-1e9f;} cub(X-ix,wx); cub(Y-iy,wy);
    for(int j=0;j<4;j++){ int yy=min(max(iy+j-1,0),PH-1); for(int i=0;i<4;i++){ int xx=min(max(ix+i-1,0),PW-1); const f32*q=col+4*((size_t)yy*PW+xx); f32 w=wx[i]*wy[j]; for(int c=0;c<4;c++){ s[c]+=w*q[c]; if((i==1||i==2)&&(j==1||j==2)){lo[c]=min(lo[c],q[c]);hi[c]=max(hi[c],q[c]);} } } }
    for(int c=0;c<4;c++) co[4*k+c]=min(max(s[c],lo[c]),hi[c]); f32 zp=dep[(size_t)min(PH-1,(int)lrintf(Y))*PW+min(PW-1,(int)lrintf(X))]; f32 e=fabsf(zp-Z)/.004f; zo[k]=z; wo[k]=max(.02f,1.f-min(1.f,max(0.f,e-.5f))); }
}

// film response in one pass: exposure, bloom mix, falloff, lateral CA, AgX-style curve, look, grain -> 8 bit
void film(const f32*in,const f32*bl,int BW,int BH,int W,int H,f32 k,const f32*gain,const f32*warm,f32 sat,f32 con,f32 vig,f32 ca,f32 grain,int seed,uint8_t*out){
  static f32 lut[4097]; static bool init=false; if(!init){ for(int i=0;i<=4096;i++){ f32 q=i/4096.f,q2=q*q,q4=q2*q2; lut[i]=min(1.f,max(0.f,15.5f*q4*q2-40.14f*q4*q+31.96f*q4-6.868f*q2*q+.4298f*q2+.1191f*q-.00232f)); } init=true; }
  const f32 M[9]={.842479062f,.0784336f,.0792237f,.0423282f,.8784686f,.0791661f,.0423757f,.0784336f,.8791430f}, I[9]={1.19687900f,-.09802088f,-.09902975f,-.05289685f,1.15190313f,-.09896118f,-.05297163f,-.09804346f,1.15107368f};
  #pragma omp parallel for schedule(static)
  for(int y=0;y<H;y++){ f32 dy=(y-H*.5f)/(W*.5f); for(int x=0;x<W;x++){ f32 dx=(x-W*.5f)/(W*.5f),r2=dx*dx+dy*dy,c[3],b[3]; bil(bl,BW,BH,3,(x+.5f)*BW/W-.5f,(y+.5f)*BH/H-.5f,b);
    for(int e=0;e<3;e++){ f32 s=e==1?0:(e==0?ca:-ca); f32 X=x+(x-W*.5f)*s,Y=y+(y-H*.5f)*s; if(s!=0){ X=min(max(X,0.f),W-1.001f);Y=min(max(Y,0.f),H-1.001f); int i=(int)X,j=(int)Y; f32 a=X-i,d=Y-j; const f32*p=in+3*((size_t)j*W+i)+e; c[e]=(p[0]*(1-a)+p[3]*a)*(1-d)+(p[3*W]*(1-a)+p[3*W+3]*a)*d; } else c[e]=in[3*((size_t)y*W+x)+e]; c[e]=(min(c[e],200.f)*gain[e]*(1-k)+k*b[e]*warm[e])*(1-vig*r2); }
    f32 t[3],l=0; for(int e=0;e<3;e++){ f32 v=max(1e-10f,M[e*3]*c[0]+M[e*3+1]*c[1]+M[e*3+2]*c[2]); v=min(1.f,max(0.f,(log2f(v)+12.47393f)/16.5f))*4096; int i=min(4095,(int)v); v=lut[i]+(lut[i+1]-lut[i])*(v-i); t[e]=v; } l=.2126f*t[0]+.7152f*t[1]+.0722f*t[2]; f32 lc=powf(max(l,0.f),con); for(int e=0;e<3;e++) t[e]=lc+sat*(powf(t[e],con)-lc);
    f32 o[3]; for(int e=0;e<3;e++) o[e]=min(1.f,max(0.f,I[e*3]*t[0]+I[e*3+1]*t[1]+I[e*3+2]*t[2])); f32 lm=(o[0]+o[1]+o[2])/3,g=0; if(grain>0){ f32 n1=h01(x,y,seed)+h01(x,y,seed+7777)-1.f, n2=vn(x*.55f+seed*13.7f,y*.55f+seed*5.3f,seed*.37f)-.5f; g=(n1*.45f+n2*1.5f)*grain*(1.15f-lm)*1.1f; }
    f32 di=(h01(x,y,seed+999)-.5f)/255.f; for(int e=0;e<3;e++) out[3*((size_t)y*W+x)+e]=(uint8_t)min(255.f,max(0.f,(o[e]+g+di)*255.f+.5f)); } } }
}
