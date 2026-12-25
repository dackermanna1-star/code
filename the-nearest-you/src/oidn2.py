"""Minimal ctypes binding to the OpenImageDenoise 2.x library that ships inside bpy."""
import ctypes as C, numpy as np, glob, os
_p = glob.glob('/usr/local/lib/python3*/dist-packages/bpy/lib/libOpenImageDenoise.so.2')[0]
for d in ('libtbb.so*', 'libOpenImageDenoise_core.so*'):
    for f in glob.glob(os.path.join(os.path.dirname(_p), d)):
        try: C.CDLL(f, mode=C.RTLD_GLOBAL)
        except OSError: pass
L = C.CDLL(_p)
V, S = C.c_void_p, C.c_size_t
for n, r, a in [('oidnNewDevice', V, [C.c_int]), ('oidnCommitDevice', None, [V]), ('oidnNewFilter', V, [V, C.c_char_p]),
                ('oidnSetSharedFilterImage', None, [V, C.c_char_p, V, C.c_int, S, S, S, S, S]),
                ('oidnSetFilterBool', None, [V, C.c_char_p, C.c_bool]), ('oidnCommitFilter', None, [V]),
                ('oidnExecuteFilter', None, [V]), ('oidnReleaseFilter', None, [V]),
                ('oidnGetDeviceError', C.c_int, [V, C.POINTER(C.c_char_p)])]:
    f = getattr(L, n); f.restype = r; f.argtypes = a
_dev = L.oidnNewDevice(1); L.oidnCommitDevice(_dev)

def denoise(color, albedo=None, normal=None, hdr=True, clean_aux=False):
    h, w = color.shape[:2]; c = np.ascontiguousarray(color, np.float32); o = np.empty_like(c)
    f = L.oidnNewFilter(_dev, b'RT'); keep = [c, o]
    def img(n, a): L.oidnSetSharedFilterImage(f, n, a.ctypes.data, 3, w, h, 0, 0, 0)
    img(b'color', c); img(b'output', o)
    if albedo is not None:
        a = np.ascontiguousarray(albedo, np.float32); keep.append(a); img(b'albedo', a)
        if normal is not None:
            n = np.ascontiguousarray(normal, np.float32); keep.append(n); img(b'normal', n)
    L.oidnSetFilterBool(f, b'hdr', hdr); L.oidnSetFilterBool(f, b'cleanAux', clean_aux)
    L.oidnCommitFilter(f); L.oidnExecuteFilter(f)
    e = C.c_char_p(); 
    if L.oidnGetDeviceError(_dev, C.byref(e)): raise RuntimeError(e.value)
    L.oidnReleaseFilter(f); return o
