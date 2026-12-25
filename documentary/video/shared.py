"""Timings used by both picture and sound."""
RADIO = [(0.0, .34), (.55, .16), (.95, .52), (1.8, .2), (2.35, .2), (2.8, .7), (3.9, .3), (4.45, .18), (4.9, .46), (5.8, .22), (6.3, .6), (7.4, .25), (7.9, .5), (8.8, .2), (9.3, .3)]
PULSAR, PEN_LEAD = 1.337, 1.2       # period of PSR B1919+21, and the first tick after its shot starts
def pulse_amp(k):
    import numpy as np; return np.random.default_rng(19).choice([.32, .55, .8, 1.0, .25, .68], 400)[np.clip(k + 20, 0, 399).astype(int)]
