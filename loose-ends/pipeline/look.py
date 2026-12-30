"""look.py out.png shot[:t] ...  quick half-res stills in a grid (3 cols)"""
import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); import episode; from kit import *
o=[]; D={s.name:s for s in ALL}
for q in sys.argv[2:]:
    n,_,t=q.partition(':'); 
    for s in ([D[n]] if n in D else [s for s in ALL if s.name.startswith(n)]):
        try: f=s.render(int((float(t) if t else s.frames/24*.6)*24)); f=cv2.resize(f,(640,360),interpolation=cv2.INTER_AREA)
        except Exception as e: f=np.zeros((360,640,3),np.uint8); cv2.putText(f,repr(e)[-70:],(5,180),0,.45,(80,80,255),1)
        cv2.putText(f,s.name,(6,16),0,.5,(0,0,0),3); cv2.putText(f,s.name,(6,16),0,.5,(255,255,255),1); o.append(f)
while len(o)%3: o.append(o[0]*0)
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(o[i:i+3]) for i in range(0,len(o),3)]))
