#!/usr/bin/env python3
"""Offline 3-D fluid simulations baked into flipbook sheets used by the particle engine.

  python3 tools/flipbooks.py [fire|blast|puff|all] [outdir]

Each sheet is 8x8 frames.  Greyscale channels are written as separate WebP files and
packed back into one RGBA texture on the GPU at load time.
  fire : heat, alpha                      (looping)
  blast: right-lit, top-lit, heat, alpha  (one shot)
  puff : right-lit, top-lit, front-lit, alpha (one shot)
"""
import sys, os, numpy as np
from numba import njit, prange
from scipy import fft as sfft
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image

@njit(parallel=True, fastmath=True, cache=True)
def advect(f, u, v, w, dt, out):
    nx, ny, nz = f.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                x = i - dt*u[i,j,k]; y = j - dt*v[i,j,k]; z = k - dt*w[i,j,k]
                x = min(max(x, 0.0), nx-1.001); y = min(max(y, 0.0), ny-1.001); z = min(max(z, 0.0), nz-1.001)
                a = int(x); b = int(y); c = int(z); fx = x-a; fy = y-b; fz = z-c
                c00 = f[a,b,c]*(1-fx)+f[a+1,b,c]*fx;     c10 = f[a,b+1,c]*(1-fx)+f[a+1,b+1,c]*fx
                c01 = f[a,b,c+1]*(1-fx)+f[a+1,b,c+1]*fx; c11 = f[a,b+1,c+1]*(1-fx)+f[a+1,b+1,c+1]*fx
                out[i,j,k] = (c00*(1-fy)+c10*fy)*(1-fz)+(c01*(1-fy)+c11*fy)*fz

@njit(parallel=True, fastmath=True, cache=True)
def mac_correct(f, fwd, back, u, v, w, dt, out):
    nx, ny, nz = f.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                x = i - dt*u[i,j,k]; y = j - dt*v[i,j,k]; z = k - dt*w[i,j,k]
                a = int(min(max(x, 0.0), nx-1.001)); b = int(min(max(y, 0.0), ny-1.001)); c = int(min(max(z, 0.0), nz-1.001))
                lo = 1e9; hi = -1e9
                for p in range(2):
                    for q in range(2):
                        for r in range(2):
                            t = f[a+p,b+q,c+r]
                            if t < lo: lo = t
                            if t > hi: hi = t
                val = fwd[i,j,k] + 0.5*(f[i,j,k]-back[i,j,k])
                out[i,j,k] = min(max(val, lo), hi)

class Fluid:
    def __init__(s, shape, seed=1):
        s.sh = shape; s.rng = np.random.default_rng(seed)
        z = lambda: np.zeros(shape, np.float32)
        s.u, s.v, s.w, s.T, s.S = z(), z(), z(), z(), z()
        s.a, s.b = z(), z()
        kx = sfft.fftfreq(shape[0]).astype(np.float32)*2*np.pi
        ky = sfft.fftfreq(shape[1]).astype(np.float32)*2*np.pi
        kz = sfft.rfftfreq(shape[2]).astype(np.float32)*2*np.pi
        s.kx, s.ky, s.kz = np.sin(kx)[:,None,None], np.sin(ky)[None,:,None], np.sin(kz)[None,None,:]
        k2 = s.kx**2+s.ky**2+s.kz**2; k2[k2 < 1e-6] = 1e9; s.k2 = k2
        e = [np.minimum(np.arange(n), np.arange(n)[::-1])/6.0 for n in shape]
        s.edge = (np.clip(e[0],0,1)[:,None,None]*np.clip(e[1],0,1)[None,:,None]*np.clip(e[2],0,1)[None,None,:]).astype(np.float32)
    def adv(s, f, dt, sharp=True):
        o = np.empty_like(f)
        advect(f, s.u, s.v, s.w, dt, s.a)
        if not sharp: o[:] = s.a; return o
        advect(s.a, s.u, s.v, s.w, -dt, s.b)
        mac_correct(f, s.a, s.b, s.u, s.v, s.w, dt, o)
        return o
    def project(s, div=None):
        F = lambda q: sfft.rfftn(q, workers=4)
        U, V, W = F(s.u), F(s.v), F(s.w)
        d = 1j*(s.kx*U+s.ky*V+s.kz*W)
        if div is not None: d = d - F(div)
        p = -d/s.k2
        U -= 1j*s.kx*p; V -= 1j*s.ky*p; W -= 1j*s.kz*p
        I = lambda q: sfft.irfftn(q, s=s.sh, workers=4).astype(np.float32)
        s.u, s.v, s.w = I(U), I(V), I(W)
    def confine(s, eps):
        g = np.gradient
        cx = g(s.w, axis=1)-g(s.v, axis=2); cy = g(s.u, axis=2)-g(s.w, axis=0); cz = g(s.v, axis=0)-g(s.u, axis=1)
        m = np.sqrt(cx*cx+cy*cy+cz*cz)+1e-5
        nx, ny, nz = g(m, axis=0), g(m, axis=1), g(m, axis=2)
        l = np.sqrt(nx*nx+ny*ny+nz*nz)+1e-4; nx/=l; ny/=l; nz/=l
        s.u += eps*(ny*cz-nz*cy); s.v += eps*(nz*cx-nx*cz); s.w += eps*(nx*cy-ny*cx)
    def noise(s, sigma):
        n = gaussian_filter(s.rng.standard_normal(s.sh).astype(np.float32), sigma, mode='wrap'); return n/(n.std()+1e-9)
    def step(s, dt, sharp=True, div=None):
        u, v, w = s.adv(s.u, dt, sharp), s.adv(s.v, dt, sharp), s.adv(s.w, dt, sharp)
        T, S = s.adv(s.T, dt), s.adv(s.S, dt)
        s.u, s.v, s.w = u*s.edge, v*s.edge, w*s.edge
        s.T, s.S = np.maximum(T,0)*s.edge, np.maximum(S,0)*s.edge
        s.project(div)

def sheet(frames, size):
    fw, fh = size; im = np.zeros((fh*8, fw*8), np.float32)
    for n, f in enumerate(frames[:64]):
        f = np.flipud(f.T)                        # x,y -> row,col with y up
        f = zoom(f, (fh/f.shape[0], fw/f.shape[1]), order=1)[:fh,:fw]
        r, c = divmod(n, 8); im[r*fh:r*fh+fh, c*fw:c*fw+fw] = f
    return (np.clip(im,0,1)*255+.5).astype(np.uint8)
def save(im, path, q=80):
    Image.fromarray(im, 'L').save(path, 'WEBP', quality=q, method=6); print(path, im.shape, os.path.getsize(path)//1024, 'KB', flush=True)

def raymarch(S, T, sig, lights=True, heat_gain=1.0):
    """front (+z towards viewer) to back integration"""
    a = 1-np.exp(-sig*S); nz = S.shape[2]
    if lights:
        def tr(ax, flip):
            q = np.flip(S, ax) if flip else S
            c = np.cumsum(q, axis=ax)
            c = np.flip(c, ax) if flip else c
            return .65*np.exp(-sig*.55*c)+.35*np.exp(-sig*.14*c)
        R, Tp, Fr = tr(0, True), tr(1, True), tr(2, True)
    trn = np.ones(S.shape[:2], np.float32); o = np.zeros((4,)+S.shape[:2], np.float32); heat = np.zeros_like(trn)
    for k in range(nz-1, -1, -1):
        c = trn*a[:,:,k]
        if lights: o[0]+=c*R[:,:,k]; o[1]+=c*Tp[:,:,k]; o[2]+=c*Fr[:,:,k]
        if T is not None: heat += c*T[:,:,k]
        trn = trn*(1-a[:,:,k])
    A = 1-trn; d = np.maximum(A, 1e-3)
    return o[0]/d, o[1]/d, o[2]/d, A, heat/d*heat_gain

def fire(out):
    N = (96, 176, 96); f = Fluid(N, 3); X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) for n in N], indexing='ij')
    cx, cz = N[0]/2, N[2]/2; H, A = [], []; tot = 64+20; pre = 110
    ph = f.rng.uniform(0, 6.28, 12)
    for n in range(pre+tot):
        t = n*.06
        for sub in range(2):
            src = np.zeros(N, np.float32)
            for b in range(6):
                ang = b*1.05+.5*np.sin(t*.9+ph[b]); rad = 11+5*np.sin(t*1.7+ph[b+6])
                bx, bz = cx+rad*np.cos(ang), cz+rad*np.sin(ang); r = 9+2.5*np.sin(t*3.1+ph[b])
                src += np.exp(-(((X-bx)**2+(Z-bz)**2)/r**2+((Y-13)/4.5)**2))
            src = np.clip(src*1.25, 0, 1); k = 1-np.exp(-src*1.6)
            f.T = f.T*(1-k)+k*1.0; f.S = f.T
            f.v += f.T*.30
            f.T = np.maximum(f.T-.0085-.023*f.T**2, 0)
            if sub == 0: f.confine(.34)
            tn = f.noise(3)*.11; f.u += tn*f.T; f.w += np.roll(tn, 31, 0)*f.T
            f.step(1.0)
            for q in (f.u, f.v, f.w): q *= .992
        if n >= pre:
            e = np.clip((f.T-.16)/.55, 0, 1)
            _, _, _, a, h = raymarch(e*.9, np.clip(f.T*1.15, 0, 1), .20, False)
            H.append(h); A.append(a)
        if n % 30 == 0: print('fire', n, float(f.v.max()), float(f.T.max()), flush=True)
    top = np.clip((N[1]-8-np.arange(N[1]))/34.0, 0, 1)[None, :]**.7; base = np.clip((np.arange(N[1])-5)/9.0, 0, 1)[None, :]
    A = [a*top*base for a in A]
    for L in (H, A):                                # cross-fade tail into head so the sheet loops
        for i in range(20):
            s = (i+.5)/20; L[i] = L[i]*s+L[64+i]*(1-s)
    save(sheet(H, (128, 224)), f'{out}/fire_heat.webp', 76); save(sheet(A, (128, 224)), f'{out}/fire_alpha.webp', 80)

def blobs(f, X, Y, Z, c, R, n, r0, r1):
    d = np.zeros(f.sh, np.float32)
    for _ in range(n):
        v = f.rng.normal(size=3); v /= np.linalg.norm(v); q = f.rng.uniform(.1, 1)**.5*R
        p = c+v*q; r = f.rng.uniform(r0, r1)
        d = np.maximum(d, np.clip(1.6-np.sqrt((X-p[0])**2+(Y-p[1])**2+(Z-p[2])**2)/r*1.6, 0, 1))
    return d

def blast(out):
    n0 = 152; N = (n0,)*3; f = Fluid(N, 9); X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) for n in N], indexing='ij')
    c = np.array([n0/2, n0*.40, n0/2]); d = blobs(f, X, Y, Z, c, 11, 46, 4, 8)
    f.T = d.copy(); f.S = d*1.3; C = [[] for _ in range(4)]
    dx, dy, dz = X-c[0], Y-c[1], Z-c[2]; r = np.sqrt(dx*dx+dy*dy+dz*dz)+1e-3
    jag = np.clip(1+.50*f.noise(3.2)+.22*f.noise(8), .1, 2.4)
    sp = np.exp(-(r/19)**2)*5.6*jag
    f.u, f.v, f.w = sp*dx/r, sp*dy/r, sp*dz/r
    for n in range(64):
        for sub in range(2 if n > 6 else 3):
            k = n+sub*.4; div = None
            if k < 12: div = np.minimum(f.T, 1)*.50*np.exp(-k*.22)*np.clip(jag, .5, 1.6); div -= div.mean()
            f.v += f.T*.10+f.S*.006
            if sub == 0: f.confine(.42)
            tn = (f.noise(3)*.7+f.noise(7)*.6)*(.10+.30*np.exp(-n*.07)); f.u += tn*f.S; f.w += np.roll(tn, 40, 1)*f.S; f.v += np.roll(tn, 77, 2)*f.S
            f.step(1.0, True, div)
            f.T = np.maximum(f.T*(.972)-.0035, 0); f.S *= .9955
            for q in (f.u, f.v, f.w): q *= .982
        hot = np.clip(f.T*1.25, 0, 1)
        o = raymarch(f.S, hot, .15)
        C[0].append(o[0]); C[1].append(o[1]); C[2].append(o[4]); C[3].append(o[3])
        if n % 16 == 0: print('blast', n, float(f.v.max()), float(f.T.max()), float(f.S.max()), flush=True)
    fade = lambda n: 1-np.clip((n-44)/19, 0, 1)**1.4
    C[3] = [a*fade(n) for n, a in enumerate(C[3])]
    for ch, nm in zip(C, ('r', 'u', 'heat', 'alpha')): save(sheet(ch, (192, 192)), f'{out}/blast_{nm}.webp', 76)

def puff(out):
    n0 = 144; N = (n0,)*3; f = Fluid(N, 21); X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) for n in N], indexing='ij')
    c = np.array([n0/2]*3); d = blobs(f, X, Y, Z, c, 17, 60, 4, 10); f.S = d*1.2
    dx, dy, dz = X-c[0], Y-c[1], Z-c[2]; r = np.sqrt(dx*dx+dy*dy+dz*dz)+1e-3
    jag = np.clip(1+.65*f.noise(3)+.25*f.noise(8), .05, 2.8); sp = np.exp(-(r/25)**2)*5.4*jag
    f.u, f.v, f.w = sp*dx/r, sp*dy/r, sp*dz/r
    C = [[] for _ in range(4)]
    for n in range(64):
        for sub in range(2 if n < 20 else 1):
            k = n+sub*.5; div = None
            if k < 14: div = np.minimum(f.S, 1)*.30*np.exp(-k*.17)*np.clip(jag, .5, 1.6); div -= div.mean()
            f.confine(.36); tn = (f.noise(3)*.7+f.noise(7)*.6)*(.07+.30*np.exp(-n*.06)); f.u += tn*f.S; f.w += np.roll(tn, 40, 1)*f.S; f.v += np.roll(tn, 77, 2)*f.S+f.S*.006
            f.step(1.0, True, div); f.S *= .9965
            for q in (f.u, f.v, f.w): q *= .972
        o = raymarch(f.S, None, .105)
        for i in range(4): C[i].append(o[i])
        if n % 16 == 0: print('puff', n, float(abs(f.u).max()), float(f.S.max()), flush=True)
    for ch, nm in zip(C, ('r', 'u', 'f', 'alpha')): save(sheet(ch, (192, 192)), f'{out}/puff_{nm}.webp', 76)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'; out = sys.argv[2] if len(sys.argv) > 2 else 'assets'
    os.makedirs(out, exist_ok=True)
    for n, fn in (('fire', fire), ('blast', blast), ('puff', puff)):
        if what in (n, 'all'): fn(out)
