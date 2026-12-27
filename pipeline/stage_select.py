"""Stage 0: choose source files per mesh. Neighbouring municipalities ship identical copies of
shared meshes, so identical files are used once; differing ones are all kept and deduplicated later.
usage: stage_select.py WORK"""
import os, sys, json, collections
W = sys.argv[1]; g = collections.defaultdict(dict)
for f in sorted(os.listdir(f'{W}/raw')):
    if f.endswith('.bin'): t, ward, code = f.split('_')[:3]; g[(t, code)][os.path.getsize(f'{W}/raw/{f}')] = f
sel = collections.defaultdict(list)
for (t, c), v in sorted(g.items()): sel[t] += [v[s] for s in sorted(v, reverse=True)]
json.dump(sel, open(f'{W}/sel.json', 'w')); print({k: len(v) for k, v in sel.items()})
