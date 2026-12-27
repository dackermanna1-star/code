"""Turn a block spec into (1) plain JSON records, one per building, and (2) the small per-tile files the game loads.

  python compile.py            writes records/5423.json and ../web/data/match/*.json
"""
import json, math, sys
from collections import defaultdict
from kit import *
import pilot_5423 as P

SRC = {
    'tax80s': ('NYC Department of Finance tax photograph, 1983-88, NYC Municipal Archives (viewed on 80s.nyc / 80snyc.bdon.org)', '1983-1988'), 'ortho2024': ('NYC orthoimagery 2024', '2024'), 'city3d': ('NYC 3-D Building Model (DA_WISE_GML)', '2014'),
    'pluto': ('MapPLUTO 64uk-42ks', '2025'), 'row': ('copied from the measured neighbour of the same design', None), 'rule': ('inferred from building class, year, floors, width and neighbours', None), 'facilities': ('NYC Facilities Database ji82-xba5', '2025'),
    'example140': ('finished example 140-lawrence-ave (measured on the 1983-88 tax photograph)', '1983-1988'), 'brownstoner2014': ('Brownstoner, Building of the Day, 18 Dec 2014; photo by Kate Leonova for PropertyShark', '2000s'), 'aia1902': ('competition drawing by Washington Hull, AIA Brooklyn Chapter exhibition, 1902', '1902'), 'footprints': ('NYC Building Footprints 5zhs-2jue', '2025'),
}
CAMS = json.load(open(HERE / 'cameras_5423.json'))['photos']
FACTS = json.load(open(HERE / 'pilot_5423_city.json'))       # address, class, year, size per BIN, from the city's tables
R3 = lambda v: round(v, 3)
def tidy(o):
    if isinstance(o, float): return R3(o)
    if isinstance(o, (list, tuple)): return [tidy(q) for q in o]
    if isinstance(o, dict): return {k: tidy(v) for k, v in o.items()}
    return o

def build():
    recs, tiles = {}, defaultdict(dict)
    for lot, (bin, f) in P.LOTS.items():
        b = Building(5423, bin, lot); f(b); c = FACTS[str(bin)]; W = P.F5423.world
        E = [[g, w] for g in b.f if not hasattr(g, 'hang') for w in 'pq']      # corners less than 13 cm apart become one point
        for n, (g, w) in enumerate(E):
            near = [(h, v) for h, v in E[n + 1:] if h is not g and math.dist(getattr(g, w), getattr(h, v)) < .13]
            for h, v in near[:1]: m = tuple((i + j) / 2 for i, j in zip(getattr(g, w), getattr(h, v))); setattr(g, w, m); setattr(h, v, m)
        for g in b.f:
            if g.s[0][0] < c['ground_m'] - 2.5: g.s = [[c['ground_m'] - 2.5, *g.s[0][1:]], *g.s[1:]]      # foundations stop 2.5 m down
        geo = {'c': b.c, 'f': [{'a': [*W(*g.p)], 'b': [*W(*g.q)], 's': g.s, 'm': g.m, 'o': g.o, 'x': g.x, **({'hang': 1} if hasattr(g, 'hang') else {})} for g in b.f]}
        if b.skip: geo['k'] = b.skip
        if b.r: geo['r'] = [[[[*W(x, y), z] for x, y, z in q], k] for q, k in b.r]
        b.fact('rear, party and courtyard walls', 'drawn by the city generator from class and year', 'rule', .25, True) if lot != '12g' else 0
        facts = [dict(what='footprint and height', value=f"{c['area_m2']} m2 outline, roof {c['height_m']} m above ground {c['ground_m']} m", source='footprints', confidence=.95, guessed=False)] + b.facts
        for q in facts: q['date'] = SRC[q['source']][1]
        recs[bin] = tidy(dict(bin=bin, bbl=c['bbl'], address=c['address'], also=c.get('also', []), building_class=c['class'], year_built=c['year'], floors=c['floors'], width_m=c['width_m'], depth_m=c['depth_m'], area_m2=c['area_m2'], height_m=c['height_m'], ground_m=c['ground_m'], seed=bin,
            photos=[dict(id=f'nynyma_rec0040_3_05423_{int(k):04d}', rms_px=e.get('rms_px'), points=e.get('points')) for k, e in CAMS.items() if lot in e['shows'] and 'note' not in e], mapillary=[], mapillary_note='searched December 2026: no photo of block 5423 shows this front from a usable angle', confidence=round(sum(q['confidence'] for q in facts) / len(facts), 2), guessed_share=round(sum(q['guessed'] for q in facts) / len(facts), 2), facts=facts, geometry=geo))
        i, j = map(int, c['tile'].split('_')); ox, oy = -9728 + (i + .5) * 256, -13312 + (j + .5) * 256; loc = lambda p: [R3(p[0] - ox), R3(p[1] - oy), *map(R3, p[2:])]
        n = sum(q['guessed'] for q in b.facts); src = {q['source'] for q in b.facts}
        t = {**tidy(geo), 'f': [{**tidy(g), 'a': loc(g['a']), 'b': loc(g['b'])} for g in geo['f']], 'e': 2 if src & {'tax80s', 'example140', 'brownstoner2014'} else 1 if 'row' in src else 0, 'g': [n, len(b.facts)], 'w': next((q['value'] for q in b.facts if q['what'].startswith('walls')), None)}
        if b.r: t['r'] = [[[loc(p) for p in q], k] for q, k in geo['r']]
        tiles[c['tile']][str(bin)] = t
    return recs, tiles

if __name__ == '__main__':
    recs, tiles = build(); used = sorted({m[1] for r in recs.values() for f in r['geometry']['f'] for m in f['m']} | {x[k] for r in recs.values() for f in r['geometry']['f'] for x in f['x'] for k in ('c', 'c2', 'wc') if isinstance(x.get(k), str)} | {q[1] for r in recs.values() for q in r['geometry'].get('r', [])})
    miss = [m for m in used if m not in P.MATS]; assert not miss, miss
    out = HERE / 'records' / '5423.json'; out.write_text(json.dumps({'block': 5423, 'borough': 3, 'units': 'metres; plan = EPSG:2263 minus (1000000 ft, 180000 ft), heights NAVD88', 'target_look': 'today', 'frame': {'turned_deg': -32.1, 'origin': [-2552, -3375]}, 'sources': {k: dict(name=v[0], date=v[1]) for k, v in SRC.items()}, 'materials': P.MATS, 'buildings': recs}, separators=(',', ':'), ensure_ascii=False).replace('{"bin"', '\n{"bin"'))
    web = HERE.parent / 'web/data/match'; web.mkdir(exist_ok=True, parents=True)
    for t, B in tiles.items(): (web / f'{t}.json').write_text(json.dumps(B, separators=(',', ':')))
    (web / 'index.json').write_text(json.dumps({'tiles': sorted(tiles), 'mats': {k: P.MATS[k] for k in P.MATS}}, separators=(',', ':')))
    print(len(recs), 'records', out.stat().st_size // 1024, 'KB;', {t: (len(B), (web / f'{t}.json').stat().st_size // 1024) for t, B in tiles.items()})
