"""Signs, posters, notices, stickers, equipment faces -> print atlas."""
import sys
from texlib import *
random.seed(4)
A = Atlas('print', 4096, 3328)
W = (246, 243, 232); K = (24, 24, 26); RED = (190, 34, 30); TEAL = (18, 112, 116); ORG = (232, 116, 32); YEL = (244, 200, 40); BLU = (28, 60, 130); GRN = (24, 104, 58)
def new(w, h, c=W): im = Image.new('RGB', (w, h), c); return im, ImageDraw.Draw(im)
def put(k, im, fade=.25, grime=.3, scratch=.2, warm=.5, edge=.3): A.add(k, age(im, fade, grime, scratch, hash(k) % 9999 if 0 else sum(map(ord, k)), warm, edge))

# --- brand ---------------------------------------------------------------
im, d = new(960, 640, (240, 236, 220)); d.rectangle((0, 430, 960, 640), fill=TEAL); d.rectangle((0, 405, 960, 440), fill=ORG)
d.pieslice((330, 40, 630, 340), 180, 360, fill=ORG); d.rectangle((300, 186, 660, 200), fill=W)
for i in range(4): d.rectangle((330+i*8, 168-i*32, 630-i*8, 175-i*32), fill=(240, 236, 220))
fit(d, (40, 180, 920, 410), "Kinlaw's", 'oleo-script', TEAL, stroke=5, sfill=(240, 236, 220)); fit(d, (40, 450, 920, 620), 'GAS & GROCERY', 'anton', W); put('pole_sign', im, .3, .35, .1)
im, d = new(1400, 170, (238, 233, 216)); d.rectangle((0, 118, 1400, 170), fill=TEAL); d.rectangle((0, 104, 1400, 122), fill=ORG); put('fascia', im, .35, .45, .4)
im, d = new(560, 200, (238, 233, 216)); fit(d, (10, 0, 550, 200), "Kinlaw's", 'oleo-script', TEAL); put('fascia_logo', im, .3, .3, .3)
im, d = new(1500, 180, TEAL); d.rectangle((0, 156, 1500, 180), fill=ORG); fit(d, (40, 6, 620, 150), "Kinlaw's", 'oleo-script', W); fit(d, (650, 14, 1470, 146), 'FOOD · FUEL · COLD BEER', 'bebas-neue', W); put('store_sign', im, .45, .5, .5)
im, d = new(560, 720, (242, 240, 230))
for i, (g, p) in enumerate((('REGULAR', '3.09'), ('PLUS', '3.49'), ('DIESEL', '3.7 '))):
    y = i*230+20; d.rectangle((14, y, 546, y+214), fill=(20, 20, 22) if i != 2 else (14, 60, 34)); fit(d, (28, y+4, 300, y+52), g, 'oswald', W, 'lm')
    for j, c in enumerate(p):
        x = 34+j*112+(0 if j < 1 else -44)
        if c == '.': d.ellipse((x+30, y+176, x+50, y+196), fill=W); continue
        if c == ' ': d.rectangle((x+3, y+58, x+103, y+204), fill=(34, 34, 34)); continue
        d.rectangle((x+3, y+58, x+103, y+204), fill=(28, 28, 30)); im2 = Image.new('L', (110, 170)); fit(ImageDraw.Draw(im2), (0, 0, 110, 170), c, 'archivo-black', 255); im2 = im2.rotate({1: 0, 2: -3, 3: 2}.get(j, 0)); im.paste((244, 240, 224), (x, y+48), im2)
    d.text((476, y+70), '9', font=F('archivo-black', 62), fill=W); d.line((476, y+142, 520, y+142), fill=W, width=4); d.text((474, y+144), '10', font=F('oswald', 34), fill=W)
put('price_board', im, .2, .3, .2)
im, d = new(700, 150, (205, 196, 172)); fit(d, (10, 0, 690, 150), 'SERVICE', 'alfa-slab-one', (150, 96, 80)); put('ghost_service', im, .75, .55, .9)
im, d = new(700, 110, (205, 196, 172)); fit(d, (10, 0, 690, 110), 'TIRES  •  BRAKES  •  OIL', 'bebas-neue', (120, 118, 120)); put('ghost_tires', im, .8, .6, .9)
# --- window adverts ------------------------------------------------------
def beer(k, name, tag, price, c0, c1, font):
    im = grad(420, 600, c0, c1); d = ImageDraw.Draw(im); burst(d, 210, 300, 190, 330, 26, tuple(min(255, c+24) for c in c0)); d.rounded_rectangle((150, 120, 270, 400), 20, fill=(228, 228, 224)); d.rectangle((150, 180, 270, 340), fill=c0)
    f = Image.new('L', (150, 56)); fit(ImageDraw.Draw(f), (2, 0, 148, 56), name, font, 255); f = f.rotate(90, expand=True); im.paste(W, (182, 186), f); fit(d, (14, 8, 406, 112), name, font, W, stroke=3, sfill=K); fit(d, (20, 414, 400, 464), tag, 'oswald', W); d.rectangle((0, 474, 420, 600), fill=YEL); fit(d, (14, 480, 406, 596), price, 'anton', RED); put(k, im, .5, .25, .3)
beer('ad_beer1', 'OLD DUVAL', 'BREWED COLD SINCE 1951', "2/$4 24oz", (150, 28, 30), (70, 10, 14), 'shrikhand'); beer('ad_beer2', 'Gator Light', 'TAKE IT EASY, JAX', "$11.99 12pk", (24, 86, 60), (8, 40, 30), 'lobster')
im = grad(420, 420, (32, 24, 70), (180, 40, 60)); d = ImageDraw.Draw(im); fit(d, (10, 10, 410, 150), 'CYPRESS\nCOLA', 'righteous', W); d.ellipse((120, 160, 300, 340), fill=(60, 24, 16)); d.ellipse((140, 176, 280, 230), fill=(120, 66, 40)); fit(d, (10, 345, 410, 415), '2 LITER 2/$5', 'anton', YEL); put('ad_cola', im, .6, .25, .3)
im, d = new(360, 480, (10, 12, 14)); d.polygon([(0, 300), (360, 180), (360, 300), (0, 420)], fill=(80, 220, 60)); fit(d, (10, 20, 350, 160), 'RIPTIDE', 'black-ops-one', (120, 240, 90)); fit(d, (10, 230, 350, 350), 'ENERGY', 'black-ops-one', K); fit(d, (10, 410, 350, 475), '2 FOR $5', 'anton', W); put('ad_energy', im, .35, .2, .2)
im, d = new(560, 330, (20, 60, 150)); d.rectangle((0, 0, 560, 90), fill=YEL); fit(d, (10, 4, 550, 88), 'FLORIDA PICK-6', 'archivo-black', (20, 40, 120)); fit(d, (10, 96, 550, 150), "TONIGHT'S EST. JACKPOT", 'oswald', W); d.rectangle((40, 160, 520, 270), fill=K); fit(d, (50, 160, 510, 270), '$14 MILLION', 'share-tech-mono', (255, 70, 40)); fit(d, (10, 278, 550, 326), 'PLAY HERE  ·  MUST BE 18+', 'oswald', W); put('ad_lotto', im, .3, .2, .1)
im, d = new(300, 200, W); d.rectangle((0, 0, 300, 60), fill=GRN); fit(d, (6, 2, 294, 58), 'WE ACCEPT', 'archivo-black', W); fit(d, (6, 60, 294, 196), 'EBT', 'archivo-black', (230, 120, 20)); put('ebt', im, .4, .2, .2)
im, d = new(420, 280, W); d.rectangle((0, 0, 420, 70), fill=RED); fit(d, (6, 4, 414, 66), 'STAGECOACH', 'alfa-slab-one', W); fit(d, (6, 76, 414, 210), '$6.49', 'anton', K); fit(d, (6, 214, 414, 276), 'PLUS TAX · KINGS & 100s', 'oswald', K); put('ad_cigs', im, .3, .25, .1)
def hand(k, w, h, lines, bg=W, fg=K, font='permanent-marker', **kw):
    im, d = new(w, h, bg); n = len(lines); t = sum(l[1] for l in lines); y = 8
    for tx, wt, *c in lines: hh = (h-16)*wt/t; fit(d, (12, y, w-12, y+hh), tx, font, c[0] if c else fg); y += hh
    im = im.rotate(random.uniform(-.6, .6), fillcolor=bg); put(k, im, kw.get('fade', .3), kw.get('grime', .3), kw.get('scratch', .15), 1, .4)
hand('peanuts', 520, 360, [('HOT BOILED', 2), ('P-NUTS', 3, RED), ('REG & CAJUN  $5 BAG', 1.3)], (250, 236, 150)); hand('shrimp', 460, 300, [('LIVE BAIT', 1.6), ('SHRIMP', 2.4, BLU), ('ASK INSIDE', 1)])
hand('back10', 360, 260, [('BACK IN', 1), ('10 MIN', 1.6, RED), ('- Mr. K', .7)], W, K, 'rock-salt', grime=.15); hand('norestroom', 340, 240, [('RESTROOM', 1.3), ('CUSTOMERS ONLY', 1), ('NO EXCEPTIONS', .8, RED)])
hand('cardmin', 360, 220, [('$5 MINIMUM', 1.5), ('ON CARDS', 1), ('(yes even you)', .7)], (255, 214, 224)); hand('nobills', 340, 200, [('NO $50 or $100', 1.4, RED), ('BILLS AFTER DARK', 1)]); hand('freezerbroke', 300, 200, [('DO NOT UNPLUG!!', 1.3, RED), ('this means you Kevin', .8)], font='caveat')
hand('payinside', 360, 200, [('PAY INSIDE', 1.5, RED), ('FIRST AFTER 9 PM', 1)]); hand('outoforder', 380, 240, [('OUT OF', 1), ('ORDER', 1.5)], (250, 246, 236), RED); hand('coffeeprice', 300, 200, [('COFFEE', 1.2), ('any size 99¢', 1), ('refill 50¢', .8)]); hand('handicap', 260, 160, [('EMPLOYEES', 1.1), ('ONLY', 1)], font='permanent-marker')
hand('flush', 280, 180, [('JIGGLE HANDLE', 1.3), ('if it keeps running', .9)], font='caveat'); hand('iou', 260, 340, [('OWES:', 1.2), ('Ray  $14.20', 1), ('Dee  $6', 1), ('Walt  $22', 1), ('Ray  $9', 1), ('NO MORE RAY', 1.2, RED)], (252, 244, 180), font='caveat'); hand('breaker', 240, 200, [('BIG SWITCH =', 1), ('CANOPY LIGHTS', 1.2, RED), ('leave ON', .9)], font='permanent-marker')
hand('hotdogs', 340, 220, [('HOT DOGS', 1.6), ('2 for $2.50', 1.2, RED)], (250, 236, 150)); hand('wetnote', 260, 150, [('roof leaks', 1), ('move bucket', 1)], font='caveat')
im, d = new(300, 420, W); d.rectangle((0, 0, 300, 74), fill=BLU); fit(d, (6, 4, 294, 70), 'HOURS', 'archivo-black', W)
for i, l in enumerate(('MON-THU  6AM-12', 'FRI  6AM-24HR', 'SAT  24 HR', 'SUN  7AM-24HR')): fit(d, (12, 84+i*66, 288, 146+i*66), l, 'oswald', K)
d.rectangle((150, 84, 290, 146), fill=W); fit(d, (150, 84, 288, 146), '24HR', 'permanent-marker', RED); fit(d, (10, 350, 290, 412), 'THANK YOU', 'oswald', BLU); put('hours', im, .5, .35, .4)
def notice(k, w, h, head, body, hc=RED, bc=W, tc=K, hf='archivo-black', **kw):
    im, d = new(w, h, bc); d.rectangle((0, 0, w, h*.3), fill=hc); fit(d, (8, 2, w-8, h*.3-2), head, hf, W); fit(d, (12, h*.33, w-12, h*.96), body, kw.get('bf', 'roboto-condensed'), tc); d.rectangle((3, 3, w-4, h-4), outline=hc, width=4); put(k, im, kw.get('fade', .4), kw.get('grime', .35), .3)
notice('noloiter', 320, 420, 'NOTICE', 'NO LOITERING\nNO SOLICITING\nNO DRINKING ON\nPREMISES\nVIOLATORS WILL\nBE PROSECUTED'); notice('camera', 320, 240, 'SMILE', "YOU'RE ON CAMERA\n24 HR RECORDING", (20, 20, 20), YEL); notice('towaway', 280, 380, 'TOW AWAY', 'CUSTOMER\nPARKING ONLY\n15 MIN LIMIT\nUNAUTHORIZED\nVEHICLES TOWED', RED); notice('danger_hv', 260, 200, 'DANGER', 'HIGH VOLTAGE\nKEEP OUT', RED)
notice('notrespass', 340, 240, 'NO TRESPASSING', 'PRIVATE PROPERTY\nKEEP OUT', RED, fade=.7); notice('nosmoke', 240, 240, 'WARNING', 'NO SMOKING\nSTOP ENGINE\nDISCHARGE\nSTATIC FIRST', RED); notice('u21', 260, 180, 'WE CARD', 'UNDER 21\nNO TOBACCO', BLU); notice('employees', 260, 130, 'EMPLOYEES', 'MUST WASH HANDS', GRN)
notice('alarm', 180, 180, 'PROTECTED', 'FIRST COAST\nALARM CO.\n24 HR', BLU); notice('foodpermit', 260, 340, 'FOOD PERMIT', 'RETAIL FOOD\nESTABLISHMENT\nNO. 26-04417\nEXP. 12/31\nPOST IN PLAIN\nVIEW', (60, 60, 60), (246, 244, 230))
# flyers
im, d = new(300, 400, W); fit(d, (10, 6, 290, 80), 'LOST CAT', 'archivo-black', K); n = noise(180, 220, 1.6, 5)[..., None]; d.rectangle((40, 90, 260, 270), fill=(120, 110, 100)); im.paste(img(np.clip(n*.5+.2, 0, 1)*np.array([1, .9, .75])), (40, 90)); d = ImageDraw.Draw(im); d.ellipse((90, 130, 210, 250), fill=(176, 120, 60)); d.polygon([(98, 160), (100, 108), (136, 138)], fill=(176, 120, 60)); d.polygon([(202, 160), (200, 108), (164, 138)], fill=(176, 120, 60)); d.ellipse((120, 170, 138, 190), fill=(210, 220, 120)); d.ellipse((162, 170, 180, 190), fill=(210, 220, 120)); fit(d, (10, 276, 290, 392), '"BISCUIT" orange tabby\nEloise St & Cutler Canal\n555-0148', 'roboto-condensed', K); put('fly_cat', im, .5, .3, .1)
im, d = new(300, 400, (250, 226, 120)); fit(d, (10, 6, 290, 110), 'FISH FRY', 'alfa-slab-one', RED); fit(d, (10, 112, 290, 300), 'SAT 11 TIL GONE\nMT. OLIVE FELLOWSHIP\nMULLET · GRITS · SLAW\n$12 PLATE', 'roboto-condensed', K); fit(d, (10, 310, 290, 390), 'ALL WELCOME', 'pacifico', RED); put('fly_fish', im, .55, .3, .1)
im, d = new(300, 400, W); fit(d, (10, 6, 290, 150), 'ROOM\nFOR RENT', 'archivo-black', K); fit(d, (10, 160, 290, 300), '$140/wk + dep.\nno pets, quiet\n555-0177', 'courier-prime', K)
for i in range(8):
    x = 4+i*37
    if i not in (2, 5, 6): d.rectangle((x, 318, x+33, 398), outline=(90, 90, 90)); t = Image.new('L', (78, 30)); fit(ImageDraw.Draw(t), (2, 0, 76, 30), '555-0177', 'courier-prime', 255); im.paste(K, (x+2, 319), t.rotate(90, expand=True))
    else: d.rectangle((x, 312, x+36, 400), fill=(70, 66, 60))
put('fly_room', im, .5, .3, .1)
im, d = new(400, 270, YEL); fit(d, (8, 6, 392, 150), 'WE BUY HOUSES', 'archivo-black', K); fit(d, (8, 140, 392, 262), 'CASH 555-0119', 'archivo-black', RED); put('bandit', im, .5, .4, .2)
im, d = new(420, 300, W); d.rectangle((0, 0, 420, 90), fill=RED); fit(d, (8, 4, 412, 86), 'FOR SALE', 'archivo-black', W); fit(d, (8, 94, 412, 292), 'ZONED CCG-1\n0.41 ACRE\n555-0162', 'roboto-condensed', K); put('forsale', im, .8, .5, .4)
# road signs
im, d = new(300, 380, W); d.rounded_rectangle((8, 8, 292, 372), 20, outline=K, width=7); fit(d, (20, 20, 280, 160), 'SPEED\nLIMIT', 'roboto-condensed', K); fit(d, (20, 150, 280, 370), '30', 'roboto-condensed', K); put('speed', im, .35, .4, .4)
im, d = new(400, 400, (176, 30, 34)); P = [(200+math.cos(math.pi/8+i*math.pi/4)*203, 200+math.sin(math.pi/8+i*math.pi/4)*203) for i in range(8)]; d.polygon(P, fill=W); P = [(200+math.cos(math.pi/8+i*math.pi/4)*190, 200+math.sin(math.pi/8+i*math.pi/4)*190) for i in range(8)]; d.polygon(P, fill=(176, 30, 34)); fit(d, (40, 110, 360, 290), 'STOP', 'roboto-condensed', W); put('stop', im, .4, .35, .4)
for k, t in (('st_canal', 'Cutler Canal Rd'), ('st_eloise', 'Eloise St')): im, d = new(560, 110, (16, 96, 60)); d.rectangle((4, 4, 555, 105), outline=W, width=4); fit(d, (16, 2, 544, 108), t, 'roboto-condensed', W); put(k, im, .35, .35, .3)
im, d = new(300, 300, YEL); fit(d, (30, 70, 270, 230), 'NO\nOUTLET', 'roboto-condensed', K); put('nooutlet', im, .4, .35, .4)
# neighbours
im, d = new(900, 150, (232, 226, 206)); fit(d, (10, 0, 520, 150), 'COIN LAUNDRY', 'alfa-slab-one', BLU); fit(d, (540, 20, 890, 130), 'WASH · DRY · FOLD', 'oswald', RED); put('sg_laundry', im, .6, .5, .4)
im, d = new(900, 150, (150, 30, 90)); fit(d, (10, 0, 890, 150), "Miss Dee's Beauty Supply", 'pacifico', W); put('sg_beauty', im, .55, .4, .3)
im, d = new(1000, 220, (30, 26, 60)); fit(d, (10, 4, 990, 140), 'NORTHSIDE PACKAGE', 'anton', (255, 214, 70)); fit(d, (10, 144, 990, 216), 'LIQUOR · WINE · DRIVE-THRU', 'oswald', W); put('sg_package', im, .2, .25, .1)
im, d = new(560, 560, (220, 40, 30)); fit(d, (20, 20, 540, 300), 'TIRE\nKING', 'anton', YEL); fit(d, (20, 320, 540, 540), 'NEW & USED\nOPEN 24 HR', 'oswald', W); put('sg_tire', im, .15, .15, .05)
im, d = new(560, 190, (216, 206, 176)); fit(d, (10, 4, 550, 130), 'Sabal Arms', 'playfair-display', (40, 70, 50)); fit(d, (10, 130, 550, 186), 'APARTMENTS  1BR 2BR', 'oswald', (60, 60, 60)); put('sg_apts', im, .6, .5, .4)
im, d = new(560, 360, (228, 150, 40)); fit(d, (10, 6, 550, 200), "BIG RAY'S", 'bangers', (120, 20, 20)); fit(d, (10, 200, 550, 354), 'CRAB SHACK\nNEXT RIGHT 2 MI', 'oswald', K); put('billboard', im, .6, .5, .5)
# plates
for i, (t, c) in enumerate((('KQV 47B', GRN), ('J26 LRD', GRN), ('8YP TN3', GRN), ('RLT M08', BLU))):
    im, d = new(240, 120, (236, 238, 232)); fit(d, (30, 2, 210, 30), 'FLORIDA', 'roboto-condensed', c); d.ellipse((94, 34, 146, 86), fill=(244, 170, 90)); d.ellipse((104, 30, 120, 44), fill=(60, 130, 70)); fit(d, (8, 26, 232, 100), t, 'roboto-condensed', c); fit(d, (40, 98, 200, 118), 'SUNSHINE STATE', 'roboto-condensed', c); put(f'plate{i}', im, .3, .5, .3)
# pump faces & stickers ------------------------------------------------------
im, d = new(560, 420, (196, 192, 178)); d.rounded_rectangle((20, 16, 540, 404), 16, fill=(38, 40, 42)); fit(d, (40, 22, 520, 60), 'THIS SALE  $', 'oswald', W, 'lm'); fit(d, (40, 150, 520, 186), 'GALLONS', 'oswald', W, 'lm'); fit(d, (40, 276, 520, 308), 'PRICE PER GALLON  incl. tax', 'oswald', W, 'lm')
for b in ((60, 62, 500, 146), (60, 188, 500, 270), (150, 312, 410, 392)): d.rectangle(b, fill=(116, 126, 104))
put('pump_display', im, .2, .35, .5)
im, d = new(280, 340, (52, 54, 56)); ks = '1 2 3 4 5 6 7 8 9 CLR 0 ENT'.split()
for i, k in enumerate(ks):
    x, y = 20+i % 3*84, 16+i//3*80; d.rounded_rectangle((x, y, x+72, y+68), 8, fill=(172, 170, 160) if len(k) < 2 else ((180, 60, 40) if k == 'CLR' else (50, 120, 60))); fit(d, (x+6, y+6, x+66, y+62), k, 'roboto-condensed', K)
put('pump_keys', im, .3, .55, .6, 1, .4)
for g, n, c in (('87', 'REGULAR', (244, 206, 40)), ('89', 'PLUS', (232, 160, 40)), ('93', 'PREMIUM', (210, 60, 40))):
    im, d = new(220, 280, c); d.rectangle((10, 10, 210, 270), outline=K, width=5); fit(d, (16, 12, 204, 60), n, 'archivo-black', K); fit(d, (16, 56, 204, 210), g, 'archivo-black', K); fit(d, (16, 212, 204, 262), '(R+M)/2 METHOD', 'roboto-condensed', K); put(f'grade{g}', im, .45, .4, .6)
im, d = new(500, 90, W); fit(d, (6, 0, 494, 90), '1 REMOVE NOZZLE  2 SELECT GRADE  3 PUMP', 'oswald', TEAL); put('pump_inst', im, .4, .4, .4)
im, d = new(200, 200, (244, 240, 210)); d.ellipse((6, 6, 194, 194), outline=GRN, width=8); fit(d, (28, 36, 172, 164), 'INSPECTED\nWEIGHTS &\nMEASURES\n2024', 'roboto-condensed', GRN); put('stk_insp', im, .4, .4, .5)
im, d = new(560, 240, TEAL); d.rectangle((0, 0, 560, 26), fill=ORG); fit(d, (10, 26, 550, 236), "Kinlaw's", 'oleo-script', W); put('pump_brand', im, .55, .5, .8)
for n in '1234': im, d = new(120, 120, ORG); fit(d, (8, 0, 112, 120), n, 'archivo-black', W); put('num'+n, im, .4, .4, .6)
im, d = new(300, 120, K); fit(d, (8, 4, 292, 60), 'CARD READER', 'oswald', W); fit(d, (8, 58, 292, 116), 'INSERT - REMOVE', 'oswald', YEL); put('pump_card', im, .4, .5, .6)
im, d = new(400, 130, (20, 70, 150)); fit(d, (8, 0, 392, 130), 'AIR  $1.50', 'archivo-black', W); put('air', im, .6, .5, .6)
# equipment faces ---------------------------------------------------------
im, d = new(440, 330, (208, 204, 192)); ks = ['7', '8', '9', 'VOID', '4', '5', '6', 'TAX', '1', '2', '3', 'SUB', '0', '00', '.', 'CASH']
for i, k in enumerate(ks): x, y = 16+i % 4*104, 14+i//4*78; d.rounded_rectangle((x, y, x+94, y+68), 8, fill={'VOID': (190, 60, 50), 'CASH': (60, 140, 70)}.get(k, (240, 238, 230) if len(k) < 3 else (120, 140, 170))); fit(d, (x+6, y+6, x+88, y+62), k, 'roboto-condensed', K)
put('reg_keys', im, .2, .6, .3, 1)
im, d = new(180, 400, (34, 34, 36)); d.rectangle((16, 16, 164, 76), fill=(8, 20, 12)); fit(d, (20, 84, 160, 110), 'TIME COOK', 'oswald', W)
for i, k in enumerate('123456789'): x, y = 18+i % 3*50, 120+i//3*46; d.rounded_rectangle((x, y, x+44, y+40), 5, fill=(74, 74, 78)); fit(d, (x+4, y+2, x+40, y+38), k, 'roboto-condensed', W)
d.rounded_rectangle((18, 264, 162, 300), 5, fill=(74, 74, 78)); fit(d, (22, 266, 158, 298), '0', 'roboto-condensed', W); d.rounded_rectangle((18, 308, 86, 346), 5, fill=(170, 50, 40)); fit(d, (22, 310, 82, 344), 'STOP', 'roboto-condensed', W); d.rounded_rectangle((94, 308, 162, 346), 5, fill=(40, 130, 60)); fit(d, (98, 310, 158, 344), 'START', 'roboto-condensed', W); put('mw_panel', im, .1, .6, .3, 1)
im, d = new(420, 180, (150, 24, 24)); fit(d, (8, 4, 412, 100), 'Bayou Bean', 'lobster', W); fit(d, (8, 104, 412, 176), 'FRESH BREWED COFFEE', 'oswald', (250, 220, 160)); put('coffee_sign', im, .4, .5, .3)
names = [('CYPRESS', (150, 26, 40)), ('DIET CYP', (190, 190, 196)), ('LIME JAX', (60, 160, 50)), ('ORANGE', (236, 120, 20)), ('ROOT BR', (90, 50, 26)), ('SWT TEA', (170, 110, 40))]
im, d = new(840, 260, (22, 22, 26))
for i, (n, c) in enumerate(names): x = 10+i*138; d.rounded_rectangle((x, 10, x+128, 250), 10, fill=c); d.ellipse((x+14, 110, x+114, 210), fill=tuple(int(v*.6) for v in c)); fit(d, (x+6, 30, x+122, 90), n, 'righteous', W)
put('fountain', im, .3, .4, .2)
im, d = new(360, 270, (16, 60, 130)); fit(d, (10, 10, 350, 100), 'WELCOME', 'archivo-black', W); fit(d, (10, 110, 350, 260), 'INSERT CARD\nFEE $3.99', 'roboto-condensed', YEL); put('atm_screen', im, 0, .1, .1, 0, 0)
im, d = new(400, 110, (20, 90, 60)); fit(d, (8, 0, 392, 110), 'ATM  CASH', 'archivo-black', W); put('atm_top', im, .1, .2, .1)
im, d = new(400, 400, (236, 232, 214))
for i in range(60): t = i*math.pi/30; r = 170 if i % 5 else 156; d.line((200+math.cos(t)*182, 200+math.sin(t)*182, 200+math.cos(t)*r, 200+math.sin(t)*r), fill=K, width=3 if i % 5 else 7)
for i in range(1, 13): t = i*math.pi/6-math.pi/2; fit(d, (200+math.cos(t)*130-26, 200+math.sin(t)*130-26, 200+math.cos(t)*130+26, 200+math.sin(t)*130+26), str(i), 'roboto-condensed', K)
fit(d, (120, 230, 280, 280), 'Cypress Cola', 'pacifico', RED); put('clock', im, .2, .3, .1, 1)
for j in range(3):  # shelf price strips
    im, d = new(1400, 44, (222, 216, 196)); x = 8
    while x < 1330:
        w = random.randint(64, 92); c = random.choice([W, W, W, YEL, (250, 200, 190)]); a = random.uniform(-2, 2); t = Image.new('RGB', (w, 38), c); td = ImageDraw.Draw(t); fit(td, (4, 0, w-4, 26), random.choice(['1.29', '.99', '2/$3', '4.49', '3.19', '1.79', '2.09', '5.99', '.50', '7.49']), 'roboto-condensed', K)
        for b in range(12, w-8, 3): td.line((b, 28, b, 35), fill=K if random.random() < .6 else W)
        im.paste(t.rotate(a, expand=False, fillcolor=c), (x, 3)); x += w+random.randint(6, 120)
    put(f'strip{j}', im, .4, .5, .3, 1, .1)
im, d = new(300, 420, (90, 94, 96)); 
for i in range(10):
    for j in range(2): x, y = 40+j*120, 30+i*37; d.rectangle((x, y, x+100, y+30), fill=(26, 26, 28)); d.rectangle((x+(60 if j == 0 else 14), y+6, x+(86 if j == 0 else 40), y+24), fill=(60, 60, 62)); d.rectangle((x-30 if j == 0 else x+104, y+6, x-6 if j == 0 else x+134, y+24), fill=W)
put('breakers', im, .2, .4, .4)
im, d = new(300, 400, W); fit(d, (8, 4, 292, 60), 'CALENDAR — MARCH', 'oswald', RED)
for i in range(35): x, y = 12+i % 7*40, 190+i//7*40; d.rectangle((x, y, x+38, y+38), outline=(120, 120, 120)); d.text((x+3, y+2), str(i+1) if i < 31 else '', font=F('roboto-condensed', 14), fill=K); (i < 17 and d.line((x+4, y+4, x+34, y+34), fill=RED, width=2))
im.paste(img(np.stack([noise(120, 276, 2.4, s) for s in (7, 7, 9)], -1)*np.array([.5, .7, .9])+.1), (12, 64)); put('calendar', im, .4, .3, .1)
# graffiti-ish restroom scrawl on transparent handled in decals
im, d = new(220, 90, (12, 90, 60)); fit(d, (6, 2, 214, 88), 'EXIT', 'archivo-black', W); put('exit', im, 0, .1, .1, 0, 0)
im, d = new(330, 130, (36, 60, 120)); fit(d, (6, 0, 324, 130), 'RESTROOM', 'archivo-black', W); put('restroom', im, .4, .4, .3)
im, d = new(320, 220, (170, 30, 30)); fit(d, (6, 4, 314, 110), 'PROPANE', 'archivo-black', W); fit(d, (6, 112, 314, 216), 'EXCHANGE\nSEE CASHIER', 'oswald', W); put('propane', im, .5, .5, .4)
im, d = new(360, 460, (214, 196, 150)); fit(d, (10, 4, 350, 80), 'River City Record', 'playfair-display', K); d.line((12, 84, 348, 84), fill=K, width=3); fit(d, (12, 90, 348, 160), 'COUNCIL DELAYS CANAL FIX AGAIN', 'playfair-display', K); d.rectangle((14, 166, 200, 290), fill=(110, 104, 92))
for y in range(168, 450, 7):
    for x0, x1 in ((208, 274), (282, 346)): d.line((x0, y, x1-random.randint(0, 14), y), fill=(110, 100, 84), width=2)
    if y > 300: d.line((14, y, 98-random.randint(0, 14), y), fill=(110, 100, 84), width=2); d.line((108, y, 198-random.randint(0, 14), y), fill=(110, 100, 84), width=2)
put('newspaper', im, .2, .3, .1, 1)
if __name__ == '__main__': A.save(q=86)
