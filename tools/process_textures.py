"""Pack raw PBR maps into two textures per material and write assets/tex, assets/m, assets/textures.json
   *_d.webp : albedo (AO softly multiplied in, alpha when present)
   *_n.jpg  : normal.x, normal.y, roughness  (4:4:4 JPEG so channels stay independent)
   usage: python3 tools/process_textures.py <cache-dir>"""
import json,os,sys,glob
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from asset_list import *
C=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets')
os.makedirs(OUT+'/tex',exist_ok=True); os.makedirs(OUT+'/m',exist_ok=True)
def L(p,mode='RGB'): return np.asarray(Image.open(p).convert(mode)).astype(np.float32)/255
def rs(a,n): return a if a.shape[0]==n and a.shape[1]==n else np.asarray(Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((n,n),Image.LANCZOS)).astype(np.float32)/255
def u8(a): return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def pack(nor,rough): return np.stack([nor[...,0],nor[...,1],rough],-1)
# photographic grade: (saturation kept, target mean albedo) so scans shot under different light sit in one palette and match the albedo used by the light bake
GRADE={'mosaic':(.30,[.30,.52,.58]),'plaster':(.35,[.74,.715,.67]),'linen':(0,[.66,.62,.55]),'paving':(.55,[.50,.445,.365]),'oak':(.75,[.40,.28,.175]),'oakfloor':(.7,[.40,.295,.205]),'walnut':(.85,[.17,.098,.06]),'wool':(.5,[.42,.40,.37]),'concrete':(.4,[.42,.405,.37]),'boardconcrete':(.6,[.34,.325,.295]),'stackstone':(.55,[.25,.20,.155]),'terry':(0,[.70,.67,.62]),'teddy':(.6,[.58,.52,.44]),'carpet':(.6,[.06,.055,.055]),'velvet':(1,[.20,.028,.035]),'deck':(.5,[.24,.145,.085]),'leather':(.8,[.10,.05,.025]),'roofgravel':(.5,[.36,.33,.28])}
def grade(n,d):
    if n not in GRADE: return d
    sat,t=GRADE[n]; c=lin(np.clip(d,0,1)); l=(c@np.array([.2126,.7152,.0722],np.float32))[...,None]; c=l+(c-l)*sat; c=np.clip(c*(np.array(t,np.float32)/np.maximum(c.reshape(-1,3).mean(0),1e-4)),0,.97); return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
def tex(n):
    p=f'{C}/tex/{n}_'; d=L(p+'diff.jpg'); nor=L(p+'nor.jpg')
    if os.path.exists(p+'arm.jpg'): a=L(p+'arm.jpg'); ao,ro=a[...,0],a[...,1]
    else: ao=L(p+'ao.jpg','L') if os.path.exists(p+'ao.jpg') else np.ones(d.shape[:2],np.float32); ro=L(p+'rough.jpg','L')
    d=grade(n,rs(d,1024)*(rs(ao,1024)[...,None]**.55))
    u8(d).save(f'{OUT}/tex/{n}_d.webp',quality=84,method=6)
    u8(pack(rs(nor,1024),rs(ro,1024))).save(f'{OUT}/tex/{n}_n.jpg',quality=86,subsampling=0,optimize=True)
    m=lin(d).reshape(-1,3).mean(0); return n,{'mean':[round(float(x),4) for x in m],'rough':round(float(ro.mean()),3)}
def model(a):
    i,(t,px)=a; g=json.load(open(f'{C}/models/{i}/{i}.gltf')); img=[f"{C}/models/{i}/{x['uri']}" for x in g['images']]
    src=lambda r: img[g['textures'][r['index']]['source']]
    alph={os.path.basename(f)[6:-4].lower():f for f in glob.glob(f'{C}/models/{i}/alpha_*.png')}
    mats=[]
    for k,m in enumerate(g['materials']):
        p=m.get('pbrMetallicRoughness',{}); r={'name':m.get('name','')}
        nm=r['name'].lower()
        if 'baseColorTexture' in p:
            f=src(p['baseColorTexture']); d=L(f); al=None
            for key,af in alph.items():
                pre=key[:-5].strip('_')
                if (pre and pre in os.path.basename(f).lower()) or (pre=='' and i in PLANTS and 'dead' not in f): al=L(af,'L')
            a=L(src(p['metallicRoughnessTexture'])) if 'metallicRoughnessTexture' in p else None
            n=L(src(m['normalTexture'])) if 'normalTexture' in m else None
            if a is not None: d=d*(rs(a[...,0],d.shape[0])[...,None]**.5) if a.shape[0]==d.shape[0] else d
            d=rs(d,px)
            if al is not None:
                al=rs(al,px)
                if al.min()<.5: d=np.dstack([d,al]); r['alpha']=1
            u8(d).save(f'{OUT}/m/{i}_{k}_d.webp',quality=80,method=6); r['d']=1
            c=lin(d[...,:3]); w=(d[...,3]>.5) if d.shape[2]==4 else np.ones(c.shape[:2],bool); r['mean']=[round(float(x),4) for x in c[w].mean(0)]
            npx=px if (i in ROCKS or i in('mid_century_lounge_chair','modern_arm_chair_01')) else max(256,px//2)
            if n is not None:
                ro=a[...,1] if a is not None else np.full(n.shape[:2],.6,np.float32); me=a[...,2] if a is not None else np.zeros(n.shape[:2],np.float32)
                n,ro,me=rs(n,npx),rs(ro,npx),rs(me,npx); mm=float(me.mean())
                if mm>.04 and mm<.93: ro=np.clip(ro,0,.98)*.5+(me>.5)*.5; r['mixed']=1
                else: r['metal']=1 if mm>=.93 else 0
                u8(pack(n,ro)).save(f'{OUT}/m/{i}_{k}_n.jpg',quality=84,subsampling=0,optimize=True); r['n']=1
        else: r['color']=p.get('baseColorFactor',[1,1,1,1]); r['metal']=p.get('metallicFactor',1); r['rough']=p.get('roughnessFactor',1)
        if m.get('alphaMode')=='BLEND' and not r.get('alpha'): r['blend']=1
        if 'KHR_materials_transmission' in m.get('extensions',{}): r['glass']=1
        if 'emissiveTexture' in m or 'emissiveFactor' in m: r['emit']=1
        mats.append(r)
    return i,mats
if __name__=='__main__':
    with ProcessPoolExecutor(4) as e:
        T=dict(e.map(tex,TEXTURES)); M=dict(e.map(model,{**PROPS,**ROCKS,**PLANTS}.items()))
    json.dump({'tex':T,'models':M},open(f'{C}/materials.json','w'),indent=0)
    json.dump(T,open(f'{OUT}/textures.json','w'))
    os.system(f'du -sh {OUT}/tex {OUT}/m')
