"""Hand-of-man debris. Every piece is placed by a reason: wind (fences, curbs, corners), loitering (bench, wall), dropped at pumps, blown from the bin."""
from geom import *
import layout as L
from station import ground, hole
import products as PR
from products import place, SKU
R = random.Random(2002)
Z = .15
def gz(x, y):
    if -9.6 < x < 10.6 and 2.4 < y < 4: return .152
    if L.ISL['y']-.57 < y < L.ISL['y']+.57 and (L.ISL['a'][0]+.4 < x < L.ISL['a'][1]-.4 or L.ISL['b'][0]+.4 < x < L.ISL['b'][1]-.4): return .152
    if -16.2 < x < -12.4 and 13.8 < y < 17.6: return .052
    if -.5 < x < 1.8 and 14 < y < 15.1: return .132
    if L.ROAD['y1']+.17 < y < L.ROAD['y1']+1.67 and not any(a-.2 < x < b+.2 for a, b in L.DRIVES) and not 17.6 < x < 30.4: return .128
    return ground(x, y)
def scrap(S, key, x, y, w, yaw=None, z=None, curl=.12, crumple=0, zone='litter', far=None, h=None, mat=None):
    """thin sheet lying on the ground, corners lifted; crumple>0 wads it up"""
    a, r = rect(key); w = min(w, .065) if key[:5] == 'leafb' else w; h = h or w/r[4]; yaw = R.uniform(0, 360) if yaw is None else yaw; z = gz(x, y) if z is None else z; n = 5 if crumple else 4; q = np.linspace(-.5, .5, n); s = max(w, h); X, Y = np.meshgrid(q*w, q*h); c1, c2 = R.uniform(-1, 1), R.uniform(-1, 1); H = curl*s*((X/w*c1+Y/h*c2)**2)*1.6+.0015
    if crumple: X = X*(1-.42*crumple)+np.array([[R.gauss(0, .09*s*crumple) for _ in q] for _ in q]); Y = Y*(1-.42*crumple)+np.array([[R.gauss(0, .09*s*crumple) for _ in q] for _ in q]); H = H+np.array([[abs(R.gauss(0, .16*s*crumple)) for _ in q] for _ in q])
    P = np.stack([X, Y, H], -1); du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2)[..., None]+1e-9; M = euler((0, 0, yaw)); P = (P.reshape(-1, 3)@M.T)+[x, y, z]; N = N.reshape(-1, 3)@M.T; U = np.array([(r[0]+(r[2]-r[0])*(i+.5), r[1]+(r[3]-r[1])*(j+.5)) for j in q for i in q]); T = [t for j in range(n-1) for i in range(n-1) for o in [j*n+i] for t in ((o, o+1, o+n+1), (o, o+n+1, o+n))]
    with S.at(zone, None): S.patch(mat or a, P, N, U, T, U); 
    if crumple or curl > .1:
        with S.at(zone, None): S.patch(mat or a, P-[0, 0, .0006], -N, U, np.array(T)[:, ::-1], U)
def butt(S, x, y, z=None, zone='litter'):
    z = gz(x, y) if z is None else z; a = R.uniform(0, 6.28); d = V(math.cos(a), math.sin(a), 0); ln = R.uniform(.016, .034); c = V(x, y, z+.0042); r = rect('butt')[1]; w = PR.flatuv(PR.solid('white')); o = PR.flatuv(PR.solid('orange'))
    with S.at(zone, None): S.cyl('products', c, c+d*.012, .0040, 6, uv=o); S.cyl('products', c+d*.012, c+d*(.012+ln*.5), .0039, 6, uv=w, r2=.0033)
def cap(S, x, y, c=None, z=None):
    with S.at('litter', None): S.lathe('products', [(.0155, 0), (.0155, .008), (.013, .011), (0, .011)], (x, y, (gz(x, y) if z is None else z)+.0005), 9, uv=PR.flatuv(PR.solid(c or R.choice(('red', 'white', 'blue', 'green', 'yellow', 'orange', 'alu')))), sharp=50)
def lying(n, x, y, yaw=None, crush=False, z=None, dyn=None, zone='litter'):
    """bottle/can/cup on its side"""
    q = SKU[n]; z = gz(x, y) if z is None else z; yaw = R.uniform(0, 360) if yaw is None else yaw; place(n, x, y, z+q['w']/2, yaw, rx=90, zone=zone, phys=1)
def standing(n, x, y, z=None, zone='litter'): place(n, x, y, gz(x, y) if z is None else z, R.uniform(0, 360), zone=zone, phys=1)
def straw(S, x, y, c='red'):
    z = gz(x, y)+.004; a = R.uniform(0, 6.28); d = V(math.cos(a), math.sin(a), 0)*.19
    with S.at('litter', None): S.cyl('products', V(x, y, z), V(x, y, z)+d, .003, 5, uv=PR.flatuv(PR.solid(c)))
def lid(S, x, y): 
    with S.at('litter', None), S.xf((x, y, gz(x, y)+.003), M=euler((R.uniform(-4, 4), R.uniform(-4, 4), 0))): S.lathe('products', [(.047, 0), (.047, .008), (.041, .010), (.04, .004), (0, .005)], (0, 0, 0), 14, uv=PR.flatuv(PR.solid('white')), sharp=40)
def leaf(S, x, y, z=None, zone='litter', k=None):
    k = k or R.choice(('oak0', 'oak1', 'oak2', 'oak3', 'oak4', 'oak5', 'dead0', 'dead1', 'dead2')); w = R.uniform(.035, .075); scrap(S, k, x, y, w, z=z, curl=.35, zone=zone)
def stick(S, x, y): k = R.choice(('stick0', 'stick1', 'stick2', 'stick3')); scrap(S, k, x, y, R.uniform(.12, .38)*rect(k)[1][4], curl=.04)
def pebbles(S, x, y, n, sp, mat='dconc', smin=.004, smax=.014):
    for _ in range(n):
        px, py = x+R.gauss(0, sp), y+R.gauss(0, sp); s = R.uniform(smin, smax); 
        q = [V(1, 0, 0), V(.1, .9, 0), V(-.9, .1, 0), V(0, -1, 0), V(.1, .05, .75)]; M = euler((R.uniform(-15, 15), R.uniform(-15, 15), R.uniform(0, 360))); P = np.array([M@(v*V(1, .8, 1)*R.uniform(.75, 1.15)*s) for v in q])+[px, py, gz(px, py)-s*.05]; T = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]; PP = P[[i for t in T for i in t]]; NN = np.repeat([np.cross(P[b]-P[a], P[c]-P[a]) for a, b, c in T], 3, 0); NN = NN/(np.linalg.norm(NN, axis=1)[:, None]+1e-12); u = R.random()
        with S.at('grit', None): S.patch(mat, PP, NN, PP[:, :2]*9+u, np.arange(12).reshape(4, 3), PP[:, :2])
def bagsnag(S, p, w=.34, h=.4, yaw=0, key='solid_white'):
    """thin plastic grocery bag caught on wire, billowing"""
    r = PR.flatuv(rect(key)[1]); n = 9; P, T = [], []; rr = random.Random(4)
    for j in range(n):
        for i in range(n): u, v = i/(n-1)-.5, j/(n-1); P.append((u*w*(1-.35*v)+rr.gauss(0, .012), -.10*math.sin(math.pi*v)*math.cos(u*3)+rr.gauss(0, .014), -v*h+.05*math.sin(u*9)))
    P = np.array(P).reshape(n, n, 3); N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N /= np.linalg.norm(N, axis=2)[..., None]; M = euler((0, 0, yaw)); T = [t for j in range(n-1) for i in range(n-1) for o in [j*n+i] for t in ((o, o+1, o+n+1), (o, o+n+1, o+n))]; P = P.reshape(-1, 3)@M.T+np.array(p); N = N.reshape(-1, 3)@M.T; W = np.array([(.05*(j/(n-1)), .3) for j in range(n) for i in range(n)]); U = [(r[0], r[1])]*len(P)
    with S.at('litter', None): S.patch('products', P, N, U, T, U, W=W); S.patch('products', P, -N, U, np.array(T)[:, ::-1], U, W=W)
def web(S, c, w, n, up=(0, 0, 1)):
    """corner cobweb"""
    c, n, up = V(*c), V(*n), V(*up); n /= np.linalg.norm(n); r = np.cross(up, n); u = rect('web')[1]; P = [c, c+r*w, c+r*w+up*w, c+up*w]; UV = [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])]
    with S.at('webs', None): S.patch('webs', P, n, UV, [(0, 1, 2), (0, 2, 3)], UV); S.patch('webs', P, -n, UV, [(0, 2, 1), (0, 3, 2)], UV)
FOOD = ['burgerwrap', 'napkin', 'receipt0', 'receipt1', 'scratch0', 'scratch1', 'paper']
def windrow(S, a, b, n, sp=.12, heavy=1.0):
    """drift of leaves & paper pressed against an edge from a to b"""
    for _ in range(n):
        t = R.random()**1.0; x, y = a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t; nx, ny = -(b[1]-a[1]), b[0]-a[0]; l_ = math.hypot(nx, ny); o = abs(R.gauss(0, sp)); x, y = x+nx/l_*o, y+ny/l_*o; q = R.random()
        if q < .60: leaf(S, x, y)
        elif q < .68: stick(S, x, y)
        elif q < .76: butt(S, x, y)
        elif q < .82: scrap(S, R.choice(FOOD), x, y, R.choice((.07, .13, .2)), crumple=R.choice((0, .5, .8)))
        elif q < .86*heavy: scrap(S, R.choice(['chip0', 'chip1', 'chip2', 'chip3', 'chip4', 'chip5', 'chip6', 'chip7', 'bar0', 'bar2', 'bar4', 'honeybun']), x, y, R.choice((.13, .16)), crumple=.35)
        elif q < .885*heavy: lying(R.choice(('can0', 'can1', 'can2', 'can3', 'can6', 'can7', 'can9', 'bot0', 'bot3', 'bot5', 'cup_f', 'cup_c', 'longneck')), x, y)
        elif q < .90: cap(S, x, y)
        elif q < .915: straw(S, x, y, R.choice(('red', 'white')))
        else: scrap(S, R.choice(('card0', 'card1', 'card2', 'card3', 'feather', 'leafb0', 'leafb1')), x, y, R.uniform(.05, .22))
def build(S):
    if not SKU: PR.make(S)
    chips = [f'chip{i}' for i in range(8)]
    # --- forecourt: dropped at pumps, trampled, wheel-flattened
    for px in (-7.1, -3.9, 1.9, 5.1):
        for sg in (-1, 1):
            for _ in range(R.randint(5, 9)): butt(S, px+R.gauss(0, .8), -5.8+sg*(.75+abs(R.gauss(0, .45))))
            for _ in range(R.randint(1, 3)): scrap(S, R.choice(('receipt0', 'receipt1')), px+R.gauss(0, .7), -5.8+sg*(.7+R.random()*.9), .058, curl=.25)
            cap(S, px+R.gauss(0, .9), -5.8+sg*(.8+R.random()))
        for _ in range(3): butt(S, px+R.uniform(-.7, .7), -5.8+R.choice((-1, 1))*R.uniform(.3, .5)); 
    lying('can6', -6.05, -5.35); standing('cup_f', -5.62, -5.55); standing('can1', 3.45, -5.42); lying('bot3', 1.05, -5.35); scrap(S, 'scratch0', -4.62, -5.35, .1, curl=.1); scrap(S, 'scratch1', 3.2, -6.18, .1); scrap(S, 'napkin', 2.6, -6.28, .16, crumple=.6); lid(S, 2.35, -7.2); straw(S, 2.5, -7.0); lying('cup_f', 2.15, -7.35); scrap(S, 'burgerwrap', -8.9, -4.2, .26, crumple=.45); scrap(S, 'chip3', 7.3, -4.9, .16, crumple=.3); scrap(S, 'bar1', -2.0, -4.2, .14, crumple=.2); scrap(S, 'gum0', -.2, -6.8, .07); scrap(S, 'newspaper', -10.6, -2.8, .36, curl=.2); scrap(S, 'newspaper', -10.85, -3.3, .36, crumple=.35)
    # --- storefront: butts around the door and chair, cups on the ledge, scratch-offs
    for _ in range(46): x = R.choice((-1.6, .85, -8.4))+R.gauss(0, .45); y = R.uniform(2.5, 3.9); butt(S, x, y) if not (-8.6 < x < .55 and y > 3.86) else None
    for _ in range(14): butt(S, R.uniform(-9, 10), 2.4-abs(R.gauss(0, .15)))
    for k, x, y, w, c in (('scratch0', -1.75, 3.2, .1, 0), ('scratch1', -2.1, 3.6, .1, 0), ('scratch0', -2.4, 2.7, .1, .3), ('receipt1', .95, 3.4, .058, 0), ('receipt0', .75, 2.9, .058, .4), ('receipt0', -.9, 2.6, .058, 0), ('bar3', 1.2, 3.75, .14, .2), ('gum1', -.05, 2.75, .07, 0), ('napkin', -7.4, 3.6, .16, .7), ('chip5', 5.9, 3.8, .16, .35), ('burgerwrap', 8.6, 3.75, .26, .6), ('fly_room', 6.7, 3.6, .2, 0), ('fly_cat', -5.1, 2.0, .2, .15), ('candybag', 7.6, 2.2, .13, .3)): scrap(S, k, x, y, w, crumple=c)
    place('can7', -8.42, 3.98, .752, 20, zone='litter', phys=1); place('cup_c', -4.95, 3.985, .752, 0, zone='litter', phys=1); place('longneck', -9.3, 3.9, .152, 0, zone='litter', phys=1); lying('longneck', -9.35, 3.2); standing('can9', -8.35, 3.05); standing('cup_f', 5.15, 3.86); lying('can0', 6.2, 3.8); standing('bot4', 1.72, 3.85)
    S.put('cigpack', (-8.0, 3.35, .152), rot=(90, 0, 30)); S.put('cigpack', (-15.1, -10.0, ground(-15, -10)+.012), rot=(90, 0, 70)); S.put('cigpack', (6.6, -7.2, ground(6.6, -7.2)+.012), rot=(90, 0, 200)); S.put('lighter', (-7.75, 3.2, .152+.004), rot=(90, 0, 10)); S.put('lighter', (.9, -8.4, ground(.9, -8.4)+.004), rot=(90, 0, 130))
    # --- wind drifts: walls, curbs, fences, wheel stops
    windrow(S, (-9.0, 4.0), (-9.0, 14.0), 46); windrow(S, (10.0, 14), (10.0, 4.0), 60); windrow(S, (10, 2.4), (-9.6, 2.4), 60, .10); windrow(S, (9.2, 3.99), (4.7, 3.99), 26, .08); windrow(S, (-9.0, 14.0), (.0, 14.0), 40, .15); windrow(S, (2, 14.0), (10, 14.0), 40, .15)
    windrow(S, (-18.3, 17.5), (-18.3, -10.5), 150, .25); windrow(S, (18.9, -9), (18.9, 17), 70, .3); windrow(S, (-17, 18.3), (17, 18.3), 120, .35)
    windrow(S, (-6.5, -13.32), (-40, -13.32), 130, .14); windrow(S, (18, -13.32), (13.2, -13.32), 34, .12); windrow(S, (5.4, -13.32), (-6.4, -13.32), 60, .12); windrow(S, (-39, -20.68), (-13, -20.68), 90, .14); windrow(S, (15, -20.68), (60, -20.68), 110, .14); windrow(S, (-13, -20.68), (15, -20.68), 50, .14); windrow(S, (60, -13.32), (30.4, -13.32), 60, .14); windrow(S, (20.82, 18), (20.82, -10), 60, .12)
    windrow(S, (-1, -7.5+1.1), (-8, -6.4), 0)
    # --- dumpster pad: overflow, burst bag, wet cardboard
    for _ in range(34): x, y = -14.3+R.gauss(0, 1.5), 14.6+R.gauss(0, .7); scrap(S, R.choice(FOOD+chips+['bar0', 'bar5', 'honeybun', 'pie']), x, y, R.choice((.08, .14, .17, .22)), crumple=R.uniform(.1, .8)) if -17.5 < x < -11.5 and y < 17 else None
    for n in ('can0', 'can3', 'can6', 'can7', 'can9', 'bot0', 'bot1', 'bot5', 'milk', 'cup_f', 'cup_c', 'cup_f', 'longneck', 'oil', 'washer', 'noodle'): lying(n, -14.2+R.gauss(0, 1.5), 14.5+R.gauss(0, .5))
    for i in range(5): scrap(S, f'card{i}', -13.0+R.gauss(0, .9), 14.2+R.gauss(0, .5), R.uniform(.35, .8), curl=.05); scrap(S, 'food2', -13.5+i*.2, 14.0, .1) if i < 1 else None
    for _ in range(26): butt(S, 1.0+R.gauss(0, .7), 14.7+R.gauss(0, .35))   # smokers at the back step
    standing('can9', 1.72, 14.6); standing('longneck', 1.62, 14.85); lying('can6', 2.2, 15.2); standing('coffeecan', 1.4, 14.98); lying('oil', 9.0, 14.5); lying('oil2', 9.3, 14.6); standing('oil', 3.4, 14.35)
    # --- pickup side and stalls; oil & fast food
    for k, x, y, w, c in (('burgerwrap', 11.0, 7.4, .28, .4), ('napkin', 11.3, 7.0, .16, .5), ('chip6', 10.9, 10.4, .17, .3), ('paper', 14.9, 5.6, .21, .1), ('newspaper', 16.6, 8.9, .36, .25), ('receipt1', 11.6, 8.0, .058, 0), ('burgerwrap', -2.4, .4, .26, .5), ('scratch1', -2.6, 1.2, .1, 0), ('fly_fish', -6.9, 1.4, .2, .1), ('bar4', -6.5, .4, .14, .2)): scrap(S, k, x, y, w, crumple=c)
    lid(S, 11.2, 7.7); straw(S, 11.35, 7.55); lying('cup_f', 11.05, 7.95); lying('bot5', 16.0, 3.2); lying('can3', -2.75, .1); lying('can4', -10.4, 1.7); standing('bot0', -8.95, 2.2)
    # --- pole, bus-stop corner, phone, sidewalks, street
    for _ in range(38): butt(S, R.uniform(-40, 40), R.choice((-12.4, -13.0, -11.9, -21.6))+R.gauss(0, .3))
    for _ in range(30): cap(S, R.uniform(-30, 40), R.choice((-13.4, -12.2, -20.5, -8, 1))+R.gauss(0, .4))
    for _ in range(26): scrap(S, R.choice(FOOD+chips+['bar1', 'bar3', 'candybag', 'jerky', 'nuts']), R.uniform(-45, 48), R.choice((-12.5, -11.8, -21.7, -13.7, -20.2))+R.gauss(0, .35), R.choice((.07, .13, .17)), crumple=R.uniform(0, .7))
    for n, x, y in (('longneck', -15.5, -10.2), ('can7', -16.1, -10.9), ('bot2', 7.6, -12.4), ('can8', 14.2, -11.7), ('cup_f', 16.3, -12.0), ('bot5', -27, -12.3), ('can1', 23.0, -20.4), ('can6', -3.6, -21.5), ('longneck', 9.0, -22.6), ('milk', 26.9, -6.5), ('bot3', 27.05, 4.2), ('can9', 30.8, -3.0), ('longneck', 35.0, -5.2), ('longneck', 34.8, -4.9), ('can6', 34.95, 1.3), ('can7', -29.5, -30.6), ('bot4', -38.7, -30.6)): lying(n, x, y)
    S.put('gallon', (-18.05, 3.1, ground(-18, 3)+.07), rot=(88, 0, 70)); S.put('bleach', (-12.7, 17.2, .10), rot=(88, 0, 20)); S.put('branches', (-17.6, 14.6, ground(-17.6, 14.6)), 0, .9); S.put('branches', (15.8, 17.4, ground(15.8, 17.4)), 120, .8); S.put('football', (17.4, 16.2, ground(17, 16)), 0); S.put('tyre', (17.4, -9.0+.9, ground(17.4, -8)+.09), 0); S.put('trashbag', (-20.6, -12.3, .128), 30, .9); S.put('trashbag', (-20.1, -12.05, .128), 200, .8); S.put('trashbags2', (30.9, -21.9, .12), 90); S.put('cardbox', (-20.9, -11.95, .128), 40, 1.1); S.put('crate1', (-15.5, -11.0, ground(-15, -11)), 20, dyn='crate_g')
    # traffic cone, knocked over & driven on; shopping-bag snagged on the fence; parking stops
    with S.at('cone', None):
        with S.xf((7.35, -10.6, ground(7, -10)), M=euler((0, 76, 35))), S.node('cone', (0, 0, .0), kind='pick', r=.16): S.box('rubber', (-.18, -.18, 0), (.18, .18, .03), bev=.01); S.lathe('plastic_orange', [(.125, .03), (.09, .24)], (0, 0, 0), 18); S.lathe('plastic_white', [(.09, .24), (.072, .345)], (0, 0, 0), 18); S.lathe('plastic_orange', [(.072, .345), (.024, .66), (0, .665)], (0, 0, 0), 18)
    bagsnag(S, (-18.52, 6.6, ground(-18.5, 6.6)+1.35), yaw=90); bagsnag(S, (10.4, 14.2, .06+.33), .3, .34, 20, 'solid_white') if 0 else None; bagsnag(S, (29.9, 9.55, 1.2), .3, .36, 0, 'solid_yellow')
    with S.at('station', 'ext', .8):
        for x, y, r, c in ((-7.35, 1.75, 1, 1), (-4.6, 1.78, -4, 1), (-1.85, 1.72, 2, 1), (10.95, 5.75, 88, 0), (11.0, 8.45, 93, 0), (11.3, 11.2, 78, 0)):
            with S.xf((x, y, ground(x, y)), r): S.box('dconc', (-.9, -.075, -.03), (.9, .075, .115), bev=.03, skip='d', uvo=(R.random(), R.random())); S.box('paint_yellow', (-.6, -.0765, .02), (-.1, -.0755, .08)) if 0 else None; [S.lathe('rust', [(0, 0), (.02, 0), (.014, .012), (0, .014)], (q, 0, .114), 7, dens=.2) for q in (-.6, .6)]
            S.collide((x-.9, y-.08, 0), (x+.9, y+.08, .12), surf='concrete') if abs(r) < 10 else S.collide((x-.08, y-.9, 0), (x+.08, y+.9, .12), surf='concrete')
    # grit: spalled concrete by broken joints, gravel swept to edges
    for _ in range(70): x = R.uniform(-9.5, 10.5); pebbles(S, x, 2.33, 5, .05)
    for _ in range(80): x, y = R.uniform(-17.5, 18.5), R.uniform(-11, 17.5); pebbles(S, x, y, 5, .25, R.choice(('dconc', 'roofgravel'))) if not (-9.5 < x < 10.5 and 2.3 < y < 14.4) else None
    for _ in range(60): pebbles(S, R.uniform(-40, 40), R.choice((-13.5, -20.5))+R.gauss(0, .08), 6, .14, 'roofgravel')
    for hx, hy, hr in json.load(open(f'{BUILD}/holes.json')): pebbles(S, hx, hy, 34, hr*.55, 'roofgravel', .006, .022)
    # cobwebs & feathers
    for c, w, n in (((-9.18, 2.78, 2.62), .3, (1, -.3, 0)), ((3.98, 2.8, 2.5), .34, (-1, -.4, 0)), ((-5.33, -5.63, 4.0), .34, (.6, 1, 0)), ((3.33, -5.97, 4.02), .3, (-.6, -1, 0)), ((9.12, 3.88, 2.76), .3, (-1, -.8, 0)), ((.15, 14.05, 1.98), .3, (.8, 1, 0)), ((-8.77, 4.25, 2.55), .38, (.7, .7, 0)), ((3.8, 9.34, 2.5), .36, (-.7, -.7, 0)), ((4.25, 13.75, 3.0), .5, (.7, -.7, 0)), ((9.75, 13.75, 2.9), .55, (-.7, -.7, 0)), ((9.75, 4.3, 2.9), .5, (-.7, .7, 0)), ((-2.07, 10.85, 2.28), .3, (.7, -.7, 0)), ((-2.07, 13.7, 2.3), .3, (.7, -.7, 0))): web(S, c, w, n)
    for x, y in ((-2.9, -1.3), (6.7, -2.2), (-9.9, 9.0), (4.9, -9.0), (.5, -13.0)): scrap(S, 'feather', x, y, .05, curl=.3)
    inside(S)
def inside(S):
    z = Z+.0008; W = 'inlit'
    def fl(k, x, y, w, c=0, yaw=None): scrap(S, k, x, y, w, yaw, z, crumple=c, zone=W, curl=.12)
    for k, x, y, w, c in (('receipt0', 1.5, 6.9, .058, 0), ('receipt1', 1.42, 7.3, .058, .3), ('receipt1', 1.15, 6.5, .058, 0), ('receipt0', 1.6, 7.75, .058, .6), ('scratch0', 1.35, 7.95, .1, 0), ('scratch1', .9, 7.4, .1, .2), ('gum0', 1.55, 5.7, .07, .2), ('bar2', -.4, 5.9, .14, .3), ('napkin', -7.85, 7.2, .16, .3), ('napkin', -7.7, 6.0, .16, .7), ('napkin', -7.95, 8.4, .16, 0), ('chip2', -1.35, 8.6, .16, .4), ('paper', 2.75, 7.0, .2, .1), ('receipt0', 2.8, 5.6, .058, 0), ('candybag', -5.0, 7.12, .13, .4), ('card1', -3.0, 7.15, .16, 0), ('card3', .35, 9.0, .2, 0), ('receipt1', -.3, 4.55, .058, 0), ('leafb0', -.7, 4.45, .05, 0), ('fly_room', -5.75, 4.9, .2, 0)): fl(k, x, y, w, c)
    for _ in range(12): leaf(S, -.4+R.gauss(0, .5), 4.5+abs(R.gauss(0, .35)), z=z, zone=W)
    for y in (6.25, 7.98):   # packaging pushed under the gondola kick
        for _ in range(9): x = R.uniform(-7.2, -1.9); sg = R.choice((-1, 1)); scrap(S, R.choice(('bar0', 'bar3', 'gum1', 'chip1', 'receipt0', 'card2', 'napkin')), x, y+sg*(.40+R.uniform(0, .06)), R.choice((.06, .12)), None, z, zone=W, crumple=R.choice((0, .3)))
    lying('can2', -1.62, 5.6, z=Z, zone=W); standing('cup_c', -8.3, 5.35, Z+.92, W); standing('cupopen', -8.42, 6.5, Z+.92, W); lying('cup_c', -7.85, 6.7, z=Z, zone=W); standing('cup_f', 2.35, 5.42, Z+1.02, W); standing('can7', 3.4, 5.1, Z+.9, W); standing('cup_c', 3.55, 7.2, Z+.9, W); [scrap(S, 'solid_white', -8.45+R.uniform(-.1, .2), 5.45+R.uniform(-.15, .15), .05, None, Z+.9205, zone=W) for _ in range(5)]; [straw(S, 0, 0) for _ in ()]
    for i in range(3): scrap(S, 'napkin', -8.4+i*.06, 6.75+i*.05, .15, None, Z+.921+i*.001, zone=W, crumple=.0 if i else .3)
    # trash can by the food counter, nearly full
    S.at('shop'); 
    with S.at('shop', 'int', 1.0): S.lathe('plastic_gray', [(0, .02), (.17, .0), (.21, .68), (.225, .69), (.215, .71), (.195, .69), (.165, .05), (0, .05)], (-7.75, 4.72, Z), 18); S.collide((-7.97, 4.5, 0), (-7.53, 4.94, .85)); S.lathe('plastic_black', [(.218, .62), (.224, .705), (.20, .70), (.18, .55)], (-7.75, 4.72, Z), 18)
    for i in range(16): a, r = R.uniform(0, 6.28), R.uniform(0, .13); scrap(S, R.choice(FOOD+['chip0', 'chip4', 'bar1']), -7.75+math.cos(a)*r, 4.72+math.sin(a)*r, R.choice((.13, .18, .22)), None, Z+.60+R.uniform(0, .07), crumple=.7, zone=W)
    for n, dx, dy, dz in (('cup_f', .05, .04, .70), ('can0', -.08, .02, .67), ('cup_c', .0, -.1, .69)): place(n, -7.75+dx, 4.72+dy, Z+dz, R.uniform(0, 360), rx=R.uniform(40, 80), zone=W, phys=1)
    # restroom: its own kind of mess
    for k, x, y, w, c in (('napkin', -1.5, 12.95, .16, .8), ('napkin', -.55, 13.3, .15, .6), ('tp', -.3, 12.85, .1, .8), ('napkin', -1.75, 12.35, .16, .4), ('paper', -.6, 11.35, .2, .3), ('receipt0', -1.3, 11.5, .058, .2)): scrap(S, k if k != 'tp' else 'napkin', x, y, w, None, z, crumple=c, zone='restlit')
    for i in range(5): scrap(S, 'napkin', -.20-i*.012, 13.1, .10, 90+R.uniform(-4, 4), Z+.55-i*.105, curl=.05, zone='restlit') if 0 else None
    for i in range(12): a, r = R.uniform(0, 6.28), R.uniform(0, .12); scrap(S, 'napkin', -1.82+math.cos(a)*r, 12.72+math.sin(a)*r, .2, None, Z+.55+R.uniform(0, .09), crumple=.75, zone='restlit')
    standing('bot3', -2.0, 13.6, Z, 'restlit'); butt(S, -1.55, 13.45, Z, 'restlit'); butt(S, -.7, 11.7, Z, 'restlit'); lying('can7', -.4, 13.6, z=Z, zone='restlit')
    # office + hall + bay
    for k, x, y, w, c in (('paper', 2.4, 12.3, .21, .1), ('paper', 2.7, 12.6, .21, 0), ('receipt1', 3.3, 12.0, .058, 0), ('card0', 2.0, 10.6, .3, 0), ('burgerwrap', 3.5, 12.5, .24, .7), ('card2', .5, 12.6, .15, 0), ('receipt0', .9, 10.4, .058, 0), ('leafb1', .7, 13.5, .05, 0), ('tape0', .35, 12.9, .2, 0)): scrap(S, k, x, y, w, None, z, crumple=c, zone='backlit')
    for k, x, y, w, c in (('card4', 6.0, 11.3, .5, 0), ('card1', 7.7, 5.2, .4, 0), ('card3', 5.6, 12.2, .35, 0), ('newspaper', 8.2, 10.4, .36, .3), ('paper', 5.4, 6.2, .21, .2), ('tape1', 6.6, 11.8, .25, 0), ('receipt0', 4.9, 11.6, .058, 0), ('fly_fish', 7.4, 8.4, .2, 0)): scrap(S, k, x, y, w, None, z, crumple=c, zone='baylit')
    for _ in range(18): leaf(S, R.uniform(4.8, 9.2), 4.35+abs(R.gauss(0, .3)), z=z, zone='baylit')
    for n, x, y in (('oil', 7.6, 13.3), ('oil2', 7.75, 13.35)): standing(n, x, y, Z+.92, 'baylit')
    lying('can6', 8.4, 6.2, z=Z, zone='baylit'); standing('longneck', 6.05, 13.35, Z+.92, 'baylit'); standing('can9', 7.15, 13.2, Z+.92, 'baylit')
