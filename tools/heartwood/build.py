"""Build the Heartwood resource pack.  python3 build.py [--jar client.jar] [--only glob] [--out dir]"""
import argparse, fnmatch, importlib, json, os, shutil, sys, zipfile
for v in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'): os.environ.setdefault(v, '1')     # workers already use every core
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
import core, reg

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
MODULES = [m for m in ('terrain', 'wood', 'masonry', 'minerals', 'fluids', 'plants', 'machines', 'items', 'gear', 'mobs', 'ui', 'repaint') if os.path.exists(os.path.join(HERE, m + '.py'))]

def bleed(a, dark=1.):
    """Extend edge colours into fully transparent texels so mipmaps and filtering never pull in black or white halos."""
    al = a[..., 3] > 0
    if al.all() or not al.any(): return a
    rgb = a[..., :3].astype(float); known = al.copy(); out = rgb.copy()
    for _ in range(max(a.shape[:2])):
        if known.all(): break
        acc = np.zeros_like(out); cnt = np.zeros(known.shape)
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k = np.roll(known, s, ax); acc += np.where(k[..., None], np.roll(out, s, ax), 0); cnt += k
        new = ~known & (cnt > 0); out[new] = acc[new] / cnt[new][:, None]; known |= new
    if dark != 1.: out[~al] *= dark
    b = a.copy(); b[~al, :3] = np.clip(out[~al], 0, 255); return b

def save(path, img, meta=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    a = core.u8(img)
    if '/textures/entity/' not in path: a = bleed(a, .55 if 'leaves' in path else 1.)      # entity glow layers blend additively: leave empty texels black
    im = Image.fromarray(a, 'RGBA')
    if (a[..., 3] == 255).all(): im = im.convert('RGB')
    im.save(path, optimize=True)
    if meta: json.dump(meta, open(path + '.mcmeta', 'w'), indent=2)

def job(args):
    name, out, vmeta = args
    r = reg.REG[name](); p = os.path.join(out, 'assets/minecraft/textures', name + '.png'); meta = {k: v for k, v in (vmeta or {}).items() if k != 'animation'}
    if isinstance(r, reg.Anim):
        meta['animation'] = r.meta; r = np.vstack(r.frames)
    save(p, r, meta or None); return name

def cutout_meta(name):
    """Mipmap policy per texture family (1.21.11 'mipmap_strategy')."""
    return None

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--jar', default=os.environ.get('MC_JAR')); ap.add_argument('--only'); ap.add_argument('--out', default=os.path.join(ROOT, 'pack', 'Heartwood'))
    a = ap.parse_args(); os.environ['MC_JAR'] = a.jar or ''
    for m in MODULES: importlib.import_module(m)
    import structure
    if not a.only and os.path.isdir(a.out): shutil.rmtree(a.out)
    names = [n for n in reg.REG if not a.only or fnmatch.fnmatch(n, a.only)]
    vm = structure.vanilla_meta(a.jar)
    with ProcessPoolExecutor(4) as ex:
        done = list(ex.map(job, [(n, a.out, vm.get(n) or vm.get(n.rstrip('0123456789').rstrip('_') if n[-1].isdigit() else n)) for n in names], chunksize=8))
    structure.write(a.out, a.jar)
    print(len(done), 'textures')
