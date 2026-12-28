import sys; sys.path.insert(0,'/tmp/rainscene')
from lib import *
rng=np.random.default_rng(21)
class B:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.m=[];s.n=0
    def add(s,v,f,c,m): s.v.append(np.asarray(v,float).reshape(-1,3)); s.f+= [tuple(int(i)+s.n for i in q) for q in f]; s.c.append(np.broadcast_to(np.asarray(c,float),(len(s.v[-1]),3)).copy()); s.m+=[m]*len(f); s.n+=len(s.v[-1])
    def obj(s,name,mats,col):
        me=bpy.data.meshes.new(name); me.from_pydata(np.concatenate(s.v).tolist(),[],s.f); at=me.color_attributes.new('col','FLOAT_COLOR','POINT'); c=np.c_[np.concatenate(s.c),np.ones(s.n)]; at.data.foreach_set('color',c.astype(np.float32).ravel())
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set('material_index',s.m); me.polygons.foreach_set('use_smooth',[True]*len(s.f)); me.update(); o=bpy.data.objects.new(name,me); col.objects.link(o); return o
G=[np.array(c) for c in ((.036,.096,.019),(.058,.130,.026),(.024,.076,.022),(.096,.150,.040),(.044,.106,.040))]; DRY=np.array((.46,.36,.17)); 
def blade(b,p,az,L,w,lean,curl,c0,c1,seg=8,fold=.35,twist=0,m=0):
    t=np.linspace(0,1,seg+1); th=lean+curl*t**1.4; ds=L/seg; r=np.r_[0,np.cumsum(np.sin(th[:-1])*ds)]; z=np.r_[0,np.cumsum(np.cos(th[:-1])*ds)]; d=np.array([np.cos(az),np.sin(az),0]); s=np.array([-np.sin(az),np.cos(az),0])
    W=w*np.interp(t,[0,.12,.55,.85,1],[.55,1,.92,.5,.02]); nrm=np.stack([-np.cos(th)*d[0],-np.cos(th)*d[1],np.sin(th)],1); ctr=p+r[:,None]*d+z[:,None]*np.array([0,0,1.])
    a=az+twist*t; s=np.stack([-np.sin(a),np.cos(a),0*t],1); v=np.stack([ctr-s*W[:,None]/2+nrm*(W*fold)[:,None],ctr,ctr+s*W[:,None]/2+nrm*(W*fold)[:,None]],1).reshape(-1,3)
    f=[]; 
    for i in range(seg): 
        for k in range(2): f.append((3*i+k,3*i+k+1,3*i+k+4,3*i+k+3))
    c=np.repeat((c0*(1-t[:,None])+c1*t[:,None]),3,0); b.add(v,f,c,m); return ctr,th
def tube(b,pts,r,c,m=1,sd=5):
    pts=np.asarray(pts,float); n=len(pts); T=np.gradient(pts,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9; u=np.cross(T,[0.3,1,0.1]); u/=np.linalg.norm(u,axis=1,keepdims=True)+1e-9; w=np.cross(T,u); a=np.arange(sd)/sd*2*np.pi; r=np.broadcast_to(r,(n,)); v=(pts[:,None]+(u[:,None]*np.cos(a)[None,:,None]+w[:,None]*np.sin(a)[None,:,None])*r[:,None,None]).reshape(-1,3)
    b.add(v,[(i*sd+k,i*sd+(k+1)%sd,(i+1)*sd+(k+1)%sd,(i+1)*sd+k) for i in range(n-1) for k in range(sd)],c,m)
def ell(b,p,d,L,w,c,m=1): # small spindle (6 verts)
    d=np.asarray(d,float); d/=np.linalg.norm(d)+1e-9; u=np.cross(d,[.2,.3,1]); u/=np.linalg.norm(u)+1e-9; q=np.cross(d,u); v=[p-d*L/2]+[p+(u*np.cos(a)+q*np.sin(a))*w/2 for a in (0,1.57,3.14,4.71)]+[p+d*L/2]
    b.add(v,[(0,1,2),(0,2,3),(0,3,4),(0,4,1),(5,2,1),(5,3,2),(5,4,3),(5,1,4)],c,m)
def leafmat(name,trans=.36,rough=.36,coat=.45):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=t.nodes['Principled BSDF']; L=t.links.new; a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='col'; oi=t.nodes.new('ShaderNodeObjectInfo'); hs=t.nodes.new('ShaderNodeHueSaturation'); L(a.outputs['Color'],hs.inputs['Color'])
    for k,(lo,hi) in {'Hue':(.478,.520),'Value':(.58,1.45),'Saturation':(.80,1.08)}.items():
        mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=lo; mr.inputs[4].default_value=hi; 
        mu=t.nodes.new('ShaderNodeMath'); mu.operation='FRACT'; m2=t.nodes.new('ShaderNodeMath'); m2.operation='MULTIPLY'; m2.inputs[1].default_value={'Hue':1.,'Value':7.31,'Saturation':13.7}[k]; L(oi.outputs['Random'],m2.inputs[0]); L(m2.outputs[0],mu.inputs[0]); L(mu.outputs[0],mr.inputs[0]); L(mr.outputs[0],hs.inputs[k])
    L(hs.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rough; p.inputs['Coat Weight'].default_value=coat; p.inputs['Coat Roughness'].default_value=.12; p.inputs['Coat IOR'].default_value=1.33; p.inputs['Specular IOR Level'].default_value=.4
    if trans>0:
        tr=t.nodes.new('ShaderNodeBsdfTranslucent'); ga=t.nodes.new('ShaderNodeMix'); ga.data_type='RGBA'; ga.blend_type='MULTIPLY'; ga.inputs[0].default_value=1; ga.inputs[7].default_value=(1.5,1.7,.7,1); L(hs.outputs[0],ga.inputs[6]); L(ga.outputs[2],tr.inputs[0]); mx=t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=trans; L(p.outputs[0],mx.inputs[1]); L(tr.outputs[0],mx.inputs[2]); L(mx.outputs[0],t.nodes['Material Output'].inputs[0])
    return m
def build(root):
    LM,SM,FM=leafmat('GrassLeaf'),leafmat('Stem',.15,.5,.2),leafmat('Petal',.35,.55,.1); mats=[LM,SM,FM]; C={}
    def coll(n): c=bpy.data.collections.new(n); root.children.link(c); C[n]=c; return c
    def clump(b,n,R,Lr,wr,lean,curl,dry=.045):
        for _ in range(n):
            r=R*rng.random()**.6; a=rng.uniform(0,6.28); p=np.array([r*np.cos(a),r*np.sin(a),-.01]); az=a+rng.normal(0,.9); c=G[rng.integers(5)]*rng.uniform(.75,1.25); tip=c*1.15
            if rng.random()<dry: c=DRY*rng.uniform(.6,1); tip=c
            elif rng.random()<.14: tip=DRY*.8
            blade(b,p,az,rng.uniform(*Lr),rng.uniform(*wr),abs(rng.normal(*lean)),rng.uniform(*curl),c,tip,twist=rng.normal(0,.9),seg=8)
    c=coll('P_tall')
    for i in range(7): b=B(); clump(b,46,.10,(.32,.78),(.0032,.0062),(.12,.14),(.35,1.9)); b.obj(f'tall{i}',mats,c)
    c=coll('P_mid')
    for i in range(6): b=B(); clump(b,52,.09,(.14,.34),(.0028,.0050),(.22,.22),(.3,1.7)); b.obj(f'mid{i}',mats,c)
    c=coll('P_short')
    for i in range(6): b=B(); clump(b,44,.085,(.05,.15),(.0022,.0040),(.35,.3),(.2,1.5),.06); b.obj(f'short{i}',mats,c)
    c=coll('P_seed')
    for i in range(8):
        b=B()
        for _ in range(rng.integers(3,6)):
            H=rng.uniform(.55,.98); az=rng.uniform(0,6.28); lean=rng.uniform(.02,.22); t=np.linspace(0,1,12); th=lean+rng.uniform(.05,.55)*t**2.5; x=np.r_[0,np.cumsum(np.sin(th[:-1]))]*H/11; z=np.r_[0,np.cumsum(np.cos(th[:-1]))]*H/11; p0=rng.normal(0,.04,2); pts=np.stack([p0[0]+x*np.cos(az),p0[1]+x*np.sin(az),z],1); sc_=G[3]*.9*(1-t[:,None])+(DRY*.75)*t[:,None]; tube(b,pts,np.interp(t,[0,1],[.0013,.0006]),np.repeat(sc_,5,0),1)
            col_=[np.array((.50,.41,.24)),np.array((.30,.17,.105)),np.array((.36,.35,.17)),np.array((.60,.53,.36))][rng.integers(4)]; ty=rng.integers(2)
            if ty==0: # dense timothy/foxtail spike
                Ls=rng.uniform(.05,.10)
                for _ in range(130): q=rng.uniform(1-Ls/H,1); pp=np.array([np.interp(q,t,pts[:,k]) for k in range(3)]); a=rng.uniform(0,6.28); d=np.array([np.cos(a),np.sin(a),.9]); ell(b,pp+d*.0024,d,.0052,.0016,col_*rng.uniform(.7,1.3))
            else: # open panicle
                Ls=rng.uniform(.10,.17)
                for _ in range(20):
                    q=rng.uniform(1-Ls/H,1); pp=np.array([np.interp(q,t,pts[:,k]) for k in range(3)]); a=rng.uniform(0,6.28); d=np.array([np.cos(a),np.sin(a),rng.uniform(.3,1.4)]); d/=np.linalg.norm(d); l=.012+.040*(1-q)*H/Ls; tube(b,[pp,pp+d*l*.6,pp+d*l-np.array([0,0,l*.15])],.00025,col_*.8,1,3)
                    for k in range(5): ell(b,pp+d*l*rng.uniform(.45,1.05)+rng.normal(0,.0014,3),d+rng.normal(0,.4,3),.0062,.0019,col_*rng.uniform(.7,1.35))
        for _ in range(8): a=rng.uniform(0,6.28); blade(b,np.array([rng.normal(0,.03),rng.normal(0,.03),0]),a,rng.uniform(.25,.5),.004,rng.uniform(.1,.4),rng.uniform(.4,1.6),G[rng.integers(5)],G[3])
        b.obj(f'seed{i}',mats,c)
    c=coll('P_sorrel')
    for i in range(6):
        b=B()
        for _ in range(rng.integers(1,3)):
            H=rng.uniform(.55,1.0); az=rng.uniform(0,6.28); ln=rng.uniform(0,.16); p0=rng.normal(0,.03,2); stem=lambda q:np.array([p0[0]+np.cos(az)*ln*H*q**1.5,p0[1]+np.sin(az)*ln*H*q**1.5,H*q]); base=np.array([(.25,.085,.045),(.34,.15,.07),(.22,.16,.065),(.15,.08,.04)][rng.integers(4)]); ts=np.linspace(0,1,12); tube(b,[stem(q) for q in ts],np.interp(ts,[0,1],[.0026,.0010]),(.12,.085,.035),1,5)
            br=[(None,0)]+[(rng.uniform(.45,.8),rng.uniform(0,6.28)) for _ in range(rng.integers(3,7))]
            for q0,a in br:
                if q0 is None: path=[stem(q) for q in np.linspace(.55,1,16)]
                else: s0=stem(q0); l=rng.uniform(.09,.22)*(1.15-q0*.5); path=[s0+np.array([np.cos(a)*.38*l*k,np.sin(a)*.38*l*k,l*k*(1-.1*k)]) for k in np.linspace(0,1,9)]; tube(b,path,.0008,base*.8,1,4)
                for pp in path[1:]:
                    if rng.random()<.85:
                        for _ in range(9): d=rng.normal(0,1,3); d[2]-=.4; d/=np.linalg.norm(d); ell(b,pp+d*rng.uniform(.002,.0065)+np.array([0,0,rng.uniform(-.006,.006)]),d,rng.uniform(.0035,.006),rng.uniform(.0025,.0045),base*rng.uniform(.6,1.5),2)
            for _ in range(5): a=rng.uniform(0,6.28); q=rng.uniform(.02,.45); blade(b,stem(q),a,rng.uniform(.07,.17),rng.uniform(.012,.026),rng.uniform(.5,1.1),rng.uniform(.4,1.2),G[rng.integers(3)]*.9,G[1]*.9,seg=7,fold=.2)
        b.obj(f'sorrel{i}',mats,c)
    def clover_leaf(b,p,az,h,sz):
        tip=p+np.array([np.cos(az)*h*.35,np.sin(az)*h*.35,h]); tube(b,[p,p*.5+tip*.5+np.array([0,0,h*.08]),tip],.0008,G[1]*1.1,1,3); tilt=rng.normal(0,.25,2); g=np.array((.036,.098,.028))*rng.uniform(.75,1.3)
        for k in range(3):
            a=az+k*2.094+rng.normal(0,.1); d=np.array([np.cos(a),np.sin(a),0]); s=np.array([-np.sin(a),np.cos(a),0]); r=np.array([0,.16,.4,.68,.90,1.0,.955]); w=np.array([.02,.42,.78,.92,.70,.30,0]); up=.16*np.sin(r*2.6); v=[];cc=[]
            for q,ww,uu in zip(r,w,up):
                for sgn in (-1,0,1): v.append(tip+(d*q+s*sgn*ww*.5+np.array([0,0,uu+abs(sgn)*ww*.16]))*sz+np.array([0,0,(d*q*sz)@np.r_[tilt,0]])); cc.append(g*(2.0 if (.33<q<.60 and sgn==0) or (.5<q<.8 and sgn!=0 and False) else 1.0))
            b.add(v,[(3*i+j,3*i+j+1,3*i+j+4,3*i+j+3) for i in range(6) for j in range(2)],np.array(cc),0)
    def head(b,p,R,c0,c1,n=95,d_=np.array([0,0,1.])):
        for k in range(n):
            z=1-1.75*(k+.5)/n; a=k*2.39996; q=np.array([np.sqrt(max(0,1-z*z))*np.cos(a),np.sqrt(max(0,1-z*z))*np.sin(a),z]); dd=q*np.array([1,1,.9])+np.array([0,0,.55]); c=c0*(.5-.5*z)+c1*(.5+.5*z); ell(b,p+q*R*.66,dd,R*.95,R*.24,c*rng.uniform(.8,1.15),2)
    c=coll('P_clover')
    for i in range(6):
        b=B()
        for _ in range(34): r=.11*rng.random()**.5; a=rng.uniform(0,6.28); clover_leaf(b,np.array([r*np.cos(a),r*np.sin(a),-.01]),rng.uniform(0,6.28),rng.uniform(.045,.15),rng.uniform(.012,.020))
        b.obj(f'clover{i}',mats,c)
    c=coll('P_cflower')
    PAL=[((.50,.33,.27),(.80,.72,.62)),((.36,.17,.11),(.66,.42,.36)),((.50,.24,.27),(.74,.52,.52)),((.24,.12,.065),(.44,.27,.17)),((.34,.16,.10),(.58,.38,.27)),((.62,.52,.42),(.84,.80,.72))]
    for i,(a0,a1) in enumerate(PAL):
        b=B()
        for _ in range(2 if i%2 else 3):
            p0=np.r_[rng.normal(0,.05,2),0]; h=rng.uniform(.12,.27); az=rng.uniform(0,6.28); q=[p0,p0+np.array([np.cos(az)*.02,np.sin(az)*.02,h*.55]),p0+np.array([np.cos(az)*.05,np.sin(az)*.05,h])]; tube(b,q,.0011,G[1]*1.2,1,4); head(b,q[-1]+np.array([0,0,.006]),rng.uniform(.0075,.0112),np.array(a0),np.array(a1))
            clover_leaf(b,p0,rng.uniform(0,6.28),h*.55,.017)
        b.obj(f'cflower{i}',mats,c)
    c=coll('P_umbel')
    for i in range(5):
        b=B(); H=rng.uniform(.65,1.05); az=rng.uniform(0,6.28); st=lambda q:np.array([np.cos(az)*.10*q*q,np.sin(az)*.10*q*q,H*q]); tube(b,[st(q) for q in np.linspace(0,1,10)],.0021,G[1],1,5)
        tops=[(st(1),1.0)]+[(st(q0)+np.array([np.cos(a)*.10,np.sin(a)*.10,.17]),.75) for q0,a in [(rng.uniform(.6,.82),rng.uniform(0,6.28)) for _ in range(rng.integers(1,4))]]
        for tp,s in tops:
            if s<1: b0=st(max(.3,(tp[2]-.17)/H)); tube(b,[b0,(b0+tp)/2+np.array([0,0,.015]),tp],.0013,G[1],1,4)
            for k in range(15):
                a=k*2.4; r=.040*s*np.sqrt((k+.5)/15); e=tp+np.array([r*np.cos(a),r*np.sin(a),.034*s-r*.25]); tube(b,[tp,e],.0004,G[3],1,3)
                for _ in range(11): q=rng.normal(0,.0042*s,3); q[2]*=.35; ell(b,e+q,[rng.normal(),rng.normal(),.6],.0036,.0032,np.array((.62,.63,.55))*rng.uniform(.75,1.1),2)
        for _ in range(9): blade(b,st(rng.uniform(.05,.6)),rng.uniform(0,6.28),rng.uniform(.10,.22),.010,rng.uniform(.6,1.2),rng.uniform(.3,1.0),G[2],G[1],seg=6)
        b.obj(f'umbel{i}',mats,c)
    c=coll('P_broad')   # plantain/dock rosettes
    for i in range(4):
        b=B()
        for k in range(rng.integers(6,11)): blade(b,np.array([0,0,0.]),k*2.4+rng.normal(0,.3),rng.uniform(.09,.20),rng.uniform(.026,.048),rng.uniform(.5,1.1),rng.uniform(.3,1.1),G[rng.integers(3)]*.85,G[1]*.95,seg=9,fold=.16)
        b.obj(f'broad{i}',mats,c)
    return C
if __name__=='__main__':
    reset(); r=bpy.data.collections.new('PLANTS'); bpy.context.scene.collection.children.link(r); C=build(r); x=0
    for n,c in C.items(): print(n,len(c.objects),sum(len(o.data.polygons) for o in c.objects))
    bpy.ops.wm.save_as_mainfile(filepath=S+'/stage/plants.blend')
