"""Pictures for the blogs & journals pack.   python3 tools/assets/site_blogs.py [jot|squid|molly|dave|bill|mill|all]
Includes a small hand-drawn stroke alphabet (HAND) used for comic lettering, school worksheets and signs, and a wobbly pen."""
from lib import *
import sys
# ── an alphabet somebody drew ── (width, strokes). L = straight, C = curved through the points, D = dot. y: 0 cap line, 1 baseline.
_H = {
'A':(.72,'L 0,1 .36,0 .72,1|L .13,.64 .6,.62'),'B':(.58,'L 0,0 0,1|C 0,.02 .38,0 .5,.22 .36,.46 .02,.48|C .02,.48 .46,.48 .58,.74 .42,.98 0,1'),'C':(.66,'C .64,.2 .46,0 .16,.12 0,.5 .14,.9 .42,1 .66,.8'),'D':(.64,'L 0,0 0,1|C 0,0 .4,.04 .64,.46 .46,.88 0,1'),
'E':(.52,'L .52,0 0,0 0,1 .54,1|L 0,.48 .42,.46'),'F':(.5,'L .52,0 0,0 0,1|L 0,.48 .4,.46'),'G':(.7,'C .64,.16 .42,0 .12,.14 0,.52 .14,.9 .44,1 .68,.82|L .68,.82 .7,.55 .42,.55'),'H':(.6,'L 0,0 0,1|L .6,0 .6,1|L 0,.5 .6,.48'),
'I':(.06,'L .03,0 .03,1'),'\x01':(.4,'L .2,0 .2,1|L 0,0 .4,0|L 0,1 .4,1'),'J':(.46,'L .46,0 .46,.7|C .46,.7 .4,.98 .18,1 0,.8'),'K':(.56,'L 0,0 0,1|L .54,0 .02,.56|L .16,.42 .58,1'),'L':(.48,'L 0,0 0,1 .5,1'),
'M':(.8,'L 0,1 .08,0 .4,.7 .72,0 .8,1'),'N':(.6,'L 0,1 0,0 .6,1 .6,0'),'O':(.74,'C .36,0 .06,.2 0,.55 .16,.93 .42,1 .7,.8 .74,.42 .58,.06 .34,0'),'P':(.54,'L 0,0 0,1|C 0,.02 .42,0 .56,.26 .4,.52 0,.56'),'Q':(.76,'C .36,0 .06,.2 0,.55 .16,.93 .42,1 .7,.8 .74,.42 .58,.06 .34,0|L .44,.72 .76,1.06'),
'R':(.58,'L 0,0 0,1|C 0,.02 .42,0 .56,.26 .4,.5 0,.54|L .2,.54 .6,1'),'S':(.55,'C .54,.14 .34,-.02 .06,.12 .06,.34 .3,.48 .54,.64 .52,.9 .24,1.02 0,.86'),'T':(.64,'L 0,0 .66,0|L .33,0 .33,1'),'U':(.6,'C 0,0 0,.5 .06,.88 .3,1 .54,.88 .6,.5 .6,0'),
'V':(.66,'L 0,0 .34,1 .68,0'),'W':(.9,'L 0,0 .2,1 .45,.3 .7,1 .9,0'),'X':(.6,'L 0,0 .6,1|L .6,0 0,1'),'Y':(.62,'L 0,0 .32,.5|L .64,0 .22,1'),'Z':(.58,'L 0,0 .58,0 0,1 .6,1'),
'0':(.58,'C .28,0 .04,.22 0,.55 .12,.93 .32,1 .54,.8 .58,.42 .46,.06 .26,0'),'1':(.24,'L .02,.2 .2,0 .2,1'),'2':(.54,'C 0,.22 .14,0 .46,.04 .5,.32 .24,.7 0,1|L 0,1 .56,.98'),'3':(.52,'C 0,.1 .3,-.02 .5,.2 .2,.46|C .2,.46 .56,.54 .5,.9 .2,1.02 0,.86'),
'4':(.56,'L .42,1 .42,0 0,.66 .58,.66'),'5':(.52,'L .5,0 .08,0 .04,.42|C .04,.42 .36,.34 .56,.62 .4,.96 0,.94'),'6':(.5,'C .46,.02 .1,.3 0,.7 .22,1 .5,.8 .4,.5 .04,.62'),'7':(.52,'L 0,0 .54,0 .18,1'),'8':(.54,'C .28,.46 .04,.24 .28,0 .5,.22 .28,.46 0,.74 .28,1.02 .56,.76 .28,.46'),'9':(.5,'C .5,.3 .28,.52 .02,.36 .14,.04 .42,.02 .5,.3 .42,.7 .2,1'),
'.':(.08,'D .04,.98'),',':(.1,'L .08,.9 .0,1.14'),'!':(.08,'L .04,0 .04,.7|D .04,.98'),'?':(.5,'C 0,.2 .2,0 .48,.14 .44,.4 .22,.56 .22,.72|D .22,.98'),"'":(.08,'L .05,0 .03,.22'),'"':(.26,'L .05,0 .03,.22|L .22,0 .2,.22'),'-':(.4,'L 0,.54 .38,.52'),':':(.08,'D .04,.4|D .04,.95'),
'(':(.24,'C .24,-.06 .02,.3 .02,.7 .24,1.1'),')':(.24,'C 0,-.06 .22,.3 .22,.7 0,1.1'),'/':(.44,'L .44,0 0,1.04'),'$':(.55,'C .54,.2 .34,.08 .06,.16 .06,.36 .3,.48 .54,.64 .5,.86 .24,.94 0,.84|L .28,-.08 .28,1.1'),'%':(.7,'L .64,0 .04,1|C .14,.02 0,.16 .14,.32 .28,.16 .14,.02|C .56,.68 .42,.84 .56,1 .7,.84 .56,.68'),'&':(.66,'C .64,1 .1,.3 .26,0 .44,.16 .04,.66 .2,1 .5,.92 .64,.56'),'+':(.5,'L .25,.26 .25,.78|L 0,.52 .5,.52'),'=':(.46,'L 0,.38 .46,.38|L 0,.64 .46,.64'),'#':(.6,'L .2,0 .12,1|L .48,0 .4,1|L 0,.34 .6,.34|L 0,.66 .58,.66'),'*':(.4,'L .2,.06 .2,.5|L 0,.16 .4,.4|L .4,.16 0,.4'),'~':(.5,'C 0,.56 .14,.42 .34,.58 .5,.44'),'_':(.6,'L 0,1.02 .6,1.02'),
'a':(.5,'C .46,.52 .2,.4 0,.7 .14,1 .42,.9 .48,.55|L .48,.45 .5,1'),'b':(.48,'L 0,0 0,1|C 0,.62 .28,.4 .5,.68 .3,1 0,.92'),'c':(.44,'C .44,.52 .2,.4 0,.7 .2,1 .46,.9'),'d':(.5,'C .46,.56 .2,.4 0,.7 .16,1 .46,.86|L .48,0 .5,1'),'e':(.46,'C .02,.7 .44,.68 .4,.44 .14,.42 0,.7 .16,1 .46,.9'),'f':(.36,'C .4,.06 .2,0 .16,.25 .16,1|L 0,.44 .36,.44'),'g':(.5,'C .46,.54 .2,.4 0,.68 .16,.94 .46,.84|C .48,.45 .5,1.1 .36,1.36 .04,1.26'),'h':(.46,'L 0,0 0,1|C 0,.65 .22,.42 .42,.55 .44,1'),'i':(.06,'L .03,.45 .03,1|D .03,.2'),'j':(.2,'C .2,.45 .22,1.1 .12,1.34 -.08,1.28|D .2,.2'),'k':(.44,'L 0,0 0,1|L .4,.45 .02,.74|L .14,.68 .44,1'),'l':(.05,'L .02,0 .02,1'),'m':(.7,'L 0,.45 0,1|C 0,.6 .2,.42 .32,.55 .34,1|C .34,.6 .54,.42 .68,.55 .7,1'),'n':(.46,'L 0,.45 0,1|C 0,.62 .22,.42 .42,.55 .44,1'),'o':(.48,'C .22,.42 0,.58 .04,.9 .26,1 .48,.84 .44,.5 .22,.42'),'p':(.48,'L 0,.45 0,1.36|C 0,.6 .28,.4 .5,.68 .3,1 0,.92'),'q':(.5,'C .46,.54 .2,.4 0,.68 .16,.96 .46,.86|L .48,.45 .5,1.36'),'r':(.34,'L 0,.45 0,1|C 0,.66 .16,.44 .34,.46'),'s':(.38,'C .38,.5 .14,.4 .04,.58 .34,.76 .32,.98 0,.94'),'t':(.36,'L .16,.12 .16,.9 .34,1|L 0,.44 .36,.44'),'u':(.46,'C 0,.45 0,.8 .16,1 .4,.86 .44,.45|L .44,.45 .46,1'),'v':(.44,'L 0,.45 .22,1 .44,.45'),'w':(.68,'L 0,.45 .16,1 .34,.55 .5,1 .68,.45'),'x':(.42,'L 0,.45 .42,1|L .42,.45 0,1'),'y':(.46,'L 0,.45 .24,.96|L .46,.45 .08,1.36'),'z':(.44,'L 0,.45 .42,.45 0,1 .44,1'),' ':(.34,'')}
HAND = {c: (w, [(s[0], [tuple(map(float, p.split(','))) for p in s[2:].split()]) for s in st.split('|') if s]) for c, (w, st) in _H.items()}
def spline(P, n=9, closed=False):
    P = [np.array(p, float) for p in P]; N = len(P)
    if N < 3 and not closed: return [tuple(p) for p in P]
    g = (lambda i: P[i % N]) if closed else (lambda i: P[min(max(i, 0), N - 1)]); o = []
    for i in range(N if closed else N - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.linspace(0, 1, n, endpoint=False): o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    if not closed: o.append(tuple(P[-1]))
    return o
class Pen:
    """Draws at k× on a big canvas with a hand that is not quite steady."""
    def __init__(s, w, h, k=3, bg='#ffffff', seed=1, wob=.55): s.k = k; s.w, s.h = w, h; s.im = Image.new('RGBA', (w * k, h * k), (rgb(bg) + (255,)) if bg else (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im); s.r = random.Random(seed); s.wob = wob
    def _w(s, P, a=None):
        a = s.wob if a is None else a
        if not a: return [(x * s.k, y * s.k) for x, y in P]
        p1, p2, p3, p4 = [s.r.random() * 6.28 for _ in range(4)]; o = []; L = 0; q = P[0]
        for x, y in P: L += math.hypot(x - q[0], y - q[1]); q = (x, y); o.append(((x + a * (math.sin(L / 17 + p1) * .7 + math.sin(L / 6.1 + p2) * .35)) * s.k, (y + a * (math.sin(L / 15 + p3) * .7 + math.sin(L / 5.3 + p4) * .35)) * s.k))
        return o
    def _sub(s, P):
        o = [P[0]]
        for a, b in zip(P, P[1:]):
            n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); o += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
        return o
    def _stroke(s, Q, w, c):
        W = max(1, round(w * s.k)); c = rgb(c) + (255,); s.d.line(Q, fill=c, width=W, joint='curve'); r = W / 2
        for x, y in (Q[0], Q[-1]): s.d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    def line(s, P, w=1.6, c='#111111', curve=False, a=None): s._stroke(s._w(spline(P) if curve else s._sub(P), a), w, c); return s
    def shape(s, P, fill=None, w=1.6, c='#111111', curve=True, a=None):
        Q = s._w(spline(P, closed=True) if curve else s._sub(list(P) + [P[0]]), a)
        if fill: s.d.polygon(Q, fill=rgb(fill) + (255,))
        if w: s._stroke(Q + [Q[0]], w, c)
        return s
    def rect(s, x, y, w, h, fill=None, lw=1.6, c='#111111', a=None): return s.shape([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], fill, lw, c, False, a)
    def ell(s, x, y, rx, ry, fill=None, w=1.6, c='#111111', a=None): return s.shape([(x + rx * math.cos(t), y + ry * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)[:-1]], fill, w, c, True, .3 if a is None else a)
    def dot(s, x, y, r, c='#111111'): k = s.k; s.d.ellipse(((x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k), fill=rgb(c) + (255,)); return s
    def tent(s, P, r0=4.6, r1=1.6, fill='#f0806a', out='#111111', ol=1.35):
        Q = spline(P, 14); n = len(Q)
        for g, c in ((ol, out), (0, fill)):
            for i, (x, y) in enumerate(Q): s.dot(x, y, r0 + (r1 - r0) * i / max(1, n - 1) + g, c)
        return s
    def hw(s, t, z): return sum(HAND.get(c, HAND['-'])[0] * z + z * .2 for c in s._prep(t)) - z * .2
    def _prep(s, t):
        o = list(t)
        for i, c in enumerate(o):
            if c == 'I' and (i == 0 or not o[i - 1].isalpha()) and (i == len(o) - 1 or not o[i + 1].isalpha()): o[i] = '\x01'
        return o
    def write(s, t, x, y, z=9, w=1.35, c='#111111', j=.05, align='c', lh=1.42):
        """Hand lettering. x is the centre (align c) or left edge (align l); y is the top of the first line."""
        for ln in t.split('\n'):
            X = x - s.hw(ln, z) / 2 if align == 'c' else x; dy = 0
            for ch in s._prep(ln):
                W, st = HAND.get(ch, HAND['-']); dy = s.r.uniform(-j, j) * z * .6; sc = z * (1 + s.r.uniform(-j, j) * .6); sl = s.r.uniform(-j, j) * .8
                for k, P in st:
                    Q = [(X + (px + (1 - py) * sl) * sc, y + dy + py * sc) for px, py in P]
                    if k == 'D': s.dot(*Q[0], w * .72, c)
                    else: s._stroke([(a * s.k, b * s.k) for a, b in (spline(Q, 7) if k == 'C' else Q)], w, c)
                X += W * z + z * .2
            y += z * lh
        return s
    def out(s): return s.im.resize((s.w, s.h), Image.LANCZOS)
A = 'assets/sites/'
def cap(im, t, size=9, c='#ffffff', o='#000000'): im = im.convert('RGBA'); T = text(t, 'Verdana Bold', size, c, outline=o, aa=False, pad=1); put(im, T, 'c', im.height - T.height - 2); return im
def frame(im, c='#000000'): d = ImageDraw.Draw(im); d.rectangle((0, 0, im.width - 1, im.height - 1), outline=rgb(c) + ((255,) if im.mode == 'RGBA' else ())); return im
INK = '#111111'
SECTIONS = {}
def section(f): SECTIONS[f.__name__] = f; return f

@section
def jot():
    J = A + 'jotjournal/'
    # legal pad header, logo, Gerald
    p = Pen(8, 84, 3, '#fff6b4', wob=0); [p.d.line((0, y * 3, 24, y * 3), fill=(150, 190, 220, 255), width=3) for y in range(14, 84, 14)]; gif(p.out(), J + 'jj_lines.gif', colors=12, transparent=False)
    p = Pen(380, 84, 3, '#fff6b4', 4, .5); [p.line([(0, y), (380, y)], 1, '#96bedc', a=0) for y in range(14, 84, 14)]; p.line([(44, 0), (44, 84)], 1, '#e07070', a=0); p.line([(47, 0), (47, 84)], 1, '#e07070', a=0)
    p.write('JotJournal', 60, 20, 38, 4.4, '#1c3f90', .07, 'l'); p.shape([(302, 66), (360, 30), (367, 41), (309, 77)], '#f2b233', 1.5, '#4a2a10', False); p.shape([(302, 66), (309, 77), (291, 79)], '#f0d8b0', 1.5, '#4a2a10', False); p.shape([(360, 30), (367, 41), (374, 37), (367, 26)], '#e88a90', 1.5, '#4a2a10', False); p.dot(293, 78, 1.8, '#1c3f90'); p.line([(60, 74), (120, 71), (200, 75), (286, 79)], 2, '#1c3f90', True)
    gif(p.out(), J + 'jj_logo.gif', colors=48, transparent=False)
    p = Pen(160, 48, 3, '#ffffff', 2); p.rect(2, 2, 156, 44, '#7a3b12', 2, '#4a2008'); p.write('START A JOURNAL', 80, 10, 11, 1.8, '#fff2b0'); p.write("(it's free)", 80, 27, 10, 1.5, '#ffffff'); gif(p.out(), J + 'jj_signup.gif', colors=24, transparent=False)
    p = Pen(40, 54, 3, '#fffdea', 3); p.rect(5, 4, 28, 46, '#e4d8bc', 1.5); p.rect(9, 9, 20, 5, '#cfc0a0', 1); p.rect(9, 17, 20, 5, '#cfc0a0', 1); p.dot(25, 11, 1, '#40b040'); p.line([(13, 30), (13, 33)], 2); p.line([(24, 30), (24, 33)], 2); p.line([(13, 39), (18, 42), (25, 38)], 1.5, curve=True); gif(p.out(), J + 'jj_gerald.gif', colors=20, transparent=False)
    jpg(digicam(photo(1068, 260, 195, .5, .9, 1.1), stamp="10 5 '04", flash=.4, warm=.7, soft=.7, sat=.8), J + 'jj_desk.jpg', 45)
    # tiny icons
    gif(px(['....oooo.......','...oyyyyo......','...oyyyyo......','...oyyyyo......','....oooo.......','..oobbbboo.....','.obbbbbbbbo....','.obbbbbbbbo.pp.','.obbbbbbbbopyp.','.obbbbbbbopyp..','.obbbbbbopyp...','.ooooooo.pp....'], {'o': '#1c3f6a', 'y': '#ffe0b0', 'b': '#4a80c8', 'p': '#803010'}), J + 'ic_user.gif')
    gif(px(['...oo....oo....','..oyyo..oyyo...','..oyyo..oyyo...','...oo....oo....','..obbo..orro...','.obbbbooorrro..','.obbbboyyorro..','.obbbboyyorro..','..oooogggooo...','.....ogggo.....','.....ogggo.....','.....ooooo.....'], {'o': '#333333', 'y': '#ffe0b0', 'b': '#4a80c8', 'r': '#c85a4a', 'g': '#6aa84a'}), J + 'ic_comm.gif')
    for n, c in (('ic_lock', '#e0a820'), ('ic_priv', '#b03030')): gif(px(['....kkkkk.....','...kk...kk....','...k.....k....','...k.....k....','..kkkkkkkkk...','..kcccccccck..'.replace('ck..', 'k...'), '..kccckccck...','..kcckkkcck...','..kccckccck...','..kccckccck...','..kccccccck...','..kkkkkkkkk...'], {'k': '#443010', 'c': c}), J + n + '.gif')
    # mood icons: five sets of little things with faces
    EX = 'happy laugh sad angry tired blah scared think sick love hungry awake glimble'.split()
    BASE = {'face': ('#ffd83a', '#7a5a00'), 'heart': ('#ff9ac8', '#b02870'), 'kitty': ('#cdbcff', '#6a50b0'), 'skull': ('#d8d0d0', '#2a1010'), 'tape': ('#5a6670', '#14181c')}
    for th, (fc, lc) in BASE.items():
        for ex in EX:
            p = Pen(18, 18, 5, None, 1, 0); ey = 7.6; d = '#111111' if th != 'tape' else '#f4efe2'
            if th == 'face': p.ell(9, 9, 7.6, 7.6, fc, 1.1, lc)
            elif th == 'heart': p.shape([(9, 16.6), (2, 9.5), (1.6, 5), (4.6, 2), (9, 4.4), (13.4, 2), (16.4, 5), (16, 9.5)], fc, 1.1, lc); ey = 7.4
            elif th == 'kitty': p.shape([(2, 1.5), (6.5, 4), (11.5, 4), (16, 1.5), (16.6, 10), (13, 16), (5, 16), (1.4, 10)], fc, 1.1, lc, False); ey = 8.6
            elif th == 'skull': p.shape([(9, 1), (16, 4), (16.6, 9.5), (13.4, 12.6), (13, 16.6), (5, 16.6), (4.6, 12.6), (1.4, 9.5), (2, 4)], fc, 1.1, lc); ey = 7.4
            else: p.rect(1, 3, 16, 12, fc, 1.1, lc); p.rect(3, 4.6, 12, 8.8, '#2a3238', 0); ey = 7.6
            L, R, M = 6.1, 11.9, ey + 4.3
            if ex in ('happy', 'hungry', 'love', 'awake'): [p.dot(x, ey, 1.25 if ex != 'awake' else .9, d) for x in (L, R)]
            if ex == 'awake': [p.ell(x, ey, 2.3, 2.5, '#ffffff', .7, '#111111').dot(x, ey, 1, '#111111') for x in (L, R)]; p.dot(9, M + .4, 1.1, d)
            if ex == 'happy': p.line([(6, M - .8), (9, M + 1.2), (12, M - .8)], 1, d, True)
            if ex == 'laugh': [p.line([(x - 1.6, ey + .6), (x, ey - 1), (x + 1.6, ey + .6)], 1, d, True) for x in (L, R)]; p.shape([(5.6, M - 1.2), (12.4, M - 1.2), (11, M + 2), (7, M + 2)], '#a02020', .7, d)
            if ex == 'sad': [p.dot(x, ey, 1.2, d) for x in (L, R)]; p.line([(6, M + 1.3), (9, M - .5), (12, M + 1.3)], 1, d, True); p.dot(R + .8, ey + 2.8, 1, '#4a90e0')
            if ex == 'angry': [p.dot(x, ey + .6, 1.2, d) for x in (L, R)]; p.line([(4, ey - 2.6), (7.6, ey - .8)], 1.1, d); p.line([(14, ey - 2.6), (10.4, ey - .8)], 1.1, d); p.line([(6.4, M + 1), (11.6, M + 1)], 1.1, d)
            if ex == 'tired': [p.line([(x - 1.7, ey), (x, ey + .9), (x + 1.7, ey)], 1, d, True) for x in (L, R)]; p.ell(9, M + .6, 1.3, 1.1, '#802020', .6, d)
            if ex == 'blah': [p.dot(x, ey, 1.1, d) for x in (L, R)]; p.line([(6.2, M + .4), (11.8, M + .4)], 1, d)
            if ex == 'scared': [p.ell(x, ey, 2, 2.3, '#ffffff', .7, '#111111').dot(x, ey + .4, .8, '#111111') for x in (L, R)]; p.line([(5.6, M + 1), (7.2, M), (9, M + 1), (10.8, M), (12.4, M + 1)], .9, d)
            if ex == 'think': p.dot(L, ey - .6, 1.1, d); p.dot(R, ey - .6, 1.1, d); p.line([(10, ey - 3.3), (14, ey - 2.9)], .9, d); p.line([(7.4, M + .8), (11.8, M)], 1, d)
            if ex == 'sick': p.ell(9, 9, 7.6, 7.6, '#b8d860', 1.1, '#5a7a10') if th == 'face' else 0; [(p.line([(x - 1.3, ey - 1.3), (x + 1.3, ey + 1.3)], .9, d), p.line([(x + 1.3, ey - 1.3), (x - 1.3, ey + 1.3)], .9, d)) for x in (L, R)]; p.line([(5.8, M + .6), (7.6, M - .2), (9.4, M + .8), (12, M)], 1, d, True)
            if ex == 'love': p.line([(6, M - .8), (9, M + 1.2), (12, M - .8)], 1, d, True); [p.dot(x, M - 1.4, 1.1, '#ff5a7a') for x in (3.6, 14.4)]
            if ex == 'hungry': p.line([(6, M - .6), (9, M + .8), (12, M - .6)], 1, d, True); p.shape([(9.4, M + .2), (12.2, M - .4), (12, M + 2.6), (10.2, M + 2.8)], '#ff7070', .6, '#802020')
            if ex == 'glimble': p.dot(L, ey - 1, 1.6, d); p.dot(R, ey + 1, .8, d); p.line([(5.4, M + 1.2), (7.4, M - .6), (9.4, M + 1.6), (12.6, M - .4)], 1, d, True); p.line([(12, 1.8), (14, .6), (15, 2.2), (17, 1)], .8, lc, True)
            gif(p.out(), f'{J}mood_{th}_{ex}.gif', colors=20)
    # userpics
    def up(n, im): gif(frame(im.convert('RGBA')), f'{J}up_{n}.gif', colors=48, transparent=False)
    p = Pen(80, 80, 4, '#8a9aa4', 3, .4); p.rect(8, 22, 64, 38, '#20262c', 2); p.rect(15, 28, 50, 15, '#f4efe2', 1.2); [p.rect(15, 43 + i * 3, 50, 3, c, 0) for i, c in enumerate(('#e0a030', '#c8541c', '#802c14'))]; p.write('HERBIE', 40, 31, 9, 1.4); p.ell(27, 54, 3.4, 3.4, '#e8e0cc', 1); p.ell(53, 54, 3.4, 3.4, '#e8e0cc', 1); up('tape', cap(p.out(), 'just the one', 8))
    p = Pen(80, 80, 4, '#cfe4e6', 6, .4); p.shape([(14, 26), (10, 48), (20, 68), (60, 68), (70, 48), (66, 26)], '#9ccbd6', 2); p.ell(40, 26, 26, 5, '#bfe0e6', 1.6); p.shape([(28, 46), (42, 39), (52, 46), (42, 54)], '#b02848', 1.4); p.shape([(30, 46), (16, 36), (20, 47), (15, 58)], '#d04868', 1.3); p.dot(46, 45, 1.4, '#ffffff'); p.dot(46.3, 45, .8); [p.ell(56 + i * 2, 38 - i * 5, 1.6, 1.6, None, .8, '#ffffff') for i in range(3)]; up('fish', cap(p.out(), 'Deposit', 9))
    up('mug', cap(digicam(photo(755, 80, 80, .5, .5, 1.1), soft=.2, sat=.4, dark=.8), 'no.', 11))
    p = Pen(80, 80, 4, '#301850', 2, .4); [p.dot(random.Random(i).uniform(4, 76), random.Random(i + 50).uniform(4, 76), .9, '#ffffff') for i in range(26)]; p.shape([(32, 30), (48, 26), (52, 44), (36, 48)], '#fff0a0', 1.6, INK, False); p.shape([(30, 32), (8, 30), (12, 48), (33, 46)], '#a0d8ff', 1.4, INK, False); p.shape([(50, 28), (72, 20), (76, 38), (52, 42)], '#a0d8ff', 1.4, INK, False); p.line([(41, 28), (38, 14)], 1.4); p.dot(38, 13, 2.4, '#ff60b0'); up('sat', cap(p.out(), 'beep', 9, '#ffb0e0'))
    p = Pen(80, 80, 4, '#ff90c8', 2, .4); p.ell(40, 36, 24, 24, '#ffe0c8', 1.8); p.line([(24, 26), (36, 32)], 3); p.line([(56, 26), (44, 32)], 3); p.dot(33, 36, 2.6); p.dot(47, 36, 2.6); p.line([(30, 50), (36, 46), (44, 50), (50, 46)], 2, curve=True); p.shape([(14, 34), (20, 10), (40, 6), (60, 10), (66, 34), (56, 18), (40, 20), (24, 18)], '#6a3018', 1.6); up('grr', cap(p.out(), 'GRRR', 11, '#ffffff', '#c01060'))
    p = Pen(80, 80, 4, '#fff0f8', 5, .5); p.shape([(40, 66), (14, 38), (14, 20), (28, 12), (40, 22), (52, 12), (66, 20), (66, 38)], '#ff4090', 2, '#a01060'); p.line([(24, 26), (28, 19)], 3, '#ffc0e0'); up('heart', p.out())
    up('candle', ImageChops.multiply(digicam(photo(494, 80, 80, .5, .55, 1.8), sat=1.4), Image.new('RGB', (80, 80), (255, 210, 190))))
    up('moon', digicam(photo(884, 80, 80, .28, .3, 1.7), sat=.5, dark=.9))
    p = Pen(80, 80, 4, '#d8f0ff', 2, .4); p.shape([(26, 14), (44, 14), (46, 44), (60, 50), (60, 58), (24, 58)], '#ffffff', 2); p.line([(28, 58), (28, 66)], 1.6); p.line([(54, 58), (54, 66)], 1.6); p.line([(20, 66), (62, 66), (67, 61)], 2.4, '#60708a'); [p.line([(44, 22 + i * 7), (36, 24 + i * 7)], 1.3, '#d060c0') for i in range(3)]; up('skate', cap(p.out(), 'axel!!', 9, '#a040c0', '#ffffff'))
    p = Pen(80, 80, 4, '#ffffff', 2, .5); p.rect(5, 5, 70, 70, '#fff6a0', 2.4, '#d02020'); p.write('READ\nTHE\nRULES', 40, 13, 15, 2.6, '#d02020'); up('rules', p.out())
    p = Pen(80, 80, 4, '#b8c8d4', 2, .4); p.ell(40, 46, 32, 16, '#e04830', 2); p.ell(40, 43, 25, 11, '#f8f4ec', 1.6); [p.ell(24 + (i * 13) % 34, 39 + (i * 5) % 9, 2.6, 2, '#e0a040', 1) for i in range(11)]; p.line([(56, 40), (74, 18)], 3, '#808890'); up('frisbee', cap(p.out(), 'breakfast', 8))
    p = Pen(80, 80, 4, '#e8ecd8', 7, .5); p.ell(38, 44, 25, 24, '#a03828', 2); [p.line([(16 + i * 6, 34 + i * 2), (36, 26 + i * 6), (60 - i, 40 + i * 6)], 1.1, '#601810', True) for i in range(5)]; p.line([(10, 12), (58, 64)], 2.4, '#c8a060'); p.line([(70, 12), (22, 66)], 2.4, '#c8a060'); p.dot(10, 12, 3, '#604020'); p.dot(70, 12, 3, '#604020'); up('yarn', p.out())
    p = Pen(80, 80, 4, '#f6ead6', 2, .5); p.shape([(8, 44), (14, 30), (40, 24), (66, 30), (72, 44)], '#d89840', 2); p.shape([(6, 46), (20, 52), (34, 46), (48, 52), (62, 46), (74, 48), (72, 54), (8, 54)], '#68a040', 1.4); p.rect(8, 53, 64, 5, '#c83828', 1.2); p.shape([(8, 59), (72, 59), (66, 70), (14, 70)], '#d89840', 2); [p.line([(24 + i * 11, 30), (28 + i * 11, 36)], 1.2, '#8a5010') for i in range(4)]; up('sub', p.out())
    im = canvas(80, 80, '#90d820'); put(im, text('?', 'Arial Black', 62, '#ffffff', shadow='#3a6a00', pad=2), 'c', 'c'); up('quiz', im)
    p = Pen(80, 80, 4, '#ecdcb0', 2, .5); p.shape([(20, 62), (34, 40), (58, 10), (68, 8), (64, 24), (44, 48), (26, 60)], '#ffffff', 1.8, '#4a2f16'); p.line([(14, 70), (34, 46), (64, 12)], 1.6, '#4a2f16', True); p.line([(14, 71), (30, 74), (44, 70), (60, 73)], 1.4, '#4a2f16', True); up('quill', p.out())
    im = canvas(80, 80, '#7a4a8c'); put(im, text('Q', 'Georgia Bold', 62, '#ffe9a8', shadow='#3a1a4a', pad=2), 'c', 'c'); up('q', im)
    p = Pen(80, 80, 4, '#fff6b4', 2, .5); [p.line([(0, y), (80, y)], 1, '#96bedc', a=0) for y in range(12, 80, 12)]; p.line([(12, 0), (12, 80)], 1, '#e07070', a=0); p.write('Jot!', 46, 24, 30, 4, '#1c3f90'); up('jj', p.out())
    # Mim: a videotape label
    bg = Image.fromarray((np.clip(np.array(rgb('#2a343c'))[None, None] + (fbm(96, 96, 24, 4, 5)[..., None] - .5) * 26, 0, 255)).astype(np.uint8)); gif(bg.convert('RGBA'), J + 'mim_bg.gif', colors=16, transparent=False)
    p = Pen(620, 104, 3, '#14181b', 3, .5); p.rect(10, 9, 600, 86, '#f4efe2', 1.5, '#000000')
    for i, c in enumerate(('#e0a030', '#d8702a', '#b8401c', '#6c2414')): p.rect(11, 62 + i * 6, 598, 6, c, 0, a=0)
    p.write('be kind, rewind', 34, 20, 30, 2.7, '#1a2c5c', .05, 'l'); im = p.out(); put(im, text('REEL DEAL VIDEO', 'Impact', 20, '#b8401c'), 448, 14); put(im, text('#14   SE STARK   PORTLAND', 'Courier New Bold', 11, '#3a3a3a', pad=1), 436, 42); put(im, text('T-120   SP   2 HRS', 'Arial Bold', 9, '#fff0d0', pad=1), 498, 73); gif(im, J + 'mim_head.gif', colors=64, transparent=False)
    # Lisa: glitter
    def lh(f):
        im = canvas(560, 110); r = random.Random(5)
        t = text("~*LiSa'S jOuRnAl*~", 'Comic Sans MS Bold', 44, '#ff4ab0', outline='#ffffff', ow=3, gradient=['#ff80d0', '#c040f0', '#6060ff']); put(im, t, 'c', 'c'); d = ImageDraw.Draw(im); a = np.asarray(t)[..., 3]
        for i in range(70):
            x, y = r.randrange(20, 540), r.randrange(22, 88)
            if (i + f) % 3 == 0: c = [(255, 255, 255, 255), (255, 240, 120, 255)][i % 2]; d.line((x - 2, y, x + 2, y), fill=c); d.line((x, y - 2, x, y + 2), fill=c)
        return im
    gif([lh(f) for f in range(3)], J + 'lisa_head.gif', ms=160, colors=48)
    gif([frame(put(canvas(150, 20, c), text('i <3 tess', 'Tahoma Bold', 11, '#ffffff', shadow='#802060', aa=False, pad=1), 'c', 2), '#ff2090') for c in ('#ff80c8', '#c070ff')], J + 'lisa_blink.gif', ms=420, colors=16, transparent=False)
    # Raven: trees down the side
    im = digicam(photo(878, 210, 620, .35, .5, 1.0), sat=.1, con=1.5, dark=.5, soft=.3); a = np.asarray(im).astype(float); a[..., 0] = np.clip(a[..., 0] * 1.25 + 8, 0, 255); f = np.ones((620, 210)); f[:, 150:] = np.linspace(1, 0, 60); f[540:] *= np.linspace(1, 0, 80)[:, None]; im = Image.fromarray((a * f[..., None]).astype(np.uint8)); put(im := im.convert('RGBA'), text('Raven', 'Times New Roman Italic', 64, '#c02030', shadow='#000000'), 'c', 40); jpg(im, J + 'raven_side.jpg', 50)
    # Kaylee: a pixel meadow
    W, Hh = 150, 30; im = canvas(W, Hh, '#d4f0ff'); d = ImageDraw.Draw(im); r = random.Random(9)
    for cx, cy in ((18, 7), (64, 5), (112, 8)): [d.ellipse((cx + dx, cy + dy, cx + dx + 9, cy + dy + 6), fill=(255, 255, 255, 255)) for dx, dy in ((0, 0), (6, -2), (11, 0))]
    d.ellipse((-20, 20, 80, 60), fill=rgb('#b8ecc8') + (255,)); d.ellipse((50, 18, 180, 70), fill=rgb('#a0e0b8') + (255,))
    for i in range(34): x, y = r.randrange(W), r.randrange(22, 30); c = r.choice(['#ff90c8', '#ffffff', '#c8a0ff', '#fff080']); im.putpixel((x, y), rgb(c) + (255,)); y + 1 < Hh and im.putpixel((x, y + 1), rgb('#60b080') + (255,))
    im = im.resize((600, 120), Image.NEAREST); put(im, text('* pixie dust *', 'Comic Sans MS Bold', 40, '#b070f0', outline='#ffffff', ow=3, aa=False), 120, 26); g = ['..w.....w..', '.wpw...wpw.', 'wpppw.wpppw', 'wppppkppppw', '.wpppkpppw.', '..wppkppw..', '.wpppkpppw.', '.wpp.k.ppw.', '..w..k..w..']; put(im, px(g, {'w': '#ffffff', 'p': '#ff90d8', 'k': '#6a4a8a'}, 4), 60, 40); gif(im, J + 'kay_head.gif', colors=32, transparent=False)
    gif(px(['.......', '...p...', '..ppp..', '.ppwpp.', '..ppp..', '...p...', '.......'], {'p': '#ff90d8', 'w': '#ffffff'}), J + 'kay_dot.gif')
    im = canvas(24, 24, '#dff3f3'); [im.putpixel(q, (255, 255, 255, 255)) for q in ((5, 5), (4, 5), (6, 5), (5, 4), (5, 6), (17, 17), (16, 17), (18, 17), (17, 16), (17, 18))]; gif(im, J + 'kay_bg.gif', colors=4, transparent=False)
#MORE
if __name__ == '__main__':
    w = sys.argv[1:] or ['all']
    for n, f in SECTIONS.items():
        if n in w or 'all' in w: f(); print('made', n)
