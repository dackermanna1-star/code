"""Intel Open Image Denoise for a linear RGB float picture."""
import numpy as np, glob, os, ctypes, sys
def run(img):
    for p in glob.glob(os.path.join(sys.prefix, 'lib', 'libtbb.so.12')): ctypes.CDLL(p, mode=ctypes.RTLD_GLOBAL)
    import oidn
    a = np.ascontiguousarray(img.astype('f4')); out = np.zeros_like(a); d = oidn.NewDevice(); oidn.CommitDevice(d); f = oidn.NewFilter(d, 'RTLightmap'); oidn.SetSharedFilterImage(f, 'color', a, oidn.FORMAT_FLOAT3, a.shape[1], a.shape[0]); oidn.SetSharedFilterImage(f, 'output', out, oidn.FORMAT_FLOAT3, a.shape[1], a.shape[0]); oidn.CommitFilter(f); oidn.ExecuteFilter(f); e = oidn.GetDeviceError(d); oidn.ReleaseFilter(f); oidn.ReleaseDevice(d)
    if not np.isfinite(out).all() or abs(out.mean() - a.mean()) > 0.2 * abs(a.mean()) + 1e-3: raise RuntimeError(f'bad result {out.mean()} {a.mean()} {e}')
    return out
if __name__ == '__main__': x = np.random.default_rng(1).gamma(2, .5, (256, 256, 3)); y = run(x); print(x.std(), y.std(), y.mean())
