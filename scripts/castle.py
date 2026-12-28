"""Procedural gothic hill-castle, metres. build(material_dict) -> list of objects, origin at the crag top centre."""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Matrix, Vector
class B:
    def __init__(s): s.v=[];s.f=[];s.m=[]
    def add(s,v,f,mat=0):
        o=len(s.v); s.v+=v; s.f+=[tuple(i+o for i in q) for q in f]; s.m+=[mat]*len(f)
    def box(s,cx,cy,z0,sx,sy,h,rot=0,mat=0,taper=1.):
        c,sn=math.cos(rot),math.sin(rot); v=[]
        for z,t in((z0,1),(z0+h,taper)):
            for a,b in((-1,-1),(1,-1),(1,1),(-1,1)):
                x,y=a*sx/2*t,b*sy/2*t; v.append((cx+x*c-y*sn,cy+x*sn+y*c,z))
        s.add(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
    def lathe(s,cx,cy,prof,n=24,mat=0,phase=0.):
        v=[(cx+r*math.cos(2*math.pi*k/n+phase),cy+r*math.sin(2*math.pi*k/n+phase),z) for r,z in prof for k in range(n)]; m=len(prof)
        f=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(m-1) for k in range(n)]
        f+=[tuple(range(n-1,-1,-1)),tuple(range((m-1)*n,m*n))]; s.add(v,f,mat)
    def merlons(s,cx,cy,r,z,n,w,h,d,mat=0):
        for k in range(n):
            a=2*math.pi*k/n; s.box(cx+r*math.cos(a),cy+r*math.sin(a),z,d,w,h,a,mat)
    def slit(s,cx,cy,r,a,z,w,h):       # dark recessed lancet window with stone surround
        for ww,hh,rr,mt in((w*1.9,h*1.25,r+.02,0),(w,h,r+.32,2)):
            s.box(cx+rr*math.cos(a),cy+rr*math.sin(a),z-(hh-h)/2,.5,ww,hh,a,mt)
        x=r+.32; s.lathe  # pointed head
        c,sn=math.cos(a),math.sin(a); p=lambda u,q,z_:(cx+(x+u)*c-q*sn,cy+(x+u)*sn+q*c,z_)
        s.add([p(-.25,-w/2,z+h),p(-.25,w/2,z+h),p(-.25,0,z+h+w*1.2),p(.25,-w/2,z+h),p(.25,w/2,z+h),p(.25,0,z+h+w*1.2)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],2)
def round_tower(b,x,y,z0,r,h,rng,top='crenel',butt=True,slits=True,n=28,spire=0):
    z1=z0+h; fl=max(1,int(h/16))
    pr=[(r*1.22,z0-60),(r*1.18,z0),(r*1.05,z0+h*.10)]
    for i in range(1,fl+1):
        z=z0+h*(.10+.78*i/fl); pr+=[(r*(1.05-.05*i/fl),z-.8),(r*(1.10-.05*i/fl),z-.5),(r*(1.10-.05*i/fl),z+.3),(r*(1.04-.05*i/fl),z+.6)]
    c=r*1.24; pr+=[(r,z1-r*.55),(c,z1-r*.12),(c,z1),(c*.92,z1),(c*.92,z1-1.2)]
    b.lathe(x,y,pr,n)
    k=max(12,int(c*2*math.pi/1.5)//2); b.merlons(x,y,c*.96,z1-.05,k,c*2*math.pi/k*.55,1.9,c*.10)
    k2=int(k*1.1)                                                             # corbels
    for i in range(k2):
        a=2*math.pi*i/k2; b.box(x+c*.96*math.cos(a),y+c*.96*math.sin(a),z1-r*.42,r*.26,c*2*math.pi/k2*.45,r*.34,a)
    if butt:
        m=8 if r>5 else 6
        for i in range(m):
            a=2*math.pi*(i+.35)/m; b.box(x+r*1.10*math.cos(a),y+r*1.10*math.sin(a),z0-30,r*.42,r*.26,30+h*.80,a,0,.72)
            b.box(x+r*1.12*math.cos(a),y+r*1.12*math.sin(a),z0+h*.80-.2,r*.24,r*.17,r*.75,a,0,.12)
    if slits:
        for i in range(fl):
            for j in range(rng.randint(3,6)):
                a=rng.uniform(0,2*math.pi); b.slit(x,y,r*1.02,a,z0+h*(.16+.72*i/fl)+rng.uniform(1,3),max(.7,r*.10),max(3,r*.45))
    if spire>0:
        q=r*.84; b.lathe(x,y,[(q,z1-1),(q,z1+r*.9),(q*1.14,z1+r*.95),(q*1.14,z1+r*1.1),(q*.72,z1+r*1.1+spire*.25),(q*.34,z1+r*1.1+spire*.64),(.16,z1+r*1.1+spire)],16,1)
        b.lathe(x,y,[(.10,z1+r*1.1+spire-1),(.05,z1+r*1.1+spire+r*.9)],6,2)
        for i in range(8):
            a=2*math.pi*i/8; b.slit(x,y,q*.98,a,z1+r*.12,r*.13,r*.42)
def pinnacle(b,x,y,z,w,h):
    b.box(x,y,z,w,w,h*.45,.2,0,.9); b.box(x,y,z+h*.45,w*1.25,w*1.25,w*.25,.2); b.lathe(x,y,[(w*.55,z+h*.45+w*.25),(w*.20,z+h*.78),(.05,z+h)],8,0)
def wall(b,p,q,z0,h,t,rng):
    d=Vector((q[0]-p[0],q[1]-p[1])); L=d.length; a=math.atan2(d.y,d.x); cx,cy=(p[0]+q[0])/2,(p[1]+q[1])/2
    b.box(cx,cy,z0-70,L,t,70+h,a); b.box(cx,cy,z0+h-1.6,L,t*1.35,1.6,a); n=max(2,int(L/2.7))
    nx,ny=-math.sin(a),math.cos(a)
    for i in range(n):
        u=(i+.5)/n; x,y=p[0]+d.x*u,p[1]+d.y*u
        for s in(-1,1): b.box(x+nx*s*t*.6,y+ny*s*t*.6,z0+h,1.45,.7,1.9,a)
    for i in range(int(L/11)):
        u=(i+.5)/int(L/11); x,y=p[0]+d.x*u,p[1]+d.y*u; b.box(x-nx*-0,y,z0-35,2.2,t*1.9,35+h*.72,a,0,.75)
def keep(b,x,y,z0,w,d,h,rot,rng):                                             # square gothic hall with corner turrets and steep roof
    b.box(x,y,z0-60,w,d,60+h,rot); c,s=math.cos(rot),math.sin(rot); P=lambda u,v:(x+u*c-v*s,y+u*s+v*c)
    for i in range(1,int(h/13)+1): b.box(x,y,z0+13*i,w*1.03,d*1.03,.8,rot)
    b.box(x,y,z0+h-.2,w*1.06,d*1.06,1.8,rot)
    for su in(-1,1):
        for sv in(-1,1):
            px,py=P(su*w/2,sv*d/2); round_tower(b,px,py,z0,w*.10+.6,h+rng.uniform(4,11),rng,butt=False,n=14,spire=rng.uniform(9,15))
    for side in range(4):
        ln=w if side%2==0 else d; dp=(d if side%2==0 else w)/2; a=rot+[-math.pi/2,0,math.pi/2,math.pi][side]; n=max(2,int(ln/5))
        for i in range(n):
            u=((i+.5)/n-.5)*ln*.8; ux,uy=(u,0) if side%2==0 else (0,u); px,py=P(ux,uy)
            for fl in range(int(h/13)): b.slit(px,py,dp,a,z0+3+13*fl,1.3,6.2)
            pu=((i)/n-.5)*ln*.8; ux,uy=(pu,0) if side%2==0 else (0,pu); px,py=P(ux+(0 if side%2==0 else math.copysign(0,1)),uy)
            b.box(px+dp*math.cos(a),py+dp*math.sin(a),z0-20,2.4,1.1,20+h*.93,a,0,.7); pinnacle(b,px+(dp+.3)*math.cos(a),py+(dp+.3)*math.sin(a),z0+h*.92,1.0,8)
    rh=w*.95; v=[(*P(-w/2,-d/2),z0+h+1.5),(*P(w/2,-d/2),z0+h+1.5),(*P(w/2,d/2),z0+h+1.5),(*P(-w/2,d/2),z0+h+1.5),(*P(0,-d/2*.7),z0+h+rh),(*P(0,d/2*.7),z0+h+rh)]
    b.add(v,[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5),(3,2,1,0)],1)
def build():
    """layout follows the reference silhouette (x = left/right in frame, 1 px of the reference = 1.31 m at the castle)"""
    rng=random.Random(7); b=B()
    # px in reference -> metres; castle centre px=91, crest z measured from horizon
    X=lambda px:(px-91)*1.31; Z=lambda py:(262-py)*1.31
    # central cluster: twin needle towers, the main spire, big drum
    round_tower(b,X(80.5),6,-22,5.6,Z(209)+22,rng,spire=0,n=22); pinnacle(b,X(80.5),6,Z(209),1.6,9)
    round_tower(b,X(91.5),0,-22,8.6,Z(208)+22,rng,n=30,spire=0)
    round_tower(b,X(92),0,Z(210),4.6,20,rng,butt=False,n=18,spire=17)
    round_tower(b,X(87),12,-22,5.0,Z(213)+22,rng,n=18,spire=8)
    round_tower(b,X(76),-7,-22,5.0,Z(241)+22,rng,n=20); pinnacle(b,X(73.5),-7,Z(241),1.1,14)
    round_tower(b,X(107),-14,-26,11.0,Z(240)+26,rng,n=34); round_tower(b,X(108),-12,Z(241),4.4,11,rng,butt=False,n=16,spire=7)
    keep(b,X(98),16,-22,26,30,Z(238)+22-8,.12,rng); keep(b,X(84),22,-22,20,24,Z(232)+20,-.1,rng)
    round_tower(b,X(97),-13,-24,4.6,Z(226)+24,rng,n=18,spire=6)
    round_tower(b,X(66),-4,-20,5.4,Z(254)+20,rng,n=20,spire=9); round_tower(b,X(62),8,-20,3.4,Z(258)+20,rng,n=14,spire=5)
    # right-hand great tower with its horned crown
    round_tower(b,X(136),2,-30,9.8,Z(239)+30,rng,n=32)
    for px,h in((131.8,15),(137.5,9),(141.,6)): pinnacle(b,X(px),2+rng.uniform(-4,4),Z(239),1.5,h)
    round_tower(b,X(122),-8,-28,4.2,Z(262)+28,rng,n=16,spire=9); round_tower(b,X(127),-14,-28,5.,Z(266)+28,rng,n=18)
    round_tower(b,X(143),-10,-34,5.4,Z(270)+34,rng,n=18); keep(b,X(131),14,-30,20,26,Z(262)+30,.05,rng)
    # outer towers
    round_tower(b,X(155.5),-6,-58,5.8,Z(267)+58,rng,n=22); pinnacle(b,X(155.8),-6,Z(267),1.0,15)
    round_tower(b,X(149),4,-50,3.6,Z(287)+50,rng,n=14)
    round_tower(b,X(29),4,-26,8.4,Z(256)+26,rng,n=26); round_tower(b,X(34),12,-24,4.,Z(251)+24,rng,n=16,spire=6)
    round_tower(b,X(47),2,-20,2.4,Z(270)+20,rng,butt=False,n=12,spire=12)
    # curtain walls
    pts=[(X(29),0,-22,18),(X(47),-6,-20,17),(X(62),-10,-20,18),(X(76),-16,-22,22),(X(97),-24,-24,22),(X(118),-22,-28,24),(X(134),-18,-34,28),(X(155),-8,-52,26)]
    for p,q in zip(pts,pts[1:]): wall(b,p[:2],q[:2],(p[2]+q[2])/2,(p[3]+q[3])/2-6,3.6,rng)
    back=[(X(29),8),(X(50),44),(X(90),56),(X(130),44),(X(155),-2)]
    for p,q in zip(back,back[1:]): wall(b,p,q,-30,24,3.6,rng)
    for p in pts[1:-1]: round_tower(b,p[0],p[1],p[2],3.9,p[3]+3,rng,butt=False,n=16)
    for i in range(46):                                                       # tightly packed roofs and gables inside the walls
        x=rng.uniform(X(36),X(148)); y=rng.uniform(-10,36); w=rng.uniform(5,10); h=rng.uniform(8,24) if 60<x/1.31+91<120 else rng.uniform(5,14); r=rng.uniform(-.3,.3); z=-24
        b.box(x,y,z-30,w,w*1.4,30+h,r); c,s=math.cos(r),math.sin(r); P=lambda u,v:(x+u*c-v*s,y+u*s+v*c)
        b.add([(*P(-w*.56,-w*.76),z+h),(*P(w*.56,-w*.76),z+h),(*P(w*.56,w*.76),z+h),(*P(-w*.56,w*.76),z+h),(*P(0,-w*.76),z+h+w*.9),(*P(0,w*.76),z+h+w*.9)],[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5),(3,2,1,0)],1)
        if rng.random()<.5: b.box(*P(w*.3,rng.uniform(-3,3)),z+h,1.2,1.2,w*.9+2,r)
    m=bpy.data.meshes.new('Castle'); m.from_pydata(b.v,[],b.f); m.polygons.foreach_set('material_index',b.m); m.update()
    o=bpy.data.objects.new('Castle',m); return o
if __name__=='__main__':
    import sys; bpy.ops.wm.read_factory_settings(use_empty=True); o=build(); m=o.data; m.calc_loop_triangles()
    V=np.array([v.co for v in m.vertices]); F=np.array([t.vertices[:] for t in m.loop_triangles]); print('castle',len(V),len(F),V.min(0),V.max(0)); V[:,2]=np.maximum(V[:,2],-75); np.savez(sys.argv[1],V=V,F=F)
