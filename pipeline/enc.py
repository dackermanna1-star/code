"""Compact binary encoding shared with web/src/tile.js: varint + zigzag, column oriented."""
import struct, zlib, numpy as np


def uvar(a):
    a = np.asarray(a, np.int64).ravel()
    if not len(a): return b''
    a = a.astype(np.uint64); nb = np.ones(len(a), int); t = a >> np.uint64(7)
    while t.any(): nb += t > 0; t >>= np.uint64(7)
    off = np.cumsum(nb) - nb; out = np.zeros(nb.sum(), np.uint8)
    for k in range(nb.max()):
        m = nb > k; b = ((a[m] >> np.uint64(7 * k)) & np.uint64(127)).astype(np.uint8); b |= ((nb[m] > k + 1) * 128).astype(np.uint8); out[off[m] + k] = b
    return out.tobytes()


def zz(a):
    a = np.asarray(a, np.int64); return (a << 1) ^ (a >> 63)


def svar(a): return uvar(zz(a))


class Tile:
    def __init__(self): self.s = []
    def add(self, i, data, n=0):
        if data: self.s.append((i, n, data))
    def pack(self):
        h = struct.pack('<I', len(self.s)) + b''.join(struct.pack('<III', i, n, len(d)) for i, n, d in self.s)
        c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); return c.compress(h + b''.join(d for *_, d in self.s)) + c.flush()
    def sizes(self): return {i: len(zlib.compress(d, 9)) for i, n, d in self.s}


def rings(L, ox, oy, q=10.):
    """polygons [ring, hole...] -> varints: nrings, (nv, dx, dy ...)..."""
    out = []; px = py = 0
    for P in L:
        out.append(len(P))
        for r in P:
            v = np.round((np.asarray(r) - (ox, oy)) * q).astype(np.int64); out.append(len(v)); d = np.diff(np.vstack([[px, py], v]), axis=0); out += zz(d).ravel().tolist(); px, py = v[-1]
    return uvar(out)
