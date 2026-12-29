# Executed inside catalog.py. Palettes first, then materials, timber, nature, furnishings.
clean_generated()

STONE, LIME, SLATE, GRAN = '80837f', 'cbc1a6', '565d67', '96796c'

# ---------------------------------------------------------------- shared object surfaces
T('planks_worn', mt.planks('8c6844', 'pw', 4, wear=0.35))
T('planks_dark', mt.planks('54382a', 'pdk', 4, joints=False, nails=False))
T('planks_light', mt.planks('c09a66', 'pli', 4, joints=False))
T('steel', mt.flat('9aa2a6', 'steel', 0.35, 1, brushed=True))
T('steel_dark', mt.flat('3f444a', 'steeld', 0.45, 1))
T('steel_worn', mt.rust(mt.flat('7c868a', 'steelw', 0.5, 1), 'steelw', 0.28))
T('iron_cast', mt.flat('2e3433', 'cast', 0.6, 1, 0.3))
T('enamel', mt.grime(mt.flat('deded6', 'enam', 0.3), 'enam', 0.16, '8a7a56', drip=0.6))
T('enamel_stained', mt.rust(mt.grime(mt.flat('cfcdc0', 'enams', 0.45), 'enams', 0.4, '6b5a3a', drip=1), 'enams', 0.16))
T('enamel_green', mt.flat('3f6a54', 'enamg', 0.3))
T('porcelain', mt.grime(mt.flat('ecebe4', 'porc', 0.12, 0, 0.08), 'porc', 0.2, '8a7a50', drip=0.7))
T('brass', mt.flat('b8954a', 'brass', 0.3, 1, 0.25))
for n, c in dict(metal_red='a83a30', metal_blue='3f6483', metal_green='4c6a56', metal_grey='868e8e', metal_olive='5f6644').items():
    T(n, mt.rust(mt.flat(c, n, 0.5, 1), n, 0.2))
T('car_paint', mt.rust(mt.grime(mt.flat('5d8296', 'car', 0.3, 1), 'car', 0.35), 'car', 0.36))
T('plastic_grey', mt.flat('b9b5a6', 'plg', 0.6))
T('plastic_dark', mt.flat('2b2d30', 'pld', 0.5))
T('plastic_orange', mt.flat('d8662a', 'plo', 0.5))
T('rubber', mt.flat('232426', 'rub', 0.95))
T('resin_black', mt.flat('33373a', 'res', 0.25))
T('leather', mt.cracks(mt.flat('7a4a30', 'lea', 0.55, 0, 0.35), 'lea', 6, 0.5, '4a2a1a', 0.5))
for n, c in dict(cloth_ochre='b98a42', cloth_charcoal='45484d', cloth_teal='5b9088', linen='ddd8c8', blanket_army='66694a', canvas='a89c78', burlap='a88a5c').items():
    T(n, mt.fabric(c, n))
_c = mt.fabric('7f9f98', 'curt')
_c.h += 0.6 * np.sin(np.mgrid[0:N, 0:N][1] / N * 6 * np.pi)
_c.shade = 0.9
T('curtain', mt.grime(_c, 'curt', 0.3, '6a5a3a', rise=0.3))
T('straw', mt.thatch('c9a75c', 'straw'))
T('cardboard', dt.face('cardboard'))
T('crate', dt.face('crate'))
T('candle_wax', mt.flat('ece2c4', 'wax', 0.6))
T('charcoal', mt.soil('2b2826', 'char', 30))
T('boulder', mt.lichen(mt.rock('868781', 'bould', 5, 0.3), 'bould'))
T('terracotta_pot', mt.flat('b0633f', 'pot', 0.85, 0, 0.3))
T('copper_pan', mt.flat('b56a42', 'cpan', 0.3, 1))
T('fruit_red', mt.pebbles(['b8352a', 'c94a34'], 'frr', 25, '5a2018'))
T('fruit_green', mt.pebbles(['8aa844', 'a8b850'], 'frg', 25, '3a4a20'))
T('paper_map', mt.flat('9ab6b0', 'pmap', 0.7, 0, 0.7))
T('mesh', mt.grating('b0b8ba', 'mesh', 4))
T('mesh_dark', mt.grating('3f444a', 'meshd', 4))
T('log_end_small', mt.log_end('b98f58', '5b4432', 'les'))
T('bark_dark', mt.bark('5b4432', 'bkd'))
T('radiator', dt.face('radiator'))
_g = mt.flat('ffe9b8', 'glow', 0.4, 0, 0.1); _g.glow[:] = 1
T('lamp_glow', _g)
_g = mt.flat('ffd690', 'lglass', 0.2, 0, 0.3); _g.glow[:] = 0.9
_p = dt.Pad(_g); [_p.rect(a, 0, a, 31, '2e3433') for a in (10, 21)]
T('lamp_glass', _p.t)
T('lamp_dead', mt.grime(mt.flat('a9aaa2', 'ld', 0.3), 'ld', 0.4))
T('glass_clear', mt.glass('d4e6e8', 'gcl', 0.30))
_t = mt.glass('6ad0b0', 'tank', 0.55); _t.glow[:] = 0.5
T('tank_glass', _t)
T('water_still', mt.flat('3f7a96', 'wst', 0.05, 0, 0.3))
T('mirror', mt.grime(mt.flat('b9ccd2', 'mir', 0.02, 0, 0.2), 'mir', 0.4))
_w = Tex(); _w.a[:] = 0; _wp = dt.Pad(_w); _wp.circle(15.5, 15.5, 15.4, '232426', 0.6); _wp.circle(15.5, 15.5, 9, '9aa2a6', 0.4); _wp.circle(15.5, 15.5, 3, '3f444a', 0.7)
T('wheel', mt.rust(_w, 'wheel', 0.2))
_w = Tex(); _w.a[:] = 0
_x, _y = np.mgrid[0:N, 0:N][1] - 15.5, np.mgrid[0:N, 0:N][0] - 15.5
_d, _a = np.hypot(_x, _y), np.arctan2(_y, _x)
_m = ((_d < 15.4) & (_d > 12)) | (_d < 3.4) | ((np.abs(np.sin(_a * 4)) * _d < 1.6 * 2.2) & (_d < 13))
_wp = mt.planks('7a5636', 'ww', 1, joints=False, nails=False); _wp.a = _m.astype(float); _wp.h = _m * 0.6
T('wheel_wood', _wp)
_p = dt.Pad(mt.flat('ece6d6', 'smu', 0.8)); _p.frame(0, 0, 31, 31, 'c9bfa8'); [_p.rect(3, y, 28, y, '4a4640', lit=False) for y in (6, 8, 10, 12, 19, 21, 23, 25)]; [_p.circle(x, y, 1.4, '2a2826') for x, y in ((7, 9), (13, 7), (19, 11), (25, 8), (8, 22), (15, 20), (22, 24))]
T('sheet_music', _p.t)
_p = dt.Pad(mt.flat('e8e2d0', 'kys', 0.3)); [_p.rect(x, 0, x, 31, '8a8474', 0) for x in range(3, 32, 4)]; [_p.rect(x, 0, x + 1, 19, '1e1d1f', 0.9) for x in (3, 7, 15, 19, 23, 31)]
T('face_keys', _p.t)
_p = dt.Pad(); _p.t.a[:] = 0; _p.rect(4, 2, 27, 29, 'dfe8e6', 0.4); _p.rect(6, 12, 25, 27, 'b04038', 0.3); _p.rect(6, 6, 25, 9, 'f0f4f2', 0.5)
T('iv_bag', _p.t)
_p = dt.Pad(mt.flat('ece8dc', 'hzp', 0.6)); [[_p.dot(x, y, 'c0392b') for x in range(32) if ((x + y) // 6) % 2] for y in range(3, 29)]; _p.frame(0, 0, 31, 31, '6a6a66', 0.8)
T('hazard_panel', mt.grime(_p.t, 'hzp', 0.35))
T('window_grid', mt.glass('b9cfd0', 'wgr', 0.35, 'a83a30', 3, 4, 0.2, bar=1))
T('window_grime', mt.glass('8fa6a4', 'wgm', 0.5, None, grimeamt=0.35))
for n in 'control electric server fridge stove hob washer locker files drawers wardrobe books books_messy goods drum_top keyboard vent fan engine vending pump tyre bag organ glassware'.split():
    T(f'face_{n}', dt.face(n))
for n in ('drum', 'drum_rust', 'drum_hazard', 'screen_off', 'screen_on', 'mattress', 'quilt'):
    T(n, dt.face(n))
_p = dt.Pad(mt.flat('e4e4de', 'frl', 0.35)); _p.rect(3, 0, 4, 8, 'a9adae', 0.9); _p.rect(0, 27, 31, 28, 'a5a6a2', 0); _p.rect(4, 29, 27, 30, '5a5d5f', 0)
T('fridge_low', mt.grime(_p.t, 'frl', 0.4, '8a6a3a', rise=0.5))
_p = dt.Pad(mt.flat('a8342e', 'vdl', 0.35)); _p.rect(4, 4, 20, 12, '1c1e22', 0); _p.rect(3, 18, 28, 28, '8a2a26', 0.5); _p.center('COLA', 20, 'f0e4c8')
T('vending_low', mt.rust(_p.t, 'vdl', 0.2))
_p = dt.Pad(mt.planks('7a5232', 'wdl', 4, True, joints=False, nails=False)); _p.rect(15, 0, 16, 25, '3c2616', 0); [_p.frame(x, 0, x + 9, 22, '56371f', 0.2) for x in (3, 19)]; _p.rect(1, 25, 30, 31, '6a4428', 0.7); [_p.rect(x, 27, x + 2, 28, 'd0a850', 0.9) for x in (7, 22)]
T('face_wardrobe_low', _p.t)
for n in ('exit', 'no_entry', 'biohazard', 'medical', 'radiation', 'speed', 'warning', 'way', 'shop', 'cafe', 'inn', 'neon'):
    T(f'sign_{n}', dt.sign(n))
for n in ('speed', 'warning', 'no_entry'):
    _b = TEX[f'sign_{n}'].copy(); _b.rgb[:] = mt.flat('8a9294', 'sb', 0.5).rgb
    T(f'sign_{n}_back', mt.rust(_b, f'sb{n}', 0.2))
T('sign_clock', dt.paper('clock'))

# ---------------------------------------------------------------- masonry and wall finishes
M_ = 'materials'
SM = 'minecraft:smooth_stone'
T('limestone', mt.rock(LIME, 'lime', 7, 0.35, strata=0.4))
T('mossy_limestone', mt.moss(mt.rock(LIME, 'lime', 7, 0.35, strata=0.4), 'mlime', 0.42))
T('shale', mt.rock(SLATE, 'shale', 9, 0.35, strata=0.55, bands=7))
T('lichen_granite', mt.lichen(mt.rock(GRAN, 'gran', 7, 0.35, speckle=('c9b2a4', '5a4038')), 'lg', amount=0.55))
T('mossy_rock', mt.moss(mt.rock(STONE, 'stone', 7, 0.4, spread=0.28), 'mr', 0.5))
T('limestone_ashlar', mt.masonry(4, 2, ['c9c0a6', 'd3cab1', 'bdb399'], '8f8570', 'as', vary=0.4))
T('limestone_bricks', mt.masonry(8, 4, ['c4baa0', 'd0c7ae', 'b8ae94'], '9a917c', 'lb', wobble=0.6, vary=0.2))
T('mossy_limestone_ashlar', mt.moss(mt.grime(mt.masonry(4, 2, ['b9b096', 'c3baa1', 'ada389'], '7f7560', 'as', vary=0.4), 'mla', 0.3), 'mla', 0.4))
T('granite_ashlar', mt.masonry(4, 2, ['8d8c8a', '989591', '817f7f'], '5f5d5b', 'gas', vary=0.3, rough=0.5))
T('granite_mossy', mt.moss(mt.masonry(4, 2, ['8d8c8a', '989591', '817f7f'], '5f5d5b', 'gas', vary=0.3, rough=0.5), 'gam', 0.42))
T('fieldstone', mt.rubble(['8b8880', 'a19a8a', '77756f', '8d7f70'], '6e675b', 'fs'))
T('mossy_fieldstone', mt.moss(mt.rubble(['8b8880', 'a19a8a', '77756f', '8d7f70'], '6e675b', 'fs'), 'mfs', 0.42))
T('drystone', mt.rubble(['7f8078', '8f8d80', '6f716c'], '2f2d29', 'dry', 20, 0.9, (0.7, 1.6)))
T('red_bricks', mt.masonry(8, 4, ['9c4a37', 'a95540', '8a3f33', 'a24c3e'], 'b4a693', 'b1'))
T('weathered_bricks', mt.grime(mt.masonry(8, 4, ['94503d', 'a5644c', '7a4236', 'b07a5e'], 'a89a86', 'b2', wobble=1.2, wear=0.9), 'wb', 0.35))
T('mossy_red_bricks', mt.moss(mt.grime(mt.masonry(8, 4, ['8a4a39', '9a5c46', '703c31'], '8f8270', 'b2', wobble=1.2, wear=0.9), 'mrb', 0.4), 'mrb', 0.36))
T('buff_bricks', mt.masonry(8, 4, ['c9a66b', 'd4b47c', 'b8935a', 'bfa070'], 'a39781', 'b3'))
T('engineering_bricks', mt.masonry(8, 4, ['4d4c58', '58545e', '433f4a'], '7d7870', 'b4', sheen=0.55))
T('whitewashed_bricks', mt.grime(mt.masonry(8, 4, ['ddd6c6', 'e4ddcf', 'd2cab8'], 'c9c0ae', 'b5', lum=0.08, rough=0.2), 'wwb', 0.25, '7a6a4a', drip=0.6))
T('glazed_bricks', mt.masonry(8, 4, ['3f7a6a', '4a8876', '37705f'], 'b9b3a4', 'b6', sheen=0.15, lum=0.1))
T('concrete_raw', mt.concrete('9b9a94', 'cc'))
T('concrete_formed', mt.concrete('94938e', 'cf', form=4))
T('concrete_stained', mt.grime(mt.concrete('8e8c85', 'cs'), 'cs', 0.5, '3f3a30', drip=1))
T('concrete_cracked', mt.cracks(mt.concrete('93918b', 'cq'), 'cq', 5))
T('concrete_mossy', mt.moss(mt.cracks(mt.concrete('89887f', 'cm'), 'cm', 5), 'cm', 0.4))
_u = mt.concrete('c9c6b8', 'cp', stain=0.3); _y = np.mgrid[0:N, 0:N][0]
_u.tint((_y >= 4), '6f9488', 0.8); _u.tint((_y >= 2) & (_y < 4), '3f5a54', 0.9)
T('dado_green', mt.grime(_u, 'dg', 0.3, rise=0.5))
_u = mt.concrete('6f9488', 'cp2', stain=0.3); T('dado_green_lower', mt.grime(_u, 'dgl', 0.45, rise=0.9))
_u = mt.concrete('d3cdbb', 'cp3', stain=0.3); _u.tint((_y >= 4), '8a7a9a', 0.0); T('institutional_wall', mt.grime(_u, 'iw', 0.25, drip=0.7))
_u = mt.concrete('d0c8b2', 'cp4', stain=0.3); _u.tint((_y >= 4), '7a92a8', 0.85); _u.tint((_y >= 2) & (_y < 4), '3f5366', 0.9)
T('dado_blue', mt.grime(_u, 'db', 0.3, rise=0.5))
T('dado_blue_lower', mt.grime(mt.concrete('7a92a8', 'cp5', stain=0.3), 'dbl', 0.4, rise=0.9))
for n, c in dict(white='e6e0d0', cream='e6d6ae', ochre='d3a457', rose='cf9480', sage='a8b08c', sky='a2b8bc', umber='9a7456').items():
    T(f'plaster_{n}', mt.plaster(c, f'pl{n}'))
T('plaster_broken', mt.broken_plaster(mt.plaster('dfd3b8', 'pb', stain=0.4), mt.masonry(8, 4, ['9c4a37', 'a95540'], 'b9ab98', 'b1'), 'bp'))
T('plaster_mouldy', mt.moss(mt.grime(mt.plaster('cfc6ae', 'pmo'), 'pmo', 0.5, '4a4632', rise=0.4), 'pmo', 0.24, '4f5a3a'))
for n, a, b, p in (('sage', 'a8b49a', '6f7f62', 'damask'), ('rose', 'd8cbb0', '9a6a5a', 'stripe'), ('floral', 'd9d2ba', 'b0685a', 'floral'), ('navy', '46566e', 'b9a468', 'dot')):
    T(f'wallpaper_{n}', mt.wallpaper(a, b, f'wp{n}', p))
_u = mt.broken_plaster(mt.wallpaper('c9bf9f', '8a6a4a', 'wpp', 'stripe', 0.5), mt.plaster('b9ae98', 'wpb'), 'wpp', 0.4); T('wallpaper_peeling', _u)
T('white_tiles', mt.tiles(4, ['e9ece9'], 'b7b9b2', 'wt', dirt=0.12))
T('grimy_tiles', mt.cracks(mt.tiles(4, ['dcdcd2', 'd2d0c2'], '7a705a', 'gt', dirt=0.55, sheen=0.5), 'gt', 3, 0.6))
T('mint_tiles', mt.tiles(4, ['a8c8b8', 'b0cec0'], 'd0d0c4', 'mit', dirt=0.2))
T('blue_tiles', mt.tiles(4, ['5f86a8', '6a90b0', '557c9e'], 'd0ccc0', 'blt', dirt=0.15))
T('checker_tiles', mt.tiles(2, ['e4e0d2', '3a4048'], '8a877e', 'ck', checker=True, dirt=0.2))
T('hex_tiles', mt.hex_tiles(['e8e6dd', 'e8e6dd', 'e8e6dd', '3b4148'], '9b988e', 'hx'))
T('terracotta_tiles', mt.tiles(2, ['b5633f', 'c0704a', 'a85838'], '8a7a66', 'tct', lum=0.09, sheen=0.7, bevel=0.5))
T('terrazzo', mt.terrazzo('cfc9bb', ['8a5a44', '5b6a62', 'efe9da', '3f3f3f'], 'tz'))
T('marble_white', mt.marble('e6e4df', '8a8f98', 'mb'))
T('marble_green', mt.marble('4f6a5c', 'c9d6c8', 'mg'))
T('linoleum_grey', mt.grime(mt.tiles(1, ['a9aca4'], '8d8f88', 'lg', lum=0.04, sheen=0.35, bevel=0.1), 'lig', 0.3))
T('linoleum_green', mt.grime(mt.tiles(2, ['8a9c84', '96a88e'], '6f7f6a', 'lgr', checker=True, sheen=0.35, bevel=0.1), 'ligr', 0.3))
T('linoleum_torn', mt.broken_plaster(mt.tiles(1, ['a0a298'], '8d8f88', 'lt', lum=0.04, sheen=0.4), mt.concrete('77736a', 'ltc'), 'lt', 0.36, '6a675e'))
T('carpet_grey', mt.carpet(['5f676e', '78828a', '454c54'], 'cg', border=True))
T('carpet_blue', mt.carpet(['435a78', '56708f', '334660'], 'cbx', border=True))
T('carpet_burgundy', mt.carpet(['6e2f34', '8a4040', '542228'], 'cbg'))
T('acoustic_ceiling', mt.acoustic('ac'))
T('stained_acoustic_ceiling', mt.acoustic('ac2', 0.65))
T('steel_plate', mt.panel('8a9198', 'st', metal=1))
T('steel_plate_small', mt.panel('7f888c', 'st2', 2, 2, metal=1))
T('rusted_plate', mt.rust(mt.panel('7a8288', 'st', metal=1), 'rp', 0.6))
T('tread_plate', (lambda t: (setattr(t, 'h', t.h + ((np.mgrid[0:N, 0:N][0] + np.mgrid[0:N, 0:N][1] * np.where((np.mgrid[0:N, 0:N][0] // 4 + np.mgrid[0:N, 0:N][1] // 4) % 2, 1, -1)) % 8 < 2) * 0.7), t)[1])(mt.flat('767e82', 'trd', 0.5, 1)))
T('corrugated_iron', mt.corrugated('9aa3a8', 'co'))
T('rusted_corrugated_iron', mt.rust(mt.corrugated('8a9398', 'co2'), 'rco', 0.6))
T('painted_corrugated_iron', mt.rust(mt.corrugated('5f7f86', 'co3'), 'pco', 0.26))
T('steel_grating', mt.grating('6a7277', 'gt2'))
T('asphalt', mt.cracks(mt.soil('48494b', 'asp', 60, spread=0.2, bits=('6a6b6c', '7c7a76')), 'aspx', 2, 0.4, amount=0.4))
T('asphalt_worn', mt.cracks(mt.soil('545453', 'asp2', 60, spread=0.22, bits=('6f6f6e', '86837d')), 'asp2', 4, 0.9))
T('asphalt_mossy', mt.moss(mt.cracks(mt.soil('545453', 'asp2', 60, spread=0.22, bits=('6f6f6e', '86837d')), 'asp2', 4, 0.9), 'aspm', 0.36))
for n, c in (('white', 'd9d6cc'), ('yellow', 'cfa23a')):
    _u = TEX['asphalt'].copy(); _x = np.mgrid[0:N, 0:N][1]
    _m = (np.abs(_x - 15.5) < 4) & (fbm(6, 6, f'lw{n}', 3) > 0.26)
    T(f'asphalt_line_{n}', _u.tint(_m, c, 0.82))
T('cobble_setts', mt.masonry(6, 6, ['77777a', '87847f', '6b6d72'], '4f4a43', 'se', wobble=1.2, bevel=2.6))
T('mossy_cobble_setts', mt.moss(mt.masonry(6, 6, ['77777a', '87847f', '6b6d72'], '4f4a43', 'se', wobble=1.2, bevel=2.6), 'msett', 0.32))
T('flagstones', mt.rubble(['9a968a', 'a8a294', '8b887f'], '6a6456', 'flag', 6, 1.0, (0.9, 1.0)))
T('herringbone_pavers', mt.herringbone(['a8543e', '96483a', 'b4664c'], '6f6256', 'hb'))
T('paving_slabs', mt.grime(mt.tiles(2, ['a5a39b', 'aeaca3', '9b9991'], '6d6a62', 'pvs', lum=0.07, sheen=0.85, bevel=0.6), 'pvs', 0.2))
T('cracked_paving_slabs', mt.cracks(mt.grime(mt.tiles(2, ['9b9991', 'a5a39b', '918f87'], '5d5a50', 'pvs2', lum=0.09, sheen=0.9, bevel=0.6), 'pvs2', 0.35), 'pvs2', 4))
T('kerb', mt.concrete('b0aea6', 'kerb', stain=0.3))
T('terracotta_roof', mt.pantiles(['b5553a', 'c46a48', 'a34a35', 'b86242'], 'pt'))
T('mossy_terracotta_roof', mt.pantiles(['a35038', 'b06044', '8f4432'], 'pt', moss_amount=0.36))
T('slate_roof', mt.shingles(['5b626d', '69707b', '4f5560'], 'sr', wood=False, ragged=0.1, sheen=0.55))
T('shingle_roof', mt.shingles(['8c6a48', '7a5b3e', '9a7a56'], 'sh'))
T('weathered_shingle_roof', mt.moss(mt.shingles(['7f7a70', '8c867a', '6d6960'], 'sh2'), 'wsh', 0.22))
T('thatch', mt.thatch('b89a58', 'th'))
T('mossy_thatch', mt.moss(mt.thatch('9a8656', 'th'), 'mth', 0.32))
T('tar_roofing', mt.grime(mt.soil('4a4a4c', 'tar', 50, spread=0.16), 'tar', 0.3))

for n in 'limestone mossy_limestone shale lichen_granite mossy_rock'.split():
    family(n, 'stone', 'nature', 'stairs slab', spin=True)
    tag(f'{MOD}:natural_rock', n); tag('minecraft:base_stone_overworld', n); tag('minecraft:stone_ore_replaceables', n)
for n in 'limestone_ashlar limestone_bricks mossy_limestone_ashlar granite_ashlar granite_mossy fieldstone mossy_fieldstone drystone'.split():
    family(n, 'stone', M_, source='minecraft:stone')
for n in 'red_bricks weathered_bricks mossy_red_bricks buff_bricks engineering_bricks whitewashed_bricks glazed_bricks'.split():
    family(n, 'brick', M_, source='minecraft:bricks')
for n in 'concrete_raw concrete_formed concrete_stained concrete_cracked concrete_mossy'.split():
    family(n, 'stone', M_, source=SM)
for n in 'dado_green dado_green_lower dado_blue dado_blue_lower institutional_wall'.split():
    cube(n, 'stone', M_, source=SM)
for n in 'white cream ochre rose sage sky umber'.split():
    family(f'plaster_{n}', 'plaster', M_, 'stairs slab', source='minecraft:clay')
for n in ('plaster_broken', 'plaster_mouldy', *[f'wallpaper_{k}' for k in ('sage', 'rose', 'floral', 'navy', 'peeling')]):
    cube(n, 'plaster', M_, source='minecraft:clay')
for n in 'white_tiles grimy_tiles mint_tiles blue_tiles checker_tiles hex_tiles terracotta_tiles terrazzo marble_white marble_green'.split():
    family(n, 'ceramic', M_, 'stairs slab', source='minecraft:terracotta')
for n in 'linoleum_grey linoleum_green linoleum_torn'.split():
    cube(n, 'ceramic', M_, source='minecraft:terracotta')
for n in 'carpet_grey carpet_blue carpet_burgundy'.split():
    cube(n, 'cloth', M_, source='#minecraft:wool')
for n in 'acoustic_ceiling stained_acoustic_ceiling'.split():
    family(n, 'plaster', M_, 'slab', source='minecraft:clay')
for n in 'steel_plate steel_plate_small rusted_plate tread_plate corrugated_iron rusted_corrugated_iron painted_corrugated_iron'.split():
    family(n, 'metal', M_, 'stairs slab', source='minecraft:iron_block')
for n in 'asphalt asphalt_worn asphalt_mossy'.split():
    family(n, 'asphalt', M_, 'slab', source='minecraft:coal_block')
for n in ('white', 'yellow'):
    a = parent_model(f'asphalt_line_{n}', 'cube_bottom_top', top=f'asphalt_line_{n}', side='asphalt', bottom='asphalt')
    facing_state(f'asphalt_line_{n}', a); item(f'asphalt_line_{n}'); add(f'asphalt_line_{n}', 'facing_cube', 'asphalt', M_)
    cut('asphalt', f'asphalt_line_{n}')
for n in 'cobble_setts mossy_cobble_setts flagstones herringbone_pavers paving_slabs cracked_paving_slabs'.split():
    family(n, 'stone', M_, 'stairs slab', source='minecraft:stone')
for n, mat, sh in (('terracotta_roof', 'ceramic', 'planks_dark'), ('mossy_terracotta_roof', 'ceramic', 'planks_dark'), ('slate_roof', 'stone', 'planks_dark'), ('shingle_roof', 'wood', 'planks_dark'), ('weathered_shingle_roof', 'wood', 'planks_dark'), ('thatch', 'thatch', 'planks_dark'), ('mossy_thatch', 'thatch', 'planks_dark')):
    family(n, mat, M_, 'stairs slab', source={'ceramic': 'minecraft:terracotta', 'stone': 'minecraft:stone', 'wood': '#minecraft:planks', 'thatch': 'minecraft:hay_block'}[mat])
    roof(n, n, sh, mat)
family('tar_roofing', 'asphalt', M_, 'slab', source='minecraft:coal_block')
_k = Model('kerb').box(0, 0, 0, 16, 11, 9, 'kerb').box(0, 0, 9, 16, 8, 16, 'paving_slabs')
facing_state('kerb', model('kerb', _k)); item('kerb'); add('kerb', 'prop', 'stone', M_, shape=[[0, 0, 0, 16, 11, 9], [0, 0, 9, 16, 8, 16]]); cut(SM, 'kerb')

# Timber framing: plaster infill with exposed beams drawn as one composed face.
def framing(plaster, wood, kind, seed):
    t = mt.plaster(plaster, f'{seed}p'); bm = mt.beam(wood, f'{seed}b'); bh = mt.beam(wood, f'{seed}h', False)
    y, x = np.mgrid[0:N, 0:N]
    def lay(m, src):
        t.rgb[m] = src.rgb[m]; t.h[m] = src.h[m] * 0.5 + 0.9
    if kind in ('left', 'cross'): lay(np.abs(x - y) < 4, bm)
    if kind in ('right', 'cross'): lay(np.abs(x + y - 31) < 4, bm)
    if kind == 'post': lay(np.abs(x - 15.5) < 4, bm)
    lay(y < 5, bh); lay(y > 26, bh)
    return t
for fam, pl, wd in (('oak', 'e6e0d0', '5f4330'), ('ochre', 'd3a457', '4a3526'), ('grey', 'd9d4c6', '6f675c')):
    for k in ('plain', 'post', 'left', 'right', 'cross'):
        n = f'{fam}_timber_frame_{k}'
        T(n, framing(pl, wd, k, n)); cube(n, 'plaster', M_, source='#minecraft:planks')
for n, p, peel in (('white', 'e2dfd4', 0.1), ('red', '8f3f34', 0.1), ('blue', '6d8a96', 0.12), ('grey', '8b8c86', 0.16), ('peeling', 'd3cfc0', 0.42)):
    T(f'{n}_siding', mt.planks('8c6b48', f'sd{n}', 4, paint=p, peel=peel, joints=False, nails=False))
    family(f'{n}_siding', 'wood', M_, 'slab', source='#minecraft:planks')
_u = mt.planks('8a6238', 'wns', 2, True, joints=False, nails=False); _p = dt.Pad(_u); _p.rect(0, 0, 31, 3, '9a7044', 0.9); [_p.frame(a, 7, a + 11, 26, '5f4226', 0.2) for a in (2, 18)]; _p.rect(0, 28, 31, 31, '7a5530', 0.8)
T('wainscot', _p.t); cube('wainscot', 'wood', M_, source='#minecraft:planks')
T('parquet', mt.herringbone(['a8763f', 'b98a50', '96683a'], '4a2f1a', 'pq', wood=True, sheen=0.35)); T('dark_parquet', mt.herringbone(['6a4429', '7a5234', '5a3822'], '2a1a10', 'pq2', wood=True, sheen=0.3))
T('worn_floorboards', mt.planks('7f6a52', 'wfb', 5, wear=0.5, lum=0.18)); T('polished_floorboards', mt.planks('9c6b3c', 'pfb', 5, wear=0.05, lum=0.08))
for n in ('parquet', 'dark_parquet', 'worn_floorboards', 'polished_floorboards'):
    family(n, 'wood', M_, 'stairs slab', source='#minecraft:planks')

# ---------------------------------------------------------------- glazing
for n, args, edge, layer in (
        ('industrial_window', ('a8c4c0', 'iw', 0.30, '4a5250', 2, 2, 0.30), 'steel_worn', 'translucent'),
        ('broken_industrial_window', ('a8c4c0', 'bw', 0.34, '4a5250', 2, 2, 0.35), 'steel_worn', 'translucent'),
        ('cottage_window', ('c4d8d4', 'cw', 0.28, 'e2dccb', 2, 2, 0.05), 'enamel', 'translucent'),
        ('leaded_window', ('c9d4b0', 'lw', 0.40, '3a3c3e', 4, 4, 0.12), 'steel_dark', 'translucent'),
        ('curtain_wall_glass', ('5f8f9e', 'cwg', 0.62, '59636a', 1, 1, 0.05), 'steel', 'translucent'),
        ('grimy_curtain_wall', ('5f8088', 'gcw', 0.66, '4f575c', 1, 1, 0.34), 'steel_worn', 'translucent'),
        ('shattered_curtain_wall', ('5f8088', 'scw', 0.6, '4f575c', 1, 1, 0.3), 'steel_worn', 'translucent')):
    br = {'broken_industrial_window': 0.65, 'shattered_curtain_wall': 1.0}.get(n, 0)
    T(n, mt.glass(*args, broken=br)); glazing(n, M_, n, edge, layer); cut('minecraft:glass', n)
_y, _x = np.mgrid[0:N, 0:N]
_s = Tex(); _c = 'b8433a 4a78a8 d9b04a 5a9a6a 8a5a9a'.split()
_cell = mt.worley(16, 'stg'); _s.rgb = np.array([hexrgb(_c[i % 5]) for i in _cell[2].ravel()]).reshape(N, N, 3) * 0.9 + 0.1
_s.a[:] = 0.72; _lead = (_cell[1] - _cell[0]) < 1.1; _s.rgb[_lead] = hexrgb('26282a'); _s.a[_lead] = 1; _s.shade = 0.1; _s.rough[:] = 0.1
T('stained_window', _s); glazing('stained_window', M_, 'stained_window', 'steel_dark'); cut('minecraft:glass', 'stained_window')

# ---------------------------------------------------------------- timber sets
WOODS = {  # bark colour, bark style, accent, heartwood, planks
    'beech': ('9a978d', 'smooth', None, 'd6b48a', 'cda478'),
    'maple': ('8a7a6c', 'furrowed', None, 'dcc09a', 'd2a97a'),
    'pine': ('9a5f3e', 'plated', 'c98050', 'd9b878', 'cda264'),
    'willow': ('6f6654', 'furrowed', None, 'b9a67a', 'a8946a'),
    'olive': ('857c6a', 'fibrous', '6f6a58', 'c0a060', 'ad8d52'),
    'kapok': ('8d8676', 'smooth', '6f8a5a', 'c9ad8c', 'b98a6a'),
}
for w, (bk, st, ac, ht, pl) in WOODS.items():
    T(f'{w}_log', mt.bark(bk, f'{w}bk', st, ac)); T(f'{w}_log_top', mt.log_end(ht, bk, f'{w}le'))
    T(f'stripped_{w}_log', mt.beam(ht, f'{w}st')); T(f'{w}_planks', mt.planks(pl, f'{w}pl', 4))
    burn = ['logs_that_burn']
    pillar(f'{w}_log', 'wood', 'timber', f'{w}_log', f'{w}_log_top', tags=burn)
    pillar(f'{w}_wood', 'wood', 'timber', f'{w}_log', f'{w}_log', tags=burn)
    pillar(f'stripped_{w}_log', 'wood', 'timber', f'stripped_{w}_log', f'{w}_log_top', tags=burn)
    family(f'{w}_planks', 'wood', 'timber', 'stairs slab', tags=['planks'])
    recipe(f'{w}_planks', {'type': 'minecraft:crafting_shapeless', 'category': 'building', 'ingredients': [[f'{MOD}:{w}_log', f'{MOD}:{w}_wood', f'{MOD}:stripped_{w}_log']], 'result': {'id': f'{MOD}:{w}_planks', 'count': 4}})
    fence(f'{w}_fence', 'timber', f'{w}_planks', f'{w}_planks'); gate(f'{w}_fence_gate', 'timber', f'{w}_planks', f'{w}_planks')
    trapdoor(f'{w}_trapdoor', 'wood', 'timber', f'{w}_planks', f'{w}_planks')
    branch(f'{w}_branch', f'{w}_log', 3.5, f'{w}_log'); branch(f'{w}_twig', f'{w}_log', 1.6, f'{w}_log')
for w, c, st in (('oak', '6b5439', 'furrowed'), ('birch', 'e2ded2', 'papery'), ('spruce', '4e3a2a', 'plated'), ('jungle', '6a5a34', 'ringed'), ('dark_oak', '453423', 'furrowed'), ('cherry', '5a3a40', 'papery'), ('acacia', '77706a', 'fibrous')):
    T(f'{w}_bark', mt.bark(c if w != 'cherry' else '6b444c', f'v{w}', st)); branch(f'{w}_branch', f'{w}_bark', 3.5, f'minecraft:{w}_log'); branch(f'{w}_twig', f'{w}_bark', 1.6, f'minecraft:{w}_log')
T('dead_bark', mt.lichen(mt.bark('9a9284', 'deadb', 'fibrous'), 'deadb')); T('dead_log_top', mt.log_end('a8977a', '8a8274', 'dlt'))
pillar('deadwood_log', 'wood', 'nature', 'dead_bark', 'dead_log_top', tags=['logs_that_burn']); branch('deadwood_branch', 'dead_bark', 3.5, 'deadwood_log'); branch('deadwood_twig', 'dead_bark', 1.6, 'deadwood_log')
T('mossy_bark', mt.moss(mt.bark('5d4a36', 'mosb'), 'mosb', 0.6)); T('rotten_log_top', mt.moss(mt.log_end('7a5c3a', '4a3a2a', 'rlt'), 'rlt', 0.3))
pillar('mossy_log', 'wood', 'nature', 'mossy_bark', 'rotten_log_top', tags=['logs_that_burn'])
T('timber_beam', mt.beam('6b4a2f', 'bmv')); T('timber_beam_end', mt.log_end('8a6540', '5f4330', 'bme')); T('weathered_beam', mt.beam('857a6a', 'bmw'))
pillar('timber_beam', 'wood', 'timber', 'timber_beam', 'timber_beam_end', tags=[]); pillar('weathered_beam', 'wood', 'timber', 'weathered_beam', 'timber_beam_end')
T('steel_girder', mt.rust(mt.panel('7a4a3a', 'gir', 1, 4, metal=1), 'gir', 0.3)); pillar('steel_girder', 'metal', M_, 'steel_girder', 'steel_plate')
T('limestone_column', (lambda t: t)(mt.cactus_skin if False else fl.cactus_skin('cfc6ac', 'lcol', 4, 'cfc6ac'))); pillar('limestone_column', 'stone', M_, 'limestone_column', 'limestone')
_x = np.mgrid[0:N, 0:N][1]
def column_block(id, tex, r, mat, tab, end=None):
    m = Model(tex); m.box(8 - r, 0, 8 - r, 8 + r, 16, 8 + r, {'u': end or tex, 'd': end or tex, '*': tex}); a = model(id, m)
    state(id, {'variants': {'axis=y': rot_ref(a), 'axis=z': rot_ref(a, 0, 90), 'axis=x': rot_ref(a, 90, 90)}}); item(id)
    add(id, 'post', mat, tab, radius=r)
column_block('timber_post', 'timber_beam', 3, 'wood', 'timber', 'timber_beam_end'); column_block('steel_post', 'steel_worn', 2.4, 'metal', M_); column_block('marble_column', 'marble_white', 5.5, 'ceramic', M_)

# Fences and railings with bespoke silhouettes.
def F1(post_boxes, side_boxes, p):
    a, b = Model(p), Model(p)
    a.tex = {'t0': tex_id(p)}; b.tex = {'t0': tex_id(p)}
    for q in post_boxes: a.box(*q[:7], **(q[7] if len(q) > 7 else {}))
    b.tex = dict(a.tex)
    for q in side_boxes: b.box(*q[:7], **(q[7] if len(q) > 7 else {}))
    return a, b
_pw = mt.planks('8f8472', 'wfen', 2, True, joints=False, nails=False); T('fence_grey', _pw)
T('fence_white', mt.planks('8c6b48', 'fwh', 4, True, paint='e6e2d8', peel=0.08, joints=False, nails=False))
custom_fence('split_rail_fence', 'wood', 'timber', *F1([(6, 0, 6, 10, 14.6, 10, 'fence_grey', dict(rot=((8, 0, 8), 0, 9, 2)))], [(7, 3.6, 0, 9, 6, 7, 'fence_grey', dict(rot=((8, 5, 4), 3, 0, 0))), (7.2, 9.6, 0, 9.2, 12, 7, 'fence_grey', dict(rot=((8, 11, 4), -3, 0, 0)))], 'fence_grey'))
custom_fence('picket_fence', 'wood', 'timber', *F1([(6.4, 0, 6.4, 9.6, 15, 9.6, 'fence_white'), (6, 15, 6, 10, 16, 10, 'fence_white')], [(7.4, 4, 0, 8.6, 5.6, 7, 'fence_white'), (7.4, 10, 0, 8.6, 11.6, 7, 'fence_white'), (6.8, 1, 0.8, 7.4, 13.6, 3, 'fence_white'), (6.8, 1, 4, 7.4, 13.6, 6.2, 'fence_white')], 'fence_white'))
custom_fence('wattle_fence', 'wood', 'timber', *F1([(6.8, 0, 6.8, 9.2, 15, 9.2, 'bark_dark')], [(6.8, 1, 0, 9.2, 13, 7, 'wattle'), (7.4, 0, 1.4, 8.6, 14.6, 2.6, 'bark_dark')], 'bark_dark'))
_u = mt.thatch('86694a', 'wat'); _u.rgb = np.swapaxes(_u.rgb, 0, 1); _u.h = _u.h.T; T('wattle', _u)
custom_fence('wrought_iron_fence', 'metal', 'timber', *F1([(6.8, 0, 6.8, 9.2, 16, 9.2, 'iron_cast'), (6.4, 16, 6.4, 9.6, 18, 9.6, 'iron_cast')], [(7.4, 2, 0, 8.6, 3, 7, 'iron_cast'), (7.4, 12, 0, 8.6, 13, 7, 'iron_cast'), (7.6, 0, 1, 8.4, 16, 1.8, 'iron_cast'), (7.6, 0, 3.6, 8.4, 16, 4.4, 'iron_cast'), (7.6, 0, 6.2, 8.4, 16, 7, 'iron_cast')], 'iron_cast'))
custom_fence('steel_railing', 'metal', M_, *F1([(7, 0, 7, 9, 15, 9, 'steel_worn')], [(7.2, 14, 0, 8.8, 15.4, 7, 'steel_worn'), (7.5, 8, 0, 8.5, 9, 7, 'steel_worn'), (7.6, 0, 0, 8.4, 2, 7, 'steel_worn')], 'steel_worn'), kind='railing')
custom_fence('wooden_railing', 'wood', 'timber', *F1([(6.6, 0, 6.6, 9.4, 15, 9.4, 'planks_dark')], [(6.6, 13.4, 0, 9.4, 15, 7, 'planks_dark'), (7, 1, 0, 9, 2.4, 7, 'planks_dark'), (7.2, 2.4, 1.2, 8.8, 13.4, 2.8, 'planks_worn'), (7.2, 2.4, 5.2, 8.8, 13.4, 6.8, 'planks_worn')], 'planks_dark'), kind='railing')
custom_fence('stone_balustrade', 'stone', M_, *F1([(5.6, 0, 5.6, 10.4, 15.4, 10.4, 'limestone_ashlar'), (5, 15.4, 5, 11, 17, 11, 'limestone_ashlar')], [(5.8, 13, 0, 10.2, 15.4, 6, 'limestone_ashlar'), (6, 0, 0, 10, 2.4, 6, 'limestone_ashlar'), (6.6, 2.4, 1, 9.4, 13, 3.8, 'limestone_ashlar')], 'limestone_ashlar'), kind='railing')
_u = Tex(); _y, _x = np.mgrid[0:N, 0:N]; _m = ((_x + _y) % 8 == 0) | ((_x - _y) % 8 == 0) | (_y < 1); _u.rgb = mt.rust(mt.flat('8f989b', 'chl', 0.4, 1), 'chl', 0.25).rgb; _u.a = _m.astype(float); T('chain_link', _u)
_a, _b = F1([(7.2, 0, 7.2, 8.8, 16, 8.8, 'steel_worn')], [], 'steel_worn'); _b.plane(0, 0, 8, 16, 'chain_link', z=8, rot=((8, 8, 8), 0, -90, 0), uv=(0, 0, 8, 16)); _a.key('chain_link')
custom_fence('chain_link_fence', 'metal', M_, _a, _b, kind='railing')
T('barbed_wire', (lambda t: t)(TEX['chain_link'].copy())); _u = TEX['barbed_wire']; _u.a = ((np.abs((_y - 8 - 5 * np.sin(_x / 32 * 4 * np.pi))) < 0.8) | (np.abs((_y - 20 - 5 * np.sin(_x / 32 * 4 * np.pi + 2))) < 0.8) | ((_x % 5 == 0) & (np.abs(_y - 14) < 9) & ((_x * 7 + _y) % 3 == 0))).astype(float)
_a, _b = F1([(7.4, 0, 7.4, 8.6, 8, 8.6, 'steel_worn')], [], 'steel_worn'); _a.key('barbed_wire'); [_b.plane(0, 0, 8, 14, 'barbed_wire', z=8, rot=((8, 6, 8), 0, -90, z), uv=(0, 0, 8, 14)) for z in (28, -28)]
custom_fence('razor_wire', 'metal', M_, _a, _b, kind='railing')

for id, mat, st, of in (('panelled_door', 'wood', 'panelled', 'beech_planks'), ('boarded_door', 'wood', 'boarded', 'pine_planks'), ('cottage_door', 'wood', 'cottage', 'maple_planks'), ('steel_door', 'metal', 'steel', None), ('ward_door', 'wood', 'ward', None), ('glazed_door', 'metal', 'glazed', None), ('blast_door', 'metal', 'blast', None)):
    door(id, mat, 'timber' if mat == 'wood' else M_, st, of)
    if of is None: cut('minecraft:iron_block' if mat == 'metal' else '#minecraft:planks', id)
T('louvre_shutter', (lambda t: (setattr(t, 'h', (np.mgrid[0:N, 0:N][0] % 4) / 4.0), setattr(t, 'shade', 0.9), t)[2])(mt.planks('8c6b48', 'lou', 8, paint='5b7a70', peel=0.12, joints=False, nails=False)))
_m = Model('louvre_shutter').box(0, 0, 14.6, 7, 16, 16, 'louvre_shutter'); _m2 = Model('louvre_shutter').box(9, 0, 14.6, 16, 16, 16, 'louvre_shutter')
for n, m in (('shutter_left', _m), ('shutter_right', _m2)):
    facing_state(n, model(n, m)); item(n); add(n, 'wall', 'wood', 'timber', shape=m.shape()); cut('#minecraft:planks', n, 2)

# ---------------------------------------------------------------- pipes, ducts and ladders
def pipe(id, tex, r, flange, mat='metal'):
    c = Model(tex); c.box(8 - r, 8 - r, 8 - r, 8 + r, 8 + r, 8 + r, tex); a = Model(tex); a.box(8 - r, 8 - r, 0, 8 + r, 8 + r, 8 - r, tex, skip='s')
    if flange: a.box(8 - r - flange, 8 - r - flange, 0, 8 + r + flange, 8 + r + flange, 1.4, tex)
    sixway(id, mat, M_, c, a, r); cut('minecraft:iron_block', id, 4)
T('pipe_steel', mt.rust(mt.flat('7f878a', 'pst', 0.45, 1), 'pst', 0.22)); T('pipe_rust', mt.rust(mt.flat('7f878a', 'pst', 0.45, 1), 'prs', 0.7)); T('pipe_copper', mt.flat('a8653f', 'pco', 0.35, 1, 0.3)); T('pipe_green', mt.rust(mt.flat('56786a', 'pgr', 0.5, 1), 'pgr', 0.25)); T('pipe_lagged', mt.grime(mt.fabric('cfc8b4', 'plg2'), 'plg2', 0.4))
T('duct', mt.panel('a2aaad', 'duc', 1, 2, metal=1, rough=0.35)); T('cable', mt.flat('26282b', 'cab', 0.8))
pipe('steel_pipe', 'pipe_steel', 2, 0.8); pipe('rusted_pipe', 'pipe_rust', 2, 0.8); pipe('large_steel_pipe', 'pipe_steel', 4, 1); pipe('large_green_pipe', 'pipe_green', 4, 1); pipe('copper_pipe', 'pipe_copper', 1.1, 0.5); pipe('lagged_pipe', 'pipe_lagged', 3, 0); pipe('air_duct', 'duct', 6, 0.6); pipe('cable_bundle', 'cable', 0.8, 0)
_l = Model('steel_worn'); [_l.box(a, 0, 14, a + 1.2, 16, 15.2, 'steel_worn') for a in (2, 12.8)]; [_l.box(3, y, 14.2, 13, y + 1, 15, 'steel_worn') for y in (2, 6, 10, 14)]
facing_state('steel_ladder', model('steel_ladder', _l)); item('steel_ladder'); add('steel_ladder', 'ladder', 'metal', M_, tags=['climbable']); cut('minecraft:iron_block', 'steel_ladder', 6)
cube('steel_grating', 'metal', M_, layer='cutout'); slab('steel_grating_slab', 'metal', M_, 'steel_grating', 'steel_grating'); CAT[-1]['layer'] = 'cutout'; stairs('steel_grating_stairs', 'metal', M_, 'steel_grating', 'steel_grating'); CAT[-1]['layer'] = 'cutout'
trapdoor('steel_hatch', 'metal', M_, 'tread_plate'); trapdoor('grate_hatch', 'metal', M_, 'steel_grating')

# ---------------------------------------------------------------- posters, notices, decals
for i, n in enumerate(('civil_notice', 'travel_poster', 'danger_poster', 'show_poster', 'public_message', 'botanical_plate', 'anatomical_chart', 'star_chart')):
    T(n, dt.poster(i)); wall_decal(n, [n]); cut('minecraft:paper', n)
for n, k in (('wall_map', 'map'), ('notice_board', 'notices'), ('whiteboard', 'whiteboard'), ('blackboard', 'blackboard'), ('calendar', 'calendar'), ('wall_clock', 'clock'), ('portrait', 'portrait'), ('landscape_painting', 'landscape')):
    T(n, dt.paper(k)); wall_decal(n, [n]); cut('minecraft:paper', n)
for n in ('biohazard', 'radiation', 'no_entry', 'warning'):
    wall_decal(f'{n}_wall_sign', [f'sign_{n}'], mat='metal'); cut('minecraft:iron_ingot', f'{n}_wall_sign', 4)
for n, k in (('wall_cracks', 'cracks'), ('rust_streaks', 'streaks'), ('wall_moss', 'moss'), ('graffiti', 'graffiti')):
    T(n, dt.overlay(k)); wall_decal(n, [n], mat='plant' if k == 'moss' else 'paper')
for n, k in (('oil_stain', 'stain_oil'), ('rust_stain', 'stain_rust'), ('water_stain', 'stain_water'), ('floor_dust', 'dust'), ('hazard_stripe', 'hazard'), ('road_arrow', 'arrow'), ('floor_cracks', 'cracks'), ('broken_glass', 'shards')):
    T(f'fl_{n}', dt.overlay(k))
T('scattered_papers', dt.paper('scatter'))
def upright(m, i):
    r = rng(f'shard{i}')
    for k in range(3): m.plane(2 + k * 4, 0, 6 + k * 4, 4, 'fl_broken_glass', z=4 + k * 3, rot=((4 + k * 4, 0, 5 + k * 3), r.uniform(-50, 50), r.uniform(0, 180), 0), uv=(4, 4, 8, 8))
for n in ('oil_stain', 'rust_stain', 'water_stain', 'floor_dust', 'floor_cracks'):
    ground(n, [f'fl_{n}'], M_, 'paper', y=0.12, decal=True)
ground('broken_glass', ['fl_broken_glass'], M_, 'glass', extra=upright); ground('scattered_papers', ['scattered_papers'], M_, 'paper')
for n in ('hazard_stripe', 'road_arrow'):
    m = Model(f'fl_{n}', ao=False); m.ground(f'fl_{n}', 0.12); facing_state(n, model(n, m)); flat_item(n, f'fl_{n}'); add(n, 'flat_facing', 'paper', M_, layer='cutout', shape=[[0, 0, 0, 16, 0.5, 16]], decal=True)
T('manhole', dt.face('manhole')); T('storm_drain', dt.face('drain'))
for n in ('manhole', 'storm_drain'):
    m = Model(n); m.ground(n, 0.4); a = model(n, m); state(n, {'variants': {'': rot_ref(a)}}); flat_item(n, n); add(n, 'flat', 'metal', M_, layer='cutout', shape=[[0, 0, 0, 16, 0.5, 16]], decal=True); cut('minecraft:iron_ingot', n)
def rubble_pile(id, texs, seed, hi, mat, count=9):
    refs = []
    for v in range(3):
        r = rng(f'{seed}{v}'); m = Model(texs[0])
        for k in range(count):
            s = r.uniform(2, 5.4); x, z = r.uniform(1, 15 - s), r.uniform(1, 15 - s); d = np.hypot(x + s / 2 - 8, z + s / 2 - 8) / 8; h = max(1.2, hi * (1 - d) * r.uniform(0.6, 1.1))
            m.box(x, -0.5, z, x + s, h, z + s * r.uniform(0.7, 1.2), texs[k % len(texs)], skip='d', rot=((x + s / 2, 0, z + s / 2), r.uniform(-14, 14), r.uniform(0, 90), r.uniform(-14, 14)))
        refs.append(model(id if v == 0 else f'{id}_v{v}', m))
    random_state(id, refs, True); item(id); add(id, 'flat', mat, M_ if mat not in ('gravel',) else 'nature', shape=[[1, 0, 1, 15, max(2, hi * 0.6), 15]])
rubble_pile('concrete_rubble', ['concrete_raw', 'concrete_stained', 'concrete_cracked'], 'rb1', 9, 'stone'); rubble_pile('brick_rubble', ['red_bricks', 'weathered_bricks', 'concrete_raw'], 'rb2', 8, 'stone'); rubble_pile('plaster_debris', ['plaster_white', 'plaster_broken', 'planks_worn'], 'rb3', 4, 'stone')
rubble_pile('small_rocks', ['boulder', 'boulder', 'mossy_rock'], 'rk1', 6, 'gravel', 6); rubble_pile('limestone_rocks', ['limestone', 'mossy_limestone'], 'rk2', 6, 'gravel', 6); rubble_pile('desert_rocks', ['minecraft:block/red_sandstone_top', 'minecraft:block/sandstone_top'], 'rk3', 6, 'gravel', 6)
rubble_pile('splintered_planks', ['planks_worn', 'planks_light', 'planks_dark'], 'rk4', 4, 'wood', 7)

# ---------------------------------------------------------------- natural ground
T('loam', mt.soil('4f3a28', 'loam', roots=True)); T('dirt_dry', mt.cracked_mud('9a8262', 'drt')); T('peat', mt.soil('33291f', 'peat', 30, roots=True))
T('mud_cracked', mt.cracked_mud('8a7660', 'mud')); T('silt', mt.sand('8d8268', 'silt', 0.4)); T('river_gravel', mt.pebbles(['8b8f92', '6d747a', 'b3aa98', '7a5f50'], 'riv', 30))
T('scree', mt.pebbles(['8a8a86', '777873', '9a9890'], 'scr', 16, '4f4d48')); T('limestone_scree', mt.pebbles(['c9c0a6', 'b5ac92', 'd8d0b8'], 'lscr', 16, '7a725e'))
_l = lambda n, cols, base, **k: T(n, (lambda b, o: (setattr(b, 'rgb', np.where(o.a[..., None] > 0, o.rgb, b.rgb)), setattr(b, 'h', b.h + o.a * 0.35), b)[2])(mt.soil(base, f'{n}b', roots=True), fl.litter(f'{n}l', cols, **k)))
_l('forest_floor', ['8a5a32', 'a06c3c', '6f4a2a', '7a6a3a'], '4a3826', count=34, twigs=4); _l('autumn_floor', ['b8481f', 'd97a2a', '9a3018', 'e0a442'], '55382a', count=38, shape='maple', leaf=4, twigs=2)
_l('needle_floor', ['8a5a34', 'a06a3c', '6f4526'], '4c3626', count=0, twigs=3, needles=150); _l('jungle_floor', ['5a5a2a', '6f5a30', '4a6a30'], '3a2e20', count=26, leaf=6, width=2.2, twigs=4)
_l('golden_floor', ['d8b83a', 'c9a02e', 'e8d060', '9a7a2a'], '54422a', count=36, shape='heart', leaf=3, twigs=2); _l('blossom_floor', ['f0b8cc', 'f8d8e2', 'e59ab4'], '5a4632', count=40, leaf=2.2, width=1.2, twigs=1)
T('mossy_ground', mt.moss(mt.soil('5a4632', 'mgr'), 'mgr', 0.86, '55762f')); T('steppe_ground', (lambda t: t)(mt.soil('a08a54', 'stp', 40, spread=0.34, bits=('c9b274', '7a6a3a', 'd8c488'))))
T('tundra_ground', mt.moss(mt.lichen(mt.soil('6f6a56', 'tun', 30), 'tun', amount=0.7), 'tun', 0.4, '7a7a4a')); T('trodden_path', mt.soil('8a6d4c', 'trp', 18, stones=6, spread=0.28)); T('wheel_rut', mt.soil('6b523a', 'rut', 14, stones=3, spread=0.25)); T('gravel_path', mt.pebbles(['a89f8e', '958c7c', 'b8ae9c'], 'gph', 64, '7d7364'))
def side(top, base='minecraft:block/dirt'):
    b = mt.soil('7a583b', 'vdirt', stones=3); a = TEX[top]; y, x = np.mgrid[0:N, 0:N]
    lip = 6 + (fbm(8, 8, f'{top}lip', 2)[0] * 6); m = y < lip[None, :]; t = b.copy(); t.rgb = np.where(m[..., None], a.rgb, b.rgb); t.h = np.where(m, a.h + 0.4, b.h); return T(f'{top}_side', t)
for n in 'forest_floor autumn_floor needle_floor jungle_floor golden_floor blossom_floor mossy_ground steppe_ground tundra_ground'.split():
    top_cube(n, 'soil', 'nature', n, side(n), 'minecraft:block/dirt', tags=['dirt'], drop=['minecraft:dirt'], kind='soil')
for n in 'loam peat dirt_dry mud_cracked'.split(): cube(n, 'soil', 'nature', spin=True, tags=['dirt']); CAT[-1]['kind'] = 'soil'
for n in 'silt river_gravel scree limestone_scree'.split(): cube(n, 'gravel', 'nature', spin=True)
for n in ('trodden_path', 'wheel_rut', 'gravel_path'):
    m = Model(n).box(0, 0, 0, 16, 15 if n != 'wheel_rut' else 14, 16, {'u': n, '*': 'minecraft:block/dirt'}); random_state(n, [model(n, m)], True); item(n); add(n, 'path', 'soil', 'nature', shape=[[0, 0, 0, 16, 15 if n != 'wheel_rut' else 14, 16]], tags=[], drop=['minecraft:dirt'])

# ---------------------------------------------------------------- foliage
G, DP, OL, DR, RU = fl.GREEN, fl.DEEP, fl.OLIVE, fl.DRY, fl.RUSSET
T('beech_leaves', fl.foliage('beechl', fl.GREY, 175, 4.4, 1.7)); T('willow_leaves', fl.foliage('willl', ['3f5524', '587034', '748f46', '93ad5e', 'b0c67c'], 170, 5.4, 0.9, 'lance', droop=0.6)); T('olive_leaves', fl.foliage('olil', ['4a5438', '66724e', '86946a', 'a6b28a', 'c4cdac'], 190, 3.6, 0.9, 'lance'))
T('pine_needles', fl.foliage('pinl', ['1f3a2a', '2c5038', '406a48', '5b875c', '7da376'], 100, 7, 1, 'needle')); T('kapok_leaves', fl.foliage('kapl', fl.GREY, 120, 6.4, 2.3)); T('larch_needles', fl.foliage('larl', ['8a6418', 'b3872a', 'd3a93c', 'e8c65a', 'f5de8a'], 105, 6, 1, 'needle'))
T('red_maple_leaves', fl.foliage('mapr', ['5a1614', '7f2018', 'a5301f', 'c94a2a', 'e4703a'], 120, 5.4, 2, 'maple')); T('orange_maple_leaves', fl.foliage('mapo', ['7a3412', 'a34c18', 'c96a22', 'e48c34', 'f4b258'], 120, 5.4, 2, 'maple')); T('gold_maple_leaves', fl.foliage('mapg', ['86601a', 'ad8422', 'd0a930', 'e6c64e', 'f4e084'], 120, 5.4, 2, 'maple'))
T('aspen_leaves', fl.foliage('aspl', ['6d7a26', '8f9c34', 'b2b844', 'd0cd5c', 'e6e288'], 190, 3.4, 1.6, 'heart')); T('golden_aspen_leaves', fl.foliage('aspg', ['8a6c14', 'b39222', 'd6b634', 'ecd256', 'f8ea94'], 190, 3.4, 1.6, 'heart'))
T('cypress_foliage', fl.foliage('cypf', ['1c3326', '294a35', '3b6245', '537c58', '709670'], 200, 3.4, 0.8, 'lance')); T('blossom_leaves', fl.foliage('blsm', ['b06a88', 'cf88a6', 'e8a8c0', 'f6cad8', 'fdeef3'], 190, 3.2, 1.5))
T('mangle_leaves', fl.foliage('baldc', ['3a4a24', '52662f', '6d8240', '8a9c56', 'a8b672'], 150, 5, 1, 'needle', droop=0.5))
leaves('beech_leaves', 'beech_leaves', 'foliage', constant=0x6FA04A)
for n in 'willow_leaves olive_leaves pine_needles larch_needles red_maple_leaves orange_maple_leaves gold_maple_leaves aspen_leaves golden_aspen_leaves cypress_foliage blossom_leaves mangle_leaves'.split(): leaves(n, n)
SPECIAL_NAMES['mangle_leaves'] = 'Bald Cypress Leaves'; LANG[f'block.{MOD}.mangle_leaves'] = 'Bald Cypress Leaves'
leaves('kapok_leaves', 'kapok_leaves', 'foliage', constant=0x3F9A35)
T('palm_frond', fl.frond('fr'))
def frond_model(seed, n=1):
    m = Model('palm_frond', ao=False); m.ground('palm_frond', 8, 0, 0, 16, 16, both=True); return m
_m = Model('palm_frond', ao=False)
for k in range(2): _m.ground('palm_frond', 9 - k * 2, -1, 0, 17, 16, both=True, rot=((8, 8, 8), 14 - k * 26, k * 40 - 20, -12 + k * 16))
model('palm_fronds', _m); _m2 = Model('palm_frond', ao=False)
_m2.ground('palm_frond', 8, 0, 0, 20, 16, both=True, rot=((0, 8, 8), 0, 0, -34)); _r = model('palm_frond_tip', _m2)
state('palm_fronds', {'variants': {'': rot_ref(f'{MOD}:block/palm_fronds')}}); flat_item('palm_fronds', 'palm_frond'); add('palm_fronds', 'leaves', 'leaves', 'nature', layer='cutout', tags=['leaves'], sway='leaves', open=True)
facing_state('palm_frond_tip', {'e': _r}['e']); state('palm_frond_tip', {'variants': {f'facing={f}': rot_ref(_r, (y + 270) % 360) for f, y in FACINGS.items()}}); flat_item('palm_frond_tip', 'palm_frond'); add('palm_frond_tip', 'frond', 'plant', 'nature', layer='cutout', sway='leaves', shape=[[0, 2, 0, 16, 10, 16]], drop='shears')
T('palm_bark', mt.bark('9a8362', 'palmb', 'ringed')); T('palm_top', mt.log_end('b89a6a', '8a7350', 'palmt')); column_block('palm_trunk', 'palm_bark', 4.2, 'wood', 'nature', 'palm_top'); tag('minecraft:logs_that_burn', 'palm_trunk')
def hang(id, cols, top=True, tint=None, **k):
    T(id, fl.strands(id, cols, **k)); T(f'{id}_long', fl.strands(f'{id}g', cols, **{**k, 'lo': 32, 'hi': 33}))
    v = {}
    for tip, tx in (('true', id), ('false', f'{id}_long')):
        m = [model(f'{id}_{"tip" if tip == "true" else "mid"}{i or ""}', cross(tx, 17, 16, None)) for i in range(1)]; v[f'tip={tip}'] = [rot_ref(q, y) for q in m for y in (0, 90)]
    state(id, {'variants': v}); flat_item(id, id); add(id, 'hanging', 'plant', 'nature', layer='cutout', sway='hanging', shape=[[2, 0, 2, 14, 16, 14]], drop='shears')
hang('willow_strands', ['4a6228', '65803a', '84a04e', 'a4bd6a', 'bed288']); hang('hanging_moss', ['59664a', '74825e', '90a077', 'adbb93'], count=15, leaf=1, lo=10, hi=31); hang('wisteria', ['6a4a8a', '8a68b0', 'a88acc', 'c8b0e4', 'e0d2f2'], count=12, leaf=2, lo=16, hi=31); hang('lianas', ['3f5a2a', '557a38', '6f964a', '8cb060'], count=6, leaf=3, lo=20, hi=32)

# ---------------------------------------------------------------- ground cover and flowers
for i in range(4): T(f'grass_{"abcd"[i]}', fl.grass_tuft(f'gr{i}', 27, 7 + i, 20 + i)); T(f'dry_grass_{"abcd"[i]}', fl.grass_tuft(f'dg{i}', 24, 8, 24, DR, seedheads=0.25)); T(f'fescue_{"abcd"[i]}', fl.grass_tuft(f'fs{i}', 30, 4, 12))
T('meadow_low', fl.reeds('mlow', fl.GREY, 15, top=False)); T('meadow_high', fl.grass_tuft('mhigh', 24, 10, 29, seedheads=0.7)); T('dry_low', fl.reeds('dlow', DR, 14, top=False)); T('dry_high', fl.grass_tuft('dhigh', 22, 10, 30, DR, seedheads=0.8, headcol='e0c98a'))
T('sedge_a', fl.grass_tuft('sdg', 30, 10, 29, OL, spread=1.4)); T('reed_low', fl.reeds('rl', OL, 11, top=False)); T('reed_high', fl.reeds('rh', OL, 11, 20, 31, plume=0.55)); T('cattail_low', fl.reeds('cl', G, 9, top=False)); T('cattail_high', fl.reeds('ch', G, 9, 18, 30, cattail=0.6))
_gi = 0x7DB04E
plant('meadow_grass', ['grass_a', 'grass_b', 'grass_c'], planes=3, h=16, tint='grass', item_tint=_gi, variants=5, drop='shears', replaceable=True); plant('fescue', ['fescue_a', 'fescue_b', 'fescue_c'], planes=3, h=12, tint='grass', item_tint=_gi, variants=5, drop='shears', replaceable=True, shape=[[2, 0, 2, 14, 6, 14]])
plant('dry_grass', ['dry_grass_a', 'dry_grass_b', 'dry_grass_c'], planes=3, h=16, variants=5, drop='shears', replaceable=True, soil='any'); plant('sedge', ['sedge_a'], planes=3, h=17, variants=3, drop='shears', replaceable=True, tilt=(10, 26))
tall_plant('tall_meadow_grass', 'meadow_low', 'meadow_high', 'grass', planes=3, item_tint=_gi, drop='shears', replaceable=True); tall_plant('tall_dry_grass', 'dry_low', 'dry_high', planes=3, drop='shears', replaceable=True, soil='any')
tall_plant('common_reed', 'reed_low', 'reed_high', kind='reed', planes=3, soil='wet'); tall_plant('cattail', 'cattail_low', 'cattail_high', kind='reed', planes=3, soil='wet')
T('wood_fern', fl.fern('wfern', 8, G, 15)); T('bracken', fl.fern('brk', 6, OL, 19, 0.6)); T('bracken_russet', fl.fern('brkr', 6, RU, 18, 0.7)); T('sword_fern', fl.fern('swf', 9, DP, 17, 0.8))
plant('wood_fern', ['wood_fern'], planes=3, h=15, w=18, tilt=(12, 28)); plant('bracken', ['bracken'], planes=3, h=18, w=20, tilt=(8, 22)); plant('russet_bracken', ['bracken_russet'], planes=3, h=17, w=20, tilt=(8, 24)); plant('sword_fern', ['sword_fern'], planes=4, h=17, w=20, tilt=(14, 34))
FLOWERS = {
    'daisy': fl.flowers('dais', 'f4f2ea', petals=7, r0=2.6, stems=6, grass=5), 'buttercup': fl.flowers('butt', 'f2cc36', 'c98f1a', 7, r0=2, grass=5), 'harebell': fl.flowers('hare', '7d86d6', None, bell=True, r0=1.3), 'yarrow': fl.flowers('yarr', 'f0ead8', None, 5, cluster=11, r0=0.9),
    'field_poppy': fl.flowers('popp', 'd8402f', '2a2320', 6, petals=4, r0=3, grass=6), 'red_campion': fl.flowers('camp', 'd8608e', 'f0d0dc', 6, r0=2.2), 'primrose': fl.flowers('prim', 'f0e494', 'e0a83a', 6, 5, 10, r0=2.3, foliage=12, leafshape='oval'), 'bluebell': fl.spire('blue', '5a62c4', 5, 20, start=0.45, width=2.2, bells=True),
    'snowdrop': fl.flowers('snow', 'f6f8f4', None, 7, 5, 11, bell=True, r0=1.1), 'edelweiss': fl.flowers('edel', 'eceade', 'd8c060', 5, 5, 10, petals=8, r0=2.6, leafcols=OL), 'alpine_gentian': fl.flowers('gent', '2f4fc4', 'e8ecff', 6, 4, 9, r0=2.4), 'black_eyed_susan': fl.flowers('bes', 'eeb02c', '3a2616', 5, 11, 22, petals=9, r0=3),
    'wild_orchid': fl.spire('orch', 'c86ac0', 3, 19, start=0.5, width=2.0, tip='ecc0e6'), 'desert_marigold': fl.flowers('dmar', 'f0c028', 'b07a18', 6, 7, 15, petals=8, r0=2.6, leafcols=OL), 'red_clover': fl.flowers('rclo', 'c8709a', None, 7, 5, 12, cluster=8, r0=1.0, foliage=12, leafshape='heart'), 'marsh_marigold': fl.flowers('mmar', 'f4cc20', 'd89a10', 6, 6, 13, r0=2.8, foliage=12, leafshape='heart'),
    'lavender': fl.spire('lav', '8a78c8', 8, 20, OL, 0.6, 1.0), 'heather': fl.spire('hea', 'b06a9e', 10, 17, DP, 0.32, 1.1), 'white_heather': fl.spire('whea', 'e0d4dc', 10, 15, DP, 0.36, 1.1), 'geranium': fl.flowers('gera', ['d84a4a', 'e06a86', 'f0eae0'], 'f0d890', 6, 10, 20, r0=2.6, foliage=16, leafshape='heart', cluster=3)}
for n, t in FLOWERS.items():
    T(n, t)
    if n != 'geranium': plant(n, [n], planes=3 if n not in ('heather', 'white_heather') else 4, h=15, soil='any' if 'desert' in n else 'soil', tags=['small_flowers'])
for n, c, tip in (('lupine', '6a5ac0', 'c9b4ea'), ('foxglove', 'c85a9a', 'e8b4d0'), ('fireweed', 'd05a9a', 'e890bc'), ('delphinium', '4a6ad0', 'a0b8f0')):
    s = fl.spire(n, c, 4, 30, G, 0.0, 2.6, tip, bells=n == 'foxglove'); T(f'{n}_high', s); T(f'{n}_low', fl.spire(f'{n}l', c, 4, 34, G, 0.98, 1, foliage=16)); tall_plant(n, f'{n}_low', f'{n}_high', planes=2)
T('giant_hogweed_high', fl.flowers('hog', 'eeeade', None, 3, 12, 22, cluster=26, r0=0.9, foliage=0)); T('giant_hogweed_low', fl.big_leaf('hogl', G)); tall_plant('giant_hogweed', 'giant_hogweed_low', 'giant_hogweed_high', planes=2)
SHRUBS = {'hazel_bush': (fl.shrub('haz', G, 90), None), 'juniper_shrub': (fl.shrub('jun', DP, 130, 3, 0.7, 'lance', berries=('4a5a8a', 9, 1.0)), None), 'gorse': (fl.shrub('gor', DP, 100, 2.4, 0.8, 'lance', bloom=('f0c22c', 30, 1.3)), None), 'bramble': (fl.shrub('bram', G, 85, berries=('3a1a34', 12, 1.2)), None),
          'wild_rose': (fl.shrub('wros', DP, 88, bloom=('e88aa8', 10, 2.3)), None), 'sagebrush': (fl.shrub('sag', ['5a6450', '747f68', '919b84', 'aeb6a2', 'c8cebe'], 120, 2.6, 0.8, 'lance'), None), 'hydrangea': (fl.shrub('hyd', DP, 80, bloom=('8aa0dc', 26, 1.6)), None), 'boxwood': (fl.shrub('box', DP, 160, 2.0, 1.1), None), 'autumn_shrub': (fl.shrub('aut', RU, 95), None), 'dry_shrub': (fl.shrub('drs', DR, 46, 2.4, 0.7, 'lance', stem='7a6248'), None)}
for n, (t, _) in SHRUBS.items():
    T(n, t); plant(n, [n], planes=4, h=17, w=18, tilt=(4, 16), scatter=3, soil='any' if n in ('sagebrush', 'dry_shrub', 'juniper_shrub', 'gorse') else 'soil', kind='shrub', shape=[[2, 0, 2, 14, 13, 14]])
T('monstera', fl.big_leaf('mon')); T('banana', fl.big_leaf('ban', G, 'banana')); T('agave', fl.big_leaf('aga', ['4a6a60', '64877a', '82a394', 'a3c0ae'], 'agave')); T('yucca', fl.big_leaf('yuc', OL, 'yucca')); T('heliconia', fl.spire('helc', 'd8482a', 3, 26, DP, 0.5, 2.6, 'f0b030', foliage=14))
plant('monstera', ['monstera'], planes=4, h=20, w=22, tilt=(12, 30)); plant('banana_plant', ['banana'], planes=3, h=28, w=26, tilt=(6, 20)); plant('agave', ['agave'], planes=4, h=15, w=18, tilt=(14, 36), soil='any'); plant('yucca', ['yucca'], planes=3, h=20, w=20, tilt=(4, 14), soil='any'); plant('heliconia', ['heliconia'], planes=3, h=20, w=18)
for n, a in (('fly_agaric', dict(cap='c23a2a', spots='f3ead8', size=5)), ('bolete', dict(cap='8a5a34', stem='d9c7a2', size=5, count=2)), ('chanterelle', dict(cap='e0a03a', stem='d8a850', count=6, size=2.6, tall=4)), ('ink_cap', dict(cap='b8ac98', count=6, size=2.0, flat=1.5, tall=9)), ('glowcap', dict(cap='5ad0c0', stem='b8e8dc', count=4, size=3))):
    T(n, fl.mushroom(n, **a)); plant(n, [n], planes=2, h=14, w=14, tilt=(0, 4), light=6 if n == 'glowcap' else 0, soil='any', shape=[[3, 0, 3, 13, 6, 13]], sway=None)
# Desert plants with volume.
T('cactus_skin', fl.cactus_skin('6f8f58', 'csk')); T('prickly_pad', fl.cactus_skin('7f9f62', 'ppd', 3))
_m = Model('cactus_skin').box(3.4, 0, 3.4, 12.6, 10, 12.6, 'cactus_skin').box(4.6, 10, 4.6, 11.4, 12.4, 11.4, 'cactus_skin').box(6, 12.4, 6, 10, 13.6, 10, 'geranium'); random_state('barrel_cactus', [model('barrel_cactus', _m)], True); item('barrel_cactus'); add('barrel_cactus', 'plant', 'plant', 'nature', soil='any', shape=_m.shape(), prickly=True, layer='cutout')
_m = Model('prickly_pad'); [_m.box(*b[:6], 'prickly_pad', rot=b[6]) for b in ((5, 0, 7, 11, 8, 9, ((8, 0, 8), 0, 20, 4)), (2, 6, 7, 7.4, 13, 8.8, ((6, 6, 8), 0, 34, 22)), (8.6, 6.4, 7.2, 14, 14, 9, ((10, 6, 8), 0, -14, -20)), (6, 7.4, 8, 10.4, 15, 9.6, ((8, 7, 9), 10, 60, 0)))]
random_state('prickly_pear', [model('prickly_pear', _m)], True); item('prickly_pear'); add('prickly_pear', 'plant', 'plant', 'nature', soil='any', shape=[[3, 0, 3, 13, 13, 13]], prickly=True)
_m = Model('cactus_skin').box(4.4, 0, 4.4, 11.6, 16, 11.6, 'cactus_skin'); a = model('saguaro', _m); _m = Model('cactus_skin').box(4.4, 0, 4.4, 11.6, 13, 11.6, 'cactus_skin').box(5.6, 13, 5.6, 10.4, 15, 10.4, 'cactus_skin'); c = model('saguaro_tip', _m); _m = Model('cactus_skin').box(4.4, 0, 4.4, 11.6, 16, 11.6, 'cactus_skin').box(5.4, 4, -1, 10.6, 9.2, 4.4, 'cactus_skin', shape=False).box(5.4, 4, -6, 10.6, 18, -1, 'cactus_skin', shape=False); b = model('saguaro_arm', _m)
state('saguaro', {'variants': {'tip=true': rot_ref(c), 'tip=false': rot_ref(a)}}); item('saguaro', c); add('saguaro', 'cactus', 'plant', 'nature', shape=[[4.4, 0, 4.4, 11.6, 16, 11.6]], prickly=True)
facing_state('saguaro_arm', b); item('saguaro_arm'); add('saguaro_arm', 'prop', 'plant', 'nature', shape=[[4.4, 0, 4.4, 11.6, 16, 11.6]])

# ---------------------------------------------------------------- litter, debris, climbers
LIT = {'leaf_litter_brown': (['b5652c', 'c98a3a', '8f4a24', 'a87838'], {}), 'leaf_litter_red': (['b8401f', 'd9702a', '8f2a1a', 'e0a040'], dict(shape='maple')), 'leaf_litter_gold': (['e0c040', 'c9a02e', 'f0dc70'], dict(shape='heart', leaf=3)), 'leaf_litter_green': (['5f7a34', '7a8a40', '8a7a3a'], {}), 'fallen_petals': (['f0b8cc', 'f8d8e2', 'e59ab4'], dict(leaf=2.2, width=1.1, count=26, twigs=0))}
def curl(tx):
    def f(m, i):
        r = rng(f'{tx}{i}')
        for k in range(3): x, z = r.uniform(1, 11), r.uniform(1, 11); m.plane(x, 0, x + 4, 3, tx, z=z, rot=((x + 2, 0, z), r.uniform(-70, 70), r.uniform(0, 180), 0), uv=(4 + k * 3, 4, 8 + k * 3, 7))
    return f
for n, (c, k) in LIT.items():
    tx = [T(f'{n}_{i}', fl.litter(f'{n}{i}', c, **{'count': 17, **k})) for i in range(3)]; ground(n, tx, extra=curl(tx[0]), replaceable=True)
tx = [T(f'pine_needle_litter_{i}', fl.litter(f'pnl{i}', ['8a5a30', 'a87440', '6f4626'], 0, needles=75)) for i in range(2)]; ground('pine_needle_litter', tx, replaceable=True)
tx = [T(f'twigs_{i}', fl.litter(f'tw{i}', ['7a5a3a'], 1, twigs=9)) for i in range(3)]; ground('twigs', tx, mat='wood', replaceable=True)
tx = [T(f'clover_{i}', fl.patch(f'clv{i}', G, 0.72, 90, 2.0, ('f1eef0', 4, 1.4), 'clover')) for i in range(3)]; ground('clover_patch', tx, y=1.6, replaceable=True, extra=lambda m, i: m.ground(f'clover_{i}', 0.4))
tx = [T(f'moss_patch_{i}', fl.patch(f'mpt{i}', ['3f5a28', '587a34', '749644', '93b35c'], 0.78, 190, 1.6)) for i in range(2)]; ground('moss_patch', tx, replaceable=True, extra=lambda m, i: m.ground(f'moss_patch_{i}', 1.0, 2, 2, 14, 14))
tx = [T(f'ground_ivy_{i}', fl.patch(f'giv{i}', DP, 0.75, 80, 3.0)) for i in range(2)]; ground('ground_ivy', tx, y=1.2, replaceable=True, extra=lambda m, i: m.ground(f'ground_ivy_{i}', 0.3))
tx = [T('duckweed', fl.patch('dkw', ['5a7a24', '76983a', '94b450', 'b0cc6c'], 0.8, 240, 1.1))]; ground('duckweed', tx, on='water')
_u = Tex(); _u.a[:] = 0; _r = rng('peb')
def pebble_model(id, texs, seed):
    refs = []
    for v in range(4):
        r = rng(f'{seed}{v}'); m = Model(texs[0])
        for k in range(r.integers(4, 8)):
            s = r.uniform(1, 2.8); x, z = r.uniform(1, 13), r.uniform(1, 13); m.box(x, 0, z, x + s, s * 0.55, z + s * r.uniform(0.7, 1.2), texs[k % len(texs)], skip='d', rot=((x + 1, 0, z + 1), 0, r.uniform(0, 90), 0))
        refs.append(model(id if v == 0 else f'{id}_v{v}', m))
    random_state(id, refs, True); item(id); add(id, 'flat', 'gravel', 'nature', shape=[[1, 0, 1, 15, 1.5, 15]], replaceable=True)
pebble_model('pebbles', ['boulder', 'granite_ashlar'], 'pb1'); pebble_model('pale_pebbles', ['limestone', 'plaster_cream'], 'pb2'); pebble_model('seashells', ['plaster_rose', 'plaster_cream', 'enamel'], 'pb3')
def boulder_model(id, tex, moss_tex):
    refs = []
    for v in range(3):
        r = rng(f'{id}{v}'); m = Model(tex)
        m.box(1, -1, 2, 14.4, 8.6, 14, tex, skip='d', rot=((8, 0, 8), r.uniform(-8, 8), r.uniform(0, 60), r.uniform(-8, 8))); m.box(3.4, 6, 3.6, 12, 12, 12, moss_tex, skip='d', rot=((8, 6, 8), r.uniform(-14, 14), r.uniform(0, 80), r.uniform(-14, 14))); m.box(-1, -1, 7, 6, 4.4, 14.6, tex, skip='d', rot=((3, 0, 10), 6, r.uniform(0, 80), 10)); refs.append(model(id if v == 0 else f'{id}_v{v}', m))
    random_state(id, refs, True); item(id); add(id, 'plain', 'stone', 'nature', shape=[[1, 0, 1, 15, 11, 15]])
boulder_model('boulder', 'boulder', 'mossy_rock'); boulder_model('limestone_boulder', 'limestone', 'mossy_limestone'); boulder_model('sandstone_boulder', 'minecraft:block/sandstone_top', 'minecraft:block/sandstone_top')
_r = rng('fb'); refs = []
for v in range(3):
    m = Model('bark_dark'); m.box(0, 0.2, 7, 16, 2.6, 9.4, 'bark_dark', rot=((8, 0, 8), 0, _r.uniform(0, 60), 0)); m.box(5, 0.6, 1, 6.6, 2.2, 8, 'bark_dark', rot=((6, 0, 8), _r.uniform(-12, 0), _r.uniform(-30, 60), 0)); m.box(10, 0.6, 8, 11.2, 1.8, 14, 'bark_dark', rot=((10, 0, 8), 0, _r.uniform(-30, 30), 0)); refs.append(model('fallen_branch' if v == 0 else f'fallen_branch_v{v}', m))
random_state('fallen_branch', refs, True); item('fallen_branch'); add('fallen_branch', 'flat', 'wood', 'nature', shape=[[1, 0, 1, 15, 2.6, 15]], replaceable=True)
refs = []
for v in range(3):
    m = Model('bark_dark')
    for k in range(4): a = _r.uniform(0, 180); m.box(0, -1.6, 7 - k * 0.2, 16, _r.uniform(1.0, 3.2), 9, 'bark_dark', skip='d', rot=((8, 0, 8), 0, a, _r.uniform(-7, 7)))
    refs.append(model('surface_roots' if v == 0 else f'surface_roots_v{v}', m))
random_state('surface_roots', refs, True); item('surface_roots'); add('surface_roots', 'flat', 'wood', 'nature', shape=[[0, 0, 0, 16, 2.6, 16]])
T('shelf_top', mt.log_end('d8b080', 'a86a3a', 'shf')); _m = Model('shelf_top'); [_m.box(*b, 'shelf_top') for b in ((2, 10, 11, 9, 11.4, 16), (7, 6, 12, 14, 7.4, 16), (3, 2, 12.4, 8, 3.2, 16))]; facing_state('shelf_fungus', model('shelf_fungus', _m)); item('shelf_fungus'); add('shelf_fungus', 'wall', 'plant', 'nature', shape=_m.shape(), layer='cutout')
def climber(id, make):
    """Three drawings from dense to straggling, mixed by position, so that a covered wall shows no grid."""
    walls = []
    for k, cover in enumerate((0.66, 0.54, 0.40)):
        tx = id if k == 0 else f'{id}_{k}'
        T(tx, make(f'{id}{k}', cover))
        m = Model(id, ao=True); m.plane(0, 0, 16, 16, tx, z=0.7, tint=None, shade=True); m.plane(0, 0, 16, 16, tx, z=2.0 + 0.3 * k, rot=((8, 8, 2), 5 - 4 * k, 0, 4 - 3 * k), shade=True)
        walls.append(model(tx, m))
    u = Model(id, ao=False); u.ground(id, 15.3, both=True); b = model(f'{id}_ceiling', u)
    parts = [{'when': {f: 'true'}, 'apply': [{**rot_ref(a, y), 'weight': w} for a, w in zip(walls, (4, 3, 2))]} for f, y in FACINGS.items()] + [{'when': {'up': 'true'}, 'apply': rot_ref(b)}]; state(id, {'multipart': parts}); flat_item(id, id); add(id, 'vine', 'plant', 'nature', layer='cutout', sway='vine', tags=['climbable'], drop='shears')
climber('ivy', lambda s, c: fl.ivy(s, ['18301c', '234628', '315a33', '447244', '5e8b54'], c, 3.0))
climber('autumn_creeper', lambda s, c: fl.ivy(s, ['4a1713', '732419', '993a25', 'bb5c35', 'd48a54'], c))
climber('climbing_rose', lambda s, c: fl.ivy(s, ['2a421c', '395a26', '4c7030', '63873d', '7f9f50'], c, bloom=('d8627e', 8, 2.0)))
T('cobweb_corner', (lambda t: t)(Tex())); _t = TEX['cobweb_corner']; _t.a[:] = 0; _t.rgb[:] = hexrgb('e2e2de'); _y, _x = np.mgrid[0:N, 0:N]; _d = np.hypot(_x, _y); _an = np.arctan2(_y, _x + 0.01); _t.a[((np.abs((_an * 180 / np.pi) % 18) < 60 / np.maximum(_d, 2)) | (np.abs((_d + 2 * np.sin(_an * 10)) % 6) < 0.8)) & (_d < 29)] = 1
_m = Model('cobweb_corner', ao=False); _m.plane(0, 0, 16, 16, 'cobweb_corner', z=8, rot=((8, 8, 8), 0, 45, 0)); facing_state('corner_web', model('corner_web', _m)); flat_item('corner_web', 'cobweb_corner'); add('corner_web', 'ghost', 'cloth', M_, layer='cutout', shape=[[2, 4, 2, 14, 16, 14]])
# Rain puddles: shallow translucent film.
_t = mt.flat('5a7486', 'pud', 0.02, 0, 0.12); _t.a = np.where(np.hypot(_x - 15.5, _y - 15.5) + 9 * (fbm(4, 4, 'pudn', 3) - 0.5) < 13.5, 0.55, 0); T('puddle', _t); T('puddle_full', (lambda t: (setattr(t, 'a', np.full((N, N), 0.55)), t)[1])(_t.copy()))
for i, tx in enumerate(('puddle', 'puddle_full')): _m = Model(tx, ao=False); _m.ground(tx, 0.18); model(f'puddle_{i}', _m)
state('puddle', {'variants': {'full=false': [rot_ref(f'{MOD}:block/puddle_0', y) for y in (0, 90, 180, 270)], 'full=true': rot_ref(f'{MOD}:block/puddle_1')}}); flat_item('puddle', 'puddle'); add('puddle', 'puddle', 'plant', 'nature', layer='translucent', shape=[[0, 0, 0, 16, 0.4, 16]], drop=False)
for w, tree in (('beech', 'beech'), ('maple', 'maple'), ('pine', 'pine'), ('willow', 'willow'), ('olive', 'olive'), ('kapok', 'kapok'), ('aspen', 'aspen'), ('cypress', 'cypress'), ('palm', 'palm')):
    c = {'maple': RU, 'pine': DP, 'cypress': DP, 'olive': OL}.get(w, G); T(f'{w}_sapling', fl.shrub(f'{w}sap', c, 34, 3.4 if w not in ('pine', 'cypress') else 2.6, 1.5 if w not in ('pine', 'cypress', 'olive') else 0.8, 'oval' if w not in ('pine', 'cypress', 'olive') else 'lance', round_=0.7)); parent_model(f'{w}_sapling', 'cross', cross=f'{w}_sapling'); state(f'{w}_sapling', {'variants': {'': rot_ref(f'{MOD}:block/{w}_sapling')}}); flat_item(f'{w}_sapling', f'{w}_sapling'); add(f'{w}_sapling', 'sapling', 'plant', 'nature', layer='cutout', tree=tree, tags=['saplings'], shape=[[2, 0, 2, 14, 12, 14]])

# ---------------------------------------------------------------- objects
CUT_FROM = {'wood': '#minecraft:planks', 'metal': 'minecraft:iron_ingot', 'cloth': '#minecraft:wool', 'ceramic': 'minecraft:terracotta', 'glass': 'minecraft:glass', 'stone': 'minecraft:stone', 'paper': 'minecraft:paper'}
for n, (m, mat, kind, kw) in PROPS.items():
    ref = model(n, m); kw = dict(kw); tg = kw.pop('tags', [])
    if kind in ('lamp', 'wall_lamp', 'ceiling_lamp'):
        off = json.loads(json.dumps(m.json())); off['textures'] = {k: (f'{MOD}:block/lamp_dead' if v.endswith('lamp_glow') or v.endswith('lamp_glass') else v) for k, v in off['textures'].items()}; o = model(f'{n}_off', off)
        facing_state(n, None, extra={'lit=true': ref, 'lit=false': o})
    elif kind == 'run':
        facing_state(n, ref)
    else:
        facing_state(n, ref)
    item(n); trans = any(k in ''.join(m.tex.values()) for k in ('glass_clear', 'tank_glass', 'window_grid', 'window_grime', 'lamp_glass')) and n not in ('street_lantern', 'wall_lantern')
    add(n, {'run': 'prop'}.get(kind, kind), mat, 'objects', shape=m.shape(), layer='translucent' if trans else 'cutout', tags=tg, **kw); cut(CUT_FROM[mat], n)

EXTRA_LANG = {
    f'itemGroup.{MOD}.nature': 'Hearthwild: Nature', f'itemGroup.{MOD}.timber': 'Hearthwild: Timber', f'itemGroup.{MOD}.materials': 'Hearthwild: Materials', f'itemGroup.{MOD}.objects': 'Hearthwild: Objects',
    f'generator.{MOD}.hearthwild': 'Hearthwild', f'container.{MOD}.storage': 'Storage',
    **{f'subtitles.{MOD}.{k}': v for k, v in dict(leaves='Leaves rustle', wind='Wind blows', hollow='Building hums', crickets='Crickets chirp', bird='Bird sings', frog='Frog croaks', creak='Metal groans', drip='Water drips').items()},
    f'resourcePack.{MOD}.materials.name': 'Hearthwild Materials', f'resourcePack.{MOD}.living_world.name': 'Hearthwild Living World',
}
