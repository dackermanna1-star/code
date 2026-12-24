"""GLB -> one quantised container (positions u16 in mesh bbox, normals i8, uv u16) for the game."""
import json, struct, glob, os, sys, gzip, numpy as np
G = os.environ.get('GLB', '/tmp/claude-0/s/802124868758/scratchpad/glb'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'data')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
def read(f):
    b = open(f, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20+n]); bn = b[28+n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0)
        return np.frombuffer(bn, t, a['count']*c, o).reshape(-1, c) if c > 1 else np.frombuffer(bn, t, a['count'], o)
    return j, acc
P, N, U, I = [], [], [], []; meta = {}; nv = ni = nu = 0
for f in sorted(glob.glob(G+'/*.glb')):
    name = os.path.basename(f)[:-4]; j, acc = read(f); M = {'nodes': {}}; tris = 0
    sp = f[:-4].removesuffix('_l0').removesuffix('_l1')+'.json'
    if os.path.exists(sp): M['spec'] = json.load(open(sp))
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        parts = []
        for pr in j['meshes'][nd['mesh']]['primitives']:
            p = acc(pr['attributes']['POSITION']); n = acc(pr['attributes']['NORMAL']); ix = acc(pr['indices']).astype(np.int64); m = j['materials'][pr['material']]['name'].split('.')[0]; uv = acc(pr['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in pr['attributes'] and m in ('gauge', 'screen', 'plate', 'mirror') or 'TEXCOORD_0' in pr['attributes'] and m.startswith('tex') else None
            q = np.round(n*127).astype(np.int8); lo, hi = p.min(0), p.max(0); s = np.maximum(hi-lo, 1e-5); qp = np.round((p-lo)/s*65535).astype(np.uint16)
            key = np.concatenate([qp.astype(np.int32), q.astype(np.int32)]+([np.round(uv*4096).astype(np.int32)] if uv is not None else []), 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); ix = inv.ravel()[ix].reshape(-1, 3)
            ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]
            _, order = np.unique(ix.ravel(), return_index=True); order = ix.ravel()[np.sort(order)]; re = np.zeros(len(u), int); re[order] = np.arange(len(order)); ix = re[ix]; first = first[order]
            P.append(qp[first]); N.append(q[first]); I.append(np.diff(ix.ravel(), prepend=0).astype(np.int32)); e = dict(m=m, v=[nv, len(first)], i=[ni, ix.size], lo=[round(float(x), 5) for x in lo], s=[round(float(x), 5) for x in s])
            if uv is not None: U.append(np.clip(np.round(uv[first]*4096)+16384, 0, 65535).astype(np.uint16)); e['u'] = nu; nu += len(first)
            nv += len(first); ni += ix.size; tris += ix.size//3; parts.append(e)
        M['nodes'][nd['name']] = dict(p=parts, **({'t': [round(x, 5) for x in nd['translation']]} if 'translation' in nd else {}), **({'r': [round(x, 5) for x in nd['rotation']]} if 'rotation' in nd else {}))
    meta[name] = M; print(f'{name:12s} {tris:6d} tris')
head = dict(meta=meta, arrays={}); body = b''
for k, a in dict(P=np.concatenate(P).T.copy(), N=np.concatenate(N).T.copy(), U=np.concatenate(U).T.copy() if U else np.zeros(0, np.uint16), I=np.concatenate(I)).items():
    body += b'\0'*((-len(body)) % 8); head['arrays'][k] = [a.dtype.name, len(body), a.size]; body += a.tobytes()
h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*((-(len(h)+4)) % 8); z = gzip.compress(struct.pack('<I', len(h))+h+body, 9, mtime=0); open(OUT+'/models.bin', 'wb').write(z); print('models.bin', len(z)//1024, 'KB', nv, 'verts')
