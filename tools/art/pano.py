"""Exterior backdrop: remap a CC0 panel-block HDRI preview to a winter cylinder (elevation -4..+38 deg). Usage: pano.py OUT"""
import sys; sys.path.insert(0, __file__.rsplit('/',1)[0])
from kit import *
src = cv2.imread(f'{RAW}/construction_yard.jpg')[...,::-1].astype(np.float32)/255; H,W = src.shape[:2]; w,h = 4096,410
e = np.linspace(38,-4,h)[:,None]*np.ones((1,w)); my = ((90-e)/180*H).astype(np.float32); mx = (np.arange(w)[None]*np.ones((h,1))/w*W).astype(np.float32)
im = cv2.remap(src,mx,my,cv2.INTER_AREA); g = im@np.array([.3,.59,.11],np.float32); im = g[...,None]*.42+im*.58
sky = np.clip((im[...,2]-im[...,0]+.02)*6,0,1)*np.clip((g-.42)*5,0,1)+np.clip((g-.80)*6,0,1); sky = cv2.GaussianBlur(np.clip(sky,0,1),(0,0),1.); el = np.clip((e-0)/38,0,1).astype(np.float32)
im = lay(im,sky*.55,(.80,.86,.93))          # milky winter sky
hz = np.exp(-np.clip(e,0,40)/7.).astype(np.float32); im = lay(im,hz*.42,(.86,.88,.92))   # frost haze towards the horizon
gr = np.clip((1.2-e)/1.6,0,1).astype(np.float32); im = lay(im,gr*(.86+.1*noise(w,h,40,3)),(.90,.92,.96))   # snow on the ground
cv2.imwrite(sys.argv[1], (np.clip(im,0,1)[...,::-1]*255+.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY,84])
