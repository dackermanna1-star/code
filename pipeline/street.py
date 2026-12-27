"""Street records of the pilot area round 6620 Bay Parkway -> web/data/street/*.json

Written by hand from: the names in the city's restaurant, licence and storefront records and on the map, and street photos
(Mapillary, CC BY-SA, user lvl5, 15 July 2018) for colours, sign types and wall colours. Signs are redrawn, no photo is used.
g=1 marks a guess: something stands there, but what its sign says today could not be read from any source.
Units run left to right as seen from the street. Run after pack.py:  ../.venv/bin/python street.py
"""
import json, pathlib, collections
from common import WORK, OUT, load
OUT = pathlib.Path(OUT); D = OUT / 'street'; D.mkdir(exist_ok=True)
ANTON, MONT, BLACK, BOWL, LOB, PAC, PLAY, OSW, BAL, FRED, KAU, ROB, ABR, BUN, VIB, HAN = range(16)
def t(s, x, y, z, f, c, **o): return ['t', s, x, y, z, f, c, o]
def r(x, y, w, h, c, k=0): return ['r', x, y, w, h, c, k]
def l(n, x, y, z, c, d=None): return ['l', n, x, y, z, c, d or c]
def S(bg, *el, **o): return dict(bg=bg, el=list(el), **o)
def band(h, s, **o): return dict(t='band', h=h, S=s, **o)
def awn(h, d, c, V=None, s=None, **o): q = dict(t='awn', h=h, d=d, c=c, **o); q.update({k: v for k, v in (('V', V), ('S', s)) if v}); return q
def box(h, s, **o): return dict(t='box', h=h, S=s, **o)
def dome(h, c, s=None, **o): return dict(t='dome', h=h, c=c, **({'S': s} if s else {}), **o)
def canopy(d, h, c, s, **o): return dict(t='canopy', d=d, h=h, c=c, S=s, **o)
def blade(w, h, s, u=.5, z=4.2, **o): return dict(t='blade', w=w, h=h, S=s, u=u, z=z, **o)
def up(z, h, s, **o): return dict(t='up', z=z, h=h, S=s, **o)
def let(h, s, **o): return dict(t='let', h=h, S=s, **o)
def U(n=None, k=0, *s, **o): q = dict(o); (n and q.update(n=n)); (k and q.update(k=k)); q['s'] = list(s); return q
def shut(*s, **o): return U(None, 0, *s, f='shut', g=1, **o)
W, K, RED, YEL, GRN, NAVY = '#fbfbf8', '#1b1c1f', '#c8202a', '#ffd92e', '#14703c', '#17305e'
PIZZAV = S('#23402e', t('PIZZA', .5, .5, .17, ANTON, W, v=1))
SHOPS = {   # tile: {wall: units}
 '24_31': {
  # ---- west side, 67th to 68th Street
  137: [U(None, 0, let(.62, S(None, t('24 HOUR BANKING', .5, .5, .62, MONT, '#5c5a55')), a=.3, b=.7, lit=0), f='dark', set=.45, fr=[52, 52, 54], mull=1.5, tall=1, sill=.25, flush=1, g=1, r=13, clear=1)],
  152: [U('Optom Uz Halal', 2, up(5.0, 1.15, S('#f4c52c', t('OPTOM UZ HALAL MARKET', .5, .5, .62, BLACK, '#c41e24', mw=.93)), d=.14, lit=1),
          canopy(2.5, .8, ['#d24a72', '#f0c23a'], S('#f0c23a', t('FRUIT · VEGETABLES · HALAL MEAT', .5, .5, .58, MONT, '#b3202c')), v=.46), blade(.8, 2.6, S('#c8202a', t('平價市場', .5, .5, .19, HAN, W, v=1)), u=.98, z=4.7), f='open', out='fruit', rows=3)],
  265: [U('Happy Cuisine', 16, up(4.9, .8, S('#f3e6a0', t('HAPPY CUISINE', .5, .5, .56, OSW, '#a8322a')), a=.08, b=.92, lit=0), awn(1.0, 1.7, ['#f3efe2', '#eec23c'], S('#a3202c', t('CHINESE FOOD · TAKE OUT', .5, .5, .58, MONT, '#ffe07a')), v=.42), r=6)],
  298: [U('VIP Coffee', 10, band(1.05, S('#f3efe6', l('mug', .1, .5, .6, '#6a4326'), t('VIP COFFEE', .56, .42, .5, OSW, '#4a2e1c', mw=.74), t('BUBBLE TEA · DESSERT · 奶茶', .56, .82, .2, MONT, '#a5702e', mw=.74))), dict(t='dome', h=.9, d=.8, c=['#e85a6a', '#e85a6a'], z=2.9), r=14)],
  279: [U('Howong Seafood', 16, let(1.2, S(None, t('海鮮酒家', .5, .5, .92, HAN, '#e8486a', sp=.12, o='#5c1524', ow=.05)), back='#3c3a3c', a=0, b=1), blade(.75, 2.2, S('#7a2238', t('酒家', .5, .3, .26, HAN, '#ffd9e0', v=1), t('HOWONG', .5, .82, .1, MONT, W)), u=.9, z=5.0), r=6, base='#4a2a26')],
  252: [U('Howong Seafood Restaurant', 16, band(1.25, S('#f2ede0', r(0, .62, .72, .38, '#ef7a34'), r(.72, 0, .28, .55, '#f0c020'), t('HOWONG SEAFOOD', .36, .32, .42, BLACK, '#c22a2c', mw=.66), t('SEAFOOD RESTAURANT', .36, .8, .22, MONT, W, mw=.66), t('海鮮', .86, .28, .34, HAN, '#b3202c'), t('DIM SUM 點心', .86, .76, .22, HAN, '#1b1c1f', mw=.24))), up(5.3, .7, S('#c02632', t('酒家 · PARTY ROOM', .5, .5, .56, HAN, '#ffe6b0')), a=.15, b=.85), r=6)],
  235: [shut(band(.95, S('#d8d6ce', t('昌旺', .16, .5, .6, HAN, '#8a2a30'), t('TRADING', .6, .5, .5, MONT, '#4a4a4a'))))],
  382: [U('Subway', 17, w=1, r=15, *[band(1.15, S('#0b6b37', t('SUBWAY', .5, .5, .66, BLACK, W, it=.16, mw=.7, spl='#ffd21f'), new=1)), blade(1.0, .8, S('#0b6b37', t('SUBWAY', .5, .5, .3, BLACK, W, it=.16, spl='#ffd21f'), new=1), u=.1, z=4.1)])],
  # ---- west side, 66th to 67th Street
  144: [U("McDonald's", 17, band(.95, S('#2b2a29', t("McDonald's", .5, .5, .62, MONT, W, mw=.7), l('mcd', .12, .5, .74, '#ffc72c'), l('mcd', .88, .5, .74, '#ffc72c'), new=1)), blade(1.5, 1.9, S('#c8161d', l('mcd', .5, .5, .62, '#ffc72c'), new=1), u=.06, z=3.5), let(1.35, S(None, l('mcd', .5, .5, .94, '#ffc72c')), up=3.35, a=.42, b=.6), r=15, fr=[44, 44, 46], mull=1.6, clear=1, tall=1)],
  240: [shut(awn(.95, 1.2, '#7c1f2a', S('#7c1f2a', t('GIFTS · HOUSEWARES', .5, .5, .5, MONT, '#f2e2c4')), v=.32))],
  116: [U('Great Green Supermarket', 2, up(4.7, 1.2, S('#e8763a', t('GREAT GREEN SUPERMARKET', .5, .36, .42, BLACK, W, mw=.94), t('超級市場', .5, .78, .3, HAN, '#ffe9a0')), lit=1), awn(.8, 1.9, ['#2d8a4a', '#eac63c'], S('#1e7a40', t('FRUIT · VEGETABLES · 水果蔬菜', .5, .5, .56, HAN, W)), v=.42), f='open', out='fruit', rows=3)],
  117: [U('Great Green Supermarket', 2, awn(.8, 1.9, ['#2d8a4a', '#eac63c'], S('#1e7a40', t('水果', .5, .5, .6, HAN, W)), v=.42), f='open', out='fruit', rows=3, r=1)],
 },
 '25_31': {
  # the N train's station house, reopened since the photos were taken: its plain look here is a guess, the place and name are not
  504: [U('Bay Parkway station', 0, band(.8, S('#17181a', t('Bay Parkway Station', .44, .5, .5, MONT, W, mw=.76), ['c', .92, .5, .36, '#fccc0a'], t('N', .92, .52, .52, MONT, K))), dw=1.0, door=.5, clear=1, r=13, g=1, fr=[70, 74, 78])],
  501: [U(None, 0, f='solid', c='#cfc6b2', g=1)], 502: [U(None, 0, f='solid', c='#cfc6b2', g=1)], 503: [U(None, 0, f='dark', set=.2, sill=1.0, clear=1, g=1, fr=[70, 74, 78])],
  507: [U(None, 0, f='solid', c='#cfc6b2', g=1)], 508: [U(None, 0, f='dark', set=.2, sill=1.0, clear=1, g=1, fr=[70, 74, 78])],
  1000: [U('Shiawase', 16, band(1.0, S('#1d1c1e', l('sushi', .11, .5, .7, '#ef7a4a'), t('SHIAWASE', .55, .42, .5, ROB, W, mw=.7, sp=.08), t('JAPANESE RESTAURANT · 壽司拉麵', .55, .82, .2, HAN, '#e8b04a', mw=.72))), blade(.95, 1.25, S('#1d1c1e', l('fish', .5, .36, .5, W, K), t('SUSHI', .5, .8, .2, ANTON, '#ef5a3a')), u=.05, z=4.4), r=6, w=1.1),
         U('CL Wireless', 8, band(1.0, S('#1550b0', l('phone', .1, .5, .7, W, '#8fd0ff'), t('CL WIRELESS', .56, .42, .5, BLACK, W, mw=.76, it=.1), t('手機維修 · REPAIR · UNLOCK', .56, .82, .2, HAN, YEL, mw=.76))), blade(.8, 2.1, S('#12848c', t('手機維修', .5, .5, .2, HAN, W, v=1)), u=.9, z=4.4), r=8, w=.9)],
  1709: [shut(band(.9, S('#c23a34', t('美髮指甲', .5, .5, .6, HAN, W))), blade(.7, 2.2, S('#1c2f6e', t('美髮', .5, .32, .28, HAN, W, v=1), t('HAIR', .5, .82, .13, MONT, YEL)), u=.5, z=4.4))],
  1607: [U('Golden Bay Kitchen', 16, awn(1.0, 1.5, '#f0bf26', S('#f0bf26', t('GOLDEN BAY KITCHEN', .5, .5, .62, BLACK, RED)), S('#f0bf26', t('快餐外賣', .5, .5, .5, HAN, RED)), v=.38), blade(.8, 2.3, S('#f2bb1e', t('大家餐廳', .5, .42, .2, HAN, '#c41e24', v=1), new=0), u=.45, z=4.5), r=6)],
  1512: [U('Deli & Grocery', 1, let(.78, S(None, t('DELI & GROCERY', .43, .5, .74, MONT, '#d9f06a', mw=.8, o='#3a4a1a', ow=.05), l('star', .92, .5, .96, '#eaff7a')), z=.15), awn(.62, 1.1, ['#f2f2ec', '#178a4c'], S('#178a4c', t('SANDWICHES · COFFEE · COLD BEER · ATM', .5, .5, .56, MONT, W)), v=.3, z=-.75), up(6.3, 1.1, S(K, t('PLUMBING · HEATING', .5, .36, .3, ANTON, W), t('718 555 0118', .5, .74, .26, MONT, '#e84a3a')), a=.25, b=.75, lit=0), g=1, r=0, out='deli')],
  # ---- west side, 65th to 66th Street
  914: [U('Glow Rave', 7, let(.95, S(None, t('GLOW RAVE', .5, .5, .84, BLACK, '#ff4ad0', o='#4a2aff', ow=.09)), a=.02, b=.6, back='#26242c'), let(.6, S(None, t('ELECTRONICS', .5, .5, .8, MONT, '#6ad8ff')), a=.62, b=1, back='#26242c'), up(5.4, 1.5, S('#4a4d52', t('LAW OFFICES', .5, .36, .26, PLAY, W), t('ACCIDENTS · IMMIGRATION', .5, .7, .13, MONT, '#d8d8d4')), a=.12, b=.36, lit=0), up(5.4, 1.5, S('#e8eef2', l('house', .2, .5, .5, '#c8402e'), t('OFFICE', .62, .38, .3, BLACK, '#27477a', mw=.6), t('SPACE FOR RENT', .62, .74, .15, MONT, '#27477a', mw=.6)), a=.42, b=.66, lit=0), r=8, w=1.3),
        U('Deli Grocery', 1, let(.95, S(None, t('DELI', .5, .5, .9, BLACK, '#ff4a34')), back='#3a2222'), g=1, r=0, w=.7, out='deli')],
  1723: [U(None, 6, awn(1.0, 1.0, '#b0288a', S('#b0288a', t('FOOT SPA', .5, .5, .6, KAU, W)), v=.3), blade(1.35, 1.1, S('#f2c222', t('麵包', .5, .32, .36, HAN, '#b82a22'), t('OPEN 7 DAYS', .5, .76, .18, MONT, '#6a2a16')), u=.8, z=4.3), g=1, r=4, gate='#8a9298')],
  1670: [U('Shihaodian Bakery', 10, band(1.1, S('#f0c024', t('麵包西餅', .3, .5, .56, HAN, '#c2281e', mw=.5), t('SHIHAODIAN', .76, .34, .34, BLACK, '#b82a22', mw=.42), t('BAKERY · 西餅', .76, .74, .26, HAN, '#7a2a16', mw=.42))), r=7)],
  1744: [U('Carvel', 10, band(1.15, S('#ec3f86', t('Carvel', .4, .52, .72, PAC, W, mw=.56), ['c', .84, .5, .36, W], l('cone', .84, .5, .56, '#ec3f86', '#c98a3a'), new=1)), r=14, dc='#ec3f86', fr=[190, 192, 192])],
  1701: [shut(band(1.0, S('#5d6166')), dict(t='awn', h=.4, d=.8, v=.24, z=-1.0, c='#4a4e54'))],
  1633: [U('Community Center', 13, band(1.2, S('#1c5ca8', ['c', .09, .5, .3, None, W], t('營業中', .56, .36, .5, HAN, W, mw=.76), t('COMMUNITY CENTER', .56, .82, .22, MONT, '#cfe2f7', mw=.76))), awn(.4, .9, '#16407c', S('#16407c', t('COMMUNITY CENTER', .5, .5, .6, MONT, W)), v=.3, z=-1.2), blade(.75, 2.6, S('#1c5ca8', t('公司', .5, .5, .24, HAN, W, v=1)), u=.9, z=4.6), g=1, r=13, f='half')],
  1280: [U(None, 0, up(3.75, 3.3, S('#dcdcd8'), lit=0, d=.1), up(5.0, 1.0, S('#fbfbfb', t('For LEASE', .5, .36, .5, MONT, '#1d2b5a'), t('718 555 0170', .5, .8, .26, MONT, RED)), a=.22, b=.78, lit=0, d=.14), blade(.75, 2.9, S('#e88a1e', t('MEDICAL', .5, .5, .11, ANTON, '#7a1a10', v=1)), u=.94, z=3.9), f='shut', gate='#7c868c', g=1)],
  # ---- west side, 64th to 65th Street
  812: [U('Pizza Daddy', 15, band(1.1, S('#17181a', l('slice', .08, .5, .66, '#d99a4a', '#f7d46a'), t('PIZZA DADDY', .54, .5, .62, BUN, '#ff6a2a', mw=.8))), r=5, out='board')],
  # ---- east side, 64th to 65th Street
  322: [U("Ortobello's", 15, band(1.1, S('#5a1f1c', t("Ortobello's", .5, .42, .6, LOB, '#f6e3b8'), t('PIZZERIA · RESTAURANT', .5, .84, .18, MONT, W)), lamps=1), r=5, w=1.2, out='cafe'), U('Monketic', 11, band(1.0, S('#17181a', t('MONKETIC', .5, .5, .5, MONT, '#d8b45a', sp=.12))), r=14, w=.9), U('3 Bros Deli', 1, awn(1.0, 1.2, '#c8202a', S('#c8202a', t('3 BROS DELI & GROCERY', .5, .5, .6, MONT, W)), S('#c8202a', t('3 BROS DELI', .5, .5, .5, ANTON, YEL)), v=.32), r=0, w=1)],
  1026: [U('Popeyes', 17, band(1.1, S('#f26a21', t('POPEYES', .5, .42, .56, FRED, W, mw=.8), t('LOUISIANA KITCHEN', .5, .84, .17, MONT, '#ffe7b0'), new=1)), blade(1.1, 1.1, S('#f26a21', t('Popeyes', .5, .5, .3, FRED, W), new=1), u=.1, z=4.2), r=15)],
  # ---- east side, 65th to 66th Street
  300: [U('Cherry Farmer Market', 2, canopy(2.1, .7, ['#1f8a48', '#f2f0e4'], S('#1f8a48', t('CHERRY FARMER MARKET · 水果蔬菜', .5, .5, .56, HAN, W)), v=.42), up(4.1, .9, S('#f6f3e8', t('CHERRY FARMER MARKET', .5, .5, .6, BLACK, '#c41e34', mw=.94)), lit=1), f='open', out='fruit', rows=3, w=1.4), U('You Yi Mian Kitchen', 16, band(1.0, S('#b41f24', t('YOU YI MIAN', .5, .34, .42, OSW, '#ffe07a'), t('拉麵 KITCHEN', .5, .76, .3, HAN, W))), r=6, w=.8)],
  546: [U('Bloom', 11, let(.8, S(None, t('BLOOM', .5, .5, .9, ROB, '#e9ecef', sp=.18)), back='#2a2c30', a=0, b=1), blade(.55, 3.0, S('#141518', t('BLOOM', .5, .5, .14, OSW, W, v=1)), u=.5, z=4.8), g=1, f='half', r=11, w=1), U('Appliances', 20, band(1.05, S('#8ea3b4', t('APPLIANCES', .5, .5, .56, KAU, '#1f4a8a'))), g=1, r=12, w=.9, f='shut'), U('Beauty', 6, band(1.0, S('#f6f5f0', ['c', .1, .5, .3, None, '#1b1c1f'], t('美髮', .32, .5, .52, HAN, K), t('BEAUTY SALON', .7, .5, .34, MONT, K, mw=.5))), g=1, r=3, w=.9), U('Corner Grocery', 1, band(1.1, S('#fbf6dc', t('GROCERY', .5, .4, .5, BLACK, RED), t('COFFEE · PHONE CARDS · ATM', .5, .82, .2, MONT, GRN))), g=1, r=0, w=1, out='deli', tall=1)],
  # ---- east side, 66th to West 8th Street
  747: [U('New Sky Bakeryland', 10, band(1.1, S('#f2cf2c', r(0, 0, 1, .16, '#c23a92'), t('NEW SKY BAKERYLAND', .5, .5, .44, BLACK, '#b3203a', mw=.94), t('麵包西餅 · COFFEE · CAKES', .5, .84, .2, HAN, '#7a2a16'))), r=7)],
  1165: [U("Dunkin'", 10, band(1.0, S('#f7f3ee', t("DUNKIN'", .5, .5, .74, FRED, '#ff6e1b', mw=.7), r(0, .92, 1, .08, '#e3127f'), new=1)), blade(1.15, 1.3, S('#ffd12e', t('DD', .5, .32, .42, FRED, '#f2641e'), t('NOW', .5, .62, .17, ANTON, '#e3127f'), t('OPEN', .5, .82, .2, ANTON, '#e3127f')), u=.5, z=4.3), r=14, fr=[70, 60, 54])],
  861: [U('Halal Cart Melt', 17, band(1.0, S('#1a1a1c', t('HALAL CART', .42, .38, .5, ANTON, YEL, mw=.7), t('MELT · SMASH · HEAT', .42, .82, .2, MONT, W, mw=.7), l('flame', .9, .5, .76, '#ff5a1e', YEL))), r=15, out='board')],
  860: [U('Karzinka', 1, box(.95, S('#156a4a', t('KARZINKA', .5, .4, .5, BLACK, W), t('DELI · TOBACCO', .5, .8, .2, MONT, YEL))), r=0, out='deli')],
  862: [U('Karzinka', 1, box(.95, S('#156a4a', t('KARZINKA DELI', .5, .4, .5, BLACK, W), t('COFFEE · SANDWICHES · TOBACCO · ATM', .5, .8, .2, MONT, YEL))), r=0, out='fruit', w=1.5), U(None, 0, f='solid', w=.8)],
 },
}
S30 = {     # tile 24_30
  252: [U('Chase', 4, band(1.15, S('#20242a', t('CHASE', .46, .5, .56, MONT, W, mw=.5, sp=.04), l('chase', .8, .5, .62, '#2a7de1'), new=1)), blade(1.0, 1.0, S('#117aca', l('chase', .5, .5, .64, W), new=1), u=.5, z=3.6), r=13, tall=1, fr=[60, 62, 66], mull=1.5, clear=1)],
  258: [U('Chase', 4, band(1.15, S('#20242a', t('CHASE', .5, .5, .56, MONT, W, mw=.3, sp=.04), l('chase', .64, .5, .62, '#2a7de1'), new=1)), r=13, tall=1, fr=[60, 62, 66], mull=1.5, clear=1)],
  284: [U("Caesar's Liquors", 9, band(.95, S('#f2cc24', t('WINES & SPIRITS', .5, .5, .58, BLACK, '#1d2a5a'))), let(1.25, S(None, t("CAESAR'S", .56, .5, .8, KAU, '#d3202a', o='#fff', ow=.06, mw=.8), l('leaf', .1, .5, .8, '#1d8a48', '#fff')), up=6.3, a=.2, b=.95), let(1.1, S(None, t('LIQUORS', .5, .5, .86, ANTON, '#d3202a', o='#6a1016', ow=.05, sp=.04)), up=4.8, a=.25, b=.95), blade(.75, 3.4, S('#f6f5f0', t('LIQUORS', .5, .5, .12, ANTON, '#c21f28', v=1)), u=.97, z=4.6), r=9)],
  1606: [U('Mala Magic', 16, band(1.0, S('#b3141c', t('麻辣香鍋', .3, .5, .56, HAN, '#ffe07a', mw=.5), t('MALA MAGIC', .76, .5, .42, BLACK, W, mw=.42))), r=6)],
  1625: [U('Dong Sheng Food', 2, canopy(2.4, .8, ['#d98a98', '#e9a8a8'], S('#eec23a', t('海鮮 蔬菜 水果', .5, .5, .6, HAN, '#c02632')), v=.44), up(6.0, 1.3, S('#f6cd42', t('Dong Sheng', .5, .5, .5, PLAY, '#d4454a')), lit=0), f='open', out='fruit', rows=3)],
  271: [U('Dong Sheng Food Inc', 2, canopy(2.4, .8, ['#d98a98', '#e9a8a8'], S('#eec23a', t('DONG SHENG FOOD INC · 海鮮 蔬菜 水果', .5, .5, .58, HAN, '#c02632')), v=.44), up(6.0, 1.3, S('#f6cd42', t('昌', .07, .5, .56, HAN, '#d4454a'), t('Dong Sheng Food Inc', .55, .5, .5, PLAY, '#d4454a', mw=.8)), lit=0), f='open', out='fruit', rows=3)],
  391: [U('Sunrise Pharmacy', 3, awn(1.0, 1.1, '#157a58', S('#157a58', t('SURGICAL SUPPLIES · 藥房', .5, .5, .58, HAN, W)), S('#157a58', t('SUNRISE PHARMACY', .5, .46, .44, BLACK, W)), v=.32), blade(.85, .85, S('#157a58', l('cross', .5, .5, .6, W)), u=.1, z=4.2), r=10)],
  516: [U('H&P Family Furniture', 20, band(1.05, S('#5f1d22', t('H&P FAMILY FURNITURE', .5, .42, .48, OSW, '#f0dca8'), t('MATTRESS · BEDROOM · 傢俱', .5, .82, .2, HAN, W))), r=12, out='board')],
  954: [U('Turbo HVAC', 12, band(1.0, S('#1d5ea8', l('bolt', .08, .5, .7, YEL), t('TURBO HVAC APPLIANCES', .55, .5, .5, ANTON, W, mw=.8, it=.12))), r=12)],
  1816: [U("Vivi's Bubble Tea", 11, band(1.05, S('#e8417f', l('cup', .1, .5, .72, W, '#7a1a3a'), t("Vivi's", .38, .5, .62, PAC, W, mw=.34), t('BUBBLE TEA', .75, .5, .34, FRED, W, mw=.42))), r=14, w=.9), U('Maui Poke', 17, band(1.05, S('#0f8a94', l('fish', .1, .5, .62, W, '#0f8a94'), t('MAUI POKE', .56, .46, .52, BUN, W, mw=.74))), r=15, w=1, out='board')],
  # ---- east side, West 9th to 70th Street
  86: [U("Ace's Snack Shop", 1, band(.95, S('#1b1c1f', t("ACE'S SNACK SHOP", .5, .5, .52, BOWL, '#ff8a2a'))), r=0, w=1), U('Sam City Barber Shop', 6, band(.95, S('#f6f5f1', t('SAM CITY', .5, .36, .42, ABR, '#17305e'), t('BARBER SHOP', .5, .78, .26, MONT, RED), r(0, 0, .03, 1, RED), r(.97, 0, .03, 1, '#1d4aa0'))), r=3, w=1)],
  85: [U("Nataly's Flowers", 7, awn(.95, 1.1, '#5a3a86', S('#5a3a86', t('ROSES · WEDDINGS · PLANTS', .5, .5, .58, MONT, W)), S('#5a3a86', t("Nataly's Flowers", .5, .5, .5, VIB, W)), v=.3), r=14, out='plants', w=1), U('J San Sushi', 16, band(1.0, S('#1a1a1c', l('sushi', .1, .5, .66, '#ef7a4a'), t('J SAN SUSHI', .56, .42, .5, KAU, W, mw=.74), t('壽司 · JAPANESE CUISINE', .56, .84, .19, HAN, '#e8483a', mw=.74))), r=6, w=1)],
  81: [U('Stuffed Ice Cream', 10, band(1.0, S('#8fd6e2', l('cone', .09, .5, .74, W, '#d99a4a'), t('STUFFED ICE CREAM', .55, .5, .5, FRED, '#d3357a', mw=.8))), r=14, w=1), U('Unique Wireless', 8, band(1.0, S('#101114', l('phone', .08, .5, .7, W, '#ff8a1a'), t('UNIQUE WIRELESS', .54, .5, .5, BLACK, '#ff8a1a', mw=.82))), r=8, w=1), U('A&I Discount', 7, band(1.05, S('#f7d72a', t('A&I DISCOUNT', .5, .42, .58, BOWL, RED, o='#fff', ow=.1), t('99¢ & UP · HOUSEWARES · TOYS', .5, .86, .18, MONT, '#1658a8'))), r=1, w=1.3, out='bins')],
  304: [U(None, 0, f='shut', g=1), shut(band(.8, S('#d8d4c8'))), U('Laundromat', 5, band(.95, S('#1b6fc2', l('drop', .07, .5, .6, '#d6f0ff'), t('LAUNDROMAT', .54, .5, .6, FRED, W, mw=.8, it=.1))), g=1, r=2), shut(band(.9, S('#8a3a34')))],
  137: [U('The Crepe and Cake', 10, band(1.0, S('#f4e6d6', t('The Crepe and Cake', .5, .44, .6, LOB, '#7a3a26'), t('BAKERY · CAFE', .5, .86, .16, MONT, '#a8622e'))), r=7, out='cafe', w=1.2), shut(band(.85, S('#b9b09a'))), shut(band(.85, S('#e6e3da')))],
  134: [U('CVS', 3, band(1.2, S('#f7f7f5', l('heart', .3, .5, .56, '#cc0000'), t('CVS', .5, .5, .66, BLACK, '#cc0000', mw=.3), t('pharmacy', .71, .53, .4, MONT, '#cc0000', mw=.3), new=1)), blade(1.1, 1.1, S('#cc0000', l('heart', .5, .5, .6, W), new=1), u=.5, z=3.8), r=10, tall=1, mull=1.6, clear=1)],
  136: [U(None, 0, f='solid')],
  # ---- west side, 68th Street to Bay Ridge Avenue (left = higher number)
  506: [U('Maggie Bakery', 10, box(1.15, S('#ee7a34', t('麵包西餅', .2, .36, .4, HAN, '#2a4aa0', mw=.34), t('Maggie Bakery', .66, .4, .52, KAU, '#fff3dc', mw=.6), t('CAKES · COFFEE · TEA', .5, .84, .17, MONT, W)), d=1.2), blade(.6, 1.5, S('#1b1b1e', t('OPEN', .5, .5, .2, ANTON, '#ff4a3a', v=1)), u=.1, z=4.6), r=7)],
  1584: [U('Fugu', 16, awn(1.05, 1.0, '#24262b', S('#24262b', t('JAPANESE CUISINE · 壽司', .5, .5, .56, HAN, '#e8e6de')), S('#24262b', t('FUGU', .5, .5, .66, ROB, W, sp=.14)), v=.3), r=6)],
  1553: [shut(awn(1.05, 1.1, '#23463c', None, v=.3), dict(t='blade', w=.6, h=3.0, S=S('#e9e6dc', t('PIZZA', .5, .5, .17, ANTON, '#2a2a2c', v=1)), u=.12, z=4.7))],
  870: [U("Torre's Italian Restaurant", 15, box(1.0, S('#f2efe6', r(0, 0, 1, .1, '#1d7a44'), r(0, .9, 1, .1, '#c8202a'), t("Torre's", .5, .4, .5, LOB, '#b3202c'), t('ITALIAN RESTAURANT & PIZZA', .5, .76, .17, MONT, '#1d5a38'))), r=5, out='cafe')],
  416: [U("Torre's Pizza", 15, awn(1.0, 1.1, ['#1d7a44', '#f2efe6'], S('#f2efe6', t("TORRE'S PIZZA · HEROS · PASTA", .5, .5, .58, MONT, '#b3202c')), v=.32), r=5)],
  581: [U('Win Parkway', 7, dict(t='dome', h=.85, d=1.25, v=.34, c=['#efc72e', '#efc72e'], S=S('#efc72e', t('WIN PARKWAY DISCOUNT STORE', .5, .5, .6, BLACK, '#b3202c'))), blade(.7, 2.2, S('#efc72e', t('99¢', .5, .3, .2, ANTON, '#b3202c'), t('大減價', .5, .68, .17, HAN, '#1d2a5a', v=1)), u=.9, z=4.6), r=1, out='bins')],
  601: [U('Hair & Nail Salon', 6, awn(.9, .95, '#5c2350', S('#5c2350', t('HAIR & NAIL SALON', .5, .5, .6, MONT, '#f4d9ea')), v=.3), blade(.75, 2.7, S('#5a2048', t('NAIL', .5, .28, .13, BLACK, W, v=1), t('SALON', .5, .84, .13, KAU, '#f7b9dd')), u=.8, z=4.4), g=1, r=4)],
  565: [U('Hair Salon', 6, band(.9, S('#6c2a52', t('UNISEX HAIR SALON', .5, .5, .52, KAU, W))), blade(.75, 2.2, S('#5a2048', t('HAIR', .5, .4, .16, BLACK, W, v=1)), u=.5, z=4.6), g=1, r=3)],
  544: [U('Y & M Bakery', 10, band(1.0, S('#c4242c', t('Y & M BAKERY', .5, .42, .54, BLACK, YEL), t('麵包西餅 · COFFEE', .5, .84, .22, HAN, W))), awn(.4, .9, '#2c62ae', None, v=.26, z=-1.0), r=7)],
  593: [U('Rimini Pastry Shoppe', 10, band(1.05, S('#f6f3e8', r(0, 0, 1, .1, '#1f7a4a'), r(0, .9, 1, .1, '#1f7a4a'), t('Rimini Pastry Shoppe', .5, .5, .58, LOB, '#1f7a4a')), lamps=1), awn(.5, 1.0, '#5f7890', None, v=.26, z=-1.12), r=7, out='cafe')],
  246: [U('J & R Hair Salon', 6, band(.95, S('#2a2426', t('J & R HAIR SALON', .5, .5, .5, PLAY, '#e8c88a'))), r=3), U('Held, Held & Held', 4, band(.9, S('#17305e', t('HELD, HELD & HELD', .5, .36, .4, PLAY, W), t('ATTORNEYS AT LAW', .5, .78, .22, MONT, '#d8c48a'))), r=13, clear=1), U('S.Y.J. Trading', 7, band(.95, S('#f2efe4', t('S.Y.J. TRADING INC', .5, .5, .5, MONT, '#a8242c'))), r=1), shut(band(.85, S('#a8a498')))],
}
SHOPS['24_30'] = S30
SHOPS['23_30'] = {184: [U("Tino's Deli", 1, awn(1.0, 1.2, '#1d7a44', S('#1d7a44', t("TINO'S DELI · COLD CUTS · HEROS", .5, .5, .58, MONT, W)), S('#1d7a44', t("Tino's Deli", .5, .5, .56, LOB, W)), v=.32), r=0, out='deli')]}
SHOPS['24_30'][480] = [U('Peking Kitchen', 16, band(1.0, S('#d3252a', t('PEKING KITCHEN', .5, .42, .5, BLACK, YEL), t('CHINESE FOOD TO TAKE OUT · 外賣', .5, .84, .2, HAN, W))), r=6)]
# walls: colour (and material where the record is wrong) from the photos. gab = pointed gables along the parapet, fe = fire escape on the avenue front
BLD = {3397185: dict(c=[196, 192, 184]), 3134081: dict(c=[178, 164, 144]), 3134082: dict(c=[176, 162, 142]), 3134083: dict(c=[172, 158, 140]), 3134084: dict(c=[128, 78, 64]), 3134085: dict(c=[124, 74, 62]), 3134086: dict(c=[122, 72, 60]),
 3134523: dict(c=[112, 72, 60], gab=1), 3134526: dict(c=[116, 74, 62], gab=1), 3134527: dict(c=[178, 166, 148]), 3134528: dict(c=[182, 172, 154]), 3328574: dict(c=[196, 190, 178], m='stucco'),
 3134802: dict(c=[194, 187, 174], m='stone'), 3134803: dict(c=[178, 156, 128]), 3134804: dict(c=[150, 136, 122]), 3134805: dict(c=[138, 112, 98]), 3134806: dict(c=[126, 86, 74]), 3134807: dict(c=[128, 84, 72]), 3328576: dict(c=[130, 86, 72]),
 3135132: dict(c=[212, 202, 178], m='stucco'), 3135133: dict(c=[146, 126, 110]), 3135134: dict(c=[142, 122, 106]), 3135135: dict(c=[206, 194, 166]), 3135136: dict(c=[204, 192, 166]), 3135137: dict(c=[206, 195, 170]), 3135138: dict(c=[202, 190, 164]), 3135139: dict(c=[204, 192, 166]), 3135140: dict(c=[200, 188, 164]), 3336287: dict(c=[198, 182, 152]),
 3173252: dict(c=[156, 124, 104], gab=2), 3173248: dict(c=[198, 172, 126]), 3173249: dict(c=[198, 172, 126]), 3173250: dict(c=[194, 168, 124]), 3173207: dict(c=[150, 155, 160], m='plain'), 3173206: dict(c=[216, 188, 112], m='stucco'), 3173205: dict(c=[206, 190, 156]), 3173204: dict(c=[208, 192, 158]), 3173203: dict(c=[214, 208, 198]), 3340686: dict(c=[128, 78, 68]), 3173202: dict(c=[124, 76, 66]), 3173201: dict(c=[128, 80, 70]),
 3173186: dict(c=[128, 102, 88], gab=3, fe=1), 3173309: dict(c=[198, 182, 152]), 3340687: dict(c=[204, 186, 154], m='stucco')}
if __name__ == '__main__':
    tiles = [f'{i}_{j}' for i in (23, 24, 25, 26) for j in (29, 30, 31, 32)]; graf = collections.defaultdict(list); src = pathlib.Path(WORK) / 'graf.json'
    if src.exists():
        for x, y, n in json.loads(src.read_text()): i, j = int((x + 9728) // 256), int((y + 13312) // 256); graf[f'{i}_{j}'].append([round(x + 9728 - i * 256 - 128, 1), round(y + 13312 - j * 256 - 128, 1), n])
    recs = []
    for k in tiles:
        o = {}
        if k in SHOPS: o['shops'] = SHOPS[k]
        o['bld'] = BLD
        if graf.get(k): o['graf'] = graf[k]
        (D / f'{k}.json').write_text(json.dumps(o, separators=(',', ':'), ensure_ascii=False)); recs.append(k)
    (D / 'index.json').write_text(json.dumps(dict(all=0, tiles=tiles, recs=recs), separators=(',', ':')))
    n = sum(len(u) for q in SHOPS.values() for u in q.values()); g = sum(1 for q in SHOPS.values() for u in q.values() for v in u if v.get('g')); print(n, 'shop units,', g, 'marked as guesses;', len(BLD), 'walls coloured;', sum(p.stat().st_size for p in D.glob('*.json')) >> 10, 'KB')
