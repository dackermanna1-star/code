"""Texture registry: painters register themselves by resource path."""
import sys
REG, SRC = {}, {}

class Anim:
    def __init__(s, frames, **meta):
        s.frames, s.meta = frames, meta

def put(name, fn):
    f = sys._getframe(1)
    while f.f_globals.get('__name__') == 'reg': f = f.f_back
    REG[name] = fn; SRC[name] = f.f_globals.get('__name__')

def tex(*names):
    def deco(fn):
        for n in names: put(n, fn)
        return fn
    return deco
