"""THE NEAREST YOU - the cut. Every shot is anchored to a spoken line or word, so picture follows voice.

  python film.py frame <sec> [<sec> ...] -o out.jpg   contact sheet
  python film.py chunk <i> <n> <dir>                  render one of n chunks to H.264
  python film.py list                                 print the cut
"""
import sys, os, json, subprocess, re
from shots import *
TL = json.load(open(os.environ.get('TL', '/opt/work/timeline.json'))); LN = TL['lines']; DUR = TL['dur']
def A(i): return LN[i]['t0']                       # line starts
def B(i): return LN[i]['t1']                       # line ends
def X(i, w, n=0, end=False):                       # the n-th word starting with w
    h = [z for z in LN[i]['words'] if re.sub(r"[^a-z0-9']", '', z[0].lower()).startswith(w)]; return h[min(n, len(h) - 1)][2 if end else 1] if h else (print('missing word', i, w), A(i))[1]
CUT = []; MARKS = []; LABELS = []
def S(start, fn, x=1.2, n=''): CUT.append([start, x, fn, n])
def M(a, b, k): MARKS.append((a, b, k))
def LB(a, dur, t, s=None, dark=False): LABELS.append((a, a + dur, t, s, dark))
EVE = dict(lamp=1., next=.85, night=1., day=.04)
def still_(name, **k): return lambda t, d, a: still(t, d, name, **k)

# ---------------------------------------------------------------- cold open
S(0, lambda t, d, a: bombsight(t, d, 1500, 1600, 20, -7, lambda t, d: mix(.60, .47, t / d), 1.02, .10) * ss(.6, 5, t), 0, 'haze')
LB(X('k01', 'ninth') - .3, 5.5, 'KOKURA', '9 August 1945|reconstruction')
S(A('k02') - .9, lambda t, d, a: kmap(t, d, lambda t, d: mix(.150, .764, lin(0, d - .4, t)), (33.72, 130.95, 1.05, .10, .55), (33.74, 130.93, 1.16, .05, .62)), 1.0, 'three passes')
S(X('k03', 'looked') - .5, lambda t, d, a: log_quote(bombsight(t, d, 1950, 2300, -14, 9, lambda t, d: mix(.42, .60, ss(0, 5, t)), .86, -.2), ss(a(X('k03', "couldn't")) + .2, a(X('k03', "couldn't")) + 1.8, t) * (1 - ss(d - 2.6, d - 1.2, t)), ss(a(X('k03', "couldn't")) + 1.6, a(X('k03', "couldn't")) + 2.8, t) * (1 - ss(d - 2.6, d - 1.2, t))), .9, 'bombsight')
S(A('k04') - .5, lambda t, d, a: kmap(t, d, lambda t, d: mix(.764, 1., sss(a(X('k04', 'turned')) - .6, d + .6, t)), (33.62, 130.72, .74, .06, .52), (33.36, 130.42, .44, .0, .45), labels=lambda t, d: (1, ss(d - 2.6, d - 1.2, t))), 1.2, 'south-west')
S(A('k05') - .5, lambda t, d, a: bombsight(t, d, 2500, 900, 17, 12, lambda t, d: mix(.62, .56, t / d), .92, .5, hole=lambda t, d: sss(a(X('k05', 'then')) + .1, a(B('k05')) + .3, t) * 1.5), 1.1, 'the gap in the cloud')
S(B('k05') + .55, lambda t, d, a: white(t, d, 1.9), 0, '11:02')
S(A('k07') - 1.3, lambda t, d, a: facade(.35, .15 - .012 * t, 330 * (.60 ** (t / d)), t=t + .6, frac=.60, same=(ss(1.0, 2.2, t), ss(5, 6, t)), spread=d * .80, e=.95) * ss(0, 1.8, t), .8, 'Kokura, windows')
S(A('k08') - .6, lambda t, d, a: bombsight(t, d, 1500, 1600, 20, -7, lambda t, d: mix(.50, .0, sss(a(X('k08', 'other')) - .5, a(X('k08', 'clear', end=True)) + .6, t)), 1.02, .10, ev=1.04 - .92 * ss(a(X('k08', 'just')) - .8, d - .8, t)), 1.3, 'the other one')
S(A('k09') - .8, still_('room0_window', light=dict(day=1., next=.20, lamp=0., night=.8), push=.38, pan=(.10, 0), ev=.40, bloom=.16, mote=.05), 1.4, 'a morning')
S(A('k10') - .6, lambda t, d, a: multi(t, d, ['enf0', 'enf1', 'enf2', 'enf3', 'enf4'], (0, 1.1, 2.1, 3.0, 3.8), lf=lambda t, d: {f'r{i}': (.95 if i % 2 == 0 else .75) * ss(.4 + i * .5, 2.2 + i * .9, t) + .06 for i in range(6)}, k1=.95, ev=.2) * (1 - ss(d - 1.6, d - .1, t)), 1.4, 'enfilade')
S(B('k11') + 1.3, lambda t, d, a: title(t, d), .4, 'title')

# ---------------------------------------------------------------- three marks
S(A('m01') - 1.0, still_('room0_table', light=dict(lamp=1., next=.5, night=1., day=.03), push=.16, pan=(.05, 0), ev=.25), 1.3, 'table')
S(X('m01', 'before') - .3, lambda t, d, a: marks_intro(t, d, [a(X('m02', 'circle')) - .5, a(X('m03', 'circle')) - .5, a(X('m04', 'empty')) - .2], a(X('m05', 'corner')) - .9, a(X('m01', 'three')) - .5), 1.1, 'marks')

# ---------------------------------------------------------------- I
S(B('m05') + 1.9, lambda t, d, a: chapter(t, d, 'I', 'A direction'), .3, 'chapter I')
S(A('d01') - .8, still_('enf4', light={'r0': .05, 'r1': .05, 'r2': .06, 'r3': .10, 'r4': .55, 'r5': 1.1}, push=.7, ev=.35), 1.2, 'a place')
S(A('d02') - .5, lambda t, d, a: axis_line(t, d), 1.0, 'a direction')
S(A('d03') - .5, lambda t, d, a: meeting(t, d, [a(X('d03', 'along')) - .4, a(X('d03', 'across')) - .4, a(X('d03', 'floors')) - .7, a(X('d03', 'time')) - .9]), .9, 'street, floor, hour')
M(X('d04', 'measure') - .4, B('d04') + 1.6, 2)
S(A('d05') - .9, lambda t, d, a: curled(t, d), 1.2, 'curled'); M(A('d05') + .8, B('d06') + 1.0, 1); LB(X('d05', 'oskar') - .3, 6.0, 'OSKAR KLEIN', '1926')
S(A('d06') - .5, lambda t, d, a: sheets(t, d, lambda t, d: ss(a(X('d06', 'other')) - .5, a(X('d06', 'other')) + 1.6, t)), 1.1, 'sheets')
S(A('d07') - .8, still_('torsion', light=dict(cool=.8, warm=.9, back=.8), push=.06, pan=(.05, 0), ev=-1.0), 1.2, 'torsion balance'); M(X('d07', 'seattle') - .3, B('d08') + 1.4, 2); LB(X('d07', 'seattle') - .3, 6.2, 'SEATTLE', 'University of Washington')
S(X('d07', 'hair') - .8, lambda t, d, a: gap(t, d), 1.1, 'the gap')
S(A('d10') - .8, still_('book', light=dict(lamp=1., cool=.7, fill=.8), push=.07, pan=(-.06, 0), ev=.15), 1.3, 'book')
S(X('d10', 'two') - .4, lambda t, d, a: two_pages(t, d), 1.1, 'two pages')
S(A('d11') - .8, lambda t, d, a: ghost_room(t, d, 'room0', 'room2', lambda t, d: .42 * sss(a(X('d11', 'closer')) - 2.4, a(X('d11', 'closer')) + .8, t) * (1 - ss(a(B('d11')) - .9, a(B('d11')) + 1.8, t)), .32, EVE) * (1 - ss(d - 2.2, d - .2, t)), 1.4, 'closer than your clothes'); M(A('d11') + .8, B('d11') + 1.2, 0)

# ---------------------------------------------------------------- II
S(B('d11') + 2.9, lambda t, d, a: chapter(t, d, 'II', 'A distance'), .3, 'chapter II')
def far(t, d, a):
    im = space(t, d, .0105, 6.); s, e = a(X('t02', 'shape')) - .6, a(A('t03')) - .5
    if s < t < e: k = ss(s, s + 1.2, t) * (1 - ss(e - 1.6, e, t)); im = triangle(t - s, e - s, im * (1 - .55 * k))
    return im * ss(0, 2.2, t)
S(A('t01') - 1.4, far, .4, 'deep field'); M(X('t02', 'flat') - .4, X('t02', 'near', end=True) + 1.6, 2); M(A('t03') - .3, B('t03') + .9, 1); LB(A('t01') + .6, 6., 'HUBBLE ULTRA DEEP FIELD', 'NASA, ESA')
def building(t, d, a):
    c = math.exp(keyf(t, [(0, math.log(980)), (a(X('t04', 'every')) - .6, math.log(900)), (a(X('t04', 'one')) - .4, math.log(430)), (a(X('t05', 'ten')) - .6, math.log(330)), (a(X('t05', 'ten', 1)) - .5, math.log(290)), (a(X('t05', 'somewhere')) + .9, math.log(17)), (a(X('t05', 'somewhere')) + 1.9, math.log(15.5)), (d, math.log(44))])); q = ss(a(X('t05', 'somebody')) - 1.4, a(X('t05', 'somebody')) + 1.0, t)
    return facade(0, 0, c, frac=.80, same=(1., .9), dim=.86 * q, e=mix(.9, .45, q), ev=mix(.9, 1.2, ss(200, 30, c)) if c < 200 else .9)
S(A('t04') - .9, building, 1.3, 'the building')
S(A('t06') - .7, lambda t, d, a: tiles(t, d, clamp(a(X('t06', 'sooner')) / d, .5, .86)), 1.1, 'arrangements')
S(A('t07') - .8, lambda t, d, a: rooms(t, d, [0, a(X('t07', 'yourself'))], ('room0', 'room0'), EVE), 1.2, 'the same room'); M(A('t07') + .4, B('t13') + 1.0, 1); LB(X('t07', 'max') - .3, 6., 'MAX TEGMARK', '2003')
S(A('t08') - .6, lambda t, d, a: bignum(t, d, [a(X('t08', 'ten')) - .1, a(X('t08', 'ten', 1)) - .1, a(X('t08', 'twenty')) - .1, a(X('t08', 'metres')) - .1]), .9, 'the distance')
S(X('t09', 'write') - .9, lambda t, d, a: digits(t, d), .9, 'digits')
S(A('t10') - .8, lambda t, d, a: rooms(t, d, [0, a(X('t11', 'one', 1)) - .1, a(X('t11', 'one', 2)) + .1, a(X('t11', 'one', 3)) + .1], ('room1', 'room2', 'room3', 'room4'), EVE), 1.2, 'nearly you')
S(A('t12') - .8, lambda t, d, a: two_windows(t, d, on=lambda t: ss(a(X('t12', 'switched')) - .05, a(X('t12', 'switched')) + .35, t), ring=a(X('t12', 'switched')) + .1), 1.3, 'two windows')
S(A('t13') - .7, lambda t, d, a: two_windows(t, d, on=lambda t: 1., gone=lambda t: 1 - ss(a(B('t13')) + .2, a(B('t13')) + 2.0, t), only=True), 1.3, 'one window')

# ---------------------------------------------------------------- III
S(B('t13') + 2.9, lambda t, d, a: chapter(t, d, 'III', 'A branch'), .3, 'chapter III')
S(A('e01') - 1.0, still_('corner', light=dict(lamp=1.1, night=1.6, win=.9, h0=0., h1=0., h2=0.), push=.8, pan=(.12, 0), ev=.6), 1.3, 'a corner')
def fire(t, d, a):
    f = a(X('e02', 'dot')) - .25; o1, o2 = a(X('e02', 'another')) + .1, a(X('e02', 'another', 1)) + .1; return electrons(t, d, (f, o1, o2, a(X('e03', "that's")) + .3))
S(A('e02') - .4, fire, 1.1, 'electrons'); M(A('e02') + 1.0, B('e05') + .7, 2)
S(X('e03', 'only') - .8, lambda t, d, a: waves(t, d), 1.2, 'interference')
S(A('e04') - .6, lambda t, d, a: cluster(t, d, lambda t, d: sss(a(X('e04', 'two')) - 1.4, a(X('e04', 'two')) + 1.0, t), lambda t, d: ss(a(X('e05', "it's")) - .1, a(X('e05', "it's")) + .25, t), lambda t, d: ss(a(X('e04', 'vienna')) - .2, a(X('e04', 'vienna')) + 1.2, t) * (1 - ss(a(X('e04', 'two')) - 2.2, a(X('e04', 'two')) - .9, t))), 1.1, 'seven thousand atoms')
S(A('e06') - .6, lambda t, d, a: empty_ring(t, d), .9, 'the other one')
S(A('e07') - 1.0, still_('sherry', light=dict(lamp=1., night=1.2, back=.8), push=.10, pan=(.05, 0), ev=-.25), 1.3, 'sherry'); LB(X('e07', '1954') - .3, 6.4, 'PRINCETON', '1954')
S(A('e08') - .5, lambda t, d, a: name_card(t, d, 'Hugh Everett III', '1930 – 1982'), 1.0, 'name')
S(A('e09') - .5, lambda t, d, a: observer(t, d, a(X('e09', 'look')) - .3, a(X('e09', 'here')) - .2, a(X('e09', 'there')) - .2, a(X('e09', 'each')) - .2), 1.0, 'observer'); M(A('e09') + .6, B('e12') + 1.2, 1)
S(A('e10') - .7, lambda t, d, a: quote(t, d, ['\u201c\u2026all elements of a superposition', '(all \u2018branches\u2019) are \u2018actual,\u2019', 'none any more \u2018real\u2019 than the rest.\u201d'], 'Hugh Everett III, Reviews of Modern Physics, 1957', 52, [a(X('e10', 'note')) - .2, a(X('e10', 'branches')) - .4, a(X('e10', 'none')) - .3]), 1.0, 'quotation')
S(A('e11') - .8, lambda t, d, a: branches(t, d, rate=min(.62, 8.6 / d), t0=.4, one=False), 1.2, 'branches')
S(A('e13') - .8, lambda t, d, a: weather(t, d), 1.2, 'weather'); LB(A('e13') + .6, 6.5, 'SIMULATION', 'the same weather, twice'); M(A('e13') + .8, B('e13') + 1.0, 2)
S(A('e14') - .8, lambda t, d, a: bombsight(t, d, 1500, 1600, 15, -5, lambda t, d: 0., 1.02, .10, ev=1.02), 1.3, 'clear sky'); M(A('e14') + .5, B('e14') + 1.6, 1)
S(X('e14', 'and') - .5, lambda t, d, a: cloudmap(t, d, (32.80, 129.95, 1.35, .0, .5), (32.80, 129.93, 1.22, .04, .5), lambda t, d: mix(.12, .50, ss(1.5, d - 1.5, t))) * (1 - ss(d - 2.6, d - .2, t)), 1.4, 'Nagasaki, that morning')

# ---------------------------------------------------------------- IV
S(B('e14') + 4.2, lambda t, d, a: chapter(t, d, 'IV', 'The stranger'), .3, 'chapter IV')
S(A('s01') - 1.0, still_('room0', light=dict(EVE, lamp=.9), push=.28, ev=.30), 1.3, 'let us allow it'); M(A('s01') + .8, B('s08') + 2.0, 0)
S(A('s02') - .7, lambda t, d, a: fork(t, d, at=2., x_now=lambda t, d: .05 + .60 * t / d, ticks=False), 1.2, 'only one of you')
S(A('s03') - .7, lambda t, d, a: closing(t, d, a(X('s03', 'door')) + .2, a(X('s03', 'longer', end=True)) + .1, a(X('s03', 'and', 1)) - 1.0), 1.2, 'the door')
S(X('s03', 'and', 1) - .35, lambda t, d, a: fork(t, d, at=.22, gap1=230., x_now=lambda t, d: mix(.22, .93, clamp((t - .6) / (d - 1.0)) ** 1.05)), .7, 'two')
S(X('s05', 'different', 1) - 1.0, still_('keys', light=dict(a=1., b=1.), push=.045, pan=(.03, 0), ev=.2), 1.1, 'keys')
S(X('s05', 'they') - .7, still_('coffee', light=dict(day=1., fill=1.), push=.07, pan=(-.03, 0), ev=.15, mote=.03), 1.1, 'coffee')
def stairs(t, d, a):
    f = a(X('s06', 'sound')) - .6; l = {f's{i}': 1.0 * ss(f + i * .95, f + i * .95 + .22, t) + .02 for i in range(7)}; l['top'] = .55; return still(t, d, 'stairwell', l, push=.5, ev=.45)
S(A('s06') - .8, stairs, 1.2, 'feet on the stairs')
S(A('s07') - .6, lambda t, d, a: lifelines(t, d), 1.2, 'in a queue')
S(X('s08', 'over') - .9, lambda t, d, a: train(t, d), 1.1, 'a passing train')
S(A('s09') - .8, still_('room0_table', light=dict(lamp=1., next=.35, night=1., day=.02), push=.20, pan=(-.05, 0), ev=.2), 1.3, 'regret'); M(A('s09') + .6, B('s09') + .6, 2)
S(A('s10') - .6, lambda t, d, a: still(t, d, 'room4', lf=lambda t, d: dict(lamp=mix(1.15, 0., ss(a(X('s11', 'no')) - .1, a(X('s11', 'no')) + .25, t)), next=mix(1.2, 0., ss(a(X('s11', 'that')) + .3, a(X('s11', 'that')) + .55, t)), night=1.2, day=.05), push=.30, ev=.4), 1.3, 'the better half'); M(A('s10') + .8, B('s15') + 1.0, 0)
S(A('s12') - .9, lambda t, d, a: still(t, d, 'corner', lf=headlights(a(X('s12', "didn't")) - 1.9, 3.4), push=.6, pan=(-.08, 0), ev=.35), 1.2, 'the car')
def phone(t, d, a):
    r = a(X('s12', 'phone')) - .3; b = sum(ss(q, q + .06, t) * (1 - ss(q + 1.0, q + 1.35, t)) for q in (r, r + 2.6, r + 5.2)); return still(t, d, 'room5_phone', dict(lamp=.55, night=1.2, next=.0, day=.02, phone=1.3 * b), push=.05, ev=.45)
S(X('s12', 'there', 2) - .6, phone, 1.0, 'the phone')
S(A('s13') - .7, still_('room5', light=dict(lamp=.75, next=0., night=1.25, day=.02, phone=0.), push=.34, ev=.45), 1.2, 'sitting up late')
S(A('s14') - .6, still_('room0_table', light=dict(lamp=1.05, next=.9, night=.9, day=.02), push=.14, pan=(.05, 0), ev=.3), 1.2, 'the same table')
S(X('s14', 'somebody') - .8, lambda t, d, a: under_door(t, d, [(a(X('s14', 'moving')) - .2, W / 2 - 190, W / 2 + 60, 2.3), (a(X('s15', 'just')) - .6, W / 2 + 60, W / 2 + 250, 1.9)], .30), 1.2, 'the next room')
S(A('s16') - 1.1, lambda t, d, a: still(t, d, 'room0', dict(lamp=1.08, next=1.05, night=1., day=.06), push=-.42, z0=1.12, ev=.45, mote=.06, mbox=(300, 100, 1500, 800)) * (1 - ss(d - 3.2, d - .3, t)), 1.8, "you're in it")

# ---------------------------------------------------------------- V
S(B('s17') + 8.0, lambda t, d, a: chapter(t, d, 'V', 'Everett'), .3, 'chapter V')
S(A('h01') - .8, still_('sherry', light=dict(lamp=.0, night=1.5, back=.35), push=.06, ev=.6), 1.2, 'the empty glass')
S(A('h02') - .6, still_('hotel_desk', light=dict(day=1., fill=1.), push=.10, pan=(.05, 0), ev=.1, mote=.03), 1.2, 'the hotel'); LB(X('h02', 'copenhagen') - .3, 6.4, 'COPENHAGEN', 'March 1959', (1440, 880))
S(X('h02', 'stationery') - 1.4, still_('hotel_paper', light=dict(day=1., fill=1.), push=.035, pan=(-.02, 0), ev=.0), 1.2, 'the stationery')
S(X('h03', 'pentagon') - 2.0, lambda t, d, a: field_out(t, d), 1.3, 'small lights')
TIP = (.444, -1.432, .795)                          # the lit end of the cigarette, in the set
def table(t, d, a, lf, push=.12, ev=.2, sm=1., name='everett_table'):
    im = still(t, d, name, lf=lf, push=push, ev=ev)
    if sm <= 0: return im
    e = t / d - .06 * math.sin(2 * math.pi * t / d); x, y, k = Still(name).project(TIP, (*drift(t, .003, 0), push * e), 1.08); return smoke(im, t + 3, x, y, h=k * .42, a=.085 * sm, w=k * .42 / 520)
S(A('h05') - .9, lambda t, d, a: table(t, d, a, lambda t, d: dict(lamp=(1 + .012 * fnoise(t * 6)) * (1 - ss(a(X('h05', 'july')) - .4, a(X('h05', 'died')) + 1.4, t)), day=.05 + .55 * ss(a(X('h05', 'died')), a(X('h05', 'died')) + 3., t), night=1., ember=(1 + .3 * fnoise(t * 2)) * (1 - ss(a(X('h05', 'july')), a(X('h05', 'july')) + 2., t))), sm=1 - ss(a(X('h05', 'july')), a(X('h05', 'july')) + 2., t)), 1.3, 'the table')
S(A('h06') - .8, still_('room6', light=dict(day=.8, next=0., lamp=0., night=.5), push=.40, ev=.15, mote=.05), 1.4, 'an empty room')
S(A('h09') - 1.6, still_('cabinet', light=dict(day=1.1, lamp=.30, night=1.), push=.30, pan=(.08, 0), ev=.95, mote=.04), 1.5, 'the filing cabinet')
S(A('h07') - 1.2, lambda t, d, a: table(t, d, a, lambda t, d: dict(lamp=1.12 * ss(a(X('h07', 'every')) - .3, a(X('h07', 'every')) + 2.4, t) + .05, day=.40 * (1 - ss(a(X('h07', 'every')) - .3, a(X('h07', 'every')) + 2.4, t)) + .03, night=1., ember=ss(a(X('h07', 'every')), a(X('h07', 'every')) + 2., t)), .42, .35, ss(a(X('h07', 'every')) + 1.5, a(X('h07', 'every')) + 4., t), 'everett_wide'), 1.5, 'he looks up'); M(X('h07', 'if') - .4, B('h07') + 1.0, 1)
S(A('h08') - .7, lambda t, d, a: parallel(t, d), 1.3, 'the branches do not touch')

# ---------------------------------------------------------------- end
S(A('z01') - 2.0, lambda t, d, a: still(t, d, 'enf0', lf=lambda t, d: {f'r{i}': .06 + .9 * (1 - ss(a(X('z02', 'nobody')) + (5 - i) * (d - a(X('z02', 'nobody')) - 1.8) / 6, a(X('z02', 'nobody')) + (5 - i) * (d - a(X('z02', 'nobody')) - 1.8) / 6 + .25, t)) for i in range(6)}, push=.75, ev=.25) * ss(0, 1.6, t), .5, 'the lights go out')
S(A('z03') - .7, lambda t, d, a: end_marks(t, d, [a(X('z03', 'imagined')) - .5, a(X('z04', 'proposed')) - .5, a(X('z05', 'proposed')) - .5], a(X('z06', 'observed')) - 1.6), 1.0, 'marks')
S(A('z07') - 1.4, lambda t, d, a: facade(.10 + .32 * sss(0, d, t), 0., 760 * (.36 ** sss(0, d, t)), t=0., frac=0., same=(ss(a(X('z07', 'light')) - .9, a(X('z07', 'light')) - .6, t), .92 * ss(a(X('z07', 'somebody')) - .2, a(X('z07', 'somebody')) + .1, t)), e=.62, ev=.95) * ss(0, 1.8, t) * (1 - ss(d - 4.2, d - .4, t)), .6, 'the nearest one')
CR = TL['end']
S(CR, lambda t, d, a: credits(t, d, [
    (.4, 5.0, [('THE NEAREST YOU', 'Jost-300', 34, 1.)]),
    (5.0, 11.4, [('No real person appears in this film. The narrator\u2019s voice is synthetic and belongs to no one.', 'EBGaramond-400', 27, .92), ('The rooms, papers and aerial views are reconstructions.', 'EBGaramond-400', 27, .92)]),
    (11.4, 18.2, [('Everett 1957  ·  Tegmark 2003  ·  Lee et al. 2020  ·  Pedalino et al. 2026', 'Hanken-300', 21, .85), ('Gilovich & Medvec 1995  ·  Judt 2018  ·  Wellerstein 2014  ·  Byrne 2010', 'Hanken-300', 21, .85), ('Hubble Ultra Deep Field: NASA, ESA, S. Beckwith (STScI) and the HUDF Team', 'Hanken-300', 21, .62), ('Cello samples: University of Iowa Electronic Music Studios', 'Hanken-300', 21, .62)])]), .2, 'credits')

# ================================================================ rendering
CUT.sort(key=lambda c: c[0])
for i, c in enumerate(CUT):
    c.append(max(0, c[0] - c[1] / 2)); n = CUT[i + 1] if i + 1 < len(CUT) else None; c.append(n[0] + n[1] / 2 if n else DUR)
def shade(im, x, y, w, h, k):
    """A little of the picture's own light taken away behind small type, only where it would otherwise be hard to read."""
    r = im[max(int(y - h), 0):int(y + h), max(int(x - w), 0):int(x + w)]; m = float(r.mean()) + float(r.std())
    if m < .20 or k <= 0: return im
    yy, xx = np.ogrid[0:H, 0:W]; g = np.exp(-(((xx - x) / (w * 1.5)) ** 2 + ((yy - y) / (h * 2.6)) ** 2)).astype(np.float32); return im * (1 - k * (1 - .20 / m) * g)[..., None]
def compose(T):
    act = [c for c in CUT if c[4] <= T < c[5]]; im = None
    for c in act:
        t, d = T - c[4], c[5] - c[4]; f = c[2](t, d, lambda z, o=c[4]: z - o)
        if im is None: im = f
        else: k = ss(0, 1, t / c[1]) if c[1] > 0 else 1.; im = im * (1 - k) + f * k
    im = black() if im is None else im; im = im.astype(np.float32); L = None
    for a, b, k in MARKS:
        if a - .01 < T < b: q = ss(a, a + .9, T) * (1 - ss(b - .9, b, T)); im = shade(im, 185, H - 92, 140, 32, q); L = L or Layer(); corner_mark(L, k, q)
    for a, b, t, s, dk in LABELS:
        if a < T < b: L = L or Layer(); q = ss(a, a + 1.2, T) * (1 - ss(b - 1.2, b, T)); label(L, t, s, q, *dk, col=(.03, .028, .025)) if dk else label(L, t, s, q)
    return L.over(im) if L else im
def frame(n): T = n / FPS; return finish(compose(T), n, fade=1 - ss(DUR - .6, DUR - .05, T))
NF = int(round(DUR * FPS))

if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'list':
        for z in CUT: print(f'{z[4]:7.1f} {z[5]:7.1f} {z[5] - z[4]:5.1f}  {z[3]}')
        print('total', DUR, NF, 'frames')
    elif c == 'frame':
        a = sys.argv[2:]; out = a[a.index('-o') + 1] if '-o' in a else 'o.jpg'; ts = [x for x in a if x not in ('-o', out)]; cols = 4; I = []; import time
        for x in ts:
            s = time.time(); f = frame(int(float(x) * FPS)); q = cv2.resize(f, (720, 405), interpolation=cv2.INTER_AREA); cv2.putText(q, f'{x} {time.time() - s:.2f}', (6, 398), 0, .38, (255, 255, 0), 1); I.append(q)
        while len(I) % cols: I.append(np.zeros_like(I[0]))
        cv2.imwrite(out, np.vstack([np.hstack(I[i:i + cols]) for i in range(0, len(I), cols)])[..., ::-1], [1, 88])
    elif c == 'chunk':
        i, n, D = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; G = 48; tot = math.ceil(NF / G); a, b = tot * i // n * G, min(tot * (i + 1) // n * G, NF); o = f'{D}/{i:03d}.mkv'
        if os.path.exists(o): sys.exit()
        p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', os.environ.get('PRE', 'fast'), '-crf', os.environ.get('CRF', '16'), '-g', str(G), '-keyint_min', str(G), '-sc_threshold', '0', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', o + '.part.mkv'], stdin=subprocess.PIPE)
        for n_ in range(a, b): p.stdin.write(frame(n_).tobytes())
        p.stdin.close(); assert p.wait() == 0; os.rename(o + '.part.mkv', o)
