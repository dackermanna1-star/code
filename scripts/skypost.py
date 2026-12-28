"""Finish the baked sky: multi-scale local contrast, fine wisps, pillar halo and stronger light shafts. sky_hi.npy -> sky_fin.npy"""
import numpy as np, numba as nb, os
from scipy.ndimage import gaussian_filter as G, map_coordinates
S=os.path.realpath(os.environ.get('WORK','work'))+'/'
@nb.njit(parallel=True,fastmath=True)
def bilateral(A,g,R,ss,sr):
    """edge-preserving smooth guided by log luminance g: clears faint ray-march dither, keeps cloud edges"""
    H,W,_=A.shape; O=np.empty_like(A)
    for y in nb.prange(H):
        for x in range(W):
            w=0.;r=0.;gg=0.;b=0.
            for j in range(max(y-R,0),min(y+R+1,H)):
                for i in range(max(x-R,0),min(x+R+1,W)):
                    k=np.exp(-((i-x)**2+(j-y)**2)/(2*ss*ss)-((g[j,i]-g[y,x])/sr)**2*.5); w+=k; r+=k*A[j,i,0]; gg+=k*A[j,i,1]; b+=k*A[j,i,2]
            O[y,x,0]=r/w;O[y,x,1]=gg/w;O[y,x,2]=b/w
    return O
A=np.load(S+'sky_hi.npy').astype(np.float32); A=np.stack([G(A[:,:,c],(1.7,1.1)) for c in range(3)],-1); A=bilateral(A,np.log(G(A.mean(2),1.2)+.015).astype(np.float32),9,5.,.07); H,W,_=A.shape; a0,a1,e0,e1=-40.,40.,-3.,40.
az=np.linspace(a0,a1,W,dtype=np.float32)[None,:]; el=np.linspace(e1,e0,H,dtype=np.float32)[:,None]
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
m=sm(2.,7.,el)*np.ones_like(az)                                                     # clouds only, leave the horizon glow smooth
L=A.mean(2); lg=np.log(L+.015); D=np.zeros_like(L)
for s,w in((2.2,.75),(4.5,.80),(11,.65),(34,.45),(90,.25)): D+=w*(lg-G(lg,s))
# turbulent wisps: warped ridged noise, strongest where the cloud is lit
rng=np.random.default_rng(4)
def nz(cell):
    g=rng.normal(0,1,(int(H/cell)+4,int(W/cell)+4)).astype(np.float32); y=np.linspace(1,H/cell+1,H);x=np.linspace(1,W/cell+1,W); return map_coordinates(g,np.meshgrid(y,x,indexing='ij'),order=3).astype(np.float32)
wx=nz(150)*26+nz(48)*9+nz(17)*3.2; wy=nz(150)*20+nz(48)*8+nz(17)*3.2; Y,X=np.mgrid[0:H,0:W].astype(np.float32); warp=lambda q:map_coordinates(q,[Y+wy,X+wx],order=1,mode='nearest')
rid=np.zeros_like(L)
for c,w in((190,1.),(85,.75),(38,.45)): n=warp(nz(c)); rid+=w*np.exp(-(n/.055)**2)*sm(-.1,1.,warp(nz(c*2.2)))
edge=np.clip(G(L,2)-G(L,26),0,None); edge=edge/(np.percentile(edge,99)+1e-6); bx=7.33; fall=np.exp(-np.hypot((az-bx)/17.,(el-12.5)/11.))
lit=sm(.05,.35,G(L,8)); fil=G(rid*(.25+1.1*np.clip(edge,0,1))*lit,.7)*fall
A=A*np.exp(np.clip(D*m,-.80,1.25))[:,:,None]+ (fil*m*.42)[:,:,None]*np.array([.86,.92,1.],np.float32)
# fine cloud grain (warped fractal noise riding on the lit surfaces) and storm-blue balance
soft=[nz(150),nz(150)]                    # each octave is displaced by less than its own size: more would smear it into contour lines
det=sum(a*map_coordinates(nz(c),[Y+soft[0]*c*.45+wy*min(1,c/110),X+soft[1]*c*.45+wx*min(1,c/110)],order=1,mode='nearest') for c,a in((64,.50),(31,.42),(15,.36),(7.5,.30),(3.8,.22))); A*=np.exp(np.clip(det*.30*m*(.35+.65*lit),-.6,.6))[:,:,None]
hi=sm(5.,12.,el)[:,:,None]; A*=1+hi*(np.array([.90,.985,1.20],np.float32)-1)
# pillar halo
da=np.abs(az-bx); top=sm(11.6,15.2,el); v=top*(.34*np.exp(-(da/.22)**2)+.26*np.exp(-(da/.60)**2)+.17*np.exp(-da/1.6)); st=1+.25*np.interp(az,np.linspace(a0,a1,W),G(rng.normal(0,1,W),3)*2.2)*np.exp(-(da/1.0)**2); v=v*st
v+=.30*np.exp(-((az-bx)/2.2)**2-((el-11.6)/2.4)**2)
# shafts: angular streaks from a virtual source above the cloud base
th=(az-bx)/np.maximum(26.-el,2.); t=np.linspace(-1.2,1.2,4096); n1=G(rng.normal(0,1,4096),34); n1/=n1.std(); n2=G(rng.normal(0,1,4096),15); n2/=n2.std(); q=np.interp(th,t,sm(-.7,1.7,n1+.55*n2)); k=np.exp(-(th/.27)**2)*(.30+.62*q)*sm(12.3,7.,el)*sm(-2.5,4.,el)
A+=v[:,:,None]*np.array([.72,.85,1.05],np.float32)+k[:,:,None]*np.array([.52,.39,.23],np.float32)
A*=np.array([1.,1.,1.],np.float32)*(1-(.06*sm(4,0,el))[:,:,None]*np.array([0,1.,.6],np.float32)); np.save(S+'sky_fin.npy',np.maximum(A,0).astype(np.float32)); print('ok',A.max())
