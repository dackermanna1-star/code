# Makes the copy that goes on a host which refuses .bin files: python3 tools/hosted.py out_dir
import base64, os, shutil, sys
root, out = os.path.dirname(os.path.dirname(os.path.abspath(__file__))), sys.argv[1]
for top in ['index.html', 'src', 'vendor', 'assets']:
    for d, _, fs in (os.walk(os.path.join(root, top)) if os.path.isdir(os.path.join(root, top)) else [(root, [], [top])]):
        for f in fs:
            p = os.path.join(d, f); q = os.path.join(out, os.path.relpath(p, root)); os.makedirs(os.path.dirname(q), exist_ok=True)
            if f.endswith('.bin'): open(q[:-4] + '.txt', 'wb').write(base64.b64encode(open(p, 'rb').read()))
            elif f == 'index.html': open(q, 'w').write(open(p).read().replace('<html lang="en">', '<html lang="en" data-bin="txt">', 1))
            elif not f.endswith('.pyc'): shutil.copyfile(p, q)
