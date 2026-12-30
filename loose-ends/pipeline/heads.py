"""heads.py out.png char [pose,pose|all] vis... : close-ups of the head of each rigged pose with each mouth patch applied"""
import sys,json,cv2,numpy as np,os
R='/tmp/claude-0/s/580219458783/scratchpad'; out,c,P=sys.argv[1:4]; V=sys.argv[4:] or ['base','closed','open','wide','blink']; D=f'{R}/art/sprites/{c}'
P=sorted(f[:-5] for f in os.listdir(D) if f.endswith('.json')) if P=='all' else P.split(',')
rows=[]; W=int(os.environ.get('CELL','230'))
for p in P:
    m=json.load(open(f'{D}/{p}.json')); b=cv2.imread(f'{D}/{p}.png',-1).astype(np.float32); r=int(m['headh']*.8); hx,hy=[int(v) for v in m['head']]; row=[]
    for v in V:
        im=b.copy()
        if v in m['patches']:
            x,y=m['patches'][v]; q=cv2.imread(f'{D}/{p}.{v}.png',-1).astype(np.float32); h,w=q.shape[:2]; a=q[...,3:]/255; z=im[y:y+h,x:x+w]; ba=z[...,3:]/255
            if m.get('ext') and v!='blink': ba=np.maximum(ba,a); z[...,3:]=ba*255
            z[...,:3]=q[...,:3]*a+z[...,:3]*(1-a)
        im=cv2.copyMakeBorder(im,r,r,r,r,cv2.BORDER_CONSTANT); im=im[hy:hy+2*r,hx:hx+2*r]; a=im[...,3:]/255; f=im[...,:3]*a+np.float32([205,190,180])*(1-a); f=cv2.resize(f,(W,W),interpolation=cv2.INTER_AREA).clip(0,255).astype(np.uint8); cv2.putText(f,f'{p} {v}'+('' if v in m['patches'] or v=='base' else ' -'),(4,13),0,.42,(0,0,0),1,cv2.LINE_AA); row.append(f)
    rows.append(np.hstack(row))
n=int(os.environ.get('COLS','2')); z=[np.vstack(rows[i::n]+[rows[0]*0]*(-(-len(rows)//n)-len(rows[i::n]))) for i in range(min(n,len(rows)))]; cv2.imwrite(out,np.hstack(z))
