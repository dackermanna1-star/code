// Path-traces light transport for a lattice of probes. Channels: 4 sky patches (unit radiance), 8 sun directions (unit irradiance, bounce only), one per lamp group.
// Output per channel: RGB irradiance (L0) + luminance-weighted direction (L1). Input is the text scene emitted by bake_gi.mjs.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float a[3],b[3],c[3];}Box; typedef struct{float a[3],b[3];int l,r,s,n;}Node; typedef struct{float p[3],w;int t;}Lamp;
static Box*B;static int nb;static Node N[4096];static int nn;static int*ord;static float sun[8][3];static int NX,NY,NZ;static float org[3],cell;static int RAYS;
static unsigned long long sm(unsigned long long*s){unsigned long long z=(*s+=0x9e3779b97f4a7c15ULL);z=(z^(z>>30))*0xbf58476d1ce4e5b9ULL;z=(z^(z>>27))*0x94d049bb133111ebULL;return z^(z>>31);}
static inline float rf(unsigned long long*s){return (sm(s)>>40)/16777216.f;}
static int build(int s,int n){int id=nn++;Node*q=&N[id];for(int k=0;k<3;k++){q->a[k]=1e9;q->b[k]=-1e9;}for(int i=s;i<s+n;i++)for(int k=0;k<3;k++){q->a[k]=fminf(q->a[k],B[ord[i]].a[k]);q->b[k]=fmaxf(q->b[k],B[ord[i]].b[k]);}
 q->s=s;q->n=n;q->l=q->r=-1;if(n<=3)return id;int ax=0;float e=-1;for(int k=0;k<3;k++){float mn=1e9,mx=-1e9;for(int i=s;i<s+n;i++){float c=B[ord[i]].a[k]+B[ord[i]].b[k];mn=fminf(mn,c);mx=fmaxf(mx,c);}if(mx-mn>e){e=mx-mn;ax=k;}}
 for(int i=s+1;i<s+n;i++){int o=ord[i];float c=B[o].a[ax]+B[o].b[ax];int j=i-1;while(j>=s&&B[ord[j]].a[ax]+B[ord[j]].b[ax]>c){ord[j+1]=ord[j];j--;}ord[j+1]=o;}int h=n/2;int l=build(s,h),r=build(s+h,n-h);N[id].l=l;N[id].r=r;N[id].n=0;return id;}
static inline int slab(const float*a,const float*b,const float*o,const float*i,float tm,float*t0,int*ax){float lo=1e-4f,hi=tm;int m=-1;for(int k=0;k<3;k++){float x=(a[k]-o[k])*i[k],y=(b[k]-o[k])*i[k];if(x>y){float t=x;x=y;y=t;}if(x>lo){lo=x;m=k;}if(y<hi)hi=y;}*t0=lo;*ax=m;return lo<=hi;}
static int hit(const float*o,const float*d,float tm,float*t,int*ax,int any){float i[3];for(int k=0;k<3;k++)i[k]=1.f/(fabsf(d[k])<1e-9f?1e-9f:d[k]);int st[64],sp=0,best=-1;st[sp++]=0;float tt;int m;while(sp){Node*q=&N[st[--sp]];if(!slab(q->a,q->b,o,i,tm,&tt,&m))continue;if(q->n){for(int k=q->s;k<q->s+q->n;k++){Box*b=&B[ord[k]];if(slab(b->a,b->b,o,i,tm,&tt,&m)&&m>=0){if(any)return 1;tm=tt;best=ord[k];*ax=m;*t=tt;}}}else{st[sp++]=q->l;st[sp++]=q->r;}}return any?0:best;}
static int inside(const float*p){for(int i=0;i<nb;i++){Box*b=&B[i];if(p[0]>b->a[0]&&p[0]<b->b[0]&&p[1]>b->a[1]&&p[1]<b->b[1]&&p[2]>b->a[2]&&p[2]<b->b[2])return 1;}return 0;}
static void cosdir(int ax,float s,unsigned long long*r,float*d){float u=rf(r)*6.2831853f,v=rf(r),q=sqrtf(v);d[ax]=s*sqrtf(1-v);d[(ax+1)%3]=q*cosf(u);d[(ax+2)%3]=q*sinf(u);}
static inline float lum(const float*c){return .2126f*c[0]+.7152f*c[1]+.0722f*c[2];}
#define CH 12
static float lampE(Lamp*L,const float*p,const float*n,float*dd){float d[3]={L->p[0]-p[0],L->p[1]-p[1],L->p[2]-p[2]};float r2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2],r=sqrtf(r2);for(int k=0;k<3;k++)d[k]/=r;float I=L->t?L->w*.34f:(d[1]>0?L->w*powf(d[1],2.6f):0);if(n){float c=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(c<=0)return 0;I*=c;}if(I<1e-5f)return 0;float t;int ax;if(hit(p,d,r-.12f,&t,&ax,1))return 0;dd[0]=d[0];dd[1]=d[1];dd[2]=d[2];return I/fmaxf(r2,.35f);}
int main(int c,char**v){FILE*f=fopen(v[1],"r");RAYS=atoi(v[3]);if(fscanf(f,"%d%d%d%f%f%f%f",&NX,&NY,&NZ,org,org+1,org+2,&cell)!=7)return 1;for(int i=0;i<8;i++)if(fscanf(f,"%f%f%f",sun[i],sun[i]+1,sun[i]+2)!=3)return 1;if(fscanf(f,"%d",&nb)!=1)return 1;B=malloc(nb*sizeof(Box));ord=malloc(nb*4);for(int i=0;i<nb;i++){ord[i]=i;if(fscanf(f,"%f%f%f%f%f%f%f%f%f",B[i].a,B[i].a+1,B[i].a+2,B[i].b,B[i].b+1,B[i].b+2,B[i].c,B[i].c+1,B[i].c+2)!=9)return 1;}
 int ng;static Lamp LP[64][32];static int LN[64];static float GB[64][6];if(fscanf(f,"%d",&ng)!=1)return 1;for(int g=0;g<ng;g++){if(fscanf(f,"%d%f%f%f%f%f%f",&LN[g],GB[g],GB[g]+1,GB[g]+2,GB[g]+3,GB[g]+4,GB[g]+5)!=7)return 1;for(int i=0;i<LN[g];i++)if(fscanf(f,"%f%f%f%f%d",LP[g][i].p,LP[g][i].p+1,LP[g][i].p+2,&LP[g][i].w,&LP[g][i].t)!=5)return 1;}
 fclose(f);build(0,nb);int P=NX*NY*NZ,TC=CH+ng;float*out=calloc((size_t)P*TC*6,4);unsigned char*vis=calloc(P,1),*val=calloc(P,1);
 #pragma omp parallel for schedule(dynamic,64)
 for(int id=0;id<P;id++){int ix=id%NX,iy=(id/NX)%NY,iz=id/(NX*NY);float p[3]={org[0]+(ix+.5f)*cell,org[1]+(iy+.5f)*cell,org[2]+(iz+.5f)*cell};if(inside(p))continue;val[id]=1;unsigned long long r=id*7919ull+13;
  double L0[CH][3]={{0}},L1[CH][3]={{0}};double G0[64][3]={{0}},G1[64][3]={{0}};int act[64],na=0;for(int g=0;g<ng;g++)if(p[0]>GB[g][0]&&p[0]<GB[g][3]&&p[1]>GB[g][1]&&p[1]<GB[g][4]&&p[2]>GB[g][2]&&p[2]<GB[g][5])act[na++]=g;int up=0,mu=0;
  float rot=rf(&r)*6.2831853f;for(int s=0;s<RAYS;s++){float y=1-2*(s+rf(&r))/RAYS,a=rot+s*2.39996323f,q=sqrtf(fmaxf(0,1-y*y));float w[3]={q*cosf(a),y,q*sinf(a)},o[3]={p[0],p[1],p[2]},d[3]={w[0],w[1],w[2]},th[3]={1,1,1};if(y>0)up++;
   float E[CH][3];memset(E,0,sizeof E);float EG[64][3];if(na)memset(EG,0,sizeof(float)*3*64);
   for(int b=0;b<4;b++){float t=1e9;int ax=0;int h=hit(o,d,1e9,&t,&ax,0);float tg=d[1]<-1e-4f?(-.2f-o[1])/d[1]:1e9;if(h<0||tg<t){int k=d[1]<-.02f?3:d[1]>.42f?0:(d[0]*-.669f+d[2]*.743f>0?1:2);for(int j=0;j<3;j++)E[k][j]+=th[j];if(b==0&&y>0)mu++;break;}
    if(b==3)break;for(int j=0;j<3;j++){o[j]+=d[j]*t;th[j]*=B[h].c[j];}float sg=d[ax]>0?-1:1,n[3]={0,0,0};n[ax]=sg;o[ax]+=sg*.002f;
    for(int k=0;k<8;k++){float cs=n[0]*sun[k][0]+n[1]*sun[k][1]+n[2]*sun[k][2];if(cs<=0)continue;float tt;int a2;if(hit(o,sun[k],1e9,&tt,&a2,1))continue;for(int j=0;j<3;j++)E[4+k][j]+=th[j]*cs*.31830989f;}
    for(int z=0;z<na;z++){int g=act[z];Lamp*L=&LP[g][(int)(rf(&r)*LN[g])%LN[g]];float dd[3];float e=lampE(L,o,n,dd)*LN[g]*.31830989f;for(int j=0;j<3;j++)EG[z][j]+=th[j]*e;}
    cosdir(ax,sg,&r,d);}
   for(int k=0;k<CH;k++){float l=lum(E[k]);for(int j=0;j<3;j++){L0[k][j]+=E[k][j];L1[k][j]+=l*w[j];}}for(int z=0;z<na;z++){float l=lum(EG[z]);for(int j=0;j<3;j++){G0[z][j]+=EG[z][j];G1[z][j]+=l*w[j];}}}
  vis[id]=(unsigned char)(255.f*mu/up);for(int k=0;k<CH;k++){float*q=out+((size_t)k*P+id)*6;float a[3];for(int j=0;j<3;j++)a[j]=L0[k][j]/RAYS*3.14159265f;float l=lum(a)/3.14159265f*RAYS;for(int j=0;j<3;j++){q[j]=a[j];q[3+j]=l>1e-6f?2*L1[k][j]/l:0;}}
  for(int z=0;z<na;z++){int g=act[z];float*q=out+((size_t)(CH+g)*P+id)*6;double a[3],m[3];for(int j=0;j<3;j++){a[j]=G0[z][j]/RAYS*3.14159265;m[j]=G1[z][j]/RAYS*2*3.14159265;}
   for(int i=0;i<LN[g];i++){float dd[3];float e=lampE(&LP[g][i],p,0,dd);if(e<=0)continue;for(int j=0;j<3;j++){a[j]+=e*.25;m[j]+=e*.5*dd[j];}}float l=.2126*a[0]+.7152*a[1]+.0722*a[2];for(int j=0;j<3;j++){q[j]=a[j];q[3+j]=l>1e-6f?m[j]/l:0;}}}
 // fill probes buried in walls from their nearest valid neighbours
 for(int it=0;it<3;it++){unsigned char*nv=malloc(P);memcpy(nv,val,P);for(int id=0;id<P;id++){if(val[id])continue;int ix=id%NX,iy=(id/NX)%NY,iz=id/(NX*NY);int nb2[6],n=0;if(ix>0&&val[id-1])nb2[n++]=id-1;if(ix<NX-1&&val[id+1])nb2[n++]=id+1;if(iy>0&&val[id-NX])nb2[n++]=id-NX;if(iy<NY-1&&val[id+NX])nb2[n++]=id+NX;if(iz>0&&val[id-NX*NY])nb2[n++]=id-NX*NY;if(iz<NZ-1&&val[id+NX*NY])nb2[n++]=id+NX*NY;if(!n)continue;nv[id]=1;for(int k=0;k<TC;k++)for(int j=0;j<6;j++){float s=0;for(int i=0;i<n;i++)s+=out[((size_t)k*P+nb2[i])*6+j];out[((size_t)k*P+id)*6+j]=s/n;}int s=0;for(int i=0;i<n;i++)s+=vis[nb2[i]];vis[id]=s/n;}memcpy(val,nv,P);free(nv);}
 f=fopen(v[2],"wb");fwrite(vis,1,P,f);fwrite(out,4,(size_t)P*TC*6,f);fclose(f);return 0;}
