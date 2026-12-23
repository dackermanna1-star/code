from lib import *
import lib
def scatter(objs,n,fn,seed=0,scale=(.8,1.3),z=None,tilt=.12,keep=None):
    """instances objs at fn(rng)->(x,y); z(x,y)"""
    r=random.Random(seed); c=0
    while c<n:
        x,y=fn(r); c+=1
        if keep and not keep(x,y): continue
        o=r.choice(objs); s=r.uniform(*scale); inst(o,(x,y,float(z(np.array([x]),np.array([y]))[0]) if z else 0),(r.uniform(-tilt,tilt),r.uniform(-tilt,tilt),r.uniform(0,6.28)),s)
def disc(rmax,rmin=0,cx=0,cy=0,p=.5): return lambda r:(lambda a,d:(cx+d*math.cos(a),cy+d*math.sin(a)))(r.uniform(0,6.283),rmin+(rmax-rmin)*r.random()**p)
def grass(n,rmax,z,seed=1,rmin=0,scale=(1.,1.8),lod=0,cx=0,cy=0,p=.5,keep=None,flowers=0,dry=0.):
    a=asset('grass_medium_01',[f'grass_medium_01_geonodes_large_{c}_LOD{lod}' for c in 'abcdef']+[f'grass_medium_01_geonodes_medium_{c}_LOD{lod}' for c in 'abcdef']); L=list(a.values()); scatter(L,n,disc(rmax,rmin,cx,cy,p),seed,scale,z,keep=keep)
    if flowers: b=list(asset('dandelion_01',[f'dandelion_01_{c}_LOD1' for c in 'abcde']).values()); scatter(b,flowers,disc(rmax,rmin,cx,cy,p),seed+5,(1.,1.6),z,keep=keep)
def sea(z=-25,size=9000,col=(.02,.05,.07),rough=.12,scale=.25,strength=.35,cx=0,cy=0,name='sea'):
    m=mat(name,col,rough,0,spec=.5); nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); mp.name='wave'; mp.inputs['Scale'].default_value=(scale,scale*2.2,scale); L.new(g.outputs['Position'],mp.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.noise_dimensions='4D'; n.name='n'; n.inputs['Detail'].default_value=5; n.inputs['Scale'].default_value=1; L.new(mp.outputs[0],n.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=strength; bp.inputs['Distance'].default_value=1.; L.new(n.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    o=link(mesh(name,[(cx-size,cy-size,z),(cx+size,cy-size,z),(cx+size,cy+size,z),(cx-size,cy+size,z)],[(0,1,2,3)],[m])); return o
def column(h,r,m,broken=None):
    P=[(r*1.25,0),(r*1.25,.12*r*2),(r*1.12,.2*r*2),(r*1.18,.3*r*2),(r*1.0,.42*r*2)]
    for i in range(11): u=i/10; P.append((r*(1-.16*u**1.6),.42*r*2+(h-.42*r*2-.8*r)*u))
    P+=[(r*.92,h-.78*r),(r*.92,h-.68*r),(r*1.22,h-.35*r)]
    c=lathe(P,60,m,flute=(20*2,.075,.45*r*2,h-.8*r)); ab=at(box(r*2.7,r*2.7,.35*r,m),(0,0,h-.35*r)); return join([c,ab],'col')
def temple_parts(m,m2,nf=6,ns=9,sp=3.1,h=8.,r=.62):
    """returns [(obj,loc,rot,kind)] in local space, front faces -Y, base z=0"""
    out=[]; W=(nf-1)*sp; D=(ns-1)*sp
    for i in range(4): out.append((bmod(box(W+3.6-i*.8+1,D+3.6-i*.8+1,.42,m2),.03),(0,D/2,i*.42),0,'step'))
    z=4*.42; col=column(h,r,m)
    for i in range(nf):
        for j in range(ns):
            if i in(0,nf-1) or j in(0,ns-1): out.append((col,(-W/2+i*sp,j*sp,z),0,'col'))
    z+=h
    for i in range(nf-1):
        for j in(0,ns-1): out.append((bmod(box(sp*.995,1.35,.95,m),.03),(-W/2+(i+.5)*sp,j*sp,z),0,'ent'))
    for j in range(ns-1):
        for i in(0,nf-1): out.append((bmod(box(1.35,sp*.995,.95,m),.03),(-W/2+i*sp,(j+.5)*sp,z),0,'ent'))
    z+=.95
    for i in range(nf): 
        for j in(0,ns-1): out.append((bmod(box(sp*.99 if 0<i<nf-1 else sp*.99,1.7,.5,m),.04),(-W/2+i*sp,j*sp,z),0,'ent'))
    z+=.5; pw=W/2+1.6; ph=pw*.30
    for j in(0,ns-1):
        for a,b in((-1,-.34),(-.34,.34),(.34,1)):
            pts=[(a*pw,0)]+[(b*pw,0)]+[(x*pw,(1-abs(x))*ph) for x in ([b]+([0] if a<0<b else [])+[a])]; pts=[p for k,p in enumerate(pts) if k==0 or p!=pts[k-1]]; n=len(pts); v=[(x,-.6,y) for x,y in pts]+[(x,.6,y) for x,y in pts]; f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[((k+1)%n,k,k+n,(k+1)%n+n) for k in range(n)]
            out.append((mesh('ped',v,f,[m]),(0,j*sp,z),0,'ped'))
    return out
def sapling(m_leaf_objs,h=.32):
    """parts grown along a curved stem: list of (obj, local matrix, birth order 0..1)"""
    bark=m_leaf_objs['branch'].data.materials[0]; r=random.Random(4); st=[]
    P=[]; 
    for i in range(15): u=i/14; P.append((.018*math.sin(u*2.4),.012*math.sin(u*4),h*u,.0055*(1-.80*u)))
    v=[];f=[]
    for i,(x,y,z,rr) in enumerate(P): v+=[(x+rr*math.cos(a*math.pi/4),y+rr*math.sin(a*math.pi/4),z) for a in range(8)]
    for i in range(14): f+=[(i*8+a,i*8+(a+1)%8,i*8+8+(a+1)%8,i*8+8+a) for a in range(8)]
    stem=mesh('stem',v,f,[bark],smooth=True); out=[(stem,Matrix.Identity(4),0)]
    for k in range(9):
        u=.30+.70*k/8; i=int(u*14); x,y,z,_=P[i]; L=m_leaf_objs['leaves']; o=L[k%len(L)]; tilt=.30+1.16*(k/8)**1.5; out.append((o,Matrix.Translation((x,y,z))@Euler((0,0,k*2.4)).to_matrix().to_4x4()@Euler((tilt,0,0)).to_matrix().to_4x4()@Matrix.Scale(.66-.24*u+.1*r.random(),4),u))
    return out
def olive_leaves():
    a=asset('island_tree_01',['island_tree_01_leaves_*_LOD0','island_tree_01_branches_c_LOD0','island_tree_01_leaves_a_LOD0','island_tree_01_leaves_b_LOD0','island_tree_01_leaves_c_LOD0']); 
    for o in a.values(): o.location=(0,0,0)
    return dict(branch=a['island_tree_01_branches_c_LOD0'],leaves=[a[f'island_tree_01_leaves_{c}_LOD0'] for c in 'abc'])
def hills(z0=-25,shore=70,amp=1.,seed=3):
    """grassy headland around the origin falling to the bay to the north; far mountains"""
    def fn(x,y):
        d=np.hypot(x,y); n=fbm(x*.02,y*.02,seed)*7*np.clip(d/40-.25,0,1)+fbm(x*.12,y*.12,seed+1)*.9*np.clip(d/12-.3,0,1)+fbm(x*.6,y*.6,seed+2)*.09
        edge=shore+fbm(x*.015,x*0+3.3,seed+4)*45; f=1/(1+np.exp(-(y-edge)/9)); return (n-d*d*.00025)*amp*(1-f)+(z0-4)*f
    return fn
def mountains(m,dist=1500,h=260,seed=8,az=(-70,70),z0=-26,n=300,w=900):
    a=np.radians(np.linspace(az[0],az[1],n)); R=np.linspace(0,1,28); A,U=np.meshgrid(a,R); rr=dist+U*w; x=np.sin(A)*rr; y=np.cos(A)*rr; rid=1-np.abs(fbm(x*.0016,y*.0016,seed,7)); z=z0+np.sin(U*math.pi)**.8*h*(rid**2.2)*(.6+.8*fbm(x*.0006,y*.0006,seed+1)); z[0]=z[-1]=z0-5
    v=np.c_[x.ravel(),y.ravel(),z.ravel()]; i=np.arange(z.size).reshape(z.shape); f=np.stack([i[:-1,1:],i[:-1,:-1],i[1:,:-1],i[1:,1:]],-1).reshape(-1,4); return link(mesh('mount',v,f,[m],smooth=True))
def marble(name='marble',base=(.86,.83,.77),vein=(.36,.31,.27),scale=.45,rough=.32,dirt=0.,bump=.25,warm=(.62,.48,.32)):
    m=mat(name,base,rough); nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; mp.inputs['Rotation'].default_value=(.4,.7,.3); L.new(tc.outputs['Object'],mp.inputs[0])
    def noise(sc,det,dist=0,ro=.55): n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; n.inputs['Distortion'].default_value=dist; n.inputs['Roughness'].default_value=ro; L.new(mp.outputs[0],n.inputs['Vector']); return n.outputs[0]
    def ramp(s,a,b_,inv=False): r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=a; r.color_ramp.elements[1].position=b_; L.new(s,r.inputs[0]); return r.outputs[0]
    def mix(f,a,b_,mode='MIX'):
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type=mode
        for i,v in((0,f),(6,a),(7,b_)):
            if hasattr(v,'links'): L.new(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    ab=N.new('ShaderNodeMath'); ab.operation='SUBTRACT'; L.new(noise(1.1,7,1.6),ab.inputs[0]); ab.inputs[1].default_value=.5; aa=N.new('ShaderNodeMath'); aa.operation='ABSOLUTE'; L.new(ab.outputs[0],aa.inputs[0]); v=ramp(aa.outputs[0],0,.045)
    c=mix(v,vein,base); c=mix(ramp(noise(.8,5),.35,.75),c,tuple(x*.82 for x in base),'MIX')
    if dirt: c=mix(ramp(noise(2.2,9,.4,.7),.5-.18*dirt,.72),c,warm,'MULTIPLY')
    L.new(c,b.inputs['Base Color']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05; L.new(noise(9,8,0,.65),bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); return m
_patch={}
def meadow(rmin,rmax,n,H,seed=1,size=1.1,clumps=46,lod=2,cx=0,cy=0,tint=(1.35,1.3,.95),val=1.5,keep=None,scale=(.85,1.35),flowers=.0,az=None,p=.5):
    """instanced turf patches that follow the slope"""
    key=(size,clumps,lod,tint,flowers)
    if key not in _patch:
        a=asset('grass_medium_01',[f'grass_medium_01_geonodes_{s}_{c}_LOD{lod}' for c in 'abcdef' for s in('large','medium')]); L=list(a.values()); m=L[0].data.materials[0]
        if not m.get('tinted'):
            nt=m.node_tree; b=next(q for q in nt.nodes if q.type in('BSDF_PRINCIPLED','GROUP')); s=b.inputs['Base Color'] if 'Base Color' in b.inputs else b.inputs[0]
            if s.links: x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*[q*val for q in tint],1); nt.links.new(s.links[0].from_socket,x.inputs[6]); nt.links.new(x.outputs[2],s)
            m['tinted']=1
        D=list(asset('dandelion_01',[f'dandelion_01_{c}_LOD{min(lod+1,3)}' for c in 'abcde']).values()) if flowers else []; P=[]
        for k in range(4):
            r=random.Random(seed*77+k); q=[]
            for _ in range(clumps): d=size*math.sqrt(r.random())*1.12; t=r.uniform(0,6.283); q.append(at(r.choice(D) if D and r.random()<flowers else r.choice(L),(d*math.cos(t),d*math.sin(t),-.01),(r.uniform(-.15,.15),r.uniform(-.15,.15),r.uniform(0,6.28)),r.uniform(1.0,2.1)))
            P.append(join(q,'patch'))
        _patch[key]=P
    r=random.Random(seed); 
    for _ in range(n):
        a=r.uniform(0,6.283) if az is None else math.radians(90-r.uniform(*az)); d=rmin+(rmax-rmin)*r.random()**p; x,y=cx+d*math.cos(a),cy+d*math.sin(a)
        if keep and not keep(x,y): continue
        z,zx,zy=(float(q) for q in H(np.array([x,x+.5,x]),np.array([y,y,y+.5]))); nrm=Vector((-(zx-z)*2,-(zy-z)*2,1)); o=inst(r.choice(_patch[key]),(x,y,z)); o.rotation_mode='QUATERNION'; o.rotation_quaternion=nrm.to_track_quat('Z','Y')@Euler((0,0,r.uniform(0,6.28))).to_quaternion(); s=r.uniform(*scale)*(1 if d<30 else 1.5); o.scale=(s,s,s*r.uniform(.8,1.15))
def grass_mat(name='blade',root=(.035,.05,.012),mid=(.16,.19,.045),tip=(.62,.52,.20),trans=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); uv=N.new('ShaderNodeUVMap'); s=N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0],s.inputs[0]); r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].color=(*root,1); e[1].color=(*tip,1); q=e.new(.45); q.color=(*mid,1); L.new(s.outputs[1],r.inputs[0])
    h=N.new('ShaderNodeHueSaturation'); vv=N.new('ShaderNodeMath'); vv.operation='MULTIPLY_ADD'; vv.inputs[1].default_value=.9; vv.inputs[2].default_value=.55; L.new(s.outputs[0],vv.inputs[0]); L.new(vv.outputs[0],h.inputs['Value']); hh=N.new('ShaderNodeMath'); hh.operation='MULTIPLY_ADD'; hh.inputs[1].default_value=.05; hh.inputs[2].default_value=.475; L.new(s.outputs[0],hh.inputs[0]); L.new(hh.outputs[0],h.inputs['Hue']); L.new(r.outputs[0],h.inputs['Color'])
    d=N.new('ShaderNodeBsdfDiffuse'); t=N.new('ShaderNodeBsdfTranslucent'); mx=N.new('ShaderNodeMixShader'); mx.inputs[0].default_value=trans; L.new(h.outputs[0],d.inputs[0]); L.new(h.outputs[0],t.inputs[0]); L.new(d.outputs[0],mx.inputs[1]); L.new(t.outputs[0],mx.inputs[2]); o=N.new('ShaderNodeOutputMaterial'); L.new(mx.outputs[0],o.inputs[0]); return m
def blades(m,n=1500,size=1.2,h=(.10,.34),w=.007,seed=0,lean=.55,seeds=.06):
    """turf patch of n opaque blades, 2 quads + tip each"""
    r=np.random.RandomState(seed); d=size*np.sqrt(r.rand(n)); a=r.rand(n)*6.283; cl=fbm(d*np.cos(a)*1.6,d*np.sin(a)*1.6,seed+9)*.5+.75; H=(h[0]+(h[1]-h[0])*r.rand(n)**1.6)*np.clip(cl,.4,1.3); W=w*(.7+.8*r.rand(n)); fa=r.rand(n)*6.283; la=r.rand(n)*6.283; le=lean*r.rand(n)*H; c=np.c_[d*np.cos(a),d*np.sin(a),np.zeros(n)]; sd=np.c_[np.cos(fa),np.sin(fa),np.zeros(n)]; ld=np.c_[np.cos(la),np.sin(la),np.zeros(n)]; up=np.array([0,0,1.])
    rows=[]
    for u,wd in((0,1.),(.4,.85),(.75,.55)):
        p=c+up*(H*u)[:,None]+ld*(le*u*u)[:,None]; rows+= [p-sd*(W*wd)[:,None],p+sd*(W*wd)[:,None]]
    rows.append(c+up*(H*.97)[:,None]+ld*le[:,None]); v=np.stack(rows,1).reshape(-1,3); b=np.arange(n)[:,None]*7
    q=np.concatenate([b+np.array([0,1,3,2]),b+np.array([2,3,5,4])],1).reshape(-1,4); t=(b+np.array([4,5,6])).reshape(-1,3)
    me=bpy.data.meshes.new('turf'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype(np.float32).ravel()); vi=np.r_[q.ravel(),t.ravel()].astype(np.int32); lt=np.r_[np.full(len(q),4),np.full(len(t),3)]; me.loops.add(len(vi)); me.loops.foreach_set('vertex_index',vi); me.polygons.add(len(lt)); me.polygons.foreach_set('loop_start',np.r_[0,np.cumsum(lt)[:-1]].astype(np.int32)); vv=np.array([0,0,.4,.4,.75,.75,1.])[vi%7]; uu=r.rand(n)[vi//7]; ul=me.uv_layers.new(); ul.data.foreach_set('uv',np.c_[uu,vv].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth',np.ones(len(lt),bool)); me.materials.append(m); me.update(calc_edges=True); return bpy.data.objects.new('turf',me)
def turf(P,n,rmin,rmax,H,seed=1,cx=0,cy=0,keep=None,scale=(.9,1.2),az=None,p=.5,zs=(.8,1.2)):
    r=random.Random(seed); X=[]
    for _ in range(n):
        a=r.uniform(0,6.283) if az is None else math.radians(90-r.uniform(*az)); d=rmin+(rmax-rmin)*r.random()**p; x,y=cx+d*math.cos(a),cy+d*math.sin(a)
        if keep is None or keep(x,y): X.append((x,y))
    X=np.array(X); z=H(X[:,0],X[:,1]); zx=H(X[:,0]+.5,X[:,1]); zy=H(X[:,0],X[:,1]+.5)
    for (x,y),z0,a,b in zip(X,z,zx,zy):
        o=inst(r.choice(P),(x,y,float(z0)-.01)); nrm=Vector((-(a-z0)*2,-(b-z0)*2,1)); o.rotation_mode='QUATERNION'; o.rotation_quaternion=nrm.to_track_quat('Z','Y')@Euler((0,0,r.uniform(0,6.28))).to_quaternion(); s=r.uniform(*scale); o.scale=(s,s,s*r.uniform(*zs))
def field(m,cams,H,seed=0,h=(.10,.36),w=.0045,wk=.0011,lean=.6,keep=None,clear=None,hfar=1.,name='turf',hf=None):
    """one mesh of opaque blades; cams=[(x,y,dmin,dmax,n,az0,az1)] with density ~1/d^2 so blades stay pixel-sized"""
    r=np.random.RandomState(seed); XY=[];D=[]
    for x,y,a,b,n,a0,a1 in cams: d=a*(b/a)**r.rand(n); t=np.radians(90-(a0+(a1-a0)*r.rand(n))); XY.append(np.c_[x+d*np.cos(t),y+d*np.sin(t)]); D.append(d)
    XY=np.concatenate(XY); d=np.concatenate(D)
    if keep is not None: k=keep(XY[:,0],XY[:,1]); XY=XY[k]; d=d[k]
    n=len(XY); x,y=XY.T; z=H(x,y); cl=fbm(x*.8,y*.8,seed+9,3)*.7+fbm(x*.15,y*.15,seed+4,2)*.5+.85; Ht=(h[0]+(h[1]-h[0])*r.rand(n)**1.5)*np.clip(cl,.35,1.5)*(1+(hfar-1)*np.clip(d/60,0,1))*(hf(x,y) if hf else 1); W=np.maximum(w,d*wk)*(.7+.8*r.rand(n)); fa=r.rand(n)*6.283; la=r.rand(n)*6.283; le=lean*r.rand(n)*Ht; c=np.c_[x,y,z-.02]; sd=np.c_[np.cos(fa),np.sin(fa),np.zeros(n)]; ld=np.c_[np.cos(la),np.sin(la),np.zeros(n)]; up=np.array([0,0,1.]); rows=[]
    for u,wd in((0,1.),(.4,.85),(.75,.55)):
        p=c+up*(Ht*u)[:,None]+ld*(le*u*u)[:,None]; rows+=[p-sd*(W*wd)[:,None],p+sd*(W*wd)[:,None]]
    rows.append(c+up*(Ht*.97)[:,None]+ld*le[:,None]); v=np.stack(rows,1).reshape(-1,3); b=np.arange(n)[:,None]*7
    t=np.concatenate([b+np.array(q) for q in([0,1,3],[0,3,2],[2,3,5],[2,5,4],[4,5,6])],1).reshape(-1,3).astype(np.int32)
    me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype(np.float32).ravel()); me.loops.add(t.size); me.loops.foreach_set('vertex_index',t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start',np.arange(0,t.size,3,dtype=np.int32)); vv=np.array([0,0,.4,.4,.75,.75,1.])[t.ravel()%7]; uu=np.clip(r.rand(n)*.6+fbm(x*.3,y*.3,seed+2,3)*.6+.2,0,1)[t.ravel()//7]; ul=me.uv_layers.new(); ul.data.foreach_set('uv',np.c_[uu,vv].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth',np.ones(len(t),bool)); me.materials.append(m); me.update(calc_edges=True); return link(bpy.data.objects.new(name,me))
def snowify(m,amt=.55,col=(.80,.86,.95),scale=1.3):
    """lay snow on upward faces of any material"""
    if m.get('snow') : return m
    nt=m.node_tree; N=nt.nodes; L=nt.links; tgt=[]
    for n in N:
        for s in n.inputs:
            if s.name in('Base Color','Diffuse') and n.type in('BSDF_PRINCIPLED','GROUP'): tgt.append(s)
    if not tgt: return m
    g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],s.inputs[0]); nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=5; L.new(g.outputs['Position'],nz.inputs['Vector']); a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; L.new(nz.outputs[0],a.inputs[0]); a.inputs[1].default_value=.5; a.inputs[2].default_value=-.25; b=N.new('ShaderNodeMath'); L.new(s.outputs[2],b.inputs[0]); L.new(a.outputs[0],b.inputs[1]); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=clamp(1-amt); r.color_ramp.elements[1].position=clamp(1-amt+.14); L.new(b.outputs[0],r.inputs[0])
    for t in tgt:
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(r.outputs[0],x.inputs[0]); x.inputs[7].default_value=(*col,1)
        if t.links: L.new(t.links[0].from_socket,x.inputs[6])
        else: x.inputs[6].default_value=tuple(t.default_value)
        L.new(x.outputs[2],t)
    m['snow']=1; return m
def tintmat(m,mul=(1,1,1)):
    nt=m.node_tree
    for n in list(nt.nodes):
        for s in n.inputs:
            if s.name in('Base Color','Diffuse') and n.type in('BSDF_PRINCIPLED','GROUP') and s.links: x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*mul,1); nt.links.new(s.links[0].from_socket,x.inputs[6]); nt.links.new(x.outputs[2],s)
    return m
def flag(m,w=2.6,h=1.3,n=26,fork=True):
    v=[];f=[]
    for i in range(n+1):
        u=i/n
        for j in range(7): k=j/6-.5; v.append((u*w*(1-(.28*(1-abs(k*2)) if fork else 0)*u),0,k*h*(1-.35*u)))
    for i in range(n): f+=[(i*7+j,i*7+7+j,i*7+8+j,i*7+1+j) for j in range(6)]
    o=mesh('flag',v,f,[m],smooth=True); g=o.vertex_groups.new(name='w')
    for i,p in enumerate(o.data.vertices): g.add([i],min(1,p.co.x/w*1.2),'REPLACE')
    md=o.modifiers.new('w','WAVE'); md.use_normal=False; md.use_x=True; md.use_y=False; md.height=.28; md.width=1.0; md.narrowness=1.6; md.speed=.16; md.time_offset=-200; md.vertex_group='w'
    # wave displaces z; stand the flag in XZ by displacing in y through a rotated parent trick
    return o
def wavy(o,f0,f1,amp=.3,sp=9.,k=2.6,ph=0):
    """bake a cloth-like ripple as two shape keys (sin/cos basis)"""
    o.modifiers.clear(); b=o.shape_key_add(name='b'); A=o.shape_key_add(name='s'); C=o.shape_key_add(name='c')
    for i,p in enumerate(o.data.vertices):
        x=p.co.x; e=amp*min(1,x*.9); A.data[i].co=p.co+Vector((0,e*math.sin(k*x+p.co.z*.7),0)); C.data[i].co=p.co+Vector((0,e*math.cos(k*x+p.co.z*.7),0))
    for q in(A,C): q.slider_min=-1
    for f in range(f0-1,f1+2): t=f/FPS*sp+ph; A.value=math.cos(t); C.value=-math.sin(t); A.keyframe_insert('value',frame=f); C.keyframe_insert('value',frame=f)
    return o
