"""Stitch terrarium elevation tiles -> 8 m height grid."""
import numpy as np, glob, os, math
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from geo import *
Z = 14; X0, Y0 = 2620, 5715; NX, NY = 7, 12
D = np.zeros((NY*256, NX*256), np.float32)
for f in glob.glob(RAW + '/elev/*.png'):
    x, y = map(int, os.path.basename(f)[:-4].split('_'))
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    D[(y-Y0)*256:(y-Y0+1)*256, (x-X0)*256:(x-X0+1)*256] = a[..., 0]*256 + a[..., 1] + a[..., 2]/256 - 32768
xs = np.arange(-HX, HX+1, 8.); zs = np.arange(-HZ, HZ+1, 8.)
lon = LON0 + xs/MX; lat = LAT0 - zs/MZ
n = 2**Z
px = ((lon+180)/360*n - X0)*256 - .5
r = np.radians(lat); py = ((1 - np.arcsinh(np.tan(r))/math.pi)/2*n - Y0)*256 - .5
P, Q = np.meshgrid(py, px, indexing='ij')
H = map_coordinates(D, [P, Q], order=1)
np.save(RAW + '/dem8.npy', H.astype(np.float32)); print(H.shape, H.min(), H.max())
