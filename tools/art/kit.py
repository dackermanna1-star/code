"""Drawing toolkit: natural handwriting, chalk, aged paper."""
import os, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
FD = os.environ.get('FONT_DIR', 'fonts'); RAW = os.environ.get('RAW_DIR', 'raw'); _f = {}
def font(n, s):
    k = (n, int(s))
    if k not in _f: _f[k] = ImageFont.truetype(f'{FD}/{n}.ttf', int(s))
    return _f[k]
def rng(s): return np.random.default_rng(s)
def noise(w, h, cell, seed=0, oct=3):
    r = rng(seed); o = np.zeros((h,w),np.float32); a = 1; t = 0
    for i in range(oct):
        c = cell/2**i
        if c < 1: break
        g = r.random((int(h/c)+3, int(w/c)+3)).astype(np.float32); b = cv2.resize(g, None, fx=c, fy=c, interpolation=cv2.INTER_CUBIC if c>1.5 else cv2.INTER_LINEAR)
        o += a*b[:h,:w] if b.shape[0]>=h and b.shape[1]>=w else a*cv2.resize(b,(w,h)); t += a; a *= .5
    return o/t
def paper(w, h, col=(.93,.91,.85), seed=0, age=.5):
    n = noise(w,h,max(w,h)/3,seed); f = noise(w,h,3,seed+1,2); yy,xx = np.mgrid[0:h,0:w]; e = np.minimum(np.minimum(xx,w-xx)/w, np.minimum(yy,h-yy)/h); ed = np.exp(-e*28)
    k = 1-age*(.16*np.clip(n-.35,0,1)+.12*ed)-.03*(f-.5)
    a = np.array(col,np.float32)*k[...,None]*(1-age*np.array([0,.03,.12])*(n+ed)[...,None]); return np.clip(a,0,1).astype(np.float32)
def mask(w, h): return Image.new('L', (int(w),int(h)), 0)
def tw(t, f, s): return font(f,s).getlength(t)
def write(m, xy, text, f, size, rnd, jit=1., space=1., val=255, slant=0.):
    """Write one line word by word with drifting baseline, size and tilt."""
    x, y = xy; drift = 0; fo0 = font(f,size)
    for w in text.split(' '):
        if w:
            s = size*(1+jit*.045*rnd.normal()); fo = font(f,max(6,s)); L = int(fo.getlength(w)+size*1.2); H = int(size*2.4); t = Image.new('L',(L,H),0)
            ImageDraw.Draw(t).text((size*.5,size*.6), w, font=fo, fill=int(val*(1-.18*jit*rnd.random())))
            if slant: t = t.transform(t.size, Image.AFFINE, (1,slant,-slant*size*1.4,0,1,0), Image.BICUBIC)
            t = t.rotate(jit*1.1*rnd.normal(), Image.BICUBIC); drift = drift*.7+jit*size*.028*rnd.normal()
            px, py = int(x-size*.5), int(y-size*.6+drift); base = m.crop((px,py,px+L,py+H)); m.paste(Image.fromarray(np.maximum(np.asarray(base),np.asarray(t))),(px,py)); x += fo.getlength(w)
        x += fo0.getlength(' ')*space*(1+jit*.25*rnd.normal())
    return x
def warp(m, cell, amp, seed):
    a = np.asarray(m).astype(np.float32); h, w = a.shape[:2]; yy,xx = np.mgrid[0:h,0:w].astype(np.float32)
    return cv2.remap(a, xx+(noise(w,h,cell,seed)-.5)*2*amp, yy+(noise(w,h,cell,seed+9)-.5)*2*amp, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)/255
def lay(img, a, col, op=1.):
    a = np.clip(a*op,0,1)[...,None]; return img*(1-a)+np.array(col,np.float32)*a
def ink(img, m, col, seed=0, op=.9, blur=.5):
    a = cv2.GaussianBlur(np.asarray(m,np.float32),(0,0),blur) if blur else np.asarray(m,np.float32); h,w = a.shape
    return lay(img, a*(.78+.35*noise(w,h,26,seed)), col, op)
def chalk(img, m, col=(.90,.91,.88), seed=0, op=.92):
    h,w = m.shape; a = cv2.GaussianBlur(m,(0,0),1.15); g = noise(w,h,2.2,seed,2); p = noise(w,h,40,seed+3); a = np.clip(a*2.0-.62*g-.24*p,0,1)
    img = lay(img, cv2.GaussianBlur(m,(0,0),5), col, .05); return lay(img, a, col, op)
def board(w, h, seed, col=(.105,.185,.145), ghosts=(), haze=.10):
    r = rng(seed); im = np.ones((h,w,3),np.float32)*np.array(col,np.float32)*(.92+.16*noise(w,h,90,seed))[...,None]; hz = np.zeros((h,w),np.float32)
    for k in range(26):   # sweeping rag strokes
        l = mask(w,h); d = ImageDraw.Draw(l); x,y = r.random()*w, r.random()*h; R = 120+400*r.random(); a0 = r.random()*360; d.arc((x-R,y-R*.6,x+R,y+R*.6),a0,a0+40+80*r.random(),fill=int(60+90*r.random()),width=int(22+46*r.random())); hz += np.asarray(l,np.float32)/255*.16
    st = noise(w,h,3,seed+5,2); hz = cv2.GaussianBlur(hz,(0,0),7)*(.6+.7*st)
    for t,f,s,x,y in ghosts:
        g = mask(w,h); write(g,(x,y),t,f,s,r); a = np.asarray(g,np.float32)/255; k = np.zeros((41,41),np.float32); cv2.line(k,(4,24),(37,15),1,3); hz += .5*cv2.filter2D(a,-1,k/k.sum())+.16*cv2.GaussianBlur(a,(0,0),1.2)
    yy = np.linspace(0,1,h)[:,None]; hz += .25*np.clip(yy-.86,0,1)*4*noise(w,h,30,seed+6)
    return lay(im, np.clip(haze*.35+hz*haze*4.2,0,.6), (.78,.82,.78))
def text(img, xy, t, f, s, col, anchor='la', op=1., spacing=None):
    ml = '\n' in t; kw = dict(spacing=spacing or s*.35, align='center' if anchor[0]=='m' else 'left') if ml else {}; fo = font(f,s); d0 = ImageDraw.Draw(Image.new('L',(1,1)))
    bb = (d0.multiline_textbbox if ml else d0.textbbox)(xy,t,font=fo,anchor=anchor,**kw); H,W = img.shape[:2]
    x0,y0,x1,y1 = max(0,int(bb[0])-2),max(0,int(bb[1])-2),min(W,int(bb[2])+3),min(H,int(bb[3])+3)
    if x1 <= x0 or y1 <= y0: return img
    m = mask(x1-x0,y1-y0); d = ImageDraw.Draw(m); (d.multiline_text if ml else d.text)((xy[0]-x0,xy[1]-y0),t,font=fo,fill=255,anchor=anchor,**kw)
    img[y0:y1,x0:x1] = lay(img[y0:y1,x0:x1], np.asarray(m,np.float32)/255, col, op); return img
def draw(img, fn, col, op=1., seed=None, amp=0., cell=30):
    m = mask(img.shape[1],img.shape[0]); fn(ImageDraw.Draw(m)); a = np.asarray(m,np.float32)/255 if seed is None else warp(m,cell,amp,seed); return lay(img,a,col,op)
def wrap(t, f, s, w):
    o, l = [], ''
    for k in t.split():
        if tw(l+' '+k,f,s) > w and l: o.append(l); l = k
        else: l = (l+' '+k).strip()
    return o+[l]
def rgba(rgb, a=None):
    h,w = rgb.shape[:2]; return np.dstack([rgb, np.ones((h,w),np.float32) if a is None else a]).astype(np.float32)
def fade(img, k=.12, tint=(1.,.98,.92)): return np.clip((img*(1-k)+k*.62)*np.array(tint,np.float32),0,1)
