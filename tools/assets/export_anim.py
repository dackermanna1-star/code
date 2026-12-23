import sys; sys.path.insert(0,'py'); from retarget import *
from scipy.ndimage import gaussian_filter1d as gf
from concurrent.futures import ProcessPoolExecutor
S=[] # name,path,kind,a,b,group,rate
def add(g,name,path,kind,a=0,b=0,rate=1.0,loop=0): S.append((g,name,path,kind,a,b,rate,loop))
import glob
skip=('Hop','Leap','Jump','Box','Skip','Lie','Crawl','box','Crouch')
for w in('Male1','Male2'):
    for p in sorted(glob.glob(f'dl/accad/{w}/{w}_[BC]*.bvh')):
        if any(k in p for k in skip): continue
        t='100'
        add('player',p.split('/')[-1][:-4],p[3:],'accad')
    add('player',w+'_Stand',f'accad/{w}/{w}_A1_Stand.bvh','accad'); add('player',w+'_Sway',f'accad/{w}/{w}_A2_Sway.bvh','accad')
for s,a,b,r in (('Neutral_SW',300,1700,1.7),('Neutral_SR',200,1400,1.6),('Swat_BW',300,1000,1.5),('Swat_SW',300,1300,1.6),('Neutral_ID',330,760,1)):
    add('player',s,f"100STYLE/{s.split('_')[0]}/{s}.bvh",'100',a,b,r)
def z(g,l):
    for s,a,b,r in l: add(g,s,f"100STYLE/{s.split('_')[0]}/{s}.bvh",'100',a,b,r)
z('shambler',[('Zombie_FW',210,2000,1.15),('Zombie_TR1',190,1900,1.1),('Zombie_ID',290,800,1),('Zombie_SW',260,900,1.1),('Zombie_FR',200,900,1.2)])
z('dragger',[('DragLeftLeg_FW',250,1500,1.2),('DragLeftLeg_TR1',250,1700,1.15),('DragLeftLeg_ID',290,760,1),('DragLeftLeg_SW',300,800,1.1)])
z('drunk',[('Drunk_FW',220,1600,1.1),('Drunk_TR1',250,2000,1.1),('Drunk_ID',290,760,1),('Drunk_SW',260,800,1.1)])
z('runner',[('WildArms_FR',300,1600,1.75),('WildArms_FW',300,900,1.4),('WildArms_TR1',400,1700,1.5),('WildArms_ID',290,760,1.1),('BentForward_FR',300,1300,1.8),('BentForward_ID',290,600,1.2)])
z('crouch',[('Crouched_FW',220,1300,1.5),('Crouched_BW',220,900,1.4),('Crouched_SW',250,1200,1.5),('Crouched_TR1',250,1700,1.4),('Crouched_ID',290,620,1),('Crouched_FR',210,900,1.3)])
A=lambda n,p,k,a=0,b=0,r=1.0,l=0: add('act',n,p,k,a,b,r,l)
A('bat_swing','cmu/124_07.bvh','cmu',62,128); A('chop','cmu/02_07.bvh','cmu',22,72); A('chop2','cmu/02_07.bvh','cmu',150,215)
A('getup_front','cmu/139_16.bvh','cmu',38,128); A('getup_back','cmu/140_08.bvh','cmu',38,172); A('getup_front2','cmu/140_01.bvh','cmu',45,160)
A('crawl','accad/Male1/Male1_A11_CrawlForward.bvh','accad'); 
for n,f in (('hook_r','E6_HookRight'),('hook_l','E5_HookLeft'),('bodyhook_r','E10_BodyHookRight'),('cross_r','E4_CrossRight'),('jab_l','E1_JabLeft'),('kick_r','G18_PushKickRight'),('step_l','E9_SideStepLeft'),('step_r','E10_SideStepRight'),('retreat','E6_QuickRetreat'),('block','E17_BlockMiddleHigh'),('pickup','A5_PickUpBox'),('dodge_l','E19_DodgeLeft'),('dodge_r','E20_DodgeRight'),('uppercut_r','E8_UppercutRight'),('backfist_r','E12_BackfistRight')): A(n,f'accad/Male2/Male2_{f}.bvh','accad')
A('punch','cmu/02_05.bvh','cmu',60,180); A('vault','cmu/127_25.bvh','cmu',4,46); A('vault2','cmu/127_27.bvh','cmu',4,46)
def proc(s):
    g,name,path,kind,a,b,rate,loop=s
    try: L=load(path,kind)
    except Exception as e: return (name,repr(e)[:80])
    G,h=L['G'],L['hip']
    b=b if b>0 else L['n']; b=min(b,L['n'])
    # smoothing noisy mocap slightly
    if rate!=1:
        t=np.arange(a,b-1.01,rate); i=t.astype(int); f=(t-i)[:,None]
        q0,q1=G[i],G[i+1]; d=(q0*q1).sum(-1,keepdims=True); q1=np.where(d<0,-q1,q1); G=norm(q0*(1-f[...,None])+q1*f[...,None]); h=h[i]*(1-f)+h[i+1]*f
    else: G=G[a:b]; h=h[a:b]
    N=len(G)
    fw=qrot(G[:,0],np.array([0,0,1.]))+qrot(G[:,3],np.array([0,0,1.])); fw[:,1]=0; fw/=np.linalg.norm(fw,axis=1,keepdims=True)+1e-9
    sg=5 if g!='act' else 6
    if name in('getup_front','getup_back','getup_front2','crawl'): sg=20
    fs=gf(fw,sg,axis=0,mode='nearest'); yaw=np.unwrap(np.arctan2(fs[:,0],fs[:,2])); rp=gf(h[:,[0,2]],sg,axis=0,mode='nearest')
    ry=qaxis(1,-yaw); 
    G2=qmul(ry[:,None],G); rel=h.copy(); rel[:,[0,2]]-=rp; rel=qrot(ry,rel)
    dp=np.zeros((N,3)); dp[1:,[0,2]]=np.diff(rp,axis=0); dp=qrot(ry,dp); dyaw=np.r_[0,np.diff(yaw)]
    Lq=G2.copy(); 
    for j in range(1,22): Lq[:,j]=qmul(qinv(G2[:,PAR[j]]),G2[:,j])
    for k in range(1,N):
        s_=(Lq[k]*Lq[k-1]).sum(-1)<0; Lq[k][s_]*=-1
    out=np.concatenate([np.clip(rel*16000,-32767,32767),np.stack([dp[:,0]*100000,dp[:,2]*100000,dyaw*50000],-1),(Lq*32767).reshape(N,-1)],1)
    return (name,g,np.clip(np.round(out),-32767,32767).astype(np.int16))
if __name__=='__main__':
    with ProcessPoolExecutor(4) as e: R=list(e.map(proc,S))
    man=[];buf=[];o=0
    for r in R:
        if len(r)==2: print('ERR',r); continue
        n,g,d=r; man.append([n,g,o,len(d)]); o+=len(d); buf.append(d)
    off,A,J=refskel('Male_Adult_05')
    os.makedirs('/home/user/code/assets/anim',exist_ok=True)
    np.concatenate(buf).tofile('/home/user/code/assets/anim/clips.bin')
    json.dump(dict(fps=30,stride=94,bones=CB,parents=PAR,clips=man,refOffsets=off.round(4).tolist()),open('/home/user/code/assets/anim/clips.json','w'),separators=(',',':'))
    from collections import Counter; c=Counter()
    for m in man: c[m[1]]+=m[3]
    print(c,o*188/1e6,'MB'); print([ (m[0],m[3]) for m in man if m[1]=='act'])
