import sys,os,json,subprocess,glob,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
BASISU='/home/user/binomialllc/basis_universal/bin/basisu'
def enc(r,m): return np.where(m>.5,r*.5,.5+.5*(1-r))
def ktx(arr,out,srgb,q='160'):
    os.makedirs(os.path.dirname(out),exist_ok=True); p=out+'.png'; Image.fromarray(arr).save(p,compress_level=1)
    r=subprocess.run([BASISU,'-ktx2',p,'-output_file',out,'-mipmap','-q',q,'-comp_level','1','-no_multithreading']+([] if srgb else ['-linear']),capture_output=True,text=True); os.remove(p)
    if not os.path.exists(out): print('FAIL',out,r.stdout[-300:])
def im(p,s,mode='RGB'): return np.asarray(Image.open(p).convert(mode).resize((s,s),Image.LANCZOS)).astype(np.float32)/255
def nsplit(n): n=(n*255).astype(np.uint8); return np.stack([n[...,0]]*3+[n[...,1]],-1)
info={}
def prop(k,m,OUT='/home/user/code/assets/ptex/'):
    s=m['size']; bf=m['bf']
    if m['color']: c=im(m['color'],s,'RGBA' if m['cut'] else 'RGB')
    else: c=np.ones((s,s,3),np.float32)*np.array(bf[:3],np.float32)**(1/2.2)
    if m.get('alpha'):
        from scipy.ndimage import distance_transform_edt as edt
        al=im(m['alpha'],s)[...,0]; _,(iy,ix)=edt(al<.5,return_indices=True); c=np.dstack([c[...,:3][iy,ix],al]); m['cut']=True
    if m['cut'] and c.shape[2]<4: m['cut']=False
    if m['cut'] and c.shape[2]==4 and c[...,3].min()>.98: m['cut']=False; c=c[...,:3]
    if m['arm']: a=im(m['arm'],s); ao,r,mt=a[...,0],a[...,1],a[...,2]
    else: ao=np.ones((s,s));r=np.full((s,s),m['rf']);mt=np.full((s,s),m['mf'] if m['mf']<1 else 0)
    rgb=c[...,:3]*(.45+.55*ao)[...,None]; A=c[...,3] if m['cut'] else enc(np.clip(r,.05,1),mt)
    n=im(m['nor'],s) if m['nor'] else np.tile(np.float32([.5,.5,1]),(s,s,1))
    ktx((np.clip(np.dstack([rgb,A]),0,1)*255).astype(np.uint8),OUT+k+'.c.ktx2',1); ktx(nsplit(n),OUT+k+'.n.ktx2',0)
    w=A if m['cut'] else np.ones((s,s)); al=((rgb**2.2)*w[...,None]).sum((0,1))/max(w.sum(),1); return k,dict(cut=bool(m['cut']),rough=round(float(r.mean()),2),albedo=[round(float(x),4) for x in al])
def surf(k,s=1024,OUT='/home/user/code/assets/stex/',q='190'):
    if os.path.isdir('tex/'+k): d,n,m=[f'tex/{k}/{x}.jpg' for x in 'dnm']; a=im(m,s); ao,r,mt=a[...,0],a[...,1],a[...,2]
    else:
        g=lambda t:(glob.glob(f'acg/{k}/*_{t}.jpg') or [None])[0]; d,n=g('Color'),g('NormalGL'); r=im(g('Roughness'),s)[...,0]; mt=im(g('Metalness'),s)[...,0] if g('Metalness') else np.zeros((s,s)); ao=im(g('AmbientOcclusion'),s)[...,0] if g('AmbientOcclusion') else np.ones((s,s))
    c=im(d,s)*(.5+.5*ao)[...,None]; ktx((np.clip(np.dstack([c,enc(np.clip(r,.05,1),mt)]),0,1)*255).astype(np.uint8),OUT+k+'.c.ktx2',1,q); ktx(nsplit(im(n,s)),OUT+k+'.n.ktx2',0,q)
    return k,dict(rough=round(float(r.mean()),2),metal=round(float(mt.mean()),2),albedo=[round(float(x),4) for x in (c**2.2).mean((0,1))])
def job(j):
    try: return surf(j[1]) if j[0]=='s' else prop(j[1],j[2])
    except Exception as e: print('ERR',j[1],repr(e)[:100]); return j[1],{}
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    w=sys.argv[1]; k,n=int(sys.argv[2]) if len(sys.argv)>2 else 0,int(sys.argv[3]) if len(sys.argv)>3 else 1
    if w=='p': J=[('p',k_,m) for k_,m in json.load(open('propmats.json')).items()]; f='info_p.json'
    else: J=[('s',x) for x in open('surf.txt').read().split()]; f='info_s.json'
    with ProcessPoolExecutor(4) as e: R=dict(e.map(job,J[k::n]))
    old=json.load(open(f)) if os.path.exists(f) else {}; old.update(R); json.dump(old,open(f,'w')); print(len(R),'done')
