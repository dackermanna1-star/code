# Makes the copy that goes on a host which refuses .bin files or limits the number of files: python3 tools/hosted.py out_dir
import base64, json, os, shutil, sys
root, out = os.path.dirname(os.path.dirname(os.path.abspath(__file__))), sys.argv[1]; b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
packs, size, at = [{}], 0, {}
for top in ['index.html', 'src', 'vendor', 'assets']:
    for d, _, fs in (os.walk(os.path.join(root, top)) if os.path.isdir(os.path.join(root, top)) else [(root, [], [top])]):
        for f in sorted(fs):
            p = os.path.join(d, f); q = os.path.join(out, os.path.relpath(p, root)); os.makedirs(os.path.dirname(q), exist_ok=True)
            if f.endswith('.bin') and os.path.basename(d) == 'models':
                s = b64(p)
                if size and size + len(s) > 3.2e6: packs.append({}); size = 0
                packs[-1][f[:-4]] = s; at[f[:-4]] = len(packs) - 1; size += len(s)
            elif f.endswith('.bin'): open(q[:-4] + '.txt', 'w').write(b64(p))
            elif f == 'index.html': open(q, 'w').write(open(p).read().replace('<html lang="en">', '<html lang="en" data-bin="txt">', 1))
            elif not f.endswith('.pyc'): shutil.copyfile(p, q)
for i, k in enumerate(packs): json.dump(k, open(os.path.join(out, f'assets/models/pack{i}.json'), 'w'), indent=0)
json.dump(at, open(os.path.join(out, 'assets/models/packs.json'), 'w'), indent=0)
