"""pack_people.py <built people dir> <repo assets dir>: gather people into a few gzip+base64 text packs, one colour and one normal atlas image per person"""
import sys, os, gzip, base64, struct, json, shutil, glob
from roster import ROSTER
src, dst = sys.argv[1:3]; out = f'{dst}/people'; os.makedirs(out, exist_ok=True); N = [s['name'] for s in ROSTER if os.path.exists(f'{src}/{s["name"]}.bin')]; K = 4; tot = 0
for f in glob.glob(f'{out}/*'): os.remove(f)
for k in range(K):
    part = N[k::K]; b = struct.pack('<I', len(part)) + b'\0' * 4
    for n in part: d = open(f'{src}/{n}.bin', 'rb').read(); d += b'\0' * (-len(d) % 8); b += struct.pack('<II', len(d), N.index(n)) + d
    z = base64.b64encode(gzip.compress(b, 9)); open(f'{out}/p{k}.txt', 'wb').write(z); tot += len(z)
for i, n in enumerate(N):
    for s in 'cn': shutil.copy(f'{src}/{n}_{s}.webp', f'{out}/{i:02d}{s}.webp'); tot += os.path.getsize(f'{out}/{i:02d}{s}.webp')
json.dump(N, open(f'{out}/names.json', 'w')); print(len(N), 'people', tot // 1024, 'KB')
