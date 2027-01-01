"""Download CC0 assets from Poly Haven (models as .blend, textures, HDRIs). Usage: fetch_assets.py <dest> <list-file>
list-file lines:  model <id> <res> | tex <id> <res> | hdri <id> <res>"""
import sys, os, json, urllib.request, concurrent.futures as cf, time
dest, lst = sys.argv[1:3]
H = {'User-Agent': 'blender-scene-builder/1.0'}
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for i in range(5):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=120).read()
            open(path + '.part', 'wb').write(d); os.replace(path + '.part', path); return
        except Exception as e:
            err = e; time.sleep(1.5 * (i + 1))
    print('FAIL', url, err)
def job(line):
    kind, aid, res = line.split()
    f = json.loads(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + aid, headers=H), timeout=60).read())
    out = []
    if kind == 'hdri':
        out.append((f['hdri'][res]['hdr']['url'], f'{dest}/hdri/{aid}.hdr'))
    elif kind == 'tex':
        for key, short in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('Rough', 'rough'), ('Displacement', 'disp'), ('AO', 'ao')):
            if key in f and res in f[key]:
                out.append((f[key][res]['jpg']['url'], f'{dest}/tex/{aid}/{short}.jpg'))
    else:
        b = f['blend'][res]['blend']
        out.append((b['url'], f'{dest}/model/{aid}/{aid}.blend'))
        for rel, inc in b.get('include', {}).items():
            out.append((inc['url'], f'{dest}/model/{aid}/{rel}'))
    for u, p in out: get(u, p)
    return line
lines = [l.strip() for l in open(lst) if l.strip() and not l.startswith('#')]
with cf.ThreadPoolExecutor(8) as ex:
    futs = {ex.submit(job, l): l for l in lines}
    for fu in cf.as_completed(futs):
        try: fu.result()
        except Exception as e: print('ERR', futs[fu], repr(e))
print('done', len(lines))
