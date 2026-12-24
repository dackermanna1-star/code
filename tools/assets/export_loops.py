# Writes assets/anim/loops.{bin,json}: seamless step cycles for the player, with the moments each foot is on the floor.
import sys,json; sys.path.insert(0,'py'); from loops import *
OUT='/home/user/code/assets/anim/'
SET=[('stand','walk','cmu/35_01.bvh','cmu','F',{}),('stand','brisk','cmu/07_12.bvh','cmu','F',{}),('stand','jog','cmu/35_17.bvh','cmu','F',{}),('stand','run','accad/Male1/Male1_C03_Run.bvh','accad','F',{}),
('stand','back','accad/Male2/Male2_B5_WalkBackwards.bvh','accad','B',{}),('stand','side','100STYLE/Neutral/Neutral_SW.bvh','100','L',{}),
('crouch','cwalk','100STYLE/Crouched/Crouched_FW.bvh','100','F',{}),('crouch','cback','100STYLE/Crouched/Crouched_BW.bvh','100','B',{}),('crouch','cside','100STYLE/Crouched/Crouched_SW.bvh','100','L',{})]
_,_,J=refskel('Male_Adult_05'); RA=(J[16][1]+J[20][1])/2; RT=(J[17][1]+J[21][1])/2
def longest(m):
    n=len(m); 
    if m.all(): return m
    s=int(np.argmin(m)); r=np.roll(m,-s); best=(0,0); i=0
    while i<n:
        if r[i]:
            j=i
            while j<n and r[j]: j+=1
            if j-i>best[1]-best[0]: best=(i,j)
            i=j
        else: i+=1
    o=np.zeros(n,bool); o[best[0]:best[1]]=1; return np.roll(o,s)
def close(m,g):
    n=len(m); o=m.copy()
    for i in range(n):
        if m[i] and not m[(i+1)%n]:
            for q in range(2,g+2):
                if m[(i+q)%n]: o[[(i+z)%n for z in range(1,q)]]=1; break
    return o
PAR=json.load(open(OUT+'clips.json'))['parents']; buf=[]; man=[]
for st,name,path,kind,mode,kw in SET:
    c=cycle(path,kind,mode,verbose=0,**kw); P,an=analyse(c); dt=c['T']/K
    hh=np.array([np.minimum(an[s][0]-RA,an[s][1]-RT) for s in 'lr'])
    con=[]
    for i,s in enumerate('lr'):
        ah,th,av,tv=an[s]; sp=np.minimum(np.where(ah-RA<hh[i].min()+.05,av,9),np.where(th-RT<hh[i].min()+.045,tv,9))
        con.append(longest(close(sp<.28+.24*c['v'],2)))
    con=np.array(con)
    # true speed: how fast the standing point (heel, later the ball) moves backward under the body
    sg,ax={'F':(1,2),'B':(-1,2),'L':(1,0)}[mode]; back=[]
    for i,(a,t,s) in enumerate(((16,17,'l'),(20,21,'r'))):
        va=-sg*(np.roll(P[:,a,ax],-1)-np.roll(P[:,a,ax],1))/(2*dt); vt=-sg*(np.roll(P[:,t,ax],-1)-np.roll(P[:,t,ax],1))/(2*dt)
        toe=(an[s][0]-RA)-(an[s][1]-RT)>.02; back+=list(np.where(toe,vt,va)[con[i]])
    v0=c['v']; c['v']=float(np.median(back))
    lift=np.mean([np.median(hh[i][con[i]]) for i in (0,1)]); c['H'][:,1]-=lift/LEG
    H=np.vstack([c['H'],c['H'][:1]]); G=np.concatenate([c['Q'],c['Q'][:1]]); Q=G.copy()
    for n in range(1,22): Q[:,n]=norm(qmul(qinv(G[:,PAR[n]]),G[:,n])) # stored relative to the parent joint
    for n in range(22):
        for m in range(1,K+1):
            if (Q[m,n]*Q[m-1,n]).sum()<0: Q[m,n]*=-1
    d=np.zeros((K+1,94)); d[:,:3]=np.clip(H*16000,-32767,32767); d[:,6:]=(Q*32767).reshape(K+1,-1); buf.append(np.round(d).astype(np.int16))
    man.append(dict(name=name,set=st,mode=mode,T=round(c['T'],4),v=round(float(c['v']),4),contact=[[int(x) for x in con[0]],[int(x) for x in con[1]]]))
    f=lambda m:f"{np.argmax(np.roll(m,0))}:{int(m.sum())/K:.0%}"
    print(f"{name:6s} T {c['T']:.2f} v {v0:.2f} -> {c['v']:.2f} (spread {np.percentile(back,20):.2f}..{np.percentile(back,80):.2f}) lift {lift*100:+.1f}cm  left down {con[0].mean():.0%} from {[(i) for i in range(K) if con[0][i] and not con[0][i-1]]}  right down {con[1].mean():.0%} from {[(i) for i in range(K) if con[1][i] and not con[1][i-1]]}")
np.concatenate(buf).tofile(OUT+'loops.bin'); json.dump(dict(k=K,loops=man),open(OUT+'loops.json','w'),separators=(',',':'))
print('ref ankle',RA,'toe',RT,'thigh+shin',np.linalg.norm(J[15]-J[14])+np.linalg.norm(J[16]-J[15]))
