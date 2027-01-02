"""MakeHuman hm08 base mesh loader (CC0 assets only: base.obj, *.target, default.mhskel, default_weights.mhw).

Returns bodies in metres, +Y up, facing +Z. Nothing here comes from the AGPL program code: the file formats are
plain text/JSON and are parsed directly.
"""
import os, json, functools
import numpy as np

MH = os.environ.get('MH_DATA', '/tmp/claude-0/s/130987482949/scratchpad/people/repo/makehuman/data')


@functools.lru_cache(None)
def base():
    v, vt, faces, fuv, fgrp = [], [], [], [], []
    groups, g = [], None
    for line in open(f'{MH}/3dobjs/base.obj'):
        p = line.split()
        if not p: continue
        if p[0] == 'v': v.append([float(a) for a in p[1:4]])
        elif p[0] == 'vt': vt.append([float(a) for a in p[1:3]])
        elif p[0] == 'g': g = p[1]; groups.append(g)
        elif p[0] == 'f':
            c = [q.split('/') for q in p[1:]]
            vi = [int(q[0]) - 1 for q in c]; ti = [int(q[1]) - 1 for q in c]
            if len(vi) == 3: vi.append(vi[2]); ti.append(ti[2])
            faces.append(vi); fuv.append(ti); fgrp.append(g)
    return dict(v=np.array(v), vt=np.array(vt), f=np.array(faces), ft=np.array(fuv), g=np.array(fgrp))


@functools.lru_cache(None)
def target(name):
    idx, d = [], []
    path = f'{MH}/targets/{name}.target'
    for line in open(path):
        if line.startswith('#') or not line.strip(): continue
        p = line.split(); idx.append(int(p[0])); d.append([float(a) for a in p[1:4]])
    return np.array(idx, int), np.array(d, float).reshape(-1, 3)


def _tri(x, names):
    """piecewise-linear weights over three named stops at 0, .5, 1"""
    if x < .5: return {names[0]: 1 - 2 * x, names[1]: 2 * x}
    return {names[1]: 2 - 2 * x, names[2]: 2 * x - 1}


def morph(sex='male', age=30, muscle=.5, weight=.5, height=.5, african=0., asian=0., caucasian=1.,
          cup=.5, firm=.5, proportions=.5, extra=None):
    """Macro morph. age in years (adults only: 20-90); other macros 0..1. extra: {target path: weight}."""
    assert age >= 20, 'adults only'
    b = base(); v = b['v'].copy()
    def add(name, w):
        if abs(w) < 1e-4: return
        i, d = target(name); v[i] += w * d
    old = np.clip((age - 25) / 65, 0, 1)
    ages = {'young': 1 - old, 'old': old}
    s = african + asian + caucasian
    for a, wa in ages.items():
        for e, we in (('african', african / s), ('asian', asian / s), ('caucasian', caucasian / s)):
            add(f'macrodetails/{e}-{sex}-{a}', wa * we)
        for m, wm in _tri(muscle, ['minmuscle', 'averagemuscle', 'maxmuscle']).items():
            for q, wq in _tri(weight, ['minweight', 'averageweight', 'maxweight']).items():
                w = wa * wm * wq
                add(f'macrodetails/universal-{sex}-{a}-{m}-{q}', w)
                if height != .5:
                    hn = 'maxheight' if height > .5 else 'minheight'
                    add(f'macrodetails/height/{sex}-{a}-{m}-{q}-{hn}', w * abs(height - .5) * 2)
                if proportions != .5:
                    pn = 'idealproportions' if proportions > .5 else 'uncommonproportions'
                    add(f'macrodetails/proportions/{sex}-{a}-{m}-{q}-{pn}', w * abs(proportions - .5) * 2)
                if sex == 'female':
                    for c, wc in _tri(cup, ['mincup', 'averagecup', 'maxcup']).items():
                        for r, wr in _tri(firm, ['minfirmness', 'averagefirmness', 'maxfirmness']).items():
                            if c == 'averagecup' and r == 'averagefirmness': continue
                            if w * wc * wr > 1e-4: add(f'breast/female-{a}-{m}-{q}-{c}-{r}', w * wc * wr)
    for k, w in (extra or {}).items():
        if k.startswith('*'):                      # '*eyes/%s-eye-...' -> both sides
            for side in 'lr': add(k[1:].replace('%s', side), w)
        else: add(k, w)
    return v


@functools.lru_cache(None)
def skel():
    d = json.load(open(f'{MH}/rigs/default.mhskel')); w = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
    return d, w


def joints(v):
    d, _ = skel()
    return {k: v[np.array(i)].mean(0) for k, i in d['joints'].items()}


def body_faces():
    b = base(); return np.nonzero(b['g'] == 'body')[0]


def group_faces(*names):
    b = base(); return np.nonzero(np.isin(b['g'], names))[0]
