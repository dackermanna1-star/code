#!/usr/bin/env python3
"""Pack surface scans and terrain rasters into what the page loads.  python pack_textures.py <raw> <out> <terrain_dir> <assets_dir>"""
import sys, os, gzip, json
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
RAW, OUT, TER, DST = map(os.path.abspath, sys.argv[1:5]); os.makedirs(DST, exist_ok=True)
GROUND = ['leafy_grass', 'forrest_ground_01', 'forest_leaves_04', 'rock_face_03', 'forest_ground_04', 'burned_ground_01', 'aerial_rocks_02', 'dark_rock']
BARK = ['jolcham_oak_bark_01', 'tree_bark_03', 'trident_maple_bark']
PROPS = ['rock_moss_set_01', 'rock_moss_set_02', 'boulder_01', 'tree_stump_01', 'dead_tree_trunk', 'dead_tree_trunk_02', 'dry_branches_medium_01', 'fern_02']


def surf(name, tag, i, N=1024):
    rd = lambda f, m: np.asarray(Image.open(f'{RAW}/tex/{name}/{f}.jpg').convert(m).resize((N, N), Image.LANCZOS), np.float32) / 255
    c = rd('Diffuse', 'RGB'); ao = rd('AO', 'L') if os.path.exists(f'{RAW}/tex/{name}/AO.jpg') else np.ones((N, N)); h = rd('Displacement', 'L'); n = rd('nor_gl', 'RGB')
    h = (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1)); lin = c ** 2.2 * (ao[..., None] * .75 + .25)
    # remove large-scale brightness drift so tiling does not show
    lum = lin.mean(-1); lo = gaussian_filter(lum, N / 7, mode='wrap'); lin *= ((lum.mean() / lo) ** .8)[..., None]
    Image.fromarray((np.clip(lin, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(f'{DST}/{tag}{i}_c.webp', quality=86, method=6)
    Image.fromarray((np.clip(np.stack([n[..., 0], n[..., 1], h], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{DST}/{tag}{i}_n.webp', quality=88, method=6)
    return name, (np.clip(lin, 0, 1)).mean((0, 1)).round(4).tolist()


def prop(name, i):
    import glob
    d = f'{RAW}/models/{name}/textures/'; f = {k: g[0] for k in ('diff', 'nor_gl', 'alpha', 'arm') if (g := glob.glob(d + f'*_{k}_*'))}
    c = Image.open(f['diff']); al = c.getchannel('A') if c.mode == 'RGBA' else Image.open(f['alpha']).convert('L') if 'alpha' in f else None
    c = c.convert('RGB').resize((1024, 1024), Image.LANCZOS)
    if al: c.putalpha(al.resize((1024, 1024), Image.LANCZOS))
    c.save(f'{DST}/prop{i}_c.webp', quality=84, method=6, exact=True); Image.open(f['nor_gl']).convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{DST}/prop{i}_n.webp', quality=86, method=6); return name, list(f), al is not None


def packh(a, lo, hi):
    q = np.clip((a - lo) / (hi - lo) * 65535 + .5, 0, 65535).astype(np.uint16); d = np.diff(q.astype(np.int32), axis=1, prepend=0); d[1:, 0] = np.diff(q[:, 0].astype(np.int32)); d = d.astype(np.uint16)
    z = ((d.astype(np.int16) << 1) ^ (d.astype(np.int16) >> 15)).astype(np.uint16); return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def sunvis(h, cell, sun, steps, ds):
    N = h.shape[0]; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); dx, dy, dz = sun; hl = np.hypot(dx, dz); vis = np.ones_like(h)
    for s in range(1, steps + 1):
        t = ds * s * (1 + s * .05); q = map_coordinates(h, [yy + dz / hl * t / cell, xx + dx / hl * t / cell], order=1, mode='nearest'); vis = np.minimum(vis, np.clip(1 - (q - (h + dy / hl * t)) / (t * .035 + 1), 0, 1))
    return vis


def terrain():
    import math
    az, el = math.radians(-105), math.radians(40); sun = (math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el)); info = {}
    rng = np.random.default_rng(4)
    def fb(N, L, oct_=5):
        r = np.zeros((N, N)); a = 1
        for o in range(oct_):
            k = max(2, int(N / L * 2 ** o)) + 3
            if k > N: break
            g = rng.normal(size=(k, k)); r += a * zoom(g, N / (k - 3) * 1.0, order=3)[:N, :N] if False else a * map_coordinates(g, np.mgrid[0:N, 0:N] * ((k - 3) / N) + 1, order=3); a *= .55
        return r / r.std()
    raw = b''
    for nm, N, cell in (('near', 2048, 2), ('mid', 1024, 32), ('far', 1024, 256)):
        h = np.fromfile(f'{TER}/{nm}.f32', np.float32).reshape(N, N); lo, hi = float(h.min()) - 1, float(h.max()) + 1
        # edges of eroded rasters keep an un-eroded rim: feather it
        b = packh(h, lo, hi); open(f'{DST}/h_{nm}.bin', 'wb').write(gzip.compress(b, 9)); info[nm] = dict(n=N, cell=cell, lo=lo, hi=hi)
        gy, gx = np.gradient(h, cell); sl = np.hypot(gx, gy); M = 1024
        if nm == 'near':
            mk = np.fromfile(f'{TER}/{nm}_mask.f32', np.float32).reshape(N, N); mead = np.clip(mk, 0, 1); rock = np.clip(-mk, 0, 1); rock = np.maximum(rock, np.clip((gaussian_filter(sl, 1) - 1.05) / .45, 0, 1))
            glade = fb(N, 150); fine = fb(N, 28, 4); hillg = np.clip((h - 150) / 200, 0, 1)
            forest = 1 - np.clip(mead * 1.35 - .1, 0, 1); forest *= 1 - np.clip(gaussian_filter(rock, 2.5) * 2.2, 0, 1); forest *= np.clip(1.35 + glade * .5 - hillg * .15, .0, 1); forest *= np.clip((1.75 - sl) / .5, 0, 1)
            forest = np.clip(forest + .12 * fine * (forest > .05) * (forest < .95), 0, 1); grass = np.clip(1 - forest * 1.25 - rock, 0, 1)
            vis = sunvis(h, cell, sun, 60, 5)
        else:
            glade = fb(N, 42); forest = np.clip(.95 + glade * .55 - np.clip((sl - .75) / .3, 0, 1), 0, 1); rock = np.clip((sl - .55) / .3 + (glade < -1.2) * .3, 0, 1); 
            if nm == 'far': rock = np.clip((h - 900) / 700 + (sl - .5) / .35, 0, 1); forest *= np.clip(1.5 - h / 1100, 0, 1)
            grass = np.clip(1 - forest - rock * .7, 0, 1); vis = sunvis(h, cell, sun, 40, cell * 1.2)
        m = np.stack([forest, grass, rock, vis], 0); 
        if N != M: m = m.reshape(4, M, N // M, M, N // M).mean((2, 4))
        q = (np.clip(m, 0, 1) * 255 + .5).astype(np.uint8); d = np.diff(q.astype(np.int16), axis=2, prepend=0).astype(np.uint8); open(f'{DST}/m_{nm}.bin', 'wb').write(gzip.compress(d.tobytes(), 9)); info[nm]['mask'] = M
        print(nm, 'forest %.2f grass %.2f rock %.3f sun %.2f' % tuple(m.reshape(4, -1).mean(1)), {f: os.path.getsize(f'{DST}/{f}') // 1024 for f in (f'h_{nm}.bin', f'm_{nm}.bin')}, 'KB', flush=True)
        if nm == 'near': Image.fromarray(q[:3].transpose(1, 2, 0)).save(f'{OUT}/mask_near.png')
    info['sun'] = sun; json.dump(info, open(f'{DST}/terrain.json', 'w'))


if __name__ == '__main__':
    what = sys.argv[5] if len(sys.argv) > 5 else 'all'
    if what in ('all', 'terrain'): terrain()
    if what in ('all', 'tex'):
        with ThreadPoolExecutor(4) as ex:
            r = list(ex.map(lambda a: surf(*a), [(n, 'ground', i) for i, n in enumerate(GROUND)] + [(n, 'bark', i) for i, n in enumerate(BARK)])); r += list(ex.map(lambda a: prop(*a), [(n, i) for i, n in enumerate(PROPS)]))
        for x in r: print(x)
    if what in ('all', 'atlas'):
        for k in ('leaves', 'under'):
            if os.path.exists(f'{OUT}/{k}_c.png'): Image.open(f'{OUT}/{k}_c.png').save(f'{DST}/{k}_c.webp', quality=86, method=6, exact=True); Image.open(f'{OUT}/{k}_n.png').save(f'{DST}/{k}_n.webp', quality=88, method=6)
        for f in ('trees.bin', 'trees.json', 'props.bin', 'props.json', 'under.json'):
            if os.path.exists(f'{OUT}/{f}'): open(f'{DST}/{f}', 'wb').write(open(f'{OUT}/{f}', 'rb').read())
