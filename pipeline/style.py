#!/usr/bin/env python3
"""Stage 3 - architecture: which kind of Brooklyn building is each one, what is it made of,
which wall is its front, and which real businesses trade from it.

Hard data wins (LPC style/material, OSM material/colour, PLUTO class/year/floors).  Where nothing is
recorded the archetype comes from rules over (class, year, floors, attachment, neighbourhood); those
choices are plausible, not surveyed, and `src` keeps track of which is which."""
import sys, pickle, re, time, zlib
from collections import Counter, defaultdict
import numpy as np, shapely
from common import *
T0=time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)
ARCH='brownstone row_brick limestone row_frame tenement prewar_apt postwar_apt nycha frame_house brick_semi infill glass_tower modern_apt taxpayer loft warehouse church school civic office garage shed parking'.split()
A={k:i for i,k in enumerate(ARCH)}
ABB=dict(AVENUE='AVE',STREET='ST',PLACE='PL',ROAD='RD',BOULEVARD='BLVD',DRIVE='DR',PARKWAY='PKWY',COURT='CT',LANE='LN',TERRACE='TER',EAST='E',WEST='W',NORTH='N',SOUTH='S',SQUARE='SQ',PLAZA='PLZ',SAINT='ST',FORT='FT',HIGHWAY='HWY',EXPRESSWAY='EXPY')
def norm(s):
    s=re.sub(r"[^A-Z0-9 ]",'',s.upper()); return ' '.join(ABB.get(w,re.sub(r'^(\d+)(ST|ND|RD|TH)$',r'\1',w)) for w in s.split())
def hx(s): return tuple(int(s[i:i+2],16) for i in(0,2,4))
PAL={ # wall colours, sampled by eye from the reference photographs, weathered not saturated
 'brownstone':['6b4a3a','74503f','7d5a48','5f4336','8a6653','664839','7a5140','55392f'],
 'row_brick':['8c4a3a','964f3d','7e4335','a0604c','8a5a4a','b08a72','6e3f34','9a5444'],
 'limestone':['cfc4ae','c7baa2','d6cdb9','bdb19a','cabfa9'],
 'row_frame':['e4e1d8','dcd8cc','c9c5b8','ebe7dc','cfd1ce','d8d2c2','b7bfc2','b9a58c','e2ddd2','a9b3a4','9aa7b0','c4b0a0','b5b2aa','dbd0b6','a3907c','8b9a8c'],
 'tenement':['8f4d3b','9c5b45','7a4234','b58d6c','a86b52','86503f','c0a380','6f3e33'],
 # brick of 1918-41: weathered tan, olive and buff outnumber the reds; and the brick faces of 1998-2016 blocks
 'tenement_late':['a18a66','917a58','9a5a44','b39b77','86714f','84483a','a98c68','7c6a4e','b9a588','6f5342'],
 'row_late':['a0785a','b3977a','94553f','8a4a3a','a98866','9c6a50'],
 'apt_brick':['9c5a48','8a4a3c','a96a52','7c463a','b08a66','94604c','a5573f'],
 'prewar_apt':['93563f','a3694f','b48a68','8a4b3a','c2a98a','a87d5c','7c4636','bb9a78'],
 'postwar_apt':['a65a44','b2705a','c9b79c','bfae98','9d523f','d3cab8','b0866c'],
 'nycha':['96503e','8d4a3a','a15d49','a87058'],
 'frame_house':['d9d4c6','c8cfcf','b9c3b2','e4dfd3','aab6bd','cbb99c','9caa98','ddd0b4','8c9ca8','c3b2a4','efeae0','a89a86'],
 'brick_semi':['a0573f','b06a50','96503c','c2a184','8c4a39','bd9474','aa6148','cbb393'],
 'infill':['b98e72','c8a88a','a8664f','d0bfa6','b57d62','c4b59e','9f5a46'],
 'glass_tower':['7f98a6','6f8b9c','8fa6b0','5f7a8a','93a3a8'],
 'modern_apt':['8d8f8f','5b5e61','b9b7b0','a4654d','d0cec6','70665e','454a4e','c2b4a0'],
 'taxpayer':['a5664e','b99a7c','c6b69e','93533f','cfc7b6','a98a70'],
 'loft':['9a5b45','a86e54','b7a68c','8b4c3b','c4bba9','7d4537'],
 'warehouse':['9e6149','b5a48c','8c5240','bab4a7','a7a39a','c7bda9','77706a'],
 'church':['8f5a47','8d8676','a7997f','6e6a62','9c6650'],'school':['a4644c','b27a5c','94523f','c0a27e'],
 'civic':['c9c0ad','bdb39f','d2cab9','a5674f'],'office':['a9a59c','8e9497','c0b7a6','9d6450'],
 'garage':['b2a793','a3654e','c5bfb0','8f8a80'],'shed':['a7a39a','8f8a80','b5b2aa'],'parking':['b5b0a6','a8a49b']}
PAL={k:[hx(c) for c in v] for k,v in PAL.items()}
def soot(c,t=.2): l=c[0]*.3+c[1]*.6+c[2]*.1; return tuple(round(v+(l-v)*t+4) for v in c)      # a century of street grime greys brick
for k in('row_brick','tenement','tenement_late','row_late','apt_brick','prewar_apt','postwar_apt','nycha','brick_semi','infill','taxpayer','loft','warehouse','church','school'): PAL[k]=[soot(c,.34 if k in('tenement_late','row_late') else .2) for c in PAL[k]]
MAT=[('brownstone','brownstone'),('limestone','limestone'),('brick','row_brick'),('wood','row_frame'),('frame','row_frame'),('shingle','row_frame'),('stucco','limestone'),('sandstone','brownstone'),('stone','limestone')]
BSTONE={'Bedford-Stuyvesant (West)','Bedford-Stuyvesant (East)','Park Slope','Carroll Gardens-Cobble Hill-Gowanus-Red Hook','Fort Greene','Clinton Hill','Brooklyn Heights','Prospect Heights','Crown Heights (North)','Downtown Brooklyn-DUMBO-Boerum Hill','Ocean Hill'}
LIME={'Crown Heights (South)','Prospect Lefferts Gardens-Wingate','Sunset Park (West)','Sunset Park (Central)','Bay Ridge','Windsor Terrace-South Slope','Lincoln Terrace Park'}
FRAME={'Greenpoint','Bushwick (West)','Bushwick (East)','East Williamsburg','Williamsburg','Cypress Hills','East New York (North)','East New York-New Lots','South Williamsburg','Windsor Terrace-South Slope','Sunset Park (West)'}
def load_all():
    z=np.load(WORK/'bk_stage1.npz'); return {k:z[k] for k in z.files}
def main():
    S=load_all(); V,cls,zb,ro,po,pb=[S[k] for k in('V','cls','zb','ro','po','pb')]; nB=len(po)-1; bins=S['b_bin']; bbl=S['b_bbl']; gz=S['b_gz']; mainp=S['mainp']; area=S['area']
    log(nB,'buildings',len(V),'verts')
    nxt=np.arange(len(V))+1; nxt[ro[1:]-1]=ro[:-1]; D=V[nxt,:2]-V[:,:2]; L=np.hypot(*D.T); vp=np.repeat(np.arange(len(ro)-1),np.diff(ro)); vb=pb[vp]
    un=np.c_[D[:,1],-D[:,0]]/np.maximum(L,1e-6)[:,None]; mid=(V[:,:2]+V[nxt,:2])/2
    ld=lambda c: np.bincount(vb,weights=L*(cls==c),minlength=nB)
    hid,party,street,yard,alley=ld(0),ld(1),ld(2),ld(3),ld(4); outer=hid+party+street+yard+alley; att=(hid+party)/np.maximum(outer,1)
    cen=np.c_[np.bincount(vb,V[:,0],nB),np.bincount(vb,V[:,1],nB)]/np.bincount(vb,minlength=nB)[:,None]
    ng,nd=geoms('nta'); si,ti=shapely.STRtree(ng).query(shapely.points(cen),predicate='within'); nta=np.full(nB,-1); nta[si]=ti; names=nd['ntaname']
    # ---- streets
    cg,cd=geoms('centerline',['rw_type','full_street_name','stname_label','boroughcode']); rw=np.array(cd['rw_type']); ok=np.isin(rw,['1','13','10'])&~shapely.is_empty(cg)
    cg=cg[ok]; cn=np.array([norm(s) for s in np.array(cd['full_street_name'])[ok]],object)
    P=load('pluto',{'bbl','address','bldgclass','landuse','numfloors','yearbuilt','unitsres','comarea','retailarea','resarea','overlay1','lotfront','histdist','landmark','numbldgs','officearea','zonedist1','yearalter1','ownername'})
    pi={int(float(b)):i for i,b in enumerate(P['bbl']) if b[:1]=='3'}; pl=np.array([pi.get(int(b),-1) for b in bbl]); log('pluto matched',(pl>=0).mean())
    # ---- primary front: the street wall whose street is the one in the tax address
    e=np.nonzero((cls==2)&(L>.9))[0]; q,near=shapely.STRtree(cg).query_nearest(shapely.points(mid[e]+un[e]*5),max_distance=60,all_matches=False); en=np.full(len(e),None,object); en[q]=cn[near]
    addr=[norm(re.sub(r'^\S+\s','',P['address'][i])) if i>=0 else '' for i in pl]
    score=defaultdict(float); 
    for k,i in enumerate(e): 
        ang=int(round(np.degrees(np.arctan2(un[i,1],un[i,0]))/30))%12; score[(vb[i],ang)]+=L[i]*(3 if en[k] and en[k]==addr[vb[i]] else 1)
    best={}; 
    for (b,a),s in score.items():
        if s>best.get(b,(0,0))[0]: best[b]=(s,a)
    for i in e:
        ang=int(round(np.degrees(np.arctan2(un[i,1],un[i,0]))/30))%12; d=abs(ang-best[vb[i]][1]); 
        if min(d,12-d)==0: cls[i]=6
    front=ld(6); corner=ld(2)>3; log('front edges',(front>0).mean())
    # setback of front wall from the sidewalk
    sw,_=geoms('sidewalk'); f=np.nonzero(cls==6)[0]; q,d=shapely.STRtree(sw).query_nearest(shapely.points(mid[f]),max_distance=30,return_distance=True,all_matches=False); yd=np.full(nB,25.); np.minimum.at(yd,vb[f[q[0]]],d); yd[front==0]=0; log('setbacks',np.percentile(yd[front>0],[10,50,90]))
    # ---- recorded architecture
    lp=load('lpc'); lpc={}
    for i,b in enumerate(lp['bin']):
        try: lpc[int(float(b))]=(lp['mat_prim'][i].lower(),lp['style_prim'][i].lower(),lp['build_type'][i].lower(),lp['date_low'][i])
        except ValueError: pass
    osm=pickle.load(open(WORK/'osm_bldg.pkl','rb')); ot={}
    for _,c,t in osm:
        b=t.get('nycdoitt:bin')
        if b and ('building:colour' in t or 'building:material' in t or 'building:levels' in t or 'name' in t or 'shop' in t or 'amenity' in t):
            try: ot[int(b.split(';')[0])]=t
            except ValueError: pass
    del osm; log('lpc',len(lpc),'osm tagged',len(ot))
    COL=dict(red='96503e',brown='6b4a3a',white='dcd8cc',grey='9a9a96',gray='9a9a96',beige='c9b79c',tan='c2a184',yellow='cdb877',blue='7f98a6',black='3f4143',brick='9a5444',orange='b06a50',green='8b9a8c',silver='a8adb0')
    def ocol(s):
        s=s.lower().strip()
        if re.fullmatch('#[0-9a-f]{6}',s): return hx(s[1:])
        return hx(COL[s]) if s in COL else None
    arch=np.zeros(nB,np.uint8); col=np.zeros((nB,3),np.uint8); fl=np.zeros(nB,np.uint8); yr=np.zeros(nB,np.int16); flag=np.zeros(nB,np.uint16); seed=np.zeros(nB,np.uint16); src=np.zeros(nB,np.uint8)
    ztop=np.maximum.reduceat(V[:,2],ro[:-1]); h=np.where(S['b_h']>2.2,S['b_h'],np.maximum(ztop[mainp]-gz,2.2)); hmax=np.maximum.reduceat(ztop,po[:-1])-gz; rk=S['rk']; fc=S['b_fc']; Yb=S['b_yr']
    big={}                                    # largest building on each lot carries the lot's use
    for i in range(nB):
        if pl[i]>=0 and area[i]>big.get(bbl[i],(0,0))[0]: big[bbl[i]]=(area[i],i)
    for i in range(nB):
        p=pl[i]; n=names[nta[i]] if nta[i]>=0 else ''; pc=P['bldgclass'][p] if p>=0 else 'V0'; c0=pc[:1]
        f=lambda k:float(P[k][p] or 0) if p>=0 else 0.
        y=int(Yb[i]) or int(f('yearbuilt')) or 1930; main=p>=0 and big[bbl[i]][1]==i; nf=f('numfloors') if main else 0; H_=h[i]; ar=area[i]; b=int(bins[i]); t=ot.get(b,{}); L_=lpc.get(b)
        res=f('resarea')>0 or f('unitsres')>0; com=f('comarea')>0; a=None; ded=False
        if nf<1 or not 2.4<=H_/nf<=6.2:
            try: nf=float(t.get('building:levels',0))
            except ValueError: nf=0
        ind=c0 in 'EFG' ; per=3.9 if ind or c0 in 'WMIOK' else 3.05 if y>1940 else 3.25
        if not nf or not 2.3<=H_/nf<=7: nf=max(1,round(H_/per))
        attached=att[i]>.28; semi=.12<att[i]<=.28
        own=P['ownername'][p] if p>=0 else ''
        # ---------------- archetype
        if fc[i]==5110 or (not main and ar<60 and H_<5): a='garage' if ar>13 else 'shed'
        elif c0=='M' or 'church' in t.get('building',''): a='church' if main else 'civic'
        elif c0=='W': a='school'
        elif c0 in 'IYPJNQU' and ar>120: a='civic' if y<1950 else 'office'
        elif c0=='G' and ar>900 and nf>=2: a='parking'
        elif 'HOUSING AUTHORITY' in own and nf>=2.5: a='nycha'
        elif c0=='V' and ar<30: a='shed'
        elif c0 in 'EG' or c0=='F' and nf<=2 or c0=='V' and not res: a='warehouse' if nf<=2.5 else 'loft'
        elif c0=='F' or c0 in 'LO' and y<1935 and nf>=3 or pc in('D0',) : a='loft'
        elif c0=='O': a='glass_tower' if y>1985 and nf>8 else 'office' if y>1935 else 'civic'
        elif c0=='H': a='modern_apt' if y>1990 and nf<20 else 'glass_tower' if y>1990 else 'prewar_apt'
        elif c0=='K' and nf<=2.6: a='taxpayer'
        elif c0=='K': a='tenement' if y<1935 else 'office'
        elif y>=1998 and nf>=14: a='glass_tower' if (b*7919)%10<6 else 'modern_apt'
        elif y>=2003 and nf>=3.5 or y>=2013: a='modern_apt' if nf>=4.5 or (b*7919)%10<6 else 'infill'
        elif y>=1975 and nf<=5.5 : a='infill' if attached or semi or nf>=3 else 'brick_semi'
        elif y>=1941 and nf>=4: a='postwar_apt'
        elif nf>=4.5 and y>=1912 or c0=='D' and nf>=4: a='prewar_apt' if y<1942 else 'postwar_apt'
        elif (c0=='C' and nf>=3.5 or nf>=4.5) and y<1942 and ar>140: a='tenement'
        elif c0 in 'S' and nf>=2.5: a='tenement' if (n not in FRAME or ar>110) else ('row_frame' if (b*31)%10<4 else 'tenement')
        elif c0 in 'S': a='taxpayer' if nf<=1.6 else 'row_brick' if y<1935 else 'brick_semi'
        elif rk[i] or (not attached and not semi and c0 in 'AB' and y<1945): a='frame_house' if y<1938 or (b*13)%10<4 else 'brick_semi'
        elif y<1915 and (attached or semi):
            r=(zlib.crc32(f'{int(bbl[i])//10000}{y//4}'.encode())%100)/100
            if n in BSTONE and nf>=2.5: a='brownstone' if r<(.62 if y<1902 else .38) else 'limestone' if r>.86 and y>1893 else 'row_brick'
            elif n in LIME: a='limestone' if r<(.6 if y>1898 else .2) else 'row_brick' if r<.86 or n not in FRAME else 'row_frame'
            elif n in FRAME: a='row_frame' if r<.58 else 'row_brick'
            else: a='row_brick' if r<.6 else 'row_frame'
        elif y<1932 and c0=='C' and nf>=3: a='tenement'
        elif y<1932 and n in LIME and nf>=2 and attached: a='limestone' if (int(bbl[i])//10000)%10<4 else 'row_brick'
        elif not attached and not semi and y<1932: a='frame_house'
        else: a='brick_semi'
        # recorded material/style overrides
        if L_ and a not in('garage','shed','church','school') :
            m,sty,bt,_=L_
            for k,v in MAT:
                if k in m:
                    w=v
                    if a in('prewar_apt','postwar_apt','tenement','loft','civic','office','warehouse','taxpayer','glass_tower','modern_apt'): w=a
                    elif 'free-standing' in bt or 'detached' in bt: w='frame_house' if v=='row_frame' else 'row_brick' if v=='row_brick' else v
                    a=w; ded=True; break
        mat=t.get('building:material','')
        if mat=='glass' and nf>5: a='glass_tower'; ded=True
        # ---------------- colour: whole developments share a palette entry, single houses are repainted
        gs=zlib.crc32(f'{int(bbl[i])//10000}|{y}|{int(nf)}|{a}'.encode())&0xffff; us=(b*2654435761)>>12&0xffff
        P_=PAL['tenement_late' if a=='tenement' and y>=1918 else 'row_late' if a=='row_brick' and y>=1918 else 'apt_brick' if a=='modern_apt' and 1998<=y<=2016 and round(nf)<=9 and gs%10<8 else a]; solo=a in('row_frame','frame_house','modern_apt','garage','warehouse','taxpayer','church','civic'); k=(us if solo or us%7==0 else gs)%len(P_); c=np.array(P_[k],float)
        if L_ and a=='row_brick' and 'red' in L_[0]: c=np.array(soot(hx('934a3a')),float)
        if L_ and ('buff' in L_[0] or 'roman' in L_[0]): c=np.array(hx('b99f7e'),float)
        o=ocol(t.get('building:colour','')) if 'building:colour' in t else None
        if o: c=np.array(o,float)*.9+8; ded=True
        c*=1+((us>>4)%17-8)/(60 if a=='tenement' else 110)
        shop=(c0 in 'KS' or pc in('C7','D6','D7','RM','RK','R7','O7','O5') or f('retailarea')>200 or (com and P['overlay1'][p]!='' and not c0 in 'IWMYEFG')) and main and a not in('garage','shed','church','school')
        arch[i]=A[a]; col[i]=np.clip(c,20,240); fl[i]=min(255,max(1,round(nf))); yr[i]=y; seed[i]=gs; src[i]=2 if o or ded else 1
        flag[i]=(1 if shop else 0)|(2 if attached else 0)|(4 if semi else 0)|(8 if corner[i] else 0)|(16 if L_ or (p>=0 and (P['histdist'][p] or P['landmark'][p])) else 0)|(32 if res else 0)|(64 if rk[i] else 0)|(128 if main else 0)
    log('archetypes',dict(Counter(ARCH[a] for a in arch).most_common()))
    # ---- real businesses -> nearest street wall
    bi={int(b):i for i,b in enumerate(bins)}; O=pickle.load(open(WORK/'osm.pkl','rb')); poi=[]
    KA={'restaurant','fast_food','cafe','bar','pub','pharmacy','bank','dentist','clinic','doctors','ice_cream','veterinary','post_office','cinema','theatre','laundry','childcare','money_transfer','nightclub','driving_school'}
    for lo,la,t in O['nodes']:
        nm=t.get('brand') or t.get('name'); k=t.get('shop') or (t.get('amenity') if t.get('amenity') in KA else None) or (t.get('craft') or t.get('office') if nm else None)
        if k and nm and k!='vacant': poi.append((lo,la,nm,k))
    n0=len(poi); R=load('restaurants'); 
    for i in range(len(R['camis'])):
        if R['dba'][i] and R['longitude'][i] and float(R['longitude'][i])<-70: poi.append((float(R['longitude'][i]),float(R['latitude'][i]),R['dba'][i].title(),'food:'+R['cuisine_description'][i]))
    Q=load('licenses'); keepc=('Tobacco','Stoop','Electronics','Secondhand Dealer - General','Pawn','Cigarette','Laundr')
    for i in range(len(Q['business_name'])):
        if Q['longitude'][i] and Q['business_category'][i].startswith(keepc): poi.append((float(Q['longitude'][i]),float(Q['latitude'][i]),(Q['dba_trade_name'][i] or Q['business_name'][i]).title(),'lic:'+Q['business_category'][i]))
    px,py=ll2xy([p[0] for p in poi],[p[1] for p in poi]); bt=[(t,b) for b,t in ot.items() if ('shop' in t or t.get('amenity') in KA) and (t.get('brand') or t.get('name')) and b in bi]
    log('poi',n0,len(poi),'+',len(bt),'on buildings')
    fe=np.nonzero(((cls==6)|(cls==2))&(L>1.8)&S['ismain'][vp])[0]; tree=shapely.STRtree(shapely.linestrings(np.stack([V[fe,:2],V[nxt[fe],:2]],1)))
    q,j,d=(lambda r:(r[0][0],r[0][1],r[1]))(tree.query_nearest(shapely.points(px,py),max_distance=28,return_distance=True,all_matches=False))
    out=[]; seen=set(); 
    def add(b,v,t,nm,k):
        nm=re.sub(r'\b(Llc|Inc|Corp|Ltd|Co)\b\.?','',nm).strip(' ,.-')[:26]; key=(b,re.sub('[^a-z]','',nm.lower())[:9])
        if len(nm)<2 or key in seen: return
        seen.add(key); out.append((b,int(v),float(t),nm,k)); 
        if arch[b] not in(A['garage'],A['shed']): flag[b]|=1
    for a,k in sorted(zip(q,j)):
        v=fe[k]; u=D[v]/L[v]; t=np.clip((np.array([px[a],py[a]])-V[v,:2])@u,0,L[v]); add(vb[v],v,t,poi[a][2],poi[a][3])
    fb=defaultdict(list)
    for v in fe[cls[fe]==6]: fb[vb[v]].append(v)
    for t,b in bt:
        i=bi[b]
        if fb[i]: v=max(fb[i],key=lambda v:L[v]); add(i,v,L[v]/2,t.get('brand') or t['name'],t.get('shop') or t['amenity'])
    log('stores placed',len(out),'| buildings with storefronts',int((flag&1).sum()))
    S['cls']=cls; np.savez(WORK/'bk_stage2.npz',**S,arch=arch,col=col,floors=fl,year=yr,flag=flag,seed=seed,src=src,yard=yd.astype(np.float32),cen=cen,nta=nta,h=h,hmax=hmax)
    pickle.dump(out,open(WORK/'stores.pkl','wb')); pickle.dump(names,open(WORK/'nta_names.pkl','wb'))
    nm=np.array([bool(ot.get(int(b),{}).get('name')) for b in bins]); print('named',nm.sum())
    for n in('Park Slope','Bushwick (East)','Canarsie','Flatbush (West)-Ditmas Park-Parkville','Brooklyn Heights','Bensonhurst','Bay Ridge'):
        m=np.array([names[k]==n if k>=0 else False for k in nta]); print(n,m.sum(),Counter(ARCH[a] for a in arch[m]).most_common(7))
if __name__=="__main__": main()
