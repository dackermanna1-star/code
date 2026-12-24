"""Credits for the characters: reads the author and licence out of every MakeHuman community asset the roster uses. usage: credits.py <mh folder>  -> markdown on stdout"""
import sys, os, re, json, glob
mh, here = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(here, 'roster.py')).read() + open(os.path.join(here, 'human.py')).read(); words = set(re.findall(r"'([A-Za-z0-9_\-. ]+)'", src)); info = {}
for f in glob.glob(mh + '/packs/*.json'):
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if isinstance(v, dict) and ('license' in v or 'author' in v or 'username' in v): info[k.lower()] = v
                walk(v)
        elif isinstance(o, list): [walk(x) for x in o]
    try: walk(json.load(open(f)))
    except Exception as e: print('bad', f, e, file=sys.stderr)
lic = {'CC0': 'CC0', 'CC-BY': 'CC BY 4.0', 'CC BY': 'CC BY 4.0'}; by = {}
for kind in ('skins', 'clothes', 'hair', 'eyebrows', 'eyelashes', 'eyes', 'teeth'):
    for w in sorted(words):
        if w.strip('. ') == '' or not os.path.isdir(f'{mh}/{kind}/{w}'): continue
        v = info.get(w.lower())
        if not v: print('no metadata', kind, w, file=sys.stderr); continue
        by.setdefault((v.get('license') or '?', v.get('author') or v.get('username')), []).append((re.sub(r'_', ' ', w), v.get('source') or '', v.get('original_author') or ''))
for (l, a), L in sorted(by.items(), key=lambda x: (x[0][0], x[0][1].lower())):
    print(f"- **{a}**, {l}: " + ', '.join(sorted({(f'[{n}]({u})' if u.startswith('http') and 'www.makehumancommunity.org' != u.split('//')[1].strip('/') else n) + (f' (after {o})' if o else '') for n, u, o in L})))
