from kit import *
import lib; from s_j import uvsphere,earth_mat,atmo
T0,T1=27.,28.5; R=10.
def ll(lat,lon,r=R): a,b=math.radians(lat),math.radians(lon); return Vector((math.cos(a)*math.cos(b),math.cos(a)*math.sin(b),math.sin(a)))*r
HOME=(35.5,24.0)
SD=ll(4,139,1).normalized()
def cam(t):
    u=prog(t,27,28.5); a=1-(1-u)**1.7; h=lerp(14.2,30.5,a); d=ll(lerp(30,24,a),lerp(21,34,a),1); up=ll(HOME[0],HOME[1],1)
    p=d*h; g=ll(lerp(34,14,a),lerp(23,44,a),lerp(10,2.2,a)); return dict(pos=tuple(p),tgt=tuple(g),lens=lerp(30,40,a),fstop=64,focus=20,roll=lerp(-16,-6,a))
CITIES=[(51.5,-.1),(48.9,2.4),(52.5,13.4),(41.9,12.5),(40.4,-3.7),(55.8,37.6),(41,29),(30,31.2),(25.2,55.3),(19,72.9),(28.6,77.2),(6.5,3.4),(-1.3,36.8),(-26.2,28),(24.7,46.7),(35.7,51.4),(39.9,116.4),(13.7,100.5),(1.35,103.8),(9,38.7),(33.6,-7.6),(59.3,18),(-33.9,18.4),(31.2,121.5),(15.5,32.5),(14.7,-17.4)]
def build(f0,f1):
    lib.FOG=None; flat_world((0,0,0),0); sun(0,0,1); s=bpy.data.objects['Sun']; s.data.energy=5.5; s.data.color=(1,.95,.9); s.rotation_quaternion=SD.to_track_quat('Z','Y')
    e=link(lathe([(R*math.sin(a),-R*math.cos(a)) for a in np.linspace(.001,math.pi-.001,140)],280,earth_mat(SD,night=9.,day=.8,clouds=.8))); uvsphere(e,R); link(atmo(R*1.016,SD,(.20,.48,1.),5.,3.4,.035))
    # a web of light from home to everywhere
    m=emis('arc',(1,.60,.22),6); m['fog']=1; m2=emis('arc2',(.35,.70,1.),5); m2['fog']=1; q=random.Random(4); E=[(HOME,c) for c in CITIES]+[(CITIES[a],CITIES[b]) for a,b in((5,16),(9,18),(8,9),(23,18),(16,23))]
    for k,(a,b) in enumerate(E):
        A,B=ll(*a,1),ll(*b,1); w=A.angle(B); n=40; c=bpy.data.curves.new('arc','CURVE'); c.dimensions='3D'; sp=c.splines.new('POLY'); sp.points.add(n); hh=.08+.30*w
        for i in range(n+1): u=i/n; p=(A*math.sin((1-u)*w)+B*math.sin(u*w))/math.sin(w)*(R*(1+.0015)+hh*4*u*(1-u)*1.6); sp.points[i].co=(*p,1)
        c.bevel_depth=.006; c.bevel_resolution=1; c.materials.append(m if k<len(CITIES) else m2); o=link(bpy.data.objects.new('arc',c)); t0=27.02+(.012*k if k<len(CITIES) else .45+.03*(k-len(CITIES)))
        for f in range(f0-1,f1+2): c.bevel_factor_end=out3(prog(f/FPS,t0,t0+.55)); c.keyframe_insert('bevel_factor_end',frame=f)
        linear(c)
    dm=emis('node',(1,.80,.5),40); dm['fog']=1; sph=lathe([(.001,-.03),(.022,-.02),(.03,0),(.022,.02),(.001,.03)],10,dm); link(join([at(sph,tuple(ll(*c,R*1.002))) for c in CITIES+[HOME]],'nodes'))
