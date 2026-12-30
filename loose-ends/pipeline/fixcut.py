"""small paint-overs on finished cutaways: fixcut.py [shelf] [barbgross]"""
import sys,cv2,numpy as np,glob
from PIL import Image,ImageDraw,ImageFont
R='/tmp/claude-0/s/580219458783/scratchpad'; X=f'{R}/art/cutx/'
F=lambda s:ImageFont.truetype([p for p in glob.glob(f'{R}/fonts/*.ttf') if 'ermanent' in p][0],s)
def label(im,quad,txt,col=(26,22,20)):
    """fresh tape with hand lettering, in perspective. quad: tl,tr,br,bl px"""
    q=np.float32(quad); w=int(np.linalg.norm(q[1]-q[0])*3); h=int(np.linalg.norm(q[3]-q[0])*3); t=Image.new('RGB',(w,h),(238,231,214)); d=ImageDraw.Draw(t); s=int(h*.66)
    while F(s).getlength(txt)>w*.88: s-=2
    l,a,r,b=d.textbbox((0,0),txt,font=F(s)); d.text(((w-l-r)/2,(h-a-b)/2),txt,font=F(s),fill=col); t=np.array(t)[...,::-1].astype(np.float32); rng=np.random.RandomState(len(txt)); n=cv2.resize(rng.randn(h//10+2,w//10+2).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)[...,None]*4; t=(t+n).clip(0,255); cv2.rectangle(t,(2,2),(w-3,h-3),(40,36,34),5)
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),q); W=cv2.warpPerspective(t,M,(im.shape[1],im.shape[0]),flags=cv2.INTER_AREA); m=cv2.warpPerspective(np.ones((h,w),np.float32),M,(im.shape[1],im.shape[0]),flags=cv2.INTER_AREA)[...,None]; im[:]=(im*(1-m)+W*m).clip(0,255)
if __name__=='__main__':
    A=sys.argv[1:]
    if 'barbgross' in A:
        im=cv2.imread(X+'barbgross.png'); h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(np.float32); H,W=im.shape[:2]; y,x=np.mgrid[0:H,0:W]; e=((x/W-.5)/.27)**2+((y/H-.55)/.62)**2; hair=np.clip((e-1)*4,0,1)*np.clip((y<H*.80)*1.,0,1); hair=cv2.GaussianBlur(hair.astype(np.float32),(0,0),25); v=h[...,2]; p=np.dstack([np.full((H,W),163,np.float32),np.clip(h[...,1]*.4+130,0,255),np.clip(v*1.45,0,255)]); p=cv2.cvtColor(p.astype(np.uint8),cv2.COLOR_HSV2BGR); im=(im*(1-hair[...,None])+p*hair[...,None]).clip(0,255).astype(np.uint8); cv2.imwrite(X+'barbgross.png',im)
    if 'shelf' in A:
        im=cv2.imread(X+'shelf.png'); v=lambda Q:[(x*2,y*2+437) for x,y in Q]
        label(im,v([(64,59),(221,56),(223,99),(65,103)]),'KOWALSKI'); label(im,v([(626,54),(768,50),(769,92),(629,96)]),'HENDERSON'); label(im,v([(876,50),(1021,46),(1019,89),(876,92)]),'HORSE'); cv2.imwrite(X+'shelf.png',im)
    if 'gap' in A:                                                       # dust everywhere except where a dish used to stand
        im=cv2.imread(X+'gap.png').astype(np.float32); H,W=im.shape[:2]; v=lambda Q:np.float32([(x/.6,y/.6) for x,y in Q]); rng=np.random.RandomState(3)
        sh=np.zeros((H,W),np.float32); cv2.fillPoly(sh,[np.int32(v([(0,408),(640,382),(735,440),(830,470),(620,505),(440,580),(0,672)]))],1); sh=cv2.GaussianBlur(sh,(0,0),9); cl=np.zeros((H,W),np.float32); cv2.fillPoly(cl,[np.int32(v([(262,425),(545,412),(600,478),(222,512)]))],1); cl=cv2.GaussianBlur(cl,(0,0),2.2)
        n=sum(cv2.resize(rng.rand(H//q+2,W//q+2).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)*a for q,a in ((90,.5),(22,.3),(5,.35))); d=sh*(1-cl)*np.clip(n,.35,1.1)*.62; im=im*(1-d[...,None])+np.float32((112,128,138))*d[...,None]; im=im.clip(0,255).astype(np.uint8)
        label(im,v([(1060,322),(1230,320),(1228,371),(1060,371)]),'HENDERSON'); label(im,v([(318,592),(512,535),(516,584),(322,643)]),'PINKUS'); cv2.imwrite(X+'gap.png',im)
    if 'dish' in A:                                                      # the glass picked up its magenta backdrop
        P=f'{R}/art/props/dish.png'; a=cv2.imread(P,-1).astype(np.float32); g=a[...,1]; L=a[...,:3].max(2); ink=np.clip((150-L)/90,0,1)[...,None]; t=.55*g+.45*L; m=np.dstack([t*1.0,t*.985,t*.80]); a[...,:3]=m*(1-ink)+np.float32((22,20,18))*ink; a[...,3]*=np.clip(.62+ink[...,0]*.5,0,1); cv2.imwrite(P,a.clip(0,255).astype(np.uint8))
    if 'view' in A:
        im=cv2.imread(X+'shelf.png'); b=cv2.resize(cv2.imread(X+'barbgross.png'),(1038,576)); d=cv2.imread(f'{R}/art/props/dish.png',-1); b[:]=(150,190,170); dd=cv2.resize(d,(700,int(700*d.shape[0]/d.shape[1]))); q=dd[...,3:]/255.; h_,w_=dd.shape[:2]; b[60:60+h_,100:100+w_]=b[60:60+h_,100:100+w_]*(1-q)+dd[...,:3]*q; cv2.imwrite(f'{R}/probe/t.png',np.vstack([im[int(im.shape[0]*.38):int(im.shape[0]*.66)][::2,::2],b])); sys.exit()
        im=cv2.imread(X+'shelf.png'); print(im.shape); cv2.imwrite(f'{R}/probe/t.png',np.vstack([im[int(im.shape[0]*.38):int(im.shape[0]*.66)][::2,::2],cv2.resize(cv2.imread(X+'barbgross.png'),None,fx=.5,fy=.5)]))
