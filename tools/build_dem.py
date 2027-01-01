#!/usr/bin/env python3
"""Polar heightfield of the real landscape round Tell es-Sultan from AWS Terrain Tiles (terrarium). 1024 azimuths x 288 log radii, 150 m - 60 km.
Int16 decimetres relative to ground at the tower. Curvature/refraction applied. Dead Sea held at ~-385 m (early Holocene highstand estimates are above the modern -430 m)."""
import sys,math,numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
SRC,OUT=sys.argv[1],sys.argv[2];LAT,LON=31+52/60+15.5/3600,35+26/60+35.5/3600
def tile(z,r):
    n=2**z;fx=(LON+180)/360*n;fy=(1-math.asinh(math.tan(math.radians(LAT)))/math.pi)/2*n;X,Y=int(fx),int(fy);S=2*r+1;A=np.zeros((S*256,S*256),np.float32)
    for i in range(S):
        for j in range(S):
            a=np.asarray(Image.open(f'{SRC}/{z}_{X-r+i}_{Y-r+j}.png').convert('RGB')).astype(np.float32);A[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return A,(fx-(X-r))*256-.5,(fy-(Y-r))*256-.5,156543.03392*math.cos(math.radians(LAT))/n
NA,NR=1024,288;r=150*(60000/150)**(np.arange(NR)/(NR-1));a=np.arange(NA)/NA*2*np.pi;RR,AA=np.meshgrid(r,a,indexing='ij');x=RR*np.sin(AA);z=-RR*np.cos(AA);H=np.zeros_like(x)
for (A,cx,cy,res),R in [(tile(10,2),1e9),(tile(12,3),20000),(tile(14,3),5200)]:
    h=map_coordinates(A,[cy+z/res,cx+x/res],order=1,mode='nearest');w=np.clip((R-RR)/(R*.15),0,1);H=H*(1-w)+h*w
H=np.maximum(H,-385.);H-=RR**2/(2*6371000*7/6);np.round((H+213)*10).clip(-32767,32767).astype('<i2').tofile(f'{OUT}/dem.bin');print(H.min()+213,H.max()+213)
