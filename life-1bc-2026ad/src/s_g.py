from kit import *
import lib
T0,T1=16.,18.5
LAMPS=[(s*12.,y) for y in(-9,3,15,27,39,51,63,75) for s in(-1,1)]
def lamp_on(y): return 16.0+max(0,(y+9))/12*.125
def cam(t):
    P=[(16.,(-10.4,-10.6,3.85)),(16.6,(-6.4,-15.4,3.2)),(17.4,(-1.4,-17.6,2.3)),(18.5,(1.2,-17.2,1.8))]; G=[(16.,(-12,-9,3.62)),(16.6,(-1.0,4,4.4)),(17.4,(3.4,10,5.2)),(18.5,(4.4,10,5.6))]
    a=16+2.5*(1-(1-prog(t,16,18.5))**1.7); p,g=catmull(P,a),catmull(G,a)
    q=sum(.05*math.exp(-12*(t-h)) for h in(16.75,17,17.25,17.5) if t>=h); return dict(pos=(p[0],p[1],p[2]+q*math.sin(t*90)),tgt=g,lens=24,fstop=lerp(2.,8,ss(prog(t,16,17))),focus=lerp(2.2,24,ss(prog(t,16.05,16.6))),roll=lerp(4,0,ss(prog(t,16,17.3))))
def facade_rows(f0,f1,win,dark=False):
    K=asset('modular_urban_apartments_facade'); K={k:v for k,v in K.items() if v.type=='MESH'}; [bake_mod(o) for k,o in K.items() if o.modifiers and k.startswith(('wall_window_centered_large','window_centered_large','wall_window_centered_double','window_centered_double','wall_door_centered_large','door_centered_large','crown_standard_standard','cornice_standard_standard','base_standard','dado_standard_standard','wall_standard_standard'))]
    r=random.Random(8); tints=[(1.,.62,.5),(.55,.5,.5),(1.05,.95,.8),(.62,.42,.36),(.85,.78,.72),(.45,.4,.42)]; H0=[]
    def bx(o): b=np.array(o.bound_box); return b.min(0),b.max(0)
    ref=bx(K['wall_window_centered_large_01']); dx=-ref[0][0]
    for side in(-1,1):
        y=-34
        while y<96:
            nx=r.choice([3,4,4,5]); fl=r.choice([4,5,5,6,7]); P=[]; ty=r.choice(['large','double']); k=r.choice('123')
            for f in range(fl):
                for i in range(nx):
                    a=('wall_door_centered_large_01','door_centered_large_01') if f==0 and i==nx//2 else (f'wall_window_centered_{ty}_0{k}',f'window_centered_{ty}_0{k}')
                    for n in a: P.append(at(K[n],(i*3+dx,0,.5+f*3)))
            for i in range(nx):
                for n,z in(('crown_standard_standard_01',.5+fl*3),('cornice_standard_standard_01',.5+fl*3)): P.append(at(K[n],(i*3+dx,0,z)))
            o=link(join(P,'apt')); t=tints[r.randrange(6)]
            for q,m in enumerate(list(o.data.materials)):
                if m and 'glass' not in m.name.lower() and 'window' not in m.name.lower() and 'door' not in m.name.lower(): m2=m.copy(); tintmat(m2,tuple(c*(.8 if not dark else .7) for c in t)); o.data.materials[q]=m2
            L=nx*3; M=(Matrix.Translation((-17,y,0))@Matrix.Rotation(math.pi/2,4,'Z')) if side<0 else (Matrix.Translation((17,y+L,0))@Matrix.Rotation(-math.pi/2,4,'Z')); o.matrix_world=M
            b=link(box(L-.02,12,fl*3+.9,WALL)); b.matrix_world=M@Matrix.Translation((L/2,6.55,0)); pl=link(box(L,.6,.55,WALL)); pl.matrix_world=M@Matrix.Translation((L/2,.2,0))
            for f in range(fl):
                for i in range(nx):
                    if r.random()<.62:
                        w=link(mesh('win',[(-1.05,.42,.3),(1.05,.42,.3),(1.05,.42,2.75),(-1.05,.42,2.75)],[(0,1,2,3)],[win[r.randrange(len(win))]])); w.matrix_world=M@Matrix.Translation((i*3+1.5,0,.5+f*3))
            y+=L+(0 if r.random()<.75 else 2.2)
def bulbs(ch,font,size,step=.36,inset=.17):
    from PIL import Image,ImageDraw,ImageFont; import cv2
    f=ImageFont.truetype(f'{ROOT}/fonts/{font}.ttf',600); b=f.getbbox(ch); im=Image.new('L',(b[2]-b[0]+40,b[3]-b[1]+40)); ImageDraw.Draw(im).text((20-b[0],20-b[1]),ch,font=f,fill=255); a=np.array(im); px=size/(b[3]-b[1]); d=cv2.distanceTransform((a>127).astype(np.uint8),cv2.DIST_L2,5)*px; out=[]
    for c in cv2.findContours((d>inset).astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)[0]:
        c=c[:,0].astype(float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(np.r_[c,c[:1]],axis=0).T))]*px; n=max(1,round(s[-1]/step)); 
        if s[-1]<step: continue
        cc=np.r_[c,c[:1]]; u=np.arange(n)/n*s[-1]; out+=list(zip(np.interp(u,s,cc[:,0]),np.interp(u,s,cc[:,1])))
    q=np.array(out); keep=[]; 
    for p in q*px:
        if all(np.hypot(*(p-k))>step*.62 for k in keep): keep.append(p)
    q=np.array(keep); w=(a.shape[1])*px/2; return [(x-w,(a.shape[0]-20)*px-y) for x,y in q]
def street(f0,f1,on=True):
    global WALL; WALL=mat('sidewall',(.05,.035,.03),.9)
    g=pbr('cobblestone_floor_08',.28,tint=(.30,.30,.33),rough=.55,bump=.8,spec=.6); nt=g.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); ge=N.new('ShaderNodeNewGeometry'); nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.32; nz.inputs['Detail'].default_value=4; L.new(ge.outputs['Position'],nz.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.46; r.color_ramp.elements[1].position=.58; L.new(nz.outputs[0],r.inputs[0]); x=N.new('ShaderNodeMix'); src=b.inputs['Roughness'].links[0].from_socket; L.new(r.outputs[0],x.inputs[0]); x.inputs[2].default_value=.05; L.new(src,x.inputs[3]); L.new(x.outputs[0],b.inputs['Roughness']); bp=next(n for n in N if n.type=='BUMP'); mm=N.new('ShaderNodeMath'); mm.operation='MULTIPLY'; mm.inputs[1].default_value=.45; L.new(r.outputs[0],mm.inputs[0]); L.new(mm.outputs[0],bp.inputs['Strength'])
    link(mesh('road',[(-60,-60,0),(60,-60,0),(60,140,0),(-60,140,0)],[(0,1,2,3)],[g])); pv=pbr('castle_brick_07',.4,tint=(.5,.48,.48),rough=.7)
    for s in(-1,1): o=link(bmod(box(4.2,190,.16,pv),.03)); o.location=(s*14.8,35,0)
    ring=link(lathe([(2.7,0),(2.7,.45),(2.62,.52),(2.2,.52),(2.15,.42)],64,pbr('marble_cliff_01',.5,tint=(.8,.78,.75)),smooth=False)); soil=link(lathe([(2.2,.36),(1.2,.42),(.001,.46)],40,pbr('brown_mud_leaves_01',.6,tint=(.6,.55,.5)))); 
    T=tree((0,0,.32),2.25,1.9); return T
def build(f0,f1):
    set_fog(D=.0085,k=.05,amb=(.035,.055,.13),sun=(.30,.17,.10),g=3,sundir=(0,1,.02),base=0); sky('kloppenheim_02_puresky',.30,2.5,sun_az=-60,tint=(.55,.75,1.5),fogk=.9)
    T=street(f0,f1); cols=((1,.62,.26),(1,.74,.42),(1,.52,.18),(.95,.80,.58)); win=[emis(f'w{k}',c,6) for k,c in enumerate(cols*2)]
    for k,m in enumerate(win): e=m.node_tree.nodes['em'].inputs[1]; t0=16.25+k*.125; bakeval(e,f0,f1,lambda t,t0=t0,k=k:(3.2+1.6*(k%3))*(0 if t<t0 else 1),idb=m.node_tree)
    facade_rows(f0,f1,win)
    a=list(asset('street_lamp_01').values())[0]; bb=np.array(a.bound_box); 
    for m in a.data.materials: print('LAMPMAT',m.name)
    for y in sorted({y for _,y in LAMPS}):
        gl=emis(f'globe{y}',(1,.66,.32),0); t0=lamp_on(y); fl=lambda t,t0=t0:0 if t<t0 else (1 if t>t0+.12 else (1.6 if int(t*30)%2 else .35)); bakeval(gl.node_tree.nodes['em'].inputs[1],f0,f1,lambda t:60*fl(t),idb=gl.node_tree)
        for s in(-1,1):
            inst(a,(s*12.,y,.12),(0,0,0),1.12); o=link(lathe([(.001,-.13),(.10,-.09),(.14,0),(.10,.09),(.001,.13)],20,gl)); o.location=(s*12.,y,.12+3.55*1.0); 
            if y<60: p=point((s*12.,y,3.62),1,(1,.60,.28),.16); bakeval(p.data,f0,f1,lambda t:1300*fl(t),'energy',p.data)
    red=mat('lacquer',(.30,.012,.016),.22,coat=1.); gold=mat('trim',(.95,.62,.25),.2,1.); bm={}
    D,_=digits('1925','big-shoulders-display-900',6.0,1.0,.09,red,gap=.10); chs='1925'; sph=lathe([(.001,-.085),(.05,-.07),(.085,0),(.05,.07),(.001,.085)],10,None); sph.data.materials.append(red)
    for i,(o,x) in enumerate(D):
        link(o); o.location=(x+9.2,11,.55); ed=link(bpy.data.objects.new('rim',o.data.copy())); ed.data.materials.clear(); ed.data.materials.append(gold); ed.location=(x+9.2,11.55,.40); ed.scale=(1.045,.6,1.045)
        t0=16.75+.25*i; pts=bulbs(chs[i],'big-shoulders-display-900',6.0); G=[[],[],[]]
        for k,(bx_,bz) in enumerate(pts): G[k%3].append(at(sph,(bx_,-.60,bz)))
        for k in range(3):
            m=emis(f'b{i}{k}',(1,.72,.36),0); bakeval(m.node_tree.nodes['em'].inputs[1],f0,f1,lambda t,k=k,t0=t0:0 if t<t0 else 13+15*(int(t*8)%3==k)+60*math.exp(-9*(t-t0)),idb=m.node_tree); j=link(join(G[k],'bulbs')); j.data.materials.clear(); j.data.materials.append(m); j.location=(x+9.2,11,.55); j.visible_shadow=False
        p=area((x+9.2,8.6,3.4),(x+9.2,3,.5),(2.4,5),1,(1,.68,.34)); bakeval(p.data,f0,f1,lambda t,t0=t0:0 if t<t0 else 520+900*math.exp(-9*(t-t0)),'energy',p.data)
    # festoon lights through the tree
    fm=emis('fest',(1,.70,.36),0); bakeval(fm.node_tree.nodes['em'].inputs[1],f0,f1,lambda t:0 if t<17.75 else 20+50*math.exp(-8*(t-17.75)),idb=fm.node_tree); r=random.Random(3); Q=[]
    for k in range(230): a_=r.uniform(0,6.283); rr=3.9*math.sqrt(r.random()); z=5.0+r.uniform(-1.4,4.6)*(1-rr/7); Q.append(at(sph,(rr*math.cos(a_)+.3,rr*math.sin(a_),z),scale=.75))
    j=link(join(Q,'fest')); j.data.materials.clear(); j.data.materials.append(fm); p=point((0,-.5,6.6),1,(1,.66,.32),1.6); bakeval(p.data,f0,f1,lambda t:0 if t<17.75 else 700+900*math.exp(-8*(t-17.75)),'energy',p.data)
