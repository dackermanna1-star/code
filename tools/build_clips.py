"""100STYLE (CC BY 4.0, Mason et al.) BVH -> in-place looping clips on the game's 20-bone skeleton. python3 build_clips.py <bvh_dir> <out_dir>"""
import sys,os,json,csv,re,struct
import numpy as np
from multiprocessing import Pool
SRC,OUT=sys.argv[1:3]
CUT={r['STYLE_NAME']:r for r in csv.DictReader(open(SRC+'/Frame_Cuts.csv'))}
# name:(file, min s, max s, lateral dir (0 none,+1 left,-1 right), pick)  pick=nth best non-overlapping loop
C={'z_idle1':('Zombie_ID',3,5,0,0),'z_idle2':('Drunk_ID',3,5,0,0),'z_walk1':('Zombie_FW',2.2,4.5,0,0),'z_walk2':('Zombie_FW',2.2,4.5,0,1),'z_walk3':('Zombie_FW',2.2,4.5,0,2),
'z_dragL':('DragLeftLeg_FW',2,4,0,0),'z_dragR':('DragRightLeg_FW',2,4,0,0),'z_limpL':('LimpLeft_FW',1.8,4,0,0),'z_limpR':('LimpRight_FW',1.8,4,0,0),'z_drunk':('Drunk_FW',2.4,5,0,0),'z_old':('Old_FW',2,4,0,0),
'z_heavy':('Heavyset_FW',1.8,4,0,0),'z_heavyrun':('Heavyset_FR',1.2,3,0,0),'z_stiff':('Stiff_FW',1.8,4,0,0),'z_run1':('Zombie_FR',1.2,3,0,0),'z_run2':('Angry_FR',1.1,3,0,0),'z_run3':('WildArms_FR',1.1,3,0,0),'z_run4':('Rushed_FR',1.1,3,0,0),'z_run5':('BentForward_FR',1.1,3,0,0),
'p_idle':('Swat_ID',3,5,0,0),'p_walk':('Swat_FW',1,2.4,0,0),'p_run':('Swat_FR',.6,1.7,0,0),'p_walkB':('Swat_BW',1,2.4,0,0),'p_runB':('Swat_BR',.6,1.7,0,0),'p_walkL':('Swat_SW',.9,2.4,1,0),'p_walkR':('Swat_SW',.9,2.4,-1,0),'p_runL':('Swat_SR',.6,1.8,1,0),'p_runR':('Swat_SR',.6,1.8,-1,0),
'p_sprint':('Neutral_FR',.6,1.5,0,0),'z_sprint1':('cmu/09_01',.55,.8,0,0),'z_sprint2':('cmu/127_07',.55,.9,0,0),'p_jog':('cmu/16_35',.6,.85,0,0),'p_sprintR':('cmu/35_26',.55,.85,0,0),'z_frank':('cmu/104_03',1.5,4,0,0),'z_shamble':('cmu/104_41',1.5,4,0,0),'z_cmu':('cmu/120_22',1.5,4,0,0),'z_stumblewalk':('cmu/104_13',1.2,3.5,0,0),'c_idle':('Crouched_ID',2.5,5,0,0),'c_walk':('Crouched_FW',1,2.6,0,0),'c_walkB':('Crouched_BW',1,2.6,0,0),'c_walkL':('Crouched_SW',.9,2.6,1,0),'c_walkR':('Crouched_SW',.9,2.6,-1,0)}
def qm(a,b):
    ax,ay,az,aw=np.moveaxis(a,-1,0);bx,by,bz,bw=np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def qr(q,v):
    t=2*np.cross(q[...,:3],v);return v+q[...,3:4]*t+np.cross(q[...,:3],t)
def ax(a,k):
    q=np.zeros(a.shape+(4,));q[...,k]=np.sin(a/2);q[...,3]=np.cos(a/2);return q
def gs(x,s):
    r=int(s*3);k=np.exp(-.5*(np.arange(-r,r+1)/s)**2);k/=k.sum();p=np.pad(x,((r,r),)+((0,0),)*(x.ndim-1),'edge')
    return np.stack([np.convolve(p[:,i],k,'valid') for i in range(x.shape[1])],1)
def load(f):
    t=open(f).read();h,m=t.split('MOTION');names=[];par=[];off=[];st=[];cur=-1
    for l in h.splitlines():
        w=l.split()
        if not w:continue
        if w[0] in('ROOT','JOINT'):names.append(w[1]);par.append(st[-1] if st else -1);st.append(len(names)-1);mode=1
        elif w[0]=='End':st.append(-2);mode=0
        elif w[0]=='OFFSET' and st[-1]>=0:off.append([float(x) for x in w[1:4]])
        elif w[0]=='}':st.pop()
    L=m.strip().splitlines();D=np.array([np.fromstring(l,sep=' ') for l in L[2:]]) if 0 else np.fromstring(' '.join(L[2:]),sep=' ').reshape(len(L)-2,-1)
    return names,par,np.array(off),D
def smooth_q(q):
    for i in range(1,len(q)):
        if (q[i]*q[i-1]).sum()<0:q[i]*=-1
    return q
def bvh_src(f):
    names,par,off,D=load(f'{SRC}/{f}.bvh');sty,kind=f.rsplit('_',1);r=CUT[sty];a,b=int(r[kind+'_START']),min(int(r[kind+'_STOP']),len(D)-2)
    D=D[a:b:2];ix={k:i for i,k in enumerate(names)}
    def jq(j):
        c=3 if j==0 else 6+3*(j-1);c=c if D.shape[1]==6+3*(len(names)-1) else 6*j+3
        x=np.radians(D[:,c:c+3]);return qm(qm(ax(x[:,0],1),ax(x[:,1],0)),ax(x[:,2],2))
    Q={k:jq(ix[k]) for k in names}
    return [Q['Hips'],Q['Chest'],qm(Q['Chest2'],Q['Chest3']),Q['Chest4'],Q['Neck'],Q['Head'],Q['LeftCollar'],Q['LeftShoulder'],Q['LeftElbow'],Q['LeftWrist'],Q['RightCollar'],Q['RightShoulder'],Q['RightElbow'],Q['RightWrist'],Q['LeftHip'],Q['LeftKnee'],Q['LeftAnkle'],Q['RightHip'],Q['RightKnee'],Q['RightAnkle']],D[:,:3]/96.6,kind
BN=['pelvis','spine_01','spine_02','spine_03','neck_01','Head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r']
PAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,0,17,18]
TD={7:(8,(1,0,0)),8:(9,(1,0,0)),9:('middle_01_l',(1,0,0)),11:(12,(-1,0,0)),12:(13,(-1,0,0)),13:('middle_01_r',(-1,0,0)),14:(15,(0,-1,0)),15:(16,(0,-1,0)),17:(18,(0,-1,0)),18:(19,(0,-1,0))}
inv=lambda q:q*np.array([-1,-1,-1,1.])
def m2q(m):
    from scipy.spatial.transform import Rotation as Ro
    return Ro.from_matrix(m/np.linalg.norm(m,axis=-2,keepdims=True)).as_quat()
def qfrom(a,b):
    a=np.array(a)/np.linalg.norm(a);b=np.array(b,float);q=np.append(np.cross(a,b),1+a@b);return q/np.linalg.norm(q)
def glb_src(f):
    """CMU mocap (mocap.cs.cmu.edu, funded by NSF EIA-0196217), GLB conversion by codepawl, UE bone names"""
    B=open(f'{SRC}/{f}.glb','rb').read();n=struct.unpack('<I',B[12:16])[0];j=json.loads(B[20:20+n]);bin=B[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.frombuffer(bin,np.float32,a['count']*c,o).reshape(a['count'],c).astype(float)
    N=j['nodes'];nm={x.get('name'):i for i,x in enumerate(N)};par={c:i for i,x in enumerate(N) for c in x.get('children',[])}
    A=j['animations'][0];ch={(c['target']['node'],c['target']['path']):A['samplers'][c['sampler']] for c in A['channels']}
    T=max(acc(s['input'])[-1,0] for s in ch.values());t=np.arange(0,T,1/30);m=len(t)
    def val(i,pth,d):
        k=ch.get((i,pth))
        if k is None:return np.array(N[i].get(pth,d),float)[None].repeat(m,0)
        ti=acc(k['input'])[:,0];v=acc(k['output'])
        if pth=='rotation':
            for q in range(1,len(v)):
                if v[q]@v[q-1]<0:v[q]*=-1
        o=np.stack([np.interp(t,ti,v[:,q]) for q in range(v.shape[1])],1)
        return o/np.linalg.norm(o,axis=1,keepdims=True) if pth=='rotation' else o
    C={}
    def world(i):
        if i in C:return C[i]
        q,p=val(i,'rotation',[0,0,0,1]),val(i,'translation',[0,0,0])
        if i in par:
            Q,P=world(par[i]);q,p=qm(Q,q),P+qr(Q,p)
        C[i]=(q,p);return C[i]
    sk=j['skins'][0];ib=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);bd={N[k]['name']:np.linalg.inv(ib[i]) for i,k in enumerate(sk['joints'])}
    G=[]
    for i,b in enumerate(BN):
        q,_=world(nm[b]);d=qm(q,inv(m2q(bd[b][:3,:3]))[None].repeat(m,0))
        if i in TD:
            c,td=TD[i];c=BN[c] if isinstance(c,int) else c;al=qfrom(bd[c][:3,3]-bd[b][:3,3],td);d=qm(d,inv(al)[None].repeat(m,0))
        G.append(d)
    H=bd['pelvis'][1,3];loc=[G[0]]+[qm(inv(G[PAR[i]]),G[i]) for i in range(1,20)]
    return loc,world(nm['pelvis'])[1]/H,'FR'
def fk(loc,rp):
    P=PAR;H=96.6;n=len(rp)
    O=np.array([[0,0,0],[0,13,0],[0,10,0],[0,18.6,0],[0,13,0],[0,9,0],[3,7,0],[16,0,0],[31,0,0],[25,0,0],[-3,7,0],[-16,0,0],[-31,0,0],[-25,0,0],[10.7,0,0],[0,-43.7,0],[0,-43.2,0],[-10.7,0,0],[0,-43.7,0],[0,-43.2,0]])/H
    W=[];X=[]
    for i,p in enumerate(P):
        if p<0:W.append(loc[:,0]);X.append(rp)
        else:W.append(qm(W[p],loc[:,i]));X.append(X[p]+qr(W[p],O[i][None].repeat(n,0)))
    return X
# one-shots: name:(file, start s, end s, heading reference frame 0=start 1=end, speed-up)
SHOT={'s_getupF':('cmu/140_01',1.6,5.2,1,1),'s_getupB':('cmu/140_08',2.0,5.6,1,1),'s_roll':('cmu/127_23',.75,1.95,1,1),'s_swing':('cmu/124_07',2.35,3.5,0,1),'s_chop':('cmu/79_01',5.1,6.4,0,1)}
def shot(name,f,a,b,ref):
    loc,pos,_=glb_src(f);loc=np.stack([smooth_q(q.copy()) for q in loc],1);i,k=int(a*30),min(len(pos)-1,int(b*30));loc,pos=loc[i:k],pos[i:k];n=len(pos)
    r=0 if ref==0 else -1;fw=qr(loc[:,0],np.array([0,0,1.])[None].repeat(n,0));y=np.arctan2(fw[r,0],fw[r,2])
    if name=='s_roll':d=pos[-1]-pos[0];y=np.arctan2(d[0],d[2])
    iy=ax(np.full(n,-y),1);loc[:,0]=qm(iy,loc[:,0]);p=pos-pos[r]*np.array([1,0,1]);p=qr(iy,p);travel=float(np.linalg.norm((p[-1]-p[0])[[0,2]]))
    if name=='s_roll':p[:,2]-=np.linspace(p[0,2],p[-1,2],n);p[:,0]-=np.linspace(p[0,0],p[-1,0],n)
    return name,loc,p,dict(frames=n,fps=30,vx=0,vz=0,travel=round(travel,3),shot=1)
def go(it):
    name=it[0]
    if name in SHOT:return shot(name,*SHOT[name][:4])
    name,(f,mn,mx,lat,pick)=it;fps=30
    loc,pos,kind=glb_src(f) if f.startswith('cmu/') else bvh_src(f);n=len(pos)
    hip=loc[0];fw=qr(hip,np.array([0,0,1.])[None].repeat(n,0));yaw=np.unwrap(np.arctan2(fw[:,0],fw[:,2]));ys=gs(yaw[:,None],fps*.35)[:,0]
    iy=ax(-ys,1);tr=gs(pos[:,[0,2]],fps*.45);vel=np.gradient(tr,axis=0)*fps
    if f.startswith('cmu/'): # short straight takes: fit a line instead of smoothing (no edge bias)
        tt=np.arange(n);tr=np.stack([np.polyval(np.polyfit(tt,pos[:,k],1),tt) for k in(0,2)],1);vel=np.gradient(tr,axis=0)*fps;ys=np.full(n,np.arctan2(vel[0,0],vel[0,1]));iy=ax(-ys,1)
    d3=qr(iy,np.stack([pos[:,0]-tr[:,0],0*tr[:,0],pos[:,2]-tr[:,1]],1));v3=qr(iy,np.stack([vel[:,0],0*vel[:,0],vel[:,1]],1))
    SP=np.linalg.norm(v3[:,[0,2]],axis=1);top=np.percentile(SP,92)
    rp=np.stack([d3[:,0],pos[:,1],d3[:,2]],1)
    loc[0]=qm(iy,hip);loc=np.stack([smooth_q(q.copy()) for q in loc],1)
    X=fk(loc,rp);F=np.stack(X,1).reshape(n,-1);V=np.gradient(F,axis=0)*4;F=np.concatenate([F,V],1)
    st=1 if f.startswith('cmu/') else 2;E=2 if st==1 else 6;Fs=F[::st];m=len(Fs);best=[]
    lo,hi=int(mn*fps/st),int(mx*fps/st)+1;cl=np.cumsum(np.concatenate([[[0,0]],v3[::st][:,[0,2]]]),0)
    for L in range(lo,hi):
        if L>=m-E-1:break
        d=np.sqrt(((Fs[E:m-L]-Fs[E+L:])**2).mean(1));mv=(cl[E+L:m]-cl[E:m-L])/L
        if lat:d=d+np.where(mv[:len(d),0]*lat>.25,0,9)
        elif kind[0]=='F':d=d+np.where(mv[:len(d),1]>.15,0,9)
        if kind!='ID':sp=np.linalg.norm(mv[:len(d)],axis=1);d=d+(.05 if kind[1]=='R' or name[0] in 'pc' else .012)*np.maximum(0,1-sp/top)
        k=np.argsort(d)[:6]
        best+= [(d[i],(i+E)*st,L*st) for i in k]
    best.sort();ch=[]
    for d,s,L in best:
        if all(abs(s-s2)>L*.8 for _,s2,_ in ch):ch.append((d,s,L))
        if len(ch)>pick:break
    d,s,L=ch[min(pick,len(ch)-1)]
    B=min(10 if st==2 else 4,L//3,s);q=loc[s:s+L].copy();p=rp[s:s+L].copy()
    for i in range(B):
        t=(i+1)/(B+1);t=t*t*(3-2*t);k=L-B+i;o=loc[s-B+i].copy();o*=np.sign((o*q[k]).sum(-1,keepdims=True)+1e-9);z=q[k]*(1-t)+o*t;q[k]=z/np.linalg.norm(z,axis=-1,keepdims=True);p[k]=p[k]*(1-t)+rp[s-B+i]*t
    p[:,[0,2]]-=p[:,[0,2]].mean(0);v=v3[s:s+L].mean(0)
    if kind!='ID':
        want={0:(0.,1. if kind[0]!='B' else -1.),1:(1.,0.),-1:(-1.,0.)}[lat];dy=np.arctan2(want[0],want[1])-np.arctan2(v[0],v[2]);dy=(dy+np.pi)%(2*np.pi)-np.pi;R=ax(np.array([dy]),1)
        q[:,0]=qm(R.repeat(L,0),q[:,0]);p=qr(R.repeat(L,0),p);v=qr(R,v[None])[0]
        print('   ',name,'yaw fix %.0f deg'%np.degrees(dy),'top %.2f'%top)
    # stance phase: which foot is lower at frame 0, for syncing blends
    fl=X[16][s:s+L,1]-X[19][s:s+L,1]
    ph=float(np.angle(np.fft.fft(fl-fl.mean())[max(1,np.argmax(np.abs(np.fft.fft(fl-fl.mean())[1:L//2]))+1)]));cy=int(np.argmax(np.abs(np.fft.fft(fl-fl.mean())[1:L//2]))+1)
    return name,q,p,dict(frames=L,fps=fps,vx=round(float(v[0]),4),vz=round(float(v[2]),4),err=round(float(d),4),cycles=cy,phase=round(ph,3))
if __name__=='__main__':
    with Pool(4) as pl:R=pl.map(go,list(C.items())+[(k,) for k in SHOT],1)
    buf=[];meta={};off=0
    for name,q,p,m in R:
        L=m['frames'];a=np.concatenate([np.clip(np.round(q.reshape(L,-1)*32767),-32767,32767),np.clip(np.round(p*16000),-32767,32767)],1).astype(np.int16)
        m['off']=off;off+=a.size;buf.append(a.reshape(-1));meta[name]=m;print(name,m)
    np.concatenate(buf).tofile(OUT+'/clips.bin');json.dump(meta,open(OUT+'/clips.json','w'));print(off*2/1e3,'KB')
