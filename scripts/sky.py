"""Ray-marched volumetric storm sky (numba): cloud deck pierced by a pillar of light, golden horizon.
Writes linear float32 npy: rows top->bottom elevation, columns azimuth left->right (0 = +Y view axis)."""
import numpy as np, numba as nb, sys, time, os
from numba import njit, prange
S=os.environ.get('WORK','/tmp/claude-0/s/095232109767/scratchpad')
az0,az1,el0,el1,W,H=[float(x) for x in sys.argv[2:8]]; W=int(W);H=int(H); out=sys.argv[1]
fm=dict(fastmath=True,cache=True)
@njit(**fm)
def hsh(x,y,z):
    h=np.uint32(x)*np.uint32(374761393)+np.uint32(y)*np.uint32(668265263)+np.uint32(z)*np.uint32(2147483647)
    h=(h^(h>>np.uint32(13)))*np.uint32(1274126177); return h^(h>>np.uint32(16))
@njit(**fm)
def grad(h,x,y,z):
    h=h&np.uint32(15); u=x if h<8 else y; v=y if h<4 else (x if (h==12 or h==14) else z)
    return (u if (h&1)==0 else -u)+(v if (h&2)==0 else -v)
@njit(**fm)
def noise(x,y,z):
    xi=int(np.floor(x));yi=int(np.floor(y));zi=int(np.floor(z)); x-=xi;y-=yi;z-=zi
    u=x*x*x*(x*(x*6-15)+10);v=y*y*y*(y*(y*6-15)+10);w=z*z*z*(z*(z*6-15)+10)
    a=grad(hsh(xi,yi,zi),x,y,z);b=grad(hsh(xi+1,yi,zi),x-1,y,z);c=grad(hsh(xi,yi+1,zi),x,y-1,z);d=grad(hsh(xi+1,yi+1,zi),x-1,y-1,z)
    e=grad(hsh(xi,yi,zi+1),x,y,z-1);f=grad(hsh(xi+1,yi,zi+1),x-1,y,z-1);g=grad(hsh(xi,yi+1,zi+1),x,y-1,z-1);h=grad(hsh(xi+1,yi+1,zi+1),x-1,y-1,z-1)
    p=a+u*(b-a);q=c+u*(d-c);r=e+u*(f-e);s=g+u*(h-g); p=p+v*(q-p);r=r+v*(s-r); return p+w*(r-p)
@njit(**fm)
def fbm(x,y,z,o):
    s=0.;a=.5
    for i in range(o):
        s+=a*noise(x,y,z); a*=.52; x,y,z=(x*1.62+y*1.2)*1.0+3.1,(y*1.62-x*1.2)*1.0+7.7,z*2.03+1.3
    return s
@njit(**fm)
def smooth(a,b,x):
    t=min(max((x-a)/(b-a),0.),1.); return t*t*(3.-2.*t)
BX,BY=270.,2100.; Z0,Z1=330.,1900.
@njit(**fm)
def dens(x,y,z,o):
    h=(z-Z0)/(Z1-Z0)
    if h<0 or h>1: return 0.
    s=1/620.
    wx=noise(x*s,y*s,z*s+5.)*170.; wz=noise(x*s+31.,y*s,z*s+9.)*150.
    X=x+wx;Y=y+wz*.6;Z=z+wz
    n=fbm(X*s,Y*s,Z*s*1.35,min(o,3))
    b=0.;a=.5;f=1/235.
    for i in range(o-1):
        b+=a*abs(noise(X*f+i*1.7,Y*f,Z*f*1.15+i*3.7))*2.; a*=.56; f*=2.03      # billows: rounded puffs, creased valleys
        if i==1: X+=22.*noise(x/75.,y/75.,z/75.); Z+=22.*noise(x/75.+4.,y/75.,z/75.)
    if o<7: b+=a*.62
    lo=noise(x/2300.+4.2,y/2300.+1.7,z/1500.)
    r=np.hypot(x-BX,y-BY)
    cov=-.30+.40*lo-.12*np.exp(-(r/80.)**2)+.10*np.exp(-((r-380.)/330.)**2)
    cov-=.62*smooth(2100.,900.,y)+.10*smooth(500.,1100.,z)
    prof=min(1.,h*11.)*min(1.,(1-h)*2.2)
    d=(n*1.35+cov+b*.95)*prof-(1-prof)*.15
    return min(max(d*6.5,0.),1.)
SIG=.040
@njit(**fm)
def bg(az,el):
    # radiance beyond the clouds: golden horizon climbing to dusky brown and storm blue
    e=np.degrees(el); a=np.degrees(az)
    g=np.exp(-max(e,0.)/2.6); m=np.exp(-max(e,0.)/7.5)
    sun=np.exp(-((a-2.)/22.)**2)
    r=.030+1.02*g*(.72+.40*sun)+.20*m; gg=.040+.66*g*(.70+.36*sun)+.105*m; b=.072+.235*g*(.75+.3*sun)+.035*m
    return r,gg,b
@njit(parallel=True,**fm)
def render(az0,az1,el0,el1,W,H,STEPS):
    I=np.zeros((H,W,3),np.float32)
    for j in prange(H):
        el=np.radians(el1+(el0-el1)*(j+.5)/H)
        for i in range(W):
            az=np.radians(az0+(az1-az0)*(i+.5)/W); ce=np.cos(el); dx=np.sin(az)*ce;dy=np.cos(az)*ce;dz=np.sin(el)
            e=np.degrees(el); a=np.degrees(az)
            R,G,B=bg(az,el); T=1.;cr=0.;cg=0.;cb=0.
            if e>.35:
                t0=Z0/dz;t1=min(Z1/dz,t0+4600.); t0=max(t0,900.); n=STEPS; dt0=(t1-t0)/n*.62; dt=dt0
                g_=.06711056*i+.00583715*j; g_=52.9829189*(g_-np.floor(g_)); jit=g_-np.floor(g_); t=t0+dt*jit*.8
                while t<t1 and T>.012:
                    x=dx*t;y=dy*t;z=dz*t; dt=dt0*(1.+(t-t0)/2600.)
                    if dens(x,y,z,2)<=0. and dens(x,y,z,4)<=0.:
                        t+=dt*2.2; continue
                    d=dens(x,y,z,7)
                    rr=np.hypot(BX-x,BY-y)
                    vx=x+70.*noise(x/170.,y/170.,z/170.)+26.*noise(x/58.,y/58.,z/58.); vz=z+70.*noise(x/170.+7.,y/170.,z/170.)+26.*noise(x/58.+5.,y/58.,z/58.)
                    vn=noise(vx/330.,y/330.,vz/330.+2.)+.45*noise(vx/120.,y/120.,vz/120.)
                    vm=smooth(-.05,.35,noise(x/420.+3.,y/420.,z/420.+8.)+.25*noise(x/90.,y/90.,z/90.))
                    ve=np.exp(-(vn/.020)**2)*vm*d*(1-.75*d)*7.*(300./(rr+240.))*np.exp(-rr/2600.)
                    if ve>.002:
                        q2=T*ve*min(dt,22.)*.0165*np.exp(-max(t-1700.,0.)/3200.); wm=smooth(3400.,5600.,t); cr+=q2*(.80+.2*wm); cg+=q2*(.88-.14*wm); cb+=q2*(1.-.5*wm)
                    if d>.004:
                        q=d*SIG
                        # beam light: line source, shadow-marched toward the axis
                        rx=BX-x;ry=BY-y;r=np.sqrt(rx*rx+ry*ry)+1.; ux=rx/r;uy=ry/r; od=0.;st=9.;s=0.
                        for k in range(6):
                            s+=st; 
                            if s>r: break
                            od+=dens(x+ux*s,y+uy*s,z+s*.25,4)*st; st*=1.75
                        od*=SIG
                        thin=.42+1.5*np.exp(-d*4.); lb=thin*(np.exp(-od)+.36*np.exp(-od*.25)+.12*np.exp(-od*.06))*((240./(r+110.))**.85)*np.exp(-r/3200.)*1.95
                        # skylight from above
                        ou=(dens(x,y,z+45.,4)*60.+dens(x+20.,y,z+130.,3)*120.)*SIG
                        la=(np.exp(-ou)+.35*np.exp(-ou*.25))
                        # warm light from the glowing horizon, on undersides and far clouds
                        of=(dens(x-20,y+70.,z-14.,4)*70.+dens(x-50.,y+190.,z-30.,3)*130.)*SIG
                        lw=(np.exp(-of)+.4*np.exp(-of*.25))*smooth(1900.,5200.,y)*(.35+1.2*np.exp(-d*5.))
                        pw=1-.55*np.exp(-d*5.)
                        lr=.64*lb+.150*la+.50*lw+.034; lg=.74*lb+.180*la+.30*lw+.041; lbv=1.0*lb+.265*la+.10*lw+.062
                        ext=np.exp(-q*dt); ap=np.exp(-max(t-2300.,0.)/2600.)      # aerial perspective
                        hz=(1-ap); w=T*(1-ext)
                        br,bgx,bb=bg(az,el*.80)
                        cr+=w*(lr*pw*ap+hz*br*.62); cg+=w*(lg*pw*ap+hz*bgx*.60); cb+=w*(lbv*pw*ap+hz*bb*.66); T*=ext
                    t+=dt
            fd=smooth(.4,3.2,e); R0,G0,B0=bg(az,el); R=R0*(1-fd)+fd*(R*T+cr);G=G0*(1-fd)+fd*(G*T+cg);B=B0*(1-fd)+fd*(B*T+cb)
            # pillar of light + bloom, and shafts fanning out below the cloud base -------------------------
            bx=np.degrees(np.arctan2(BX,BY)); da=abs(a-bx); fl=1.+.12*noise(a*9.,e*.35,2.)
            top=smooth(12.3,15.5,e); 
            core=np.exp(-(da/.105)**2)*1.5+np.exp(-(da/.30)**2)*.42+np.exp(-da/.95)*.17
            v=top*core*fl*(.75+.25*T)
            v+=.30*np.exp(-((a-bx)/2.6)**2-((e-12.2)/2.0)**2)+.13*np.exp(-((a-bx)/6.)**2-((e-10.6)/3.6)**2)
            R+=.74*v;G+=.84*v;B+=1.0*v
            ay=19.; th=(a-bx)/(ay-e) if e<ay-2 else 9.
            if e<12. and e>-2:
                k=np.exp(-(th/.27)**2)*(.45+.55*smooth(-.35,.5,noise(th*13.,e*.09,11.)+.45*noise(th*34.,e*.12,4.)))
                k*=smooth(11.5,6.,e)*smooth(-1.5,4.2,e); R+=.27*k;G+=.235*k;B+=.185*k
            I[j,i,0]=R;I[j,i,1]=G;I[j,i,2]=B
    return I
if __name__=='__main__':
    t=time.time(); steps=int(sys.argv[8]) if len(sys.argv)>8 else 110
    ss=int(sys.argv[9]) if len(sys.argv)>9 else 1; I=0
    for k in range(ss):                                     # sub-pixel passes = supersampling + dither averaging
        ox=((k*.5+.25)%1-.5)*(ss>1); oy=((k*.754878+.13)%1-.5)*(ss>1); da=(az1-az0)/W*ox; de=(el1-el0)/H*oy
        I=I+render(az0+da,az1+da,el0+de,el1+de,W,H,steps+k*7)/ss; print('pass',k,round(time.time()-t,1),flush=True)
    I=I.astype(np.float32); np.save(out,I); print('sky',I.shape,I.max(),round(time.time()-t,1),'s')
