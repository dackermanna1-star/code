"""Assemble the whole site, pack lightmap UVs, write raw/build/scene.pkl (for the bakes) and web/assets/scene.{json,bin}.
usage: build.py [parts]   parts subset of station,interior,hood,litter (default all present)"""
import sys, os, json, pickle, gzip, math, time, importlib
import numpy as np
import mats
from geom import Scene, pack, BUILD, V
from texlib import ROOT
LMS = dict(gnear=2048, gfar=1024, ext=2048, int=2048, hood=2048)
LIGHTGROUPS = ['S', 'C', 'F', 'I', 'B', 'R', 'Y']
def c3(p): p = np.asarray(p, float); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
def assemble(parts):
    S = Scene()
    for p in parts: importlib.import_module(p).build(S)
    dens = {}
    for lm, sz in LMS.items():
        if not any(c[0] == lm for c in S.charts): continue
        res, k = pack(S.charts, lm, sz); dens[lm] = round(k, 1)
        W = np.zeros((len(S.charts), 4))
        for i, (x, y, w, h) in res.items(): _, cw, ch, _ = S.charts[i]; W[i] = (x+.5, y+.5, (w-1)/max(cw, 1e-6), (h-1)/max(ch, 1e-6))
        for key, b in S.bufs.items():
            if key[0] == 'dyn' or key[1] != lm: continue
            b.C = [np.concatenate(b.C)]; b.M = [np.concatenate(b.M)]; w = W[b.C[0]]; b.uv1 = (w[:, :2]+b.M[0]*w[:, 2:])/sz
    return S, dens
def export(S, dens):
    import products as PR
    pos, nrm, uv, uv1, idx = [], [], [], [], []; nv = ni = 0
    def add(P, N, U, T, U1=None):
        nonlocal nv, ni
        k = len(P); r = dict(v=nv, nv=k, i=ni, ni=int(len(T)*3)); P = c3(P); N = c3(N); N = N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; pos.append(P.astype('<f4')); nrm.append(np.c_[np.round(N*127), np.zeros(k)].astype(np.int8)); uv.append(np.asarray(U).astype('<f4')); uv1.append((np.clip(U1, 0, 1)*65535+.5).astype('<u2') if U1 is not None else np.zeros((k, 2), '<u2')); idx.append(np.asarray(T).astype('<u4').ravel()); nv += k; ni += len(T)*3; r['lo'] = np.round(P.min(0), 3).tolist(); r['hi'] = np.round(P.max(0), 3).tolist(); return r
    def quat(M):   # blender rotation -> three quaternion (x,y,z,w)
        C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float); m = C@np.asarray(M, float)@C.T; t = np.trace(m)
        if t > 0: s = math.sqrt(t+1)*2; q = ((m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, s/4)
        else:
            i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3; s = math.sqrt(max(1e-12, 1+m[i, i]-m[j, j]-m[k, k]))*2; q = [0]*4; q[i] = s/4; q[j] = (m[j, i]+m[i, j])/s; q[k] = (m[k, i]+m[i, k])/s; q[3] = (m[k, j]-m[j, k])/s
        return [round(float(x), 5) for x in q]
    out = dict(meshes=[], dyn={}, lib={}, props={}, inst=[], items=[], cols=[], dens=dens, lms={k: v for k, v in LMS.items() if k in dens})
    for key, b in S.bufs.items():
        if key[0] == 'dyn': continue
        d = b.done(); r = add(d['P'], d['N'], d['U'], d['T'], b.uv1 if hasattr(b, 'uv1') else np.concatenate(b.W)); r.update(z=key[0], lm=key[1], mat=key[2]); out['meshes'].append(r)
    for n, d in S.dyn.items():
        kw = {k: (v.tolist() if isinstance(v, np.ndarray) else v) for k, v in d['kw'].items()}; e = dict(p=c3(d['pivot']).round(4).tolist(), yaw=d['yaw'], parent=d['parent'], z=d['zone'], meshes=[], **kw)
        for k in ('spout', 'hose'):
            if k in e: e[k] = c3(e[k]).round(4).tolist()
        if 'dx' in e: q = math.radians(d['yaw']); dx, dy = e.pop('dx'), e.pop('dy'); e['slide'] = [round(dx*math.cos(q)-dy*math.sin(q), 4), 0, round(-(dx*math.sin(q)+dy*math.cos(q)), 4)]
        (out['lib'] if n.startswith('lib_') else out['dyn'])[n[4:] if n.startswith('lib_') else n] = e
    for key, b in S.bufs.items():
        if key[0] != 'dyn': continue
        d = b.done(); r = add(d['P'], d['N'], d['U'], d['T']); r['mat'] = key[2]; n = key[1]; (out['lib'][n[4:]] if n.startswith('lib_') else out['dyn'][n])['meshes'].append(r)
    for p in sorted({i['prop'] for i in S.inst} | {'boxtruck', 'dumplidL', 'dumplidR', 'rat'}):
        J = json.load(open(f'{BUILD}/props/{p}.json')); Z = np.load(f'{BUILD}/props/{p}.npz'); e = dict(parts=[], lo=J['lo'], hi=J['hi'], tris=J['tris'], plant=J['plant'], veh=J['veh'])
        for i, q in enumerate(J['parts']):
            if len(Z[f'T{i}']) == 0: continue
            P, N, U, T = (Z[f'{k}{i}'] for k in 'PNUT')
            if (q['tag'] or '').startswith('wheel') and np.abs(P[:, :2]).max() > .6:   # source mesh kept all four wheels together: keep the one at this hub
                c = P[T].mean(1); T = T[(np.abs(c[:, 0]) < .45) & (np.abs(c[:, 1]) < .45)]; k, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P, N, U = P[k], N[k], U[k]
            r = add(P, N, U, T); r['mat'] = q['mat']; r['tag'] = q['tag']; r['piv'] = c3(q['piv']).round(4).tolist() if q.get('piv') else None; e['parts'].append(r)
        lo, hi = c3(J['lo']), c3(J['hi']); e['lo'], e['hi'] = np.minimum(lo, hi).round(3).tolist(), np.maximum(lo, hi).round(3).tolist(); out['props'][p] = e
    for i in S.inst:
        e = dict(n=i['prop'], z=i['zone'], p=c3(i['pos']).round(4).tolist(), q=quat(i['M'])); 
        if i['scale'] != 1: e['s'] = i['scale']
        for k in ('tint', 'dyn', 'act', 'far'):
            if i.get(k) is not None: e[k] = i[k]
        out['inst'].append(e)
    from geom import euler
    for it in PR.ITEMS: r = it['r']; e = dict(n=it['n'], z=it['z'], p=c3(it['p']).round(4).tolist(), q=quat(euler(r))); out['items'].append(e)
    for c in S.cols: x, y, z = c['c']; a, b, h = c['h']; out['cols'].append([round(x, 3), round(z, 3), round(-y, 3), a, h, b, c['yaw'], c['surf'] or 0, c['tag'] or 0])
    used = {m['mat'] for m in out['meshes']} | {m['mat'] for d in list(out['dyn'].values())+list(out['lib'].values()) for m in d['meshes']}; out['mats'] = {k: mats.M[k] for k in sorted(used)}
    def conv(o):
        if isinstance(o, dict): return {k: conv(v) for k, v in o.items() if not callable(v)}
        if isinstance(o, (list, tuple)): return [conv(v) for v in o]
        if isinstance(o, np.ndarray): return conv(o.tolist())
        if isinstance(o, (np.floating, float)): return round(float(o), 4)
        if isinstance(o, np.integer): return int(o)
        return o
    out['tags'] = conv(S.tags); out['lights'] = conv([{**l, 'pos': c3(l['pos']), 'dir': c3(l['dir'])} for l in S.lights])
    from station import ground   # walkable height field, .5 m
    x0, y0, x1, y1 = -46, -45, 60, 40; xs, ys = np.arange(x0, x1+.01, .5), np.arange(y0, y1+.01, .5); H = np.array([[ground(x, y) for x in xs] for y in ys]); cn = (ys > 20.6) & (ys < 25.4)
    for j in np.where(cn)[0]:
        for i, x in enumerate(xs):
            if not 20.2 < x < 27.8: d = min(ys[j]-20.6, 25.4-ys[j]); H[j, i] = -min(1.5, d)
    out['ground'] = dict(x0=x0, y0=y0, nx=len(xs), ny=len(ys), step=.5); hb = np.round(H*4000).astype('<i2').tobytes(); hb += b'\0'*(-len(hb) % 4)
    blob = [np.concatenate(pos).tobytes(), np.concatenate(nrm).tobytes(), np.concatenate(uv).tobytes(), np.concatenate(uv1).tobytes(), np.concatenate(idx).tobytes(), hb]; out['bin'] = np.cumsum([0]+[len(b) for b in blob]).tolist(); out['nv'], out['ni'] = nv, ni
    raw = b''.join(blob); W = f'{ROOT}/web/assets'; open(f'{W}/scene.bin', 'wb').write(gzip.compress(raw, 7, mtime=0)); open(f'{W}/scene.json', 'w').write(json.dumps(conv(out), separators=(',', ':')))
    used_t = {m['tex'] for m in out['mats'].values() if m.get('tex')} | {q['mat']['tex'] for p in out['props'].values() for q in p['parts'] if q['mat'].get('tex')} | {'products', 'print', 'foliage'}
    TD = f'{W}/tex'; man = {}
    for n in sorted(used_t):
        d = next(f for f in (f'{n}.webp', f'{n}_d.webp', f'{n}_d.jpg', f'{n}_d.png') if os.path.exists(f'{TD}/{f}')); nn = f'{n}_n.jpg'; nn = nn if os.path.exists(f'{TD}/{nn}') else None; man[n] = [d, nn, (os.path.getsize(f'{TD}/{d}')+(os.path.getsize(f'{TD}/{nn}') if nn else 0))//1024]
    for n, f in dict(glassdirt='glassdirt.jpg', grunge='grunge.jpg', cracks='cracks.jpg', splat_near='splat_near.jpg', splat_far='splat_far.jpg', macro_near='macro_near.jpg', macro_far='macro_far.jpg', decals='decals.png').items(): man['#'+n] = [f, None, os.path.getsize(f'{TD}/{f}')//1024]
    open(f'{W}/tex.json', 'w').write(json.dumps(man, separators=(',', ':'))); keep = {f for v in man.values() for f in v[:2] if f} | {f'g{i}_{k}.jpg' for i in range(6) for k in 'dn'}; print('textures', len(man), 'MB', round(sum(v[2] for v in man.values())/1024, 1), 'unused files', len([f for f in os.listdir(TD) if f not in keep]))
    tr = lambda z: sum(m['ni'] for m in out['meshes'] if m['z'] == z)//3; print('verts', nv, 'tris', ni//3, 'raw MB', round(len(raw)/1e6, 1), 'gz', round(os.path.getsize(f'{W}/scene.bin')/1e6, 1), 'json KB', os.path.getsize(f'{W}/scene.json')//1024, 'meshes', len(out['meshes'])); print({z: tr(z) for z in sorted({m['z'] for m in out['meshes']})}, 'items', len(out['items']), 'inst', len(out['inst']), 'cols', len(out['cols']))
def main():
    parts = sys.argv[1].split(',') if len(sys.argv) > 1 else [p for p in ('station', 'interior', 'hood', 'litter') if os.path.exists(f'{ROOT}/tools/{p}.py')]
    t = time.time(); S, dens = assemble(parts); print('density', dens); export(S, dens); import products as PR
    st = [(k, b.done(), getattr(b, 'uv1', None)) for k, b in S.bufs.items()]; pickle.dump(dict(bufs=st, inst=S.inst, items=PR.ITEMS, lights=S.lights, dyn={n: dict(pivot=d['pivot'], kw=d['kw'], zone=d['zone']) for n, d in S.dyn.items()}, lms=LMS), open(f'{BUILD}/scene.pkl', 'wb')); print(round(time.time()-t, 1), 's')
if __name__ == '__main__': main()
