"""where a moving part rests in the bake (shared by the bake and the packer)"""
import numpy as np
from kit import rot
def pose(d):
    i = d["info"]; p = d["p"].copy(); a = i.get("angle", 0.)
    if i.get("slide"): return np.eye(3), p
    if i.get("slidey"): p[1] += i["open"]; return np.eye(3), p
    if i.get("axisx"): return rot((1, 0, 0), a), p
    return rot((0, 0, 1), a), p
