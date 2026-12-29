"""Check a built pack against the vanilla jar:  python3 validate.py PACK_DIR --jar client.jar [--report out.md]"""
import argparse, collections, io, json, os, re, sys, zipfile
import numpy as np
from PIL import Image

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('pack'); ap.add_argument('--jar', default=os.environ.get('MC_JAR')); ap.add_argument('--report'); a = ap.parse_args()
    z = zipfile.ZipFile(a.jar); T = 'assets/minecraft/textures/'; van = {n[len(T):-4] for n in z.namelist() if n.startswith(T) and n.endswith('.png')}; jar = set(z.namelist())
    root = os.path.join(a.pack, T); files = {}; err, warn = [], []
    for d, _, fs in os.walk(a.pack):
        for f in fs:
            p = os.path.join(d, f); rel = os.path.relpath(p, a.pack).replace(os.sep, '/')
            if not re.fullmatch(r'[a-z0-9/._-]+', rel): err.append(f'illegal path {rel}')
            if f.endswith(('.json', '.mcmeta')):
                try: json.load(open(p))
                except Exception as e: err.append(f'bad json {rel}: {e}')
            if rel.startswith(T) and f.endswith('.png'): files[rel[len(T):-4]] = p
    scale = collections.Counter(); kb = 0
    for n, p in sorted(files.items()):
        im = Image.open(p); im.load(); w, h = im.size; kb += w * h * 4 / 1024
        mp = p + '.mcmeta'; m = json.load(open(mp)) if os.path.exists(mp) else {}; an = m.get('animation')
        if n not in van: continue                                    # extra variants, referenced by blockstates below
        v = Image.open(io.BytesIO(z.read(T + n + '.png'))); vw, vh = v.size; vmn = T + n + '.png.mcmeta'; vm = json.loads(z.read(vmn)) if vmn in jar else {}; va = vm.get('animation')
        if bool(an) != bool(va) and (va or n.startswith('entity/')): err.append(f'{n}: animation {"lost" if va else "added"}')
        if an:
            fw = an.get('width', min(w, h)); fh = an.get('height', min(w, h))
            if w % fw or h % fh: err.append(f'{n}: {w}x{h} is not whole frames of {fw}x{fh}')
            bad = [f for f in an.get('frames', []) if (f if isinstance(f, int) else f['index']) >= (w // fw) * (h // fh)]
            if bad: err.append(f'{n}: frame index out of range {bad[:3]}')
        elif not va and w * vh != h * vw: err.append(f'{n}: aspect {w}x{h} vs vanilla {vw}x{vh}')
        scale[w / vw] += 1
        for k in set(vm) - {'animation'}:
            if k not in m: err.append(f'{n}: lost "{k}" metadata')
        A = np.asarray(im.convert('RGBA'))[..., 3]; B = np.asarray(v.convert('RGBA'))[..., 3]
        if (A < 255).any() != (B < 255).any(): (err if (A < 255).any() else warn).append(f'{n}: transparency {"added" if (A < 255).any() else "removed"}')
        elif ((A > 0) & (A < 255)).any() and not ((B > 0) & (B < 255)).any() and n.startswith('block/'): warn.append(f'{n}: soft alpha on a cutout texture')
    M = 'assets/minecraft/'                                       # every model and texture reference must resolve
    refs = 0; strip = lambda s: s.split(':')[-1]
    def walk(o, k=None):
        if isinstance(o, dict):
            for q, v in o.items(): yield from walk(v, q)
        elif isinstance(o, list):
            for v in o: yield from walk(v, k)
        elif isinstance(o, str): yield k, o
    for sub in ('blockstates', 'models', 'items'):
        for d, _, fs in os.walk(os.path.join(a.pack, M, sub)):
            for f in fs:
                o = json.load(open(os.path.join(d, f)))
                for k, v in walk(o.get('textures', {}) if sub == 'models' else o):
                    if v.startswith('#'): continue
                    if sub == 'models' and strip(v) not in van and strip(v) not in files: err.append(f'{f}: missing texture {v}')
                    if sub != 'models' and k == 'model' and M + 'models/' + strip(v) + '.json' not in jar and not os.path.exists(os.path.join(a.pack, M, 'models', strip(v) + '.json')): err.append(f'{f}: missing model {v}')
                    refs += 1
                if sub == 'models' and 'parent' in o and M + 'models/' + strip(o['parent']) + '.json' not in jar and not os.path.exists(os.path.join(a.pack, M, 'models', strip(o['parent']) + '.json')): err.append(f'{f}: missing parent {o["parent"]}')
    cov = collections.Counter(n.split('/')[0] for n in files if n in van); tot = collections.Counter(n.split('/')[0] for n in van)
    out = ['# Validation report', '', '| Folder | In pack | Vanilla | Coverage |', '|---|---|---|---|'] + [f'| {k} | {cov[k]} | {tot[k]} | {100 * cov[k] / tot[k]:.0f}% |' for k in sorted(tot, key=lambda k: -tot[k])]
    out += [f'| **all** | **{sum(cov.values())}** | **{sum(tot.values())}** | **{100 * sum(cov.values()) / sum(tot.values()):.0f}%** |', '', f'- Extra variant textures: {len(files) - sum(cov.values())}', f'- Model/texture references checked: {refs}', f'- Decoded size: {kb / 1024:.0f} MB before mipmaps', f'- Scale relative to vanilla: {dict(scale)}', f'- Errors: {len(err)}', f'- Warnings: {len(warn)}', '']
    out += ['Folders below 100% fall back to the vanilla texture in game; nothing shows as missing.', ''] + [f'- ERROR {e}' for e in err] + [f'- warning {e}' for e in warn]
    s = '\n'.join(out) + '\n'; print(s)
    if a.report: open(a.report, 'w').write(s)
    sys.exit(bool(err))
main()
