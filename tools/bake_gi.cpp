// Offline light baker: sky visibility + diffuse interreflection, and sun bounce for 7 sun positions, as L1 spherical harmonics.
// g++ -O3 -march=native -pthread -o bake tools/bake_gi.cpp && ./bake in.bin out.bin
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <thread>
#include <atomic>
#include <cstdint>
#include <cstring>
using namespace std; struct V{float x,y,z;}; static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};} static inline V operator*(V a,float s){return{a.x*s,a.y*s,a.z*s};} static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static inline V nrm(V a){return a*(1/sqrtf(dot(a,a)+1e-20f));}
struct Tri{V a,e1,e2;float alb;int two;}; struct Node{V lo,hi;int l,n;}; vector<Tri> T; vector<Node> N; vector<int> id;
static float ax(const V&v,int a){return (&v.x)[a];}
int build(int s,int e,vector<V>&c){ int me=N.size();N.push_back({});V lo{1e30f,1e30f,1e30f},hi{-1e30f,-1e30f,-1e30f},cl=lo,ch=hi; auto grow=[](V&l,V&h,V p){l.x=min(l.x,p.x);l.y=min(l.y,p.y);l.z=min(l.z,p.z);h.x=max(h.x,p.x);h.y=max(h.y,p.y);h.z=max(h.z,p.z);};
  for(int i=s;i<e;i++){Tri&t=T[id[i]];grow(lo,hi,t.a);grow(lo,hi,t.a+t.e1);grow(lo,hi,t.a+t.e2);grow(cl,ch,c[id[i]]);} N[me].lo=lo;N[me].hi=hi; int n=e-s; if(n<=4){N[me].l=s;N[me].n=n;return me;}
  V d=ch-cl;int a=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2);float ext=ax(d,a);int mid=(s+e)/2; if(ext>1e-9f){const int B=16;int cnt[B]={};V bl[B],bh[B];for(int i=0;i<B;i++){bl[i]={1e30f,1e30f,1e30f};bh[i]={-1e30f,-1e30f,-1e30f};} auto bin=[&](int i){return min(B-1,(int)((ax(c[i],a)-ax(cl,a))/ext*B));};
    for(int i=s;i<e;i++){int b=bin(id[i]);cnt[b]++;Tri&t=T[id[i]];grow(bl[b],bh[b],t.a);grow(bl[b],bh[b],t.a+t.e1);grow(bl[b],bh[b],t.a+t.e2);} auto area=[](V l,V h){V d=h-l;return d.x<0?0.f:d.x*d.y+d.y*d.z+d.z*d.x;}; float best=1e30f;int bs=-1; for(int k=1;k<B;k++){V l1{1e30f,1e30f,1e30f},h1{-1e30f,-1e30f,-1e30f},l2=l1,h2=h1;int c1=0,c2=0;for(int i=0;i<k;i++)if(cnt[i]){c1+=cnt[i];grow(l1,h1,bl[i]);grow(l1,h1,bh[i]);}for(int i=k;i<B;i++)if(cnt[i]){c2+=cnt[i];grow(l2,h2,bl[i]);grow(l2,h2,bh[i]);} if(!c1||!c2)continue;float q=c1*area(l1,h1)+c2*area(l2,h2);if(q<best){best=q;bs=k;}}
    if(bs>0){auto it=partition(id.begin()+s,id.begin()+e,[&](int i){return bin(i)<bs;});mid=it-id.begin();}} if(mid==s||mid==e)mid=(s+e)/2;
  int L=build(s,mid,c);int R=build(mid,e,c);N[me].l=R;N[me].n=0;(void)L;return me; }
struct Hit{float t;int i;bool back;};
bool trace(V o,V d,float tmax,bool any,Hit&h){ h.t=tmax;h.i=-1;V inv{1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z)};int st[64],sp=0;st[sp++]=0;
  while(sp){int k=st[--sp];const Node&n=N[k];float t0=(n.lo.x-o.x)*inv.x,t1=(n.hi.x-o.x)*inv.x,a=min(t0,t1),b=max(t0,t1);t0=(n.lo.y-o.y)*inv.y;t1=(n.hi.y-o.y)*inv.y;a=max(a,min(t0,t1));b=min(b,max(t0,t1));t0=(n.lo.z-o.z)*inv.z;t1=(n.hi.z-o.z)*inv.z;a=max(a,min(t0,t1));b=min(b,max(t0,t1)); if(b<max(a,0.f)||a>h.t)continue;
    if(n.n){for(int q=0;q<n.n;q++){int i=id[n.l+q];const Tri&t=T[i];V p=cross(d,t.e2);float det=dot(t.e1,p);if(fabsf(det)<1e-12f)continue;float iv=1/det;V s=o-t.a;float u=dot(s,p)*iv;if(u<0||u>1)continue;V r=cross(s,t.e1);float v=dot(d,r)*iv;if(v<0||u+v>1)continue;float w=dot(t.e2,r)*iv;if(w>1e-4f&&w<h.t){h.t=w;h.i=i;h.back=det<0;if(any)return true;}}}
    else{int L=k+1,R=n.l; if(ax(d,0)*((N[R].lo.x+N[R].hi.x)-(N[L].lo.x+N[L].hi.x))+ax(d,1)*((N[R].lo.y+N[R].hi.y)-(N[L].lo.y+N[L].hi.y))+ax(d,2)*((N[R].lo.z+N[R].hi.z)-(N[L].lo.z+N[L].hi.z))>0){st[sp++]=R;st[sp++]=L;}else{st[sp++]=L;st[sp++]=R;}}}
  return h.i>=0; }
struct Rng{uint32_t s;float f(){s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1.f/16777216.f);}}; static V cosdir(V n,Rng&r){float u=r.f()*6.2831853f,v=r.f()*2-1,q=sqrtf(max(0.f,1-v*v));return nrm(n+V{cosf(u)*q,v,sinf(u)*q}*.999f);}
int main(int c,char**v){ FILE*f=fopen(v[1],"rb");int nt,np,K;fread(&nt,4,1,f);fread(&np,4,1,f);fread(&K,4,1,f);vector<V> S(K);fread(S.data(),12,K,f);vector<float> tb(nt*11);fread(tb.data(),4,tb.size(),f);struct P{V p;float rays;};vector<P> pr(np);fread(pr.data(),16,np,f);fclose(f);
  T.resize(nt);id.resize(nt);vector<V> ce(nt);for(int i=0;i<nt;i++){float*t=&tb[i*11];V a{t[0],t[1],t[2]},b{t[3],t[4],t[5]},d{t[6],t[7],t[8]};T[i]={a,b-a,d-a,t[9],(int)t[10]};id[i]=i;ce[i]=(a+b+d)*(1/3.f);} N.reserve(nt);build(0,nt,ce);fprintf(stderr,"bvh %zu nodes\n",N.size());
  int C=4*(K+1)+1;vector<float> out((size_t)np*C);atomic<int> nx{0};auto work=[&](int th){for(;;){int b=nx.fetch_add(256);if(b>=np)break;for(int i=b;i<min(np,b+256);i++){int R=(int)pr[i].rays;float*o=&out[(size_t)i*C];if(R<=0){o[C-1]=1;continue;}Rng r{(uint32_t)(i*2654435761u+977u)|1u};float jx=r.f(),jy=r.f();int back=0;
    for(int k=0;k<R;k++){float y=1-2*(k+jy)/R,q=sqrtf(max(0.f,1-y*y)),ph=6.2831853f*(k*.61803399f+jx);V d{cosf(ph)*q,y,sinf(ph)*q};Hit h;float L[16]={0};
      if(!trace(pr[i].p,d,1e6f,false,h)){L[0]=d.y>-.02f?1:.12f;} else { const Tri&t=T[h.i];if(h.back&&!t.two){back++; if(back>R/5)break; continue;} V n=nrm(cross(t.e1,t.e2));if(dot(n,d)>0)n=n*-1.f;V p=pr[i].p+d*h.t+n*.004f;float a=t.alb; 
        for(int s=0;s<K;s++){float ns=dot(n,S[s]);Hit g;if(ns>0&&!trace(p,S[s],1e6f,true,g))L[s+1]+=a*ns*.31831f;}
        float th=a;V pp=p,pn=n;for(int bn=0;bn<2;bn++){V e=cosdir(pn,r);Hit g;if(!trace(pp,e,1e6f,false,g)){L[0]+=th*(e.y>-.02f?1:.12f);break;}const Tri&t2=T[g.i];V m=nrm(cross(t2.e1,t2.e2));if(dot(m,e)>0)m=m*-1.f;V p2=pp+e*g.t+m*.004f;th*=t2.alb;for(int s=0;s<K;s++){float ns=dot(m,S[s]);Hit u;if(ns>0&&!trace(p2,S[s],1e6f,true,u))L[s+1]+=th*ns*.31831f;}pp=p2;pn=m;if(bn==1)L[0]+=th*.12f;} }
      for(int s=0;s<=K;s++){o[s*4]+=L[s];o[s*4+1]+=L[s]*d.x;o[s*4+2]+=L[s]*d.y;o[s*4+3]+=L[s]*d.z;} }
    for(int s=0;s<C-1;s++)o[s]/=R; o[C-1]=back>R/5?1:0; } if(th==0&&(b&0x3fff)==0)fprintf(stderr,"\r%d%%",(int)(100.*b/np));}};
  vector<thread> ts;for(unsigned i=0;i<thread::hardware_concurrency();i++)ts.emplace_back(work,i);for(auto&t:ts)t.join();f=fopen(v[2],"wb");fwrite(out.data(),4,out.size(),f);fclose(f);fprintf(stderr,"\rdone\n"); }
