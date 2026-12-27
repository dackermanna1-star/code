#!/usr/bin/env python3
"""Stage 8 - write the streaming world.
  data/work/tiles/r/<i>_<j>.bin    1024 m regions, 4x4 tiles, each tile an independently deflated column store
  data/work/tiles/far/<i>_<j>.bin  2048 m regions of whole-city silhouettes (every building, always resident)
  web/data/index.json       geography, stations, street names, neighbourhood labels
Column store: [u8 len][name][u8 dtype][u32 n][bytes]...   dtype&16 = delta + byte-shuffle."""
import sys, time, pickle, json, struct, zlib, re, multiprocessing as mp
from collections import defaultdict, Counter
import numpy as np, shapely, numba as nb
from common import *
from dem import B4,B32
from buildings import obbs
X0,Y0,X1,Y1=B4; T0=time.time(); G={}
def log(*a): print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
DT={'u1':0,'i2':1,'u2':2,'f4':3,'u4':4,'i4':5}
class Col:
    def __init__(s): s.b=[]
    def put(s,name,a,dt,delta=False):
        a=np.asarray(a).ravel(); 
        if dt!='f4': 
            a=np.round(a.astype(np.float64)); lo,hi=np.iinfo(dt).min,np.iinfo(dt).max; a=np.clip(a,lo,hi)
        a=a.astype('<'+dt); n=len(a)
        if delta and n: 
            a=np.diff(a.astype(np.int64),prepend=0).astype(np.int64)&(0xffff if dt[1]=='2' else 0xffffffff); a=a.astype('<u'+dt[1]); raw=a.view(np.uint8).reshape(n,int(dt[1])).T.tobytes()
        else: raw=a.tobytes()
        s.b.append(struct.pack('B',len(name))+name.encode()+struct.pack('<BI',DT[dt]|(16 if delta else 0),n)+raw)
    def text(s,name,l): b='\n'.join(x.replace('\n',' ') for x in l).encode(); s.put(name,np.frombuffer(b,np.uint8),'u1')
    def done(s): c=zlib.compressobj(9,zlib.DEFLATED,-15); return c.compress(b''.join(s.b))+c.flush()
r565=lambda c:(c[...,0].astype(int)>>3<<11)|(c[...,1].astype(int)>>2<<5)|(c[...,2].astype(int)>>3)
CAT=[('deli|convenience|tobacco|stoop|cigarette|newsagent|kiosk',1),('supermarket|grocer|greengrocer|butcher|seafood|farm|food:.*grocery|frozen',2),('pharmacy|chemist|medical_supply|optician|hearing',3),('bank|money|pawn|insurance|estate_agent|accountant|lawyer|tax|financial|travel',4),('laundry|dry_clean',5),('hairdresser|beauty|nail|massage|cosmetic|barber|tattoo|perfumery',6),('cloth|shoe|fashion|boutique|bag|jewel|fabric|second_hand|department|variety|gift|toy|general|charity|baby|bed|furniture',7),('mobile_phone|electronic|computer|video',8),('alcohol|wine|beverage',9),('cafe|coffee|bakery|donut|pastry|ice_cream|confection|juice|tea',10),('bar|pub|nightclub|brew',11),('hardware|paint|doityourself|houseware|trade|kitchen|floor|tiles|lighting|glaz|plumb|electric',12),('car|tyre|motor|auto|bicycle',13),('dentist|clinic|doctor|veterin|childcare|driving|fitness|sport',14),('pizza|italian',15),('chinese|asian|thai|sushi|japanese|korean|viet',16),('mexican|latin|spanish|caribbean|tacos|jamaic',17),('food|restaurant|fast_food|chicken|burger|american|deli',18)]
CAT=[(re.compile(a),b) for a,b in CAT]
def cat(k,n):
    s=(k+' '+n).lower()
    for a,b in CAT:
        if a.search(s): return b
    return 0
def tile(t):
    i,j=t; cx,cy=X0+(i+.5)*TILE,Y0+(j+.5)*TILE; S,gr,pr,rl=G['S'],G['gr'].get(t),G['pr'].get(t),G['rl']; c=Col(); K=G['bt'].get(t,np.zeros(0,int))
    g=gr['terrain'] if gr else G['demt'](t); h=np.round(np.asarray(g)*50); h=np.diff(np.vstack([np.zeros((1,65)),h]),axis=0); c.put('t_h',h,'i2',True)
    if gr:
        for q,k in(('g','poly'),('d','dpoly')):
            if k not in gr: continue
            p=gr[k]; c.put(q+'_c',p['c'],'u1'); c.put(q+'_nr',p['nr'],'u2'); c.put(q+'_rl',p['rl'],'u2'); c.put(q+'_x',p['xy'][:,0],'i2',True); c.put(q+'_y',p['xy'][:,1],'i2',True)
        if 'deck' in gr: h=np.round(gr['deck']*50); c.put('d_h',np.diff(np.vstack([np.zeros((1,65)),h]),axis=0),'i2',True)
        if gr['shore']: c.put('sh_n',[len(a) for a in gr['shore']],'u2'); a=np.concatenate(gr['shore']); c.put('sh_x',a[:,0],'i2',True); c.put('sh_y',a[:,1],'i2',True)
    # ---- buildings, big to small so any prefix is the best subset
    if len(K):
        K=K[np.argsort(-S['area'][K])]; po,ro,V=S['po'],S['ro'],S['V']; gz=S['b_gz'][K]; parts=np.concatenate([np.arange(po[b],po[b+1]) for b in K]); vi=np.concatenate([np.arange(ro[p],ro[p+1]) for p in parts]); npv=np.diff(ro)[parts]; bz=np.repeat(gz,np.diff(po)[K]); vz=np.repeat(bz,npv)
        c.put('b_np',np.diff(po)[K],'u2'); c.put('b_a',S['arch'][K],'u1'); c.put('b_f',S['floors'][K],'u1'); c.put('b_g',S['flag'][K],'u2'); c.put('b_c',S['col'][K].T,'u1'); c.put('b_y',S['yard'][K]*10,'u1'); c.put('b_s',S['seed'][K],'u2'); c.put('b_yr',np.clip(S['year'][K]-1800,0,255),'u1'); c.put('b_z',gz*50,'i2',True); c.put('b_no',G['no'][K],'u2'); c.put('b_st',G['sn'][K],'u2'); c.put('b_bin',S['b_bin'][K],'u4')
        zt=np.maximum.reduceat(V[:,2],ro[:-1])[parts]-bz if False else np.array([V[ro[p]:ro[p+1],2].max() for p in parts])-bz; slo=S['ptype'][parts]
        c.put('p_n',npv,'u2'); c.put('p_g',slo.astype(int)|S['ismain'][parts].astype(int)*2,'u1'); c.put('p_z',zt*50,'u2'); c.put('p_c',r565(S['rgb'][parts]),'u2')
        c.put('v_x',(V[vi,0]-cx)*100,'i2',True); c.put('v_y',(V[vi,1]-cy)*100,'i2',True); c.put('v_c',S['cls'][vi],'u1'); m=np.isin(S['cls'][vi],(1,5)); c.put('v_b',(S['zb'][vi]-vz)[m]*50,'u2'); m=np.repeat(slo,npv); c.put('v_z',(V[vi,2]-vz)[m]*50,'u2')
        loc={b:k for k,b in enumerate(K)}; pos={v:k for k,v in enumerate(vi)}; st=[s for b in K for s in G['st'].get(b,[])]
        if st: c.put('s_b',[loc[s[0]] for s in st],'u2'); c.put('s_v',[pos[s[1]] for s in st],'u4'); c.put('s_t',[s[2]*100 for s in st],'u2'); c.put('s_k',[cat(s[4],s[3]) for s in st],'u1'); c.text('s_n',[s[3] for s in st])
        nm=[(loc[b],G['bn'][b]) for b in K if b in G['bn']]
        if nm: c.put('n_b',[a for a,_ in nm],'u2'); c.text('n_n',[a for _,a in nm])
    if pr:
        a=np.array(sorted(pr['props']),float).reshape(-1,5)
        if len(a): c.put('pr_t',a[:,0],'u1'); c.put('pr_x',a[:,1]*200,'u2'); c.put('pr_y',a[:,2]*200,'u2'); c.put('pr_r',np.round(np.nan_to_num(a[:,3])/(2*np.pi)*256).astype(int)&255,'u1'); c.put('pr_v',a[:,4],'u1')
        a=np.array(pr['trees'],float).reshape(-1,5)
        if len(a): c.put('tr_x',a[:,0]*200,'u2'); c.put('tr_y',a[:,1]*200,'u2'); c.put('tr_k',a[:,2],'u1'); c.put('tr_h',a[:,3]*7,'u1'); c.put('tr_r',a[:,4]*25,'u1')
        a=np.array(pr['marks'],float).reshape(-1,7)
        if len(a): a=a[np.argsort(a[:,0],kind='stable')]; c.put('mk_t',a[:,0],'u1'); c.put('mk_p',np.clip(np.round(a[:,1:5].T*100),-32000,32000),'i2'); c.put('mk_w',a[:,5],'u1'); c.put('mk_v',a[:,6],'u1')
        a=pr['signs']
        if a: a=np.array(a,float); c.put('sg_p',a[:,:2].T*100,'i2'); c.put('sg_n',a[:,[2,4]].T,'u2'); c.put('sg_r',a[:,[3,5]].T*10000,'i2')
        if pr.get('sheds'): c.put('sd_p',np.clip(np.array(pr['sheds'],float).T*100,-32000,32000),'i2')
        if pr['wires']: c.put('wr_p',np.array(pr['wires']).T*100,'i2')
        if pr['ents']: a=pr['ents']; c.put('en_p',np.array([[e[0]*100,e[1]*100,e[2]*5000,e[3]*100,e[4]*100,e[7],e[8]] for e in a]).T,'i2'); c.text('en_n',[e[5]+'|'+e[6] for e in a])
        if pr['streets']:
            s=[G['seg'][k] for k in pr['streets']]; c.put('st_k',[len(x['c']) for x in s],'u2'); a=np.concatenate([x['c'] for x in s])-[cx,cy]; c.put('st_x',np.clip(a[:,0],-650,650)*50,'i2',True); c.put('st_y',np.clip(a[:,1],-650,650)*50,'i2',True); c.put('st_n',[x['name'] for x in s],'u2'); c.put('st_a',np.array([[x['rt'],x['dir'],min(255,x['w']*10),x['tl'],x['pk'],x['lv'][0],x['lv'][1]] for x in s]).T,'u1')
            # what the paint says: lane centres in cm right of the digitised direction (forward ones first), control and stop line (.2 m) at both ends
            q=[G['lanes'].get(k,((),(),(0,0))) for k in pr['streets']]; c.put('st_l',np.array([[len(z[0]),len(z[1]),*[G['ctl'].get((k,e),(0,0))[0] for e in(0,1)],*[min(255,round(v*5)) for v in z[2]],*[G['ctl'].get((k,e),(0,0))[1] for e in(0,1)]] for k,z in zip(pr['streets'],q)]).T,'u1'); z=[round(v*100) for y in q for h in y[:2] for v in h]; c.put('st_o',np.clip(z or [0],-32000,32000),'i2')
    ox,oy=cx-TILE/2,cy-TILE/2
    if t in rl['tracks']: a=rl['tracks'][t]; c.put('tk_k',[x[0] for x in a],'u1'); c.put('tk_n',[len(x[1]) for x in a],'u2'); p=np.concatenate([np.array(x[1]) for x in a]); c.put('tk_p',np.c_[(p[:,0]-ox)*100,(p[:,1]-oy)*100,p[:,2]*100].T,'i2')
    if t in rl['bents']:
        a=[]; 
        for x in rl['bents'][t]: n=x[9]; a.append([x[0]-ox,x[1]-oy,*x[2:9]]+([n[0]-ox,n[1]-oy,*n[2:]] if n else [1e6]*6))
        c.put('bn',a,'f4')
    if t in rl.get('portals',{}): a=rl['portals'][t]; c.put('po_n',[len(x[6]) for x in a],'u1'); c.put('po_p',[[x[0]-ox,x[1]-oy,*x[2:6]] for x in a],'f4'); c.put('po_t',np.concatenate([x[6] for x in a]),'f4')
    if t in rl['sta']: a=rl['sta'][t]; c.put('sa_n',[len(x[2]) for x in a],'u2'); p=np.concatenate([x[2] for x in a])-[ox,oy]; c.put('sa_x',p[:,0]*100,'i2'); c.put('sa_y',p[:,1]*100,'i2'); c.put('sa_z',np.array([[x[3]*100,x[4]*100] for x in a]).T,'i2'); c.put('sa_k',[(0 if x[0]=='2140' else 2)+(1 if x[1][-2:]=='10' else 0) for x in a],'u1'); c.text('sa_s',[x[5]+'|'+x[6] for x in a])
    return t,c.done()
def far_region(k):
    """silhouettes for one 2048 m region"""
    i,j=k; R=2048; cx,cy=X0+(i+.5)*R,Y0+(j+.5)*R; F=G['far']; ix=F['reg'].get(k,[])
    if not len(ix): return k,b'',0
    ix=np.array(ix); h=F['h'][ix]; ix=ix[np.argsort(-h,kind='stable')]; c=Col(); n=F['n'][ix]; vs=np.concatenate([np.arange(F['o'][a],F['o'][a]+F['n'][a]) for a in ix]); c.put('n',n,'u1'); c.put('x',(F['xy'][vs,0]-cx)*20,'i2',True); c.put('y',(F['xy'][vs,1]-cy)*20,'i2',True)
    c.put('q',F['q'][vs],'u1'); c.put('z',F['z'][ix]*10,'i2'); c.put('h',F['h'][ix]*10,'u2'); c.put('w',F['w'][ix],'u2'); c.put('r',F['r'][ix],'u2'); c.put('s',F['s'][ix],'u1'); c.put('f',F['f'][ix],'u1'); c.put('t',F['t'][ix],'u1'); c.put('rd',F['rd'][ix]*10,'u1'); T=G['ftree'].get(k)
    if T is not None:
        T=T[np.lexsort((T[:,0],T[:,1]//64))]; c.put('tx',(T[:,0]-cx)*20,'i2',True); c.put('ty',(T[:,1]-cy)*20,'i2',True); c.put('tz',T[:,2]*20,'i2',True); c.put('tk',T[:,3],'u1'); c.put('th',T[:,4]*7,'u1'); c.put('tr',T[:,5]*25,'u1'); c.put('tt',T[:,6],'u1')
    return k,c.done(),len(ix)
@nb.njit(cache=True,parallel=True)
def hidden_edges(xy,o,n,bq,V,cl,ro,po):
    """1 where a simplified silhouette wall is (mostly) a party wall buried against a neighbour"""
    out=np.zeros(len(xy),np.uint8)
    for k in nb.prange(len(o)):
        q=bq[k]
        if q<0: continue
        for e in range(n[k]):
            ax,ay=xy[o[k]+e]; bx,by=xy[o[k]+(e+1)%n[k]]; dx,dy=bx-ax,by-ay; L=np.hypot(dx,dy)
            if L<.5: continue
            dx/=L; dy/=L; s=0.
            for p in range(po[q],po[q+1]):
                a,b=ro[p],ro[p+1]
                for v in range(a,b):
                    if cl[v]!=0: continue
                    w=v+1 if v+1<b else a; ex,ey=V[w,0]-V[v,0],V[w,1]-V[v,1]; l=np.hypot(ex,ey)
                    if l<.3 or abs(ex*dy-ey*dx)>.22*l: continue
                    mx,my=(V[w,0]+V[v,0])/2-ax,(V[w,1]+V[v,1])/2-ay
                    if abs(mx*dy-my*dx)<1.6 and -.5<mx*dx+my*dy<L+.5: s+=l
            if s>.6*L: out[o[k]+e]=1
    return out
def build_far(S,tiles):
    from style import ARCH
    po,ro,V=S['po'],S['ro'],S['V']; ism=S['ismain']; nB=len(po)-1; polys=shapely.polygons([shapely.linearrings(V[ro[p]:ro[p+1],:2]) for p in range(len(ro)-1)]); pa=shapely.area(polys); zt=np.maximum.reduceat(V[:,2],ro[:-1]); zl=np.minimum.reduceat(V[:,2],ro[:-1])
    g_all,b=geoms('buildings'); src=g_all[S['b_src']]; ob=obbs(np.array([shapely.get_geometry(x,0) for x in src])); area=S['area']; out=[]; rows=[]
    def rect(o): c=o[:2]; u=o[2:4]; n=np.array([-u[1],u[0]]); a,d=o[4]/2,o[5]/2; return np.array([c-u*a-n*d,c+u*a-n*d,c+u*a+n*d,c-u*a+n*d])
    simp=shapely.simplify(shapely.get_geometry(src,0),1.1)
    XY=[];rec=[];bq=[]
    tl=np.floor((S['cen']-[X0,Y0])/TILE).astype(int)
    for q in range(nB):
        a=area[q]; h=S['h'][q]; z=S['b_gz'][q]; ps=np.arange(po[q],po[q+1]); mp_=S['mainp'][q]; rc=r565(S['rgb'][mp_][None])[0]; wc=r565(S['col'][q][None])[0]; t=tl[q]; tid=(t[0]%8)+(t[1]%8)*8; o=ob[q]; sty=S['arch'][q]; fl=min(S['floors'][q],255); yq=S['year'][q]; sty=23 if sty==4 and yq>=1918 else 24 if sty==12 and 1998<=yq<=2016 and fl<=9 and S["seed"][q]%10<8 else sty  # the same eras web/js/geom/spec.js draws
        if a<9: continue
        if S['rk'][q]:
            ridge=zt[ps[ism[ps]]].max()-z; eave=zl[ps[ism[ps]]].min()-z; r=rect(o); 
            if S['rk'][q]==2: r=np.roll(r,-1,0)
            rec.append((4,z,max(eave,2),wc,rc,sty|64,fl,tid,max(0,ridge-eave),t)); XY.append(r); bq.append(q); continue
        if a>.86*o[4]*o[5] or a<45: r=rect(o)
        else: r=shapely.get_coordinates(simp[q])[:-1]; r=r if shapely.Polygon(r).exterior.is_ccw else r[::-1]
        if len(r)<3 or len(r)>60: r=rect(o)
        hh=zt[mp_]-z if len(ps)>1 else h
        rec.append((len(r),z,max(hh,2),wc,rc,sty,fl,tid,0,t)); XY.append(r); bq.append(q)
        if len(ps)>1:
            for p in ps:
                if p!=mp_ and zt[p]-zt[mp_]>3.2 and pa[p]>40:
                    pr=obbs(polys[p:p+1])[0]; c_=shapely.get_coordinates(polys[p].simplify(1.2))[:-1]; r=rect(pr) if pa[p]>.8*pr[4]*pr[5] or len(c_)<3 or len(c_)>40 else c_; rec.append((len(r),z,zt[p]-z,wc,rc,sty,fl,tid,0,t)); XY.append(r); bq.append(-1)
    nbk=len(rec); log('far: Brooklyn prisms',nbk)
    # ---- the rest of the skyline
    bk=np.zeros(len(g_all),bool); bk[S['b_src']]=True; hr=num(b['height_roof'],0)*FT; ge=num(b['ground_elevation'],0)*FT; A_=shapely.area(g_all); boro=np.array([s[:1] for s in b['base_bbl']]); B=[g for g,n in zip(*(lambda r:(r[0],r[1]['boroname']))(geoms('boro',['boroname']))) if n=='Brooklyn'][0]; bs=B.simplify(60); shapely.prepare(bs)
    ce=shapely.get_coordinates(shapely.centroid(g_all[~shapely.is_empty(g_all)&(A_>1)])); I=np.nonzero(~shapely.is_empty(g_all)&(A_>1))[0]; d=shapely.distance(shapely.points(ce),bs)
    keep=~bk[I]&(A_[I]>28)&((d<700)|(d<2600)&(A_[I]>70)|(boro[I]=='1')&(ce[:,1]<13500)&(A_[I]>60)|(hr[I]>26)&(d<9000)); I=I[keep]; ce=ce[keep]; log('far: context buildings',len(I))
    ob2=obbs(np.array([shapely.get_geometry(x,0) for x in g_all[I]])); gm={}
    for q in('DA12','DA10','DA5'):
        z=np.load(WORK/f'gml_{q}.npz'); z={k:z[k] for k in z.files}
        for k,a in enumerate(z['doitt'].tolist()): gm[a]=(z,k)
    do=[int(float(b['doitt_id'][k] or 0)) for k in I]; yr=num(b['construction_year'],1930); from style import PAL
    import zlib as zz
    from PIL import Image
    for q,k in enumerate(I):
        h=hr[k]; z=ge[k]; 
        if h<2: continue
        t=(int((ce[q,0]-X0)//TILE),int((ce[q,1]-Y0)//TILE)); tid=(t[0]%8)+(t[1]%8)*8; y=yr[k]; H=zz.crc32(str(k).encode()); a=A_[k]
        sty='glass_tower' if h>60 and y>1955 and H%10<8 else 'prewar_apt' if h>22 and y<1945 else 'modern_apt' if y>1995 and h>12 else 'postwar_apt' if h>18 else 'tenement' if h>12 else 'warehouse' if a>900 else 'brick_semi' if boro[k]=='4' else 'row_brick'; pal=PAL[sty]; wc=r565(np.array(pal[(H>>8)%len(pal)],np.uint8)[None])[0]; rc=r565(np.array([[150,148,142],[176,174,168],[110,108,106],[196,194,188]][H>>16&3],np.uint8)[None])[0]; fl=max(1,int(h/3.4)); o=ob2[q]
        parts=[]
        if h>32 and do[q] in gm:
            D,m=gm[do[q]]
            for r in range(D['bo'][m],D['bo'][m+1]):
                v=D['xyz'][D['ro'][r]:D['ro'][r+1]].astype(float); pg=shapely.Polygon(v[:,:2]); 
                if pg.area>25 and v[:,2].max()-z>4:
                    c_=shapely.get_coordinates(pg.simplify(1.0))[:-1]; pr=obbs(np.array([pg]))[0]; r_=rect(pr) if pg.area>.86*pr[4]*pr[5] or len(c_)<3 or len(c_)>50 else c_
                    if shapely.Polygon(r_).exterior.is_ccw is False: r_=r_[::-1]
                    parts.append((r_,v[:,2].max()-z))
            parts=sorted(parts,key=lambda p:-p[1])[:14]
        if not parts:
            r_=rect(o)
            if a<.72*o[4]*o[5] and a>250:
                c_=shapely.get_coordinates(shapely.get_geometry(g_all[k],0).simplify(1.6))[:-1]
                if 2<len(c_)<40: r_=c_ if shapely.Polygon(c_).exterior.is_ccw else c_[::-1]
            parts=[(r_,h)]
        for r_,hh in parts: rec.append((len(r_),z,hh,wc,rc,ARCH.index(sty)|128,min(fl,255),tid,0,t)); XY.append(r_)
    # elevated railways, so the els stay in the skyline beyond the detailed ring
    for v in G['rl']['bents'].values():
        for x,y,z,a,l,r,gl,gr,via,nx in v:
            if nx is None: continue
            X,Y,Z,l1,r1,a1=nx; p=np.array([[x+np.sin(a)*-r,y+np.cos(a)*r],[X+np.sin(a1)*-r1,Y+np.cos(a1)*r1],[X+np.sin(a1)*-l1,Y+np.cos(a1)*l1],[x+np.sin(a)*-l,y+np.cos(a)*l]]); t=(int((x-X0)//TILE),int((y-Y0)//TILE)); col=r565(np.array([[176,170,158] if via else [122,150,142] if y<3500 else [152,154,136]],np.uint8))[0]
            rec.append((4,min(z,Z)-1.6,1.6+abs(z-Z)/2,col,r565(np.array([[104,94,84]],np.uint8))[0],ARCH.index('shed'),1,(t[0]%8)+(t[1]%8)*8,0,t)); XY.append(p)
    n=np.array([r[0] for r in rec]); oo=np.concatenate([[0],np.cumsum(n)[:-1]]); xy=np.concatenate(XY); hid=np.zeros(len(xy),np.uint8); m=oo[nbk]; hid[:m]=hidden_edges(xy[:m].astype(float),oo[:nbk],n[:nbk],np.array(bq),V.astype(float),S['cls'],ro,po); log('far walls',len(xy),'buried',int(hid.sum())); reg=defaultdict(list)
    for q,r in enumerate(rec): reg[(r[9][0]//8,r[9][1]//8)].append(q)
    G['far']=dict(n=n,o=oo,xy=xy,q=hid,z=np.array([r[1] for r in rec]),h=np.array([r[2] for r in rec]),w=np.array([r[3] for r in rec]),r=np.array([r[4] for r in rec]),s=np.array([r[5] for r in rec]),f=np.array([r[6] for r in rec]),t=np.array([r[7] for r in rec]),rd=np.array([r[8] for r in rec]),reg=dict(reg)); return nbk,len(rec)-nbk
def main():
    z=np.load(WORK/'bk_stage2.npz'); S={k:z[k] for k in z.files}; G['S']=S; pr=pickle.load(open(WORK/'props.pkl','rb')); G['pr']=pr['tiles']; G['seg']=pr['st']; G['lanes'],G['ctl']=(pickle.load(open(WORK/f,'rb')) for f in('lanes.pkl','control.pkl')); names=pr['names']; G['gr']=pickle.load(open(WORK/'ground.pkl','rb')); G['rl']=pickle.load(open(WORK/'rail.pkl','rb')); log('loaded')
    ni={n:i for i,n in enumerate(names)}; from style import norm
    nn={norm(n):i for i,n in enumerate(names)}; P=load('pluto',{'bbl','address'}); ad={int(float(b)):a for b,a in zip(P['bbl'],P['address']) if b[:1]=='3'}
    no=np.zeros(len(S['b_bbl']),int); sn=np.full(len(no),65535)
    for q,b in enumerate(S['b_bbl']):
        m=re.match(r'^(\d+)\S*\s+(.*)$',ad.get(int(b),''))
        if m: 
            k=norm(m[2]); 
            if k not in nn: nn[k]=len(names); names.append(m[2])
            no[q]=min(65535,int(m[1])); sn[q]=nn[k]
    # the lot's filed address is one for all its buildings; the city's address points know each building's own number
    A=np.load(WORK/'addr_bin.npz'); o=np.lexsort((A['num'],A['bin'])); ab,an,asd=A['bin'][o],A['num'][o],A['sid'][o]; st_=[norm(x) for x in A['ids']]; lo,hi=np.searchsorted(ab,S['b_bin'],'left'),np.searchsorted(ab,S['b_bin'],'right'); fixed=0
    for q in np.nonzero(hi>lo)[0]:
        c=[(int(an[i]),int(asd[i])) for i in range(lo[q],hi[q])]
        if any(n==no[q] and nn.get(st_[k])==sn[q] for n,k in c): continue
        n,k=next(((n,k) for n,k in c if nn.get(st_[k])==sn[q]),c[0]); m=st_[k]
        if m not in nn: nn[m]=len(names); names.append(A['ids'][k])
        no[q]=min(65535,n); sn[q]=nn[m]; fixed+=1
    log('house numbers corrected from address points',fixed)
    G['no'],G['sn']=no,sn; t=np.floor((S['cen']-[X0,Y0])/TILE).astype(int); bt=defaultdict(list)
    for q,a in enumerate(map(tuple,t.tolist())): bt[a].append(q)
    G['bt']={k:np.array(v) for k,v in bt.items()}; st=defaultdict(list)
    for s in pickle.load(open(WORK/'stores.pkl','rb')): st[s[0]].append(s)
    G['st']=st; bn={}; bi={int(b):q for q,b in enumerate(S['b_bin'])}
    for _,c,tg in pickle.load(open(WORK/'osm_bldg.pkl','rb')):
        if 'name' in tg and tg.get('nycdoitt:bin','').isdigit() and int(tg['nycdoitt:bin']) in bi: bn[bi[int(tg['nycdoitt:bin'])]]=tg['name'][:60]
    G['bn']=bn; dem=np.nan_to_num(np.load(WORK/'dem4.npy'),nan=-1.5); G['demt']=lambda t:np.maximum(dem[t[1]*64:t[1]*64+65,t[0]*64:t[0]*64+65],-2.5)
    ts=sorted(set(G['gr'])|set(G['bt'])); reg=defaultdict(list)
    log(len(ts),'tiles'); sz=0
    with mp.Pool(4) as p:
        for a,b in p.imap_unordered(tile,ts,16): reg[(a[0]//4,a[1]//4)].append((a,b)); sz+=len(b)
    (TILES/'r').mkdir(parents=True,exist_ok=True); [f.unlink() for f in (TILES/'r').glob('*.bin')]
    for k,v in reg.items():
        v.sort(); o=8+12*len(v); hd=b'BKR1'+struct.pack('<I',len(v))
        for a,b in v: hd+=struct.pack('<HHII',a[0],a[1],o,len(b)); o+=len(b)
        (TILES/'r'/f'{k[0]}_{k[1]}.bin').write_bytes(hd+b''.join(b for _,b in v))
    log(len(reg),'regions',f'{sz/1e6:.1f} MB')
    ft=defaultdict(list)
    for t,r in G['pr'].items():
        a=np.array(r['trees'],float).reshape(-1,5)
        if len(a): x,y=a[:,0]+X0+t[0]*TILE,a[:,1]+Y0+t[1]*TILE; ft[(t[0]//8,t[1]//8)].append(np.c_[x,y,dem[np.clip(((y-Y0)/4+.5).astype(int),0,dem.shape[0]-1),np.clip(((x-X0)/4+.5).astype(int),0,dem.shape[1]-1)],a[:,2:5],np.full(len(a),(t[0]%8)+(t[1]%8)*8)])
    G['ftree']={k:np.concatenate(v) for k,v in ft.items()}
    nb,nc=build_far(S,ts); (TILES/'far').mkdir(exist_ok=True); [f.unlink() for f in (TILES/'far').glob('*.bin')]; fr=[]
    with mp.Pool(4) as p:
        for k,b,n in p.imap_unordered(far_region,list(G['far']['reg'])): 
            if b: (TILES/'far'/f'{k[0]}_{k[1]}.bin').write_bytes(b); fr.append([k[0],k[1],n,len(b)])
    log(len(fr),'far regions',f'{sum(f[3] for f in fr)/1e6:.1f} MB')
    ng,nd=geoms('nta'); hood=[]
    for g,a,c in zip(ng,nd['ntaname'],nd['boroname']):
        if c=='Brooklyn': 
            r=[[round(float(v)) for v in p] for p in shapely.get_coordinates(max(shapely.get_parts(g),key=lambda q:q.area).simplify(25))[:-1]]; hood.append([a,r])
    mp_=TILES/'map'/'index.json'; idx=dict(maps=sorted({(t[0]//8,t[1]//8) for t in G['gr']}),tile=TILE,x0=X0,y0=Y0,x1=X1,y1=Y1,ctx=list(B32),tiles=[list(map(int,a)) for a in ts],regions=[list(map(int,k)) for k in sorted(reg)],far=sorted(fr),names=names,hoods=hood,stations=[[a,r,round(x),round(y),k] for a,r,x,y,k in G['rl']['stations']],counts=dict(buildings=int(len(S['b_bin'])),far=int(nb),context=int(nc),trees=sum(len(r['trees']) for r in G['pr'].values()),cars=sum(1 for r in G['pr'].values() for p in r['props'] if p[0]==23),stores=sum(map(len,st.values()))))
    (OUT/'index.json').write_text(json.dumps(idx,separators=(',',':'),default=lambda v:v.item() if hasattr(v,'item') else str(v))); log('index',(OUT/'index.json').stat().st_size, idx['counts'])
    d32=np.load(WORK/'dem32.npy'); a=np.clip(np.nan_to_num(d32,nan=-3)*50,-150,32000).astype('<i2'); (OUT/'dem32.bin').write_bytes(zlib.compress(np.diff(a.astype(int),axis=1,prepend=0).astype('<i2').tobytes(),9)); log('dem32',(OUT/'dem32.bin').stat().st_size)
if __name__=='__main__': main()
