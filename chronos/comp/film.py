"""Master: timeline second -> finished 8-bit frame.   film.py stills t1,t2,..  |  film.py seg a b out.mp4 (frame range)  """
import time, subprocess
from core import *; from looks import ENVS; from actors import CAST; import hands as HD, fx as FX, watchpose as WP
LOOK0 = dict(ev=0., wb=(1.02, 1., .97), sat=1.16, contrast=1.22)
E_, H_ = {}, {}
def env(n):
    if n not in E_:
        if len(E_) > 1: E_.pop(next(iter(E_)))
        d = f'{SP}/renders/{n}'; full = len(glob_p(d)); E_[n] = Env(n, ENVS[n], d if full > 3 and not ('-d' in sys.argv and full < 14) else d + '_draft')
    return E_[n]
def glob_p(d): import glob; return glob.glob(d + '/p???.exr')
def hands(n):
    if n not in H_:
        if len(H_) > 1: H_.pop(next(iter(H_)))
        H_[n] = HD.Hands(n)
    return H_[n]
class V: pass
def gain(n): L_ = ENVS.get(n, LOOK0); return (2 ** L_['ev'] * np.array(L_['wb'], np.float32)).astype(np.float32)
def world(n, u, t, blur=True):
    """one destination at local time u, exposed for display; with camera-motion blur"""
    o = V()
    if n == 'intro':
        pos, R, fov = TL.cam('intro', max(0, u)); o.rgb = HD.study(u, R, fov) * gain(n); o.z = np.full((TL.H, TL.W), 4., np.float32); o.cam = mkcam(pos, R, fov); return o
    uc = min(u, TL.SEGD[n][1] - TL.SEGD[n][0] + TL.POST); c, z, cam, m = env(n).frame(uc, t=u + 20, dyn=CAST.get(n)); c = c.reshape(TL.H, TL.W, 3)
    if blur:
        h = .25 / TL.FPS; c0, c1 = mkcam(*TL.cam(n, uc - h)), mkcam(*TL.cam(n, uc + h)); x = np.empty_like(c); L.mblur(A(np.ascontiguousarray(c)), A(np.ascontiguousarray(z)), A(x), C.byref(mid(c0, cam)), C.byref(c1), 14); c = x
    o.rgb = c * gain(n); o.z = z.reshape(TL.H, TL.W); o.cam = cam; return o
def mid(c0, cam): return cam
def dof(n, u):
    """background blur radius (px) as the eye settles on the wrist"""
    s = WP.spath(n, u); return (5. + 13 * s) if n == 'intro' else 15. * float(WP.mj((s - .25) / .7)) if s > .25 else 0.
def watch_px(n, u): t, R, s = WP.live(n, min(u, TL.CAM[n]['watch'][1] + 1.2)); q, _ = HD.proj_rig(np.zeros((1, 3)), t, R, TL.W / 2 / math.tan(math.radians(20))); return q[0]
TR = dict(T1=('intro', 'florida', FX.t_lens), T2=('florida', 'devonian', FX.t_shaft), T3=('devonian', 'future', FX.t_stars), T4=('future', 'brooklyn', FX.t_lattice), T5=('brooklyn', 'iceland', FX.t_freeze))
def look(n): L_ = ENVS.get(n, LOOK0); return L_.get('sat', 1.12), L_.get('contrast', 1.08)
def frame(t, fr=0):
    seg = next(s for s in TL.SEG if s[1] <= t < s[2] + 1e-6); n, a, b = seg
    if n in TR:
        A0, B0, fn = TR[n]; tau = t - a; T = b - a; p = tau / T; ua = TL.SEGD[A0][1] - TL.SEGD[A0][0] + tau; ub = t - TL.SEGD[B0][0]; wa = world(A0, ua, t) if p < .72 or n in ('T1', 'T5') and p < .9 else None; wb = world(B0, ub, t) if p > .04 else None; wa, wb = wa or wb, wb or wa
        r = dof(A0, ua); 
        if p < .72 or wa is not wb: wa.rgb = HD.defocus(wa.rgb, r) if r > .6 else wa.rgb
        ka = [np.array(TL.cam(A0, ua)[1]), TL.cam(B0, ub)[1]]; m_ = float(FX.sm(.25, .75, p)); U, _, Vt = np.linalg.svd(ka[0] * (1 - m_) + ka[1] * m_); fa, fb = TL.cam(A0, ua)[2], TL.cam(B0, ub)[2]; ctx = dict(c=watch_px(A0, ua), t=t, fr=fr, cam=mkcam((0, 0, 0), U @ Vt, fa + (fb - fa) * m_)); x = fn(p, tau, wa, wb, ctx); g = gain(A0); lt = float(g.mean()); x = hands(A0).render(x, ua, t, light=lt * (1 - .45 * min(1, p * 3)) , power=1.0); fl = math.exp(-((tau - .02) / .07) ** 2) * .5; x = x + fl * np.array([.5, .7, .9], np.float32); k = float(FX.sm(.35, .9, p)); (s1, c1), (s2, c2) = look(A0), look(B0); sat, con = s1 + (s2 - s1) * k, c1 + (c2 - c1) * k
    else:
        u = t - a; w = world(n, u, t); x = w.rgb; r = dof(n, u); x = HD.defocus(x, r) if r > .6 else x; s = WP.spath(n, u); x = x * (1 - .18 * s); x = hands(n).render(x, u, t, light=float(gain(n).mean())) if s > .02 else x; sat, con = look(n)
    fade = float(WP.mj(t / 1.3)) * (1 - float(WP.mj((t - (TL.DUR - 2.2)) / 1.9))); return finish(x * fade, 0., (1, 1, 1), fr, sat, con)
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        out = []
        for t in map(float, sys.argv[2].split(',')): t0 = time.time(); y = frame(t, int(t * 24)); out.append(y); print('%.2f  %.2fs  mean %.0f' % (t, time.time() - t0, y.mean()), flush=True)
        nm = sys.argv[3] if len(sys.argv) > 3 and not sys.argv[3].startswith('-') else 'film'
        if len(out) == 1: cv2.imwrite(f'{SP}/tests/{nm}.jpg', out[0][..., ::-1], [1, 94])
        else: o = [cv2.resize(q, (960, 540), interpolation=cv2.INTER_AREA) for q in out]; o += [o[0] * 0] * (len(o) % 2); cv2.imwrite(f'{SP}/tests/{nm}.jpg', np.vstack([np.hstack(o[i:i + 2]) for i in range(0, len(o), 2)])[..., ::-1], [1, 90])
    else:
        a, b, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{TL.W}x{TL.H}', '-r', str(TL.FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '8', '-threads', '1', '-pix_fmt', 'yuv420p', out + '.part.mp4'], stdin=subprocess.PIPE)
        t0 = time.time()
        for f in range(a, b):
            ff.stdin.write(frame((f + .5) / TL.FPS, f).tobytes())
            if f % 24 == 0: print(f'{out} {f - a}/{b - a} {(time.time() - t0) / max(1, f - a + 1):.2f}s/f', flush=True)
        ff.stdin.close(); ff.wait(); os.replace(out + '.part.mp4', out); print('SEG', out, 'done', flush=True)
