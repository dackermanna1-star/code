"""Raw drawings -> film assets. plates/backdrops to 1920x1080; poses to cut-outs with mouth and blink states."""
import sys,os,json,glob,cv2,numpy as np
A="/root/nyc/art"
def crisp(im,amt=.55,r=1.2): b=cv2.GaussianBlur(im.astype(np.float32),(0,0),r); return np.clip(im+(im-b)*amt,0,255)
def wide(src,dst,dy=.5):
    im=cv2.imread(src)[:,:,:3]; h,w=im.shape[:2]; s=max(1920/w,1080/h)*1.012; im=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_LANCZOS4)
    h,w=im.shape[:2]; y=int((h-1080)*dy); x=(w-1920)//2; im=crisp(im[y:y+1080,x:x+1920]); cv2.imwrite(dst,im.astype(np.uint8))
if __name__=="__main__":
    for k in ("plates","bg"):
        os.makedirs(f"{A}/{k}",exist_ok=True)
        for f in glob.glob(f"{A}/raw/{k}/*.png"):
            d=f"{A}/{k}/{os.path.basename(f)}"
            if not os.path.exists(d) or os.path.getmtime(d)<os.path.getmtime(f): wide(f,d)
