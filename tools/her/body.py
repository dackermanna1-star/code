"""Who she is: 24, about 1.66 m barefoot, slim but healthy, soft oval face."""
import numpy as np; from mh import *
MAC = dict(muscle=.56, weight=.40, prop=.80, height=.53, cup=.46, firm=.62)
FACE = {'head/head-oval': .55, 'head/head-age-decr': .10, 'head/head-fat-decr': .30, 'eyes/*-eye-scale-incr': .48, 'eyes/*-eye-height2-incr': .28, 'eyes/*-eye-corner2-up': .22, 'eyes/*-eye-bag-decr': .5, 'nose/nose-scale-horiz-decr': .35, 'nose/nose-point-width-decr': .35, 'nose/nose-point-up': .28, 'nose/nose-width2-decr': .25, 'nose/nose-volume-decr': .2, 'nose/nose-hump-decr': .3,
  'mouth/mouth-upperlip-volume-incr': .30, 'mouth/mouth-lowerlip-volume-incr': .32, 'mouth/mouth-scale-horiz-incr': .06, 'mouth/mouth-cupidsbow-incr': .25, 'mouth/mouth-angles-up': .34, 'chin/chin-width-decr': .45, 'chin/chin-prominent-incr': .12, 'cheek/*-cheek-bones-incr': .35, 'cheek/*-cheek-volume-decr': .10, 'forehead/forehead-temple-decr': .1, 'neck/neck-scale-horiz-decr': .15}
MORPH = {'blinkL': 'eyeBlinkLeft', 'blinkR': 'eyeBlinkRight', 'pucker': 'mouthPucker', 'open': 'jawOpen', 'smile': ('mouthSmileLeft', 'mouthSmileRight'), 'brow': 'browInnerUp', 'down': ('eyeLookDownLeft', 'eyeLookDownRight'), 'squint': ('eyeSquintLeft', 'eyeSquintRight')}
def make(): return shape(MAC, FACE)
if __name__ == '__main__':
    v = make(); r = room(v); b = r[:NB]; print('height', np.ptp(b[:, 2]), 'floor', b[:, 2].min()); o, B, W = rig(v)
    for n in ('eye.L', 'head', 'neck01', 'upperarm01.L', 'wrist.L', 'finger3-3.L', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'toe1-1.L', 'pelvis.L', 'root', 'spine01', 'spine05'): print(n, B[n]['parent'], np.round(B[n]['head'], 3), np.round(B[n]['tail'], 3))
    h = b[(b[:, 2] > 0)]; z0 = b[:, 2].min()
    for z in (.4, .6, .7, .76, .8, .85, .9): s = b[abs(b[:, 2] - z0 - z * np.ptp(b[:, 2])) < .012]; s = s[abs(s[:, 1]) < .22]; print(z, 'w', round(np.ptp(s[:, 1]), 3), 'd', round(np.ptp(s[:, 0]), 3))
