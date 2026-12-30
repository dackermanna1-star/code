"""LOOSE ENDS - "Barb's Dish" - act two: hearse, porch, kitchen, climax, funeral, credits, stinger"""
from kit import *
# =========================================================== HEARSE
def road(name,dur=None,swerve=None,speed=520,z=1.):
    s=Shot(name,'road',(960,540,z)); s.room='out'; s.amb('engine2',.2)
    b=load_bg_lazy('road')
    def bgfn(fr,t,cam,sp=speed):
        bg=load_bg('road'); h,w=bg.shape[:2]; k=H/h*cam[2]; ww=w*k; off=(t*sp*cam[2])%(2*ww)
        for q in range(-1,4):
            x=q*ww-off; 
            if x>1920 or x+ww<0: continue
            im=bg if q%2==0 else bg[:,::-1]; M=np.float32([[k,0,x],[0,k,540-cam[1]*cam[2]]]); cv2.warpAffine(im,M,(1920,1080),dst=fr,flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_TRANSPARENT)
    s.bgfn=bgfn; return s
def load_bg_lazy(n): return None
s=road('he01'); h=s.prop('hearse',860,985,420,anchor=(.5,.93)); s.music('roadtrip_1',.5)
for i in range(40): h.y.to(i*.17,985-(7 if i%2 else 0),.16,'io')
h.rot.v0=-.6; s.sfx('old-car-horn-01',.25,dt=1.1); s.wait(2.4).end()
def car(name,push=1.,cam=(960,540,1.),sway=1.,w='1',d='drive',c='1',g=None):
    s=W_(name,'hearse',cam=cam); a=s.actor('wendell',w,560,CARY['wendell'],HH['wendell']*1.5,z=2); b=s.actor('denise',d,1345,CARY['denise'],HH['denise']*1.5,z=2); e=s.actor('craig',c,950,CARY['craig'],330,z=6)
    if g: q=s.actor('gary',g,955,CARY['gary'],HH['gary']*1.1,z=1); still_eyes(q)
    for q in s.L:
        if isinstance(q,Actor):
            y0=q.y.v0
            for i in range(60): q.y.to(i*.21+.05*(q.z%3),y0-(5*sway if i%2 else 0),.2,'io')
    if push!=1: s.cam(z=push,dur=6,e='lin')
    s.fg(CARFG,z=5); return s
CARY=dict(wendell=1290,denise=1600,craig=1000,gary=1120); CARFG=[(0,860),(1920,860),(1920,1080),(0,1080)]
CV=dict(wendell=(600,420,1.5),denise=(1330,420,1.5),craig=(950,560,1.6),gary=(960,380,1.7))
s=car('he02',w='joy',push=1.08); s.say('w23','joy',gap=.25); s.end()
s=cu('he03','hearse','craig','noble',view=CV['craig'],push=1.12); g=fx_grade(.8,1.02,1.12,(0,8,26)); s.effect(lambda fr,t,n:g(fr,t,n),0); s.say('r07',gap=.3); s.end()
s=W_('he04','road',cam=(960,460,1.2)); s.cam(z=1.45,dur=3,e='lin'); s.sfx('angelic-choir-01',.3,cut=2.6,fade=.3); s.wait(.7).say('w24',off=True,gap=.2); s.end()
s=cu('he05','hearse','craig','noble',view=CV['craig'],push=1.1,k=1.1); s.effect(lambda fr,t,n:g(fr,t,n),0); s.say('r08',gap=.35); s.end()
s=cu('he06','hearse','denise','drive',view=CV['denise'],push=1.); s.say('n31',gap=.3); s.end()
s=car('he07'); s.say('r09','1',gap=.2).say('n32',gap=.35); s.end()
s=cu('he08','hearse','craig','sad',view=CV['craig'],push=1.14); s.music('todd_1',.5,fin=1.5); s.say('r10',gap=.45); s.end()
s=cu('he09','hearse','denise','drive',view=CV['denise'],push=1.15); s.wait(.5).say('n33','sad',gap=.35); s.end()
s=full('he10','todd',room='void',z0=1.05,z1=1.16,dur=3); s.sfx('cartoon-squeak-04',.25,dt=.2).wait(1.7).end()
s=cu('he11','hearse','craig','noble',view=CV['craig'],push=1.08,k=1.05); s.wait(.2).say('r11',gap=.35); s.end()
s=cu('he12','hearse','denise','sad',view=CV['denise'],k=1.1,push=1.18); s.say('n34',gap=.3); s.end()
s=cu('he13','hearse','craig','smug',view=CV['craig'],push=1.); s.say('r12',gap=0).stop(-lip('r12')['dur']+.25,.02); s.sfx('scratch1',.6,dt=-lip('r12')['dur']+.1); s.wait(.7).end()
s=road('he14',speed=900); h=s.prop('hearse',860,985,420,anchor=(.5,.93)); h.rot.to(0,-9,.18); h.rot.to(.3,11,.25); h.rot.to(.6,-7,.25); h.rot.to(.9,3,.2); h.x.to(.0,1150,.4); h.x.to(.45,700,.5); s.shake(20,1.3); s.sfx('skid1',.7).say('n35',off=True,gap=.0); s.end()
s=car('he15',w='panic',d='yell',c='smug',sway=2.5); s.shake(12,6.); s.say('w25',gap=.03).say('n36',gap=.08).say('r13','smug',gap=.08).say('n37','yell',gap=0); s.sfx('skid2',.4,dt=-1.6); s.end()
s=cu('he16','hearse','gary','stare',view=CV['gary'],push=1.06); still_eyes(s.A['gary']); s.wait(.6).say('g12',gap=.3); s.end()
s=car('he17',w='confused',d='drive',c='1',g='stare'); s.say('n38',gap=.35).say('g13',gap=.4).say('w26','confused',gap=.12).say('n39','yell',gap=.12); s.end()
s=cu('he18','hearse','wendell','wave',view=(960,330,1.7),push=1.05); s.say('w27','wave',gap=.55); s.end()
# =========================================================== BARB'S PORCH
s=W_('po01','barbhouse',cam=(960,540,1.)); s.cam(960,560,1.12,4,'lin'); s.music('suburb_1',.42); h=s.prop('hearse',-700,1130,380,anchor=(.5,.93),z=5); h.x.to(.3,560,1.2,'out'); h.rot.to(1.3,2.5,.12); h.rot.to(1.45,0,.3,'back'); s.sfx('skid3',.35,dt=.9).sfx('door-close-01',.5,dt=2.1).sfx('door-close-01',.5,dt=2.35); s.wait(2.9).end()
def gang(s,w='1',d='1',g='1',c='1',x=0,k=1.):
    put(s,'wendell',w,430+x,1020,k); put(s,'denise',d,760+x,1010,k); put(s,'gary',g,1370+x,1010,k*.98); s.actor('craig',c,430+x,1000-150*k,190*k,z=3)
s=W_('po02','porch',cam=(960,560,1.05)); B=put(s,'barb','1',960,985,1.1); B.alpha.v0=0; B.alpha.to(1.0,1); B.sy.v0=.3; B.sy.to(1.0,1,.3,'back'); s.sfx('doorbell1',.5).sfx('cartoon-pop-01',.5,dt=.98).sfx('owner-backlog-20260922-sparkle-pop-pickup',.25,dt=1.1); s.wait(1.2).say('b01','clasp',gap=.2); s.end()
s=W_('po03','barbhouse',cam=(960,600,1.2)); gang(s,w='wave',d='1'); s.say('w28','wave',gap=.1).say('n40',gap=.25); s.end()
s=cu('po04','porch','barb','1',push=1.06); s.say('b02',gap=.4); s.end()
s=cu('po05','barbhouse','denise','1',view=(800,560,1.6),push=1.); s.say('n41',gap=.15); s.end()
s=cu('po06','porch','barb','clasp',k=1.05,push=1.06); s.say('b03',gap=.15); s.end()
s=W_('po07','barbhouse',cam=(960,600,1.2)); gang(s,w='confused',d='cross',g='flamingo'); s.sfx('chew1',.4,cut=1.8).say('n42',gap=.15); s.end()
s=cu('po08','porch','barb','clasp',k=1.1,push=1.04); s.say('b04','1',gap=.3); s.stop(-.3,.05); s.pose('barb','glare').wait(.75).end()
s=Shot('po09',f'{R}/art/cutx/barbgross.png',(960,500,1.05)); s.room='void'; s.amb('hollow-metallic-dark-horror-drone-01',.5); d9=lip('b05')['dur']; s.say('b05',off=True,fx='demon',gap=.25); s.cx.to(0,960,.01); s.cz.to(d9*.33,1.35,.03); s.cz.to(d9*.62,1.75,.03); s.cy.to(d9*.62,470,.03); s.t=0; s.sfx('horror-heartbeat-34',.4,cut=3); s.t=d9*.33; s.sfx('boom',.5); s.shake(12,.25); s.t=d9*.62; s.sfx('boom',.6); s.shake(18,.3); s.t=d9+.2; s.effect(fx_flicker(9,.3,.4),0); s.end()
s=W_('po10','barbhouse',cam=(960,600,1.35)); gang(s,w='panic',d='shock',g='flamingo'); s.wait(.35).say('w29',gap=.3); s.end()
s=cu('po11','porch','barb','clasp',push=1.); s.sfx('owner-backlog-20260922-sparkle-pop-pickup',.4); s.music('suburb_1',.42,start=14); s.say('b06','tray',gap=.3); s.end()
# =========================================================== KITCHEN
s=W_('ki01','kitchen',cam=(960,560,1.05)); put(s,'gary','1',1690,1010,.95); We=put(s,'wendell','eat',480,1010); De=put(s,'denise','cross',830,1010); B=put(s,'barb','clasp',1290,1010); C=s.actor('craig','1',1010,1010,230,z=3); s.sfx('chew2',.4,cut=2.).say('w30',gap=.25); s.end()
s=cu('ki02','kitchen','barb','clasp',view=(1250,520,1.6)); s.say('b07','1',gap=0); a=lip('b07')['dur']; s.A['barb'].poses.append((a*.55,'glare','cut')); s.wait(.55).end()
s=W_('ki03','kitchen',cam=(1060,560,1.3)); De=put(s,'denise','cross',830,1010); B=put(s,'barb','tray',1290,1010); s.say('b08','tray',gap=.15).say('n43',gap=.3); s.end()
s=cu('ki04','kitchen','barb','glare',view=(1250,520,1.6),k=1.15,push=1.); i9=lip('b09')['dur']; s.say('b09',gap=.2); s.A['barb'].poses.append((i9*.45,'clasp','big')); s.stop(-i9-.2,.02); s.sfx('horror-heartbeat-34',.3,dt=-i9,cut=i9*.45); s.music('suburb_1',.4,dt=-i9*.55-.2,start=22); s.end()
s=W_('ki05','kitchen',cam=(1060,420,1.45)); De=put(s,'denise','1',830,1010); B=put(s,'barb','1',1290,1010); s.cam(1060,330,1.6,2.6,'io'); s.wait(.25).say('n44',gap=.2); s.end()
s=cu('ki06','kitchen','barb','clasp',view=(1250,520,1.6),push=1.08); s.say('b10',gap=.2); punchin(s,(2.75,1.24,960,560),(7.52,1.6,960,560)); s.end()
s=cu('ki07','kitchen','denise','1',view=(700,480,1.6),push=1.12); s.say('n45',gap=.2); s.end()
s=cu('ki08','kitchen','barb','clasp',view=(1250,520,1.6),k=1.15,push=1.15); s.say('b11',gap=.3); s.end()
s=full('ki09','shelf',room='kitchen',z0=1.3,z1=1.3,dur=4,c0=(620,560),c1=(1300,560)); d=lip('w31')['dur']; s.say('w31',off=True,gap=.15); s.cx.k=[]; s.cx.to(d*.1,960,d*.25,'io'); s.cx.to(d*.45,1330,d*.2,'io'); s.stop(-.6,.5); s.end()
s=cu('ki10','kitchen','denise','shock',view=(700,480,1.6),push=1.14); s.music('suspense_1',.6,dt=5.11,fin=.5); s.say('n46',gap=.2); s.end()
s=cu('ki11','kitchen','wendell','eat',view=(420,520,1.6),push=1.); s.sfx('chew3',.45,cut=1.).wait(.45).say('w32',gap=.5); s.end()
s=W_('ki12','kitchen',cam=(1060,570,1.18)); C=s.actor('craig','1',1010,1010,250,z=3); De=put(s,'denise','shock',700,1010); B=put(s,'barb','1',1330,1010); s.say('r14',gap=.3); s.end()
s=cu('ki13','kitchen','craig','noble',view=(1000,640,1.7),push=1.16); s.say('r15',gap=.5); s.end()
s=cu('ki14','kitchen','barb','glare',view=(1250,520,1.6),k=1.1,push=1.14); s.sfx('smash1',.6).say('b12','1',gap=.25); s.end()
s=W_('ki15','kitchen',cam=(1060,570,1.22)); C=s.actor('craig','noble',1010,1010,250,z=3); De=put(s,'denise','shock',700,1010); B=put(s,'barb','glare',1340,1010); C.sy.to(.3,1.15,.2,'back'); C.sy.to(1.3,1.,.3); s.say('r16','noble',gap=.3); s.end()
s=cu('ki16','kitchen','barb','glare',view=(1250,520,1.6),k=1.25,push=1.1); s.say('b13',fx='low',gap=.3); s.end()
s=cu('ki17','kitchen','craig','1',view=(1000,640,1.7),push=1.); s.say('r17',gap=.3); s.end()
s=cu('ki18','kitchen','barb','rage',view=(1250,520,1.6),push=1.12,k=.85); s.shake(10,1.); s.say('b14',gap=.2); punchin(s,(2.72,1.32,960,560),(4.5,1.05,960,540)); s.stop(-.05,.25).end()
s=cu('ki19','kitchen','denise','shock',view=(700,480,1.6),push=1.1); s.say('n47',gap=.15); s.end()
s=W_('ki20','kitchen',cam=(960,560,1.12)); We=put(s,'wendell','confused',400,1010); De=put(s,'denise','shock',830,1010); C=s.actor('craig','sad',1040,1010,240,z=3); B=put(s,'barb','clasp',1380,1010); s.say('b15',gap=.15); t9=s.t; s.say('w33','joy',gap=.3); boing(We,t9,s.t+.9); s.say('b16','1',gap=.4); s.end()
s=cu('ki21','kitchen','wendell','cry',view=(420,520,1.6),push=1.1); s.wait(.2).say('w34',gap=.35); s.end()
s=cu('ki22','kitchen','barb','clasp',view=(1250,520,1.6),push=1.); s.wait(.35).say('b17',gap=.25); s.end()
s=W_('ki23','kitchen',cam=(900,560,1.4)); De=put(s,'denise','cross',800,1010); G=put(s,'gary','stare',1900,1010); still_eyes(G); s.say('n48',gap=.2); G.x.to(s.t-.2,1120,.6,'io'); s.say('g14',gap=.3).say('n49','pinch',gap=.35); s.end()
s=cu('ki24','kitchen','gary','stare',view=(1000,520,1.7),k=1.3,y=520,push=1.06); still_eyes(s.A['gary']); s.wait(.3).say('g15',gap=.8); s.end()
s=cu('ki25','kitchen','barb','rage',view=(1250,520,1.6),k=.95,push=1.2); s.shake(14,4.5).music('suspense_1',.45,start=30); s.say('b18',gap=.15); punchin(s,(1.62,1.18,960,550),(3.6,1.5,960,560)); s.sfx('smash2',.4,dt=-1.5).stop(-.1,.05); s.end()
s=cu('ki26','kitchen_hell','barb','gloves',view=(1250,520,1.6),k=.9,push=1.1); s.room='kitchen'; s.sfx('cartoon-squeak-04',.4).sfx('stylized-bone-crack-01',.6,dt=.35).effect(fx_flash(.12,(40,40,255)),0); s.wait(.85).end()
s=full('ki27','dishwasher',room='kitchen',z0=1.0,z1=1.2,dur=2); s.sfx('door-creak-01',.5).sfx('steam1',.5,dt=.3).sfx('fire1',.4,cut=1.5); s.wait(1.15).end()
s=full('ki28','barbhell',room='void',z0=1.0,z1=1.35,dur=4.4); s.sfx('boom',.6).sfx('fire2',.45,cut=4).sfx('riser',.4,dt=1.6); s.effect(fx_flicker(8,.25,.4),0); s.shake(9,4.5); s.say('b19',fx='demon',gap=.35); s.end()
# =========================================================== CLIMAX
def dash(name,dirn=1,speed=1500,bg='kitchen_hell'):
    s=Shot(name,bg,(960,600,1.25)); s.room='kitchen'
    def bgfn(fr,t,cam):
        b=load_bg(bg); h,w=b.shape[:2]; k=H/h*1.3; ww=w*k; off=(t*speed)%(2*ww)
        if dirn<0: off=2*ww-off
        for q in range(-1,4):
            x=q*ww-off
            if x>W or x+ww<0: continue
            im=b if q%2==0 else b[:,::-1]; cv2.warpAffine(im,np.float32([[k,0,x],[0,k,-H*.24]]),(W,H),dst=fr,flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_TRANSPARENT)
        cv2.blur(fr,(41,1),dst=fr)
    s.bgfn=bgfn; return s
def runner(s,c,p,x,k=1.,flip=False,ph=0.,z=0,y=1010):
    a=put(s,c,p,x,y,k,flip=flip,z=z)
    for i in range(80): a.y.to(ph+i*.125,y-(46 if i%2 else 0),.12,'io'); a.rot.to(ph+i*.125,(5 if i%2 else -4),.12,'io'); a.flips.append((99,flip))
    return a
s=W_('cl01','kitchen_hell',cam=(960,560,1.1)); s.room='kitchen'; We=put(s,'wendell','panic',560,1010); De=put(s,'denise','yell',900,1010); C=s.actor('craig','scream',1200,1010,240,z=3); s.shake(20,.6).say('n50','yell',gap=.05); s.end()
s=dash('cl02'); s.music('chase_1',.55); runner(s,'denise','run',1150,1.05); runner(s,'wendell','run',620,1.05,ph=.06,z=1); s.sfx('cartoon-run-01',.4).say('w35',gap=.05); s.end()
s=dash('cl03',speed=1700); runner(s,'barb','rage',820,1.25,flip=False); s.sfx('roar2',.35).sfx('smash3',.5,dt=.35).shake(16,1.5); s.wait(1.1).end()
s=dash('cl04'); a=runner(s,'denise','run',1150,1.05); runner(s,'wendell','run',620,1.05,ph=.06,z=1); s.say('n51',gap=.05).say('w36',gap=.05).say('n52',gap=.08); s.end()
s=dash('cl05',speed=1200); s.A['w']=runner(s,'wendell','1',960,1.75,y=1330); s.say('w37','joy',who='w',gap=.1); s.end()
s=dash('cl06',speed=1700); runner(s,'barb','rage',980,1.5,y=1100); s.shake(18,2); s.sfx('female-scream-01',.25,cut=1.).sfx('pan1',.5,dt=.4); s.wait(.95).end()
s=W_('cl07','kitchen_hell',cam=(960,600,1.25)); s.room='kitchen'; B=put(s,'barb','rage',1900,1010,1.2); B.x.to(0,1240,.35,'out'); G=put(s,'gary','propose',720,1010,.8); still_eyes(G); s.stop(.3,.02); s.sfx('skid2',.4,cut=.5).wait(.9).say('g16','propose',gap=.45); s.pose('barb','glare',-.5).end()
s=cu('cl08','kitchen_hell','barb','rage',view=(1250,520,1.6),k=.9,push=1.05); s.room='kitchen'; s.shake(14,1.5); s.say('b20',gap=0); s.end()
s=W_('cl09','kitchen_hell',cam=(860,620,1.45)); s.room='kitchen'; G=put(s,'gary','propose',760,1010,.8); L=s.prop('ladle',1200,420,420,rot=60,z=6,anchor=(.5,.8)); L.rot.to(.12,-70,.12,'in'); L.x.to(.05,900,.15,'in'); L.rot.to(.35,-40,.3); s.t=.22; s.sfx('pan1',.9).shake(30,.4).pose('gary','broken',tr='big').effect(fx_flash(.1),s.t); s.sfx('stylized-bone-crack-01',.7,dt=.12); G.rot.to(s.t,14,.1); G.rot.to(s.t+.1,-9,.16); G.rot.to(s.t+.3,0,.3); s.wait(.9).end()
s=cu('cl10','kitchen_hell','gary','broken',view=(860,520,1.6),push=1.05); s.room='kitchen'; s.sfx('rat-squeak-01',.2).wait(.25).say('g17',gap=.45); s.end()
s=W_('cl11','kitchen_hell',cam=(1090,560,1.3)); s.room='kitchen'; B=put(s,'barb','gloves',1120,1010,1.1); C=s.actor('craig','scream',1130,520,260,z=4); shiver(C,0,9,6); s.music('suspense_1',.5,start=30); s.sfx('steam2',.5).say('b21',gap=.05); s.end()
s=cu('cl12','kitchen_hell','craig','scream',view=(1000,600,1.7),push=1.); s.room='kitchen'; s.shake(18,.4).say('r18',gap=.3); s.stop(-.35,.05); s.end()
s=cu('cl13','kitchen_hell','craig','noble',view=(1000,600,1.7),push=1.18); s.room='kitchen'; s.music('todd_1',.4,fin=.8,start=3); s.say('r18b',gap=.3); s.end()
s=cu('cl14','kitchen_hell','barb','clasp',view=(1250,520,1.6),push=1.08); s.room='kitchen'; s.say('b22',gap=.4); s.end()
s=cu('cl15','kitchen_hell','craig','1',view=(1000,600,1.7),k=1.25,push=1.2); s.room='kitchen'; s.stop(0,.6).wait(.6).say('r19','smug',gap=.35,fx='low'); s.end()
# --- the leap
s=Shot('cl16',f'{R}/art/cutx/leap.png',(960,540,1.0)); s.room='void'; s.music('requiem_2',.95,start=14.); s.effect(fx_flash(.5),0); s.cam(980,500,1.42,7.2,'lin'); s.sfx('choirhit1',.5); s.wait(6.2).end()
s=Shot('cl17',f'{R}/art/cutx/throat.png',(960,540,1.0)); s.room='void'; s.cam(960,560,2.6,2.3,'in'); C=s.actor('craig','leap',960,700,1250,z=3); C.h.to(0,120,2.2,'in'); C.y.to(0,640,2.2,'io'); C.rot.to(0,300,2.2,'in'); s.wait(2.2).end()
s=cu('cl18','kitchen_hell','barb','full',view=(1250,520,1.6),push=1.); s.room='kitchen'; s.stop(0,.05); s.sfx('gulp1',.9).sfx('squish4',.6).shake(16,.35); a=s.A['barb']; a.sx.to(0,1.2,.08); a.sx.to(.1,1,.5,'elastic'); s.wait(.6).sfx('gulp2',.8); a.sy.to(.6,.9,.1); a.sy.to(.7,1,.4,'elastic'); s.wait(.85).end()
s=W_('cl19','kitchen',cam=(960,560,1.08)); De=put(s,'denise','shock',560,1010); We=put(s,'wendell','confused',300,1010); B=put(s,'barb','1',1200,1010); G=put(s,'gary','broken',1610,1010); s.prop('dish',1010,1000,120,z=4,anchor=(.5,.95)); s.sfx('clock1',.3,cut=2.2).wait(1.9).end()
s=cu('cl20','kitchen','barb','1',view=(1250,520,1.6),push=1.1); s.wait(.25).say('b23',gap=.55); s.sfx('boil1',.5,cut=1.6).pose('barb','sick').wait(.9).end()
s=W_('cl21','kitchen',cam=(1100,600,1.25)); De=put(s,'denise','shock',560,1010); B=put(s,'barb','sick',1200,1010); B.rot.to(0,-9,.5); B.rot.to(.5,11,.5); B.rot.to(1.,-6,.3); B.rot.to(1.3,88,.35,'in'); B.x.to(1.3,1150,.3); B.y.to(1.3,985,.3); s.sfx('cartoon-slide-whistle-01',.3,dt=.2).sfx('bodyfall3',.9,dt=1.62).shake(18,.3,1.62); s.wait(2.3).end()
s=W_('cl22','kitchen',cam=(960,580,1.18)); B=put(s,'barb','dying',1220,1010,.95); De=put(s,'denise','1',600,1010); s.music('hospital_1',.42,fin=.6,start=8); s.wait(.5).say('b24',gap=.35); s.end()
s=W_('cl23','kitchen',cam=(1120,820,2.3)); B=put(s,'barb','dying',1120,1010,.8); s.cam(1120,830,2.6,6,'lin'); s.say('b25',gap=.25); s.stop(0,.2); B.sy.to(s.t,.8,.12); s.sfx('exhale2',.4).wait(.75).sfx('fart2',.7); B.jx.to(s.t,4); B.jx.to(s.t+.7,0); s.wait(1.1).end()
s=W_('cl24','kitchen',cam=(930,560,1.08)); B=put(s,'barb','dying',1220,1015,.8,z=3); De=put(s,'denise','1',680,1010); We=put(s,'wendell','confused',340,1010); D=put(s,'doctor','watch',1260,2000,z=1); D.y.to(.15,1000,.3,'back'); s.sfx('cartoon-pop-01',.6,dt=.15).wait(.6).say('d07',gap=.12); s.pose('denise','shock',-1.6).say('n53','yell',gap=.15); s.end()
s=cu('cl25','kitchen','doctor','1',view=(1100,480,1.6),push=1.); s.wait(.4).say('d08',gap=.5); s.end()
s=W_('cl26','kitchen',cam=(700,560,1.2)); De=put(s,'denise','1',850,1010); We=put(s,'wendell','confused',450,1010); s.music('wholesome_1',.45,fin=1.); s.wait(.3).say('w38',gap=.3).say('n54','sad',gap=.4); s.end()
s=cu('cl27','kitchen','wendell','1',view=(420,520,1.6),push=1.15); s.say('w39','whisper' and '1',gap=.35); s.end()
s=cu('cl28','kitchen','denise','sad',view=(700,480,1.6),push=1.1); s.say('n55',gap=.3); s.end()
s=cu('cl29','kitchen','wendell','eat',view=(420,520,1.6),push=1.); s.say('w40','eat',gap=0).stop(-.5,.1); s.sfx('chew1',.6,cut=1.3).wait(.9).end()
s=W_('cl30','kitchen',cam=(760,560,1.2)); De=put(s,'denise','pinch',960,1010); We=put(s,'wendell','eat',420,1010); s.wait(.8).pose('denise','dish').sfx('glassding1',.35).wait(.35).say('n56','dish',gap=.35); s.end()
s=full('cl31','gap',room='kitchen',z0=1.1,z1=1.5,dur=2.6,c0=(860,560),c1=(690,640)); p=s.prop('dish',640,-300,235,z=5,anchor=(.5,.9)); p.y.to(.4,775,.45,'bounce'); s.sfx('glassding2',.6,dt=.6).sfx('service-bell-01',.45,dt=1.05); s.wait(2.4).end()
# =========================================================== FUNERAL
s=W_('fu01','chapel',cam=(960,560,1.0)); s.music('funeral_1',.5); s.cam(z=1.06,dur=7,e='lin'); s.prop('closed',880,840,260,z=1,anchor=(.5,.9)); C=put(s,'coffin','1',330,1000); K=put(s,'karen','1',1240,1010,z=3); T=put(s,'timmy','1',1450,1020,z=3); De=put(s,'denise','1',1640,1040,1.05,z=4); s.wait(1.).say('c10','wide',gap=.35); s.end()
s=W_('fu02','chapel',cam=(1150,600,1.5)); C=put(s,'coffin','folder',960,1010); K=put(s,'karen','confused',1360,1010); s.say('c11','folder',gap=.5).sfx('kaching1',.35,dt=-.45).say('k06','plead',gap=.2); s.end()
s=cu('fu03','chapel','karen','1',x=1080,push=1.); W2=add_cu(s,'wendell','whisper',430,k=.85,z=3); W2.x.v0=-500; W2.x.to(.1,430,.4,'io'); s.wait(.6).say('w41','whisper',gap=.45); s.pose('karen','confused').wait(.7).end()
s=W_('fu04','chapel',cam=(960,600,1.3)); Hd=put(s,'harold','casket',700,1098,1.1,z=2); Hd.poses[0]=(-1,'casket','cut'); Hd.sy.v0=.35; Hd.sy.to(.35,1,.25,'back'); s.stop(.3,.02); s.sfx('door-chest-open-01',.7,dt=.2).sfx('cartoon-boing-01',.4,dt=.35).shake(22,.4,.35); s.wait(.45).say('h12',gap=.12); s.end()
s=cu('fu05','chapel','karen','scream',push=1.1); s.shake(20,1.); s.say('k07',gap=0); s.end(lip('k07')['dur']*.6)
s=cu('fu06','chapel','coffin','scream',push=1.1,k=.8); s.shake(20,1.); s.say('c12',gap=.05); s.end()
s=cu('fu07','chapel','timmy','1',push=1.); s.sfx('crowdscream1',.3,cut=1.5).wait(1.0).end()
s=W_('fu08','chapel',cam=(960,560,1.03)); Hd=put(s,'harold','casket',560,1098,1.02,z=2); We=put(s,'wendell','joy',1370,1010,z=3); De=put(s,'denise','pinch',1710,1030,z=3); s.sfx('tada-04',.35).say('w42','joy',gap=.25); boing(We,.05,s.t,85); s.end()
s=W_('fu09','chapel',cam=(960,600,1.35)); p=s.prop('closed',960,900,300,z=2,anchor=(.5,.9)); D=s.actor('doctor','sit',960,820,700,z=3); s.sfx('doorslam3',.7)
for i in range(14): p.rot.to(.35+i*.22,(2.2 if i%2 else -2.2),.1)
s.sfx('thump1',.4,dt=.5).sfx('thump2',.4,dt=.95).sfx('thump1',.35,dt=1.6); D.y.to(.35,812,.1); s.wait(1.9).say('d09',gap=.25); s.end()
import title; title.credits()
# =========================================================== STINGER
s=W_('mo01','morgue',cam=(960,560,1.0)); s.cam(960,620,1.25,7,'io'); p=s.prop('body',960,1000,420,z=2,anchor=(.5,.95)); s.wait(1.4).sfx('boil1',.6,cut=1.8); p.sy.to(1.5,1.04,.15); p.sy.to(1.65,1,.3,'elastic'); p.sy.to(2.3,1.05,.15); p.sy.to(2.45,1,.3,'elastic'); s.wait(1.8).say('r20',off=True,fx='belly',gap=.5); s.end()
s=W_('mo02','morgue',cam=(900,640,1.5)); p=s.prop('body',960,1000,420,z=2,anchor=(.5,.95)); G=put(s,'gary','stare',-200,990,1.,z=1); still_eyes(G); G.x.to(.3,640,2.0,'io'); s.sfx('horror-creak-17',.25).wait(2.4).say('g18',gap=1.0); s.end()
s=Shot('mo03',None); s.room='void'; s.wait(.25).say('r21',off=True,fx='belly',gap=1.2); s.end()
