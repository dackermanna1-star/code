import sys,numpy as np; from PIL import Image; from scipy import ndimage as nd
S='/tmp/rainscene'; REF='/tmp/rainscene/reference.webp'
def load(p): 
    import cv2
def grade(a,gain=(1,1,1),gamma=1.,contrast=.18,sat=1.06,teal=.012,vig=.16,grain=.011,bloom=.10,seed=3):
    h,w=a.shape[:2]; a=a.astype(np.float32); lin=a**2.2; b=nd.gaussian_filter(np.maximum(lin-.45,0),(w/90,w/90,0)); lin=lin+b*bloom*2; a=np.clip(lin,0,None)**(1/2.2)
    a=a*np.array(gain,np.float32); a=np.clip(a,0,1.2)**gamma; s=a*a*(3-2*np.clip(a,0,1)); a=a*(1-contrast)+s*contrast
    L=(a@np.array([.2126,.7152,.0722]))[...,None]; a=L+(a-L)*sat; sh=np.clip(1-L*2.4,0,1)**1.5; a=a+sh*np.array([-.35,.25,.55])*teal
    y,x=np.mgrid[0:h,0:w]; r=np.hypot((x-w/2)/(w/2),(y-h/2)/(h/2)*h/w*1.2); a=a*(1-vig*np.clip(r-.35,0,None)**2)[...,None]
    g=np.random.default_rng(seed).normal(0,1,(h,w,1)); g=.75*g+.6*nd.gaussian_filter(np.random.default_rng(seed+1).normal(0,1,(h,w,1)),(.9,.9,0))*2; a=a+g*grain*(.45+.9*np.sqrt(np.clip(L,0,1))*(1-np.clip(L,0,1))*2)
    return np.clip(a,0,1)
PATCH=dict(skytop=(100,10,300,30),band=(150,80,200,50),grassL=(100,480,250,120),grassR=(850,600,200,100),farmeadow=(950,290,200,20),firs=(1100,150,150,80),bush=(280,280,200,40),hill=(100,135,200,30),jacket=(740,300,30,80),face=(690,75,25,30),jeans=(650,430,100,60),hair=(735,120,25,60),herbs=(1150,330,200,100))
def patches(im):
    s=im.shape[1]/1376; return {n:(im[int(y*s):int((y+h)*s),int(x*s):int((x+w)*s)].mean((0,1))*255).round().astype(int) for n,(x,y,w,h) in PATCH.items()}
if __name__=='__main__':
    src=sys.argv[1]; a=np.asarray(Image.open(src).convert('RGB'))/255.; R=np.asarray(Image.open(REF).convert('RGB'))/255.
    kw=eval('dict('+(sys.argv[3] if len(sys.argv)>3 else '')+')'); g=grade(a,**kw); Image.fromarray((g*255+.5).astype(np.uint8)).save(sys.argv[2],quality=96)
    if '--cmp' in sys.argv:
        A,B,C=patches(a),patches(g),patches(R)
        for n in PATCH: print(f'{n:10s} raw {A[n]} graded {B[n]} photo {C[n]}')
        r=Image.open(REF).convert('RGB').resize((g.shape[1],g.shape[0]),3); o=Image.new('RGB',(g.shape[1],g.shape[0]*2+4)); o.paste(r,(0,0)); o.paste(Image.open(sys.argv[2]),(0,g.shape[0]+4)); o.save(S+'/out/cmp.png')
