# depth maps for the parallax plates
import torch,glob,os,cv2,numpy as np
from transformers import AutoImageProcessor,AutoModelForDepthEstimation
from PIL import Image
M='/home/user/work/models/depth'; p=AutoImageProcessor.from_pretrained(M); m=AutoModelForDepthEstimation.from_pretrained(M).eval(); D='/home/user/work/depth'; os.makedirs(D,exist_ok=True)
for f in sorted(glob.glob('/home/user/work/img/*.png'))+['/home/user/work/arch/shuksan.jpg']:
    n=os.path.basename(f).rsplit('.',1)[0]
    if n[0]=='f' and n[1:].isdigit() or os.path.exists(f'{D}/{n}.png'): continue
    i=Image.open(f).convert('RGB')
    with torch.no_grad(): d=m(**p(images=i,return_tensors='pt')).predicted_depth[0].numpy()
    d=(d-d.min())/(d.max()-d.min()); cv2.imwrite(f'{D}/{n}.png',(cv2.resize(d,(960,540),interpolation=cv2.INTER_CUBIC).clip(0,1)*255).astype(np.uint8)); print(n)
