"""First looks. V=name W=width N=samples F=picture python look.py"""
import sys,time,os; sys.path.insert(0,'/home/user/code/film3d'); from gear import *
S='/tmp/claude-0/s/413936977211/scratchpad/bl/'; v=os.environ['V']; w=int(os.environ.get('W',640)); G=(0,0); s=fresh(); blue=(.75,.88,1.)
if v in('squad','face','man'):
    k=Take(S+'rec/11dog',0.5 if json.load(open(S+'rec/11dog/scene.json'))['frames'].__len__()>150 else 0.); c=lambda p:k.bone(G,'chest',p); h=lambda p:k.bone(G,'head',p)+[0,.12,0]; f=8
    k.lamps(1.3,only=10); air(.032,box=((-60,-3,-40),(60,20,16)),sky=(.005,.009,.015)); lamp([-30,7,-3],[0,1,0],15000,blue,'SPOT',.3,40,.4)
    if v!='face':
        for a,q in k.sk.items():
            if a[0]==2: q['o'].hide_render=True
        Q=squad(k,S+'sq.json',at=(c(1)[0]-5.0,-.2,0),torch=260.,beam=24)
    cam={'squad':lambda t,p:(c(p)*[1,0,0]+[3.4,.32,.75],c(p)*[1,.6,1]+[-1.5,.48,0],c(p),32),'face':lambda t,p:(h(p)+[1.15,-.20,.55],h(p)+[-.05,-.05,0],h(p)+[.1,-.05,.05],42),'man':lambda t,p:(k.bone(Q[0],'head',p)+[1.5,-.25,.75],k.bone(Q[0],'head',p)+[0,-.12,0],k.bone(Q[0],'head',p)+[.1,.1,.05],45)}[v]
if v=='lean':
    k=Take(S+'rec/22lean',.5); print(list(k.sk)); t=[a for a in k.sk if a[0]==3]; d=lambda a:np.linalg.norm(k.bone(a,'head',40)-k.bone(G,'head',40)); X=min(t,key=d); hd=lambda p:k.bone(X,'head',p); h=lambda p:k.bone(G,'head',p); print('near',X,hd(40),h(40)); f=40
    k.lamps(.6,only=4); air(.035,box=((-60,-4,-50),(60,30,16)),sky=(.006,.010,.016)); lamp(h(f)+[-4,9,-16],h(f)+[0,1,0],16000,blue,'SPOT',.5,50,.5); cam=lambda t,p:(h(p)+[-2.1,-.35,2.9],h(p)*.55+hd(p)*.45+[-.25,0,0],h(p),30)
camera(cam,80,stop=2.,shake=.5); film(w,round(w*402/960/2)*2,int(os.environ.get('N',24))); s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH',2)); a,b,z=[int(x) for x in os.environ.get('FR',f'{f},{f},1').split(',')] # first, last, step
for i in range(a,b+1,z):
    s.frame_set(i); s.render.filepath=S+(f'look_{v}.png' if a==b else f'mv_{v}/{i:04d}.png'); T=time.time(); bpy.ops.render.render(write_still=True); print(v,i,'pic',round(time.time()-T,1),flush=True)
