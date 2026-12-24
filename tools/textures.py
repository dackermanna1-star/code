"""usage: textures.py <scene> [<scene>...]  — builds GPU-compressed texture packs for the materials used by exported scenes.
albedo -> ETC1S ; packed (normal.x, normal.y, roughness, metalness) -> UASTC. Packs: assets/tex_<n>.bin + assets/textures.json"""
import sys, os, json, subprocess, hashlib, numpy as np, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__)); from geo import RAW; from PIL import Image
from materials import NEUTRAL
Image.MAX_IMAGE_PIXELS=None
AS=os.path.join(os.path.dirname(__file__),'..','assets'); TK=os.environ['TOKTX']; CA=f'{RAW}/ktx'; os.makedirs(CA,exist_ok=True)
BIG={'WoodFloor040','gen_travtile','gen_marbletile','Travertine001','Marble012','gen_books','european_walnut_veneer_04','WoodFloor051','forest_leaves_03','forest_floor','coast_sand_01','snow_02','grass_path_2','diagonal_parquet','plank_flooring_02','gen_labels'}
SMALL={'gen_mags','gen_paper','Carpet016x','Tiles107','Leather026','Fabric030','Fabric018','Concrete031','denim_fabric','Metal009x'}
def load(p,size,mode='RGB'):
    return np.asarray(Image.open(p).convert(mode).resize((size,size),Image.LANCZOS)).astype('u1')
def toktx(png,out,kind,srgb,mips=True):
    a=[TK,'--t2']+(['--genmipmap','--filter','lanczos4'] if mips else [])+['--assign_oetf','srgb' if srgb else 'linear','--assign_primaries','none' if not srgb else 'bt709']
    a+=['--encode','etc1s','--clevel','3','--qlevel','220'] if kind=='etc' else ['--encode','uastc','--uastc_quality','1','--uastc_rdo_l','1.6','--uastc_rdo_d','8192','--zcmp','19']
    env={**os.environ,'LD_LIBRARY_PATH':os.path.dirname(TK)}; r=subprocess.run(a+['--threads','1',out+'.tmp.ktx2',png],env=env,capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr[-300:]+' '.join(a))
    os.replace(out+'.tmp.ktx2',out)
def job(x):
    name,kind,src,size=x; key=hashlib.md5(json.dumps([name,kind,src,size,2]).encode()).hexdigest()[:16]; out=f'{CA}/{key}.ktx2'
    if os.path.exists(out): return name,out
    png=f'{CA}/{key}.png'
    if kind=='d':
        im=Image.open(src['diff']); alpha=src.get('alpha'); im=im.convert('RGBA' if alpha else 'RGB')
        a=np.asarray(im.resize((size,size),Image.LANCZOS)).astype('f4')
        if src.get('ao'): ao=load(src['ao'],size,'RGB')[...,0:1].astype('f4')/255; a[...,:3]*=.55+.45*ao
        if src.get('neutral'):
            q=np.clip(a[...,:3]/255,0,1); L=np.where(q<=.04045,q/12.92,((q+.055)/1.055)**2.4); m=L.reshape(-1,3).mean(0); L=np.clip(L/m*.80,0,1); a[...,:3]=np.where(L<=.0031308,L*12.92,1.055*L**(1/2.4)-.055)*255
        Image.fromarray(np.clip(a,0,255).astype('u1')).save(png); toktx(png,out,'etc' if not alpha else 'uastc',True)
    else:
        n=load(src['nor'],size).astype('u1') if src.get('nor') else np.full((size,size,3),128,'u1'); r=load(src['rough'],size,'RGB')[...,src.get('rc',0)] if src.get('rough') else np.full((size,size),255,'u1'); m=load(src['metal'],size,'RGB')[...,src.get('mc',0)] if src.get('metal') else np.full((size,size),255,'u1')
        Image.fromarray(np.dstack([n[...,0],n[...,1],r,m])).save(png); toktx(png,out,'uastc',False)
    os.remove(png); return name,out
jobs={}; order=[]
def add(n,k,s,z):
    if n not in jobs: jobs[n]=(n,k,s,z); order.append(n)
for sc in sys.argv[1:]:
    J=json.load(open(f'{AS}/{sc}.json')); 
    for m,d in sorted(J['mats'].items(),key=lambda q:-q[1].get('size',9)):
        if d.get('model'):
            dr=f"{RAW}/models/{d['dir']}"; s=d['size']; z=1024 if s>1.1 else 512 if s>.12 else 256; z=min(z,1024)
            if any(q in m for q in('drone_rock','boulder_0','bark','trunk','whale','rock_face')): z=1024
            alpha=d['alpha'] in('MASK','BLEND') and not d['glass'] 
            if d['diff']: add(m+'|d','d',dict(diff=f"{dr}/{d['diff']}",ao=f"{dr}/{d['arm']}" if d['arm'] else None,alpha=alpha),z)
            if d['nor'] or d['arm']: add(m+'|n','n',dict(nor=f"{dr}/{d['nor']}" if d['nor'] else None,rough=f"{dr}/{d['arm']}" if d['arm'] else None,rc=1,metal=f"{dr}/{d['arm']}" if d['arm'] else None,mc=2),z)
        elif d.get('t'):
            t=d['t']; p=f'{RAW}/tex/{t}'; z=2048 if t in BIG else 512 if t in SMALL else 1024; e=lambda q: f'{p}/{q}.jpg' if os.path.exists(f'{p}/{q}.jpg') else None; arm=e('arm')
            if e('diff'): add(t+'|d','d',dict(diff=e('diff'),**({'neutral':1} if t in NEUTRAL else {})),z)
            if e('nor'): add(t+'|n','n',dict(nor=e('nor'),rough=arm or e('rough'),rc=1 if arm else 0,metal=arm,mc=2),min(z,1024) if t in('gen_books','gen_labels') else z)
if __name__=='__main__':
    add('gen_smudge|n','n',dict(rough=f'{RAW}/tex/gen_smudge/rough.jpg'),1024)
    with cf.ThreadPoolExecutor(4) as ex: done=dict(ex.map(job,[jobs[n] for n in order]))
    old=json.load(open(f'{AS}/textures.json')) if False else {}; idx={}; packs=[bytearray()]
    for n in order:
        b=open(done[n],'rb').read()
        if len(packs[-1])+len(b)>12e6 and len(packs[-1]): packs.append(bytearray())
        while len(packs[-1])%16: packs[-1].append(0)
        idx[n]=[len(packs)-1,len(packs[-1]),len(b)]; packs[-1]+=b
    import glob; [os.remove(f) for f in glob.glob(f'{AS}/tex_*.bin')]
    for i,b in enumerate(packs): open(f'{AS}/tex_{i:02d}.bin','wb').write(b)
    json.dump(dict(packs=[len(b) for b in packs],idx=idx),open(f'{AS}/textures.json','w'),separators=(',',':')); print(len(idx),'textures',len(packs),'packs %.1f MB'%(sum(map(len,packs))/1e6))
