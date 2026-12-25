"""Poly Haven CC0 textures -> two packed texture-array sheets (colour; normal.xy + roughness)."""
import requests, io, os, concurrent.futures as cf, numpy as np
from PIL import Image
CACHE = os.environ.get('PH', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'ph/raw')); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'tex')
# (id, tint) tint: 1 = neutral grey so geometry colours it, else mix factor
WALL = [('white_stucco', 1), ('exterior_wall_cladding_03', 1), ('brick_wall_001', 0), ('brick_wall_10', 0), ('roof_slates_02', 1), ('grey_roof_01', 1), ('concrete_floor_worn_001', 1), ('corrugated_iron_03', 1),
        ('japanese_cedar_planks', 0), ('tarred_gravel', 0), ('stacked_stone_wall', 0), ('wood_planks_grey', 1), ('yellow_brick', 0), ('concrete_slab_wall', 1), ('PROC_carpet', 0), ('laminate_floor_02', 0),
        ('large_grey_tiles', 0), ('terrazzo_tiles', 1), ('long_white_tiles', 0), ('box_profile_metal_sheet', 1), ('painted_plaster_wall', 1), ('PROC_cardboard', 0), ('rubber_tiles', 0), ('PROC_ceiling', 0)]
GROUND = [('asphalt_02', 0), ('asphalt_04', 0), ('brushed_concrete', 0), ('leafy_grass', 0), ('forest_ground_04', 0), ('forrest_ground_01', 0), ('gravel_floor_02', 0), ('brick_pavement_02', 0)]
def get(i, m):
    f = f'{CACHE}/{i}_{m}.jpg'
    if not os.path.exists(f):
        for v in {'diff': ('diff', 'diffuse', 'col', 'albedo'), 'nor_gl': ('nor_gl',), 'rough': ('rough',)}[m]:
            r = requests.get(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{i}/{i}_{v}_1k.jpg', timeout=60)
            if r.ok: open(f, 'wb').write(r.content); break
        else:
            j = requests.get(f'https://api.polyhaven.com/files/{i}', timeout=30).json(); k = {'diff': ('Diffuse', 'diff', 'col_1', 'coll1', 'col_01'), 'nor_gl': ('nor_gl',), 'rough': ('Rough', 'rough', 'arm')}[m]
            u = next(j[q]['1k']['jpg']['url'] for q in k if q in j); open(f, 'wb').write(requests.get(u, timeout=60).content)
    return Image.open(f).convert('RGB')
def proc(name, S):
    rng = np.random.default_rng(3); y, x = np.mgrid[0:S, 0:S]/S; n = rng.random((S, S)); from scipy.ndimage import gaussian_filter as G
    if 'carpet' in name:
        loop = G(n, 1, mode='wrap'); loop = (loop-loop.min())/np.ptp(loop); a = ((np.floor(x*8)+np.floor(y*16)*3) % 5 == 0); b = np.abs(((x*4+y*4) % 1)-.5) < .035
        c = np.array([66, 74, 84])[None, None]*(.72+.5*loop[..., None]); c = np.where(a[..., None], c*np.array([1.18, 1.16, 1.1]), c); c = np.where(b[..., None], c*np.array([1.5, 1.36, 1.0]), c); h = loop*2; r = np.full((S, S), .97)
    elif 'cardboard' in name:
        fib = G(n, (.6, 5), mode='wrap'); fib = (fib-fib.mean())/fib.std(); sp = G(rng.random((S, S)), 14, mode='wrap'); sp = (sp-sp.mean())/sp.std()
        c = np.array([178, 137, 92])[None, None]*(1+.03*fib[..., None]+.035*sp[..., None]); h = .25*np.sin(y*np.pi*2*64)+fib*.1; r = .86+.03*sp
    else:
        d = G(n, .8, mode='wrap'); pit = (G(rng.random((S, S)), 1.4, mode='wrap') > .565); e = np.minimum(np.minimum(x % .5, .5-x % .5), np.minimum(y % .5, .5-y % .5)) < .012
        c = np.full((S, S, 3), 226.)*(.97+.06*d[..., None]); c[pit] *= .8; c[e] = 200; h = pit*-1.5+e*-3.; r = np.full((S, S), .95)
    gy, gx = np.gradient(h); nx, ny = -gx*.8, gy*.8; return np.clip(c, 0, 255), np.clip(np.stack([nx*.5+.5, ny*.5+.5, r], -1)*255, 0, 255)
def layer(a):
    i, tint, S = a
    if i.startswith('PROC'): return proc(i, S)
    c = np.asarray(get(i, 'diff').resize((S, S), Image.LANCZOS)).astype(float); n = np.asarray(get(i, 'nor_gl').resize((S, S), Image.LANCZOS)).astype(float); r = np.asarray(get(i, 'rough').resize((S, S), Image.LANCZOS)).astype(float)
    r = r[..., 1] if r.ndim == 3 else r
    if tint: g = c@np.array([.3, .59, .11]); g = np.clip(205+(g-g.mean())*1.15, 0, 255); c = np.repeat(g[..., None], 3, -1)
    return c, np.dstack([n[..., 0], n[..., 1], r])
def pack(L, S, cols, name, qc, qn):
    with cf.ThreadPoolExecutor(8) as ex: R = list(ex.map(layer, [(i, t, S) for i, t in L]))
    rows = -(-len(L)//cols)
    for k, q, sfx in ((0, qc, 'c'), (1, qn, 'n')):
        im = np.zeros((rows*S, cols*S, 3), np.uint8)
        for j, l in enumerate(R): y, x = j//cols*S, j % cols*S; im[y:y+S, x:x+S] = l[k]
        f = f'{OUT}/{name}_{sfx}.webp'; Image.fromarray(im).save(f, quality=q, method=4); print(f, os.path.getsize(f)//1024, 'KB', im.shape)
    print([tuple(int(v) for v in l[0].mean((0, 1))) for l in R])
if __name__ == '__main__':
    pack(WALL, 512, 6, 'wall', 82, 84); pack(GROUND, 1024, 4, 'ground', 80, 82)
