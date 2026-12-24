// Offline landscape generator: dunes, mesas, dry river, hydraulically eroded mountain, carved hiking path.
// build: gcc -O3 -march=native -o terrain terrain.c -lm ; run: ./terrain out_dir
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define N 2048
#define EXT 3072.0f
#define CELL (2*EXT/N)
static float H[N][N],Hd[N][N],R[N][N],MUD[N][N],VEG[N][N],PATH[N][N],FLOW[N][N],AO[N][N],T[N][N];
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline float hs(int x,int y,int s){unsigned h=x*374761393u+y*668265263u+s*2147483647u*7u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.0f;}
static float vn(float x,float y,int s){int i=floorf(x),j=floorf(y);float u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);
 return mix(mix(hs(i,j,s),hs(i+1,j,s),u),mix(hs(i,j+1,s),hs(i+1,j+1,s),u),v)*2-1;}
static inline void gr(int x,int y,int s,float*g){float a=hs(x,y,s)*6.2831853f;g[0]=cosf(a);g[1]=sinf(a);}
static float gn(float x,float y,int s){int i=floorf(x),j=floorf(y);float u=x-i,v=y-j,g[2],a,b,c,d;gr(i,j,s,g);a=g[0]*u+g[1]*v;gr(i+1,j,s,g);b=g[0]*(u-1)+g[1]*v;gr(i,j+1,s,g);c=g[0]*u+g[1]*(v-1);gr(i+1,j+1,s,g);d=g[0]*(u-1)+g[1]*(v-1);
 float U=u*u*u*(u*(u*6-15)+10),V=v*v*v*(v*(v*6-15)+10);return mix(mix(a,b,U),mix(c,d,U),V)*1.5f;}
static float fbm(float x,float y,int o,int s){float a=.5f,r=0;for(int i=0;i<o;i++){r+=a*gn(x,y,s+i);a*=.5f;float t=x*1.62f-y*1.18f+3.1f;y=x*1.18f+y*1.62f-1.7f;x=t;}return r;}
static float ridged(float x,float y,int o,int s){float a=.55f,r=0,w=1;for(int i=0;i<o;i++){float n=1-fabsf(gn(x,y,s+i));n*=n;n*=w;w=cl(n*1.7f,0,1);r+=a*n;a*=.5f;float t=x*1.62f-y*1.18f+3.1f;y=x*1.18f+y*1.62f-1.7f;x=t;}return r;}
// one family of transverse dunes: gentle windward ramp, sharp crest, steep slip face, broken up along the crest
static float dune(float x,float z,float ang,float wl,float warp,int s){float c=cosf(ang),n=sinf(ang),p=x*c+z*n,q=-x*n+z*c;
 p+=warp*wl*1.5f*fbm(x/(wl*4.2f),z/(wl*4.2f),2,s)+.42f*wl*gn(q/(wl*2.3f),p/(wl*7),s+9);float f=p/wl;int k=floorf(f);f-=k;
 float crest=.74f,h=f<crest?powf(sinf(f/crest*1.5708f),1.55f):1-ss(0,1,(f-crest)/(1-crest));float br=.86f+.55f*gn(q/(wl*3.4f)+k*7.3f,k*.77f+.5f,s+5);return h*cl(br,.25f,1.3f);}
static float seg(float px,float pz,float ax,float az,float bx,float bz,float*t){float dx=bx-ax,dz=bz-az;*t=cl(((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz),0,1);return hypotf(px-ax-dx**t,pz-az-dz**t);}
static float rnd(){return rand()/(float)RAND_MAX;}
static void erode(int drops,int x0,int y0,int x1,int y1){ // particle hydraulic erosion (heights in cells)
 static int bi[64][2];static float bw[64];int nb=0;float sw=0;for(int dy=-3;dy<=3;dy++)for(int dx=-3;dx<=3;dx++){float d=sqrtf(dx*dx+dy*dy);if(d<3){bi[nb][0]=dx;bi[nb][1]=dy;bw[nb]=1-d/3;sw+=bw[nb++];}}for(int i=0;i<nb;i++)bw[i]/=sw;
 for(int d=0;d<drops;d++){float x=x0+rnd()*(x1-x0),y=y0+rnd()*(y1-y0),dx=0,dy=0,v=1,w=1,s=0;
  for(int t=0;t<70;t++){int i=x,j=y;if(i<4||j<4||i>N-6||j>N-6)break;float u=x-i,q=y-j,a=H[j][i],b=H[j][i+1],c=H[j+1][i],e=H[j+1][i+1];
   float gx=(b-a)*(1-q)+(e-c)*q,gy=(c-a)*(1-u)+(e-b)*u,h=a*(1-u)*(1-q)+b*u*(1-q)+c*(1-u)*q+e*u*q;dx=dx*.06f-gx*.94f;dy=dy*.06f-gy*.94f;float l=hypotf(dx,dy);if(l<1e-6f)break;dx/=l;dy/=l;
   float nx=x+dx,ny=y+dy;int ni=nx,nj=ny;if(ni<4||nj<4||ni>N-6||nj>N-6)break;float uu=nx-ni,qq=ny-nj;float nh=H[nj][ni]*(1-uu)*(1-qq)+H[nj][ni+1]*uu*(1-qq)+H[nj+1][ni]*(1-uu)*qq+H[nj+1][ni+1]*uu*qq;float dh=nh-h;
   float cap=fminf(fmaxf(-dh*v*w*5.f,.012f),1.1f);FLOW[j][i]+=w;
   if(s>cap||dh>0){float dep=dh>0?fminf(dh,s):(s-cap)*.28f;s-=dep;H[j][i]+=dep*(1-u)*(1-q);H[j][i+1]+=dep*u*(1-q);H[j+1][i]+=dep*(1-u)*q;H[j+1][i+1]+=dep*u*q;}
   else{float er=fminf((cap-s)*.32f,-dh);er=fminf(er*(.35f+.65f*R[j][i]),.09f);for(int k=0;k<nb;k++)H[j+bi[k][1]][i+bi[k][0]]-=er*bw[k];s+=er;}
   v=fminf(sqrtf(fmaxf(0,v*v-dh*4)),3.2f);w*=.985f;x=nx;y=ny;}}}
static void thermal(int it,float talus,float k){for(int n=0;n<it;n++){memcpy(T,H,sizeof H);for(int j=1;j<N-1;j++)for(int i=1;i<N-1;i++){if(R[j][i]>.5f)continue;float h=T[j][i];for(int d=0;d<4;d++){int a=i+(d==0)-(d==1),b=j+(d==2)-(d==3);float df=h-T[b][a];if(df>talus){float m=(df-talus)*k;H[j][i]-=m;H[b][a]+=m;}}}}}
typedef struct{float f;int i;}QE;static QE*hp;static int hn;
static void push(float f,int i){int k=hn++;while(k){int p=(k-1)/2;if(hp[p].f<=f)break;hp[k]=hp[p];k=p;}hp[k].f=f;hp[k].i=i;}
static int pop(){int r=hp[0].i;QE e=hp[--hn];int k=0;for(;;){int c=2*k+1;if(c>=hn)break;if(c+1<hn&&hp[c+1].f<hp[c].f)c++;if(hp[c].f>=e.f)break;hp[k]=hp[c];k=c;}hp[k]=e;return r;}
static float px[8000],pz[8000],py[8000];static int pn;
static void route(float ax,float az,float bx,float bz){int A=((int)((az+EXT)/CELL))*N+(int)((ax+EXT)/CELL),B=((int)((bz+EXT)/CELL))*N+(int)((bx+EXT)/CELL);
 float*g=malloc(N*N*4);int*pr=malloc(N*N*4);for(int i=0;i<N*N;i++)g[i]=1e18f;hp=malloc(sizeof(QE)*20000000);hn=0;g[A]=0;push(0,A);static const int D[16][2]={{1,0},{-1,0},{0,1},{0,-1},{1,1},{1,-1},{-1,1},{-1,-1},{2,1},{2,-1},{-2,1},{-2,-1},{1,2},{1,-2},{-1,2},{-1,-2}};
 while(hn){int c=pop();if(c==B)break;int ci=c%N,cj=c/N;for(int d=0;d<16;d++){int i=ci+D[d][0],j=cj+D[d][1];if(i<3||j<3||i>N-4||j>N-4)continue;float l=hypotf(D[d][0],D[d][1])*CELL,s=fabsf(H[j][i]-H[cj][ci])/l;float e=g[c]+l*(1+powf(s/.17f,3)*2.2f+3*fmaxf(0,s-.3f)*9);if(e<g[j*N+i]){g[j*N+i]=e;pr[j*N+i]=c;push(e+.9f*CELL*hypotf(i-B%N,j-B/N),j*N+i);}}}
 pn=0;for(int c=B;c!=A&&pn<7999;c=pr[c]){px[pn]=(c%N+.5f)*CELL-EXT;pz[pn]=(c/N+.5f)*CELL-EXT;pn++;}px[pn]=ax;pz[pn++]=az;for(int i=0;i<pn/2;i++){float t=px[i];px[i]=px[pn-1-i];px[pn-1-i]=t;t=pz[i];pz[i]=pz[pn-1-i];pz[pn-1-i]=t;}
 for(int it=0;it<14;it++)for(int i=1;i<pn-1;i++){px[i]=px[i]*.5f+(px[i-1]+px[i+1])*.25f;pz[i]=pz[i]*.5f+(pz[i-1]+pz[i+1])*.25f;}
 for(int i=0;i<pn;i++){int a=(px[i]+EXT)/CELL,b=(pz[i]+EXT)/CELL;py[i]=H[b][a];}for(int it=0;it<60;it++)for(int i=1;i<pn-1;i++)py[i]=py[i]*.4f+(py[i-1]+py[i+1])*.3f;free(g);free(pr);free(hp);}
int main(int c,char**v){srand(7);float DR=c>2?atof(v[2]):1;char f[512];const float MX=-1420,MZ=-1500;
 #pragma omp parallel for
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)*CELL-EXT,z=(j+.5f)*CELL-EXT,r=hypotf(x,z);
  // regional base: falls away to the south into an ocean basin
  float south=ss(40,1250,z),deep=ss(1150,2300,z);float b=-6-25*south-46*deep+6*fbm(x/900,z/900,3,1);b=mix(b,-1.0f,(1-ss(60,330,r))*(1-ss(10,70,z)));float lee=ss(24,34,z)*(1-ss(320,900,fabsf(x)));b=mix(b,-3.6f-15.5f*ss(34,230,z)-15*south-46*deep,lee);
  float side=ss(120,900,fabsf(x)+260*(1-ss(-260,160,z))-fmaxf(z,0)*.12f);              // keep a view corridor straight south
  float amp=mix(18.f,30,side)*ss(42,230,r)*(1-.75f*deep);
  float d=dune(x,z,.95f,165,.55f,11)*amp+dune(x+300,z,.72f,61,.6f,31)*amp*.24f+dune(x,z+90,1.25f,24,.5f,51)*amp*.055f; float s=b+d;
  // mountain massif
  float dx=x-MX,dz=z-MZ,wx=dx+230*fbm(x/700,z/700,4,71),wz=dz+230*fbm(x/700,z/700,4,81),md=hypotf(wx*1.0f,wz*.92f);
  float env=powf(cl(1-md/1720,0,1),1.62f);float m=env*(640+520*ridged(x/760+3,z/760,7,101)+90*fbm(x/140,z/140,4,121));m+=env*70*ridged(x/210,z/210,5,141);
  float foot=ss(1950,1250,md)*(20+26*ridged(x/330,z/330,5,161));m+=foot;
  // encircling far ranges and mesas
  float far=ss(2050,2900,r)*(1-ss(200,1100,z));float fr=far*(70+300*ridged(x/800,z/800,6,201));
  float mesa=0,mr=0;static const float M[7][4]={{820,-560,150,92},{1180,-240,210,118},{1010,240,95,74},{1530,-760,260,150},{620,-1180,190,84},{1720,330,170,120},{-1050,640,130,66}};
  for(int k=0;k<7;k++){float rr=M[k][2],q=hypotf(x-M[k][0],(z-M[k][1])*1.25f)+rr*1.15f*fbm(x/(rr*1.25f)+k*9.1f,z/(rr*1.25f),3,220)+rr*.34f*(ridged(x/(rr*.34f),z/(rr*.34f)+k*4.7f,4,240)-.45f);float t=ss(M[k][2],M[k][2]*.80f,q),tal=ss(M[k][2]*2.0f,M[k][2]*.9f,q);float h=M[k][3];
   float st=floorf(t*5)/5+powf(t*5-floorf(t*5),4)/5;h=h*(.72f*mix(t,st,.6f)+.28f*tal*tal);if(h>mesa)mesa=h;mr=fmaxf(mr,ss(0,.25f,t)+.5f*tal*tal);}
  float land=m+fr+mesa;R[j][i]=cl(ss(4,34,m)+ss(10,60,fr)+mr,0,1);H[j][i]=(s*(1-.92f*R[j][i])+R[j][i]*(b*.4f)+land);}
 // dry river: from the mountain foot, sweeping west of the property, down to the basin
 {float P[60][2];int n=0;for(float t=0;t<=1.0001f;t+=.02f){float a=mix(-620,-120,ss(0,.9f,t))+95*sinf(t*15)+40*sinf(t*33+1);float b=mix(-520,1650,t);P[n][0]=a;P[n][1]=b;n++;}
  for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)*CELL-EXT,z=(j+.5f)*CELL-EXT;if(z<-640||z>1800||x>300||x<-900)continue;float bd=1e9,t;for(int k=0;k<n-1;k++){float d=seg(x,z,P[k][0],P[k][1],P[k+1][0],P[k+1][1],&t);if(d<bd)bd=d;}
   bd+=7*fbm(x/26,z/26,3,301);float w=ss(26,11,bd),bank=ss(95,20,bd);float base=-7-25*ss(40,1250,z);if(z<0)base=mix(-7,H[j][i]*.6f,ss(-120,-520,z));H[j][i]=mix(H[j][i],fminf(H[j][i],base+1.5f+2*fbm(x/40,z/40,3,305)),bank*.85f);H[j][i]-=w*(2.4f+.5f*fbm(x/9,z/9,3,311));MUD[j][i]=w*ss(1500,1000,z);}}
 for(int j=0;j<N;j++)for(int i=0;i<N;i++)H[j][i]/=CELL;
 erode(1500000*DR,8,8,1100,1150);erode(260000*DR,1080,500,N-10,1250);thermal(26,.62f,.18f);
 for(int j=0;j<N;j++)for(int i=0;i<N;i++)H[j][i]*=CELL;
 // property pad surroundings (exact pad edge is analytic at runtime): level to N/E/W, lower desert to the south
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)*CELL-EXT,z=(j+.5f)*CELL-EXT;float ddx=fmaxf(fabsf(x-1)-63,0),dzn=fmaxf(-58-z,0),dzs=fmaxf(z-30,0);float dn=hypotf(ddx,dzn+dzs);
  float w=1-ss(0,85,dn);float t=mix(-.45f,-5.2f,ss(-6,42,z));H[j][i]=mix(H[j][i],t+.5f*fbm(x/22,z/22,3,401)*ss(0,25,dn),w);R[j][i]*=1-w;}
 route(-64,-20,-640,-560);
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)*CELL-EXT,z=(j+.5f)*CELL-EXT;if(x>-50||x<-1100||z<-1100||z>300)continue;float bd=1e9,by=0,t;for(int k=0;k<pn-1;k++){if(fabsf(px[k]-x)>24||fabsf(pz[k]-z)>24)continue;float d=seg(x,z,px[k],pz[k],px[k+1],pz[k+1],&t);if(d<bd){bd=d;by=mix(py[k],py[k+1],t);}}
  if(bd<22){float w=ss(9.5f,3.2f,bd);H[j][i]=mix(H[j][i],by,w);PATH[j][i]=ss(3.4f,1.2f,bd);}
  float pd=hypotf(x+640,z+560);float w=ss(20,9,pd);H[j][i]=mix(H[j][i],py[pn-1],w);}
 // vegetation potential: watered lower mountain slopes, river banks; ambient occlusion from height vs blurred height
 memcpy(T,H,sizeof H);for(int p=0;p<3;p++){for(int j=0;j<N;j++){float s=0;int rr=9;for(int i=-rr;i<N;i++){if(i+rr<N)s+=T[j][i+rr];if(i-rr-1>=0)s-=T[j][i-rr-1];if(i>=0){int a=i-rr<0?0:i-rr,b=i+rr>=N?N-1:i+rr;Hd[j][i]=s/(b-a+1);}}}
  for(int i=0;i<N;i++){float s=0;int rr=9;for(int j=-rr;j<N;j++){if(j+rr<N)s+=Hd[j+rr][i];if(j-rr-1>=0)s-=Hd[j-rr-1][i];if(j>=0){int a=j-rr<0?0:j-rr,b=j+rr>=N?N-1:j+rr;T[j][i]=s/(b-a+1);}}}}
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)*CELL-EXT,z=(j+.5f)*CELL-EXT;AO[j][i]=cl(.78f+(H[j][i]-T[j][i])*.018f,.25f,1);float md=hypotf(x-MX,z-MZ);int a=i>0&&i<N-1?i:1,b=j>0&&j<N-1?j:1;float sl=hypotf(H[b][a+1]-H[b][a-1],H[b+1][a]-H[b-1][a])/(2*CELL);
  float fl=cl(logf(1+FLOW[j][i])*.16f,0,1);VEG[j][i]=ss(1900,1150,md)*ss(430,230,H[j][i]+60*fbm(x/160,z/160,3,501))*ss(.95f,.5f,sl)*ss(4,30,H[j][i])*cl(.35f+fl+.9f*fbm(x/90,z/90,4,511),0,1);FLOW[j][i]=fl;}
 #define DUMP(n,A) sprintf(f,"%s/%s.f32",v[1],n);{FILE*o=fopen(f,"wb");fwrite(A,4,N*N,o);fclose(o);}
 DUMP("h",H)DUMP("rock",R)DUMP("mud",MUD)DUMP("veg",VEG)DUMP("path",PATH)DUMP("flow",FLOW)DUMP("ao",AO)
 sprintf(f,"%s/path.json",v[1]);FILE*o=fopen(f,"w");fprintf(o,"[");for(int i=0;i<pn;i+=2)fprintf(o,"%s[%.1f,%.1f,%.1f]",i?",":"",px[i],py[i],pz[i]);fprintf(o,"]");fclose(o);
 float mn=1e9,mx=-1e9;int mi=0,mj=0;for(int j=0;j<N;j++)for(int i=0;i<N;i++){if(H[j][i]<mn)mn=H[j][i];if(H[j][i]>mx){mx=H[j][i];mi=i;mj=j;}}printf("h %.1f..%.1f peak at %.0f %.0f  path pts %d end y %.1f\n",mn,mx,mi*CELL-EXT,mj*CELL-EXT,pn,py[pn-1]);return 0;}
