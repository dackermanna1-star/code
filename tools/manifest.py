"""assets/manifest.json: byte sizes for the loading bar.  manifest.py <repo>/assets"""
import sys, os, json
a = sys.argv[1]; m = {}
for d, _, fs in os.walk(a):
    for f in fs:
        p = os.path.relpath(os.path.join(d, f), a)
        if p != 'manifest.json': m[p] = os.path.getsize(os.path.join(d, f))
json.dump(dict(sorted(m.items())), open(f'{a}/manifest.json', 'w'), indent=0); print(len(m), sum(m.values()) // 1024, 'KB')
