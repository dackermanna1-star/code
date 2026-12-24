"""Store interior: shop, clerk cage, food counter, hall, closet, restroom, office, storage bay. Floor z=.15"""
from geom import *
import products as PR, layout as L
from station import wall
from products import place, shelf
R = random.Random(5); Z = .15; C = 2.9
def door(S, name, hinge, w, h, yaw, open_deg, mat='metal_gray', t=.042, lever=True, panels=True, glass=None, zone='back', closer=False, sound='wood', **k):
    """slab door; closed position extends +x from hinge in local frame (yaw). open_deg signed about +z"""
    with S.at(zone, None), S.xf(hinge, yaw), S.node(name, (0, 0, 0), kind='door', open=open_deg, w=w, h=h, sound=sound, **k):
        S.box(mat, (0, -t/2, .01), (w, t/2, h), bev=.004); 
        for s in (-1, 1):
            if panels:
                for z0, z1 in ((.2, h*.45), (h*.52, h-.18)): S.box(mat, (.13, s*t/2-.004, z0), (w-.13, s*t/2+.004, z1), bev=.003)
            S.lathe('steel', [(0, 0), (.028, 0), (.028, .006), (.012, .012), (.012, .04), (0, .04)], (w-.07, s*t/2, 1.0), 12, axis='y') if s > 0 else S.box('steel', (w-.098, -t/2-.006, .972), (w-.042, -t/2, 1.028), bev=.004); S.box('steel', (w-.17, s*(t/2+.035)-.008, .99), (w-.06, s*(t/2+.035)+.008, 1.012), bev=.005); S.box('steel', (w-.08, min(s*t/2, s*(t/2+.035)), .992), (w-.06, max(s*t/2, s*(t/2+.035)), 1.01))
            S.box('steel', (.02, s*t/2-.001, .03), (w-.02, s*t/2+.0015, .2)) if closer else None

def skins(S):
    with S.at('shop', 'int', 1.0):
        fr = [(a, b, c, d) for a, b, c, d in ((-8.3, -5.0, .75, 2.6), (-4.8, -1.45, .75, 2.6), (1.0, 3.5, .75, 2.6), (-1.3, .56, 0, 2.45))]
        for m, a, b in (('trim', Z, .30), ('intwall', .30, C)):
            wall(S, m, -8.8, 3.8, 4.2, 4.215 if m == 'intwall' else 4.225, a, b, fr); wall(S, m, 4.2, 9.4, -8.8, -8.785 if m == 'intwall' else -8.775, a, b, axis='y'); wall(S, m, 4.2, 9.4, 3.785 if m == 'intwall' else 3.775, 3.8, a, b, axis='y')
            wall(S, m, -8.8, 3.8, 9.385 if m == 'intwall' else 9.375, 9.55, a, b, [(-8.32, -3.58, Z, 2.2), (.1, 1.2, Z, 2.25)])
        S.collide((-3.58, 9.38, 0), (.1, 9.55, 3)); S.collide((1.2, 9.38, 0), (4.0, 9.55, 3)); S.collide((-8.8, 9.38, 0), (-8.32, 9.55, 3)); S.collide((3.78, 4.2, 0), (4.2, 11.2, 3)); S.collide((3.85, 12.1, 0), (4.2, 13.8, 3))
        S.quad('vct', (-8.8, 4.18, Z), (3.8, 4.18, Z), (3.8, 9.55, Z), (-8.8, 9.55, Z), dens=1.9); S.quad('ceil', (-8.8, 9.4, C), (3.8, 9.4, C), (3.8, 4.2, C), (-8.8, 4.2, C), dens=.7)
        for x0, x1, z0, z1 in ((-8.3, -5.0, .75, 2.6), (-4.8, -1.45, .75, 2.6), (1.0, 3.5, .75, 2.6)): S.box('laminate_w', (x0-.05, 4.12, z0-.04), (x1+.05, 4.3, z0-.005), bev=.006)
        # troffers (one half dead) + leak-stained, sagging tile and an open bay with loose cable
        for i, (x, y) in enumerate(((-7.2, 5.4), (-7.2, 7.8), (-4.2, 5.4), (-4.2, 7.8), (-.9, 6.6), (2.4, 6.0), (2.4, 8.4))):
            S.box('metal_white', (x-.62, y-.32, C-.018), (x+.62, y+.32, C), bev=.004, skip='u'); dead = i == 2
            for s in (-1, 1): S.box('dead' if dead or (i == 5 and s > 0) else 'tubein', (x-.58, y+s*.145-.12, C-.026), (x+.58, y+s*.145+.12, C-.018), skip='u', dens=.3)
            for q in range(4): S.lathe('plastic_black', [(0, 0), (.006, .001), (0, .003)], (x+R.uniform(-.5, .5), y+R.uniform(-.24, .24), C-.0275), 5, dens=.1)   # dead insects behind the lens
            if not dead: S.light('I', 'AREA', (x, y, C-.035), 78 if i != 5 else 40, (.93, 1.0, .92), (1.16, .54))
        S.box('plastic_black', (-2.98, 4.82, C-.004), (-2.42, 5.38, C+.0), skip='u'); S.box('ceil', (-3.0, 4.85, C-.05), (-2.44, 5.36, C-.03), rot=(9, -4, 3)); S.tube('rubber', [(-2.7, 5.1, C), (-2.66, 5.1, C-.12), (-2.55, 5.12, C-.26), (-2.6, 5.2, C-.4)], .006, 5); S.tube('plastic_blue', [(-2.6, 5.0, C), (-2.5, 5.0, C-.18), (-2.44, 5.05, C-.1), (-2.38, 5.1, C)], .004, 5)
        # entrance: mats, bell, push plate, wet floor sign
        S.box('rubber', (-.85, 4.35, Z), (.65, 5.45, Z+.012), bev=.004, dens=1.6); S.put('wetfloor', (-1.55, 7.35, Z), 35, dyn='wetfloor')
        S.put('camera1', (3.55, 9.2, 2.72), 130); S.put('camera1', (-8.6, 4.4, 2.72), -40); S.panel('camera', (1.5, 9.375, 2.15), .32, face='s', off=.002); S.panel('exit', (-.37, 4.235, 2.62), .3, face='n', off=.01, t=.02, emis=True)
        S.panel('clock', (-1.0, 9.37, 2.45), .34, face='s', off=.012, t=.02); S.panel('restroom', (.65, 9.37, 2.42), .46, face='s', off=.003, t=.004); S.panel('norestroom', (1.46, 9.375, 1.72), .3, face='s', off=.002, roll=-2)
    with S.at('shop', None):
        for i, (l, a, w, m) in enumerate(((.085, 2, .009, 'plastic_black'), (.12, 60, .006, 'plastic_black'))):
            with S.node(f'clockhand{i}', (-1.0, 9.335-.003*i, 2.45), kind='clock', hand=i): S.box(m, (-1.0-w/2, 9.333-.003*i, 2.44), (-1.0+w/2, 9.336-.003*i, 2.45+l))

def front_door(S):
    with S.at('shop', None), S.xf((.50, 4.09, Z), 180), S.node('door_front', (0, 0, 0), kind='door', open=95, w=.93, h=2.22, sound='glass', closer=True, front=True):
        w, h, t = .93, 2.22, .022; f = .062
        for a, b in (((0, 0), (w, .16)), ((0, h-f), (w, h)), ((0, 0), (f, h)), ((w-f, 0), (w, h))): S.box('alu', (a[0], -t, a[1]+.008), (b[0], t, b[1]), bev=.003)
        S.box('alu', (f, -t-.045, .98), (w-f, -t-.025, 1.03), bev=.008); S.box('alu', (f, -t-.04, .985), (f+.03, -t, 1.02)); S.box('alu', (w-f-.03, -t-.04, .985), (w-f, -t, 1.02))   # push bar (inside)
        S.tube('alu', [(w-.03, t, .85), (w-.03, t+.045, .87), (w-.03, t+.05, .95), (w-.03, t+.05, 1.15), (w-.03, t+.045, 1.23), (w-.03, t, 1.25)], .011, 8)
        S.quad('glass', (w-f, 0, .16), (f, 0, .16), (f, 0, h-f), (w-f, 0, h-f), uv=(.1, 0, .55, 1))
        for k, x, z, q, r in (('hours', .3, 1.72, .22, 1), ('noloiter', .68, 1.7, .22, -2), ('ebt', .3, 1.32, .16, 3), ('nobills', .64, 1.36, .24, -1), ('alarm', .76, 1.98, .1, 0), ('u21', .3, 2.02, .17, 0)): S.panel(k, (x, .003, z), q, face='n', off=.0, roll=r); a, r4 = rect(k); S.plain('cardboard', (x, .0015, z), q, q/r4[4], 's', off=0, roll=-r)
        S.lathe('metal_yellow', [(.03, 0), (.022, .012), (.012, .03), (0, .034)], (.8, -.05, 2.1), 12); S.tube('metal_dark', [(.8, -.05, 2.13), (.8, -.03, 2.17), (.8, 0, 2.18)], .003, 5)

def cooler(S):
    y0 = 9.40; n = 6; w = .78; x0 = -8.31
    with S.at('shop', 'int', .8):
        S.box('metal_teal', (-8.8, 9.3, 2.2), (-3.4, 9.385, 2.72), bev=.006); S.box('metal_orange', (-8.8, 9.295, 2.2), (-3.4, 9.3, 2.25)); S.panel('store_sign', (-6.1, 9.3, 2.5), 3.2, .38, 's', .002)
        S.box('metal_white', (-8.4, 10.55, .1), (-3.5, 10.6, 2.35), dens=.6); S.box('metal_white', (-8.4, 9.5, .1), (-8.34, 10.6, 2.35), dens=.6); S.box('metal_white', (-3.57, 9.5, .1), (-3.5, 10.6, 2.35), dens=.6); S.box('metal_white', (-8.4, 9.5, 2.3), (-3.5, 10.6, 2.36), dens=.5); S.box('metal_gray', (-8.4, 9.4, Z-.02), (-3.5, 10.6, Z+.07), dens=.6)
        S.box('metal_dark', (-8.32, 9.385, Z), (-3.58, 9.4, Z+.1)); [S.box('plastic_black', (-8.2+i*.09, 9.38, Z+.02), (-8.14+i*.09, 9.386, Z+.085), dens=.2) for i in range(51)]
        for i in range(n+1): x = x0+i*w+.01; S.box('alu', (x-.022, 9.4, Z+.1), (x+.022, 9.45, 2.2), bev=.003)
        S.box('alu', (-8.33, 9.4, 2.14), (-3.6, 9.45, 2.2), bev=.003)
        for i in range(n):
            x = x0+(i+.03)*w+.04; S.box('tubecool', (x, 9.47, .4), (x+.02, 9.49, 2.1), dens=.2)
            for k in range(5):
                z = Z+.14+k*.385
                S.box('metal_white', (x0+i*w+.03, 9.52, z-.012), (x0+(i+1)*w-.01, 10.12, z), dens=.5)
                S.panel(f'strip{(i+k)%3}', (x0+(i+.5)*w, 9.518, z-.004), w-.07, .03, 's', .001, dens=.6)
        for i in (0, 2, 4): S.light('S', 'AREA', (x0+(i+1)*w, 9.5, 1.25), 15, (.90, .97, 1.0), (1.3, .05), (0, 1, -.1), axis='z')
    plan = [['bot0', 'bot1', 'bot2'], ['bot3', 'bot5', 'bot6'], ['bot4', 'can4', 'can5'], ['can0', 'can1', 'can8', 'can2'], ['longneck', 'can6'], ['can6', 'can7', 'can9']]
    for i in range(n):
        for k in range(5):
            z = Z+.14+k*.385; sk = plan[i] if (k or i < 3) else ['beer12', 'beer12b', 'soda12']
            if i == 1 and k == 4: sk = ['milk']
            shelf(sk, (x0+i*w+.05, 9.54), (x0+(i+1)*w-.03, 9.54), z+.001, (0, -1), .55, rows=3 if 'beer12' not in sk else 1, stock=.9 if i != 4 else .7, group=(3, 5) if 'beer12' not in sk else (1, 1))
        hx = x0+i*w+.02 if i % 2 == 0 else x0+(i+1)*w; s = 1 if i % 2 == 0 else -1
        with S.at('shop', None), S.xf((hx, 9.385, Z+.1), 0 if s > 0 else 180), S.node(f'cooler{i}', (0, 0, 0), kind='cooler', open=-88*s, w=w, h=1.95): cooler_door(S, w-.02, 1.94, s)
    S.collide((-8.4, 9.42, 0), (-3.5, 9.6, 3), tag='coolers')
def cooler_door(S, w, h, s):
    y = lambda a, b: (min(a*s, b*s), max(a*s, b*s)); f = .045
    for a, b in (((0, 0), (w, .09)), ((0, h-.05), (w, h)), ((0, 0), (f, h)), ((w-f, 0), (w, h))): p, q = y(-.035, .012); S.box('alu', (a[0], p, a[1]), (b[0], q, b[1]), bev=.004); p, q = y(.012, .02); S.box('plastic_black', (a[0]+.004, p, a[1]+.004), (b[0]-.004, q, b[1]-.004))
    g = [(f, 0, .09), (w-f, 0, .09), (w-f, 0, h-.05), (f, 0, h-.05)]; g = g if s > 0 else [g[1], g[0], g[3], g[2]]; S.quad('glasscool', *g, uv=(0, 0, 1, 1))
    p, q = y(-.075, -.055); S.box('plastic_black', (w-.035, p, .7), (w-.012, q, 1.2), bev=.006); p, q = y(-.06, -.03); S.box('plastic_black', (w-.034, p, .72), (w-.014, q, .76)); S.box('plastic_black', (w-.034, p, 1.14), (w-.014, q, 1.18))

def gondola(S, x0, x1, yc, plans, d=.36):
    with S.at('shop', 'int', .9):
        S.box('shelfw', (x0, yc-.012, Z), (x1, yc+.012, Z+1.42), bev=.004); S.box('metal_dark', (x0, yc-d, Z), (x1, yc+d, Z+.1), skip='d'); S.box('shelfw', (x0, yc-d-.02, Z+.1), (x1, yc+d+.02, Z+.125), bev=.004)
        for x in np.linspace(x0, x1, round((x1-x0)/.92)+1): S.box('metal_dark', (x-.014, yc-.024, Z), (x+.014, yc+.024, Z+1.45))
        for si, sg in enumerate((-1, 1)):
            for k, z in enumerate((.125, .47, .80, 1.12)):
                t = R.gauss(0, .5) if k else 0; dd = d-(.06 if k else -.02); n = round((x1-x0)/.92)
                for i in range(n):
                    a, b = x0+(x1-x0)*i/n+.004, x0+(x1-x0)*(i+1)/n-.004; tl = t+R.gauss(0, .35) if k else 0
                    if k: S.box('shelfw', (a, min(yc, yc+sg*dd), Z+z-.014), (b, max(yc, yc+sg*dd), Z+z), rot=(0, tl, 0), bev=.003)
                    S.panel(f'strip{(i+k+si)%3}', ((a+b)/2, yc+sg*(dd+.001), Z+z-.016), b-a, .036, 's' if sg < 0 else 'n', .002, roll=tl*(1 if sg > 0 else -1), dens=.8)
                    p = plans[si][k]; q0, q1 = (a+.01, yc+sg*dd), (b-.01, yc+sg*dd); sk = p if isinstance(p[0], str) else p[i % len(p)]; shelf(sk, q0, q1, Z+z+.002, (0, sg), dd-.03, rows=2, stock=.93)
        S.collide((x0-.02, yc-d-.03, 0), (x1+.02, yc+d+.03, Z+1.45))
def shop_fixtures(S):
    chips, candy, cans_, dry = [f'chip{i}' for i in range(8)], [f'bar{i}' for i in range(6)], ['food0', 'food1', 'food2', 'food3', 'tuna'], ['cereal', 'cereal2', 'crackers', 'mac', 'noodle']
    gondola(S, -7.3, -1.8, 6.25, [[chips[:4], chips[2:7], chips, ['nuts', 'jerky', 'candybag', 'cookies']], [['cookies', 'bread'], dry, ['honeybun', 'pie']+candy, candy+['candybag']]])
    gondola(S, -7.3, -1.8, 7.98, [[['det', 'tp', 'bleachx'][:2], cans_, cans_+['hotsauce'], ['meds', 'meds2', 'bandage', 'batt', 'airfresh']], [['charcoal', 'dogfood', 'washer'], ['oil', 'oil2', 'washer'], ['noodle', 'coffeecan', 'dogfood'], ['batt', 'meds', 'hotsauce', 'tuna']]])
    with S.at('shop', 'int', .9):   # end caps w/ peg hooks
        for y in (6.25, 7.98):
            S.box('shelfw', (-1.76, y-.36, Z+.1), (-1.74, y+.36, Z+1.42)); 
            for i in range(4):
                for j in range(3): yy, z = y-.27+i*.18, Z+.55+j*.33; S.tube('steel', [(-1.74, yy, z), (-1.60, yy, z), (-1.595, yy, z+.012)], .0025, 4, dens=.1); [place(('jerky', 'candybag', 'nuts')[j] if y < 7 else ('batt', 'airfresh', 'bandage')[j], -1.63-.035*q, yy, z-(.19 if y < 7 and j < 2 else .17 if y < 7 else (.11, .13, .055)[j])-.004, 90+R.gauss(0, 4), rx=R.gauss(0, 2)) for q in range(R.choice([0, 1, 2, 2]))]
        # chest freezer
        fx0, fx1, fy0, fy1 = -3.35, -1.95, 8.72, 9.36; S.collide((fx0, fy0, 0), (fx1, fy1, Z+.9))
        for a, b in (((fx0, fy0, Z+.06), (fx1, fy0+.05, Z+.86)), ((fx0, fy1-.05, Z+.06), (fx1, fy1, Z+.86)), ((fx0, fy0, Z+.06), (fx0+.05, fy1, Z+.86)), ((fx1-.05, fy0, Z+.06), (fx1, fy1, Z+.86)), ((fx0, fy0, Z+.06), (fx1, fy1, Z+.12))): S.box('metal_white', a, b, bev=.012)
        S.box('metal_dark', (fx0+.04, fy0+.04, Z), (fx1-.04, fy1-.02, Z+.06)); S.box('alu', (fx0-.004, fy0-.004, Z+.86), (fx1+.004, fy0+.035, Z+.885), bev=.004); S.box('alu', (fx0-.004, fy1-.035, Z+.86), (fx1+.004, fy1+.004, Z+.885), bev=.004); S.box('alu', (fx0-.004, fy0, Z+.86), (fx0+.035, fy1, Z+.885)); S.box('alu', (fx1-.035, fy0, Z+.86), (fx1+.004, fy1, Z+.885)); a, r = rect('icecream'); S.plain('products', ((fx0+fx1)/2, fy0, Z+.48), 1.1, .6, 's', r[:4], off=.003); S.panel('freezerbroke', (fx1, 9.05, Z+.55), .24, face='e', off=.003, roll=4)
        S.box('metal_white', (fx0+.05, fy0+.05, Z+.5), (fx1-.05, fy1-.05, Z+.51), dens=.6)
        for i in range(11):
            for j in range(2):
                if R.random() < .8: place('icecream' if i % 3 else 'pie', fx0+.14+i*.115, fy0+.19+j*.24+R.uniform(-.02, .02), Z+.512, 90+R.gauss(0, 9))
    with S.at('shop', None):
        for i in range(2):
            xa = fx0+.03+i*.66
            with S.node(f'freezerlid{i}', (xa, fy0, Z+.875+i*.012), kind='slide', dx=.62*(1 if i == 0 else -1), dy=0, sound='slide'):
                z = Z+.872+i*.012; S.quad('glasscool', (xa, fy0+.03, z), (xa+.68, fy0+.03, z), (xa+.68, fy1-.03, z), (xa, fy1-.03, z), uv=(0, 0, 1, .5)); S.box('alu', (xa, fy0+.03, z-.006), (xa+.02, fy1-.03, z+.008)); S.box('alu', (xa+.66, fy0+.03, z-.006), (xa+.68, fy1-.03, z+.008)); S.box('plastic_blue', (xa+.02, fy0+.03, z-.006), (xa+.66, fy0+.05, z+.012), bev=.003)
    with S.at('shop', 'int', .9):   # ATM, magazine rack, floor stacks
        S.box('metal_gray', (-2.05, 4.28, Z), (-1.55, 4.75, Z+1.32), bev=.015, col=True); S.box('metal_teal', (-2.07, 4.3, Z+1.32), (-1.53, 4.72, Z+1.62), bev=.012); S.panel('atm_top', (-1.8, 4.72, Z+1.47), .48, .2, 'n', .003, emis=True); S.panel('atm_screen', (-1.8, 4.75, Z+1.15), .3, face='n', off=.004, emis=True); S.box('plastic_black', (-1.95, 4.75, Z+.86), (-1.65, 4.83, Z+.94), bev=.006); S.panel('pump_keys', (-1.8, 4.79, Z+.945), .1, face='u', off=.001); S.box('plastic_black', (-1.92, 4.745, Z+.62), (-1.68, 4.755, Z+.7)); S.panel('cardmin', (-1.8, 4.75, Z+.38), .24, face='n', off=.003, roll=-2)
        for i in range(4): S.box('metal_dark', (-7.6, 4.32+i*.09, Z+.25+i*.2), (-6.2, 4.33+i*.09, Z+.52+i*.2), rot=(12, 0, 0)); [S.panel('newspaper' if (i+j) % 3 else R.choice(['fly_fish', 'ad_cola', 'ad_energy', 'forsale']), (-7.42+j*.24, 4.345+i*.09+.0, Z+.40+i*.2), .19, .24, 'n', .012, roll=R.gauss(0, 2), tilt=12) for j in range(6) if R.random() < .85]
        S.box('metal_dark', (-7.62, 4.26, Z), (-7.58, 4.72, Z+1.15)); S.box('metal_dark', (-6.22, 4.26, Z), (-6.18, 4.72, Z+1.15)); S.collide((-7.62, 4.2, 0), (-6.18, 4.72, 1.3))
        for lv, xs in enumerate(((-4.6, -4.18, -3.76), (-4.55, -4.12), (-4.38,))):
            for x in xs:
                for y in (4.45, 4.6) if lv < 2 else (4.5,): place(R.choice(['beer12', 'beer12b', 'soda12', 'soda12']), x, y, Z+lv*.271, 180+R.gauss(0, 2.5))
        S.collide((-4.82, 4.3, 0), (-3.54, 4.72, .75))
        for i, (x, y) in enumerate(((1.15, 4.42), (1.48, 4.42), (1.2, 4.44))): place('charcoal', x, y, Z+(0 if i < 2 else 0)+(.0 if i < 2 else .16), 180+R.gauss(0, 6), rx=0 if i < 2 else 0) if i < 2 else None
        for i in range(3): place('washer', .82+i*.16, 4.36, Z, R.uniform(0, 90)) if i else None
def counter(S):
    x0, x1, y0, y1 = 1.85, 2.45, 5.25, 8.35; H = Z+1.02
    with S.at('shop', 'int', 1.15):
        S.box('laminate', (x0+.03, y0, Z+.08), (x0+.05, y1, H-.04)); S.box('plastic_black', (x0+.07, y0, Z), (x0+.09, y1, Z+.08)); S.box('laminate', (x0+.03, y0, Z), (x1-.02, y0+.02, H-.04)); S.box('laminate_w', (x0-.02, y0-.03, H-.04), (x1, y1+.0, H), bev=.006); S.box('alu', (x0-.024, y0-.03, H-.042), (x0-.018, y1, H+.002))
        S.box('laminate', (x0+.03, y1-.02, Z), (3.0, y1, H-.04)); S.box('laminate_w', (x0-.02, y1-.0, H-.04), (3.02, y1+.42, H), bev=.006); S.box('laminate', (x0+.03, y1+.38, Z+.0), (3.0, y1+.4, H-.04)); S.box('laminate', (2.98, y1, Z), (3.0, y1+.4, H-.04)); S.box('laminate', (x0+.03, y1, Z), (x0+.05, y1+.4, H-.04))
        for i, z in enumerate((.45,)): S.box('laminate_w', (x0+.06, y0+.02, Z+z), (x1-.03, y1-.02, Z+z+.02))
        for i in range(9): S.box('metal_dark', (x0+.02, y0+.3+i*.33, Z+.15), (x0+.03, y0+.305+i*.33, H-.1), dens=.2)
        S.collide((x0, y0-.03, 0), (x1, y1+.42, H)); S.collide((x0, y1, 0), (3.02, y1+.42, H)); S.collide((x0+.03, 4.2, 0), (x1-.25, y0, 1.2)); S.box('laminate', (x0+.03, 4.23, Z), (x0+.06, y0, H-.04)); S.box('laminate_w', (x0-.02, 4.23, H-.04), (x0+.3, y0-.03, H), bev=.006)
        for a, b in ((4.23, 6.45), (7.3, y1+.4)):   # plexi cage
            for y in (a, b): S.box('alu', (x0+.0, y-.015, H), (x0+.03, y+.015, C-.45), bev=.003)
            S.box('alu', (x0, a, C-.48), (x0+.03, b, C-.45), bev=.003); 
            with S.at(lm=None): S.quad('plexi', (x0+.015, b, H+.02), (x0+.015, a, H+.02), (x0+.015, a, C-.48), (x0+.015, b, C-.48), uv=(a, 0, b, 1.4))
            S.collide((x0-.01, a, 0), (x0+.04, b, 3))
        for k, y, z, w, r in (('back10', 7.75, 1.86, .3, 3), ('cardmin', 6.05, 1.95, .28, -2), ('nobills', 5.55, 1.62, .26, 1), ('u21', 8.35, 1.95, .24, 0), ('fly_room', 5.0, 1.7, .19, -3), ('ad_lotto', 5.35, 2.16, .56, 0), ('handicap', 8.45, 1.55, .2, 2)): S.panel(k, (x0+.013, y, z), w, face='w', off=.0, roll=r); a, r4 = rect(k); S.plain('cardboard', (x0+.017, y, z), w, w/r4[4], 'e', off=0, roll=-r)
        # cigarette rack + cabinet behind
        S.box('metal_dark', (3.45, 4.7, Z+1.12), (3.78, 8.6, Z+1.16)); S.box('shelfw', (3.74, 4.7, Z+1.12), (3.78, 8.6, Z+2.28))
        for k in range(6):
            z = Z+1.16+k*.185; S.box('plastic_clear', (3.5+k*.03, 4.72, z-.008), (3.76, 8.58, z), dens=.6); S.panel(f'strip{k%3}', (3.498+k*.03, 5.7, z-.006), 1.9, .03, 'w', .001); S.panel(f'strip{(k+1)%3}', (3.498+k*.03, 7.6, z-.006), 1.9, .03, 'w', .001)
            for i in range(60):
                y = 4.77+i*.0635
                if R.random() < .84: place(f'cig{(i//4+k*3)%10}', 3.535+k*.03+R.uniform(0, .006), y, z+.002, -90+R.gauss(0, 2))
        for y in (4.7, 6.65, 8.6): S.box('shelfw', (3.45, y-.008, Z+1.12), (3.78, y+.008, Z+2.3))
        S.panel('ad_cigs', (3.6, 5.6, Z+2.42), .7, .3, 'w', .0, t=.01); S.panel('ad_cigs', (3.6, 7.6, Z+2.42), .7, .3, 'w', .0, t=.01)
        S.box('laminate_w', (3.3, 4.65, Z+.86), (3.78, 8.6, Z+.9), bev=.004); S.box('laminate', (3.34, 4.68, Z), (3.78, 4.7, Z+.86)); S.box('laminate', (3.34, 8.56, Z), (3.78, 8.58, Z+.86)); S.box('laminate', (3.74, 4.7, Z), (3.76, 8.56, Z+.86)); S.box('laminate_w', (3.36, 4.7, Z+.06), (3.74, 8.56, Z+.08)); S.collide((3.3, 4.65, 0), (3.8, 8.6, Z+.9))
        for i in range(5): S.box('laminate', (3.34, 4.68+i*.97-.01, Z), (3.74, 4.68+i*.97+.01, Z+.86))
    with S.at('shop', None):
        for i in range(4):   # cabinets: 2 doors, 2 drawers stacks
            y = 4.69+i*.97
            if i % 2 == 0:
                with S.node(f'cab{i}', (3.335, y+.02, Z+.08), kind='door', open=100, w=.9, h=.74, small=True, sound='cabinet'): S.box('laminate', (3.32, y+.015, Z+.08), (3.338, y+.945, Z+.84), bev=.003); S.box('steel', (3.295, y+.83, Z+.6), (3.32, y+.845, Z+.72), bev=.004)
            else:
                for j in range(3):
                    z = Z+.08+j*.255
                    with S.node(f'drawer{i}{j}', (3.33, y+.48, z), kind='slide', dx=-.32, dy=0, sound='drawer'): S.box('laminate', (3.32, y+.015, z), (3.338, y+.945, z+.245), bev=.003); S.box('steel', (3.295, y+.40, z+.15), (3.32, y+.56, z+.162), bev=.004); S.box('laminate_w', (3.338, y+.04, z+.02), (3.70, y+.05, z+.2)); S.box('laminate_w', (3.338, y+.91, z+.02), (3.70, y+.92, z+.2)); S.box('laminate_w', (3.338, y+.05, z+.02), (3.70, y+.91, z+.03)); S.box('laminate_w', (3.69, y+.05, z+.02), (3.70, y+.91, z+.2)); S.panel('receipt0', (3.45, y+.3, z+.031), .06, face='u', off=.002, roll=70+j*20); S.panel('scratch0', (3.5, y+.6, z+.031), .08, face='u', off=.002, roll=-30*j)
        with S.node('gate', (3.02, 8.57, Z), kind='door', open=-95, w=.74, h=.95, small=True, sound='cabinet'): S.box('laminate', (3.03, 8.55, Z+.12), (3.77, 8.58, H), bev=.004); S.box('steel', (3.68, 8.53, Z+.8), (3.72, 8.60, Z+.83))
        with S.node('drawer_reg', (0, 0, 0), kind='regdrawer') if 0 else S.xf(): pass
    S.put('register', (2.17, 6.92, H), 90, dyn='register'); S.put('regdrawer', (2.17, 6.92, H), 90, dyn='regdrawer'); S.put('stool', (2.95, 6.6, Z), 20, dyn='stool')
    with S.at('shop', 'int', 1.0):
        # counter clutter
        S.box('plastic_black', (1.93, 7.22, H), (2.03, 7.31, H+.035), rot=(0, 0, 8), bev=.006); S.panel('pump_keys', (1.98, 7.255, H+.036), .055, face='u', off=.001, roll=98); S.box('plastic_clear', (1.9, 8.42, H), (2.55, 8.72, H+.02)); 
        for i in range(8): S.box('plastic_clear', (1.92+i*.078, 8.45, H+.02), (1.925+i*.078, 8.7, H+.3), dens=.3); S.panel(f'scratch{i%2}', (1.96+i*.078, 8.6-.0, H+.15), .066, .1, 'n', .11, roll=R.gauss(0, 2)); S.panel(f'scratch{(i+1)%2}', (1.96+i*.078, 8.5, H+.16), .066, .1, 's', .05)
        S.lathe('plastic_clear', [(.055, 0), (.06, .02), (.06, .15), (.05, .16)], (2.3, 8.2, H), 14); S.lathe('plastic_red', [(.056, .16), (.056, .185), (0, .186)], (2.3, 8.2, H), 14); [place('jerky', 2.3+R.uniform(-.02, .02), 8.2+R.uniform(-.02, .02), H+.01, R.uniform(0, 360), rx=8) for _ in range(2)] if 0 else None
        for k in range(3):   # candy/gum rack on the customer side
            z = Z+.3+k*.22; S.box('metal_dark', (1.62, 5.4, z), (1.87, 7.2, z+.008), rot=(0, 14, 0)); S.box('metal_dark', (1.615, 5.4, z-.03), (1.625, 7.2, z+.02)); [place(R.choice(['bar0', 'bar1', 'bar2', 'bar3', 'bar4', 'bar5', 'gum0', 'gum1', 'gum0']), 1.71+R.uniform(-.01, .01), 5.48+i*.082, z+.012+(.006 if i % 3 else .0), 90+R.gauss(0, 3), ry=0, rx=0) for i in range(21) if R.random() < .85]
        for y in (5.4, 6.3, 7.2): S.box('metal_dark', (1.6, y-.006, Z), (1.88, y+.006, Z+.92))
        S.collide((1.6, 5.38, 0), (1.9, 7.22, 1.0))
        place('lighters', 2.0, 5.7, H, 90); [S.lathe(f'plastic_{c}', [(.011, 0), (.011, .06), (.006, .07), (0, .078)], (1.965+i%2*.03, 5.655+i*.0125, H+.09-.03), 8, dens=.2) for i, c in enumerate(('red', 'blue', 'green', 'yellow', 'white', 'red', 'black'))]
        place('gum0', 2.05, 6.7, H, 40); S.panel('receipt1', (1.98, 6.6, H), .06, face='u', off=.002, roll=60); S.panel('receipt0', (2.32, 6.45, H), .06, face='u', off=.002, roll=-130); S.put('pencup', (2.32, 7.45, H), 40); S.put('clipboard', (2.25, 5.5, H), 80); S.panel('iou', (3.78, 9.0, 1.6), .2, face='w', off=.004, roll=-3); S.panel('noloiter', (3.78, 9.0, 2.05), .26, face='w', off=.004)
        # CCTV monitor on a bracket + phone
        S.box('plastic_black', (2.9, 4.24, 2.0), (3.42, 4.62, 2.42), bev=.015); S.box('metal_dark', (3.12, 4.2, 2.1), (3.2, 4.26, 2.3)); S.box('plastic_beige', (3.5, 4.75, Z+.9), (3.68, 4.98, Z+.96), bev=.01); S.box('plastic_beige', (3.52, 4.77, Z+.96), (3.57, 4.96, Z+.995), bev=.012)
    S.tags['cctv'] = dict(c=[3.16, 4.622, 2.21], w=.42, h=.32, face='n'); S.tags['regdisp'] = dict(c=[2.17, 6.92, H], yaw=90)
def food_bar(S):
    x0, x1, y0, y1 = -8.78, -8.14, 4.95, 9.2; H = Z+.92
    with S.at('shop', 'int', 1.05):
        S.box('laminate_w', (x0, y0-.02, H-.035), (x1+.02, y1, H), bev=.006); S.box('laminate_w', (x0, y0, H), (x0+.02, y1, H+.14), bev=.003); S.box('laminate', (x0, y0, Z), (x1, y0+.02, H-.035)); S.box('laminate', (x0, y1-.02, Z), (x1, y1, H-.035)); S.box('plastic_black', (x0, y0, Z), (x1-.06, y1, Z+.09)); S.box('laminate_w', (x0, y0, Z+.09), (x1-.02, y1, Z+.11)); S.collide((x0, y0, 0), (x1+.02, y1, H))
        for i in range(6): S.box('laminate', (x0, y0+i*(y1-y0-.02)/5, Z+.09), (x1-.02, y0+i*(y1-y0-.02)/5+.02, H-.035))
        S.panel('coffee_sign', (x0-.0, 5.75, 2.25), 1.1, face='e', off=.008, t=.015); S.panel('coffeeprice', (x0, 6.62, 2.0), .3, face='e', off=.004, roll=2); S.panel('hotdogs', (x0, 8.05, 2.05), .36, face='e', off=.004, roll=-2); S.panel('foodpermit', (x0, 8.85, 1.9), .2, face='e', off=.006, t=.004); S.panel('employees', (x0, 8.85, 1.62), .2, face='e', off=.003)
        # fountain
        with S.xf((x0+.34, 7.3, H), 90):
            S.box('metal_dark', (-.42, -.26, 0), (.42, .3, .05), bev=.008); S.box('steel', (-.42, .02, .05), (.42, .3, .34), bev=.006); S.box('plastic_black', (-.42, -.2, .34), (.42, .3, .74), bev=.015); S.panel('fountain', (0, -.2, .55), .8, .25, 's', .003, emis=True); S.box('steel', (-.38, -.22, .05), (.38, .0, .056))
            for i in range(6): x = -.334+i*.1335; S.box('plastic_black', (x-.018, -.19, .27), (x+.018, -.13, .35), bev=.004); S.box('plastic_white', (x-.012, -.2, .2), (x+.012, -.19, .28))
        S.collide((x0, 6.88, 0), (x0+.62, 7.72, H+.74))
        # hot dog roller
        with S.xf((x0+.33, 8.2, H), 90):
            S.box('steel', (-.28, -.2, 0), (.28, .2, .12), bev=.006); [S.cyl('chrome', (-.26, -.16+i*.045, .135), (.26, -.16+i*.045, .135), .013, 10) for i in range(8)]; [S.tube('plastic_brown', [(-.16+j*.17, -.137+i*.09, .16), (-.1+j*.17, -.137+i*.09, .164), (-.04+j*.17, -.137+i*.09, .16)], .0125, 8) for i, j in ((0, 0), (0, 2), (2, 1), (3, 1))]
            for a, b in (((-.28, -.2), (-.27, .2)), ((.27, -.2), (.28, .2))): S.box('steel', (*a, .12), (*b, .34))
            with S.at(lm=None): S.quad('plexi', (-.27, -.2, .16), (.27, -.2, .16), (.27, -.08, .34), (-.27, -.08, .34), uv=(0, 0, 1, .3))
        for i, c in enumerate(('red', 'yellow', 'white')): S.lathe('plastic_'+c, [(0, 0), (.04, 0), (.04, .15), (.02, .17), (.012, .2), (0, .2)], (x0+.15, 8.62+i*.1, H), 12); S.tube('plastic_black', [(x0+.15, 8.62+i*.1, H+.2), (x0+.15, 8.62+i*.1, H+.235), (x0+.2, 8.62+i*.1, H+.23)], .006, 6)
        S.box('steel', (x0+.36, 8.6, H), (x0+.58, 8.72, H+.2), bev=.006); a, r = rect('napkin_disp'); S.plain('products', (x0+.58, 8.66, H+.1), .11, .16, 'e', r[:4], off=.001); S.box('plastic_white', (x0+.40, 8.62, H+.2), (x0+.54, 8.7, H+.206))
        for i, (y, n) in enumerate(((5.12, 9), (5.24, 6), (6.5, 7))): [S.lathe('plastic_white' if i < 2 else 'plastic_red', [(.03, 0), (.042, .1), (.044, .105)], (x0+.16, y, H+j*.012), 12, dens=.15) for j in range(n)]
        S.lathe('plastic_brown', [(0, 0), (.05, 0), (.05, .1), (.045, .1), (.045, .02), (0, .02)], (x0+.42, 5.12, H), 12); [S.tube('plastic_red', [(x0+.42+R.uniform(-.02, .02), 5.12+R.uniform(-.02, .02), H+.03), (x0+.42+R.uniform(-.05, .05), 5.12+R.uniform(-.05, .05), H+.19)], .0022, 4, dens=.1) for _ in range(9)]
        S.box('dconc', (x0+.02, 6.95+.0, H+.0), (x0+.03, 6.96, H+.01)) if 0 else None
    S.put('coffeemaker', (x0+.24, 5.75, H), 90, dyn='coffeemaker'); S.put('coffeemaker', (x0+.24, 6.2, H), 88)
    mwy = 4.95+.0
    with S.at('shop', 'int', 1.05):   # microwave body on a shelf bracket over the prep end
        my, mz = 9.0-.0, 1.42; 
    with S.at('shop', 'int', 1.2), S.xf((x0+.24, 6.62-.0, H), 90): pass
    microwave(S, (x0+.27, 8.93-.0-.0, H) if 0 else (-8.42, 9.02, H), 90)
    with S.at('shop', None):
        for i in range(5):
            y = y0+i*(y1-y0-.02)/5+.02; wd = (y1-y0-.02)/5-.022; odd = i % 2
            with S.node(f'base{i}', (x1-.01, y+(wd if odd else 0), Z+.11), kind='door', open=-100 if not odd else 100, w=wd, h=.76, small=True, sound='cabinet'): S.box('laminate', (x1-.02, y, Z+.11), (x1, y+wd, H-.045), bev=.003); yy = y+.06 if odd else y+wd-.06; S.box('steel', (x1, yy-.006, H-.22), (x1+.025, yy+.006, H-.1), bev=.004)
    for i in range(5):
        y = y0+(i+.5)*(y1-y0)/5
        for _ in range(4): place(R.choice(['cup_f', 'coffeecan', 'cup_c', 'noodle', 'tp', 'bot3']), R.uniform(-8.65, -8.35), y+R.uniform(-.28, .28), Z+.111, R.uniform(0, 360))
def microwave(S, pos, yaw):
    with S.xf(pos, yaw):
        w, d, h = .5, .36, .29
        with S.at('shop', 'int', 1.3):
            S.box('metal_white', (-w/2, -d/2, .01), (-w/2+.02, d/2, h), bev=.004); S.box('metal_white', (w/2-.13, -d/2, .01), (w/2, d/2, h), bev=.004); S.box('metal_white', (-w/2, -d/2, h-.02), (w/2, d/2, h), bev=.004); S.box('metal_white', (-w/2, -d/2, .01), (w/2, d/2, .035), bev=.004); S.box('metal_white', (-w/2, d/2-.02, .01), (w/2, d/2, h)); S.panel('mw_panel', (w/2-.065, -d/2, h/2+.005), .115, .255, 's', .002, dens=1.5); [S.box('rubber', (x-.02, y-.02, 0), (x+.02, y+.02, .012)) for x in (-.2, .2) for y in (-.13, .13)]
        S.collide((-w/2, -d/2, 0), (w/2, d/2, h), tag='microwave')
        with S.at('shop', None):
            with S.node('mw_door', (-w/2+.004, -d/2, .02), kind='mwdoor', open=-105): S.box('plastic_black', (-w/2, -d/2-.03, .015), (w/2-.13, -d/2-.018, h-.004), bev=.004); S.box('glassd', (-w/2+.05, -d/2-.0315, .06), (w/2-.18, -d/2-.0305, h-.05)); S.box('plastic_black', (w/2-.165, -d/2-.055, .05), (w/2-.148, -d/2-.03, h-.04), bev=.005)
            with S.node('mw_plate', (-.065, 0, .04), kind='mwplate'): S.lathe('plexi', [(0, .004), (.125, .004), (.13, .01), (.125, .012), (0, .008)], (-.065, 0, .036), 24)
            S.tags['mw'] = dict(yaw=yaw, disp=[float(v) for v in (S.X[0]@V(w/2-.065, -d/2-.0045, h/2+.005+.0985)+S.X[1])], btn=[float(v) for v in (S.X[0]@V(w/2-.065, -d/2, h/2)+S.X[1])], inside=[float(v) for v in (S.X[0]@V(-.065, 0, .16)+S.X[1])])

def back(S):
    H2 = 2.65
    with S.at('back', 'int', .8):
        def skin(m, a, b, y0, y1, holes=(), ax='x', z1=H2, base='trim'):
            wall(S, base, a, b, y0, y1, Z, Z+.13, holes, axis=ax); wall(S, m, a, b, y0, y1, Z+.13, z1, holes, axis=ax)
        # hall
        skin('intwall_g', 9.55, 13.8, -.1, 0, [(9.85, 10.8, Z, 2.25), (11.95, 12.75, Z, 2.2)], 'y'); skin('intwall_g', 9.55, 13.8, 1.3, 1.42, [(10.2, 11.02, Z, 2.2)], 'y'); skin('intwall_g', 0, 1.3, 13.72, 13.8, [(.18, 1.12, Z, 2.3)]); 
        S.quad('vct', (0, 9.55, Z), (1.3, 9.55, Z), (1.3, 13.82, Z), (0, 13.82, Z)); S.quad('ceil', (-.1, 13.8, H2), (1.42, 13.8, H2), (1.42, 9.4, H2), (-.1, 9.4, H2)); S.box('intwall', (.1, 9.4, 2.25), (1.2, 9.55, 2.9)) if 0 else None
        S.box('metal_white', (.35, 11.2, H2-.09), (.95, 11.4, H2)) if 0 else None; S.box('metal_white', (.55, 11.0, H2-.05), (.75, 12.2, H2), bev=.006); S.box('tubeback', (.60, 11.03, H2-.075), (.70, 12.17, H2-.05), bev=.01); S.light('B', 'AREA', (.65, 11.6, H2-.09), 26, (.95, 1.0, .9), (.12, 1.14))
        S.collide((-.1, 9.55, 0), (0, 9.85, 3)); S.collide((-.1, 10.8, 0), (0, 11.95, 3)); S.collide((-.1, 12.75, 0), (0, 13.8, 3)); S.collide((1.3, 9.55, 0), (1.42, 10.2, 3)); S.collide((1.3, 11.02, 0), (1.42, 13.8, 3))
        for h, ax, a, b, o in (((11.95, 12.75), 'y', -.11, .01, 2.2), ((10.2, 11.02), 'y', 1.29, 1.43, 2.2)):
            for y in h: S.box('trim', (a-.01, y-.035, Z), (b+.01, y+.035, o+.05), bev=.004)
            S.box('trim', (a-.01, h[0]-.035, o), (b+.01, h[1]+.035, o+.07), bev=.004)
        S.panel('restroom', (0, 12.35, 2.4), .3, face='e', off=.004); S.panel('norestroom', (0, 11.6, 1.7), .28, face='e', off=.003, roll=2); S.panel('fly_fish', (1.3, 11.6, 1.75), .22, face='w', off=.003, roll=-4); S.panel('exit', (.65, 13.72, 2.47), .3, face='s', off=.01, t=.02, emis=True); S.panel('employees', (1.3, 11.35, 1.5), .24, face='w', off=.003)
        S.put('extinguisher', (.14, 11.3, Z+.6), 0) if 0 else S.put('extinguisher', (1.14, 9.75, Z), 200); S.put('cardbox', (.27, 13.35, Z), 5, dyn='boxhall'); S.put('broom', (.09, 11.25, Z), rot=(0, 5, 90))
        # janitor closet
        skin('intwall', -2.1, -.1, 9.55, 9.6); skin('intwall', -2.1, -.1, 10.9, 11.0); skin('intwall', 9.55, 11.0, -2.15, -2.1, ax='y'); S.quad('slab', (-2.1, 9.55, Z), (0, 9.55, Z), (0, 11.0, Z), (-2.1, 11.0, Z)); S.quad('ceil', (-2.1, 11.0, H2), (0, 11.0, H2), (0, 9.5, H2), (-2.1, 9.5, H2)); S.collide((-2.2, 10.88, 0), (-.1, 11.05, 3)); S.collide((-2.3, 9.5, 0), (-2.1, 11, 3))
        S.box('dconc', (-2.08, 9.65, Z), (-1.4, 10.3, Z+.26), bev=.02); S.box('plastic_black', (-2.02, 9.71, Z+.255), (-1.46, 10.24, Z+.262)); S.tube('chrome', [(-2.09, 9.97, Z+.75), (-1.95, 9.97, Z+.78), (-1.9, 9.97, Z+.76), (-1.88, 9.97, Z+.68)], .012, 8); S.collide((-2.08, 9.65, 0), (-1.4, 10.3, .4)); S.box('metal_white', (-2.09, 9.62, 1.45), (-1.75, 10.85, 1.47)); S.box('metal_white', (-2.09, 9.62, 1.85), (-1.75, 10.85, 1.87))
        for i, (n, y, z) in enumerate((('bleach', 9.75, 1.47), ('cleaner1', 9.95, 1.47), ('draino', 10.15, 1.47), ('cleaner5l', 10.4, 1.47), ('cleaner2', 10.65, 1.47), ('spraycan', 9.8, 1.87), ('cleaner2', 9.95, 1.87), ('bleach', 10.3, 1.87))): S.put(n, (-1.92, y, z), 90+R.uniform(-25, 25), dyn=f'clean{i}')
        mopbucket(S, (-.62, 10.55, Z)); S.put('dustpan', (-.95, 9.72, Z), 60)
        S.lathe('bulbx' if 0 else 'tubeback', [(0, -.05), (.03, -.03), (.035, 0), (.015, .04)], (-1.1, 10.3, H2-.06), 12); S.light('B', 'POINT', (-1.1, 10.3, H2-.14), 9, (1.0, .82, .58), (.06, .06))
        # restroom
        for m, a, b in (('rtile', Z, 1.5), ('intwall_g', 1.5, H2)):
            wall(S, m, -2.1, -.1, 11.0, 11.05, a, b); wall(S, m, -2.1, -.1, 13.75, 13.8, a, b); wall(S, m, 11.0, 13.8, -2.15, -2.1, a, b, axis='y'); wall(S, m, 11.0, 13.8, -.11, -.1, a, b, [(11.95, 12.75, Z, 2.2)], axis='y')
        S.box('rtile', (-2.1, 11.05, 1.5), (-.11, 11.062, 1.53)); S.quad('rfloor', (-2.1, 11.05, Z), (-.1, 11.05, Z), (-.1, 13.75, Z), (-2.1, 13.75, Z), dens=1.6); S.quad('ceil', (-2.1, 13.75, H2), (-.1, 13.75, H2), (-.1, 11.05, H2), (-2.1, 11.05, H2)); S.collide((-2.3, 11, 0), (-2.1, 13.8, 3))
        S.box('metal_white', (-1.4, 12.2, H2-.06), (-.8, 12.5, H2), bev=.01); S.box('tuberest', (-1.36, 12.24, H2-.085), (-.84, 12.46, H2-.06), bev=.015); S.light('R', 'AREA', (-1.1, 12.35, H2-.1), 20, (.92, 1.0, .95), (.5, .2))
        S.put('toilet', (-1.12, 13.41, Z), 90, dyn=None, col=(.45, .68, .5)); S.collide((-1.35, 13.55, 0), (-.9, 13.76, .93)); S.tube('chrome', [(-1.42, 13.74, Z+.18), (-1.42, 13.62, Z+.18), (-1.36, 13.58, Z+.3), (-1.32, 13.58, Z+.42)], .006, 6)
        S.box('plastic_white', (-.24, 13.0, Z+.62), (-.11, 13.22, Z+.86), bev=.02); S.lathe('plastic_white', [(.02, 0), (.055, 0), (.055, .1), (.02, .1)], (-.27, 13.1, Z+.55), 14, axis='y'); S.put('plunger', (-1.75, 13.55, Z), 0); S.lathe('dconc', [(0, .001), (.06, .001), (.065, 0)], (-1.05, 12.3, Z), 14)
        for i in range(5): S.box('plastic_black', (-1.09+i*.018, 12.26, Z+.001), (-1.082+i*.018, 12.34, Z+.003), dens=.2)
        # sink + mirror + dispensers
        S.lathe('plastic_white', [(0, .0), (.05, 0), (.2, .13), (.225, .155), (.225, .165), (.205, .165), (.17, .11), (.03, .055), (0, .055)], (-1.87, 11.75, Z+.70), 22, dens=1.4); S.box('plastic_white', (-2.1, 11.53, Z+.76), (-1.93, 11.97, Z+.868), bev=.015); S.lathe('plastic_white', [(.07, 0), (.05, .3), (.06, .7)], (-1.93, 11.75, Z), 12); S.collide((-2.1, 11.52, 0), (-1.64, 11.98, Z+.88))
        S.tube('chrome', [(-2.0, 11.75, Z+.86), (-2.0, 11.75, Z+.96), (-1.97, 11.75, Z+.985), (-1.9, 11.75, Z+.975), (-1.88, 11.75, Z+.95)], .011, 8); S.box('alu', (-2.1, 11.45, 1.32), (-2.085, 12.05, 2.05)); S.box('mirror', (-2.086, 11.47, 1.34), (-2.083, 12.03, 2.03))
        S.box('plastic_black', (-2.1, 12.25, 1.25), (-1.98, 12.52, 1.65), bev=.012); S.box('plastic_white', (-2.04, 12.29, 1.22), (-1.985, 12.48, 1.255), rot=(0, 10, 0)); S.put('trashcan_r', (-1.82, 12.72, Z), 30, .72); S.collide((-2.05, 12.5, 0), (-1.6, 12.95, .8)); S.box('plastic_white', (-2.1, 11.2, 1.3), (-2.0, 11.32, 1.5), bev=.01)
        S.panel('flush', (-1.12, 13.75, 1.42), .22, face='s', off=.004, roll=-3); S.panel('employees', (-2.1, 11.75, 2.2), .22, face='e', off=.004)
        # office
        skin('intwall_b', 1.42, 3.85, 9.55, 9.6); skin('intwall_b', 1.42, 4.0, 13.72, 13.8); skin('intwall_b', 9.55, 13.8, 3.8, 4.2, [(11.25, 12.1, Z, 2.2)], 'y'); S.quad('vct', (1.3, 9.55, Z), (4.2, 9.55, Z), (4.2, 13.8, Z), (1.3, 13.8, Z)); S.quad('ceil', (1.42, 13.8, H2), (3.85, 13.8, H2), (3.85, 9.55, H2), (1.42, 9.55, H2))
        S.box('metal_white', (2.0, 11.2, H2-.05), (3.2, 11.4, H2), bev=.006); S.box('tubeback', (2.03, 11.25, H2-.075), (3.17, 11.35, H2-.05), bev=.01); S.light('B', 'AREA', (2.6, 11.3, H2-.09), 30, (.95, 1.0, .9), (1.14, .12))
        S.box('laminate_w', (2.2, 13.02, Z+.72), (3.78, 13.7, Z+.75), bev=.004); S.box('metal_gray', (2.22, 13.06, Z), (2.62, 13.68, Z+.72), bev=.006); S.box('metal_gray', (3.74, 13.06, Z), (3.77, 13.68, Z+.72)); S.collide((2.2, 13.02, 0), (3.8, 13.72, Z+.75)); [S.box('metal_dark', (2.35, 13.05, Z+.62-i*.22), (2.49, 13.06, Z+.635-i*.22)) for i in range(3)]
        S.put('woodchair', (3.05, 12.62, Z), 170, dyn='officechair'); S.put('tv', (3.45, 13.42, Z+.75), 200); S.put('pencup', (2.45, 13.4, Z+.75), 0); S.put('clipboard', (2.85, 13.25, Z+.75), 15); S.panel('paper', (2.62, 13.22, Z+.75), .2, face='u', off=.002, roll=20); S.panel('receipt0', (3.05, 13.35, Z+.75), .06, face='u', off=.002, roll=80); S.panel('receipt1', (3.1, 13.2, Z+.75), .06, face='u', off=.003, roll=-25); place('cup_c', 2.72, 13.5, Z+.75, 40, zone='back'); place('can4', 2.95, 13.55, Z+.75, 10, zone='back')
        S.box('woodraw', (2.3, 13.7, 1.35), (3.5, 13.72, 2.05)); [S.panel(k, (x, 13.7, z), w, face='s', off=.004+i*.0006, roll=r) for i, (k, x, z, w, r) in enumerate((('calendar', 2.52, 1.7, .32, 1), ('iou', 2.95, 1.75, .2, -4), ('paper', 3.18, 1.62, .19, 3), ('fly_cat', 3.36, 1.8, .16, -5), ('receipt0', 2.78, 1.6, .07, 6), ('foodpermit', 3.0, 1.5, .13, 2)))]
        S.box('metal_dark', (1.5, 13.1, Z), (2.05, 13.65, Z+.62), bev=.012, col=True); S.lathe('steel', [(0, 0), (.04, 0), (.04, .02), (.02, .03), (0, .03)], (1.78, 13.1, Z+.36), 16, axis='y') if 0 else S.box('steel', (1.74, 13.07, Z+.34), (1.8, 13.1, Z+.4), bev=.008); S.put('steelshelf', (1.75, 9.92, Z), 90, col=(1.1, .5, 2.1)) if 0 else S.put('wornrack', (3.45, 10.1, Z), 270, col=(.92, .6, 1.9)); [S.put('cardbox', (3.45+R.uniform(-.04, .04), 9.85+i%2*.46, Z+.24+.51*(i//2)), 90+R.uniform(-9, 9), .82) for i in range(6) if i != 3]
        # breaker panel with the canopy disconnect
        S.box('metal_gray', (3.7, 10.72, 1.15), (3.8, 11.12, 1.95), bev=.008); S.panel('breakers', (3.7, 10.92, 1.58), .3, .5, 'w', .002, dens=1.4); S.box('metal_gray', (3.62, 10.46, 1.35), (3.8, 10.66, 1.75), bev=.01); S.panel('danger_hv', (3.62, 10.56, 1.45), .13, face='w', off=.002); S.panel('breaker', (3.79, 10.56, 2.0), .24, face='w', off=.004, roll=-4); S.tube('galv', [(3.76, 10.9, 1.95), (3.76, 10.9, H2)], .02, 8); S.tube('galv', [(3.76, 10.56, 1.75), (3.76, 10.56, H2)], .016, 8)
    with S.at('back', None):
        with S.node('sw_canopy', (3.62, 10.44, 1.6), kind='lever', light='C', open=-110): S.box('plastic_red', (3.6, 10.42, 1.585), (3.63, 10.455, 1.72), bev=.005); S.box('metal_dark', (3.6, 10.43, 1.57), (3.66, 10.47, 1.615), bev=.004)
        for nm, (x, y, z), f, lt in (('sw_hall', (1.29, 9.75, 1.3), 'w', 'B'), ('sw_rest', (.004, 11.82, 1.3), 'e', 'R'), ('sw_office', (1.43, 11.2, 1.3), 'e', 'B'), ('sw_shop', (1.35, 9.372, 1.3), 's', 'I'), ('sw_bay', (4.21, 11.05, 1.3), 'e', 'Y')):
            n, rt, up = FACE[f]; o = V(x, y, z)
            with S.at(lm=None), S.node(nm, tuple(o), kind='switch', light=lt, face=f):
                with S.xf(o, M=np.stack([rt, up, n], 1)): S.box('plastic_beige', (-.035, -.057, 0), (.035, .057, .006), bev=.002); S.box('plastic_white', (-.005, -.012, .004), (.005, .012, .016), rot=(18, 0, 0), bev=.002)
        with S.node('faucet', (-2.0, 11.88, Z+.89), kind='faucet', spout=[-1.88, 11.75, Z+.945], bottom=Z+.76): S.lathe('chrome', [(0, 0), (.02, 0), (.018, .03), (.024, .035), (.022, .05), (0, .052)], (-2.0, 11.88, Z+.868), 10)
        with S.node('faucet2', (-2.09, 10.1, Z+.76), kind='faucet', spout=[-1.88, 9.97, Z+.68], bottom=Z+.26): S.lathe('chrome', [(0, 0), (.012, 0), (.012, .04), (0, .04)], (-2.07, 10.1, Z+.74), 8); S.box('chrome', (-2.1, 10.07, Z+.78), (-2.04, 10.13, Z+.79), bev=.003)
        with S.node('flush', (-1.30, 13.515, Z+.60), kind='flush'): S.box('chrome', (-1.315, 13.505, Z+.588), (-1.285, 13.54, Z+.612), bev=.004); S.box('chrome', (-1.315, 13.497, Z+.592), (-1.215, 13.508, Z+.608), bev=.004) 
    door(S, 'door_rest', (-.05, 12.75, Z), .78, 2.03, -90, -98, 'metal_teal', closer=False); door(S, 'door_office', (1.36, 10.22, Z), .79, 2.03, 90, -98, 'metal_brown'); door(S, 'door_bay', (4.0, 11.27, Z), .82, 2.03, 90, -100, 'metal_gray', sound='metal'); door(S, 'door_rear', (1.10, 13.92, Z), .90, 2.12, 180, 110, 'metal_gray', sound='metal', closer=True)
def mopbucket(S, p):
    S.collide((p[0]-.25, p[1]-.18, 0), (p[0]+.25, p[1]+.18, .6), tag='mop')
    with S.xf(p, 25):
        for a, b in (((-.22, -.15, .06), (.22, .15, .09)), ((-.22, -.15, .08), (-.2, .15, .38)), ((.2, -.15, .08), (.22, .15, .38)), ((-.22, -.15, .08), (.22, -.13, .38)), ((-.22, .13, .08), (.22, .15, .38))): S.box('plastic_yellow', a, b, bev=.006)
        S.box('water', (-.2, -.13, .27), (.2, .13, .275)) if 0 else S.box('plastic_brown', (-.2, -.13, .26), (.2, .13, .265)); S.box('plastic_yellow', (-.18, -.16, .36), (.02, .16, .52), bev=.01); [S.cyl('rubber', (x, y-.012, .03), (x, y+.012, .03), .03, 10) for x in (-.18, .18) for y in (-.13, .13)]; S.tube('wood', [(.1, .02, .12), (.16, .05, .8), (.23, .1, 1.45)], .012, 8); [S.tube('plastic_beige', [(.1+R.uniform(-.02, .02), .02, .3), (.1+R.uniform(-.07, .07), .02+R.uniform(-.06, .06), .2), (.1+R.uniform(-.09, .09), .02+R.uniform(-.08, .08), .1)], .006, 4, dens=.1) for _ in range(16)]
def bay(S):
    H3 = 3.45
    with S.at('bay', 'int', .7):
        for m, a, b in (('cmu_gray', Z, 1.3), ('cmu_white', 1.3, H3)):
            wall(S, m, 4.2, 9.8, 13.79, 13.8, a, b); wall(S, m, 4.2, 13.8, 9.79, 9.8, a, b, [(7.6, 8.9, 1.9, 2.6)], axis='y'); wall(S, m, 4.2, 13.8, 4.2, 4.21, a, b, [(11.25, 12.1, Z, 2.2)], axis='y'); wall(S, m, 4.2, 9.8, 4.2, 4.21, a, b, [(4.9, 9.1, Z, 3.05)])
        S.quad('bayfloor', (4.2, 4.1, Z), (9.8, 4.1, Z), (9.8, 13.8, Z), (4.2, 13.8, Z), dens=1.2); S.box('shutter', (4.93, 4.12, Z), (9.07, 4.13, 3.05)); S.box('ply', (4.2, 4.2, H3), (9.8, 13.8, H3+.02), skip='u', dens=.6)
        for i in range(13): S.box('woodraw', (4.2, 4.5+i*.75, H3-.2), (9.8, 4.54+i*.75, H3), dens=.5, uvo=(R.random(), 0))
        for y in (6.6, 10.6):
            S.box('metal_white', (6.3, y-.08, 2.95), (7.6, y+.08, 3.02), bev=.006); S.box('tubeback', (6.33, y-.055, 2.925), (7.57, y+.055, 2.952), bev=.012); S.light('Y', 'AREA', (6.95, y, 2.91), 34 if y < 7 else 20, (.95, 1.0, .9), (1.2, .12)); [S.tube('metal_dark', [(x, y, 3.02), (x, y, H3)], .004, 4) for x in (6.45, 7.45)]
        for sy in (5.4, 7.2, 9.0): S.put('steelshelf', (9.45, sy, Z), 90, col=(1.1, .5, 2.1)); [S.put('cardbox', (9.45+R.uniform(-.05, .05), sy-.28+j*.52, Z+zz), 90+R.uniform(-8, 8), R.uniform(.72, .85)) for zz in (.13, .70, 1.27) for j in range(2) if R.random() < .72]
        for i, (x, y) in enumerate(((4.6, 12.9), (4.62, 12.4), (5.1, 12.95))): [place(R.choice(['beer12', 'beer12b', 'soda12']), x, y, Z+.0+k*.271, R.gauss(90 if i < 2 else 0, 3), zone='bay') for k in range(R.randint(2, 4))]
        S.collide((4.35, 12.1, 0), (5.35, 13.15, 1.0))
        S.box('woodraw', (6.2, 13.05, Z+.86), (8.6, 13.75, Z+.92), bev=.004); [S.box('woodraw', (x, y, Z), (x+.09, y+.09, Z+.86)) for x in (6.24, 8.47) for y in (13.09, 13.62)]; S.box('woodraw', (6.25, 13.1, Z+.25), (8.55, 13.7, Z+.28)); S.collide((6.2, 13.05, 0), (8.6, 13.78, Z+.92)); S.panel('ghost_service', (7.4, 13.79, 2.25), 1.9, .4, 's', .02, t=.02, roll=1.5); S.box('ply', (6.3, 13.76, 1.3), (8.5, 13.785, 2.0))
        S.put('jerrycan', (8.2, 13.4, Z+.92), 30); S.put('oiltin', (6.5, 13.5, Z+.92), 10); S.put('spraycan', (6.7, 13.55, Z+.92), 0, dyn='spray0'); S.put('boombox', (7.4, 13.5, Z+.92), 185); S.put('oiltin', (6.9, 13.3, Z+.28), 60); S.put('cement', (7.9, 13.3, Z+.28), 85); S.put('handtruck', (5.75, 13.35, Z), 180, col=(.6, .5, 1.3)); S.put('tyre', (4.62, 5.0, Z+.09), 0); S.put('tyre', (4.63, 5.02, Z+.255), 70); S.put('tyre', (4.6, 5.0, Z+.42), 20); S.put('tyre', (4.55, 5.85, Z+.3), rot=(80, 0, 95)); S.collide((4.25, 4.65, 0), (4.95, 5.35, .8))
        S.put('wheelrim', (5.4, 4.75, Z+.08), rot=(90, 0, 10)); S.put('crate1', (4.5, 7.1, Z), 5, dyn='crate_d'); S.put('crate1', (4.52, 7.12, Z+.26), 12, dyn='crate_e'); S.put('crate2', (4.55, 7.7, Z), 92, dyn='crate_f'); S.put('gnome', (4.5, 8.4, Z), 60); S.put('woodcrate', (4.75, 9.2, Z), 88, col=(.41, .82, .35)); S.put('jerrycan', (4.6, 9.9, Z), 80)
        # water heater, compressor, syrup racks, ladder, lift plates
        S.lathe('metal_white', [(0, .1), (.25, .1), (.26, .12), (.26, 1.38), (.25, 1.4), (0, 1.41)], (9.42, 13.35, Z), 24); S.collide((9.1, 13.05, 0), (9.78, 13.7, 1.6)); S.tube('galv', [(9.36, 13.35, Z+1.4), (9.36, 13.35, 3.2)], .012, 6); S.tube('galv', [(9.48, 13.35, Z+1.4), (9.48, 13.35, 3.2)], .012, 6)
        S.lathe('metal_red', [(0, -.4), (.12, -.38), (.17, -.3), (.17, .3), (.12, .38), (0, .4)], (9.35, 11.9, Z+.35), 18, axis='y'); S.box('metal_dark', (9.2, 11.65, Z+.52), (9.5, 12.05, Z+.78), bev=.03); S.lathe('metal_dark', [(0, 0), (.14, 0), (.14, .03), (0, .03)], (9.18, 11.95, Z+.66), 16, axis='x'); [S.box('metal_dark', (9.22, y, Z), (9.48, y+.03, Z+.25)) for y in (11.62, 12.15)]; S.collide((9.1, 11.45, 0), (9.6, 12.35, 1.1)); S.tube('rubber', [(9.2, 11.5, Z+.4), (8.9, 11.3, Z+.02), (8.6, 11.6, Z+.015), (8.8, 11.95, Z+.015), (9.05, 11.7, Z+.02), (8.75, 11.4, Z+.025)], .01, 6)
        S.box('rust', (6.4, 6.0, Z), (7.6, 9.6, Z+.004)); S.box('metal_dark', (6.95, 6.0, Z+.001), (7.05, 9.6, Z+.006)); S.box('steel', (6.7, 7.6, Z), (7.3, 8.2, Z+.008), bev=.002)
        for i in range(2): S.box('woodraw', (8.66+i*.42, 13.72-.0, Z), (8.71+i*.42, 13.78, 2.9), rot=(8, 0, 0)); 
        for i in range(8): S.box('woodraw', (8.68, 13.68, Z+.3+i*.31), (9.1, 13.73, Z+.33+i*.31), rot=(0, 0, 0)) if 0 else None
        S.panel('notrespass', (4.21, 6.4, 1.9), .5, face='e', off=.003); S.panel('ad_beer1', (4.21, 8.2, 1.9), .7, face='e', off=.003, roll=2); S.panel('wetnote', (5.9, 13.79, 1.6), .2, face='s', off=.003)
def build(S):
    PR.make(S); skins(S); front_door(S); cooler(S); shop_fixtures(S); counter(S); food_bar(S); back(S); bay(S)
