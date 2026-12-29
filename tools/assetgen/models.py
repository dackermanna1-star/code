"""Block model DSL and JSON emitters."""
import json
import os
import re
import shutil

import numpy as np

from texlib import rng

MOD = 'hearthwild'
ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '../../src/main/resources'))
ASSETS = f'{ROOT}/assets/{MOD}'
DATA = f'{ROOT}/data/{MOD}'
VANILLA_JAR = os.environ.get('MC_ASSETS', '')
written = set()


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(obj, f, separators=(',', ':'))
    written.add(path)


def tex_id(t):
    return t if ':' in t else f'{MOD}:block/{t}'


def num(v):
    v = round(float(v), 3)
    return int(v) if v == int(v) else v


class Model:
    """A list of boxes and planes in sixteenths. The front of an object faces north (low z)."""

    def __init__(self, particle=None, ao=True):
        self.el = []
        self.tex = {}
        self.particle = particle
        self.ao = ao
        self.boxes = []

    def key(self, t):
        t = tex_id(t)
        for k, v in self.tex.items():
            if v == t:
                return k
        k = f't{len(self.tex)}'
        self.tex[k] = t
        return k

    def box(self, x0, y0, z0, x1, y1, z1, tex, faces=None, skip='', rot=None, fit='', shape=True, tint=None, light=0, shade=True):
        """tex: one texture or {face letter: texture}. fit: faces whose texture is stretched to the whole tile."""
        letters = {'n': 'north', 's': 'south', 'e': 'east', 'w': 'west', 'u': 'up', 'd': 'down'}
        w, h, d = x1 - x0, y1 - y0, z1 - z0

        def span(a, b, flip=False):
            size = min(b - a, 16)
            lo = a % 16 if a % 16 + size <= 16 else 16 - size
            if flip:
                lo = 16 - lo - size
            return lo, lo + size

        out = {}
        for k, name in letters.items():
            if k in skip or (faces and k not in faces):
                continue
            t = tex.get(k, tex.get('*')) if isinstance(tex, dict) else tex
            if t is None:
                continue
            if k in 'ns':
                u, v = span(x0, x1, k == 'n'), span(y0, y1, True)
                flat, edge = w * h, (z0 <= 0 if k == 'n' else z1 >= 16)
            elif k in 'ew':
                u, v = span(z0, z1, k == 'e'), span(y0, y1, True)
                flat, edge = d * h, (x0 <= 0 if k == 'w' else x1 >= 16)
            else:
                u, v = span(x0, x1), span(z0, z1, k == 'd')
                flat, edge = w * d, (y0 <= 0 if k == 'd' else y1 >= 16)
            if flat <= 0:
                continue
            if k in fit:
                u, v = (0, 16), (0, 16)
            f = {'texture': '#' + self.key(t), 'uv': [num(u[0]), num(v[0]), num(u[1]), num(v[1])]}
            if edge and not rot and min(x0, y0, z0) >= 0 and max(x1, y1, z1) <= 16:
                f['cullface'] = name
            if tint is not None:
                f['tintindex'] = tint
            out[name] = f
        e = {'from': [num(x0), num(y0), num(z0)], 'to': [num(x1), num(y1), num(z1)], 'faces': out}
        if rot:
            e['rotation'] = self.rotation(rot)
        if light:
            e['light_emission'] = light
        if not shade:
            e['shade'] = False
        self.el.append(e)
        if shape:
            self.boxes.append([x0, y0, z0, x1, y1, z1])
        return self

    @staticmethod
    def rotation(rot):
        origin, x, y, z = rot
        return {'origin': [num(v) for v in origin], 'x': num(x), 'y': num(y), 'z': num(z)}

    def plane(self, x0, y0, x1, y1, tex, z=8, rot=None, tint=None, uv=(0, 0, 16, 16), light=0, shade=False, front='s'):
        """A double-sided vertical card. Seen from the front side the texture reads the right way round."""
        k = '#' + self.key(tex)
        a, b, c, d = uv if front == 's' else (uv[2], uv[1], uv[0], uv[3])
        f = {'north': {'texture': k, 'uv': [c, b, a, d]}, 'south': {'texture': k, 'uv': [a, b, c, d]}}
        for q in f.values():
            if tint is not None:
                q['tintindex'] = tint
        e = {'from': [num(x0), num(y0), num(z)], 'to': [num(x1), num(y1), num(z)], 'faces': f, 'shade': shade}
        if rot:
            e['rotation'] = self.rotation(rot)
        if light:
            e['light_emission'] = light
        self.el.append(e)
        return self

    def ground(self, tex, y=0.25, x0=0, z0=0, x1=16, z1=16, rot=None, tint=None, both=False):
        """A horizontal card, e.g. fallen leaves."""
        k = '#' + self.key(tex)
        f = {'up': {'texture': k, 'uv': [0, 0, 16, 16]}}
        if both:
            f['down'] = {'texture': k, 'uv': [0, 16, 16, 0]}
        if tint is not None:
            for q in f.values():
                q['tintindex'] = tint
        e = {'from': [num(x0), num(y), num(z0)], 'to': [num(x1), num(y), num(z1)], 'faces': f, 'shade': False}
        if rot:
            e['rotation'] = self.rotation(rot)
        self.el.append(e)
        return self

    def json(self):
        t = dict(self.tex)
        t['particle'] = tex_id(self.particle) if self.particle else next(iter(self.tex.values()))
        out = {'textures': t, 'elements': self.el}
        if not self.ao:
            out['ambientocclusion'] = False
        out['parent'] = 'minecraft:block/block'
        return out

    def shape(self, detailed=5):
        b = self.boxes
        if not b:
            return [[2, 0, 2, 14, 14, 14]]
        clip = lambda q: [num(max(0, min(16, v))) if i not in (1, 4) else num(max(0, min(24, v))) for i, v in enumerate(q)]
        if len(b) <= detailed:
            out = [clip(q) for q in b]
        else:
            a = np.array(b, float)
            out = [clip(list(a[:, :3].min(0)) + list(a[:, 3:].max(0)))]
        out = [q for q in out if q[3] - q[0] > 0.05 and q[4] - q[1] > 0.05 and q[5] - q[2] > 0.05]
        return out or [[2, 0, 2, 14, 14, 14]]


def model(name, m):
    dump(f'{ASSETS}/models/block/{name}.json', m.json() if isinstance(m, Model) else m)
    return f'{MOD}:block/{name}'


def parent_model(name, parent, **tex):
    return model(name, {'parent': parent if ':' in parent else f'minecraft:block/{parent}', 'textures': {k: tex_id(v) for k, v in tex.items()}})


def state(name, obj):
    dump(f'{ASSETS}/blockstates/{name}.json', obj)


def item(name, ref=None, tint=None):
    m = {'type': 'minecraft:model', 'model': ref or f'{MOD}:block/{name}'}
    if tint is not None:
        m['tints'] = [{'type': 'minecraft:constant', 'value': tint - (1 << 24) if tint < (1 << 24) else tint}]
    dump(f'{ASSETS}/items/{name}.json', {'model': m})


def flat_item(name, texture, tint=None):
    dump(f'{ASSETS}/models/item/{name}.json', {'parent': 'minecraft:item/generated', 'textures': {'layer0': tex_id(texture)}})
    item(name, f'{MOD}:item/{name}', tint)


def vanilla_state(src, name, repl):
    """Re-uses a vanilla blockstate layout with other models."""
    with open(f'{VANILLA_JAR}/assets/minecraft/blockstates/{src}.json') as f:
        s = f.read()
    for a, b in repl:
        s = s.replace(f'"minecraft:block/{a}"', f'"{b}"')
    left = re.findall(r'"minecraft:block/[^"]+"', s)
    assert not left, (src, name, left)
    state(name, json.loads(s))


FACINGS = {'north': 0, 'east': 90, 'south': 180, 'west': 270}


def facing_state(name, ref, prop='facing', extra=None):
    """Four horizontal rotations; extra maps additional property strings to models."""
    v = {}
    for f, y in FACINGS.items():
        if extra:
            for k, r in extra.items():
                v[f'{prop}={f},{k}'] = rot_ref(r, y)
        else:
            v[f'{prop}={f}'] = rot_ref(ref, y)
    state(name, {'variants': v})


def rot_ref(ref, y=0, x=0, weight=None):
    if isinstance(ref, list):
        return [rot_ref(r, y, x) for r in ref]
    m = {'model': ref}
    if y:
        m['y'] = y
    if x:
        m['x'] = x
    if weight:
        m['weight'] = weight
    return m


def random_state(name, refs, spin=True):
    out = []
    for r in refs:
        for y in ((0, 90, 180, 270) if spin else (0,)):
            out.append(rot_ref(r, y))
    state(name, {'variants': {'': out if len(out) > 1 else out[0]}})


# ---------------------------------------------------------------- plant geometry

def tuft(textures, seed, planes=4, w=16, h=15, tilt=(6, 18), tint=0, scatter=2.5, top=None):
    """Several cards splayed outwards around the centre, so grass has volume from every angle."""
    m = Model(textures[0], ao=False)
    r = rng(seed)
    base = r.uniform(0, 180)
    for i in range(planes):
        yaw = base + i * 180 / planes + r.uniform(-12, 12)
        t = r.uniform(*tilt) * (1 if i % 2 else -1)
        dz = r.uniform(-scatter, scatter)
        dx = r.uniform(-1, 1)
        s = r.uniform(0.86, 1.08)
        m.plane(8 - w * s / 2 + dx, -0.4, 8 + w * s / 2 + dx, h * s, textures[i % len(textures)], z=8 + dz, rot=((8, 0, 8), t, yaw, 0), tint=tint)
    return m


def cross(tex, w=16, h=16, tint=None, y=0, light=0, planes=2, seed=None):
    m = Model(tex, ao=False)
    for i in range(planes):
        m.plane(8 - w / 2, y, 8 + w / 2, y + h, tex, rot=((8, 0, 8), 0, 45 + i * 180 / planes, 0), tint=tint, light=light)
    return m


def bushy(tex, tint=0, planes=2, seed='b', grow=3.2, overlay=None):
    """Leaf block: a cube with oversized crossed cards that break up its silhouette."""
    m = Model(tex, ao=True)
    m.box(0, 0, 0, 16, 16, 16, tex, tint=tint)
    r = rng(seed)
    for i in range(planes):
        yaw = 45 + i * 90 + r.uniform(-10, 10)
        m.plane(-grow, -grow, 16 + grow, 16 + grow, tex, rot=((8, 8, 8), r.uniform(-16, 16), yaw, r.uniform(-20, 20)), tint=tint, shade=False)
    return m


def clean_generated():
    """Removes output of earlier runs so deleted definitions do not linger."""
    for d in (f'{ASSETS}/models', f'{ASSETS}/blockstates', f'{ASSETS}/items', f'{ASSETS}/textures/block', f'{DATA}/loot_table/blocks', f'{DATA}/recipe'):
        shutil.rmtree(d, ignore_errors=True)
