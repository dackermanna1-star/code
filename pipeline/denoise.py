"""Open Image Denoise (lightmap filter) through ctypes."""
import ctypes as C, os, numpy as np
D = os.environ.get('OIDN', '/tmp/claude-0/s/219663119348/scratchpad/oidn/oidn/lib.linux.x64/'); _l = None


def lib():
    global _l
    if _l is None:
        C.CDLL(D + 'libtbb.so.12', C.RTLD_GLOBAL); l = C.CDLL(D + 'libOpenImageDenoise.so'); v = C.c_void_p
        for n, r, a in (('oidnNewDevice', v, [C.c_int]), ('oidnCommitDevice', None, [v]), ('oidnNewFilter', v, [v, C.c_char_p]), ('oidnSetSharedFilterImage', None, [v, C.c_char_p, v, C.c_int, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t]), ('oidnSetFilter1b', None, [v, C.c_char_p, C.c_bool]), ('oidnCommitFilter', None, [v]), ('oidnExecuteFilter', None, [v]), ('oidnReleaseFilter', None, [v]), ('oidnGetDeviceError', C.c_int, [v, C.POINTER(C.c_char_p)])): f = getattr(l, n); f.restype = r; f.argtypes = a
        d = l.oidnNewDevice(0); l.oidnCommitDevice(d); _l = (l, d)
    return _l


def denoise(img):
    """img: (h, w) or (h, w, 3) linear float."""
    l, d = lib(); g = img.ndim == 2; a = np.ascontiguousarray(np.repeat(img[..., None], 3, 2) if g else img, np.float32); o = np.zeros_like(a); h, w = a.shape[:2]; f = l.oidnNewFilter(d, b'RTLightmap')
    for n, b in ((b'color', a), (b'output', o)): l.oidnSetSharedFilterImage(f, n, b.ctypes.data, 3, w, h, 0, 0, 0)
    l.oidnCommitFilter(f); l.oidnExecuteFilter(f); e = C.c_char_p(); c = l.oidnGetDeviceError(d, C.byref(e))
    if c: raise RuntimeError(e.value)
    l.oidnReleaseFilter(f); return o.mean(2) if g else o
