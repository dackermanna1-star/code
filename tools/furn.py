"""Furniture shared by the other interiors (same construction as the apartment pieces, scene passed in)."""
from kit import *
def top(S,mid,room=None):
    return float(np.vstack([p.P for p in S.parts if p.mat.startswith(f'm:{mid}') and (room is None or p.room==room)])[:,2].max())
def tlamp(S,n,x,y,z,target,W=11,h=.42,shade='lampshade'):
    with S.node(n,(x,y,z),t='lamp',label='Lamp',target=target):
        S.lathe([(0,0),(.065,0),(.07,.008),(.05,.02),(.075,.09),(.085,.14),(.06,.20),(.018,.235),(.012,.25),(.012,h-.13)],(x,y,z),'ceramic_g',36); S.lathe([(.15,h-.20),(.115,h),(.1135,h),(.1485,h-.20)],(x,y,z),shade,40); S.lathe([(0,h-.14),(.022,h-.12),(.028,h-.09),(.018,h-.06),(0,h-.055)],(x,y,z),'bulb',16)
    S.light('POINT',(x,y,z+h-.09),W,(1,.70,.42),size=.04)
def bed(S,x,y,rz,w,sheet='sheet',duvet='duvet_w',duv='duvet',pillow='sheet',pillow2='cush_green',head='oak',dz=0,frame=True):
    with S.at(x,y,0,rz):
        if frame: S.box((-.02,-w/2-.05,.12),(2.08,w/2+.05,.27),head,bev=.008); [S.box((a,b,0),(a+.05,b+.05,.12),'black_wood',lm='v') for a in (.1,1.9) for b in (-w/2+.05,w/2-.10)]
        S.pillow(2.04,w,.32,sheet,(1.02,0,.26 if dz==0 else .24),flat=1,pw=14,wr=.003,n=34); cloth(S,duv,duvet,0,0,.025+dz,0,.028); S.col((-.02,-w/2-.05,0),(2.08,w/2+.05,.60))
        P=[(-.45*w/1.8,.30,8,0),(.45*w/1.8,.30,-6,1),(-.40*w/1.8,.42,-10,2),(.42*w/1.8,.44,7,3)] if w>1.6 else [(-.3,.30,8,0),(.32,.31,-9,1)]
        for (yy,xx,r,k) in P:
            with S.at(xx-.05,yy,.60+dz+(.07 if k>1 else 0),R3=rotz(90+r)@rotx(24 if k<2 else 44)): S.pillow(.70 if k<2 else .52,.46,.19,pillow if k<2 else pillow2,(0,0,-.03),wr=.018,seed=70+k,n=34)
def toilet(S,x,y,rz,name='toilet_lid'):
    with S.at(x,y,0,rz):
        pr=[(.62,.0),(.66,.05),(.70,.16),(.88,.30),(1,.385),(1,.40),(.97,.408),(.78,.405),(.70,.37),(.45,.25),(.15,.20),(0,.195)]
        def f(U,V): i=V*(len(pr)-1); r=np.interp(i,range(len(pr)),[p[0] for p in pr]); z=np.interp(i,range(len(pr)),[p[1] for p in pr]); t=U*2*np.pi; return .185*np.cos(t)*r,-.33+.26*np.sin(t)*r,z
        S.surf(f,49,24,'ceramic',(1.2,.7)); S.box((-.18,-.13,0),(.18,-.0,.41),'ceramic',bev=.03,lm='v',sub=.1); S.box((-.19,-.17,.41),(.19,-.0,.80),'ceramic',bev=.02,lm='v',sub=.15)
        with S.node(name,(0,-.18,.415),t='door',axis='x',ang=-82,label='Lid',snd='lid'): S.poly([(.19*math.cos(a),-.33+.27*math.sin(a)) if math.sin(a)<.55 else (.19*math.cos(a),-.33+.27*.55) for a in np.linspace(0,2*np.pi,44,endpoint=False)],.41,.432,'ceramic',bev=.006)
        S.col((-.19,-.6,0),(.19,0,.43))
def jamb(S,x0,x1,z0,z1,y,s,mat='wall',t=.3,sill='stone_sill'):
    a,b=sorted((y,y+s*t)); V=dict(bev=0,lm='v'); S.box((x0-.02,a,z0-.02),(x0,b,z1+.02),mat,**V); S.box((x1,a,z0-.02),(x1+.02,b,z1+.02),mat,**V); S.box((x0,a,z1),(x1,b,z1+.02),mat,**V); S.box((x0,a,z0-.02),(x1,b,z0),sill,bev=.001,lm='v')
def casement(S,x0,x1,z0,z1,y,xs=(),zs=(),fr='trim',d=.07,w=.05):
    """wooden window with glazing bars in the plane y (centre)"""
    V=dict(lm='v'); S.box((x0,y-d/2,z0),(x1,y+d/2,z0+w),fr,**V); S.box((x0,y-d/2,z1-w),(x1,y+d/2,z1),fr,**V)
    for q in (x0,x1-w): S.box((q,y-d/2,z0+w),(q+w,y+d/2,z1-w),fr,**V)
    for q in xs: S.box((q-.02,y-d/2+.01,z0+w),(q+.02,y+d/2-.01,z1-w),fr,**V)
    for q in zs: S.box((x0+w,y-d/2+.012,q-.014),(x1-w,y+d/2-.012,q+.014),fr,**V)
    S.box((x0+w,y-.003,z0+w),(x1-w,y+.003,z1-w),'glass',bev=0,lm='v',norays=1)
def planter(S,x,y,r=.24,h=.42,mat='planter',z=0):
    S.lathe([(0,0),(r*.72,0),(r*.78,.01),(r,h-.02),(r,h),(r-.018,h),(r-.03,h-.05),(0,h-.05)],(x,y,z),mat,40,col=True); S.lathe([(r-.026,h-.048),(r*.5,h-.040),(0,h-.036)],(x,y,z),'soil',26)
def rosette(S,x,y,z,r=.35,mat='ceiling'): S.lathe([(r,0),(r,-.012),(r*.93,-.02),(r*.86,-.012),(r*.7,-.014),(r*.62,-.03),(r*.5,-.032),(r*.4,-.02),(0,-.022)],(x,y,z),mat,56)
def crown(S,x0,x1,y0,y1,h,mat='ceiling',s=.09):
    pr=[(0,0),(s,0),(s,.012),(s*.75,.022),(s*.55,.05),(s*.2,.075),(.012,s-.01),(.012,s),(0,s)]
    for a,b,n in (((x0,y0),(x1,y0),(0,1)),((x1,y0),(x1,y1),(-1,0)),((x1,y1),(x0,y1),(0,-1)),((x0,y1),(x0,y0),(1,0))):
        a,b,n=np.array(a,'f8'),np.array(b,'f8'),np.array(n,'f8'); L=np.linalg.norm(b-a); m=max(2,int(L/.8)); P=[]
        def f(U,V,a=a,b=b,n=n):
            i=V*(len(pr)-1); u=np.interp(i,range(len(pr)),[p[0] for p in pr]); w=np.interp(i,range(len(pr)),[p[1] for p in pr]); return a[0]+(b[0]-a[0])*U+n[0]*u,a[1]+(b[1]-a[1])*U+n[1]*u,h-w
        S.surf(f,m,17,mat,(L,.3),flip=True)
