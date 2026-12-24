"""Architectural + furniture building blocks shared by every interior."""
from geo import *
import geo
H=3.0
def cl(name): z=np.load(f'{RAW}/cloth/{name}.npz'); return z['P'],z['uv'],int(z['nx']),int(z['ny'])
def cloth(S,name,mat,x=0,y=0,z=0,rz=0,thick=.006,sc=1,**fl):
    P,uv,nx,ny=cl(name); q=(np.arange(ny)[:,None]*(nx+1)+np.arange(nx)).ravel(); T=np.r_[np.c_[q,q+1,q+nx+2],np.c_[q,q+nx+2,q+nx+1]]; N=smooth_normals(P,T)
    P2=np.r_[P+N*thick/2,P-N*thick/2]; T2=np.r_[T,T[:,::-1]+len(P)]; b=[k for k in range(nx+1)]+[(j+1)*(nx+1)-1 for j in range(1,ny+1)]+[ny*(nx+1)+k for k in range(nx-1,-1,-1)]+[j*(nx+1) for j in range(ny-1,0,-1)]
    b=np.array(b); c=np.roll(b,-1); n=len(P); T2=np.r_[T2,np.c_[b,b+n,c+n],np.c_[b,c+n,c]]
    with S.at(x,y,z,rz,sc): return S.add(Part(P2,smooth_normals(P2,T2),np.r_[uv,uv],T2,mat),**fl)
def shell(S,name,x0,x1,y0,y1,h=H,floor='oak_floor',wall='wall',ceil='ceiling',hS=(),hN=(),hW=(),hE=(),skirt='skirt',wS=None,wN=None,wW=None,wE=None,hF=(),hC=(),no='',floorrot=0,cuts=0):
    S.room(name,box=(x0,x1,y0,y1,0,h)); X,Y,Z=np.eye(3); zz=[0,0,0]
    S.panel((x0,y0,0),X,Y,x1-x0,y1-y0,floor,holes=[(a-x0,b-x0,c-y0,d-y0) for a,b,c,d in hF],uvo=(x0,y0),uvrot=floorrot,cuts=cuts)
    if 'C' not in no: S.panel((x0,y1,h),X,-Y,x1-x0,y1-y0,ceil,holes=[(a-x0,b-x0,y1-d,y1-c) for a,b,c,d in hC],cuts=cuts)
    if 'S' not in no: S.panel((x1,y0,0),-X,Z,x1-x0,h,wS or wall,holes=[(x1-b,x1-a,c,d) for a,b,c,d in hS],uvo=(R(0,3),0),cuts=cuts)
    if 'N' not in no: S.panel((x0,y1,0),X,Z,x1-x0,h,wN or wall,holes=[(a-x0,b-x0,c,d) for a,b,c,d in hN],uvo=(R(0,3),0),cuts=cuts)
    if 'W' not in no: S.panel((x0,y0,0),Y,Z,y1-y0,h,wW or wall,holes=[(a-y0,b-y0,c,d) for a,b,c,d in hW],uvo=(R(0,3),0),cuts=cuts)
    if 'E' not in no: S.panel((x1,y1,0),-Y,Z,y1-y0,h,wE or wall,holes=[(y1-b,y1-a,c,d) for a,b,c,d in hE],uvo=(R(0,3),0),cuts=cuts)
    if skirt:
        def run(a,b,holes,f):
            e=sorted([(p-.06,q+.06) for p,q,c,d in holes if c<.08]); s=a
            for p,q in e+[(b,b)]:
                if p-s>.05: f(s,p)
                s=max(s,q)
        t,k=.013,.09
        if 'S' not in no: run(x0,x1,hS,lambda a,b:S.box((a,y0,0),(b,y0+t,k),skirt,skip='yz',sub=cuts))
        if 'N' not in no: run(x0,x1,hN,lambda a,b:S.box((a,y1-t,0),(b,y1,k),skirt,skip='Yz',sub=cuts))
        if 'W' not in no: run(y0,y1,hW,lambda a,b:S.box((x0,a,0),(x0+t,b,k),skirt,skip='xz'))
        if 'E' not in no: run(y0,y1,hE,lambda a,b:S.box((x1-t,a,0),(x1,b,k),skirt,skip='Xz'))
def lever(S,x,z,side,mat='brass'):
    """door lever in door-local space: door lies along +x, thickness along y; side=±1 picks the face"""
    y=.021*side; S.cyl((x,y,z),.026,.008,mat,axis=(0,side,0),seg=24); S.cyl((x,y,z),.0095,.052,mat,axis=(0,side,0),seg=14)
    d=-1; S.tube([(x,y+side*.048,z),(x+d*.03,y+side*.05,z),(x+d*.075,y+side*.049,z+.001),(x+d*.125,y+side*.046,z)],[.0095,.0092,.0085,.008],mat,10,smooth=3)
    S.cyl((x,y,z-.09),.016,.005,mat,axis=(0,side,0),seg=20)
def door(S,name,x,y,rz,w=.9,h=2.3,wall=.15,mat='door',frame='trim',ang=105,style='flat',handle='brass',swing=1,casing=(1,1),room2=None,**ia):
    """opening starts at (x,y), runs along local +x for w; wall spans local y -wall/2..wall/2. swing=+1 opens toward +y"""
    with S.at(x,y,0,rz):
        t=.022; b=wall/2+.012; A={'lm':'v'}
        S.box((-.002,-b,0),(t,b,h),frame,**A); S.box((w-t,-b,0),(w+.002,b,h),frame,**A); S.box((-.002,-b,h-t),(w+.002,b,h+.002),frame,**A)
        for sg,on in ((-1,casing[0]),(1,casing[1])):
            if not on: continue
            y0,y1=sg*(wall/2),sg*(wall/2+.016)
            S.box((-.07,y0,0),(.008,y1,h+.07),frame,**A); S.box((w-.008,y0,0),(w+.07,y1,h+.07),frame,**A); S.box((.008,y0,h-.008),(w-.008,y1,h+.07),frame,**A)
        S.col((-.02,-wall/2,0),(.02,wall/2,h)); S.col((w-.02,-wall/2,0),(w+.02,wall/2,h))
        yo=swing*(wall/2-.02); g=.004
        with S.at(0,yo,0):
            with S.node(name,(t+g,0,0),t='door',ang=ang*swing,room2=room2,w=w,**ia):
                S.box((t+g,-.02,.008),(w-t-g,.02,h-t-g),mat,bev=.002,col=True,uvrot=0,sub=.3)
                if style=='flat':
                    for zz in (.72,1.62): 
                        for sg in (-1,1): S.box((t+g,.0195*sg,zz),(w-t-g,.0204*sg,zz+.004),'groove',bev=0)
                for sg in (-1,1): lever(S,w-t-.062,1.02,sg,handle)
                for zz in (.25,1.15,h-.3): S.cyl((t+g-.002,-swing*-.022,zz),.006,.09,handle,seg=10)
def switch(S,p,rz,target,label='Lights',n=1):
    """wall plate; local -y faces the room"""
    with S.at(*p,rz):
        S.poly(S.rrect(-.043,-.043,.043,.043,.006),-.001,.007,'plastic_w',bev=.0015) if False else S.box((-.043,-.008,-.043),(.043,.001,.043),'plastic_w',bev=.003)
        with S.node('switch_'+target,(0,-.008,0),t='switch',target=target,label=label): S.box((-.024,-.0125,-.03),(.024,-.004,.03),'plastic_w',bev=.002)
def socket(S,p,rz,plug=False):
    with S.at(*p,rz):
        S.box((-.043,-.007,-.043),(.043,.001,.043),'plastic_w',bev=.003); S.cyl((0,-.0072,0),.02,.0006,'socket_in',axis=(0,-1,0)); 
        for q in (-.0095,.0095): S.cyl((q,-.0078,0),.0024,.0006,'black',axis=(0,-1,0),seg=8)
        if plug: S.box((-.02,-.042,-.022),(.02,-.007,.024),'plastic_w',bev=.004)
def downlight(S,x,y,z=H,W=9,spot=80,col=(1,.78,.55)):
    S.lathe([(.052,-.001),(.052,-.006),(.047,-.008),(.041,-.004),(.036,.018)],(x,y,z),'trim',24); S.lathe([(.037,.012),(0,.012)],(x,y,z),'led_warm',18)
    S.light('SPOT',(x,y,z-.012),W,col,size=.035,spot=spot,blend=.75)
def cove(S,x0,x1,y0,y1,w=.55,z=2.78,W=10,h=H,sides='NSEW',col=(1,.76,.5),mat='ceiling'):
    """lowered perimeter ring with hidden LED strip washing the upper ceiling"""
    t=.09; A=dict(lm='a')
    if 'S' in sides: S.box((x0,y0,z),(x1,y0+w,z+t),mat,**A); S.box((x0,y0+w-.02,z+t),(x1,y0+w,z+t+.03),mat); S.light('AREA',((x0+x1)/2,y0+w-.06,z+t+.02),W,col,size=(x1-x0)-.3,size2=.03,dir=(0,.45,1))
    if 'N' in sides: S.box((x0,y1-w,z),(x1,y1,z+t),mat,**A); S.box((x0,y1-w,z+t),(x1,y1-w+.02,z+t+.03),mat); S.light('AREA',((x0+x1)/2,y1-w+.06,z+t+.02),W,col,size=(x1-x0)-.3,size2=.03,dir=(0,-.45,1))
    if 'W' in sides: S.box((x0,y0+w,z),(x0+w,y1-w,z+t),mat,**A); S.box((x0+w-.02,y0+w,z+t),(x0+w,y1-w,z+t+.03),mat); S.light('AREA',(x0+w-.06,(y0+y1)/2,z+t+.02),W*(y1-y0)/(x1-x0),col,size=.03,size2=(y1-y0)-2*w,dir=(.45,0,1))
    if 'E' in sides: S.box((x1-w,y0+w,z),(x1,y1-w,z+t),mat,**A); S.box((x1-w,y0+w,z+t),(x1-w+.02,y1-w,z+t+.03),mat); S.light('AREA',(x1-w+.06,(y0+y1)/2,z+t+.02),W*(y1-y0)/(x1-x0),col,size=.03,size2=(y1-y0)-2*w,dir=(-.45,0,1))
def cab(S,name,x,y,rz,w,d,h,z0,mods,mat='cab',inside='cab_in',pull='brass',plinth=.1,top=False,gap=.0025,shelves=1,label='Cabinet',back=True):
    """cabinet run. local x = width, front at y=0 facing -y, depth +y. mods: list of (type,width[,extra])"""
    hooks={}
    with S.at(x,y,0,rz):
        t=.018; V=dict(lm='v'); z1=z0+h
        if z0<.02 and plinth: S.box((.0,.05,0),(w,d,plinth),'plinth',skip='YZz'); zb=plinth
        else: zb=z0
        S.box((0,.021,zb),(t,d,z1),mat if True else inside,**V); S.box((w-t,.021,zb),(w,d,z1),mat,**V); S.box((t,.021,zb),(w-t,d,zb+t),inside,**V); S.box((t,.021,z1-t),(w-t,d,z1),inside,**V)
        if back: S.box((t,d-.01,zb+t),(w-t,d-.002,z1-t),inside,**V)
        if z0>.5: S.box((0,.02,zb-.004),(w,d,zb),mat,**V)
        S.col((0,.0,z0),(w,d,z1))
        cx=0
        for i,m in enumerate(mods):
            ty,mw=m[0],m[1]; ex=m[2] if len(m)>2 else None; a,b=cx+gap,cx+mw-gap; zlo,zhi=zb+gap,z1-gap
            if i: S.box((cx-t/2,.021,zb+t),(cx+t/2,d-.01,z1-t),inside,**V)
            hooks[i]=(cx+t,cx+mw-t,zb+t)
            if ty in 'LR':
                for k in range(1,(ex or shelves)+1): S.box((cx+t/2,.04,zb+(z1-zb)*k/((ex or shelves)+1)-t/2),(cx+mw-t/2,d-.012,zb+(z1-zb)*k/((ex or shelves)+1)+t/2),inside,**V)
                hx=a if ty=='L' else b
                with S.node(f'{name}_{i}',(hx,.0,0),t='door',ang=-105 if ty=='L' else 105,label=label,snd='cup'):
                    S.box((a,0,zlo),(b,.02,zhi),mat,bev=.0015,sub=.3); px=b-.04 if ty=='L' else a+.04
                    if pull: 
                        pz=(zhi-.30,zhi-.10) if z0<.5 and h<1.2 else ((zlo+.08,zlo+.28) if z0>.5 and h<1.2 else (.95,1.35)); S.tube([(px,-.028,pz[0]),(px,-.028,pz[1])],.0055,pull,10)
                        for q in (pz[0]+.02,pz[1]-.02): S.cyl((px,0,q),.0045,.028,pull,axis=(0,-1,0),seg=8)
            elif ty=='D':
                n=ex or 3; hh=(zhi-zlo)/n
                for k in range(n):
                    za,zc=zlo+k*hh+(gap if k else 0),zlo+(k+1)*hh-(gap if k<n-1 else 0)
                    with S.node(f'{name}_{i}_{k}',((a+b)/2,0,za),t='drawer',dist=min(.42,d*.72),label='Drawer'):
                        S.box((a,0,za),(b,.02,zc),mat,bev=.0015,sub=.3); hi=min(zc-za-.04,.16)
                        S.box((a+.015,.02,za+.012),(b-.015,d-.05,za+.022),inside,bev=.0005); S.box((a+.015,.02,za+.02),(a+.027,d-.05,za+hi),inside,bev=.001); S.box((b-.027,.02,za+.02),(b-.015,d-.05,za+hi),inside,bev=.001); S.box((a+.027,d-.062,za+.02),(b-.027,d-.05,za+hi),inside,bev=.001)
                        if pull:
                            pz=zc-.045 if hh>.12 else (za+zc)/2; L=min(.24,mw*.45); c=(a+b)/2; S.tube([(c-L/2,-.028,pz),(c+L/2,-.028,pz)],.0055,pull,10)
                            for q in (c-L/2+.02,c+L/2-.02): S.cyl((q,0,pz),.0045,.028,pull,axis=(0,-1,0),seg=8)
                    hooks[(i,k)]=(S._node,a+.03,b-.03,za+.022)
            elif ty=='X': S.box((a,0,zlo),(b,.02,zhi),mat,bev=.0015,**V)
            cx+=mw
    return hooks
def in_node(S,name):
    """re-enter an existing node (put contents into a drawer)"""
    i=next(k for k,n in enumerate(S.nodes) if n['name']==name)
    class C:
        def __enter__(c): c.p=S._node; S._node=i
        def __exit__(c,*a): S._node=c.p
    return C()
_bk=[0]
def book(S,x,y,z,t,d,h,rz=0,lie=False,**fl):
    """book with spine facing -y (standing) ; t thickness along x"""
    k=_bk[0]=(_bk[0]*5+7)%64; u0,v0=(k%16)/16,(k//16)/4; m='books'; P=[];N=[];UV=[];T=[]
    def quad(p,n,uv,m=None): i=len(P); P.extend(p); N.extend([n]*4); UV.extend(uv); T.extend([(i,i+1,i+2),(i,i+2,i+3)])
    f=lambda a,b:(u0+a/16,v0+b/4); e=.004; r=.0012
    with S.at(x,y,z,rz,R3=None if not lie else rotz(rz)@np.array([[0,0,1.],[1,0,0],[0,1,0]])):
        quad([(r,0,0),(t-r,0,0),(t-r,0,h),(r,0,h)],(0,-1,0),[f(.03,.985),f(.97,.985),f(.97,.015),f(.03,.015)])
        q=[f(.03,.93),f(.035,.93),f(.035,.90),f(.03,.90)]
        quad([(0,d,0),(0,r,0),(0,r,h),(0,d,h)],(-1,0,0),q); quad([(t,r,0),(t,d,0),(t,d,h),(t,r,h)],(1,0,0),q)
        quad([(.0025,d,0),(.0025,d,h),(.0025,.004,h),(.0025,.004,0)],(1,0,0),q); quad([(t-.0025,.004,0),(t-.0025,.004,h),(t-.0025,d,h),(t-.0025,d,0)],(-1,0,0),q)
        quad([(0,0,h),(.0025,0,h),(.0025,d,h),(0,d,h)],(0,0,1),q); quad([(t-.0025,0,h),(t,0,h),(t,d,h),(t-.0025,d,h)],(0,0,1),q)
        S.add(Part(P,N,UV,T,m),**fl); S.box((.0025,.003,e),(t-.0025,d-e,h-e),'paper',bev=.0005,skip='yz',**fl)
def books(S,x0,x1,y,z,hmax=.28,dmax=.2,fill=1.0,**fl):
    x=x0; g=0
    while x<x0+(x1-x0)*fill-.05:
        t=R(.014,.046); h=min(hmax,R(.17,.27)); d=min(dmax,h*R(.64,.76)); book(S,x,y+R(0,.012),z,t,d,h,**fl); x+=t+.0008
        if R(0,1)<.06: x+=R(.01,.05)
def stack(S,x,y,z,n=3,**fl):
    for k in range(n): t=R(.018,.035); d=R(.16,.20)-k*.012; h=d*1.36; a=R(-14,14); 
    zz=z
    for k in range(n):
        t=R(.016,.034); d=.21-k*.02; h=d*1.32; a=R(-12,12); c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); book(S,x-(d*c-h*s)/2*0-h/2*0-d/2,y-h/2,zz,t,h,d,rz=a,lie=True,**fl) if False else None
        with S.at(x,y,zz,a):
            q=_bk[0]=(_bk[0]*5+7)%64; u0,v0=(q%16)/16,(q//16)/4; f=lambda a_,b_:(u0+a_/16,v0+b_/4); P=[(-h/2,-d/2,.0),(h/2,-d/2,.0),(h/2,-d/2,t),(-h/2,-d/2,t)]; S.add(Part(P,[(0,-1,0)]*4,[f(.03,.985),f(.03,.015),f(.97,.015),f(.97,.985)],[(0,1,2),(0,2,3)],'books'),**fl)
            for zc,nz in ((t,1),(0,-1)):
                z2=zc-.0025*nz; A=[(-h/2,-d/2,zc),(h/2,-d/2,zc),(h/2,d/2,zc),(-h/2,d/2,zc)]; uv=[f(.03,.93),f(.04,.93),f(.04,.9),f(.03,.9)]; S.add(Part(A,[(0,0,nz)]*4,uv,[(0,1,2),(0,2,3)] if nz>0 else [(0,2,1),(0,3,2)],'books'),**fl)
                A=[(-h/2,d/2,zc),(h/2,d/2,zc),(h/2,d/2,z2),(-h/2,d/2,z2)]; S.add(Part(A,[(0,1,0)]*4,uv,[(0,1,2),(0,2,3),(0,2,1),(0,3,2)],'books'),**fl)
            S.box((-h/2+.004,-d/2+.002,.0025),(h/2-.004,d/2-.004,t-.0025),'paper',bev=.0004,skip='yzZ',**fl)
        zz+=t+.0004
    return zz
def picture(S,x,y,z,rz,w,h,mat,frame='black_wood',mount=.0,crooked=0,depth=.03):
    """framed art, local -y faces the viewer, centre at x,y,z"""
    with S.at(x,y,z,R3=rotz(rz)@roty(crooked)):
        f=.018; 
        for a,b in (((-w/2-f,-depth,-h/2-f),(-w/2,0,h/2+f)),((w/2,-depth,-h/2-f),(w/2+f,0,h/2+f)),((-w/2,-depth,h/2),(w/2,0,h/2+f)),((-w/2,-depth,-h/2-f),(w/2,0,-h/2))): S.box(a,b,frame,bev=.0015,lm='v')
        if mount: S.box((-w/2,-.012,-h/2),(w/2,-.008,h/2),'paper',bev=0,lm='v')
        a,b=w/2-mount,h/2-mount; n=6; U,V=np.meshgrid(np.linspace(0,1,n),np.linspace(0,1,n)); P=np.stack([-a+U*2*a,np.full_like(U,-.014),-b+V*2*b],-1).reshape(-1,3); q=(np.arange(n-1)[:,None]*n+np.arange(n-1)).ravel()
        S.add(Part(P,np.tile([0,-1.,0],(n*n,1)),np.c_[U.ravel(),1-V.ravel()],np.r_[np.c_[q,q+1,q+n+1],np.c_[q,q+n+1,q+n]],mat))
def curtain(S,name,x0,x1,y,mat,z0=.015,z1=2.86,folds=None,amp=.045,axis=0,ia=True,open_to='L',seed=1):
    """hung fabric between x0..x1 at y. pivot on the stacking side so the runtime can gather it"""
    w=x1-x0; folds=folds or max(3,int(w/.11)); g=np.random.default_rng(seed); ph=g.uniform(0,6.28,6); nu,nv=folds*10+1,26
    def f(U,V):
        U2=U+.012*np.sin(U*9+ph[0]); a=amp*(1-.35*V)*(1+.35*np.sin(U*11+ph[1])); c=np.sin(U2*folds*2*np.pi+.5*np.sin(V*2.2+U*7+ph[2])*(1-V)); s=np.sin(U2*folds*4*np.pi+ph[3])*.22
        X=x0+U*w+ .012*np.cos(U2*folds*2*np.pi)*(1-V); return X,y+a*(c+s*(1-V)),z0+V*(z1-z0)+.006*np.sin(U*folds*6.28)*(V<.01)
    px=x0 if open_to=='L' else x1
    if ia:
        with S.node(name,(px,y,0),t='curtain',label='Curtain'): S.surf(f,nu,nv,mat,(w*1.9,z1-z0))
    else: S.surf(f,nu,nv,mat,(w*1.9,z1-z0))
def mug(S,x,y,z,mat='ceramic',r=.041,h=.09,rz=0,liquid='coffee',**fl):
    with S.at(x,y,z,rz):
        S.lathe([(0,.0),(r*.72,0),(r*.8,.004),(r*.97,.02),(r,.045),(r,h),(r-.0016,h+.0015),(r-.004,h),(r-.004,.03),(r*.7,.009),(0,.008)],(0,0,0),mat,28,**fl)
        S.tube([(r-.002,0,h*.8),(r+.02,0,h*.82),(r+.031,0,h*.55),(r+.018,0,h*.26),(r-.002,0,h*.24)],[.0055,.0048,.0045,.0048,.0055],mat,8,smooth=4,**fl)
        if liquid: S.lathe([(r-.0045,h*.72),(0,h*.72)],(0,0,0),liquid,24,**fl)
def glass(S,x,y,z,kind='tumbler',fill=0,**fl):
    pr={'tumbler':[(0,0),(.031,0),(.034,.003),(.037,.11),(.0363,.1105),(.0355,.11),(.0325,.012),(0,.010)],
        'wine':[(0,0),(.034,0),(.034,.0015),(.006,.006),(.0042,.015),(.0042,.08),(.008,.092),(.03,.112),(.041,.14),(.041,.165),(.033,.215),(.0324,.2153),(.0318,.215),(.0397,.165),(.0397,.14),(.029,.1135),(0,.097)]}[kind]
    S.lathe(pr,(x,y,z),'glassware',32,**fl)
    if fill:
        if kind=='wine': S.lathe([(0,.0975),(.0285,.114),(.0393,.14),(.0393,.14+fill),(0,.14+fill)],(x,y,z),'wine',28,**fl)
        else: S.lathe([(0,.0105),(.0322,.0125),(.0322+.003*fill/.1,.012+fill),(0,.012+fill)],(x,y,z),'water_still',28,**fl)
def plate(S,x,y,z,r=.135,mat='ceramic',**fl): S.lathe([(0,.002),(r*.55,.002),(r*.62,0),(r*.66,.003),(r,.018),(r,.0205),(r-.003,.021),(r*.66,.0075),(0,.0065)],(x,y,z),mat,36,**fl)
def bowl(S,x,y,z,r=.08,h=.06,mat='ceramic',**fl): S.lathe([(0,.0),(r*.45,0),(r*.47,.004),(r*.8,h*.4),(r,h),(r-.002,h+.001),(r-.005,h),(r*.77,h*.45),(r*.4,.011),(0,.009)],(x,y,z),mat,36,**fl)
def rug(S,x0,y0,x1,y1,mat,z=.0,t=.014): 
    S.box((x0,y0,z+.0005),(x1,y1,z+t),mat,bev=.005,skip='',lm='a',uvo=(0,0),shell=1)
def hanger(S,x,y,z,mat,w=.44,L=.75,thick=.05,rz=0,seed=0,sleeve=.5,stick='hanger'):
    """garment hanging from a rail at z; garment plane is local xz"""
    g=np.random.default_rng(seed); ph=g.uniform(0,6.28,8); n=5+int(g.integers(4))
    with S.at(x,y,z,rz):
        S.tube([(0,0,-.055),(0,0,-.012),(.016,0,.004),(.004,0,.02),(-.016,0,.006)],.0016,'steel',6,smooth=4); S.tube([(-w/2+.03,0,-.125),(-.03,0,-.062),(0,0,-.052),(.03,0,-.062),(w/2-.03,0,-.125)],[.006,.0085,.009,.0085,.006],stick,8,smooth=3)
        def f(U,V):
            a=U*2*np.pi; v=1-V; sh=np.clip(v/.16,0,1); half=(w/2)*(.30+.70*np.sqrt(sh))*(1+.10*v*(g.random()*.5+.5)); flare=np.clip((v-.12)/.88,0,1)
            X=np.sign(np.cos(a))*np.abs(np.cos(a))**.55*half; Y=np.sign(np.sin(a))*np.abs(np.sin(a))**.8*thick*(.22+.45*sh)
            Y=Y+flare*.020*np.sin(X/w*n*2*np.pi+ph[0]+v*1.4)+flare*.009*np.sin(X/w*n*4.7*np.pi+ph[1]); return X+.006*np.sin(v*9+ph[2]),Y,-.052-v*L-.075*np.abs(X/(w/2))**1.3*(1-.6*flare)+.012*np.sin(a*2+ph[3])*flare
        S.surf(f,41,13,mat,(w*2.2,L))
        if sleeve:
            for sg in (-1,1): S.tube([(sg*(w/2-.03),0,-.135),(sg*(w/2+.012),.006,-.2),(sg*(w/2+.02),.012,-.36),(sg*(w/2+.005),.02,-.135-sleeve)],[.05,.052,.045,.036],mat,10,smooth=3,cap=False,uvs=1)
def shoe(S,x,y,z,rz=0,mat='leather_t',sole='rubber_w',L=.28,**fl):
    """sneaker/loafer, toe toward local -y"""
    with S.at(x,y,z,rz):
        def prof(v): return .040*np.sin(np.clip(v,0,1)*np.pi)**.33*(1+.18*np.cos(v*np.pi*1.2+.6))
        def f(U,V):
            a=U*2*np.pi; w=prof(.012+V*.976); return w*np.cos(a)*1.0+.006*np.sin(V*3.1),(-.5+V)*L*-1*-1, .012+(.013*(1+np.sin(a)))
        def up(U,V):
            a=U*np.pi; w=prof(.02+V*.96)*.95; hh=.024+.052*np.clip((V-.28)/.45,0,1)**1.2-.012*np.clip((V-.8)/.2,0,1); hh=np.where(V<.28,.024+.030*np.sin(np.clip(V/.3,0,1)*np.pi/2)**.6*np.minimum(1,V*14),hh+.030*np.clip(1-(V-.28)/.45,0,1)); cut=np.where((V>.55),np.minimum(np.sin(a),.80),np.sin(a)); return w*np.cos(a)*(1-.12*np.sin(a)),(-.5+V)*L,.03+hh*cut
        S.surf(f,17,14,sole,(.2,.3),**fl); S.surf(up,13,18,mat,(.2,.3),flip=False,**fl)
        S.tube([(prof(np.array(v))*.9*sg*.62,(-.5+v)*L,.03+.076) for sg,vs in ((1,np.linspace(.60,.95,8)),(-1,np.linspace(.95,.60,8))) for v in vs],.0045,mat,5,**fl)
        for k in range(5): v=.36+k*.052; S.tube([(-.017,(-.5+v)*L,.082+k*.0045),(0,(-.5+v)*L-.004,.089+k*.0045),(.017,(-.5+v)*L,.082+k*.0045)],.0024,'rubber_w' if mat!='leather_t' else 'black',4,cap=False,**fl)
def faucet(S,name,x,y,z,rz=0,reach=.17,rise=.24,mat='brass',label='Tap',wall=False,low=False):
    """deck faucet: spout toward local -y"""
    with S.at(x,y,z,rz):
        if wall:
            S.cyl((0,0,0),.028,.008,mat,axis=(0,-1,0)); S.tube([(0,0,0),(0,-reach*.7,0),(0,-reach,-.012),(0,-reach,-.035)],.011,mat,14,smooth=4); hp=(.11,0,0); tip=(0,-reach,-.035)
            S.cyl((.11,0,0),.024,.008,mat,axis=(0,-1,0))
            with S.node(name,(.11,-.03,0),t='faucet',label=label,axis='y'): S.cyl((.11,-.008,0),.015,.035,mat,axis=(0,-1,0)); S.tube([(.11,-.036,0),(.11,-.036,.07)],.0045,mat,8)
        else:
            S.cyl((0,0,0),.024,.01,mat); S.tube([(0,0,.008),(0,0,rise*.55),(0,-.012,rise*.86),(0,-reach*.4,rise),(0,-reach*.82,rise*.93),(0,-reach,rise*.72)],.0115,mat,16,smooth=5); tip=(0,-reach,rise*.72); S.cyl((0,-reach,rise*.72-.006),.0128,.012,mat,seg=16)
            with S.node(name,(.026,0,.05),t='faucet',label=label,axis='x'): S.cyl((.01,0,.05),.0125,.026,mat,axis=(1,0,0)); S.tube([(.034,0,.05),(.04,-.004,.085),(.046,-.008,.115)],[.005,.0045,.0038],mat,8,smooth=2)
        S.mark('tap_'+name,tip); S.marks['tap_'+name]['z0']=float(z)
