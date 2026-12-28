import sys; sys.path.insert(0,'/tmp/rainscene')
from posing import *; import json
from scipy import ndimage as nd
from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=S+'/stage/human_rest.blend'); rig=bpy.data.objects['Rig']; bm=bpy.data.objects['Human']; pose(rig,1.0)
sc=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get(); col=bpy.data.collections.new('Character'); sc.collection.children.link(col)
def bake(o,name):
    m=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); m.transform(o.matrix_world); n=bpy.data.objects.new(name,m); return n
names=json.load(open('stage/bw.json')); W=np.load('stage/bw.npy'); 
for m in bm.modifiers:
    if m.type=='MASK': m.show_viewport=False
dg=bpy.context.evaluated_depsgraph_get(); bake_=[(k,bake(bpy.data.objects[k],'C_'+k)) for k in ('Human','Eyes','Teeth','Tongue','Lashes','Brows')]
V=np.array([v.co for v in bake_[0][1].data.vertices]); np.save('stage/body_8.npy',V.astype(np.float32))
for o in list(bpy.data.objects):
    if o.name in ('Rig','Human','Eyes','Teeth','Tongue','Lashes','Brows') or o.name.startswith('Human.'): bpy.data.objects.remove(o)
B={}
for k,o in bake_: col.objects.link(o); B[k]=o; smooth(o); o.data.materials.clear()
# ---- body: keep only skin that is visible (head, neck, hands, wrists)
import bmesh
h=B['Human']; body=W[:,names.index('body')]>0; g=lambda p:np.array([i for i,q in enumerate(names) if q.startswith(p)])
keep=body&((V[:,2]>1.24)&(abs(V[:,0])<.12)|(W[:,g(('wrist','finger','metacarpal','lowerarm02'))].sum(1)>.05))
fw=W[:,g(('head','jaw','oris','levator','orbic','special','oculi','tempor','risor','tongue'))].sum(1)
b=bmesh.new(); b.from_mesh(h.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b,geom=[v for v in b.verts if not keep[v.index]],context='VERTS'); b.to_mesh(h.data); b.free()
h.vertex_groups.clear()
s=h.modifiers.new('sub','SUBSURF'); s.levels=2; s.render_levels=3
for k in ('Teeth','Tongue','Eyes'): m=B[k].modifiers.new('sub','SUBSURF'); m.levels=1; m.render_levels=2
# ================= materials
def mat(name): m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree,m.node_tree.nodes['Principled BSDF']
def N(t,typ,**k):
    n=t.nodes.new(typ)
    for a,v in k.items():
        if a.startswith('i_'):
            key=a[2:].replace('_',' '); n.inputs[int(key) if key.isdigit() else key].default_value=v
        else: setattr(n,a,v)
    return n
def img(path,cs='sRGB'): i=bpy.data.images.load(path,check_existing=True); i.colorspace_settings.name=cs; return i
def math_(t,op,a,b=None,clamp=False):
    n=N(t,'ShaderNodeMath',operation=op,use_clamp=clamp)
    for i,x in enumerate((a,b)):
        if x is None: continue
        if hasattr(x,'links'): t.links.new(x,n.inputs[i])
        else: n.inputs[i].default_value=x
    return n.outputs[0]
def mix(t,f,a,b,bt='MIX'):
    n=N(t,'ShaderNodeMix',data_type='RGBA',blend_type=bt); 
    for i,x in ((0,f),(6,a),(7,b)):
        if hasattr(x,'links'): t.links.new(x,n.inputs[i])
        else: n.inputs[i].default_value=x if i==0 else (*x,1)
    return n.outputs[2]
def ramp(t,x,stops):
    n=N(t,'ShaderNodeValToRGB'); t.links.new(x,n.inputs[0]); e=n.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1) if hasattr(c,'__len__') else (c,c,c,1)
    return n.outputs[0]
def noise(t,vec,sc_,det=3,rough=.5): n=N(t,'ShaderNodeTexNoise',i_Scale=sc_,i_Detail=det,i_Roughness=rough); t.links.new(vec,n.inputs['Vector']); return n.outputs[0]
def drops(t,vec,scale,seed=0): # water beads: returns height 0..1
    v=N(t,'ShaderNodeTexVoronoi',i_Scale=scale,i_Randomness=1.0); t.links.new(vec,v.inputs['Vector']); r=N(t,'ShaderNodeSeparateColor'); t.links.new(v.outputs['Color'],r.inputs[0])
    rad=math_(t,'MULTIPLY',math_(t,'SUBTRACT',r.outputs[0],.45),.62,True); q=math_(t,'DIVIDE',v.outputs['Distance'],math_(t,'MAXIMUM',rad,.001)); return math_(t,'SQRT',math_(t,'MAXIMUM',math_(t,'SUBTRACT',1.0,math_(t,'MULTIPLY',q,q)),0.0))
SK=UDS='/root/.config/blender/5.3/extensions/.user/user_default/mpfb/data/skins/'
def palm_creases():
    # flexion creases drawn in UV space from posed joint landmarks
    from PIL import Image,ImageDraw,ImageFilter
    Z=4096; me=h.data; P=np.array([q.co for q in me.vertices]); uvl=me.uv_layers.active.data; F=[(np.array(q.vertices),np.array([uvl[i].uv[:] for i in q.loop_indices]),np.array(q.normal)) for q in me.polygons]
    T=[];U=[];Nn=[]
    for vi,uv,nn in F:
        for a,b,c in ((0,1,2),(0,2,3)) if len(vi)==4 else ((0,1,2),): T.append(P[vi[[a,b,c]]]); U.append(uv[[a,b,c]]); Nn.append(nn)
    T=np.array(T);U=np.array(U);Nn=np.array(Nn); cen=T.mean(1); im=Image.new('L',(Z,Z),0); dr=ImageDraw.Draw(im)
    w_=lambda n:np.asarray(W[:,names.index(n)]) 
    for S_ in 'LR':
        jn=lambda a,b:(lambda q:(V*q[:,None]).sum(0)/q.sum())(np.minimum(w_(a),w_(b)))
        wr=jn('lowerarm02.'+S_,'wrist.'+S_); mc=[q for q in names if q.startswith('metacarpal') and q.endswith(S_)]
        base={k:(lambda q:(V*q[:,None]).sum(0)/q.sum())(np.minimum(w_(f'finger{k}-1.{S_}'),np.maximum.reduce([w_(m) for m in mc]+[w_('wrist.'+S_)]))) for k in range(2,6)}
        J1={k:jn(f'finger{k}-1.{S_}',f'finger{k}-2.{S_}') for k in range(2,6)}; J2={k:jn(f'finger{k}-2.{S_}',f'finger{k}-3.{S_}') for k in range(1,6)}; th=jn('finger1-1.'+S_,'finger1-2.'+S_)
        fd=(base[3]+base[4])/2-wr; Lp=np.linalg.norm(fd); fd/=Lp; ac=base[2]-base[5]; Wp=np.linalg.norm(ac); ac/=Wp; n=np.cross(fd,ac); n/=np.linalg.norm(n); n=n if n[1]<0 else -n
        hs=(np.linalg.norm(cen-(wr+fd*Lp),axis=1)<.16)&(Nn@n>-.1)
        def uvat(p):
            # ray from the palm side along -n onto the triangles
            A=T[hs]; e1=A[:,1]-A[:,0]; e2=A[:,2]-A[:,0]; o=p+n*.05; d=-n; pv=np.cross(d,e2); det=(e1*pv).sum(1); det=np.where(np.abs(det)<1e-14,1e-14,det); tv=o-A[:,0]; u=(tv*pv).sum(1)/det; qv=np.cross(tv,e1); v=(qv@d)/det; t=(e2*qv).sum(1)/det; ok=(u>=-1e-3)&(v>=-1e-3)&(u+v<=1.002)&(t>0)
            if not ok.any(): return None
            i=np.where(ok)[0][t[ok].argmin()]; B=U[hs][i]; return B[0]*(1-u[i]-v[i])+B[1]*u[i]+B[2]*v[i]
        def line(pts,wd,val):
            pts=np.array(pts); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; 
            from scipy.interpolate import PchipInterpolator as PI
            q=PI(l,pts)(np.linspace(0,l[-1],60)); uvp=[uvat(z) for z in q]
            for i,(a,b) in enumerate(zip(uvp[:-1],uvp[1:])):
                if a is None or b is None or np.linalg.norm(a-b)>.02: continue
                e=min(i,58-i)/10.; dr.line([a[0]*Z,(1-a[1])*Z,b[0]*Z,(1-b[1])*Z],fill=int(val*min(1,.25+e)),width=wd)
        C=lambda a,b:wr+fd*Lp*a+ac*Wp*b   # a: wrist 0 .. knuckles 1, b: pinky -.5 .. index +.5
        line([C(.80,-.62),C(.83,-.35),C(.90,0),C(1.0,.28)],4,235); line([C(.80,.66),C(.74,.35),C(.62,0),C(.50,-.42)],4,215); line([C(.80,.66),C(.66,.42),C(.45,.24),C(.22,.10),C(.06,.08)],4,245)
        line([C(.70,-.05),C(.45,-.06),C(.25,-.02)],2,120); line([C(.90,.05),C(.80,-.02)],2,90); line([C(.93,-.3),C(.84,-.36)],2,90)
        for o_ in (-.01,.035): line([wr+fd*Lp*o_-ac*.024,wr+fd*Lp*(o_+.02),wr+fd*Lp*o_+ac*.024],3,170)
        for k in range(2,6):
            tip=J2[k]-J1[k]; tip/=np.linalg.norm(tip); sd=np.cross(n,tip); sd/=np.linalg.norm(sd)
            for c_,vv,wd in ((base[k]+(J1[k]-base[k])*.42,190,3),(J1[k]+tip*.0008,210,3),(J1[k]-tip*.0016,120,2),(J2[k],200,3)): line([c_-sd*.0085,c_+tip*.0008,c_+sd*.0085],wd,vv)
        tip=J2[1]-th; tip/=np.linalg.norm(tip); sd=np.cross(n,tip); sd/=np.linalg.norm(sd)
        for c_ in (J2[1],J2[1]-tip*.002,th): line([c_-sd*.009,c_+sd*.009],3,180)
        print('palm',S_,'len',round(Lp,3),'wid',round(Wp,3))
    im=im.filter(ImageFilter.GaussianBlur(1.3)); im.save(S+'/stage/creases.png'); print('crease px',int((np.asarray(im)>40).sum()))
palm_creases()
def skin():
    m,t,p=mat('Skin'); L=t.links.new; tc=N(t,'ShaderNodeTexCoord'); ob=tc.outputs['Object']
    im=N(t,'ShaderNodeTexImage',image=img(SK+'toigo_light_skin_female_ginger_2/young_lightskinned_female_diffuse_Ginger2.png'))
    hs=N(t,'ShaderNodeHueSaturation',i_Hue=.496,i_Saturation=.62,i_Value=1.18); L(im.outputs[0],hs.inputs['Color'])
    bwt=N(t,'ShaderNodeRGBToBW'); L(im.outputs[0],bwt.inputs[0]); lv=N(t,'ShaderNodeMapRange',i_1=.22,i_2=.62,i_3=.58,i_4=1.20); ha=N(t,'ShaderNodeAttribute',attribute_name='handm'); lvh=N(t,'ShaderNodeMix',data_type='FLOAT'); L(ha.outputs['Fac'],lvh.inputs[0]); lvh.inputs[2].default_value=.41; L(bwt.outputs[0],lvh.inputs[3]); L(lvh.outputs[0],lv.inputs[0]); lc=N(t,'ShaderNodeCombineColor'); [L(lv.outputs[0],lc.inputs[i]) for i in range(3)]; c=mix(t,1.0,lc.outputs[0],(.68,.385,.280),'MULTIPLY'); c=mix(t,.10,c,hs.outputs[0]); 
    c=mix(t,math_(t,'MULTIPLY',ramp(t,noise(t,ob,26,4,.6),[(.42,0.),(.70,1.)]),.26),c,(.62,.30,.25))      # blotchy redness
    at=N(t,'ShaderNodeAttribute',attribute_name='flush'); c=mix(t,math_(t,'MULTIPLY',at.outputs['Fac'],.55),c,(.62,.20,.165))
    fkm=N(t,'ShaderNodeAttribute',attribute_name='frk'); wn=N(t,'ShaderNodeTexNoise',i_Scale=700.,i_Detail=3); L(ob,wn.inputs['Vector']); wv_=N(t,'ShaderNodeVectorMath',operation='MULTIPLY_ADD'); L(wn.outputs['Color'],wv_.inputs[0]); wv_.inputs[1].default_value=(.0022,)*3; L(ob,wv_.inputs[2])
    def frl(scl,thr,w_):
        v=N(t,'ShaderNodeTexVoronoi',i_Scale=scl); L(wv_.outputs[0],v.inputs['Vector']); sp=N(t,'ShaderNodeSeparateColor'); L(v.outputs['Color'],sp.inputs[0]); rad=math_(t,'MULTIPLY',math_(t,'SUBTRACT',sp.outputs[0],thr),.74); return math_(t,'MULTIPLY',math_(t,'MULTIPLY',math_(t,'SUBTRACT',rad,v.outputs['Distance']),6.,True),math_(t,'ADD',math_(t,'MULTIPLY',sp.outputs[1],.75),.25))
    fr=math_(t,'MULTIPLY',math_(t,'MAXIMUM',frl(520.,.30,1),frl(300.,.62,1)),ramp(t,noise(t,ob,40,2),[(.32,.25),(.6,1.)]))
    c=mix(t,math_(t,'MULTIPLY',math_(t,'MULTIPLY',fr,1.0),fkm.outputs['Fac']),c,(.36,.17,.09))
    def msk(f): q=N(t,'ShaderNodeTexImage',image=img('/tmp/rainscene/ext/mpfb/data/textures/'+f,'Non-Color')); return q.outputs[0]
    lip=msk('mpfb_lips.jpg'); c=mix(t,math_(t,'MULTIPLY',lip,.80),c,(.47,.165,.140)); nail=msk('mpfb_fingernails.jpg'); c=mix(t,math_(t,'MULTIPLY',nail,.6),c,(.66,.36,.31)); mo=msk('mpfb_inside-mouth.jpg'); c=mix(t,mo,c,(.09,.018,.016)); lid=msk('mpfb_eyelids.jpg'); c=mix(t,math_(t,'MULTIPLY',lid,.25),c,(.50,.24,.20))
    cr=N(t,'ShaderNodeTexImage',image=img(S+'/stage/creases.png','Non-Color'),interpolation='Cubic'); c=mix(t,math_(t,'MULTIPLY',cr.outputs[0],.42),c,(.42,.155,.12)); L(c,p.inputs['Base Color']); p.inputs['Subsurface Weight'].default_value=.70; p.inputs['Subsurface Radius'].default_value=(1.0,.35,.2); p.inputs['Subsurface Scale'].default_value=.0014; p.inputs['Subsurface Anisotropy'].default_value=.0
    p.inputs['IOR'].default_value=1.42; rg=N(t,'ShaderNodeMix',data_type='FLOAT'); L(lip,rg.inputs[0]); L(ramp(t,noise(t,ob,55,4),[(.3,.36),(.7,.54)]),rg.inputs[2]); rg.inputs[3].default_value=.24; L(rg.outputs[0],p.inputs['Roughness'])
    # pores + fine creases + beads of rain
    v2=N(t,'ShaderNodeTexVoronoi',i_Scale=1500.); L(ob,v2.inputs['Vector']); b1=N(t,'ShaderNodeBump',i_Strength=.42,i_Distance=.0005); L(v2.outputs['Distance'],b1.inputs['Height'])
    b2=N(t,'ShaderNodeBump',i_Strength=.34,i_Distance=.0014); L(noise(t,ob,420,5,.65),b2.inputs['Height']); L(b1.outputs[0],b2.inputs['Normal'])
    b0=N(t,'ShaderNodeBump',i_Strength=.55,i_Distance=.0022); L(lvh.outputs[0],b0.inputs['Height']); L(b2.outputs[0],b0.inputs['Normal']); bc=N(t,'ShaderNodeBump',i_Strength=1.0,i_Distance=.0016); bc.invert=True; L(cr.outputs[0],bc.inputs['Height']); L(b0.outputs[0],bc.inputs['Normal']); b2=bc; dr=drops(t,ob,210); b3=N(t,'ShaderNodeBump',i_Strength=.85,i_Distance=.0016); L(dr,b3.inputs['Height'])
    L(b2.outputs[0],p.inputs['Normal']); p.inputs['Coat Weight'].default_value=.0; L(math_(t,'ADD',math_(t,'MULTIPLY',math_(t,'GREATER_THAN',dr,.02),.75),ramp(t,noise(t,ob,18,3),[(.45,.05),(.65,.38)])),p.inputs['Coat Weight']); p.inputs['Coat Roughness'].default_value=.07; p.inputs['Coat IOR'].default_value=1.33; L(b3.outputs[0],p.inputs['Coat Normal'])
    return m
h.data.materials.append(skin())
# flush mask: cheeks, nose, chin, knuckles, palms
HV=np.array([v.co for v in h.data.vertices],float)
T_=np.array([v.co for v in B['Teeth'].data.vertices]).mean(0); EY=np.array([v.co for v in B['Eyes'].data.vertices]); eL=EY[EY[:,0]>EY[:,0].mean()].mean(0); eR=EY[EY[:,0]<=EY[:,0].mean()].mean(0); eM=(eL+eR)/2; dn=(T_-eM); dn/=np.linalg.norm(dn); rt=(eL-eR)/np.linalg.norm(eL-eR); fw_=np.cross(dn,rt); fw_/=np.linalg.norm(fw_); fw_*=np.sign(fw_@(eM-np.array([0,.06,1.50])))
np.savez('stage/face_frame.npz',eL=eL,eR=eR,teeth=T_,down=dn,right=rt,fwd=fw_)
blob=lambda c,r:np.exp(-((HV-c)**2).sum(1)/r**2)
fl=.62*blob(eL+dn*.032+rt*.014+fw_*.008,.036)+.62*blob(eR+dn*.032-rt*.014+fw_*.008,.036)+.75*blob(eM+dn*.040+fw_*.034,.015)+.30*blob(T_+dn*.03+fw_*.012,.022)
hn=HV[:,2]<1.1; fl[hn]=.60
fk=np.clip(1.25*blob(eM+dn*.030+fw_*.02,.062),0,1)+.12*(HV[:,2]>1.2)+.08*hn; h.data.attributes.new('frk','FLOAT','POINT').data.foreach_set('value',np.clip(fk,0,1).astype(np.float32)); h.data.attributes.new('handm','FLOAT','POINT').data.foreach_set('value',hn.astype(np.float32)); at_=h.data.attributes.new('flush','FLOAT','POINT'); at_.data.foreach_set('value',np.clip(fl,0,1).astype(np.float32))
# upper row sits right behind the smiling lip; lower row stays tucked in
tv=np.array([q.co for q in B['Teeth'].data.vertices]); upm=((tv-tv.mean(0))@-dn)>0; tv=tv+np.where(upm[:,None],fw_*.0070-dn*.0022,fw_*.001); B['Teeth'].data.vertices.foreach_set('co',tv.astype(np.float32).ravel()); B['Teeth'].data.update()
# seat the eyeballs behind the closed lids
for v_ in B['Eyes'].data.vertices: v_.co=Vector(np.array(v_.co)-fw_*.0035)
def simple(name,c,r=.5,**k):
    m,t,p=mat(name); p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=r
    for a,v in k.items(): p.inputs[a.replace('_',' ')].default_value=v
    return m
tm=simple('Teeth',(.9,.8,.7),.16,Subsurface_Weight=.35,Subsurface_Scale=.0012,Coat_Weight=.7,Coat_Roughness=.05); t=tm.node_tree; p=t.nodes['Principled BSDF']
import glob as _g; tf=sorted([q for q in _g.glob(SK.replace('skins','teeth')+'teeth_base/*') if q.lower().endswith(('.png','.jpg')) and not any(k in q.lower() for k in('norm','bump','spec','thumb'))]); print('teeth tex',tf)
im=N(t,'ShaderNodeTexImage',image=img(tf[0])); gm=N(t,'ShaderNodeGamma',i_Gamma=.80); t.links.new(im.outputs[0],gm.inputs[0]); t.links.new(mix(t,1.0,gm.outputs[0],(.90,.82,.69),'MULTIPLY'),p.inputs['Base Color']); B['Teeth'].data.materials.append(tm)
B['Tongue'].data.materials.append(simple('Tongue',(.55,.17,.15),.3,Subsurface_Weight=.5,Subsurface_Scale=.005)); B['Eyes'].data.materials.append(simple('Eye',(.8,.8,.8),.1))
bp=B['Brows'].data; np.savez('stage/brow.npz',v=np.array([q.co for q in bp.vertices]),f=np.array([list(q.vertices)[:4] for q in bp.polygons]),uv=np.array([[bp.uv_layers.active.data[i].uv[:] for i in list(q.loop_indices)[:4]] for q in bp.polygons])); bpy.data.objects.remove(B['Brows'])
import glob; lf=[f for f in glob.glob(SK.replace('skins','eyelashes')+'eyelashes02/*.png')]; m,t,p=mat('Lashes'); im=N(t,'ShaderNodeTexImage',image=img(lf[0])); t.links.new(im.outputs[1],p.inputs['Alpha']); p.inputs['Base Color'].default_value=(.045,.019,.010,1); p.inputs['Specular IOR Level'].default_value=.0; p.inputs['Roughness'].default_value=.7; q_=math_(t,'MULTIPLY',im.outputs[1],1.15,True); t.links.new(q_,p.inputs['Alpha']); B['Lashes'].data.materials.append(m)
np.savez('stage/face_pts.npz',V=V,fw=fw)
# ================= jacket
J=np.load('stage/jacket_sim.npz'); HM=np.load('stage/jk_height.npz'); x=J['x']; s_=.275; U=3
def up(P,wrap=False):
    n,m=P.shape[:2]; r=np.linspace(0,n-1,(n-1)*U+1); c=np.arange(m*U)/U if wrap else np.linspace(0,m-1,(m-1)*U+1); Rr,Cc=np.meshgrid(r,c,indexing='ij'); 
    if wrap: A=np.concatenate([P[:,-6:],P,P[:,:6]],1); Cc=Cc+6
    else: A=P
    return np.stack([nd.map_coordinates(A[...,k],[Rr,Cc],order=3,mode='nearest') for k in range(P.shape[2])],-1)
def nrm(P,wrap=False):
    du=(np.roll(P,-1,1)-np.roll(P,1,1)) if wrap else np.gradient(P,axis=1); dv=np.gradient(P,axis=0); n=np.cross(du,dv); return n/(np.linalg.norm(n,axis=-1,keepdims=True)+1e-12)
verts_,faces_,uv_,uv2_,mi_,fade_=[],[],[],[],[],[]; n0=0
def piece(P,uv,uvm,H,mi,sign,wrap=False,edge=True,amp=1.0,border=(1,1,1,1)):
    global n0
    n,m=P.shape[:2]; nn=nrm(P,wrap)*sign; hh=nd.map_coordinates(H,[(1-uv[...,1])*H.shape[0]-.5,(uv[...,0]%1)*H.shape[1]-.5],order=1,mode='nearest')*s_*amp
    d=np.full((n,m),9.)
    r=np.arange(n)[:,None]; c=np.arange(m)[None]
    for on,q in zip(border,(r+0*c,n-1-r+0*c,c+0*r,m-1-c+0*r)):
        if on: d=np.minimum(d,q)
    f=np.clip(d/4,0,1); P2=P+nn*(hh*f+(f-1)*.0012)[...,None]
    # convex ridges fade lighter
    S1=np.stack([nd.gaussian_filter(P[...,k],3,mode='nearest') for k in range(3)],-1); S2=np.stack([nd.gaussian_filter(P[...,k],9,mode='nearest') for k in range(3)],-1); cv=((S1-S2)*nn).sum(-1); fd=np.clip(cv/.0025,-1,1)
    I=n0+np.arange(n*m).reshape(n,m); n0+=n*m
    if wrap: I2=np.concatenate([I,I[:,:1]],1); uu=np.concatenate([uv,uv[:,:1]+np.array([1,0])],1); um=np.concatenate([uvm,uvm[:,-1:]+(uvm[:,-1:]-uvm[:,-2:-1])],1)
    else: I2,uu,um=I,uv,uvm
    q=[(slice(0,-1),slice(0,-1)),(slice(0,-1),slice(1,None)),(slice(1,None),slice(1,None)),(slice(1,None),slice(0,-1))]
    if sign<0: q=q[::-1]
    faces_.append(np.stack([I2[a] for a in q],-1).reshape(-1,4)); uv_.append(np.stack([uu[a] for a in q],2).reshape(-1,2)); uv2_.append(np.stack([um[a] for a in q],2).reshape(-1,2)); mi_.append(np.full(len(faces_[-1]),mi)); verts_.append(P2.reshape(-1,3)); fade_.append(fd.ravel()); return P2,nn
def puv(G): return np.stack([(G[...,0]+1.05)/2.1,(G[...,1]-(1.2-2.4))/2.4],-1)
R={}
for nme,I,G,mi,sg in (('BK','iBK','BK',1,-1),('FR','iFR','FR',0,1),('FL','iFL','FL',0,-1)):
    P=up(x[J[I]]); g_=up(J[G]); R[nme]=(piece(P,puv(g_),g_*s_,HM['H_back' if mi else 'H_front'],mi,sg*(1 if nme!='BK' else 1),amp=1.0),g_)
def sleeve(I,th,S_,mi,sg):
    P=x[I]; NK=P.shape[0]-1; z0=.22+.40*(1-abs(th)/np.pi); k=np.linspace(0,1,NK+1)[:,None]; z=z0[None]*(1-k)+(-1.115)*k; u=(th/(2*np.pi)+.5)  # from 1 down to 0
    A=up(P,True); n,m=A.shape[:2]; r=np.linspace(0,NK,n); 
    uu=np.interp(np.arange(m)/U,np.arange(len(th)+1),np.r_[u,u[0]-1]); zz=np.stack([np.interp(r,np.arange(NK+1),nd.map_coordinates(np.c_[z,z[:,:1]],[np.arange(NK+1),np.full(NK+1,q)],order=1)) for q in np.arange(m)/U],1)
    uv=np.stack([np.broadcast_to(uu,(n,m)),(zz+1.17)/2.17],-1); met=np.stack([np.broadcast_to(-uu*.30,(n,m)),zz*s_],-1)
    # wrap uses u decreasing by 1 around -> flip so helper's +1 step is right
    uv2=uv.copy(); uv2[...,0]=-uv[...,0]; return piece(A,uv2,met,HM['H_sl'+S_][:,::-1],mi,sg,True,amp=.8,border=(1,0,0,0))
for S_,I,th,mi,sg in (('L','iSL','thL',2,-1),('R','iSR','thR',3,1)): R['S'+S_]=sleeve(J[I],J[th],S_,mi,sg)
# collar
C=J['collar']; nr,M=C.shape[:2]; nf=int(J['nf']); A=up(C); n,m=A.shape[:2]; a=np.linspace(0,1,m)[None]; b=np.clip((np.linspace(0,nr-1,n)[:,None]-nf)/(nr-1-nf),0,1); st=np.linspace(0,nr-1,n)[:,None]<nf
px=lambda q:np.array([[(p[0]/600),(1-p[1]/686)] for p in q])
in_=px([(258,150),(250,110),(240,60)]); ou=px([(190,153),(188,110),(192,55)]); inL=px([(344,120),(349,85),(352,58)]); ouL=px([(408,172),(406,120),(403,62)]); bt=px([(250,20),(300,19),(350,20)]); bo=px([(212,52),(300,61),(390,51)])
def cur(q,t): return np.stack([np.interp(t,np.linspace(0,1,len(q)),q[:,k]) for k in range(2)],-1)
uvc=np.zeros((n,m,2)); part=np.zeros((n,m),int)
for j_ in range(m):
    t=a[0,j_]
    if t<.30: i_,o_,k=cur(in_,t/.30),cur(ou,t/.30),0
    elif t>.70: i_,o_,k=cur(inL,(1-t)/.30),cur(ouL,(1-t)/.30),0
    else: i_,o_,k=cur(bt,(t-.3)/.4),cur(bo,(t-.3)/.4),1
    uvc[:,j_]=i_*(1-b)+o_*b; part[:,j_]=k
n1=n0; P2,_=piece(A,uvc,np.stack([np.broadcast_to(a*.45,(n,m)),np.broadcast_to(np.linspace(0,.1,n)[:,None],(n,m))],-1),np.zeros((10,10)),0,1)
mi_[-1]=part[:-1,:-1].ravel().copy()
VV=np.concatenate(verts_); FF=np.concatenate(faces_)
o=new_mesh('Jacket',VV[:0],[],col); me=o.data; me.from_pydata(VV.tolist(),[],FF.tolist()); 
for nme,u in (('tex',uv_),('metric',uv2_)): me.uv_layers.new(name=nme).data.foreach_set('uv',np.concatenate(u).astype(np.float32).ravel())
me.polygons.foreach_set('material_index',np.concatenate(mi_).astype(np.int32)); at=me.attributes.new('fade','FLOAT','POINT'); at.data.foreach_set('value',np.concatenate(fade_).astype(np.float32)); smooth(o)
import os
def denim(name,path,inner=False):
    m,t,p=mat(name); L=t.links.new; u1=N(t,'ShaderNodeUVMap',uv_map='tex'); u2=N(t,'ShaderNodeUVMap',uv_map='metric'); tc=N(t,'ShaderNodeTexCoord'); ob=tc.outputs['Object']
    mp=N(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(7,7,7); L(u2.outputs[0],mp.inputs[0])
    nt=N(t,'ShaderNodeTexImage',image=img(S+'/ph/tex/denim_fabric/nor_gl.jpg','Non-Color')); L(mp.outputs[0],nt.inputs[0]); df=N(t,'ShaderNodeTexImage',image=img(S+'/ph/tex/denim_fabric/Diffuse.jpg')); L(mp.outputs[0],df.inputs[0]); bw=N(t,'ShaderNodeRGBToBW'); L(df.outputs[0],bw.inputs[0])
    if inner: c=mix(t,.6,(.045,.062,.10),df.outputs[0],'MULTIPLY')
    else:
        im=N(t,'ShaderNodeTexImage',image=img(path),interpolation='Cubic'); L(u1.outputs[0],im.inputs[0]); c=im.outputs[0]
        fa=N(t,'ShaderNodeAttribute',attribute_name='fade'); f=fa.outputs['Fac']
        c=mix(t,math_(t,'MULTIPLY',math_(t,'MULTIPLY',f,ramp(t,noise(t,ob,260,4,.7),[(.35,.3),(.65,1.)]),True),.40),c,(.13,.23,.40),'MIX'); c=mix(t,math_(t,'MULTIPLY',f,-.75,True),c,(.25,.27,.34),'MULTIPLY')
        th=N(t,'ShaderNodeMapRange',i_1=.25,i_2=.75,i_3=.72,i_4=1.35); L(bw.outputs[0],th.inputs[0]); q=N(t,'ShaderNodeCombineColor'); [L(th.outputs[0],q.inputs[i]) for i in range(3)]; c=mix(t,.8,c,q.outputs[0],'MULTIPLY')
    wet=ramp(t,noise(t,ob,9,4,.6),[(.42,0.),(.60,1.)]); c=mix(t,math_(t,'MULTIPLY',wet,.5),c,(.45,.47,.55),'MULTIPLY'); L(c,p.inputs['Base Color'])
    rr=N(t,'ShaderNodeMapRange',i_3=.78,i_4=.44); L(wet,rr.inputs[0]); L(rr.outputs[0],p.inputs['Roughness']); p.inputs['Specular IOR Level'].default_value=.4; p.inputs['Sheen Weight'].default_value=.12; p.inputs['Sheen Roughness'].default_value=.4
    nm=N(t,'ShaderNodeNormalMap',uv_map='metric',i_Strength=.9); L(nt.outputs[0],nm.inputs['Color']); b=N(t,'ShaderNodeBump',i_Strength=.35,i_Distance=.0015); L(noise(t,ob,240,5,.7),b.inputs['Height']); L(nm.outputs[0],b.inputs['Normal'])
    if not inner:
        ib=N(t,'ShaderNodeRGBToBW'); L(im.outputs[0],ib.inputs[0]); b4=N(t,'ShaderNodeBump',i_Strength=.55,i_Distance=.0014); L(ib.outputs[0],b4.inputs['Height']); L(b.outputs[0],b4.inputs['Normal']); b=b4
        dr=drops(t,ob,150); b3=N(t,'ShaderNodeBump',i_Strength=.8,i_Distance=.0018); L(dr,b3.inputs['Height']); L(math_(t,'MULTIPLY',math_(t,'GREATER_THAN',dr,.02),.85),p.inputs['Coat Weight']); p.inputs['Coat Roughness'].default_value=.05; L(b3.outputs[0],p.inputs['Coat Normal'])
    L(b.outputs[0],p.inputs['Normal']); return m
for a_,b_ in (('front','T_front'),('back','T_back'),('sleeveL','T_slL'),('sleeveR','T_slR')): me.materials.append(denim('Denim_'+a_,S+f'/stage/{b_}.png'))
me.materials.append(denim('Denim_inner','',True))
w=o.modifiers.new('weld','WELD'); w.merge_threshold=.0004; q=o.modifiers.new('thick','SOLIDIFY'); q.thickness=.0017; q.offset=-1; q.material_offset=4; q.material_offset_rim=0; q.use_quality_normals=True
# buttons
def lathe(prof,seg=40):
    v=[];f=[]
    for r,z in prof:
        for k in range(seg): an=2*np.pi*k/seg; v.append((r*np.cos(an),r*np.sin(an),z))
    for i in range(len(prof)-1):
        for k in range(seg): f.append((i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k))
    f.append(tuple(range((len(prof)-1)*seg,len(prof)*seg))); return v,f
v_,f_=lathe([(.003,0),(.003,.0015),(.0078,.0017),(.0085,.0024),(.0084,.0033),(.0076,.0039),(.0062,.0036),(.0056,.0031),(.0040,.0033),(.0016,.0037),(.0004,.0038)]); bt_=bpy.data.meshes.new('Button'); bt_.from_pydata(v_,[],f_); bt_.polygons.foreach_set('use_smooth',[True]*len(f_))
mm,t,p=mat('ButtonMetal'); p.inputs['Metallic'].default_value=1; tc=N(t,'ShaderNodeTexCoord'); c=ramp(t,noise(t,tc.outputs['Object'],420,5,.7),[(.35,(.16,.13,.10)),(.55,(.52,.47,.40)),(.75,(.72,.68,.60))]); t.links.new(c,p.inputs['Base Color']); p.inputs['Roughness'].default_value=.33; bt_.materials.append(mm)
def put(P,n):
    b_=bpy.data.objects.new('Button',bt_); col.objects.link(b_); b_.matrix_world=Matrix.Translation(Vector(P))@Vector(n).to_track_quat('Z','Y').to_matrix().to_4x4()
for pc,lst in (('FL',[(339,270),(348,348),(361,433),(378,511),(389,594),(421,268)]),('FR',[(150,257)]),('BK',[(145,565),(181,571),(441,564),(474,563)])):
    (P2,nn),g_=R[pc]; 
    for q in lst: tg=np.array([q[0]/600*2.1-1.05,1.2-q[1]/686*2.4]); i=np.unravel_index(np.argmin(((g_-tg)**2).sum(-1)),g_.shape[:2]); put(P2[i],nn[i])
for S_,u0 in (('L',.17),('R',.70)):
    P2,nn=R['S'+S_]; n,m=P2.shape[:2]; i,j_=n-10,int(m*(.88 if S_=='L' else .80)); put(P2[i,j_],nn[i,j_])
np.savez('stage/jacket_surf.npz',V=VV,F=FF)
# ================= sweater (rib knit)
K=np.load('stage/sweater_sim.npz'); SV=[];SF=[];SU=[]; n0=0
def grid(P,uvm,sign,disp,wrap=False):
    global n0
    nn=nrm(P,wrap)*sign; P=P+nn*disp[...,None]; n,m=P.shape[:2]; I=n0+np.arange(n*m).reshape(n,m); n0+=n*m
    if wrap: I=np.concatenate([I,I[:,:1]],1); uvm=np.concatenate([uvm,uvm[:,-1:]+(uvm[:,-1:]-uvm[:,-2:-1])],1)
    q=[(slice(0,-1),slice(0,-1)),(slice(0,-1),slice(1,None)),(slice(1,None),slice(1,None)),(slice(1,None),slice(0,-1))]
    if sign<0: q=q[::-1]
    SV.append(P.reshape(-1,3)); SF.append(np.stack([I[a] for a in q],-1).reshape(-1,4)); SU.append(np.stack([uvm[a] for a in q],2).reshape(-1,2))
def up2(P,fr,fc):
    n,m=P.shape[:2]; Rr,Cc=np.meshgrid(np.linspace(0,n-1,(n-1)*fr+1),np.linspace(0,m-1,(m-1)*fc+1),indexing='ij'); return np.stack([nd.map_coordinates(P[...,k],[Rr,Cc],order=3,mode='nearest') for k in range(P.shape[2])],-1)
RB=.0066
def rib(u,z,zb): 
    a=np.abs(np.sin(np.pi*u/RB)); return .0016*a**.7+.00035*np.sin(2*np.pi*z/.0042+np.where(np.floor(u/RB)%2==0,0,np.pi)+3*a)*(a>.3)-.0010
for I,G,sg in (('iA','A',1),('iB','B',-1)):
    P=up2(K['x'][K[I]],3,6); g_=up2(K[G],3,6); u,z=g_[...,0],g_[...,1]; row=np.linspace(0,1,P.shape[0])[:,None]*90; hem=1-np.clip((row-7)/1.0,0,1); d=rib(u,z,0)*(1-hem)+hem*(.0012*np.abs(np.sin(np.pi*u/.0044))**.7+.0006); grid(P,np.stack([u,z],-1),sg,d)
# crew collar
A_,B_=K['iA'],K['iB']; u=np.linspace(-1,1,A_.shape[1]); i_=np.where(abs(u)<=.42)[0]; lp=np.concatenate([K['x'][A_[-1,i_]],K['x'][B_[-1,i_]][::-1]]); 
lp=lp[np.r_[True,np.linalg.norm(np.diff(lp,axis=0),axis=1)>1e-4]]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.vstack([lp,lp[:1]]),axis=0),axis=1))]; nc=420; tt=np.linspace(0,d[-1],nc,endpoint=False); lp2=np.vstack([lp,lp[:1]]); ring=np.stack([np.interp(tt,d,lp2[:,k]) for k in range(3)],1); ring=np.stack([nd.gaussian_filter1d(ring[:,k],6,mode='wrap') for k in range(3)],1)
bt3=cKDTree(V[body]); cen=ring.mean(0); prof=[(-.004,.0005),(-.001,.0035),(.004,.0048),(.010,.0048),(.016,.0044),(.021,.0034),(.0235,.0016),(.0225,-.0012),(.017,-.0018),(.008,-.0015)]
rows=[]; ax=np.array([0,-.10,1.0]); ax/=np.linalg.norm(ax)
for (hgt,ofs) in prof:
    out=ring-cen; out-=ax*(out@ax)[:,None]; out/=np.linalg.norm(out,axis=1,keepdims=True); rows.append(ring+ax*hgt+out*(ofs-.30*max(hgt,0)))
rw=np.stack(rows); rw=np.concatenate([rw]); fr=6; Rr,Cc=np.meshgrid(np.linspace(0,len(prof)-1,(len(prof)-1)*fr+1),np.arange(nc*2)/2,indexing='ij'); AA=np.concatenate([rw,rw[:,:6]],1); P=np.stack([nd.map_coordinates(AA[...,k],[Rr,Cc],order=1) for k in range(3)],-1); P=np.stack([nd.gaussian_filter(P[...,k],(2.5,0),mode=('nearest','wrap')) for k in range(3)],-1)
uu=np.arange(nc*2)/2/nc*d[-1]; nr_=round(d[-1]/.0045); grid(P,np.stack([np.broadcast_to(uu,P.shape[:2]),np.broadcast_to(np.linspace(0,.04,P.shape[0])[:,None],P.shape[:2])],-1),1,np.broadcast_to(.0011*np.abs(np.sin(np.pi*nr_*np.arange(nc*2)/(nc*2)))**.7,P.shape[:2]),True)
sw=bpy.data.objects.new('Sweater',bpy.data.meshes.new('Sweater')); col.objects.link(sw); sw.data.from_pydata(np.concatenate(SV).tolist(),[],np.concatenate(SF).tolist()); sw.data.uv_layers.new(name='metric').data.foreach_set('uv',np.concatenate(SU).astype(np.float32).ravel()); smooth(sw)
m,t,p=mat('Knit'); L=t.links.new; u2=N(t,'ShaderNodeUVMap',uv_map='metric'); tc=N(t,'ShaderNodeTexCoord'); mp=N(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1500,350,1); L(u2.outputs[0],mp.inputs[0]); fz=noise(t,mp.outputs[0],1.0,3,.6); c=ramp(t,noise(t,tc.outputs['Object'],900,4,.8),[(.3,(.012,.016,.016)),(.55,(.030,.038,.038)),(.8,(.085,.098,.095))]); c=mix(t,.5,c,ramp(t,noise(t,tc.outputs['Object'],14,3),[(.35,.55),(.65,1.)]),'MULTIPLY'); L(c,p.inputs['Base Color']); p.inputs['Roughness'].default_value=.88; p.inputs['Sheen Weight'].default_value=.35; p.inputs['Sheen Roughness'].default_value=.5
b=N(t,'ShaderNodeBump',i_Strength=.8,i_Distance=.0010); L(fz,b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); sw.data.materials.append(m)
# ================= jeans + turned cuffs
K=np.load('stage/jeans_sim.npz'); X=K['x']; F=K['F']; 
fz_=X[F][:,:,2].min(1)>.116; jn=bpy.data.objects.new('Jeans',bpy.data.meshes.new('Jeans')); col.objects.link(jn); jn.data.from_pydata(X.tolist(),[],F[fz_].tolist()); smooth(jn); s=jn.modifiers.new('sub','SUBSURF'); s.levels=1; s.render_levels=2
m,t,p=mat('BlackDenim'); L=t.links.new; tc=N(t,'ShaderNodeTexCoord'); ob=tc.outputs['Object']; c=ramp(t,noise(t,ob,70,5,.7),[(.3,(.0018,.0021,.0028)),(.7,(.0055,.006,.008))]); geo=N(t,'ShaderNodeNewGeometry'); c=mix(t,ramp(t,geo.outputs['Pointiness'],[(.505,0.),(.56,.55)]),c,(.018,.020,.025)); L(c,p.inputs['Base Color']); L(ramp(t,noise(t,ob,11,4),[(.4,.58),(.62,.82)]),p.inputs['Roughness']); p.inputs['Specular IOR Level'].default_value=.35; p.inputs['Sheen Weight'].default_value=.05
wv=N(t,'ShaderNodeTexWave',i_Scale=520.,wave_type='BANDS',bands_direction='DIAGONAL'); L(ob,wv.inputs['Vector']); b=N(t,'ShaderNodeBump',i_Strength=.25,i_Distance=.0005); L(wv.outputs[1],b.inputs['Height']); b2=N(t,'ShaderNodeBump',i_Strength=.4,i_Distance=.002); L(noise(t,ob,190,5,.7),b2.inputs['Height']); L(b.outputs[0],b2.inputs['Normal']); L(b2.outputs[0],p.inputs['Normal']); jn.data.materials.append(m)
ank={}
for S_,sg in (('L',1),('R',-1)):
    q=X[(X[:,0]*sg>0)&(X[:,2]>.125)&(X[:,2]<.185)]; c0=q.mean(0); an=np.arctan2(q[:,1]-c0[1],q[:,0]-c0[0]); r=np.hypot(q[:,1]-c0[1],q[:,0]-c0[0]); M=160; a=np.linspace(-np.pi,np.pi,M,endpoint=False); rr=np.array([np.percentile(r[np.abs((an-b_+np.pi)%(2*np.pi)-np.pi)<.16],88) for b_ in a]); rr=nd.gaussian_filter1d(rr,3,mode='wrap')
    zs=-.020
    prof=[(.176,.0012),(.1775,.0030),(.175,.0044),(.160,.0050),(.145,.0052),(.133,.0050),(.1305,.0036),(.1315,.0015),(.140,.0010)]; v_=[];f_=[]
    for i,(z,of) in enumerate(prof):
        for k in range(M): rad=rr[k]+of+.0010*np.sin(3*a[k]+z*90)+.0006*np.sin(11*a[k]+z*200); v_.append((c0[0]+rad*np.cos(a[k]),c0[1]+rad*np.sin(a[k]),z+zs+.0015*np.sin(2*a[k]+1)))
    for i in range(len(prof)-1):
        for k in range(M): f_.append((i*M+k,(i+1)*M+k,(i+1)*M+(k+1)%M,i*M+(k+1)%M))
    so=[(c0[0]+.036*np.cos(b_),c0[1]+.004+.040*np.sin(b_),z) for z in (.03,.07,.11,.15) for b_ in a]; sk_=new_mesh('Sock_'+S_,so,[(i*M+k,i*M+(k+1)%M,(i+1)*M+(k+1)%M,(i+1)*M+k) for i in range(3) for k in range(M)],col); smooth(sk_); sk_.data.materials.append(m); cf=new_mesh('Cuff_'+S_,v_,f_,col); smooth(cf); cf.data.materials.append(m); s=cf.modifiers.new('s','SUBSURF'); s.render_levels=2; ank[S_]=c0; print('ankle',S_,c0,rr.mean())
# ================= shoes
bpy.ops.import_scene.gltf(filepath=S+'/obj/glb/51fa13593b8346028135e15fe72b0831.glb'); sh=[o for o in bpy.context.selected_objects if o.type=='MESH'][0]; mw=sh.matrix_world.copy(); sh.parent=None; sh.data.transform(mw); sh.matrix_world=Matrix(); 
v=np.array([q.co for q in sh.data.vertices]); lo,hi=v.min(0),v.max(0); sl=.262/(hi[0]-lo[0]); top=v[v[:,2]>hi[2]-8]; print('shoe opening x',(top[:,0].min()-lo[0])*sl,(top[:,0].max()-lo[0])*sl,'h',(hi[2]-lo[2])*sl,'w',(hi[1]-lo[1])*sl)
ox=(top[:,0].mean()); oy=top[:,1].mean()
sm=sh.data.materials[0]; t=sm.node_tree; p=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED'][0]; L=t.links.new; src=p.inputs['Base Color'].links[0].from_socket; tc=N(t,'ShaderNodeTexCoord'); ob=tc.outputs['Object']; geo=N(t,'ShaderNodeNewGeometry'); xyz=N(t,'ShaderNodeSeparateXYZ'); L(geo.outputs['Position'],xyz.inputs[0]); ps=geo.outputs['Position']
hs=N(t,'ShaderNodeHueSaturation',i_Saturation=.25,i_Value=.80); L(src,hs.inputs['Color']); c=mix(t,1.0,hs.outputs[0],(.86,.76,.64),'MULTIPLY')
hgt=N(t,'ShaderNodeMapRange',i_1=.012,i_2=.075,i_3=1.0,i_4=0.0); L(xyz.outputs[2],hgt.inputs[0]); mud=math_(t,'MULTIPLY',ramp(t,noise(t,ps,38,6,.7),[(.38,0.),(.55,1.)]),1.0); mk=math_(t,'ADD',math_(t,'MULTIPLY',mud,hgt.outputs[0]),math_(t,'MULTIPLY',ramp(t,noise(t,ps,120,5,.8),[(.55,0.),(.66,1.)]),.45),True)
c=mix(t,math_(t,'MULTIPLY',mk,.85),c,ramp(t,noise(t,ps,60,4),[(.3,(.07,.042,.022)),(.7,(.17,.115,.066))])); L(c,p.inputs['Base Color']); [t.links.remove(l) for l in list(p.inputs['Roughness'].links)]; L(ramp(t,noise(t,ps,30,3),[(.4,.35),(.65,.68)]),p.inputs['Roughness']); [t.links.remove(l) for l in list(p.inputs['Metallic'].links)]; p.inputs['Metallic'].default_value=0
b=N(t,'ShaderNodeBump',i_Strength=.5,i_Distance=.002); L(math_(t,'ADD',mk,noise(t,ps,500,3)),b.inputs['Height']); 
if p.inputs['Normal'].links: L(p.inputs['Normal'].links[0].from_socket,b.inputs['Normal'])
L(b.outputs[0],p.inputs['Normal'])
base=v.copy(); 
for S_,sg,ya in (('L',1,9),('R',-1,11)):
    w=(base-np.array([ox,oy,lo[2]]))*sl; 
    # model toe -> +x ; world toe -> -y. outer side differs per foot: mirror for the other shoe
    P=np.stack([w[:,1]*(1 if S_=='R' else -1)*(-1 if False else 1),-w[:,0],w[:,2]],1); an=math.radians(ya*sg); R2=np.array([[math.cos(an),-math.sin(an),0],[math.sin(an),math.cos(an),0],[0,0,1]]); P=P@R2.T; P+=np.array([ank[S_][0],ank[S_][1]+.004,-.012])
    d=sh.data.copy(); d.vertices.foreach_set('co',P.astype(np.float32).ravel()); 
    if S_=='R': d.flip_normals()
    d.update(); q=bpy.data.objects.new('Shoe_'+S_,d); col.objects.link(q); smooth(q)
for o_ in list(bpy.context.selected_objects): 
    if not o_.name.startswith('Shoe_'): bpy.data.objects.remove(o_)
bpy.ops.wm.save_as_mainfile(filepath=S+'/stage/char.blend',compress=False); print([ (o.name,len(o.data.vertices)) for o in col.objects if o.type=='MESH' and not o.name.startswith('Button')])
