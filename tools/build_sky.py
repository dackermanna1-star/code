"""HDRI -> runtime sky: sun removed and measured, upper hemisphere stored as gamma-encoded WebP.  build_sky.py <cache> <work>"""
import sys, json, os, math, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CACHE, W = sys.argv[1], sys.argv[2]
#  out: (hdri, target zenith-ish mean, sun irradiance (peak channel) as multiple of sky mean, encode range, width)
SK = dict(house=('kloofendal_48d_partly_cloudy_puresky', 1.0, 15, 6, 4096), beach=('syferfontein_18d_clear_puresky', 1.0, 15, 6, 4096), snow=('snow_field_2_puresky', 1.0, 8, 6, 4096), garden=('kloofendal_43d_clear_puresky', 1.0, 15, 6, 4096), desert=('qwantani_dusk_2_puresky', 1.0, 4, 6, 4096), city=('kloppenheim_06_puresky', 1.0, 8, 6, 4096), inverted=('belfast_sunset_puresky', 1.0, 5, 6, 4096), forest=('kloofendal_misty_morning_puresky', 1.0, 10, 6, 2048))
def read_hdr(p):
    d = open(p, 'rb').read(); i = d.index(b'\n\n') + 2; j = d.index(b'\n', i); t = d[i:j].split(); h, w = int(t[1]), int(t[3]); b = np.frombuffer(d, 'u1', offset=j + 1); out = np.empty((h, w, 4), 'u1'); k = 0; B = b.tobytes()
    for y in range(h):
        k += 4
        for c in range(4):
            x = 0; row = out[y, :, c]
            while x < w:
                n = B[k]; k += 1
                if n > 128: n -= 128; row[x:x + n] = B[k]; k += 1
                else: row[x:x + n] = b[k:k + n]; k += n
                x += n
    e = out[..., 3].astype('i4'); return out[..., :3] * np.where(e > 0, np.ldexp(1.0, e - 136), 0)[..., None].astype('f4')
def one(kv):
    name, (src, mean, sunx, rng, width) = kv; im = read_hdr(f'{CACHE}/hdris/{src}.hdr').astype('f4'); h, w = im.shape[:2]; lum = im @ np.array([.2126, .7152, .0722], 'f4'); th = (np.arange(h) + .5) / h * math.pi; sa = np.sin(th)[:, None] * (math.pi / h) * (2 * math.pi / w)
    y, x = np.unravel_index(np.argmax(np.where(np.arange(h)[:, None] < h * .53, lum, 0)), lum.shape); m = np.zeros_like(lum, bool); r = int(w * .012); yy, xx = np.ogrid[:h, :w]; dx = (xx - x + w // 2) % w - w // 2; disc = (yy - y) ** 2 + (dx * math.sin(th[y])) ** 2; core = disc < (w * .004) ** 2
    e = (im * sa[..., None])[core].sum(0); sc = im[max(0, y - 6):y + 7, max(0, x - 6):x + 7].reshape(-1, 3).mean(0); col = sc / sc.max(); up = slice(0, h // 2); SA = np.broadcast_to(sa, lum.shape)[up].sum()
    lim = np.percentile(lum[(disc < (w * .05) ** 2) & (disc > (w * .012) ** 2)], 70); im = im * np.minimum(1, np.maximum(lim, np.percentile(lum[up], 99.5)) * 1.6 / np.maximum(lum, 1e-6))[..., None]; im *= mean / ((im @ np.array([.2126, .7152, .0722], 'f4') * sa)[up].sum() / SA)
    ph = (x + .5) / w * 2 * math.pi; # three.js equirect: u = atan2(z,x)/2pi+.5
    a = ph - math.pi; d = [math.sin(th[y]) * math.cos(a), math.cos(th[y]), math.sin(th[y]) * math.sin(a)]; sun = (col * sunx).tolist()
    enc = np.clip(im[:h // 2 + h // 32] / rng, 0, 1) ** .5; a8 = np.clip(enc * 255 + np.random.RandomState(1).rand(*enc.shape) * .9, 0, 255).astype('u1'); I = Image.fromarray(a8); 
    if width != w: I = I.resize((width, round(I.height * width / w)), Image.LANCZOS)
    os.makedirs(ROOT + '/assets/sky', exist_ok=True); I.save(f'{ROOT}/assets/sky/{name}.webp', quality=93, method=4); hz = im[int(h * .485):int(h * .5)].mean((0, 1)); near = im[int(h * .47):int(h * .5), max(0, x - w // 24):x + w // 24].mean((0, 1))
    J = dict(sun_dir=[round(v, 4) for v in d], sun_e=[round(v, 3) for v in sun], range=rng, vmax=round((h // 2 + h // 32) / h, 5), horizon=[round(float(v), 3) for v in hz], glow=[round(float(v), 3) for v in near], mean=[round(float(v), 3) for v in (im[up] * sa[up][..., None]).sum((0, 1)) / np.broadcast_to(sa, lum.shape)[up].sum()]); json.dump(J, open(f'{ROOT}/assets/sky/{name}.json', 'w'))
    if name == 'house': q = im[::4, ::4].copy(); q[len(q) // 2:] = np.array([.10, .115, .06]); np.save(W + '/sky_house.npy', q.astype('f4'))
    return name, J
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: [print(*r) for r in ex.map(one, SK.items())]
