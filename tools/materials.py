"""Pack PBR source scans + procedural terrazzo/tile into two texture arrays (arch 1024px, prop 512px).
albedo.rgb = sRGB colour, albedo.a = tint mask (1 = multiply by vertex tint) or opacity for cut-out models.
nr.rgb = normal.xy, roughness.   Usage: materials.py RAW_DIR OUT_DIR"""
import sys, os, json, numpy as np, cv2
raw, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)
def rd(n, k):
    for e in ('jpg','png'):
        p = f'{raw}/{n}/{k}.{e}'
        if os.path.exists(p): return cv2.imread(p, cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32)/255
    return None
def rs(a, s): return cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA) if a.shape[0] != s or a.shape[1] != s else a
def lum(a): return a @ np.array([.3,.59,.11], np.float32)
def neutral(d, c=1.0, m=None, keep=0.35):
    w = np.ones(d.shape[:2]) if m is None else m
    mean = (d*w[...,None]).sum((0,1))/w.sum(); r = d/mean
    g = lum(r)[...,None]; r = g*(1-keep)+r*keep
    return np.clip(.8*(1+(r-1)*c), 0, 1).astype(np.float32)
def noise(s, cell, seed=0, oct=4):
    r = np.random.default_rng(seed); o = np.zeros((s,s), np.float32); a = 1; t = 0
    for i in range(oct):
        n = max(2, int(s/cell*2**i)); g = r.random((n,n)).astype(np.float32); g = np.pad(g, 2, 'wrap')
        b = cv2.resize(g, None, fx=s/n, fy=s/n, interpolation=cv2.INTER_CUBIC); q = int(round(2*s/n)); o += a*b[q:q+s, q:q+s]; t += a; a *= .5
        if n > s/2: break
    return o/t
def nfromh(h, k):
    gx = (np.roll(h,-1,1)-np.roll(h,1,1))*k; gy = (np.roll(h,-1,0)-np.roll(h,1,0))*k
    n = np.dstack([-gx, gy, np.ones_like(h)]); return n/np.linalg.norm(n, axis=2, keepdims=True)*.5+.5
L = {'arch': [], 'prop': []}; meta = {}
def add(kind, name, alb, a, nor, rough, size):
    S = 1024 if kind == 'arch' else 512
    alb = rs(np.clip(alb,0,1).astype(np.float32), S); a = rs(np.broadcast_to(np.asarray(a, np.float32), alb.shape[:2]).copy() if np.ndim(a)==0 else a.astype(np.float32), S)
    nor = rs(nor.astype(np.float32), S); rough = rs(np.broadcast_to(np.asarray(rough,np.float32), (S,S)).copy() if np.ndim(rough)==0 else rough.astype(np.float32), S)
    i = len(L[kind]); L[kind].append(name)
    cv2.imwrite(f'{out}/{kind}{i:02d}a.webp', (np.dstack([alb[...,::-1], .03+.97*a])*255+.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    nr = np.dstack([np.clip(rough,0,1), nor[...,1], nor[...,0]])
    cv2.imwrite(f'{out}/{kind}{i:02d}n.jpg', (nr*255+.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    lin = alb**2.2; m = a[...,None]
    meta[name] = dict(kind=kind, layer=i, size=size, base=[float(x) for x in (lin*(1-m)).mean((0,1))], tint=[float(x) for x in (lin*m).mean((0,1))/.6119])
def flat(s): return np.full((s,s,3), (.5,.5,1), np.float32)
def stren(n, k): v = n*2-1; v = v.copy(); v[...,:2] *= k; v /= np.linalg.norm(v,axis=2,keepdims=True); return v*.5+.5
def src(n): d = rd(n,'diff'); return d, rd(n,'nor'), rd(n,'rough')[...,0]
def simple(kind, name, n, size, c=1., tint=True, rough=(1.,0.), nk=1., keep=.35, bright=1.):
    d, nn, r = src(n)
    add(kind, name, neutral(d,c,keep=keep) if tint else np.clip(d*bright,0,1), 1. if tint else 0., stren(nn,nk), r*rough[0]+rough[1], size)

# ---------- architecture ----------
simple('arch','whitewash','Plaster001',1.6,c=.9,nk=.75)
d,n,r = src('Plaster007'); add('arch','whitewash_old', neutral(d,1.1,keep=.9),1.,stren(n,.8),r,1.8)
d,n,r = src('PaintedPlaster004')
drip = noise(1024, 200, 3); g = neutral(d,.8,keep=.15)*(1-.07*np.clip(drip-.55,0,1)[...,None]*4)
orange = noise(1024, 14, 5, 3); h = nfromh(orange, 1.6); nn = stren(n,.8); mix = nn*2-1; mix[...,:2] += (h*2-1)[...,:2]*.5; mix /= np.linalg.norm(mix,axis=2,keepdims=True)
add('arch','oilpaint', g, 1., mix*.5+.5, np.clip(r*.45+.12+.12*(drip-.5),.16,.7), 1.5)
d,n,r = src('PaintedPlaster002'); m = cv2.GaussianBlur(np.clip(((d[...,2]-d[...,0])-.10)/.18,0,1),(0,0),1.)
g = neutral(d,.8,m,.15)*m[...,None]+np.clip(d*np.array([.80,.76,.68]),0,1)*(1-m[...,None])
hh = cv2.GaussianBlur(m,(0,0),1.6); mix = stren(n,.8)*2-1; mix[...,:2] += (nfromh(hh,3.)*2-1)[...,:2]; mix /= np.linalg.norm(mix,axis=2,keepdims=True)
add('arch','oilpaint_chip', g, m, mix*.5+.5, np.where(m>.5, np.clip(r*.45+.14,.18,.6), .85), 1.7)
simple('arch','ceiling','PaintedPlaster017',2.4,c=1.1,nk=.7,keep=.5)
def terrazzo(S=2048):
    img = np.zeros((S,S,3),np.float32)+.8; mask = np.ones((S,S),np.float32); img *= (.92+.16*noise(S,40,1,4))[...,None]
    pal = np.array([[.93,.91,.86],[.86,.84,.80],[.75,.73,.70],[.90,.84,.74],[.62,.60,.58],[.80,.72,.62],[.95,.94,.92]])
    hgt = np.zeros((S,S),np.float32)
    for r0,num in ((16,420),(10,1700),(6,4200),(3.2,9000)):
        for _ in range(num):
            c = rng.random(2)*S; k = rng.integers(4,8); an = np.sort(rng.random(k)*6.283); rr = r0*(.55+.7*rng.random(k)); st = .6+.8*rng.random()
            p = np.stack([np.cos(an)*rr*st, np.sin(an)*rr/st],1); th = rng.random()*3.14; p = p@np.array([[np.cos(th),-np.sin(th)],[np.sin(th),np.cos(th)]])+c
            col = pal[rng.integers(len(pal))]*(.88+.18*rng.random())
            for ox in (-S,0,S):
                for oy in (-S,0,S):
                    q = p+[ox,oy]
                    if q[:,0].max()<0 or q[:,1].max()<0 or q[:,0].min()>S or q[:,1].min()>S: continue
                    q = (q*16).astype(np.int32); cv2.fillPoly(img,[q],[float(x) for x in col],cv2.LINE_AA,4); cv2.fillPoly(mask,[q],.12,cv2.LINE_AA,4)
    return img, mask
im, mk = terrazzo(); im = cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA); mk = cv2.resize(mk,(1024,1024),interpolation=cv2.INTER_AREA)
sc = rs(rd('Scratches005','alpha')[...,0],1024); smud = rs(rd('SurfaceImperfections003','alpha')[...,0],1024)
smud = (smud-smud.mean())/(smud.std()+1e-5); sc = (sc-sc.mean())/(sc.std()+1e-5)
add('arch','terrazzo', im, mk, nfromh(cv2.GaussianBlur(1-mk,(0,0),1.2)+.5*noise(1024,30,4),.35), np.clip(.27+.05*smud+.03*sc+.05*(mk-.5),.14,.6), 1.05)
d,n,r = src('linoleum_brown'); add('arch','lino', neutral(d,1.4,keep=.6)*(1-.05*np.clip(sc,0,3)[...,None]), 1., stren(n,.6), np.clip(.30+.045*smud+.03*sc,.16,.6), 1.4)
d,n,r = src('old_linoleum_flooring_01'); add('arch','lino_pattern', np.clip(d,0,1), 0., stren(n,.7), np.clip(r*.6+.1+.03*smud,.16,.7), 1.6)
d,n,r = src('distressed_painted_planks'); hsv = cv2.cvtColor(d,cv2.COLOR_RGB2HSV); m = cv2.GaussianBlur(1-np.clip((hsv[...,1]-.22)/.16,0,1),(0,0),.8)
g = neutral(d,1.,m,.2)*m[...,None]+np.clip(d*.85,0,1)*(1-m[...,None]); add('arch','planks', np.rot90(g).copy(), np.rot90(m).copy(), (lambda q: np.dstack([1-q[...,1],q[...,0],q[...,2]]))(np.rot90(n)), np.rot90(np.where(m>.5,np.clip(r*.5+.06,.2,.6),.8)).copy(), 1.9)
def tilewall(S=1024, N=6):
    h = np.zeros((S,S),np.float32); al = np.zeros((S,S,3),np.float32); ro = np.zeros((S,S),np.float32); nx = np.zeros((S,S)); ny = np.zeros((S,S)); t = S/N
    yy,xx = np.mgrid[0:S,0:S].astype(np.float32); gn = noise(S,60,11); fine = noise(S,8,12,3)
    grout = np.stack([.52+.2*gn,.47+.2*gn,.38+.2*gn],2)
    al[:] = grout; ro[:] = .9
    for i in range(N):
        for j in range(N):
            ox,oy = (rng.random(2)-.5)*2.4; x0,x1,y0,y1 = i*t+1.8+ox*.5,(i+1)*t-1.8+ox*.5,j*t+1.8+oy*.5,(j+1)*t-1.8+oy*.5
            e = np.minimum(np.minimum(xx-x0,x1-xx),np.minimum(yy-y0,y1-yy)); m = np.clip(e+.5,0,1); hh = np.clip(e/5,0,1)**.5
            c = np.array([.90,.895,.86])*(.95+.07*rng.random())*np.array([1,1-.012*rng.random(),1-.07*rng.random()])
            al = al*(1-m[...,None])+c*m[...,None]; h = h*(1-m)+(hh*1.0)*m; ro = ro*(1-m)+(.13+.05*rng.random())*m; tx,ty = (rng.random(2)-.5)*.045; nx += m*tx; ny += m*ty
    # crazing + broken corners
    dirt = np.clip(1.25*gn-.32,0,1)*(1-np.clip(h,0,1))+.10*np.clip(gn-.45,0,1)*2
    al *= (1-.55*dirt)[...,None]*np.array([1,.97,.9]); nn = nfromh(h+.012*fine,1.1)*2-1; nn[...,0] += nx; nn[...,1] += ny; nn /= np.linalg.norm(nn,axis=2,keepdims=True)
    return al, nn*.5+.5, np.clip(ro+.05*np.clip(smud,-1,3)+.1*dirt,.08,1)
a_,n_,r_ = tilewall(); add('arch','tile_wall', a_, 1., n_, r_, .9)
d,n,r = src('dirty_tiles'); add('arch','tile_floor', np.clip(d**.72*1.12,0,1), 0., n, np.clip(r*.7+.08,.15,1), 1.7)
d,n,r = src('WoodFloor051'); add('arch','gymfloor', np.clip(d*np.array([.93,.86,.74]),0,1), 0., stren(n,.8), np.clip(r*.55+.08+.03*smud,.14,.6), 1.7)
simple('arch','armstrong','OfficeCeiling001',2.4,c=1.2,keep=.5)
simple('arch','concrete','concrete_wall_006',2.4,tint=True,keep=.7)
simple('arch','snow','snow_02',2.6,tint=False,bright=1.12)
d,n,r = src('wooden_panels'); simple('arch','woodpanel','oak_veneer_01',1.3,c=1.1,rough=(.55,.1),keep=.9)
simple('arch','brick','white_bricks',1.9,tint=False,bright=1.05)
# ---------- props ----------
fn = noise(512,10,21,3); sm5 = rs(smud,512); sc5 = rs(sc,512)
add('prop','plain', np.full((512,512,3),.8,np.float32)*(.97+.06*noise(512,120,22))[...,None], 1., nfromh(fn,.25), np.clip(.46+.04*sm5,.2,.9), .5)
d,n,r = src('white_maple_veneer'); add('prop','beech', neutral(d,1.15,keep=.8), 1., stren(n,.5), np.clip(.34+.05*sm5+.03*sc5,.18,.7), .9)
simple('prop','plywood','plywood',.7,c=1.2,rough=(.45,.14),keep=.8)
simple('prop','paintwood','PaintedWood008A',.9,c=.55,rough=(.5,.16),keep=.1,nk=.8)
d,n,r = src('PaintedWood004'); hsv = cv2.cvtColor(d,cv2.COLOR_RGB2HSV); m = cv2.GaussianBlur(np.clip((d[...,1]-.55)/.12,0,1),(0,0),1.)
g = neutral(d,.7,m,.1)*m[...,None]+np.clip(d*1.0,0,1)*(1-m[...,None]); add('prop','paintwood_chip', g, m, stren(n,1.), np.where(m>.5,.36,.8), .9)
d,n,r = src('wood_table_worn'); add('prop','darkwood', neutral(d,1.1,keep=.8), 1., stren(n,.8), np.clip(r*.7+.03,.16,.8), 1.)
d,n,r = src('sapele_veneer_02'); add('prop','veneer', neutral(d,1.1,keep=.8), 1., stren(n,.4), np.clip(.24+.05*sm5+.03*sc5,.12,.6), 1.)
d,n,r = src('PaintedMetal004'); m = cv2.GaussianBlur(np.clip((d[...,0]-d[...,1]-.32)/.2,0,1),(0,0),.8)
g = neutral(d,.7,m,.1)*m[...,None]+d*np.array([.62,.58,.54])*(1-m[...,None]); add('prop','metal_worn', g, m, stren(n,.8), np.where(m>.5,np.clip(r*.6+.12,.2,.6),.6), .8)
d,n,r = src('blue_metal_plate'); add('prop','metal', neutral(cv2.GaussianBlur(d,(0,0),1),.5,keep=.1), 1., nfromh(noise(512,26,31,3),.5) if False else rs(nfromh(noise(1024,30,31,3),.8),1024), np.clip(.33+.06*rs(smud,1024),.18,.7), .8)
simple('prop','rust','rusty_metal_02',.8,tint=False)
br = noise(512,3,41,2); add('prop','steel', np.full((512,512,3),(.76,.75,.73),np.float32)*(.93+.12*noise(512,60,42))[...,None], 1., nfromh(fn,.2), np.clip(.24+.08*sm5+.05*sc5,.08,.7), .5)
simple('prop','jersey','cotton_jersey',.35,c=1.3,keep=.2)
yq = np.mgrid[0:512,0:512].astype(np.float32); wob = noise(512,120,61)*26; ph = np.abs(np.sin((yq[0]+wob)*np.pi/102.4)); qh = ph**.45*14+noise(512,34,62,3)*5*ph
add('prop','quilt', np.full((512,512,3),.8,np.float32)*(.72+.3*ph**.4)[...,None], 1., nfromh(qh,.55), np.clip(.36+.1*noise(512,40,63),.2,.6), .42)
simple('prop','denim','denim_fabric',.5,tint=False,bright=.95)
simple('prop','leather','brown_leather',.5,c=1.,rough=(.7,.05),keep=.3)
simple('prop','linen','rough_linen',.45,c=1.3,keep=.2)
simple('prop','paper','Paper001',.4,c=1.2,keep=.5)
add('prop','plastic', np.full((512,512,3),.8,np.float32)*(.96+.07*noise(512,80,43))[...,None]*(1-.03*np.clip(sc5,0,3))[...,None], 1., nfromh(noise(512,5,44,2),.35), np.clip(.38+.05*sm5+.03*sc5,.2,.8), .4)
st = np.clip(noise(512,150,45)*1.6-.85,0,1); add('prop','ceramic', np.full((512,512,3),(.8,.795,.775),np.float32)*(1-.35*st[...,None]*np.array([.25,.5,1.])), 1., nfromh(noise(512,60,46),.3), np.clip(.12+.04*sm5+.15*st,.06,.5), .6)
simple('prop','knit','knitted_fleece',.3,c=1.2,keep=.2)
simple('prop','soil','dirt',.5,tint=False,bright=.7)
simple('prop','bark','bark_willow',.8,c=1.4,keep=.8)
d,n,r = src('Cork004'); add('prop','cork', d, 0., n, r, .6)
yy = np.mgrid[0:512,0:512][0].astype(np.float32); ln = noise(512,3,51,1)[:,0:1]*np.ones((1,512),np.float32); add('prop','pages', (np.array([.80,.76,.66])*(.72+.5*ln[...,None])), 0., nfromh(ln,1.), .85, .06)
json.dump(dict(layers=L, meta=meta), open(f'{out}/materials.json','w'))
# contact sheet for review
if len(sys.argv) > 3:
    T = []
    for k in ('arch','prop'):
        for i,nm in enumerate(L[k]):
            a = cv2.imread(f'{out}/{k}{i:02d}a.webp', cv2.IMREAD_UNCHANGED).astype(np.float32); a = a[...,:3] if a.shape[2]==3 else np.hstack([a[:,:a.shape[1]//2,:3], (a[:,a.shape[1]//2:,:3]*.6+np.repeat(a[:,a.shape[1]//2:,3:],3,2)*.4)])
            nr = cv2.imread(f'{out}/{k}{i:02d}n.jpg'); t = np.vstack([cv2.resize(a.astype(np.uint8),(200,200)), cv2.resize(nr,(200,100))]); cv2.putText(t,f'{i} {nm}',(3,14),0,.45,(0,0,255),1); T.append(t)
    while len(T)%10: T.append(np.zeros_like(T[0]))
    cv2.imwrite(sys.argv[3], np.vstack([np.hstack(T[i:i+10]) for i in range(0,len(T),10)]))
