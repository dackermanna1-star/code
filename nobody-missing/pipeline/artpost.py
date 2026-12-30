"""art/bg0 -> finished art: backgrounds upscaled x2, props cut off their magenta, everything skipped if already done"""
import sys,os,glob,json,cv2,numpy as np; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/derry/t'); import sr; from cut import key,up2
R='/tmp/claude-0/s/580219458783/scratchpad/derry'; FULL={'c_news','c_freezer'}; only=sys.argv[1:]
for f in sorted(glob.glob(f'{R}/art/bg0/*.png')+glob.glob(f'{R}/art/design/x_tn*.png')):
    n=os.path.basename(f)[:-4]; 
    if n.endswith('.tmp') or (only and n not in only): continue
    pr=n[:2] in('p_','c_','x_'); o=f'{R}/art/{"prop" if pr else "bg"}/{n}.png'
    if os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime(f): continue
    os.makedirs(os.path.dirname(o),exist_ok=True); im=cv2.imread(f)
    if pr and n not in FULL:
        a=key(im); ys,xs=np.where(a[...,3]>60); y0,y1,x0,x1=max(0,ys.min()-6),ys.max()+7,max(0,xs.min()-6),xs.max()+7; r=up2(a[y0:y1,x0:x1],2)
    else: r=sr.up(im,2)
    cv2.imwrite(o,r); print(n,r.shape,flush=True)
    if n.startswith('c_kid'): cv2.imwrite(o.replace('c_kid','p_kid'),r)
