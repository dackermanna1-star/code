from lib import *
def upd(): bpy.context.view_layer.update()
def rot(rig,b,axis,deg):
    pb=rig.pose.bones[b]; h=pb.matrix.translation.copy()
    R=Matrix.Rotation(math.radians(deg),4,Vector(axis)); pb.matrix=Matrix.Translation(h)@R@Matrix.Translation(-h)@pb.matrix; upd()
def bdir(rig,b,c=None):
    pb=rig.pose.bones[b]; t=(rig.pose.bones[c].tail if c else pb.tail); return (t-pb.head).normalized()
def aim(rig,b,d,c=None):
    cur=bdir(rig,b,c); q=cur.rotation_difference(Vector(d).normalized()); pb=rig.pose.bones[b]; h=pb.matrix.translation.copy()
    pb.matrix=Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@pb.matrix; upd()
def lerp(a,b,t): return a+(b-a)*t
def ang(out,fwd,s): # direction for an arm: degrees outward from vertical, forward
    o=math.radians(out); f=math.radians(fwd); return Vector((s*math.sin(o)*math.cos(f),-math.sin(f),-math.cos(o)*math.cos(f)))
def pose(rig,t=1.0,head=True):
    for pb in rig.pose.bones: pb.matrix_basis=Matrix()
    upd()
    # legs together, small natural asymmetry
    for s,S_ in ((1,'L'),(-1,'R')):
        aim(rig,'upperleg01.'+S_,(s*-.018,-.01,-1),'upperleg02.'+S_)
        aim(rig,'lowerleg01.'+S_,(s*.022,.035,-1),'lowerleg02.'+S_)
        aim(rig,'foot.'+S_,(s*.16,-1,-.42 if False else -.36))
    # arms: t=0 hanging like the scanned jacket, t=1 final
    A={'L':dict(up=(lerp(9,19,t),lerp(0,4,t)),lo=(lerp(5,28,t),lerp(8,14,t)),ha=(24,20),cl=0),
       'R':dict(up=(lerp(9,18,t),lerp(0,4,t)),lo=(lerp(5,31,t),lerp(8,14,t)),ha=(30,24),cl=0)}
    for S_,s in (('L',1),('R',-1)):
        a=A[S_]
        rot(rig,'clavicle.'+S_,(0,1,0),s*lerp(2,1,t))
        aim(rig,'upperarm01.'+S_,ang(*a['up'],s),'upperarm02.'+S_)
        # external rotation spread down the arm so palms face camera
        tw=lerp(0,1,t)
        ax=bdir(rig,'upperarm01.'+S_,'upperarm02.'+S_); rot(rig,'upperarm01.'+S_,ax,-s*30*tw); rot(rig,'upperarm02.'+S_,ax,-s*16*tw)
        aim(rig,'lowerarm01.'+S_,ang(*a['lo'],s),'lowerarm02.'+S_)
        ax=bdir(rig,'lowerarm01.'+S_,'lowerarm02.'+S_)
        rot(rig,'lowerarm01.'+S_,ax,-s*24*tw); rot(rig,'lowerarm02.'+S_,ax,-s*40*tw); rot(rig,'wrist.'+S_,ax,-s*24*tw)
        if t>.5:
            hd=ang(*a['ha'],s); 
            pb=rig.pose.bones['wrist.'+S_]; cur=(rig.pose.bones['finger3-1.'+S_].head-pb.head).normalized()
            q=cur.rotation_difference(hd); q=Quaternion().slerp(q,(t-.5)*2); h=pb.head.copy(); pb.matrix=Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@pb.matrix; upd()
            hand(rig,S_,s)
    if head:
        X=(1,0,0)
        rot(rig,'spine02',X,-3); rot(rig,'spine01',X,-4)
        for b,d in (('neck01',5),('neck02',6),('neck03',7),('head',16)): rot(rig,b,X,-d)
        for b,d in (('neck02',-6),('neck03',-8),('head',-19)): rot(rig,b,(0,0,1),d)
        rot(rig,'head',(0,1,0),4)
HANDPOSE={'L':dict(sp=(-9,-3,3,10),cu=(8,10,13,17)),'R':dict(sp=(-6,-2,3,8),cu=(14,17,20,24))}
def hand(rig,S_,s):
    P=HANDPOSE[S_]; pb=rig.pose.bones
    w=pb['wrist.'+S_].head; f3=pb['finger3-1.'+S_].head; f2=pb['finger2-1.'+S_].head; f5=pb['finger5-1.'+S_].head
    fd=(f3-w).normalized(); across=(f2-f5).normalized(); n=fd.cross(across).normalized()
    if n.y>0: n=-n   # palm normal (towards camera)
    for i,k in enumerate((2,3,4,5)):
        cur=bdir(rig,f'finger{k}-1.{S_}'); a=math.radians(P['sp'][i]); c=math.radians(P['cu'][i])
        ac=(across-fd*across.dot(fd)).normalized()
        d=(fd*math.cos(a)-ac*math.sin(a)); base=(d*math.cos(c*.55)+n*math.sin(c*.55)); aim(rig,f'finger{k}-1.{S_}',base)
        aim(rig,f'finger{k}-2.{S_}',(d*math.cos(c*1.5)+n*math.sin(c*1.5))); aim(rig,f'finger{k}-3.{S_}',(d*math.cos(c*2.1)+n*math.sin(c*2.1)))
    ac=(across-fd*across.dot(fd)).normalized()
    aim(rig,'finger1-1.'+S_,ac*.80+fd*.55+n*.28); aim(rig,'finger1-2.'+S_,ac*.62+fd*.78+n*.12); aim(rig,'finger1-3.'+S_,ac*.55+fd*.84+n*.02)
