"""Build driver: species module -> GLB. A species module provides
  NAME, build() -> Body, parts() -> [Part], rig() -> (Rig, skin(P, tagdist) -> weights), dens (list for mesh.warp),
  paint(ctx) -> (rgb linear, roughness), height(P, N, ctx) -> metres, clips(rig) -> {name: clip}, rest(rig) -> pose, META."""
import os, sys, json, time, fcntl, numpy as np
from . import mesh, quick, glb
from scipy.spatial import cKDTree
from .rig import smooth_weights, prune
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../public/actors'))

class Ctx: pass

def make(sp, out=None, h=None, tris=None, res=None, q=(82, 76, 70), verbose=True, png=None):
    t0 = time.time(); log = (lambda *a: print(f'[{time.time()-t0:5.1f}s]', *a, flush=True)) if verbose else (lambda *a: None)
    M = sp.META; h = h or M['h']; tris = tris or M['tris']; R = res or M.get('res', 1024); name = M['name']
    body = sp.build(); body.grid(h); fld = mesh.Field(body); Vh, Fh = mesh.clip_mid(*mesh.high(body)); Vh, Fh = mesh.largest(Vh, Fh, M.get('components', 1))
    vol = 2*abs((np.cross(Vh[Fh[:, 0]], Vh[Fh[:, 1]])*Vh[Fh[:, 2]]).sum()/6); log('high', len(Fh), 'half tris, volume', round(vol, 5), 'm3')
    parts = sp.parts(); pt = sum(len(p.F) for p in parts)
    V, F = mesh.decimate(Vh, Fh, tris/2-pt, sp.dens, fld); N = nrm(body, V, M.get('ne', 1.5*h)); b0 = V[:, 0] == 0; N[b0, 0] = 0; nl = np.linalg.norm(N, axis=1); N[nl < .05] = [0, 1, 0]; N /= np.linalg.norm(N, axis=1)[:, None]
    # triangles whose SDF normal disagrees with their facing (thin lips, mouth corners): fall back to mesh normals
    ng = mesh.smooth_normals(V, F); bad = (ng*N).sum(1) < 0.3; N[bad] = ng[bad]; log('low body', len(F), 'parts', pt, 'bad normals', int(bad.sum()))
    nbv = len(V); mat = np.zeros(len(F), int); W = mesh.warp(V, sp.dens); pid = np.full(len(V), -1)
    for i, p in enumerate(parts):
        o = len(V); F = np.r_[F, p.F+o]; mat = np.r_[mat, np.full(len(p.F), p.mat)]; V = np.r_[V, p.V]; N = np.r_[N, p.N]; pid = np.r_[pid, np.full(len(p.V), i)]
        W = np.r_[W, p.V*p.dens*M.get('pscale', 1)+np.array([0, 0, 50.0+i*5])]
    lab = sp.label(V[F].mean(1)) if hasattr(sp, 'label') else np.zeros(len(F), int); lab = np.where(mat > 0, 99, lab); vm, idx, uv, info = mesh.unwrap(W, F, R, M.get('pad', 5), lab); log('uv', info)
    Vu, Nu, Fu, pidu = V[vm], N[vm], idx, pid[vm]
    # --- skin
    rig, skin = sp.rig(); Wt = np.zeros((len(Vu), len(rig.names))); B = pidu < 0; Wt[B] = skin(Vu[B], body.tagdist(Vu[B]))
    for i, p in enumerate(parts):
        k = pidu == i
        if callable(p.bone): Wt[k] = p.bone(Vu[k], rig)
        else: Wt[k, rig.ix[p.bone]] = 1
    Wt = smooth_weights(Wt, Vu, Fu, M.get('wsmooth', 4), lock=~B)
    # --- bake
    fid, bc = mesh.rasterize(uv, Fu, R); m = fid >= 0; tri = fid[m]; P, n, T, Bt = mesh.frames(Vu, Nu, uv, Fu, tri, bc[m]); mt = mat[tri]; c = Ctx(); log('texels', len(P), 'fill', round(m.mean(), 3))
    bd = mt == 0; Q = P.copy(); d = np.zeros(bd.sum()); nb_ = n[bd]; lim = M.get('lim', 5*h)
    for _ in range(3): d = np.clip(d-np.clip(body.eval(P[bd]+nb_*d[:, None]), -lim, lim)*0.9, -lim, lim)
    Q[bd] += nb_*d[:, None]; nh = n.copy(); nh[bd] = nrm(body, Q[bd], M.get('e', 0.35*h)); flip = (nh*n).sum(1) < 0.15; nh[flip] = n[flip]; Q[flip] = P[flip]; zz = ~(np.linalg.norm(nh, axis=1) > .5); nh[zz] = [0, 1, 0]; n[zz] = [0, 1, 0]
    c.P = Q; c.N = nh; c.mat = mt; c.part = pidu[Fu[tri, 0]]; c.parts = parts; c.Vh, c.Fh = Vh, Fh; si = np.random.default_rng(1).choice(len(Q), min(len(Q), 60000), replace=False); aos = mesh.ao(fld, Q[si], n[si], M.get('aod', 30*h)); dd, ii = cKDTree(Q[si]+n[si]*M.get('aod', 30*h)*.05).query(Q+n*M.get('aod', 30*h)*.05, k=4, workers=2); ww = 1/(dd+1e-6); c.ao = (aos[ii]*ww).sum(1)/ww.sum(1); c.tag = body.tagdist(Q); c.body = body; c.rng = np.random.default_rng(3); log('ao')
    if hasattr(sp, 'prepare'): sp.prepare(c); log('prepare')
    tx = np.sqrt(np.median(np.linalg.norm(np.cross(Vu[Fu[:, 1]]-Vu[Fu[:, 0]], Vu[Fu[:, 2]]-Vu[Fu[:, 0]]), axis=1)/np.maximum(np.abs((uv[Fu[:, 1], 0]-uv[Fu[:, 0], 0])*(uv[Fu[:, 2], 1]-uv[Fu[:, 0], 1])-(uv[Fu[:, 2], 0]-uv[Fu[:, 0], 0])*(uv[Fu[:, 1], 1]-uv[Fu[:, 0], 1])), 1e-12)))/R; e = tx*0.6; log('texel', round(tx*1000, 2), 'mm')
    t1 = np.cross(nh, np.where(np.abs(nh[:, :1]) > .8, [[0, 1., 0]], [[1., 0, 0]])); t1 /= np.linalg.norm(t1, axis=1)[:, None]; t2 = np.cross(nh, t1)
    h0 = sp.height(Q, nh, c); c.h = h0; h1 = sp.height(Q+t1*e, nh, c); h2 = sp.height(Q+t2*e, nh, c); nd = nh-t1*((h1-h0)/e)[:, None]-t2*((h2-h0)/e)[:, None]; nd /= np.linalg.norm(nd, axis=1)[:, None]; log('height')
    rgb, rough = sp.paint(c)
    ts = np.stack([(nd*T).sum(1), -(nd*Bt).sum(1), (nd*n).sum(1)], 1); ts[:, 2] = np.maximum(ts[:, 2], .15); ts /= np.linalg.norm(ts, axis=1)[:, None]
    I = np.zeros((3, R, R, 3)); I[0][m] = mesh.srgb(rgb*(1-M.get('aomix', .35)*(1-c.ao[:, None]))); I[1][m] = ts*.5+.5; I[2][m] = np.stack([c.ao, rough, np.zeros(len(P))], 1)
    im = [mesh.dilate(x, m) for x in I]; enc = [('image/webp', mesh.encode(im[0], q[0])), ('image/jpeg', mesh.encode(im[1], q[1], 'JPEG')), ('image/webp', mesh.encode(im[2], q[2]))]; log('tex KB', [len(b)//1024 for _, b in enc])
    if png: [open(f'{png}_{k}.png', 'wb').write(mesh.encode(x, 90, 'PNG')) for k, x in zip('cno', im)]
    # --- mirror, weld midline
    J, Wq = prune(Wt); sw = np.array([rig.ix[(nm[:-1]+('R' if nm[-1] == 'L' else 'L'))] if nm[:-1]+'L' in rig.ix and nm[:-1]+'R' in rig.ix and nm[-1] in 'LR' else i for i, nm in enumerate(rig.names)])
    V2 = np.r_[Vu, Vu*[-1, 1, 1]]; N2 = np.r_[Nu, Nu*[-1, 1, 1]]; U2 = np.r_[uv, uv]; F2 = np.r_[Fu, Fu[:, ::-1]+len(Vu)]; J2 = np.r_[J, sw[J]]; W2 = np.r_[Wq, Wq]
    md = np.where(Vu[:, 0] == 0)[0]; Wm = np.zeros((len(md), len(rig.names)))       # midline: average left/right weights
    for k in range(4): np.add.at(Wm, (np.arange(len(md)), J[md, k]), Wq[md, k]/2); np.add.at(Wm, (np.arange(len(md)), sw[J[md, k]]), Wq[md, k]/2)
    jm, wm = prune(Wm); J2[md] = jm; W2[md] = wm; remap = np.arange(len(V2)); remap[md+len(Vu)] = md; F2 = remap[F2]; u, inv = np.unique(F2, return_inverse=True); F2 = inv.reshape(-1, 3); V2, N2, U2, J2, W2 = V2[u], N2[u], U2[u], J2[u], W2[u]
    clips = sp.clips(rig); rest = sp.rest(rig) if hasattr(sp, 'rest') else dict(rot={}); path = out or os.path.join(OUT, name+'.glb'); os.makedirs(os.path.dirname(path), exist_ok=True)
    F2 = cache_order(F2, len(V2)); sz = glb.write(path, V2, N2, U2, F2, J2, W2, rig, rest, clips, enc, name, extras=dict(note=M.get('note', '')), mat=M.get('mat')); log('wrote', path, sz//1024, 'KB', len(F2), 'tris', len(V2), 'verts', len(rig.names), 'bones')
    info = dict(tris=len(F2), verts=len(V2), bones=len(rig.names), kb=sz//1024, volume=vol, height=float(V2[:, 1].max()), length=float(np.ptp(V2[:, 2])))
    if out is None: index(M, clips, info)
    return info

def nrm(body, P, e):
    """tetrahedral SDF gradient."""
    K = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float)*.577; g = sum(k[None]*body.eval(P+k*e)[:, None] for k in K); return g/np.maximum(np.linalg.norm(g, axis=1), 1e-12)[:, None]

def cache_order(F, n):
    """cheap locality sort so the GPU vertex cache is used reasonably."""
    o = np.lexsort((F.max(1), F.min(1))); return F[o]

def index(M, clips, info):
    p = os.path.join(OUT, 'index.json'); os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, '.index.lock'), 'w') as lk:
        fcntl.flock(lk, fcntl.LOCK_EX); a = json.load(open(p)) if os.path.exists(p) else []
        L = a if isinstance(a, list) else a.setdefault('actors', [])
        e = dict(name=M['name'], file=M['name']+'.glb', height=round(M.get('height', info['height']), 3), walkSpeed=M.get('walkSpeed', 0), clips=list(clips), tags=M.get('tags', []), note=M.get('note', ''), length=round(info['length'], 2), tris=info['tris'], kb=info['kb'])
        L[:] = [x for x in L if x.get('name') != M['name']]+[e]; tmp = p+'.tmp'; json.dump(a, open(tmp, 'w'), indent=1); os.replace(tmp, p)
