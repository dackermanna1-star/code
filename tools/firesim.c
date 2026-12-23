// Offline 3D combustion solver used to bake the flame / smoke flipbooks.
//   gcc -O3 -march=native -ffast-math -fopenmp firesim.c -o firesim -lm
//   ./firesim <mode> <out.raw>      mode: 0 tall flame, 1 broad fire, 2 licks, 3 smoke puff
// MAC grid, MacCormack advection, vorticity confinement, red/black SOR projection with
// divergence source from combustion, rendered by emission/absorption ray integration.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <omp.h>
static int NX,NY,NZ; static size_t N;
#define I(x,y,z) ((size_t)(x)+(size_t)NX*((y)+(size_t)NY*(z)))
static float *U,*V,*W,*U2,*V2,*W2,*T,*F,*S,*P,*D,*tmp,*tmp2,*tmp3,*Cx,*Cy,*Cz,*Cm,*T3,*F3,*S3;
static float *al(void){return (float*)calloc(N,sizeof(float));}
static inline float cl(float a,float lo,float hi){return a<lo?lo:a>hi?hi:a;}
static inline float samp(const float*f,float x,float y,float z){
  x=cl(x,0,NX-1.001f);y=cl(y,0,NY-1.001f);z=cl(z,0,NZ-1.001f);
  int i=(int)x,j=(int)y,k=(int)z;float a=x-i,b=y-j,c=z-k;size_t o=I(i,j,k);
  size_t dy=NX,dz=(size_t)NX*NY;
  float c00=f[o]*(1-a)+f[o+1]*a,c10=f[o+dy]*(1-a)+f[o+dy+1]*a;
  float c01=f[o+dz]*(1-a)+f[o+dz+1]*a,c11=f[o+dy+dz]*(1-a)+f[o+dy+dz+1]*a;
  return (c00*(1-b)+c10*b)*(1-c)+(c01*(1-b)+c11*b)*c;}
static inline void velAt(float x,float y,float z,float*u,float*v,float*w){
  *u=samp(U,x+.5f,y,z);*v=samp(V,x,y+.5f,z);*w=samp(W,x,y,z+.5f);} // x in cell centre coords, face i at i-.5
// MacCormack advection of n fields that share a grid offset: each trajectory is traced once
static float *TA[3];
static void macN(float**f,float**dst,int n,float dt,float ox,float oy,float oz){
#pragma omp parallel for schedule(static)
  for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){size_t o=I(i,j,k);
    float x=i+ox,y=j+oy,z=k+oz,u,v,w;velAt(x,y,z,&u,&v,&w);velAt(x-.5f*dt*u,y-.5f*dt*v,z-.5f*dt*w,&u,&v,&w);
    for(int q=0;q<n;q++)TA[q][o]=samp(f[q],i-dt*u,j-dt*v,k-dt*w);}
#pragma omp parallel for schedule(static)
  for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){size_t o=I(i,j,k);
    float x=i+ox,y=j+oy,z=k+oz,u,v,w;velAt(x,y,z,&u,&v,&w);
    float px=cl(i-dt*u,0,NX-1.001f),py=cl(j-dt*v,0,NY-1.001f),pz=cl(k-dt*w,0,NZ-1.001f);
    size_t b=I((int)px,(int)py,(int)pz),dy=NX,dz=(size_t)NX*NY;
    for(int q=0;q<n;q++){const float*g=f[q];float bk=samp(TA[q],i+dt*u,j+dt*v,k+dt*w);
      float lo=fminf(fminf(fminf(g[b],g[b+1]),fminf(g[b+dy],g[b+dy+1])),fminf(fminf(g[b+dz],g[b+dz+1]),fminf(g[b+dy+dz],g[b+dy+dz+1])));
      float hi=fmaxf(fmaxf(fmaxf(g[b],g[b+1]),fmaxf(g[b+dy],g[b+dy+1])),fmaxf(fmaxf(g[b+dz],g[b+dz+1]),fmaxf(g[b+dy+dz],g[b+dy+dz+1])));
      dst[q][o]=cl(TA[q][o]+.5f*(g[o]-bk),lo,hi);}}
}
static void project(float dt,int it,float om){
#pragma omp parallel for
  for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){size_t o=I(i,j,k);
    float ur=i<NX-1?U[I(i+1,j,k)]:U[o],vr=j<NY-1?V[I(i,j+1,k)]:V[o],wr=k<NZ-1?W[I(i,j,k+1)]:W[o];
    tmp[o]=ur-U[o]+vr-V[o]+wr-W[o]-D[o];}
  for(int n=0;n<it;n++)for(int c=0;c<2;c++){
#pragma omp parallel for
    for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=(j+k+c)&1;i<NX;i+=2){size_t o=I(i,j,k);
      float pl=i?P[o-1]:0,pr=i<NX-1?P[o+1]:0,pd=j?P[o-NX]:P[o],pu=j<NY-1?P[o+NX]:0;
      float pb=k?P[o-(size_t)NX*NY]:0,pf=k<NZ-1?P[o+(size_t)NX*NY]:0;
      P[o]+=om*((pl+pr+pd+pu+pb+pf-tmp[o])/6.f-P[o]);}}
#pragma omp parallel for
  for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){size_t o=I(i,j,k);
    if(i)U[o]-=P[o]-P[o-1];if(j)V[o]-=P[o]-P[o-NX];else V[o]=0;if(k)W[o]-=P[o]-P[o-(size_t)NX*NY];}
}
static float hsh(int x,int y,int z,int s){unsigned n=x*374761393u+y*668265263u+z*2147483647u+s*1274126177u;n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffffff)/16777215.f;}
static float vn(float x,float y,float z,int s){int i=floorf(x),j=floorf(y),k=floorf(z);float a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
  float r=0;for(int q=0;q<8;q++){float w=((q&1)?a:1-a)*((q&2)?b:1-b)*((q&4)?c:1-c);r+=w*hsh(i+(q&1),j+((q>>1)&1),k+(q>>2),s);}return r;}
static void confine(float dt,float eps){
#pragma omp parallel for
  for(int k=1;k<NZ-1;k++)for(int j=1;j<NY-1;j++)for(int i=1;i<NX-1;i++){size_t o=I(i,j,k),dy=NX,dz=(size_t)NX*NY;
    Cx[o]=.5f*((W[o+dy]-W[o-dy])-(V[o+dz]-V[o-dz]));Cy[o]=.5f*((U[o+dz]-U[o-dz])-(W[o+1]-W[o-1]));Cz[o]=.5f*((V[o+1]-V[o-1])-(U[o+dy]-U[o-dy]));
    Cm[o]=sqrtf(Cx[o]*Cx[o]+Cy[o]*Cy[o]+Cz[o]*Cz[o]);}
#pragma omp parallel for
  for(int k=2;k<NZ-2;k++)for(int j=2;j<NY-2;j++)for(int i=2;i<NX-2;i++){size_t o=I(i,j,k),dy=NX,dz=(size_t)NX*NY;
    float gx=Cm[o+1]-Cm[o-1],gy=Cm[o+dy]-Cm[o-dy],gz=Cm[o+dz]-Cm[o-dz];float l=1.f/(sqrtf(gx*gx+gy*gy+gz*gz)+1e-4f);gx*=l;gy*=l;gz*=l;
    U[o]+=dt*eps*(gy*Cz[o]-gz*Cy[o]);V[o]+=dt*eps*(gz*Cx[o]-gx*Cz[o]);W[o]+=dt*eps*(gx*Cy[o]-gy*Cx[o]);}
}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
int main(int c,char**v){
  int mode=atoi(v[1]);FILE*fo=fopen(v[2],"wb");
  if(mode==0){NX=96;NY=192;NZ=96;}else if(mode==1){NX=144;NY=144;NZ=84;}else if(mode==2){NX=128;NY=128;NZ=56;}else{NX=NY=NZ=112;}
  N=(size_t)NX*NY*NZ;U=al();V=al();W=al();U2=al();V2=al();W2=al();T=al();F=al();S=al();P=al();D=al();tmp=al();tmp2=al();tmp3=al();Cx=al();Cy=al();Cz=al();Cm=al();T3=al();F3=al();S3=al();for(int q=0;q<3;q++)TA[q]=al();
  int sub=2,warm=mode==3?0:36,frames=mode==3?64:80;float dt=1.f/sub;
  float H=NY;
  // per-mode tuning: buoyancy (cells/frame^2), burn rate, cooling
  float buoy=mode==0?1.10f:mode==1?.80f:mode==2?.74f:.035f, burnR=mode==0?.135f:mode==1?.15f:mode==2?.26f:0, cool=mode==0?.050f:mode==1?.062f:mode==2?.115f:.012f;
  float eps=mode==3?.34f:.62f;
  if(mode==3){
#pragma omp parallel for
    for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){float x=(i-NX*.5f)/NX,y=(j-NY*.40f)/NY,z=(k-NZ*.5f)/NZ;
      // billowed fbm: rounded lobes with creases, like the head of a real smoke column
      float n=0,am=.5f,fq=.05f;for(int q=0;q<4;q++){n+=am*(1-fabsf(2*vn(i*fq,j*fq,k*fq,30+q)-1));am*=.52f;fq*=2.1f;}
      float r=sqrtf(x*x+y*y+z*z);float d=ss(0.f,.055f,.265f-r-(n-.48f)*.36f);S[I(i,j,k)]=d*(1.1f+1.2f*n);T[I(i,j,k)]=d*(.5f+n);
      U[I(i,j,k)]=(vn(i*.07f,j*.07f,k*.07f,11)-.5f)*2.4f;V[I(i,j,k)]=(vn(i*.07f,j*.07f,k*.07f,12)-.5f)*2.4f;W[I(i,j,k)]=(vn(i*.07f,j*.07f,k*.07f,13)-.5f)*2.4f;}
    project(1,120,1.85f);
  }
  float*img=malloc(sizeof(float)*NX*NY*3);
  for(int fr=0;fr<warm+frames;fr++){
    for(int s=0;s<sub;s++){
      float t=fr+s*dt;
      if(mode<3){
#pragma omp parallel for
        for(int k=0;k<NZ;k++)for(int j=0;j<9;j++)for(int i=0;i<NX;i++){
          float x=(i-NX*.5f),z=(k-NZ*.5f);float r;
          if(mode==0)r=sqrtf(x*x+z*z)/(NX*.215f);else if(mode==1)r=sqrtf(x*x*.42f+z*z)/(NZ*.27f);else r=fmaxf(fabsf(x)/(NX*.40f),fabsf(z)/(NZ*.14f));
          float n=vn(i*.085f,t*.16f,k*.085f,1)*.65f+vn(i*.19f,t*.3f,k*.19f,2)*.35f;
          float m=ss(1.05f,.7f,r)*ss(mode==2?.42f:.30f,mode==2?.60f:.55f,n)*ss(9.f,3.f,j);
          if(m>0){size_t o=I(i,j,k);F[o]=F[o]+(1.f-F[o])*m*.55f;T[o]=fmaxf(T[o],m*.75f);V[o]+=m*dt*.9f;
            U[o]+=(vn(i*.1f,t*.21f,k*.1f,21)-.5f)*m*1.3f*dt;W[o]+=(vn(i*.1f,t*.21f,k*.1f,22)-.5f)*m*1.3f*dt;}}
      }
#pragma omp parallel for
      for(size_t o=0;o<N;o++){D[o]=0;
        if(F[o]>1e-4f&&T[o]>.12f){float b=fminf(F[o],burnR*dt*(.35f+T[o]));F[o]-=b;T[o]+=b*2.3f;S[o]+=b*.55f;D[o]=b*.55f;}
        float q=T[o];T[o]=fmaxf(0,q-dt*(cool*q*q*1.1f+cool*.42f*q+.0035f));S[o]*=(1-dt*(mode==3?.016f:.020f));}
#pragma omp parallel for
      for(int k=0;k<NZ;k++)for(int j=1;j<NY;j++)for(int i=0;i<NX;i++){size_t o=I(i,j,k);V[o]+=dt*buoy*.5f*(T[o]+T[o-NX]);
        float dmp=1-dt*.012f;U[o]*=dmp;V[o]*=dmp;W[o]*=dmp;}
      confine(dt,eps);
      project(dt,mode==3?26:30,1.8f);
      {float*a1[]={U},*b1[]={U2},*a2[]={V},*b2[]={V2},*a3[]={W},*b3[]={W2};
       macN(a1,b1,1,dt,-.5f,0,0);macN(a2,b2,1,dt,0,-.5f,0);macN(a3,b3,1,dt,0,0,-.5f);
       float*a4[]={T,F,S},*b4[]={T3,F3,S3};macN(a4,b4,3,dt,0,0,0);
       float*q=T;T=T3;T3=q;q=F;F=F3;F3=q;q=S;S=S3;S3=q;}
      float*q=U;U=U2;U2=q;q=V;V=V2;V2=q;q=W;W=W2;W2=q;
      memset(D,0,N*sizeof(float));project(dt,20,1.8f);
    }
    if(fr<warm)continue;
    // render
    if(mode==3){ // light transmittance from the top and from the bottom
#pragma omp parallel for
      for(int k=0;k<NZ;k++)for(int i=0;i<NX;i++){float a=1;for(int j=NY-1;j>=0;j--){a*=expf(-S[I(i,j,k)]*.075f);tmp[I(i,j,k)]=a;}a=1;for(int j=0;j<NY;j++){a*=expf(-S[I(i,j,k)]*.075f);tmp2[I(i,j,k)]=a;}}
    }
#pragma omp parallel for
    for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){float tr=1,e=0,h=0;
      for(int k=0;k<NZ;k++){size_t o=I(i,j,k);
        if(mode==3){float a=1-expf(-S[o]*.085f);e+=tr*a*tmp[o];h+=tr*a*tmp2[o];tr*=1-a;}
        else{float q=T[o];float em=ss(.22f,1.15f,q);em=em*em*(.55f+1.3f*q);e+=tr*em*.085f;float a=S[o]*.030f+em*.018f;tr*=expf(-a);}}
      float*o=img+3*(i+NX*(NY-1-j));o[0]=e;o[1]=1-tr;o[2]=h;}
    fwrite(img,sizeof(float),(size_t)NX*NY*3,fo);
    if(fr%16==0){float mx=0,mv=0;for(size_t o=0;o<N;o++){if(T[o]>mx)mx=T[o];if(fabsf(V[o])>mv)mv=fabsf(V[o]);}fprintf(stderr,"m%d f%d Tmax %.2f vmax %.2f\n",mode,fr,mx,mv);}
  }
  fclose(fo);return 0;}
