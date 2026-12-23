import sys,os,json,glob,subprocess; sys.path.insert(0,'py')
import numpy as np
from numba import njit
from PIL import Image
RB='/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/'
BASISU='/home/user/binomialllc/basis_universal/bin/basisu'
OUT='/home/user/code/assets/chars/'
@njit(cache=True)
def raster(uv,tri,attr,W,H):
    K=attr.shape[1]; out=np.zeros((H,W,K),np.float32); m=np.zeros((H,W),np.uint8)
    for t in range(tri.shape[0]):
        a,b,c=tri[t]; x0,y0=uv[a,0]*W-.5,uv[a,1]*H-.5; x1,y1=uv[b,0]*W-.5,uv[b,1]*H-.5; x2,y2=uv[c,0]*W-.5,uv[c,1]*H-.5
        d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-9: continue
        for y in range(max(0,int(min(y0,y1,y2))-1),min(H,int(max(y0,y1,y2))+3)):
            for x in range(max(0,int(min(x0,x1,x2))-1),min(W,int(max(x0,x1,x2))+3)):
                w1=((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/d; w2=((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/d; w0=1-w1-w2
                e=.04 if m[y,x]==0 else -1e-6
                if w0>=-e and w1>=-e and w2>=-e:
                    for k in range(K): out[y,x,k]=w0*attr[a,k]+w1*attr[b,k]+w2*attr[c,k]
                    m[y,x]=1
    return out,m
@njit(cache=True)
def hsh(i,j,k,s):
    n=(i*374761393+j*668265263+k*2147483647+s*1274126177)&0x7fffffff; n=((n^(n>>13))*1274126177)&0x7fffffff; return ((n^(n>>16))&0xffff)/65535.
@njit(cache=True)
def vnoise(P,f,s):
    H,W,_=P.shape; o=np.zeros((H,W),np.float32)
    for y in range(H):
        for x in range(W):
            a=P[y,x,0]*f+100;b=P[y,x,1]*f+100;c=P[y,x,2]*f+100; i=int(a);j=int(b);k=int(c);a-=i;b-=j;c-=k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);v=0.
            for di in range(2):
                for dj in range(2):
                    for dk in range(2): v+=(a if di else 1-a)*(b if dj else 1-b)*(c if dk else 1-c)*hsh(i+di,j+dj,k+dk,s)
            o[y,x]=v
    return o
def fbm(P,f,s,o=4,g=.5):
    r=0;a=1;t=0
    for i in range(o): r=r+a*vnoise(P,f*2**i,s+i*17); t+=a; a*=g
    return r/t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def lerp(a,b,t): return a*(1-t[...,None])+b*t[...,None]
def ktx(img,out,args,srgb):
    p=out+'.png'; Image.fromarray(img).save(p)
    cmd=[BASISU,'-ktx2',p,'-output_file',out,'-mipmap']+([] if srgb else ['-linear'])+args
    r=subprocess.run(cmd,capture_output=True,text=True)
    if not os.path.exists(out): print(r.stdout[-500:],r.stderr[-500:])
    os.remove(p); return os.path.getsize(out)
def build(cfg):
    name,cid,zom,seed,bs,hs=cfg['src'],cfg['id'],cfg.get('zombie',1),cfg.get('seed',1),cfg.get('bs',1024),cfg.get('hs',1024)
    rng=np.random.default_rng(seed); d=np.load(f'chars/{name}.npz',allow_pickle=True)
    J=d['J'];co=d['co'].copy();tri=d['tri'];mt=d['mt'];lv=d['lv'];uv=d['uv'].copy();nr=d['nr'].copy();Wt=d['W'];mats=[str(m) for m in d['mats']];raw=json.loads(str(d['raw']));names=[str(x) for x in d['names']]
    ix={n:i for i,n in enumerate(names)}; uv[:,1]=1-uv[:,1]
    path=glob.glob(RB+'*/'+name+'/Textures/')[0]
    drop=[i for i,m in enumerate(mats) if any(k in m for k in cfg.get('drop',[]))]
    keep=~np.isin(mt,drop); tri=tri[keep]; mt=mt[keep]
    if zom: # facial distortion: hollow cheeks, snarl, sunken eyes
        def mv(b,v):
            for k,w in raw.get(b,{}).items(): co[int(k)]+=np.array(v)*w
        e=rng.uniform(.6,1.3); sn=rng.uniform(.4,1.3)
        for s,sg in(('L',1),('R',-1)):
            mv(s+'Cheek',[-sg*.006*e,-.002,-.010*e]); mv(s+'Masseter',[-sg*.008*e,.0,-.005*e]); mv(s+'Upperlip',[0,.005*sn,.001]); mv(s+'Caninus',[0,.006*sn,.001]); mv(s+'MouthCorner',[sg*.003,-.003,-.002]); mv(s+'InnerEyebrow',[-sg*.002,-.005,0]); mv(s+'OuterEyebrow',[0,.002,-.003]); mv(s+'EyeBlinkTop',[0,.0015,-.001]); mv(s+'EyeBlinkBottom',[0,-.002,-.001])
        mv('MUpperLip',[0,.004*sn,0]); mv('MBottomLip',[0,-.004*sn,0])
    parts=[]; 
    for i,m in enumerate(mats):
        if i in drop or not (mt==i).any(): continue
        parts.append((i,m.split('_',1)[1]))
    opaque=[p for p in parts if p[1]!='opacity']; extra=[p for p in opaque if p[1] not in('body','head')]
    AW=bs+ (hs if not extra else (hs if bs>1024 else hs)); AH=bs; layout={}
    layout['body']=(0,0,bs,bs)
    if extra:
        eh=bs//2; hw=(AW-bs)//2
        layout['head']=(bs,0,hw,bs) if bs<=1024 else (bs,0,hs,hs)
        slots=[(bs+hw,0,hw,eh),(bs+hw,eh,hw,eh)] if bs<=1024 else [(bs,hs,hs//2,hs//2),(bs+hs//2,hs,hs//2,hs//2)]
        for p,s in zip(extra,slots): layout[p[1]]=s
    else: layout['head']=(bs,0,hs,hs if bs>1024 else bs)
    atlasC=np.zeros((AH,AW,4),np.float32); atlasN=np.zeros((AH,AW,3),np.float32); atlasN[...]=[.5,.5,1]; atlasC[...,3]=.6
    eyeL,eyeR,jaw=J[ix['LEye']],J[ix['REye']],J[ix['MJaw']]
    mouth=np.array([0,jaw[1]-.008,(eyeL[2]+.045)])
    # vertex attributes for raster
    hand=Wt[:,[i for i,n in enumerate(names) if 'Hand' in n or 'Finger' in n]].sum(1); eye=Wt[:,[ix['LEye'],ix['REye']]].sum(1); headw=Wt[:,[ix['Head'],ix['MJaw'],ix['Neck'],ix['LEye'],ix['REye']]].sum(1)
    farm=Wt[:,[i for i,n in enumerate(names) if 'Forearm' in n]].sum(1)
    attr=np.concatenate([co[lv],nr,hand[lv][:,None],eye[lv][:,None],headw[lv][:,None],farm[lv][:,None]],1).astype(np.float32)
    # wounds
    wp=[]
    if zom:
        for k in range(cfg.get('wounds',4)):
            t=rng.integers(len(co)); 
            while co[t,1]<.75 or eye[t]>0 : t=rng.integers(len(co))
            wp.append((co[t],rng.uniform(.03,.075)))
        if rng.random()<.8: wp.append((np.array([.055*rng.choice([-1,1]),jaw[1]-.085,.03]),.05))
    skinref=None; opa=None
    for i,pn in parts:
        def rd(k):
            f=glob.glob(path+'*'+pn+'*_'+k+'*.tga')+(glob.glob(path+'*'+pn+'*.tga') if k=='color' else []); return Image.open(f[0]) if f else None
        ci=rd('color')
        if pn=='opacity':
            sz=512 if bs<=1024 else 1024; im=ci.convert('RGBA').resize((sz,sz),Image.LANCZOS); a=np.asarray(im).astype(np.float32)/255
            if zom: g=a[...,:3].mean(-1,keepdims=True); a[...,:3]=(a[...,:3]*.5+g*.5)*[.75,.72,.68]
            opa=(np.clip(a,0,1)*255).astype(np.uint8); continue
        x,y,w,h=layout[pn]
        c=np.asarray(ci.convert('RGB').resize((w,h),Image.LANCZOS)).astype(np.float32)/255
        ni=rd('normal'); n=np.asarray(ni.convert('RGB').resize((w,h),Image.LANCZOS)).astype(np.float32)/255 if ni else np.tile(np.float32([.5,.5,1]),(h,w,1))
        si=rd('specular'); s=np.asarray(si.convert('L').resize((w,h),Image.LANCZOS)).astype(np.float32)/255 if si else np.full((h,w),.2,np.float32)
        rough=np.clip(.92-s*.75,.28,.95)
        T=tri[mt==i]; A,m=raster(uv.astype(np.float32),T.astype(np.int64),attr,w,h)
        P,N,hd,ey,hw_=A[...,:3],A[...,3:6],A[...,6],A[...,7],A[...,8]; P=np.ascontiguousarray(P)
        n1=fbm(P,14,seed); n2=fbm(P,60,seed+5); n3=fbm(P,5,seed+9)
        # skin mask
        L=c@[.3,.59,.11]
        if pn=='body':
            hm=(hd>.8)&(m>0)
            if hm.sum()>50: skinref=np.median(c[hm],0)
            sk=np.zeros((h,w),np.float32)
            if skinref is not None and not cfg.get('gloves'):
                ch=c/(L[...,None]+.02); cr=skinref/(skinref@[.3,.59,.11]+.02); dist=np.abs(ch-cr).sum(-1); sk=(1-ss(.16,.30,dist))*ss(.35,.55,L/(skinref@[.3,.59,.11]))
                far=A[...,9]; ska=ss(.5,.8,far)*(1-ss(.30,.55,dist))*ss(.25,.45,L/(skinref@[.3,.59,.11])) if cfg.get('armskin') else 0*sk
                sk=np.maximum(ska,sk*0+np.maximum(sk*ss(.62,.7,P[...,1]/J[ix['Neck']][1]*1.0+0*sk) if not cfg.get('bareleg') else sk, ss(.3,.7,hd)))
        elif pn=='head': sk=np.ones((h,w),np.float32)
        else: sk=np.zeros((h,w),np.float32)
        if zom:
            tint=np.array(cfg.get('tint',[[.62,.66,.55],[.70,.66,.62],[.58,.60,.60]][seed%3]),np.float32)
            hairm=np.zeros_like(sk)
            if pn=='head': hairm=1-ss(.18,.36,L); sk=sk*(1-hairm)
            g=L[...,None]*tint*1.15; dec=lerp(c*[.92,.95,.9],g,np.clip(.58+.3*n3,0,1))
            mott=ss(.45,.72,n1)*.5; dec=lerp(dec,dec*[.62,.46,.50],mott)
            vein=1-ss(.0,.035,np.abs(fbm(P,22,seed+3,3)-.5)); dec=lerp(dec,dec*[.50,.45,.60],vein*.45*ss(.4,.6,n3))
            dec=dec*(.78+.4*n2)[...,None]
            c=lerp(c,dec,sk)
            cloth=1-sk; gl=c.mean(-1,keepdims=True)
            cc=(c*.68+gl*.32)*(.70+.35*n1)[...,None]; dirt=ss(.42,.75,n1*.6+n2*.4+.18*ss(.6,.1,P[...,1])); cc=lerp(cc,np.array([.17,.135,.10],np.float32)*(.6+.8*n2)[...,None],dirt*.62)
            c=lerp(c,cc,cloth); rough=np.clip(rough+cloth*.08,0,1)
            if pn=='head':
                de=np.minimum(np.linalg.norm((P-eyeL)*[1,1.25,1],axis=-1),np.linalg.norm((P-eyeR)*[1,1.25,1],axis=-1))
                k=1-ss(.017,.043,de); c=lerp(c,c*[.40,.27,.28],k*.88*(1-ss(.3,.7,ey)))
                em=ss(.3,.7,ey); ml=np.array([.70,.68,.56],np.float32); c=lerp(c,c*.25+ml*.70*(.75+.35*n2)[...,None],em); rough=rough*(1-em)+.18*em
                nose=1-ss(.02,.05,np.linalg.norm(P-(mouth+[0,.045,.02]),axis=-1)); c=lerp(c,c*[.75,.6,.6],nose*.4)
        # blood
        bl=np.zeros((h,w),np.float32); fresh=np.zeros((h,w),np.float32)
        if zom and cfg.get('blood',1)>0:
            B=cfg.get('blood',1); q=P-mouth; streak=fbm(P*np.float32([1,.12,1]),70,seed+21,3)
            dm=np.linalg.norm(q*[1.0,1.3,1.0],axis=-1); bl=np.maximum(bl,1-ss(.022,.055,dm+.028*(n2-.5)*2))
            down=ss(.0,-.03,q[...,1])*ss(-.55*B,-.02,q[...,1])*ss(.10+.10*n3,.03,np.abs(q[...,0]))*ss(-.06,.0,P[...,2]); bl=np.maximum(bl,down*ss(.44,.60,streak*.6+n1*.4+.12*down))
            hnd=ss(.55,.9,hd+.25*(n1-.5)); bl=np.maximum(bl,hnd*ss(.40,.62,n1*.5+n2*.5)*rng.uniform(.4,1))
            if rng.random()<.7*B:
                cen=np.array([rng.uniform(-.12,.12),rng.uniform(1.0,1.35),.12]); bl=np.maximum(bl,(1-ss(.05,.24,np.linalg.norm(P-cen,axis=-1)+.16*(n1-.5)))*.95)
            for wc,wr in wp:
                dd=np.linalg.norm(P-wc,axis=-1)/wr+(n2-.5)*.7; f=1-ss(.45,.62,dd); fresh=np.maximum(fresh,f); bl=np.maximum(bl,(1-ss(.6,1.5,dd))*.95)
                dr=P-wc; bl=np.maximum(bl,ss(.0,-.02,dr[...,1])*ss(-.35,0,dr[...,1])*ss(wr*1.0,wr*.4,np.hypot(dr[...,0],dr[...,2]))*ss(.42,.6,streak)*.9)
            bl*=(1-ss(.3,.7,ey) if pn=='head' else 1)
            dry=np.array([.105,.022,.016],np.float32)*(.65+.8*n2)[...,None]; c=lerp(c,dry,np.clip(bl,0,1)*.93); rough=rough*(1-bl*.6)+bl*.6*(.34+.3*n2)
            fl=np.array([.17,.035,.03],np.float32)*(.4+1.2*fbm(P,160,seed+31,3))[...,None]; c=lerp(c,fl,fresh); rough=rough*(1-fresh)+fresh*.22
            gx=np.gradient(fresh*(.6+.8*fbm(P,120,seed+41,3)),axis=1)*w/110.; gy=np.gradient(fresh*(.6+.8*fbm(P,120,seed+41,3)),axis=0)*h/110.
            n[...,0]=np.clip(n[...,0]-gx*.5,0,1); n[...,1]=np.clip(n[...,1]+gy*.5,0,1)
        elif cfg.get('grime',0)>0:
            if cfg.get('cloth') and pn=='body': c=c*lerp(np.ones(3,np.float32),np.array(cfg['cloth'],np.float32)*(.78+.44*n1)[...,None],ss(.22,.42,L)*(1-ss(.02,.25,hd))) # wear down bright fabric
            G=cfg['grime']; cl=1-sk*.55; dirt=ss(.45,.78,n1*.55+n2*.45+.22*ss(.55,.05,P[...,1])); c=lerp(c*(.86+.22*n1)[...,None],np.array([.15,.12,.09],np.float32)*(.6+.8*n2)[...,None],dirt*G*cl); rough=np.clip(rough+.05,0,.95)
        c=np.clip(c,0,1)
        # dilate outside charts
        from scipy.ndimage import distance_transform_edt as edt
        if m.any():
            _,(iy,ix2)=edt(m==0,return_indices=True); c=c[iy,ix2]; rough=rough[iy,ix2]
        atlasC[y:y+h,x:x+w,:3]=c; atlasC[y:y+h,x:x+w,3]=.5+.5*(1-np.clip(rough,.05,1)); atlasN[y:y+h,x:x+w]=n
        vv=np.unique(T); uv[vv]=uv[vv]*[w/AW,h/AH]+[x/AW,y/AH]
    os.makedirs(OUT,exist_ok=True)
    a8=(np.clip(atlasC,0,1)*255).astype(np.uint8); n8=(np.clip(atlasN,0,1)*255).astype(np.uint8); ng=np.stack([n8[...,0]]*3+[n8[...,1]],-1)
    q=cfg.get('q','170'); sz=[ktx(a8,OUT+cid+'_c.ktx2',['-q',q,'-comp_level','1'],1),ktx(ng,OUT+cid+'_n.ktx2',['-q',q,'-comp_level','1'],0)]
    if opa is not None: sz.append(ktx(opa,OUT+cid+'_h.ktx2',['-q','170','-comp_level','1'],1))
    Image.fromarray(a8[...,:3]).resize((AW//2,AH//2)).save(f'chars/{cid}_prev.jpg',quality=85)
    # geometry: unique verts
    opi=[i for i,p in parts if p=='opacity']; order=np.concatenate([np.where(~np.isin(mt,opi))[0],np.where(np.isin(mt,opi))[0]]); no=int((~np.isin(mt,opi)).sum())
    T=tri[order]; f=T.reshape(-1); key=np.concatenate([lv[f][:,None].astype(np.int64),np.round(uv[f]*8192).astype(np.int64),np.round(nr[f]*40).astype(np.int64)],1)
    _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); vi=f[first]; v=lv[vi]
    W4=np.argsort(-Wt[v],1)[:,:4]; ww=np.take_along_axis(Wt[v],W4,1); ww/=ww.sum(1,keepdims=True); w8=np.round(ww*255).astype(int); w8[:,0]+=255-w8.sum(1)
    pos=co[v].astype(np.float32); nv=len(v)
    blob=b''.join([pos.tobytes(),(np.clip(np.concatenate([nr[vi],np.zeros((nv,1))],1),-1,1)*127).astype(np.int8).tobytes(),np.clip(uv[vi]*65535,0,65535).astype(np.uint16).tobytes(),W4.astype(np.uint8).tobytes(),w8.astype(np.uint8).tobytes(),inv.astype(np.uint16).tobytes()])
    from retarget import bindA
    AA=bindA(J); par=d['par'].tolist()
    json.dump(dict(id=cid,nv=nv,ni=len(inv),opaque=no*3,hair=opa is not None,bones=names,parents=par,joints=J.round(5).tolist(),align=AA.round(6).tolist(),height=float(co[:,1].max()),zombie=int(zom)),open(OUT+cid+'.json','w'),separators=(',',':'))
    open(OUT+cid+'.bin','wb').write(blob); print(cid,nv,len(inv)//3,len(blob)//1024,'KB tex',[x//1024 for x in sz],flush=True)
if __name__=='__main__':
    C=json.load(open('chars.json')); sel=sys.argv[1:]
    for c in C:
        if not sel or c['id'] in sel: build(c)
