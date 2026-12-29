"""Take the textures out of a character GLB so the browser loads them as ordinary images.
python split_glb.py in.glb out_dir name"""
import sys, json, struct, os
src, out, name = sys.argv[1:4]; os.makedirs(out, exist_ok=True); b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bl = b[20 + n + 8:]
bv = j['bufferViews']; drop = set()
for i in j.get('images', []):
    v = bv[i['bufferView']]; open(f"{out}/{name}_{i['name']}.webp", 'wb').write(bl[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); drop.add(i['bufferView'])
for k in ('images', 'textures', 'samplers'): j.pop(k, None)
j['materials'] = [{'name': m['name']} for m in j['materials']]; j.pop('extensionsUsed', None); j.pop('extensionsRequired', None)
data = b''; new = []; remap = {}
for k, v in enumerate(bv):
    if k in drop: continue
    data += b'\0' * (-len(data) % 4); o = v.get('byteOffset', 0); remap[k] = len(new); new.append({**v, 'byteOffset': len(data)}); data += bl[o:o + v['byteLength']]
data += b'\0' * (-len(data) % 4); j['bufferViews'] = new
def fix(a):
    if 'bufferView' in a: a['bufferView'] = remap[a['bufferView']]
for a in j['accessors']:
    fix(a)
    if 'sparse' in a: fix(a['sparse']['indices']); fix(a['sparse']['values'])
j['buffers'] = [{'byteLength': len(data)}]; t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
open(f'{out}/{name}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(data)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(data), b'BIN\0') + data)
