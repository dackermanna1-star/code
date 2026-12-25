"""Moments that picture and sound must agree on."""
import numpy as np
N_FULL, POW = 30000, 1.6
def electron_count(t, f):
    """How many electrons have landed. f = (first, second, third, moment the pattern is plain)."""
    if t < f[2]: return sum(t >= x for x in f[:3])
    u = (t - f[2]) / (f[3] - f[2]); return int(3 * np.exp(np.log(N_FULL / 3) * min(u, 1) ** POW) * (1 + max(u - 1, 0) * .5))
def electron_times(f, n):
    return np.array([*f[:3], *(f[2] + (f[3] - f[2]) * (np.log(np.arange(4, n + 1) / 3) / np.log(N_FULL / 3)) ** (1 / POW))])[:n]
