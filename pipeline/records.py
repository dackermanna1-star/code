"""Readers for the record files written by pipeline/extract (little-endian)."""
import struct
from collections import namedtuple
import numpy as np

Bldg = namedtuple('Bldg', 'mh z0 z1 cls usage detail fire storeys year name addr rings polys')
Surf = namedtuple('Surf', 'lod kind fn rings')
Frn = namedtuple('Frn', 'cls fn lod bx by cx cy z0 z1 yaw lu lv')


class R:
    def __init__(self, path):
        self.b = open(path, 'rb').read(); self.p = 0

    def u8(self):
        v = self.b[self.p]; self.p += 1; return v

    def un(self, f, n):
        v = struct.unpack_from('<' + f, self.b, self.p); self.p += n; return v

    def s(self):
        n = self.u8(); v = self.b[self.p:self.p + n].decode('utf8', 'ignore'); self.p += n; return v

    def ring(self):
        n, = self.un('H', 2)
        a = np.frombuffer(self.b, '<i4', n * 3, self.p).reshape(-1, 3) / 1000.0
        self.p += n * 12; return a


def bldg(path):
    r = R(path); N = len(r.b)
    while r.p < N:
        mh, z0, z1 = r.un('fff', 12)
        cls, us, det, fire, st, yr = r.un('6H', 12)
        name, addr = r.s(), r.s()
        rings = [r.ring() for _ in range(r.u8())]
        polys = []
        for _ in range(r.un('i', 4)[0]):
            k = chr(r.u8()); polys.append((k, [r.ring() for _ in range(r.u8())]))
        yield Bldg(mh, z0, z1, cls, us, det, fire, -1 if st == 65535 else st, yr, name, addr, rings, polys)


def surf(path):
    """tran / brid: yields (function, name, [Surf])"""
    r = R(path); N = len(r.b)
    while r.p < N:
        fn, = r.un('H', 2); name = r.s(); L = []
        for _ in range(r.un('i', 4)[0]):
            lod, k = r.u8(), chr(r.u8()); f, = r.un('H', 2)
            L.append(Surf(lod, k, f, [r.ring() for _ in range(r.u8())]))
        yield fn, name, L


def frn(path):
    r = R(path); N = len(r.b)
    while r.p < N:
        cls, fn = r.un('HH', 4); lod = r.u8()
        bx, by, cx, cy = r.un('4i', 16)
        yield Frn(cls, fn, lod, bx / 1e3, by / 1e3, cx / 1e3, cy / 1e3, *r.un('5f', 20))
