"""Dress the raiders: balaclavas, bandanas, plate vests, chest rigs, belts and packs, fitted to each body and painted here.
usage: python3 -I tools/raid_gear.py <dir with raider_*.npz/.json>   (between build_chars_blender.py and process_chars.mjs)"""
import sys,json,glob,os
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,maximum_filter1d
from PIL import Image,ImageDraw,ImageFilter
S=1536
TILE=dict(skin=[0,0,.5,.5],top=[.5,0,.5,.5],legs=[.5,.5,.375,.375],shoes=[.875,.5,.125,.1875],eyes=[.875,.6875,.0625,.125],hair=[.5,.875,.25,.125],hat=[.5,.875,.25,.125],gloves=[.75,.875,.25,.125],vest=[0,.5,.5,.25],pack=[0,.75,.25,.25],mask=[.25,.75,.25,.25])
BUD=dict(skin=(1500,420),top=(2000,420),legs=(1000,260),shoes=(620,130),eyes=(100,24),hair=(900,220),hat=(900,200),gloves=(620,120),vest=(1900,420),pack=(900,200),mask=(900,240))
COL=dict(black=(38,39,42),olive=(72,74,54),tan=(120,104,78))
rng=np.random.default_rng(7)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def normals(P,I):
    n=np.zeros_like(P);a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]];f=np.cross(b-a,c-a)
    for k in range(3):np.add.at(n,I[:,k],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
class Body:
    def __init__(s,base):
        d=np.load(base+'.npz');s.j=json.load(open(base+'.json'));s.P,s.N,s.U,s.W,s.I,s.K=(d[k] for k in'PNUWIK');s.I=s.I.reshape(-1,3).astype(int);s.kind=[p['kind'] for p in s.j['parts']];s.add=[]
        s.R={k:np.array(v[0]) for k,v in s.j['rest'].items()}
        k=np.isin(s.K,[i for i,a in enumerate(s.kind) if a in('skin','top')]);s.arm=s.W[:,7:10].sum(1)+s.W[:,11:14].sum(1);s.t=k&(s.arm<.3)
        hd=s.W[:,4]+s.W[:,5];s.tp=s.P[s.t&(hd<.3)&(s.P[:,1]<s.R['neck_01'][1]-.012)];s.tree=cKDTree(s.P[k]);s.tw=s.W[k]
    def weights(s,P,clav=.35):
        _,i=s.tree.query(P,k=6);w=s.tw[i].mean(1);w[:,7:10]=0;w[:,11:14]=0;w[:,[6,10]]*=clav;w[:,14:]*=.25;w[:,4:6]*=.3;w[w.sum(1)<1e-3,3]=1;return w/w.sum(1,keepdims=True)
    def part(s,kind,P,I,U,W,tex,nrm=None,N=None):s.add.append((kind,np.asarray(P,np.float32),np.asarray(normals(P,I) if N is None else N,np.float32),np.asarray(U,np.float32),np.asarray(W,np.float32),np.asarray(I),tex,nrm))
def merge(L):
    P,I,U,W,N,o=[],[],[],[],[],0
    for p,i,u,w in L:P.append(p);I.append(i+o);U.append(u);W.append(w);N.append(normals(p,i));o+=len(p)
    return np.concatenate(P),np.concatenate(I),np.concatenate(U),np.concatenate(W),np.concatenate(N)
def grid(nu,nv,keep=None):
    a=np.arange(nu*nv).reshape(nv,nu);q=np.stack([a[:-1,:-1],a[:-1,1:],a[1:,1:],a[1:,:-1]],-1).reshape(-1,4)
    if keep is not None:q=q[keep[q].all(1)]
    return np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
def shell(P,I,U,W,th,ctr):
    """give a sheet an edge: its open rim is folded in toward the body"""
    e={}
    for t in I:
        for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):e[(a,b)]=1
    rim=[(a,b) for a,b in e if(b,a) not in e];v=sorted({x for r in rim for x in r});m={x:i for i,x in enumerate(v)};n=normals(P,I)[v];Q=P[v]-n*th;b0=len(P)
    # outer rim doubled so the fold keeps a hard edge
    P2=np.concatenate([P,P[v],Q]);U2=np.concatenate([U,U[v],U[v]]);W2=np.concatenate([W,W[v],W[v]]);k=len(v);f=[]
    for a,b in rim:i,j=b0+m[a],b0+m[b];f+=[[j,i,i+k],[j,i+k,j+k]]
    return P2,np.concatenate([I,np.array(f)]),U2,W2
def smoothmax(tp,ang,val,pos,A,V,wa,wv):
    """outer envelope of the body around an axis, sampled on a grid of angle A and position V"""
    R=np.zeros((len(V),len(A)))
    for i,v in enumerate(V):
        m=np.abs(pos-v)<wv
        if not m.any():continue
        a,r=ang[m],val[m];d=np.abs((a[None]-A[:,None]+np.pi)%(2*np.pi)-np.pi);R[i]=np.where(d<wa,r[None],0).max(1)
    return R
def fill(R,wrap=True):
    for r in R:
        ok=r>0
        if ok.any() and not ok.all():x=np.arange(len(r));r[~ok]=np.interp(x[~ok],x[ok],r[ok],period=len(r) if wrap else None)
    for i in range(len(R)):
        if not(R[i]>0).any():j=[k for k in range(len(R)) if(R[k]>0).any()];R[i]=R[min(j,key=lambda k:abs(k-i))]
    return R
def vest(b,style,col):
    tp=b.tp;pel=b.R['pelvis'][1];sh=b.R['upperarm_l'][1];neck=b.R['neck_01'][1];L=[]
    arm=sh-.115;y0=pel+(.10 if style!='belt' else -.035);y1=sh-.012;tw=.5  # width of tile used by the wrap: U over theta, V over y in the top 68%
    Y=np.linspace(y0,y1,34) if style!='belt' else np.linspace(y0,y0+.075,7);A=np.linspace(-np.pi,np.pi,113);cz=np.median(tp[(tp[:,1]>y0)&(tp[:,1]<y1),2])
    ang=np.arctan2(tp[:,0],tp[:,2]-cz);rad=np.hypot(tp[:,0],tp[:,2]-cz);R=fill(smoothmax(tp,ang,rad,tp[:,1],A[:-1],Y,.075,.016));R=gaussian_filter(R,(1.6,1.4),mode=('nearest','wrap'));R=np.concatenate([R,R[:,:1]],1)
    aa,yy=np.meshgrid(A,Y);f=np.abs(aa);bk=np.pi-f;t=(yy-y0)/(y1-y0);th=.017 if style=='plate' else .010
    if style!='belt':
        # plates: flat slabs front and back, with the wrap only below the arms
        half_f=np.where(yy<arm,9,.62-.34*ss(arm,y1,yy));half_b=np.where(yy<arm,9,.62-.30*ss(arm,y1,yy));low=ss(y0,y0+.03,yy)
        wrap=(yy>y0+.035)&(yy<arm-.035);keep=(f<half_f)&((f<.80)|wrap)|(bk<half_b)&((bk<.85)|wrap)
        if style=='plate':pl=np.maximum(ss(.78,.60,f),ss(.82,.64,bk))*ss(y0-.01,y0+.03,yy)*ss(y1+.01,y1-.02,yy);R=R+.016*pl
        elif style=='rig':keep&=(yy<sh-.05)|(f<.42)|(bk<.42)
    else:keep=np.ones_like(f,bool)
    R=R+th+.004;P=np.stack([R*np.sin(aa),yy,cz+R*np.cos(aa)],-1).reshape(-1,3);U=np.stack([(aa/np.pi*.5+.5),.32+.68*t],-1).reshape(-1,2);I=grid(len(A),len(Y),keep.reshape(-1))
    used=np.unique(I);m=-np.ones(len(P),int);m[used]=np.arange(len(used));P,U,I=P[used],U[used],m[I];W=b.weights(P);L.append(shell(P,I,U,W,th+.012,None))
    if style!='belt': # shoulder straps, wrapped over from plate to plate
        for sx in(1,-1):
            c=np.array([arm+.0,cz]);X=np.linspace(.072,.128,5)*sx;F=np.linspace(.62,np.pi-.62,26);q=tp[np.sign(tp[:,0])==sx];an=np.arctan2(q[:,1]-c[0],q[:,2]-c[1]);ra=np.hypot(q[:,1]-c[0],q[:,2]-c[1]);R=fill(smoothmax(q,an,ra,np.abs(q[:,0]),F,np.abs(X),.11,.014),False);R=np.maximum(R,.05);R=gaussian_filter(R,(1.2,2.2),mode='nearest')+.012
            fx,xx=np.meshgrid(F,X);P=np.stack([xx,c[0]+R*np.sin(fx),c[1]+R*np.cos(fx)],-1).reshape(-1,3);U=np.stack([.62+.06*(np.abs(xx)-.072)/.056+(.08 if sx<0 else 0),.02+.26*np.abs(((fx-F[0])/(F[-1]-F[0])*2.5+1)%2-1)],-1).reshape(-1,2);I=grid(len(F),len(X));
            if sx>0:I=I[:,::-1]
            L.append(shell(P,I,U,b.weights(P,.5),.012,None))
    # pouches, sized for magazines, standing off the belly
    def pouch(th0,y,w,h,d,uv,lid=True):
        n=np.array([np.sin(th0),0,np.cos(th0)]);t=np.array([np.cos(th0),0,-np.sin(th0)]);i=np.argmin(np.abs(Y-y-h*.5));r=np.interp(th0,A,np.interp(y+h*.5,Y,np.arange(len(Y)))*0+gR[i]);o=n*(r+.002)+np.array([0,y,cz]);g=np.linspace(-1,1,5);P,I,U=[],[],[]
        def face(fn,ur):
            a,c=np.meshgrid(g,g);p=np.array([fn(s_,v_) for s_,v_ in zip(a.ravel(),c.ravel())]);k=sum(len(x) for x in P);P.append(p);I.append(grid(5,5)+k);U.append(np.stack([ur[0]+(a.ravel()*.5+.5)*ur[2],ur[1]+(c.ravel()*.5+.5)*ur[3]],-1))
        rd=.22
        def sq(u,v,z):  # rounded slab
            k=1-.10*max(abs(u),abs(v))**6*z;return o+t*(u*w/2*k)+np.array([0,1,0])*(v*.5+.5)*h+n*(d*z*(1-.16*max(abs(u)**4,abs(v)**4)))
        face(lambda u,v:sq(u,v,1),uv);e=.012
        for fn in(lambda u,v:sq(1,v,.5-.5*u),lambda u,v:sq(-1,v,.5+.5*u),lambda u,v:sq(u,1,.5-.5*v),lambda u,v:sq(u,-1,.5+.5*v)):face(fn,[uv[0]+uv[2]*.02,uv[1]+uv[3]*.04,uv[2]*.10,uv[3]*.3])
        P,I,U=np.concatenate(P),np.concatenate(I),np.concatenate(U);w0=b.weights(o[None]+np.array([[0,h*.5,0]]));L.append((P,I,U,np.repeat(w0,len(P),0)))
    G0=gaussian_filter(fill(smoothmax(tp,ang,rad,tp[:,1],A[:-1],Y,.075,.016)),(1.6,1.4),mode=('nearest','wrap'));gR=np.concatenate([G0,G0[:,:1]],1)+th+.004
    if style=='plate':gR=gR+.016*np.maximum(ss(.78,.60,np.abs(A)),ss(.82,.64,np.pi-np.abs(A)))[None]
    MAG=[0,0,.15,.28];SM=[.16,0,.15,.28];RAD=[.32,0,.12,.28];MED=[.46,0,.15,.28]
    if style=='belt':
        for a in(.75,1.15,-.85):pouch(a,y0-.055,.075,.125,.038,MAG)
        pouch(2.5,y0-.05,.12,.12,.06,MED);pouch(-2.4,y0-.03,.09,.10,.05,SM)
    else:
        ym=y0+.045
        for a in(-.52,-.26,0,.26,.52) if style=='rig' else(-.40,-.13,.13,.40):pouch(a,ym,.070 if style=='rig' else .072,.150,.036,MAG)
        pouch(1.35,ym+.0,.105,.115,.055,MED);pouch(-1.35,ym,.09,.12,.05,SM);pouch(.46,arm-.075,.052,.105,.034,RAD);pouch(-.33,arm-.07,.10,.075,.026,SM)
        pouch(np.pi,ym+.02,.20,.17,.05,MED)
        # radio aerial
        i=np.argmin(np.abs(Y-arm));r=np.interp(.50,A,gR[i])+.02;o=np.array([np.sin(.50)*r,arm+.02,cz+np.cos(.50)*r]);g=np.linspace(0,2*np.pi,7);P=np.array([[o[0]+.0035*np.cos(q)+z*.010,o[1]+z*.17,o[2]+.0035*np.sin(q)-z*.02] for z in(0,1) for q in g]);L.append((P,grid(7,2),np.tile([[.40,.02]],(len(P),1)),np.repeat(b.weights(o[None]),len(P),0)))
    b.part('vest',*(lambda P,I,U,W,N:(P,I,U,W))(*merge(L)),*paint_vest(b,style,col),N=merge(L)[4])
def cloth(w,h,c,amp=9,weave=2):
    a=np.ones((h,w,3))*np.array(c,float);n=gaussian_filter(rng.standard_normal((h,w)),22);n/=np.abs(n).max();a*=1+.16*n[...,None];y,x=np.mgrid[:h,:w];a+=((x//weave+y//weave)%2*2-1)[...,None]*amp*.35;a+=rng.standard_normal((h,w,1))*amp*.7;return a
def save(b,name,a,hgt=None):
    p=os.path.join(b.dir,f'{b.j["name"]}_{name}.png');Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(p);q=None
    if hgt is not None:q=p[:-4]+'_h.png';Image.fromarray(np.clip(hgt,0,255).astype(np.uint8)).convert('RGB').save(q)
    return p,q
def paint_vest(b,style,col):
    w,h=768,384;c=np.array(COL[col]);a=cloth(w,h,c);H=np.full((h,w),120.);v=lambda y:int(h*(1-y))  # rows run down, V runs up
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));d=ImageDraw.Draw(im);hm=Image.fromarray(H.astype(np.uint8));e=ImageDraw.Draw(hm);dk=tuple(int(x*.62) for x in c);lt=tuple(int(min(255,x*1.28)) for x in c)
    for y in range(4,int(h*.68),26): # webbing: a band, its shadow, a stitch every inch and a half
        d.rectangle([0,y,w,y+14],fill=tuple(int(x*1.10) for x in c));d.line([0,y+15,w,y+15],fill=dk,width=2);e.rectangle([0,y,w,y+14],fill=170);e.line([0,y+15,w,y+15],fill=60,width=2)
        for x in range(6,w,23):d.line([x,y,x,y+14],fill=dk,width=2);e.line([x,y,x,y+14],fill=95,width=2)
    d.rectangle([0,0,w,5],fill=dk);d.rectangle([0,int(h*.68)-6,w,int(h*.68)],fill=dk)
    V0=int(h*.72) # pouches live along the bottom
    def P(x0,x1,kind):
        X0,X1=int(x0*w),int(x1*w);y0,y1=V0,h-1;d.rectangle([X0,y0,X1,y1],fill=tuple(int(x*1.04) for x in c));e.rectangle([X0,y0,X1,y1],fill=130);d.rectangle([X0,y0,X1,y1],outline=dk,width=3)
        if kind=='mag':
            m=y0+(y1-y0)*42//100;d.rectangle([X0,y0,X1,m],fill=tuple(int(x*1.16) for x in c));d.line([X0,m,X1,m],fill=tuple(int(x*.4) for x in c),width=4);e.rectangle([X0,y0,X1,m],fill=185);cx=(X0+X1)//2;d.rectangle([cx-8,y0,cx+8,m+22],fill=dk);e.rectangle([cx-8,y0,cx+8,m+22],fill=215);d.rectangle([cx-9,m+4,cx+9,m+18],fill=(18,18,19))
            for s in(X0+7,X1-7):d.line([s,y0+4,s,y1-4],fill=dk,width=1)
        elif kind=='small':m=y0+(y1-y0)//2;d.line([X0,m,X1,m],fill=(24,24,25),width=5);d.line([X0+6,m+14,X1-6,m+14],fill=dk,width=2);d.rectangle([X1-22,m-4,X1-14,m+18],fill=(20,20,21))
        elif kind=='radio':
            d.rectangle([X0,y0,X1,y1],fill=(22,23,25));e.rectangle([X0,y0,X1,y1],fill=150);d.rectangle([X0+14,y0+10,X1-14,y0+30],fill=(48,60,48))
            for k in range(3):
                for q in range(3):d.rectangle([X0+16+q*20,y0+42+k*16,X0+28+q*20,y0+51+k*16],fill=(60,61,63))
        else:
            cx,cy=(X0+X1)//2,(y0+y1)//2;d.line([X0,cy-22,X1,cy-22],fill=(24,24,25),width=4);d.rectangle([cx-24,cy-14,cx+24,cy+26],fill=(34,58,40));d.rectangle([cx-4,cy-7,cx+4,cy+19],fill=(168,166,150));d.rectangle([cx-13,cy+2,cx+13,cy+10],fill=(168,166,150))
    P(0,.15,'mag');P(.16,.31,'small');P(.32,.44,'radio');P(.46,.61,'med')
    X=int(.62*w) # straps
    for k in range(2):x=X+int(k*.08*w);d.rectangle([x,V0,x+int(.06*w),h],fill=tuple(int(q*1.06) for q in c));d.line([x+3,V0,x+3,h],fill=dk,width=2);d.line([x+int(.06*w)-3,V0,x+int(.06*w)-3,h],fill=dk,width=2);d.rectangle([x+4,V0+30,x+int(.06*w)-4,V0+44],fill=(20,20,21));e.rectangle([x+4,V0+30,x+int(.06*w)-4,V0+44],fill=220)
    a=np.asarray(im).astype(float);n=rng.standard_normal((h,w,1));n2=gaussian_filter(rng.standard_normal((h,w)),9);n2/=np.abs(n2).max();a=a*(1+.12*n2[...,None])+n*4.5;return save(b,'vest',a,np.asarray(hm.filter(ImageFilter.GaussianBlur(1.1))).astype(float)+n[...,0]*4)
def pack(b,col):
    tp=b.tp;sh=b.R['upperarm_l'][1];y0=sh-.44;y1=sh+.045;cy=(y0+y1)/2;m=(np.abs(tp[:,0])<.13)&(tp[:,1]>y0)&(tp[:,1]<sh+.0);zb=np.percentile(tp[m,2],2)-.024;hx,hy,hz=.155,(y1-y0)/2,.088;L=[]
    def blob(c,h,uv,n=11,p=5.5,mod=None,flat=False):
        g=np.linspace(-1,1,n);P,I,U,k=[],[],[],0
        for ax in range(3):
            for s in(1,-1):
                a,d=np.meshgrid(g,g);q=np.zeros((n*n,3));o=[i for i in range(3) if i!=ax];q[:,ax]=s;q[:,o[0]]=a.ravel();q[:,o[1]]=d.ravel();r=(np.abs(q)**p).sum(1)**(1/p);x=q/r[:,None]
                if mod is not None:x=mod(x)
                i=grid(n,n);i=i if(s>0)^(ax==1) else i[:,::-1];P.append(x*h+c);I.append(i+k);k+=n*n
                u,v=(q[:,0]*(s if ax==2 else 1),q[:,1]) if ax==2 else((q[:,2],q[:,1]) if ax==0 else(q[:,0],q[:,2]));x0,y0_,w_,h_=uv if ax==2 else[uv[0]+uv[2]*.0,uv[1],uv[2]*.3,uv[3]];U.append(np.stack([x0+(u*.5+.5)*w_,y0_+(v*.5+.5)*h_],-1))
        P,I,U=map(np.concatenate,(P,I,U));w=np.zeros((len(P),20));w[:,3]=.55;w[:,2]=.45;L.append((P,I,U,w))
    def sag(x):
        x=x.copy();x[:,2]*=1+.20*np.exp(-((x[:,1]+.35)/.5)**2)*(x[:,2]<0);x[:,0]*=1-.10*np.clip(x[:,1],0,1)**2;x[:,1]-=.05*(x[:,2]<0)*x[:,0]**2;return x
    c=np.array([0,cy,zb-hz]);blob(c,np.array([hx,hy,hz]),[0,.30,.62,.70],13,5.5,sag);blob(c+[0,-.075,-hz-.022],np.array([.105,.105,.036]),[.64,.62,.36,.36],9,5);blob(c+[0,hy-.035,-.020],np.array([.150,.036,hz+.014]),[0,.30,.62,.12],9,4)
    for s in(1,-1):blob(c+[s*(hx+.018),-.10,.0],np.array([.030,.085,.055]),[.64,.32,.36,.28],7,4)
    # a bedroll strapped across the top
    n=17;m=8;t=np.linspace(0,2*np.pi,n);X=np.linspace(-.215,.215,m);o=c+np.array([0,hy+.052,-.012]);P=[];U=[]
    for i,x in enumerate(X):r=.060*(1+.03*np.sin(i*2.1))*(1 if 0<i<m-1 else .93);P.append(np.stack([np.full(n,x),o[1]+r*np.cos(t),o[2]+r*np.sin(t)],-1));U.append(np.stack([np.full(n,(i/(m-1))*.98+.01),.02+t/(2*np.pi)*.24],-1))
    P=np.concatenate(P);U=np.concatenate(U);I=grid(n,m);W=np.zeros((len(P),20));W[:,3]=.8;W[:,2]=.2;L.append((P,I,U,W))
    for s,i in((-1,0),(1,m-1)):
        P=np.concatenate([[[X[i],o[1],o[2]]],np.stack([np.full(n,X[i]),o[1]+.0558*np.cos(t),o[2]+.0558*np.sin(t)],-1)]);I=np.array([[0,k+1,k+2] if s<0 else[0,k+2,k+1] for k in range(n-1)]);U=np.concatenate([[[.82,.14]],np.stack([.82+.15*np.cos(t),.14+.12*np.sin(t)],-1)]);W=np.zeros((len(P),20));W[:,3]=.8;W[:,2]=.2;L.append((P,I,U,W))
    # shoulder straps down the chest
    ys=sh;arm=sh-.115;cz=np.median(tp[(tp[:,1]>arm-.1)&(tp[:,1]<sh),2])
    for sx in(1,-1):
        X=np.linspace(.095,.145,4)*sx;F=np.linspace(-.35,np.pi-.25,33);q=tp[np.sign(tp[:,0])==sx];an=np.arctan2(q[:,1]-arm,q[:,2]-cz);ra=np.hypot(q[:,1]-arm,q[:,2]-cz);R=fill(smoothmax(q,an,ra,np.abs(q[:,0]),F,np.abs(X),.12,.016),False);R=gaussian_filter(np.maximum(R,.05),(1.2,2.4),mode='nearest')+.018+(.022 if b.j['cast']['gear'].get('vest') in('rig','plate') else 0)
        fx,xx=np.meshgrid(F,X);P=np.stack([xx+sx*.02*(1-np.sin(np.clip(fx,0,np.pi))),arm+R*np.sin(fx),cz+R*np.cos(fx)],-1).reshape(-1,3);U=np.stack([.66+.12*(np.abs(xx)-.095)/.05,.02+.0*fx],-1).reshape(-1,2);U[:,0]-=.36;U[:,1]=.68+.14*np.abs(((fx.reshape(-1)-F[0])/(F[-1]-F[0])*4+1)%2-1);I=grid(len(F),len(X));I=I[:,::-1] if sx>0 else I;L.append(shell(P,I,U,b.weights(P,.5),.014,None))
    P,I,U,W,N=merge(L);h=384;cc=np.array(COL[col])*(.8 if col!='black' else 1.25);a=cloth(h,h,cc,10,3);H=np.full((h,h),120.);im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));d=ImageDraw.Draw(im);hm=Image.fromarray(H.astype(np.uint8));e=ImageDraw.Draw(hm);dk=tuple(int(x*.55) for x in cc);v=lambda y:int(h*(1-y))
    d.rectangle([0,v(.26),h,h],fill=(74,66,54));  # wool roll with two straps
    for x in(.24,.76):d.rectangle([int(x*h)-8,v(.26),int(x*h)+8,h],fill=(26,25,24));e.rectangle([int(x*h)-8,v(.26),int(x*h)+8,h],fill=200)
    for y in(.44,.62,.84):d.line([0,v(y),int(.62*h),v(y)],fill=dk,width=3);e.line([0,v(y),int(.62*h),v(y)],fill=60,width=3)
    for x in(.14,.48):d.rectangle([int(x*h)-7,v(.98),int(x*h)+7,v(.32)],fill=dk);e.rectangle([int(x*h)-7,v(.98),int(x*h)+7,v(.32)],fill=200);d.rectangle([int(x*h)-9,v(.66),int(x*h)+9,v(.61)],fill=(18,18,19))
    d.rectangle([int(.64*h),v(.98),h-2,v(.62)],outline=dk,width=3);d.line([int(.66*h),v(.88),int(.98*h),v(.88)],fill=(28,28,29),width=4);d.rectangle([int(.64*h),v(.60),h-2,v(.32)],outline=dk,width=3)
    n2=gaussian_filter(rng.standard_normal((h,h)),8);n2/=np.abs(n2).max();a=np.asarray(im).astype(float)*(1+.2*n2[...,None])+rng.standard_normal((h,h,1))*5;b.part('pack',P,I,U,W,*save(b,'pack',a,np.asarray(hm.filter(ImageFilter.GaussianBlur(1))).astype(float)+n2*30),N=N)
class Head:
    """the outer hull of the head and neck, addressed by angle and height; the crown is a dome above the brow, so cloth laid on it closes properly"""
    def __init__(s,b):
        k=(b.K==b.kind.index('skin'));hd=b.W[:,4]+b.W[:,5];e=b.P[b.K==b.kind.index('eyes')];s.ey=e[:,1].mean();s.nk=b.R['neck_01'][1];u=b.P[k&(hd>.5)];s.top=u[:,1].max();s.yc=s.ey+.03;s.cz=np.median(u[u[:,1]>s.ey-.05][:,2]);s.chin=s.ey-.112;s.b=b
        if 'hair' in b.kind:h=b.P[b.K==b.kind.index('hair')];s.hair=h
        s.A=np.linspace(-np.pi,np.pi,73)[:-1];s.Y=np.linspace(s.nk-.03,s.yc,40);a=np.arctan2(u[:,0],u[:,2]-s.cz);r=np.hypot(u[:,0],u[:,2]-s.cz);C=fill(smoothmax(u,a,r,u[:,1],s.A,s.Y,.09,.008));i=np.argmin(np.abs(s.Y-(s.nk+.05)));C[:i]=np.minimum(C[:i],C[i]*(1+.10*(1-np.arange(i)/i))[:,None])
        G=gaussian_filter(C,(1.4,1.4),mode=('nearest','wrap'));s.C=np.maximum(G,C-.002);s.E=np.linspace(0,np.pi/2,14);v=u[u[:,1]>s.yc-.02];d=v-np.array([0,s.yc,s.cz]);rr=np.linalg.norm(d,axis=1);el=np.arcsin(d[:,1]/rr);D=fill(smoothmax(v,np.arctan2(d[:,0],d[:,2]),rr,el,s.A,s.E,.12,.09));D[-1]=D[-2:].mean();D=gaussian_filter(D,(1.2,1.6),mode=('nearest','wrap'));D[-1]=D[-1].mean();D[0]=s.C[-1];D[1]=.5*D[1]+.5*s.C[-1];s.D=D;s.H=s.top-s.yc
        q=cKDTree(b.P[k&(hd>.05)]);w=b.W[k&(hd>.05)];s.W=lambda P:(lambda m:m/m.sum(1,keepdims=True))(w[q.query(P,k=5)[1]].mean(1))
    def look(s,T,x,y,X):
        i=np.clip(np.interp(y,X,np.arange(len(X))),0,len(X)-1.001);j=((x+np.pi)/(2*np.pi)*72)%72;a,b=i.astype(int),j.astype(int)%72;f,g=i-a,j-np.floor(j);n=(b+1)%72;return (T[a,b]*(1-f)+T[a+1,b]*f)*(1-g)+(T[a,n]*(1-f)+T[a+1,n]*f)*g
    def at(s,th,h,o):
        """point at angle th and height h (heights above the brow climb the dome), o metres off the skin"""
        c=h<=s.yc;r=s.look(s.C,th,np.minimum(h,s.yc),s.Y)+o;P=np.stack([r*np.sin(th),h,s.cz+r*np.cos(th)],-1);el=np.clip((h-s.yc)/s.H,0,1)*np.pi/2;q=s.look(s.D,th,el,s.E)+o;Q=np.stack([q*np.cos(el)*np.sin(th),s.yc+q*np.sin(el),s.cz+q*np.cos(el)*np.cos(th)],-1);return np.where(c[...,None],P,Q)
def sheet(b,H,P,U,keep,th,W=None):
    nv,nu=P.shape[:2];P=P.reshape(-1,3);U=U.reshape(-1,2);a=np.arange(nu*nv).reshape(nv,nu);q=np.stack([a[:-1,:-1],a[:-1,1:],a[1:,1:],a[1:,:-1]],-1)
    if keep is not None:q=q[keep]
    q=q.reshape(-1,4);I=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);f=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1);I=I[f>1e-9];us=np.unique(I);m=-np.ones(len(P),int);m[us]=np.arange(len(us));P,U,I=P[us],U[us],m[I]
    return shell(P,I,U,H.W(P) if W is None else W,th,None)
def weld(P,I):
    """normals shared across the seam at the back"""
    u,i=np.unique(np.round(P,4),axis=0,return_inverse=True);n=normals(u,i.ravel()[I]);return n[i.ravel()]
def mask(b,kind,col,H):
    """a knitted hood or a folded cloth, laid over the head with ears, nose and lips bridged under the fabric"""
    A=np.linspace(-np.pi,np.pi,73);f=np.abs(A);ey=H.ey;row=lambda a,c,n:np.array([a+(c-a)*t for t in np.linspace(0,1,n)]);h=384;y,x=np.mgrid[:h,:h]
    if kind=='balaclava':
        k=1.02;lip=np.where(f<k,(1-np.clip(f/k,0,1)**3.2)**.5,0);lo=ey-.004-.0165*lip;up=ey-.004+.0195*lip;bot=np.full(73,H.nk+.002)-.022*np.exp(-(f/.7)**2);h1=row(bot,lo,15);h2=row(up,np.full(73,H.top+.0),17);hh=np.concatenate([h1,h2]);aa=np.tile(A,(len(hh),1))
        o=.0062+.0022*np.exp(-((hh-(ey-.004))/.026)**2)*(np.abs(aa)<1.15)+.0026*np.sin(hh*170+np.sin(aa*3)*2.2)*ss(ey-.10,ey-.15,hh)+.0015*np.sin(aa*7+hh*55);keep=np.ones((31,72),bool);keep[14]=False;P=H.at(aa,hh,o)
        U=np.stack([aa/(2*np.pi)+.5,np.clip((hh-H.nk+.03)/(H.top-H.nk+.035),0,1)],-1);G=[sheet(b,H,P,U,keep,.005)]
        rib=np.sin(x*np.pi/4)*.5+.5;r2=np.sin(y*np.pi/4+(x//8%2)*np.pi)*.5+.5;T=100+70*rib*(.7+.3*r2);a=np.ones((h,h,3))*np.array([37,37,40])*(.86+.26*(T-100)/70)[...,None]
    else:
        up=ey-.020-.018*ss(.4,1.5,f)+.004*ss(1.8,3,f);bot=ey-.098-.115*np.exp(-(f/.62)**1.6)+.022*ss(1.2,2.6,f);hh=row(bot,up,17);aa=np.tile(A,(17,1));P=H.at(aa,hh,.0062+.0024*np.sin(aa*8+hh*46)*(1-ss(ey-.04,ey-.02,hh))+.0018*np.sin(aa*13-hh*90))
        # below the chin the cloth hangs free from the jaw
        c=H.at(aa,np.full_like(hh,H.chin+.004),.008);t=ss(H.chin+.012,H.chin-.10,hh);R=np.hypot(c[...,0],c[...,2]-H.cz)*(1-.10*t)+.003*np.sin(aa*7+1)*t;r=np.hypot(P[...,0],P[...,2]-H.cz);m=ss(1.7,1.0,np.abs(aa))*(hh<H.chin+.012);R=r+(np.maximum(R,r)-r)*m;P=np.stack([R*np.sin(aa),hh,H.cz+R*np.cos(aa)],-1)
        U=np.stack([aa/(2*np.pi)+.5,np.clip((hh-ey+.225)/.215,0,1)],-1);W=None;G=[sheet(b,H,P,U,None,.004)]
        t=np.linspace(0,1,7) # the knot and its two tails
        for sx in(1,-1):
            c=H.at(np.array([np.pi]),np.array([ey-.05]),.012)[0];w=.017*(1+.6*t);cx=c[0]+sx*(.008+.030*t);cy=c[1]-.075*t;z=c[2]-.012-.010*np.sin(t*2.6);P=np.stack([np.stack([cx-w,cy+.004*sx,z],-1),np.stack([cx,cy,z-.006],-1),np.stack([cx+w,cy-.004*sx,z],-1)],1);G.append(sheet(b,H,P[:,::-1],np.stack([np.tile([.02,.05,.08],(7,1)),np.tile((.95-.3*t)[:,None],(1,3))],-1),None,.003))
        a_=np.linspace(0,2*np.pi,9);v=np.linspace(-1,1,5);c=H.at(np.array([np.pi]),np.array([ey-.047]),.012)[0];P=np.stack([np.stack([c[0]+.020*np.sqrt(np.maximum(0,1-q*q))*np.cos(a_[::-1]),np.full(9,c[1]+.014*q),c[2]-.004+.013*np.sqrt(np.maximum(0,1-q*q))*np.sin(a_[::-1])],-1) for q in v]);G.append(sheet(b,H,P,np.tile([[.05,.9]],(5,9,1)),None,.0005))
        base=dict(olive=(88,28,25),tan=(40,48,60),black=(30,31,33))[col];a=cloth(h,h,base,7,2);T=128+np.zeros((h,h));im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));d=ImageDraw.Draw(im);lt=tuple(int(k_*1.0+40) for k_ in base)
        for gy in range(0,h,28):
            for gx in range(0,h,28):
                q=14*((gy//28)%2);r=int(rng.integers(3,6));cx,cy=gx+q+6,gy+10;d.ellipse([cx-r,cy-r*1.3,cx+r,cy+r*1.3],outline=lt,width=1);d.ellipse([cx-1,cy-1,cx+1,cy+1],fill=lt)
        a=np.asarray(im.filter(ImageFilter.GaussianBlur(.7))).astype(float)
    P,I,U,W=(lambda q:(q[0],q[1],q[2],q[3]))(merge(G));n2=gaussian_filter(rng.standard_normal((h,h)),10);n2/=np.abs(n2).max();a=a*(1+.2*n2[...,None])+rng.standard_normal((h,h,1))*3;b.part('mask',P,I,U,W,*save(b,'mask',a,T+rng.standard_normal((h,h))*6),N=weld(P,I))
def helmet(b,H,col):
    """a cloth-covered combat helmet with its band and chin strap"""
    A=np.linspace(-np.pi,np.pi,73);f=np.abs(A);ey=H.ey;ed=ey+.040-.086*ss(.62,1.12,f)+.010*ss(1.5,2.1,f)-.014*ss(2.2,3.0,f);t=np.linspace(0,1,19)**1.15;hh=np.array([ed+(H.top-ed)*q for q in t]);aa=np.tile(A,(19,1));tt=np.tile(t[:,None],(1,73));o=.026+.006*np.exp(-(tt/.05)**2)-.003*ss(.6,1,tt);o=o+.004*np.exp(-((np.abs(aa)-1.45)/.35)**2)*ss(.8,.2,tt)
    P=H.at(aa,hh,o);U=np.stack([aa/(2*np.pi)*.98+.5,.06+.94*tt],-1);G=[sheet(b,H,P,U,None,.014)]
    T=np.linspace(-1.42,1.42,25);c=ey-.034-.088*np.cos(T/1.42*np.pi/2)**1.6;P=np.stack([H.at(T,c-.008,np.full(25,.0125)),H.at(T,c+.008,np.full(25,.0125))]);G.append(sheet(b,H,P,np.stack([np.tile(T/2.84*.3+.3,(2,1)),np.tile([[.005],[.045]],(1,25))],-1),None,.003))
    W=[g[3] for g in G]
    for w in W:w[:]=0;w[:,5]=1
    P,I,U,W,_=merge(G);w,h=768,384;a=cloth(w,h,COL[col],8,2);B=np.zeros((h,w))
    for k,(cc,th,sg) in enumerate((((52,54,38),.18,17),((86,74,52),.42,14),((34,35,28),.70,11))):
        n=gaussian_filter(rng.standard_normal((h,w)),(sg,sg*1.2),mode='wrap');n/=np.abs(n).max();a=np.where((n>th)[...,None],np.array(cc)+(a-np.array(COL[col])),a)
    T=128+np.zeros((h,w));y0,y1=int(h*.70),int(h*.80);a[y0:y1]=np.array([46,47,38])+rng.standard_normal((y1-y0,w,1))*5;T[y0:y1]=200;a[int(h*.945):]=np.array([28,28,27]);a[y0-3:y0]*=.6;a[y1:y1+3]*=.6
    n2=gaussian_filter(rng.standard_normal((h,w)),16);n2/=np.abs(n2).max();a=a*(1+.2*n2[...,None]);b.part('hat',P,I,U,W,*save(b,'hat',a,T+rng.standard_normal((h,w))*7+n2*20),N=weld(P,I))
def tuck(b):
    """trousers bloused into the boots"""
    k=b.kind.index('legs');bt=b.kind.index('shoes');T=b.I[b.K[b.I[:,0]]==k];rest=b.I[b.K[b.I[:,0]]!=k]
    while len(T)<2600: # split evenly so there is something to fold
        e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);u,i=np.unique(e,axis=0,return_inverse=True);i=i.ravel();o=len(b.P);b.P=np.concatenate([b.P,b.P[u].mean(1)]);b.N=np.concatenate([b.N,b.N[u].mean(1)]);b.U=np.concatenate([b.U,b.U[u].mean(1)]);b.W=np.concatenate([b.W,b.W[u].mean(1)]);b.K=np.concatenate([b.K,np.full(len(u),k,b.K.dtype)]);n=len(T);x,y,z=o+i[:n],o+i[n:2*n],o+i[2*n:];T=np.concatenate([np.stack([T[:,0],x,z],1),np.stack([T[:,1],y,x],1),np.stack([T[:,2],z,y],1),np.stack([x,y,z],1)])
    v=np.unique(T);S_=b.P[b.K==bt];top=S_[:,1].max()-.012;A=np.linspace(-np.pi,np.pi,33)[:-1];Y=np.linspace(.08,top,16)
    for sx in(1,-1):
        q=S_[np.sign(S_[:,0])==sx];c=b.R['calf_l'].copy();e=b.R['foot_l'].copy();c[0]*=sx;e[0]*=sx;ax=lambda y:(lambda t:(e[0]+(c[0]-e[0])*t,None))((y-e[1])/(c[1]-e[1]))[0];zc=np.interp(Y,Y,[np.median(q[np.abs(q[:,1]-y)<.02][:,2]) if (np.abs(q[:,1]-y)<.02).any() else e[2] for y in Y]);xc=np.array([np.median(q[np.abs(q[:,1]-y)<.02][:,0]) if (np.abs(q[:,1]-y)<.02).any() else ax(y) for y in Y]);R=np.zeros((16,32))
        for i,y in enumerate(Y):
            m=np.abs(q[:,1]-y)<.018;a=np.arctan2(q[m,0]-xc[i],q[m,2]-zc[i]);r=np.hypot(q[m,0]-xc[i],q[m,2]-zc[i])
            for j,g in enumerate(A):d=np.abs((a-g+np.pi)%(2*np.pi)-np.pi)<.2;R[i,j]=r[d].max() if d.any() else 0
        R=gaussian_filter(fill(R),(1,1),mode=('nearest','wrap'));w=v[(np.sign(b.P[v,0])==sx)&(b.P[v,1]<top+.12)];p=b.P[w];y=p[:,1];X=np.interp(y,Y,xc);Z=np.interp(y,Y,zc)
        a=np.arctan2(p[:,0]-X,p[:,2]-Z);r=np.hypot(p[:,0]-X,p[:,2]-Z);i=np.clip(np.interp(y,Y,np.arange(16)).round().astype(int),0,15);j=((a+np.pi)/(2*np.pi)*32).round().astype(int)%32;lim=R[i,j]*.80;bl=R[15,j]*1.10+.012+.004*np.sin(a*5);up=y-top;n=np.where(up<0,np.minimum(r,lim),np.where(up<.022,lim+(bl-lim)*ss(-.002,.022,up),r+(bl-r)*ss(.12,.03,up)));b.P[w]=np.stack([X+n*np.sin(a),y,Z+n*np.cos(a)],-1)
    T=T[(b.P[T][:,:,1]>top-.07).any(1)];n=normals(b.P,T);b.N[v]=n[v];b.I=np.concatenate([rest,T])
def job(f):
    base=f[:-4];b=Body(base);b.dir=os.path.dirname(os.path.abspath(f));g=b.j['cast']['gear'];n0=len(b.kind)
    if b.j.get('dressed'):raise SystemExit(base+' is dressed already: build it again first')
    H=Head(b);tuck(b)
    if g.get('mask'):mask(b,g['mask'],g['col'],H)
    if g.get('helmet'):helmet(b,H,g['col'])
    if g.get('vest'):vest(b,g['vest'],g['col'])
    if g.get('pack'):pack(b,g['col'])
    P,N,U,W,I,K=[b.P],[b.N],[b.U],[b.W],[b.I],[b.K];o=len(b.P)
    for k,(kind,p,n,u,w,i,tex,nrm) in enumerate(b.add):P.append(p);N.append(n);U.append(u);W.append(w);I.append(i+o);K.append(np.full(len(p),n0+k,np.uint8));o+=len(p);b.j['parts'].append(dict(kind=kind,tex=tex,nrm=nrm,color=None,verts=len(p),tris=len(i)))
    for p in b.j['parts']:
        k=p['kind'];p['tile']=TILE[k];p['bud']=BUD[k];p['name']=k;p['kind']=k if k in('skin','top','legs','shoes','eyes','hair') else 'extra'
        if k=='hat' and 'maga' in str(p['tex']):p['tex']=None;p['flat']=[52,50,46]
    b.j['dressed']=True;b.j['size']=S;P,N,U,W,I,K=(np.concatenate(x) for x in(P,N,U,W,I,K))
    for k,a,t in(('P',P,'<f4'),('N',N,'<f4'),('U',U,'<f4'),('W',W,'<f4'),('I',I.ravel(),'<u4'),('K',K,'u1')):a.astype(t).tofile(f'{base}.{k}.raw')
    json.dump(b.j,open(base+'.json','w'),indent=1);return b.j['name'],[(p['name'],p['tris']) for p in b.j['parts']]
if __name__=='__main__':
    for f in sorted(glob.glob(sys.argv[1]+'/raider_*.npz')):print(*job(f),flush=True)
