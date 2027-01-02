"""Hand-lettered title and end card, rubbed in graphite over the finished plates."""
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
R=np.random.default_rng(5); F="/root/nyc/fonts/"; A="/root/nyc/art"
def letter(lines,size=(1920,1080)):
    """lines: (text,font,px,x,y,anchor,weight) -> coverage 0..1 with pencil grain, drawn twice slightly off like restated strokes"""
    cov=np.zeros((size[1],size[0]),np.float32)
    for t,f,px,x,y,an,wt in lines:
        font=ImageFont.truetype(F+f,px)
        for k in range(3):
            im=Image.new("L",size,0); ImageDraw.Draw(im).text((x+R.normal(0,px*.008),y+R.normal(0,px*.008)),t,font=font,fill=255,anchor=an,stroke_width=wt if k==0 else 0)
            m=np.array(im,np.float32)/255; dx,dy=[cv2.GaussianBlur(R.normal(0,1,(size[1],size[0])).astype(np.float32),(0,0),14)*px*.16 for _ in "xy"]
            gy,gx=np.mgrid[0:size[1],0:size[0]].astype(np.float32); m=cv2.remap(m,gx+dx,gy+dy,cv2.INTER_LINEAR); cov=np.maximum(cov,m*(.95 if k==0 else .55))
    g=cv2.GaussianBlur(R.normal(0,1,cov.shape).astype(np.float32),(0,0),.9); g/=g.std()
    return np.clip(cov*(1.02-np.clip(g-.35,0,2)*.38),0,1)[...,None]
def card(src,dst,lines,ink=(48,44,44),lift=0.):
    im=cv2.imread(src)[:,:,:3].astype(np.float32); im=im*(1-lift)+np.array([224,233,238],np.float32)*lift; c=letter(lines); im=im*(1-c)+np.array(ink,np.float32)*c; cv2.imwrite(dst,np.clip(im,0,255).astype(np.uint8))
if __name__=="__main__":
    import sys
    if "test" in sys.argv:
        b=np.full((1080,1920,3),(225,234,240),np.uint8); cv2.imwrite("test/b.png",b)
        card("test/b.png","test/fonts.jpg",[(f"It's Fine, I Live Here",f,120,960,90+i*200,"mm",w) for i,(f,w) in enumerate([("ReenieBeanie.ttf",3),("NothingYouCouldDo.ttf",2),("CoveredByYourGrace.ttf",0),("RockSalt-Regular.ttf",0),("Gaegu-Regular.ttf",2)])])
