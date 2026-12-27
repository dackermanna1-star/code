"""Stage 5b: roof palette and a 100 m water-surface level grid. usage: stage_water.py WORK"""
import sys, os, glob, pickle, numpy as np
from scipy import ndimage
from scipy.cluster.vq import kmeans2
sys.path.insert(0, os.path.dirname(__file__)); from grid import *
WORK = sys.argv[1]; D = np.load(f'{WORK}/dem.npy')
m = ndimage.minimum_filter(D, 9); m = ndimage.gaussian_filter(m, 5)[::10, ::10] - .4        # local low ground = water line
np.save(f'{WORK}/wlev.npy', np.maximum(np.minimum(m, ndimage.minimum_filter(D, 5)[::10, ::10] - .2), -1.0).astype(np.float32)); print('water grid', m.shape)
C = []
for f in sorted(glob.glob(f'{WORK}/b/*/*.pkl'))[::9]: C += [b['col'] for b in pickle.load(open(f, 'rb')) if b['col']]
C = np.array(C, np.float32); rng = np.random.default_rng(1); C = C[rng.choice(len(C), min(60000, len(C)), False)]
p, l = kmeans2(C, 128, iter=25, minit='++', seed=3); o = np.argsort(p @ [.3, .59, .11]); np.save(f'{WORK}/palette.npy', p[o]); print('palette error', float(np.abs(C - p[l]).mean()))
