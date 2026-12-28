import sys; sys.path.insert(0,'/tmp/rainscene')
from lib import *; reset()
from mpfb_boot import *
import glob
md=TargetService.get_default_macro_info_dict()
md.update(gender=0.0,age=0.52,muscle=0.52,weight=0.45,proportions=0.72,height=0.50,cupsize=0.42,firmness=0.6); md['race']={'asian':0.0,'caucasian':1.0,'african':0.0}
bm=HumanService.create_human(macro_detail_dict=md); bm.name='Human'
T=LocationService.get_mpfb_data('targets')
def tgt(frag,w):
    fs=[f for f in glob.glob(T+'/**/*.target.gz',recursive=True) if os.path.basename(f)==frag+'.target.gz']
    assert fs,frag
    TargetService.load_target(bm,fs[0],weight=w)
# face shape: soft oval, full cheeks, small rounded nose, defined jaw
for f,w in [('head-oval',.35),('head-round',.15),('head-age-decr',.25),('nose-scale-horiz-decr',.15),('nose-point-up',.25),('nose-hump-decr',.4),('nose-scale-vert-decr',.15),
            ('l-cheek-volume-incr',.25),('r-cheek-volume-incr',.25),('l-cheek-bones-incr',.3),('r-cheek-bones-incr',.3),('chin-prominent-incr',.1),('chin-width-decr',.15),('mouth-scale-horiz-incr',.75),('mouth-upperlip-volume-decr',.75),('mouth-upperlip-height-decr',.65),('mouth-lowerlip-volume-decr',.6),('mouth-lowerlip-height-decr',.3),('mouth-angles-up',.10),('nose-scale-depth-decr',.10),('mouth-laugh-lines-in',.15)]: tgt(f,w)
FU={'eyeBlinkLeft':1,'eyeBlinkRight':1,'cheekSquintLeft':1.0,'cheekSquintRight':1.0,'mouthSmileLeft':.86,'mouthSmileRight':.82,'mouthUpperUpLeft':.88,'mouthUpperUpRight':.88,'mouthLowerDownLeft':.80,'mouthLowerDownRight':.80,'mouthStretchLeft':.12,'mouthStretchRight':.12,'jawOpen':.045,'mouthDimpleLeft':.3,'mouthDimpleRight':.3,'browInnerUp':.25,'browOuterUpLeft':.15,'browOuterUpRight':.15,'eyeSquintLeft':.3,'eyeSquintRight':.3,'noseSneerLeft':.12,'noseSneerRight':.12}
for k,w in FU.items(): TargetService.load_target(bm,UD+f'/targets/faceunits/{k}.target',weight=w,name=k)
rig=HumanService.add_builtin_rig(bm,'default'); rig.name='Rig'
def add(sub,typ,**k):
    f=glob.glob(UD+'/'+sub+'/*.mhclo'); assert f,sub
    return HumanService.add_mhclo_asset(f[0],bm,asset_type=typ,subdiv_levels=0,material_type='MAKESKIN',**k)
parts={}
for n,sub,t in [('Eyes','eyes/high-poly','Eyes'),('Teeth','teeth/teeth_base','Teeth'),('Tongue','tongue/tongue01','Tongue'),('Brows','eyebrows/eyebrow010','Eyebrows'),('Lashes','eyelashes/eyelashes02','Eyelashes')]:
    o=add(sub,t); o.name=n; parts[n]=o
print({k:(len(o.data.vertices),o.parent.name if o.parent else None,[m.type for m in o.modifiers]) for k,o in parts.items()})
print('height',verts(bm)[:13380,2].max(),[m.type for m in bm.modifiers])
bpy.ops.wm.save_as_mainfile(filepath=S+'/stage/human_rest.blend',compress=True)
