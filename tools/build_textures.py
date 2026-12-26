"""Packs scanned CC0 textures: neutral albedo (tinted per vertex) + normal.xy/roughness. usage: build_textures.py <src> <out>"""
import sys, numpy as np, concurrent.futures as cf
from PIL import Image
from scipy.ndimage import gaussian_filter
S, O = sys.argv[1:3]
L = "concrete_wall_006 concrete_floor_worn_001 concrete_slab_wall asphalt_02 brick_wall_10 worn_brick_wall damaged_plaster worn_plaster_wall rusty_metal_04 blue_metal_plate metal_plate worn_corrugated_iron long_white_tiles worn_planks concrete_debris rust_coarse_01 bark_brown_02 forest_leaves_02 rock_face_03 leafy_grass brown_mud_leaves_01 rocks_ground_02 marble_mosaic_tiles rough_linen".split()
SAT = dict(brick_wall_10=.55, worn_brick_wall=.45, damaged_plaster=.45, rusty_metal_04=.75, blue_metal_plate=0, worn_corrugated_iron=.6, worn_planks=.5, rust_coarse_01=.8, bark_brown_02=.5, forest_leaves_02=.8, leafy_grass=.8, brown_mud_leaves_01=.7, rock_face_03=.35)
def job(a):
    i, n = a; q = lambda t: np.asarray(Image.open(f'{S}/{n}_{t}.jpg').convert('RGB').resize((1024, 1024), 3), float) / 255
    d = q('diff') ** 2.2; r = q('rough')[..., 0]; o = q('ao')[..., 0]; N = q('nor')
    l = d @ np.array([.3, .59, .11]); low = gaussian_filter(l, 180, mode='wrap'); d = d * (l.mean() / low)[..., None] ** .7   # flatten large blotches
    m = d.mean((0, 1)); l = d @ np.array([.3, .59, .11]); s = SAT.get(n, .25); lm = l.mean()
    d = (l[..., None] * (1 - s) + d * s) / lm * .25; d *= (o ** .8)[..., None]                                           # linear mean .25 == neutral
    Image.fromarray(np.clip(np.sqrt(d) * 255, 0, 255).astype(np.uint8)).save(f'{O}/a{i}.webp', quality=80, method=4)
    Image.fromarray(np.clip(np.stack([N[..., 0], N[..., 1], r], -1) * 255, 0, 255).astype(np.uint8)).save(f'{O}/n{i}.jpg', quality=84, subsampling=0)
    return n
with cf.ProcessPoolExecutor(4) as ex: print(*ex.map(job, enumerate(L)))
