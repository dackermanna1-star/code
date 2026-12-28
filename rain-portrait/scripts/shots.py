import sys,time; sys.path.insert(0,'/tmp/rainscene')
from lib import *
# name:(loc,target,lens,fstop,focus point or None=target,(w,h))
SH={
 'hero':((0,-5.45,1.10),None,60,2.6,(0,-.05,1.35),(1376,768)),
 'port':((-.60,-1.85,1.52),(.01,-.02,1.475),112,5.0,(-.03,-.09,1.55),(1100,1376)),
 'low':((.95,-2.75,.24),(.10,0,.90),27,3.2,(0,-.05,1.2),(1376,768)),
 'back':((1.75,3.9,1.55),(.10,0,1.02),55,2.0,(0,.05,1.3),(1376,768)),
 'shoes':((-.42,-1.30,.30),(.03,-.04,.115),52,4.0,(-.07,-.14,.08),(1376,768)),
 'hand':((1.02,-1.42,1.00),(.425,-.10,.875),100,3.5,(.40,-.13,.86),(1376,768)),
 'wide':((-2.7,-5.2,1.55),(.75,1.4,1.10),28,4.0,(0,0,1.1),(1376,768)),
}
CLEAR={'shoes':(.20,.16),'low':(.22,.16),'hand':(.15,.05),'back':(.25,.06),'wide':(.35,.10)}
def tread(loc,foc,r0,k):
    # flatten plants standing between the lens and the subject
    a=np.array(loc[:2]); b=np.array(foc[:2]); D=np.linalg.norm(b-a); d=(b-a)/D; tot=0
    for o in bpy.data.objects:
        if not o.name.startswith('SC_') or 'scl' not in o.data.attributes: continue
        n=len(o.data.vertices); co=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',co); p=co.reshape(-1,3)[:,:2]-a; s_=p@d; l=np.abs(p@np.array([-d[1],d[0]])); m=(s_>-.5)&(s_<D-.10)&(l<r0+k*np.maximum(s_,0))
        if not m.any(): continue
        at=o.data.attributes['scl']; q=np.empty(n,np.float32); at.data.foreach_get('value',q); q[m]*=((.45 if loc[2]<.9 else 1.) if any(t in o.name for t in('short','clover')) else .0005); at.data.foreach_set('value',q); o.data.update_tag(); tot+=int(m.sum())
    print('trodden',tot)
def setup(n,scale=1.,spp=32,thr=.03):
    s=bpy.context.scene; loc,tgt,lens,fs,foc,(w,h)=SH[n]
    c=bpy.data.objects.new('cam_'+n,bpy.data.cameras.new('cam_'+n)); s.collection.objects.link(c); s.camera=c; c.data.lens=lens; c.data.sensor_width=36; c.data.clip_start=.02; c.data.clip_end=5000
    c.location=loc; L=Vector(loc)
    if h>w: c.data.sensor_fit='VERTICAL'; c.data.sensor_height=36
    if tgt is None: # hero: level camera with lens shift, horizon at image y=285/768
        c.rotation_euler=(math.pi/2,0,0); c.data.shift_y=-(384-285)/1376; c.data.shift_x=.0
    else: c.rotation_euler=(Vector(tgt)-L).to_track_quat('-Z','Y').to_euler()
    if n in CLEAR: tread(loc,foc,*CLEAR[n])
    R_=bpy.data.objects['Rain'].data; nv=len(R_.vertices); co=np.empty(nv*3,np.float32); R_.vertices.foreach_get('co',co); al=np.empty(nv,np.float32); at=R_.attributes['al']; at.data.foreach_get('value',al); dd=np.linalg.norm(co.reshape(-1,3)-np.array(loc,np.float32),axis=1); al*=np.clip((dd-(3.2 if n=='back' else 1.9 if n in('hero','low','wide') else .75))/.5,0,1); 
    # no streaks across the face: clear a narrow tunnel from the lens to the head
    hd=np.array([-.01,-.08,1.575]); a_=np.array(loc); dv=hd-a_; Dh=np.linalg.norm(dv); dv/=Dh; pq=co.reshape(-1,3)-a_; s_=pq@dv; ld=np.linalg.norm(pq-s_[:,None]*dv,axis=1); al[(s_>0)&(s_<Dh+.05)&(ld<.045+.10*s_/Dh)]=0; al=al.reshape(-1,8); al[(al==0).sum(1)>4]=0; al=al.ravel(); at.data.foreach_set('value',al)
    # close the pinhole gap at the top of the inseam
    v_=[];f_=[]
    for i in range(9):
        for j in range(16): t_,p_=math.pi*i/8,2*math.pi*j/16; v_.append((.013*math.sin(t_)*math.cos(p_),.045*math.sin(t_)*math.sin(p_),.747+.024*math.cos(t_)))
    for i in range(8):
        for j in range(16): f_.append((i*16+j,(i+1)*16+j,(i+1)*16+(j+1)%16,i*16+(j+1)%16))
    if n!='back': g_=new_mesh('Inseam',v_,f_); smooth(g_); g_.data.materials.append(bpy.data.materials['BlackDenim'])
    f=c.matrix_world; bpy.context.view_layer.update(); fw=c.matrix_world.to_3x3()@Vector((0,0,-1)); c.data.dof.use_dof=True; c.data.dof.focus_distance=(Vector(foc)-L).dot(fw); c.data.dof.aperture_fstop=fs
    r=s.render; r.engine='CYCLES'; r.resolution_x=int(w*scale); r.resolution_y=int(h*scale); r.resolution_percentage=100; r.use_persistent_data=False
    y=s.cycles; y.device='CPU'; y.samples=spp; y.use_adaptive_sampling=True; y.adaptive_threshold=thr; y.use_denoising=True; y.denoiser='OPENIMAGEDENOISE'; y.max_bounces=6; y.diffuse_bounces=2; y.glossy_bounces=3; y.transmission_bounces=5; y.transparent_max_bounces=16; y.caustics_reflective=False; y.caustics_refractive=False; y.sample_clamp_indirect=6; y.blur_glossy=.5
    try: s.cycles_curves.shape='RIBBONS'
    except Exception as e: print(e)
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=.16; return c
if __name__=='__main__':
    n,scale,spp=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]); out=sys.argv[4] if len(sys.argv)>4 else n; bl=sys.argv[5] if len(sys.argv)>5 else 'scene'
    bpy.ops.wm.open_mainfile(filepath=f'{S}/stage/{bl}.blend'); setup(n,scale,spp,.02 if spp>40 else .03)
    if len(sys.argv)>6:
        x0,y0,x1,y1=map(float,sys.argv[6].split(',')); r=bpy.context.scene.render; r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,1-y1,1-y0
    t=time.time(); bpy.context.scene.render.filepath=f'{S}/out/{out}.png'; bpy.ops.render.render(write_still=True); print('TIME',time.time()-t)
