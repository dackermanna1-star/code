"""Fictional product packaging + litter art -> products atlas (+ alpha litter/leaf atlas)."""
import glob
from texlib import *
random.seed(11)
A = Atlas('products', 4096, 2560, 4)
W, K = (250, 248, 240), (22, 22, 24)
def dk(c, f=.55): return tuple(int(v*f) for v in c)
def lt(c, f=.4): return tuple(int(v+(255-v)*f) for v in c)
def blobs(im, col, n, r0, r1, box, seed=0, shape='chip'):
    d = ImageDraw.Draw(im); r = random.Random(seed)
    for _ in range(n):
        x, y, s = r.uniform(box[0], box[2]), r.uniform(box[1], box[3]), r.uniform(r0, r1); a = r.uniform(0, 6.3); c = tuple(int(np.clip(v*r.uniform(.8, 1.12), 0, 255)) for v in col)
        pts = [(x+math.cos(a+t*.5236)*s*(1 if shape == 'nut' else r.uniform(.85, 1.1)), y+math.sin(a+t*.5236)*s*(.62 if shape != 'round' else 1)) for t in range(12)]
        d.polygon([(px+3, py+5) for px, py in pts], fill=dk(col, .45)); d.polygon(pts, fill=c); d.line(pts[2:6], fill=lt(c, .35), width=3)
def foil(im, seed=0, k=.22):
    a = arr(im); h, w = a.shape[:2]; n = noise(h, w, 2.6, seed); gx = np.gradient(n, axis=1)*w*.5+np.gradient(n, axis=0)*h*.3
    return img(a*(1+np.clip(gx, -1, 1)[..., None]*k))
def chips(k, name, sub, c, font, blob, bl2='chip', c2=None, tag='NET WT 2 3/4 OZ'):
    im = grad(360, 512, lt(c, .18), dk(c, .6)); d = ImageDraw.Draw(im); burst(d, 180, 190, 150, 240, 22, lt(c, .1)); blobs(im, blob, 22, 26, 44, (30, 320, 330, 470), sum(map(ord, k)), bl2)
    d.polygon([(0, 110), (360, 80), (360, 240), (0, 270)], fill=c2 or K); fit(d, (18, 92, 342, 246), name, font, W, stroke=3, sfill=dk(c2 or c, .4)); fit(d, (40, 262, 320, 306), sub, 'oswald', W, stroke=2, sfill=K); fit(d, (230, 478, 352, 500), tag, 'oswald', W); d.rectangle((0, 0, 360, 16), fill=(200, 200, 204)); d.rectangle((0, 496, 360, 512), fill=(200, 200, 204))
    A.add(k, foil(im, sum(map(ord, k))).resize((282, 400), Image.LANCZOS))
chips('chip0', 'SALTY\nPELICAN', 'CLASSIC SEA SALT', (226, 178, 40), 'luckiest-guy', (240, 206, 110), c2=(176, 36, 30)); chips('chip1', 'SALTY\nPELICAN', 'SOUR CREAM & ONION', (54, 150, 84), 'luckiest-guy', (236, 214, 130), c2=(24, 90, 60)); chips('chip2', 'SALTY\nPELICAN', 'BACKYARD BBQ', (150, 52, 32), 'luckiest-guy', (206, 120, 50), c2=(96, 20, 18))
chips('chip3', "FIRE ANTS", 'SCORCHIN HOT CURLS', (196, 28, 30), 'bangers', (214, 50, 26), 'nut', (240, 130, 20)); chips('chip4', 'Cheezo\nPuffs', 'REAL CHEESE-ISH', (240, 130, 24), 'titan-one', (246, 150, 30), 'nut', (40, 60, 150)); chips('chip5', 'TORTUGA', 'NACHO TRIANGLES', (30, 40, 90), 'black-ops-one', (232, 160, 50), c2=(200, 40, 40)); chips('chip6', 'Crackle\nRinds', 'HOT SAUCE PORK SKINS', (110, 40, 110), 'shrikhand', (224, 170, 110), c2=(60, 16, 70)); chips('chip7', 'PLANTAIN', 'CHIPS · SWEET', (246, 206, 60), 'righteous', (236, 190, 70), 'round', (40, 120, 60))
chips('nuts', "PAPPY'S", 'SALTED PEANUTS', (190, 130, 60), 'alfa-slab-one', (190, 130, 70), 'nut', (40, 60, 40)); chips('jerky', 'SWAMP\nJERKY', 'PEPPERED BEEF', (60, 34, 24), 'alfa-slab-one', (90, 34, 22), 'nut', (170, 110, 40)); chips('ice', 'ICE', 'PURE · 7 LB', (120, 180, 226), 'titan-one', (226, 240, 250), 'chip', (30, 80, 160)); chips('bread', 'Sunny\nLoaf', 'WHITE SANDWICH BREAD', (250, 240, 214), 'pacifico', (232, 196, 130), 'round', (40, 90, 170)); chips('candybag', 'GUMMY\nGATORS', 'SOUR FRUIT', (70, 170, 60), 'titan-one', (220, 60, 90), 'round', (120, 30, 120)); chips('cookies', 'Granny\nSlate', 'OATMEAL CREMES', (210, 180, 140), 'lobster', (170, 110, 60), 'round', (130, 60, 30))
def can(k, name, sub, c, font, c2=None, wrap=2):
    im = grad(512, 300, lt(c, .12), dk(c, .8)); d = ImageDraw.Draw(im); c2 = c2 or lt(c, .75)
    for o in range(wrap):
        x = o*512//wrap; w = 512//wrap; d.polygon([(x, 200), (x+w, 130), (x+w, 170), (x, 240)], fill=c2); t = Image.new('L', (240, 110)); fit(ImageDraw.Draw(t), (6, 2, 234, 108), name, font, 255); t = t.rotate(9, expand=True); m = t.filter(ImageFilter.MaxFilter(5)); im.paste(K, (x+4, 40), m); im.paste(W, (x+4, 40), t); fit(d, (x+30, 236, x+w-30, 272), sub, 'oswald', W)
    d.rectangle((0, 0, 512, 10), fill=(190, 190, 194)); d.rectangle((0, 288, 512, 300), fill=(190, 190, 194)); A.add(k, im)
can('can0', 'CYPRESS', 'COLA 12 FL OZ', (160, 24, 34), 'righteous'); can('can1', 'LIME JAX', 'LEMON LIME 12 OZ', (40, 150, 60), 'bangers', (240, 230, 60)); can('can2', 'ORANGE\nGROVE', 'SODA 12 FL OZ', (236, 116, 20), 'luckiest-guy', (250, 220, 80)); can('can3', 'DIET\nCYPRESS', 'ZERO SUGAR', (176, 178, 184), 'righteous', (160, 24, 34)); can('can4', 'RIPTIDE', 'ENERGY 16 OZ', (18, 20, 24), 'black-ops-one', (110, 230, 80)); can('can5', 'RIPTIDE', 'BLUE SURGE', (20, 60, 150), 'black-ops-one', (120, 220, 250)); can('can6', 'OLD\nDUVAL', 'LAGER 24 OZ', (170, 30, 32), 'shrikhand', (236, 214, 150)); can('can7', 'Gator\nLight', 'ICE BEER', (24, 96, 64), 'lobster', (220, 230, 220)); can('can8', 'ROOT\nBOAT', 'ROOT BEER', (96, 52, 24), 'alfa-slab-one', (240, 200, 120)); can('can9', 'MALT 88', '8.8% ALC', (28, 28, 60), 'anton', (236, 190, 60))
can('food0', "PAPPY'S", 'PORK & BEANS', (180, 60, 30), 'alfa-slab-one', (240, 214, 140)); can('food1', 'DEL SOL', 'CHICKEN NOODLE', (200, 30, 40), 'oswald', W); can('food2', 'RAVIOLI-O', 'IN TOMATO SAUCE', (230, 170, 40), 'titan-one', (190, 30, 30)); can('food3', 'WHOLE\nCORN', 'SUPERSWEET', (60, 130, 60), 'roboto-condensed', (246, 210, 60)); can('tuna', 'BAYSIDE', 'CHUNK LIGHT TUNA', (30, 80, 150), 'oswald', W); can('oil0', 'TORQ', '10W-30 MOTOR OIL', (30, 50, 120), 'black-ops-one', (230, 60, 40), 1); can('oil1', 'DIXIE\nLUBE', 'SAE 30 · 1 QT', (200, 170, 40), 'anton', K, 1); can('dogfood', 'GOOD BOY', 'BEEF DINNER', (190, 40, 60), 'titan-one', (240, 220, 120))
def bottle(k, name, sub, c, font, c2=W): 
    im = grad(512, 150, c, dk(c, .75)); d = ImageDraw.Draw(im)
    for o in (0, 256): d.ellipse((o-20, 90, o+276, 220), fill=dk(c, .5)); fit(d, (o+14, 14, o+242, 106), name, font, c2, stroke=2, sfill=dk(c, .4)); fit(d, (o+50, 112, o+206, 142), sub, 'oswald', W)
    A.add(k, im)
bottle('bot0', 'CYPRESS', 'COLA 20 OZ', (150, 20, 30), 'righteous'); bottle('bot1', 'LIME JAX', '20 FL OZ', (30, 140, 60), 'bangers', (250, 240, 80)); bottle('bot2', 'Orange Grove', '20 FL OZ', (230, 100, 16), 'lobster'); bottle('bot3', 'SPRINGHEAD', 'WATER 16.9 OZ', (60, 140, 200), 'oswald'); bottle('bot4', 'SWEET TEA', 'SOUTHERN BREWED', (130, 80, 30), 'alfa-slab-one', (250, 230, 160)); bottle('bot5', 'HYDRO-X', 'FRUIT PUNCH', (210, 30, 60), 'russo-one'); bottle('bot6', 'HYDRO-X', 'BLUE RASPBERRY', (24, 90, 200), 'russo-one'); bottle('bot7', 'Old Duval', 'LONGNECK 12 OZ', (120, 24, 24), 'shrikhand', (244, 220, 150)); bottle('milk', 'SUNRISE DAIRY', 'VITAMIN D MILK', (180, 30, 40), 'oswald'); bottle('washer', 'BUG-B-GON', 'WASHER FLUID', (20, 70, 170), 'black-ops-one'); bottle('ketchup', 'HOT SAUCE', 'LOUISIANA STYLE', (200, 40, 20), 'alfa-slab-one')
def bar(k, name, c, font, c2):
    im = grad(420, 120, lt(c, .1), dk(c, .8)); d = ImageDraw.Draw(im); d.polygon([(40, 0), (120, 0), (80, 120), (0, 120)], fill=c2); d.polygon([(360, 0), (420, 0), (420, 120), (320, 120)], fill=c2); fit(d, (40, 6, 380, 100), name, font, W, stroke=3, sfill=dk(c, .3)); d.text((300, 100), 'NET WT 1.7 OZ', font=F('oswald', 13), fill=W); A.add(k, foil(im, sum(map(ord, k)), .16))
bar('bar0', 'NUTTY MULE', (110, 50, 24), 'luckiest-guy', (230, 170, 40)); bar('bar1', 'MANATEE BAR', (40, 80, 160), 'titan-one', (220, 230, 240)); bar('bar2', 'CARAMEL KICK', (200, 60, 24), 'bangers', (250, 210, 60)); bar('bar3', 'COCO TWINS', (30, 110, 170), 'righteous', W); bar('bar4', 'PB STAX', (240, 140, 20), 'black-ops-one', (110, 50, 20)); bar('bar5', 'MINT DRIFT', (30, 140, 110), 'righteous', (20, 60, 60)); bar('gum0', 'ICEFALL', (30, 100, 190), 'russo-one', W); bar('gum1', 'CINNABLAST', (200, 30, 30), 'russo-one', (250, 200, 60)); bar('honeybun', 'Honey Bun', (240, 190, 90), 'pacifico', (150, 80, 30)); bar('pie', 'PECAN PIE', (130, 70, 30), 'oleo-script', (240, 210, 150))
def box(k, w, h, name, sub, c, font, c2=W, deco=None):
    im = grad(w, h, lt(c, .1), dk(c, .85)); d = ImageDraw.Draw(im); d.rectangle((0, int(h*.72), w, h), fill=c2); 
    if deco: blobs(im, deco, 16, w*.06, w*.12, (w*.1, h*.5, w*.9, h*.72), len(name), 'round')
    fit(d, (w*.06, h*.08, w*.94, h*.48), name, font, W, stroke=2, sfill=dk(c, .4)); fit(d, (w*.08, h*.76, w*.92, h*.94), sub, 'oswald', K if sum(c2) > 380 else W); A.add(k, im)
box('cereal', 260, 360, 'FROOT\nORBS', 'SWEETENED CORN CEREAL', (230, 40, 70), 'titan-one', (250, 210, 60), (90, 190, 80)); box('cereal2', 260, 360, 'HONEY\nHOOPS', 'WHOLE GRAIN', (240, 170, 30), 'luckiest-guy', W, (220, 160, 70)); box('crackers', 300, 220, 'Port & Starboard', 'SALTINE CRACKERS 16 OZ', (30, 60, 130), 'oleo-script', W, (236, 214, 170)); box('mac', 180, 300, 'MAC\nN CHZ', 'PREPARES IN 7 MIN', (40, 80, 170), 'luckiest-guy', (250, 180, 40), (250, 180, 40)); box('det', 280, 320, 'TIDEWATER', 'LAUNDRY POWDER', (230, 90, 30), 'anton', (40, 60, 160)); box('meds', 160, 100, 'HEAD-EZE', 'ASPIRIN 24 CT', (200, 40, 40), 'russo-one'); box('meds2', 160, 100, 'COLD-OFF', 'NIGHTTIME', (40, 60, 140), 'russo-one'); box('bandage', 160, 100, 'STIK-IT', 'BANDAGES 20 CT', (230, 200, 170), 'oswald', (200, 40, 40)); box('batt', 160, 200, 'VOLTRA', 'AA 4 PACK', (30, 30, 34), 'black-ops-one', (220, 130, 30)); box('noodle', 260, 180, 'CUP O NOODS', 'SHRIMP FLAVOR', (230, 220, 210), 'bangers', (200, 40, 40)); box('beer12', 420, 260, 'Gator Light', '12 PACK · 12 OZ CANS', (24, 96, 64), 'lobster', W); box('beer12b', 420, 260, 'OLD DUVAL', '12 PACK · 12 OZ CANS', (170, 30, 32), 'shrikhand', (240, 220, 160)); box('soda12', 420, 260, 'CYPRESS', 'COLA 12 PACK', (160, 24, 34), 'righteous', W); box('tp', 300, 240, 'Cloudette', 'BATH TISSUE 4 ROLLS', (150, 190, 230), 'pacifico', W); box('charcoal', 300, 420, 'EMBER KING', 'CHARCOAL 8 LB', (30, 60, 130), 'anton', (220, 50, 40)); box('napkin_disp', 200, 160, 'NAPKINS', '1 PLEASE', (60, 60, 64), 'oswald', (120, 120, 124)); box('lighters', 260, 160, 'FLIK', 'LIGHTERS 2/$3', (240, 200, 40), 'black-ops-one', (200, 40, 40)); box('airfresh', 140, 240, 'PINE\nBREEZE', 'NEW TRUCK SCENT', (30, 110, 60), 'lobster', W); box('coffeecan', 300, 220, 'Bayou Bean', 'DARK ROAST', (130, 24, 24), 'lobster', (240, 220, 180)); box('icecream', 420, 300, 'POLAR BLISS', 'BARS · CONES · CUPS', (40, 130, 210), 'titan-one', W, (240, 170, 190)); box('cheapcase', 300, 300, 'KEEP DRY', 'THIS SIDE UP', (176, 136, 90), 'oswald', (166, 126, 80))
CIG = [('STAGECOACH', (180, 30, 34)), ('STAGECOACH', (190, 180, 150)), ('MENTHOLA', (20, 110, 70)), ('MENTHOLA', (30, 60, 120)), ('CROWN HILL', (30, 40, 90)), ('CROWN HILL', (200, 200, 206)), ('PALMETTO', (60, 130, 110)), ('PALMETTO', (210, 150, 40)), ('305 KINGS', (24, 24, 26)), ('305 KINGS', (150, 20, 60))]
for i, (n, c) in enumerate(CIG): im, = [Image.new('RGB', (120, 180), W)]; d = ImageDraw.Draw(im); d.rectangle((0, 0, 120, 76), fill=c); d.polygon([(0, 76), (60, 112), (120, 76)], fill=c); fit(d, (8, 26, 112, 60), n, 'playfair-display', W); fit(d, (14, 122, 106, 146), 'KINGS', 'oswald', dk(c)); fit(d, (8, 154, 112, 176), 'WARNING: CAUSES CANCER', 'oswald', K); A.add(f'cig{i}', im)
im = Image.new('RGB', (512, 180), (240, 238, 230)); d = ImageDraw.Draw(im); 
for o in (0, 256): d.ellipse((o+60, 20, o+196, 156), fill=(150, 24, 24)); fit(d, (o+68, 50, o+188, 126), 'Bayou\nBean', 'lobster', W)
A.add('cup_coffee', im)
im = grad(512, 200, (30, 110, 170), (20, 60, 120)); d = ImageDraw.Draw(im)
for o in (0, 256): blobs(im, (240, 250, 255), 10, 6, 16, (o+10, 10, o+240, 190), o, 'round'); fit(d, (o+20, 40, o+236, 160), "BIG\nGULLAH", 'bangers', W, stroke=3, sfill=(20, 40, 90))
A.add('cup_fountain', im)
# litter prints -----------------------------------------------------------
def receipt(s):
    im = Image.new('RGB', (150, 380), (238, 234, 224)); d = ImageDraw.Draw(im); r = random.Random(s); fit(d, (10, 6, 140, 40), "KINLAW'S", 'courier-prime', K); y = 48; d.text((14, y), '4417 CUTLER CANAL RD', font=F('courier-prime', 10), fill=(70, 70, 76)); y += 20
    for _ in range(11): d.text((12, y), r.choice(['OLD DUVAL 24', 'STAGECOACH', 'RIPTIDE EN', 'CHIPS BBQ', 'PMP 2 REG', 'ICE 7LB', 'LOTTO', 'HONEY BUN']), font=F('courier-prime', 13), fill=(70, 70, 76)); d.text((108, y), f'{r.uniform(.9, 20):.2f}', font=F('courier-prime', 13), fill=(70, 70, 76)); y += 21
    fit(d, (10, y+4, 140, y+34), f'TOTAL {r.uniform(9, 40):.2f}', 'courier-prime', K); d.text((22, y+44), 'THANK YOU 01:47 AM', font=F('courier-prime', 11), fill=(90, 90, 90)); return im
for i in range(2): A.add(f'receipt{i}', age(receipt(i), .1, .5, .1, i, 1, .4))
for i, c in enumerate(((230, 60, 120), (60, 130, 220))): im = grad(200, 300, lt(c), c); d = ImageDraw.Draw(im); fit(d, (6, 6, 194, 80), ('LUCKY 7s', "GATOR GOLD")[i], 'bangers', W, stroke=3, sfill=dk(c)); d.rectangle((16, 100, 184, 240), fill=(170, 170, 174)); [fit(d, (22+j % 3*54, 106+j//3*66, 70+j % 3*54, 166+j//3*66), random.choice(['$2', '7', '$5', 'X', 'FREE']), 'archivo-black', K) for j in range(6)]; fit(d, (10, 250, 190, 294), 'SCRATCH-OFF', 'oswald', W); A.add(f'scratch{i}', age(im, .2, .5, .9, i))
im = Image.new('RGB', (300, 300), (242, 238, 228)); d = ImageDraw.Draw(im); burst(d, 150, 150, 80, 110, 12, (226, 60, 40)); fit(d, (80, 100, 220, 200), "BIG RAY'S", 'bangers', W); A.add('burgerwrap', age(foil(im, 3, .3), .1, .6, .1, 8, 1, .3))
im = Image.new('RGB', (240, 240), (236, 234, 228)); A.add('napkin', age(foil(im, 5, .25), 0, .55, 0, 12, 1, .2)); im = Image.new('RGB', (300, 380), (236, 232, 220)); d = ImageDraw.Draw(im); [d.line((24, 40+i*22, 24+random.randint(120, 250), 40+i*22), fill=(120, 120, 128), width=4) for i in range(14)]; A.add('paper', age(foil(im, 9, .2), .1, .6, .1, 4, 1, .4))
im = Image.new('RGB', (64, 256)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 64, 170), fill=(226, 222, 210)); d.rectangle((0, 170, 64, 256), fill=(196, 134, 70)); d.rectangle((0, 0, 64, 26), fill=(56, 50, 46)); A.add('butt', age(im, 0, .5, 0, 3, 1, 0))
for nm, c in (('solid_white', (225, 224, 218)), ('solid_red', (180, 30, 30)), ('solid_black', (22, 22, 24)), ('solid_alu', (172, 174, 178)), ('solid_clear', (180, 196, 204)), ('solid_blue', (30, 80, 170)), ('solid_green', (40, 120, 60)), ('solid_brown', (74, 40, 20)), ('solid_orange', (230, 110, 30)), ('solid_yellow', (238, 200, 60))): A.add(nm, img(np.ones((56, 56, 3))*np.array(c)/255*(.9+.2*noise(56, 56, 2, 3)[..., None])))
A.save(q=86)

# alpha atlas: leaves, torn cardboard, sticks, frond, needles, grass, moss, feather, tape ----------------------------------------
B = Atlas('foliage', 2048, 1216, 4)
def cut(folder, n, size, tag, minpx=1500, rot=None):
    from scipy import ndimage
    c = [f for f in glob.glob(f'{RAW}/acg/{folder}/*') if 'Color' in f and 'NormalGL' not in f][0]; o = [f for f in glob.glob(f'{RAW}/acg/{folder}/*') if 'Opacity' in f][0]
    ci, oi = Image.open(c).convert('RGB'), Image.open(o).convert('L'); oi = oi.resize(ci.size); m = np.asarray(oi) > 90; lab, k = ndimage.label(ndimage.binary_dilation(m, iterations=2)); obs = ndimage.find_objects(lab); s = sorted(range(k), key=lambda i: -(m[obs[i]].sum())); got = 0
    for i in s:
        sl = obs[i]; 
        if m[sl].sum() < minpx or got >= n: break
        y, x = sl; b = (x.start, y.start, x.stop, y.stop); col = ci.crop(b); al = Image.fromarray((np.asarray(oi)[sl]*(lab[sl] == i+1)).astype(np.uint8))
        mm = np.asarray(al) > 128; ca = np.asarray(col, np.float32); ix = ndimage.distance_transform_edt(~mm, return_distances=False, return_indices=True) if mm.any() else None; ca = ca[ix[0], ix[1]] if ix is not None else ca
        im = Image.fromarray(ca.astype(np.uint8)); im.putalpha(al)
        if rot: im = im.rotate(rot, expand=True)
        im.thumbnail((size, size)); B.add(f'{tag}{got}', im); got += 1
    print(folder, got)
cut('LeafSet030', 6, 150, 'oak'); cut('LeafSet012', 3, 140, 'dead'); cut('LeafSet011', 2, 130, 'leafb'); cut('LeafSet008', 2, 130, 'leafy'); cut('CardboardSet001', 5, 260, 'card'); cut('StickSet001', 4, 300, 'stick'); cut('Tape004', 2, 220, 'tape'); cut('LeafSet019', 2, 420, 'conifer'); cut('Foliage001', 6, 360, 'blade', 400); cut('Foliage002', 3, 360, 'seed', 300)
SS = 2
def canvas(w, h): return Image.new('RGBA', (w*SS, h*SS), (0, 0, 0, 0))
def fin(k, im, base):
    a = np.asarray(im, np.float32); al = a[..., 3:]/255; rgb = a[..., :3]*al+np.array(base, np.float32)*(1-al); o = Image.fromarray(np.concatenate([rgb, a[..., 3:]], -1).astype(np.uint8)); B.add(k, o.resize((im.width//SS, im.height//SS), Image.LANCZOS))
r = random.Random(3)
im = canvas(500, 500); d = ImageDraw.Draw(im); cx, cy = 500, 940   # sabal fan frond
for i in range(58):
    a = math.radians(-172+i*164/57)+r.uniform(-.02, .02); L = (820 if 8 < i < 50 else 640)*r.uniform(.86, 1.04); droop = r.uniform(.02, .12)*(1 if i > 28 else -1); w = 15; g = r.randint(86, 128); col = (int(g*.62), g, int(g*.34), 255) if r.random() > .12 else (150, 128, 70, 255); p = []; q = []
    for t in np.linspace(0, 1, 9): aa = a+droop*t*t; x, y = cx+math.cos(aa)*L*t, cy+math.sin(aa)*L*t; ww = w*(math.sin(min(1, t*1.7+.15)*math.pi*.5))*(1-t**3)+1; p.append((x-math.sin(aa)*ww, y+math.cos(aa)*ww)); q.append((x+math.sin(aa)*ww, y-math.cos(aa)*ww))
    d.polygon(p+q[::-1], fill=col); d.line([((a_[0]+b_[0])/2, (a_[1]+b_[1])/2) for a_, b_ in zip(p, q)], fill=tuple(int(c*.72) for c in col[:3])+(255,), width=3)
fin('frond', im, (70, 98, 40))
im = canvas(320, 320); d = ImageDraw.Draw(im)  # pine needle clump
for i in range(330): a = r.uniform(0, 6.283); L = r.uniform(150, 318); b = a+r.uniform(-.25, .25); g = r.randint(70, 118); x, y = 320+math.cos(a)*14, 320+math.sin(a)*14; d.line([(x, y), (320+math.cos(a)*L*.55, 320+math.sin(a)*L*.55), (320+math.cos(b)*L, 320+math.sin(b)*L)], fill=(int(g*.66), g, int(g*.4), 255), width=4)
need = im
im = canvas(420, 420); d = ImageDraw.Draw(im)  # live-oak leaf spray
def twig(x, y, a, L, n):
    x2, y2 = x+math.cos(a)*L, y+math.sin(a)*L; d.line((x, y, x2, y2), fill=(70, 58, 44, 255), width=5)
    for i in range(int(L/13)):
        t = r.random(); lx, ly = x+(x2-x)*t, y+(y2-y)*t; b = a+r.choice([-1, 1])*r.uniform(.5, 1.3); l = r.uniform(34, 58); w = l*.27; g = r.randint(58, 104); c, s = math.cos(b), math.sin(b); d.polygon([(lx+c*l*u-s*w*v, ly+s*l*u+c*w*v) for u, v in ((0, 0), (.25, .8), (.6, 1), (.9, .55), (1, 0), (.9, -.55), (.6, -1), (.25, -.8))], fill=(int(g*.7), g, int(g*.36), 255)); d.line((lx, ly, lx+c*l, ly+s*l), fill=(int(g*.9), int(g*1.15), int(g*.5), 255), width=2)
    if n:
        for _ in range(3): t = r.uniform(.3, 1); twig(x+(x2-x)*t, y+(y2-y)*t, a+r.uniform(-1, 1), L*r.uniform(.5, .72), n-1)
twig(420, 800, -math.pi/2, 330, 2); twig(420, 790, -math.pi/2-.7, 280, 2); twig(420, 790, -math.pi/2+.7, 280, 2)
def cluster(im, size, n, k, lobes=7):   # ragged spray: sprigs strung along a few twigs, gaps between, darker underneath
    W = size*SS; o = Image.new('RGBA', (W, W)); dr = ImageDraw.Draw(o); P = []
    for j in range(lobes):
        a = 6.283*j/lobes+r.uniform(-.35, .35); L = W*r.uniform(.24, .43); c = r.uniform(-.7, .7); x = y = W/2; pts = [(x, y)]
        for t in range(1, 9): aa = a+c*t/8; x += math.cos(aa)*L/8; y += math.sin(aa)*L/8; pts.append((x, y)); P.append((x, y, aa, t/8))
        dr.line(pts, fill=(62, 52, 40, 255), width=max(2, int(W*.006)))
    r.shuffle(P); L_ = (P*4)[:n]
    for j, (x, y, a, t) in enumerate(L_):
        q = im.resize((int(W*k*r.uniform(.7, 1.2)*(1.15-.35*t)),)*2, Image.LANCZOS).rotate(math.degrees(-a)-90+r.uniform(-75, 75), expand=True, resample=Image.BICUBIC); m = .55+.6*j/n; f = np.asarray(q, np.float32)*np.array([m, m, m, 1], np.float32); q = Image.fromarray(np.clip(f, 0, 255).astype(np.uint8))
        o.alpha_composite(q, (max(0, min(W-q.width, int(x+r.gauss(0, W*.02)-q.width/2))), max(0, min(W-q.height, int(y+r.gauss(0, W*.02)-q.height/2)))))
    return o
fin('needles', cluster(need, 320, 20, .30), (58, 88, 36)); fin('oakspray', cluster(im, 420, 56, .23, 8), (52, 76, 28))
im = canvas(200, 520); d = ImageDraw.Draw(im)  # spanish moss
for i in range(150):
    x = r.gauss(200, 62); y = r.uniform(0, 160); L = r.uniform(300, 860)*(1-abs(x-200)/420); g = r.randint(96, 150); p = [(x, y)]
    while y < L: y += 22; x += r.gauss((200-x)*.03, 7); p.append((x, y))
    d.line(p, fill=(g, int(g*1.02), int(g*.82), r.randint(170, 255)), width=r.choice([2, 3, 4]))
fin('moss', im, (120, 122, 100))
im = canvas(360, 300); d = ImageDraw.Draw(im)  # grass tuft
for i in range(95):
    x = 360+r.gauss(0, 70); a = r.gauss(0, .5)+(x-360)/300; L = r.uniform(200, 560); g = r.randint(84, 140); c = (int(g*.8), g, int(g*.42), 255) if r.random() < .68 else (int(g*1.25), int(g*1.08), int(g*.6), 255); p = []; q = []
    for t in np.linspace(0, 1, 7): px = x+math.sin(a*(.4+t))*L*t; py = 596-math.cos(a*(.4+t*.9))*L*t; w = 6*(1-t)+.8; p.append((px-w, py)); q.append((px+w, py))
    d.polygon(p+q[::-1], fill=c)
fin('tuft', im, (96, 110, 52))
im = canvas(260, 220); d = ImageDraw.Draw(im)  # broadleaf weed
for i in range(26): a = r.uniform(-2.9, -.25); L = r.uniform(90, 390); x, y = 260+math.cos(a)*L*.8, 430+math.sin(a)*L; d.line((260, 436, x, y), fill=(90, 100, 50, 255), width=4); g = r.randint(80, 128); [d.ellipse((x+math.cos(a+b)*22-26, y+math.sin(a+b)*22-15, x+math.cos(a+b)*22+26, y+math.sin(a+b)*22+15), fill=(int(g*.62), g, int(g*.4), 255)) for b in (0, 1.6, -1.6)]
fin('weed', im, (62, 92, 42))
im = canvas(60, 220); d = ImageDraw.Draw(im); d.line((60, 430, 64, 20), fill=(210, 204, 190, 255), width=5)
for t in np.linspace(.06, .82, 60): y = 20+t*400; w = 44*math.sin(min(1, t*2+.1)*math.pi/2)*(1-t*.3); g = r.randint(130, 180); d.line((62, y, 62-w, y-26), fill=(g, g, g+4, 255), width=8); d.line((62, y, 62+w, y-26), fill=(g-14, g-14, g-8, 255), width=8)
fin('feather', im, (150, 150, 150))
im = canvas(300, 300); d = ImageDraw.Draw(im)  # corner cobweb
for i in range(9): a = math.radians(i*90/8); d.line((0, 0, math.cos(a)*590, math.sin(a)*590), fill=(210, 210, 205, 120), width=2)
for R in range(60, 580, 34): d.line([(math.cos(math.radians(j*90/8))*R*(1 if j % 1 == 0 else .9)*(.94 if j % 2 else 1), math.sin(math.radians(j*90/8))*R*(.94 if j % 2 else 1)) for j in range(9)], fill=(214, 214, 210, 100), width=2)
fin('web', im, (205, 205, 200)); B.save(alpha=True, q=90)
