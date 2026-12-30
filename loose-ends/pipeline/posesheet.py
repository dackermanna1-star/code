"""posesheet.py out.png char [vis] : every rigged pose at common scale, mouth 'vis' applied, to check scale/feet/mouth placement"""
import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); from kit import *
o=[]; c=sys.argv[2]; V=sys.argv[3:] or ['base']; P=sorted(p[:-5] for p in os.listdir(f'{SPR}/{c}') if p.endswith('.json')); P=[p for p in P]
for v in V:
    row=[]
    for p in P:
        s=Shot('x',None,color=(205,190,180)); a=s.actor(c,p,960,1000,760 if c!='craig' else 420,still=True); a.dart=0; a.boil=0; a.noblink=True
        if v=='blink': a.eyes=[(-1,9,True)]
        elif v!='base': a.vis_over=[(-1,9,v)]
        f=s.render(0)[120:1060,430:1490]; f=cv2.resize(f,None,fx=.33,fy=.33,interpolation=cv2.INTER_AREA); cv2.putText(f,f'{p} {v}',(4,14),0,.45,(0,0,0),1,cv2.LINE_AA); row.append(f)
    o+=row
n=int(sys.argv[1].split(':')[1]) if ':' in sys.argv[1] else 5
while len(o)%n: o.append(o[0]*0)
cv2.imwrite(sys.argv[1].split(':')[0],np.vstack([np.hstack(o[i:i+n]) for i in range(0,len(o),n)]))
