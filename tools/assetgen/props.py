"""Geometry for furniture, street furniture, machinery and clutter. Units are sixteenths; the front faces north."""
from models import Model

W, D, L = 'planks_worn', 'planks_dark', 'planks_light'
ST, SD, WH = 'steel', 'steel_dark', 'enamel'


def M(*boxes, p=None):
    m = Model(p)
    for b in boxes:
        opts = b[7] if len(b) > 7 else {}
        m.box(*b[:7], **opts)
    return m


def legs(x0, z0, x1, z1, h, t, tex, y=0):
    return [(x0, y, z0, x0 + t, h, z0 + t, tex), (x1 - t, y, z0, x1, h, z0 + t, tex), (x0, y, z1 - t, x0 + t, h, z1, tex), (x1 - t, y, z1 - t, x1, h, z1, tex)]


F = dict


def face(tex, body, up=None):
    return {'n': tex, '*': body, 'u': up or body}


PROPS = {}


def prop(name, m, mat='wood', kind='prop', **kw):
    PROPS[name] = (m, mat, kind, kw)


# ---------------------------------------------------------------- seating and tables
prop('wooden_chair', M((3, 8, 3, 13, 9.5, 13, W), (3, 9.5, 12, 4.5, 20, 13.2, D), (11.5, 9.5, 12, 13, 20, 13.2, D), (4.5, 16, 12.2, 11.5, 18.5, 13, W),
                       (4.5, 12, 12.2, 11.5, 13.6, 13, W), *legs(3, 3, 13, 13.2, 8, 1.4, D)))
prop('toppled_chair', M((3, 0.2, 3, 4.5, 10, 13, W, F(rot=((8, 0, 8), 0, 24, 0))), (4.5, 8, 3, 13, 9.4, 4.4, D, F(rot=((8, 0, 8), 0, 24, 0))),
                        (4.5, 8, 11.6, 13, 9.4, 13, D, F(rot=((8, 0, 8), 0, 24, 0))), (4.5, 0.4, 3, 13, 1.8, 4.4, D, F(rot=((8, 0, 8), 0, 24, 0))),
                        (4.5, 0.4, 11.6, 13, 1.8, 13, D, F(rot=((8, 0, 8), 0, 24, 0))), (-5, 8.4, 3, 3, 9.6, 13, W, F(rot=((8, 0, 8), 0, 24, 0), shape=False))))
prop('armchair', M((1, 3, 2, 15, 8, 15, 'leather'), (1, 8, 12, 15, 17, 15.5, 'leather'), (0.5, 3, 1.5, 3.5, 11.5, 14, 'leather'), (12.5, 3, 1.5, 15.5, 11.5, 14, 'leather'),
                   (3.5, 8, 2.5, 12.5, 9.6, 12, 'cloth_ochre'), *legs(1.5, 2.5, 14.5, 14.5, 3, 1.5, D)), 'cloth')
prop('office_chair', M((3, 8, 3, 13, 10, 13, 'cloth_charcoal'), (3.5, 11.5, 12, 12.5, 21, 13.5, 'cloth_charcoal'), (7.2, 9, 12.4, 8.8, 13, 13.6, SD), (7.2, 2.5, 7.2, 8.8, 8, 8.8, ST),
                       (2, 1, 7.3, 14, 2.4, 8.7, SD), (7.3, 1, 2, 8.7, 2.4, 14, SD), (2.5, 12, 4, 3.5, 13, 11, SD), (12.5, 12, 4, 13.5, 13, 11, SD)), 'metal')
prop('stool', M((4, 9, 4, 12, 10.6, 12, W), *legs(4.4, 4.4, 11.6, 11.6, 9, 1.4, D), (5, 3.4, 7.4, 11, 4.4, 8.6, D)))
prop('school_desk', M((1, 11, 2, 15, 12.2, 12, L), (1.5, 8, 2.5, 14.5, 11, 11.5, {'n': 'steel', 's': None, '*': 'steel'}), *legs(1.5, 2.5, 14.5, 11.5, 8, 1, SD)))
prop('school_chair', M((3.5, 8, 3, 12.5, 9, 12.5, L), (3.5, 13, 12, 12.5, 18, 13, L), (3.5, 9, 12.4, 4.4, 14, 13.2, SD), (11.6, 9, 12.4, 12.5, 14, 13.2, SD), *legs(3.5, 3.4, 12.5, 12.8, 8, 0.9, SD)))
prop('round_table', M((1, 11.5, 1, 15, 13, 15, W), (0, 11.6, 4, 16, 12.9, 12, W), (4, 11.6, 0, 12, 12.9, 16, W), (6.8, 1.5, 6.8, 9.2, 11.5, 9.2, D), (3.5, 0, 6.8, 12.5, 1.5, 9.2, D), (6.8, 0, 3.5, 9.2, 1.5, 12.5, D)))
prop('coffee_table', M((0.5, 5.6, 2.5, 15.5, 7, 13.5, W), (2, 2.4, 4, 14, 3.2, 12, W), *legs(1, 3, 15, 13, 5.6, 1.4, D)))
prop('nightstand', M((2, 1, 3, 14, 12, 15, {'n': 'face_drawers', '*': W}, F(fit='n')), (1.5, 12, 2.5, 14.5, 13, 15.5, D), *legs(2, 3, 14, 15, 1, 1.4, D)), kind='container')
prop('dresser', M((0.5, 1.5, 2, 15.5, 15, 15.5, {'n': 'face_drawers', '*': W}, F(fit='n')), (0, 15, 1.5, 16, 16, 16, D), *legs(0.5, 2, 15.5, 15.5, 1.5, 1.5, D)), kind='container')
prop('wardrobe', M((0.5, 0, 2, 15.5, 16, 16, {'n': 'face_wardrobe_low', '*': W}, F(fit='n'))), kind='container')
prop('wardrobe_top', M((0.5, 0, 2, 15.5, 14.5, 16, {'n': 'face_wardrobe', '*': W}, F(fit='n')), (0, 14.5, 1.4, 16, 16, 16, D)))
prop('bookcase', M((0, 0, 7, 16, 16, 16, {'n': 'face_books', '*': W}, F(fit='n'))), tags=['enchantment_power_provider'])
prop('ransacked_bookcase', M((0, 0, 7, 16, 16, 16, {'n': 'face_books_messy', '*': W}, F(fit='n'))))
prop('grandfather_clock', M((4, 0, 8, 12, 3, 15, D), (4.6, 3, 8.6, 11.4, 21, 15, {'n': 'planks_dark', '*': D}), (4, 21, 8, 12, 30, 15, {'n': 'sign_clock', '*': D}, F(fit='n')), (3.6, 30, 7.6, 12.4, 31.4, 15.4, D),
                            (6, 5, 8.3, 10, 18, 8.6, 'glass_clear'), (7.4, 8, 8.4, 8.6, 11, 8.5, 'brass')))
prop('piano', M((0, 0, 6, 16, 18, 16, D), (0, 8.5, 1, 16, 10.5, 6, {'u': 'face_keys', '*': D}, F(fit='u')), (0.5, 0, 1.6, 2, 8.5, 3.2, D), (14, 0, 1.6, 15.5, 8.5, 3.2, D), (3, 12, 5.4, 13, 17, 6, 'sheet_music')))

# ---------------------------------------------------------------- beds
def bed(head, frame, cover, pillow='mattress'):
    if head:
        return M((0.5, 5, 1, 15.5, 9.5, 16, cover), (2, 9.5, 8, 14, 11.4, 15, pillow), (0, 0, 14.6, 1.4, 15, 16, frame), (14.6, 0, 14.6, 16, 15, 16, frame), (1.4, 10, 15, 14.6, 14, 15.8, frame), (0, 3.4, 0, 1, 5, 15, frame), (15, 3.4, 0, 16, 5, 15, frame))
    return M((0.5, 5, 0.6, 15.5, 9.5, 16, cover), (0, 0, 0, 1.4, 11, 1.4, frame), (14.6, 0, 0, 16, 11, 1.4, frame), (1.4, 6, 0.2, 14.6, 10, 1, frame), (0, 3.4, 1, 1, 5, 16, frame), (15, 3.4, 1, 16, 5, 16, frame))


for n, fr, cv in (('hospital_bed', WH, 'linen'), ('iron_bed', SD, 'blanket_army'), ('quilted_bed', D, 'quilt')):
    prop(f'{n}_head', bed(True, fr, cv), 'cloth')
    prop(f'{n}_foot', bed(False, fr, cv), 'cloth')
prop('bare_mattress', M((0.5, 0, 0, 15.5, 3, 16, 'mattress', F(rot=((8, 0, 8), 0, 3, 0)))), 'cloth')
prop('sleeping_bag', M((2, 0, 0, 14, 2.4, 16, 'blanket_army'), (3, 2.4, 10, 13, 3.6, 15.4, 'linen')), 'cloth')
prop('privacy_curtain', M((0, 0, 7.4, 16, 28, 8.4, 'curtain'), (0, 28, 7.2, 16, 29, 8.6, ST), p='curtain'), 'cloth')
prop('iv_stand', M((7.4, 1, 7.4, 8.6, 27, 8.6, ST), (4, 0, 7.2, 12, 1, 8.8, SD), (7.2, 0, 4, 8.8, 1, 12, SD), (4.6, 26, 7.6, 11.4, 27, 8.4, ST), (4, 19, 7, 6.6, 25.5, 9, 'iv_bag')), 'metal')
prop('medical_trolley', M((2, 11, 3, 14, 12, 13, ST), (2, 4, 3, 14, 5, 13, ST), *legs(2, 3, 14, 13, 14, 0.9, ST), (3.5, 12, 5, 6, 15, 7, 'glass_clear'), (8, 12, 6, 12.5, 13, 11, WH), (3, 5, 4, 8, 7.6, 9, 'linen')), 'metal')
prop('operating_table', M((1, 10, 0, 15, 12.6, 16, 'cloth_teal'), (5, 2, 4, 11, 10, 12, ST), (3, 0, 2, 13, 2, 14, SD), (0, 10.4, 2, 1, 11.4, 14, ST), (15, 10.4, 2, 16, 11.4, 14, ST)), 'metal')
prop('wheelchair', M((3.5, 7, 4, 12.5, 8.4, 13, 'cloth_charcoal'), (3.5, 8.4, 12, 12.5, 18, 13, 'cloth_charcoal'), (2, 0, 6, 3, 10, 15, 'wheel', F(fit='ew')), (13, 0, 6, 14, 10, 15, 'wheel', F(fit='ew')),
                     (3, 0, 2, 4, 3, 5, SD), (12, 0, 2, 13, 3, 5, SD), (2.4, 11.4, 5, 3.4, 12.4, 13, SD), (12.6, 11.4, 5, 13.6, 12.4, 13, SD), (3, 16.6, 12.6, 4, 17.6, 16, SD), (12, 16.6, 12.6, 13, 17.6, 16, SD)), 'metal')
prop('surgical_lamp', M((7.2, 9, 7.2, 8.8, 16, 8.8, ST), (2, 5, 2, 14, 9, 14, {'d': 'lamp_glow', '*': WH}, F(light=0))), 'metal', 'lamp', light=13)

# ---------------------------------------------------------------- kitchen and bath
prop('refrigerator', M((0.5, 0, 1.5, 15.5, 16, 16, {'n': 'fridge_low', '*': WH}, F(fit='n'))), 'metal', 'container')
prop('refrigerator_top', M((0.5, 0, 1.5, 15.5, 13, 16, {'n': 'face_fridge', '*': WH}, F(fit='n'))), 'metal')
prop('cooker', M((0, 0, 1, 16, 15, 16, {'n': 'face_stove', '*': WH, 'u': 'face_hob'}, F(fit='nu')), (0, 15, 14.6, 16, 19, 16, WH)), 'metal')
prop('washing_machine', M((0.5, 0, 1, 15.5, 15.5, 16, {'n': 'face_washer', '*': WH}, F(fit='n'))), 'metal')
prop('toilet', M((4, 0, 5, 12, 6, 14, 'porcelain'), (3, 6, 2, 13, 8.4, 12.5, 'porcelain'), (2.6, 8.4, 1.6, 13.4, 9.4, 12.5, WH), (2.5, 6, 12.4, 13.5, 17, 16, 'porcelain'), (2, 17, 12, 14, 18, 16, WH), (7, 18, 13.4, 9, 18.5, 14.8, ST)), 'ceramic')
prop('washbasin', M((2, 10, 3, 14, 11, 16, 'porcelain'), (1.5, 11, 2.5, 3.5, 14, 16, 'porcelain'), (12.5, 11, 2.5, 14.5, 14, 16, 'porcelain'), (3.5, 11, 2.5, 12.5, 14, 4.5, 'porcelain'), (3.5, 11, 13, 12.5, 14, 16, 'porcelain'),
                    (6, 0, 8, 10, 10, 14, 'porcelain'), (7.4, 14, 12.6, 8.6, 17, 13.8, ST), (7.4, 16, 9.6, 8.6, 17, 13, ST)), 'ceramic')
prop('bathtub_head', M((1, 1.5, 0, 15, 3, 15, 'porcelain'), (0, 3, 0, 2, 11, 16, 'porcelain'), (14, 3, 0, 16, 11, 16, 'porcelain'), (2, 3, 14, 14, 11, 16, 'porcelain'), (7, 11, 14.4, 9, 15, 15.6, ST), (7, 13.6, 11.6, 9, 15, 14.4, ST)), 'ceramic')
prop('bathtub_foot', M((1, 1.5, 1, 15, 3, 16, 'porcelain'), (0, 3, 0, 2, 11, 16, 'porcelain'), (14, 3, 0, 16, 11, 16, 'porcelain'), (2, 3, 0, 14, 11, 2, 'porcelain')), 'ceramic')
prop('shower', M((0, 0, 0, 16, 1.4, 16, 'porcelain'), (7.4, 14, 14.8, 8.6, 30, 16, ST), (6, 28.6, 10, 10, 29.6, 16, ST), (6.5, 14, 14.4, 9.5, 16, 15.4, ST)), 'ceramic')
prop('mirror', M((2, 2, 15, 14, 15, 16, {'n': 'mirror', '*': D}, F(fit='n')), p='mirror'), 'glass', 'wall')
prop('towel_rail', M((1, 10, 13.6, 15, 10.8, 14.4, ST), (1, 10, 14, 1.8, 10.8, 16, ST), (14.2, 10, 14, 15, 10.8, 16, ST), (3, 3, 13.2, 9, 11.2, 14.8, 'cloth_teal')), 'cloth', 'wall')
prop('hanging_pans', M((1, 13, 14.6, 15, 14, 15.6, SD), (2, 5, 14.8, 7, 10, 15.6, 'copper_pan'), (4, 10, 15, 5, 13, 15.5, SD), (9, 6.4, 14.6, 13, 10, 15.6, SD), (10.5, 10, 15, 11.5, 13, 15.5, SD)), 'metal', 'wall')

# ---------------------------------------------------------------- storage and shop fittings
prop('locker', M((0.5, 0, 3, 15.5, 16, 16, {'n': 'face_locker', '*': 'metal_blue'}, F(fit='n'))), 'metal', 'container')
prop('filing_cabinet', M((1.5, 0, 1, 14.5, 16, 15.5, {'n': 'face_files', '*': 'metal_grey'}, F(fit='n'))), 'metal', 'container')
prop('metal_shelf', M((0, 0, 4, 1, 16, 5, SD), (15, 0, 4, 16, 16, 5, SD), (0, 0, 15, 1, 16, 16, SD), (15, 0, 15, 16, 16, 16, SD), (0, 1, 4, 16, 1.8, 16, ST), (0, 9, 4, 16, 9.8, 16, ST)), 'metal')
prop('stocked_shelf', M((0, 0, 4, 1, 16, 5, SD), (15, 0, 4, 16, 16, 5, SD), (0, 1, 4, 16, 1.8, 16, ST), (0, 9, 4, 16, 9.8, 16, ST), (1.5, 1.8, 6, 7.5, 7.6, 14, 'cardboard'), (8.4, 1.8, 7, 14, 6, 13, 'metal_red'),
                        (2, 9.8, 7, 6, 14.6, 12, 'metal_blue'), (7, 9.8, 6, 14.4, 13.6, 14, 'cardboard')), 'metal', 'container')
prop('shop_shelf', M((0, 0, 3, 16, 16, 16, {'n': 'face_goods', 's': 'face_goods', '*': 'metal_grey'}, F(fit='ns'))), 'metal', 'container')
prop('empty_shop_shelf', M((0, 0, 9, 16, 16, 10, 'metal_grey'), (0, 0, 3, 16, 2, 16, 'metal_grey'), (0, 7, 4, 16, 8, 15, 'metal_grey'), (0, 13, 5, 16, 14, 14, 'metal_grey')), 'metal')
prop('cash_register', M((3, 0, 4, 13, 4, 14, 'metal_grey'), (4, 4, 8, 12, 8, 13, {'n': 'screen_off', '*': 'metal_grey'}, F(fit='n')), (4, 4, 4.6, 12, 5, 8, 'face_keyboard')), 'metal')
prop('vending_machine', M((0.5, 0, 1.5, 15.5, 16, 16, {'n': 'vending_low', '*': 'metal_red'}, F(fit='n'))), 'metal', 'container', light=4)
prop('vending_machine_top', M((0.5, 0, 1.5, 15.5, 15, 16, {'n': 'face_vending', '*': 'metal_red'}, F(fit='n'))), 'metal', light=5)
prop('shopping_trolley', M((2, 5, 2, 14, 5.6, 15, 'mesh'), (2, 5, 2, 2.6, 12, 15, 'mesh'), (13.4, 5, 2, 14, 12, 15, 'mesh'), (2, 5, 2, 14, 12, 2.6, 'mesh'), (2, 5, 14.4, 14, 13, 15, 'mesh'), (1.6, 13, 14.6, 14.4, 14, 16, 'metal_red'),
                           (3, 1, 3, 3.8, 5, 14, ST), (12.2, 1, 3, 13, 5, 14, ST), (2.6, 0, 3, 4, 1.6, 4.6, 'rubber'), (12, 0, 3, 13.4, 1.6, 4.6, 'rubber'), (2.6, 0, 12, 4, 1.6, 13.6, 'rubber'), (12, 0, 12, 13.4, 1.6, 13.6, 'rubber'), p='steel'), 'metal')
prop('wooden_crate', M((0, 0, 0, 16, 16, 16, 'crate')), kind='container')
prop('small_crate', M((2, 0, 2, 14, 10, 14, 'crate', F(fit='nsew')),), kind='container')
prop('pallet', M((0, 0, 0, 16, 1, 2.4, L), (0, 0, 6.8, 16, 1, 9.2, L), (0, 0, 13.6, 16, 1, 16, L), (0, 1, 0, 2, 4, 16, L), (7, 1, 0, 9, 4, 16, L), (14, 1, 0, 16, 4, 16, L), (0, 4, 0, 16, 5, 3, L), (0, 4, 4.3, 16, 5, 7.3, L), (0, 4, 8.7, 16, 5, 11.7, L), (0, 4, 13, 16, 5, 16, L)))
prop('cardboard_box', M((2, 0, 2.5, 14, 9, 13.5, 'cardboard'),), 'paper', 'container')
prop('open_box', M((3, 0, 3, 13, 0.6, 13, 'cardboard'), (3, 0, 3, 3.6, 9, 13, 'cardboard'), (12.4, 0, 3, 13, 9, 13, 'cardboard'), (3, 0, 3, 13, 9, 3.6, 'cardboard'), (3, 0, 12.4, 13, 9, 13, 'cardboard'),
                   (-1.4, 8.6, 3, 3, 9.1, 13, 'cardboard', F(rot=((3, 9, 8), 0, 0, 28), shape=False)), (13, 8.6, 3, 17.4, 9.1, 13, 'cardboard', F(rot=((13, 9, 8), 0, 0, -34), shape=False)), (4, 0.6, 4, 9, 5, 9, 'linen'), (8, 0.6, 8, 12, 4, 12, 'metal_blue')), 'paper')
prop('stacked_boxes', M((1, 0, 2, 13, 8, 14, 'cardboard'), (3.4, 8, 3, 13.4, 14.6, 12, 'cardboard', F(rot=((8, 8, 8), 0, 14, 0))), (9.6, 0, 0.6, 15.6, 5, 6, 'cardboard', F(rot=((13, 0, 3), 0, -20, 0)))), 'paper', 'container')
prop('steel_drum', M((2, 0, 2, 14, 15.6, 14, {'u': 'face_drum_top', '*': 'drum'}, F(fit='u')), (1, 0.2, 4, 15, 15.4, 12, {'u': None, '*': 'drum'}), (4, 0.2, 1, 12, 15.4, 15, {'u': None, '*': 'drum'})), 'metal')
prop('rusted_drum', M((2, 0, 2, 14, 15.6, 14, {'u': 'face_drum_top', '*': 'drum_rust'}, F(fit='u')), (1, 0.2, 4, 15, 15.4, 12, {'u': None, '*': 'drum_rust'}), (4, 0.2, 1, 12, 15.4, 15, {'u': None, '*': 'drum_rust'})), 'metal')
prop('hazard_drum', M((2, 0, 2, 14, 15.6, 14, {'u': 'face_drum_top', '*': 'drum_hazard'}, F(fit='u')), (1, 0.2, 4, 15, 15.4, 12, {'u': None, '*': 'drum_hazard'}), (4, 0.2, 1, 12, 15.4, 15, {'u': None, '*': 'drum_hazard'})), 'metal')
prop('fallen_drum', M((0.5, 1, 3, 15.5, 13, 13, {'e': 'face_drum_top', 'w': 'face_drum_top', '*': 'drum_rust'}, F(fit='ew')), (0.7, 0, 5, 15.3, 14, 11, 'drum_rust')), 'metal')
prop('gas_cylinder', M((5, 0, 5, 11, 20, 11, 'metal_red'), (6, 20, 6, 10, 22, 10, 'metal_red'), (7, 22, 7, 9, 24, 9, 'brass')), 'metal')
prop('sandbags', M((0, 0, 4, 8, 5, 12, 'burlap'), (8, 0, 4, 16, 5, 12, 'burlap'), (0, 5, 4.6, 4, 10, 11.4, 'burlap'), (4, 5, 4.4, 12, 10, 11.6, 'burlap'), (12, 5, 4.6, 16, 10, 11.4, 'burlap'), (0, 10, 5, 8, 15, 11, 'burlap'), (8, 10, 5, 16, 15, 11, 'burlap')), 'cloth')
prop('ammo_crate', M((1, 0, 3, 15, 8, 13, 'metal_olive'), (0.6, 6, 2.6, 15.4, 9, 13.4, 'metal_olive'), (6, 4, 2.2, 10, 5, 3, SD)), 'metal', 'container')

# ---------------------------------------------------------------- offices and laboratories
prop('computer', M((4, 0, 8, 12, 1, 13, 'plastic_grey'), (6.6, 1, 10, 9.4, 3, 12, 'plastic_grey'), (1.6, 3, 9, 14.4, 13, 10.6, {'n': 'screen_off', '*': 'plastic_grey'}, F(fit='n')), (3, 0, 2.4, 13, 0.8, 6, {'u': 'face_keyboard', '*': 'plastic_grey'}), p='plastic_grey'), 'metal')
prop('terminal', M((4, 0, 8, 12, 1, 13, 'plastic_grey'), (2, 1, 6.6, 14, 13, 14, {'n': 'screen_on', '*': 'plastic_grey'}, F(fit='n')), (3, 0, 1.6, 13, 0.8, 5.4, {'u': 'face_keyboard', '*': 'plastic_grey'}), p='plastic_grey'), 'metal', light=5)
prop('television', M((1, 2, 7, 15, 14, 14, {'n': 'screen_off', '*': 'plastic_dark'}, F(fit='n')), (3, 0, 7.6, 5, 2, 13, SD), (11, 0, 7.6, 13, 2, 13, SD), (7.6, 14, 10, 8.4, 21, 10.6, ST, F(rot=((8, 14, 10), 0, 0, 24), shape=False))), 'metal')
prop('server_rack', M((0.5, 0, 0.5, 15.5, 16, 15.5, {'n': 'face_server', '*': SD}, F(fit='n'))), 'metal', light=3)
prop('control_panel', M((0, 0, 3, 16, 9, 16, 'metal_grey'), (0, 8.4, 2, 16, 10, 16, {'u': 'face_control', '*': 'metal_grey'}, F(fit='u')), (0, 10, 12, 16, 22, 16, {'n': 'face_control', '*': 'metal_grey'}, F(fit='n'))), 'metal', light=4)
prop('lab_bench', M((0, 12, 1, 16, 13.6, 16, 'resin_black'), (0.5, 0, 3, 15.5, 12, 15.5, {'n': 'face_files', '*': WH}, F(fit='n')),), 'metal', 'run')
prop('glassware', M((3, 0, 3, 13, 0.5, 13, ST), p='steel').plane(1, 0.5, 15, 14, 'face_glassware', z=8, rot=((8, 0, 8), 0, 20, 0)).plane(3, 0.5, 14, 10, 'face_glassware', z=11), 'glass')
prop('microscope', M((5, 0, 4, 11, 1.2, 12, 'plastic_dark'), (7, 1.2, 10, 9, 9, 12, WH), (6, 4, 5, 10, 4.8, 10, 'plastic_dark'), (6.8, 6, 5.6, 9.2, 11.6, 8, WH, F(rot=((8, 8, 8), -24, 0, 0))), (7.2, 11, 5, 8.8, 13, 7, 'plastic_dark', F(rot=((8, 8, 8), -24, 0, 0)))), 'metal')
prop('specimen_tank', M((1, 0, 1, 15, 3, 15, SD), (2, 3, 2, 14, 16, 14, 'tank_glass'), p='steel_dark'), 'glass', light=8)
prop('specimen_tank_top', M((2, 0, 2, 14, 12, 14, 'tank_glass'), (1, 12, 1, 15, 16, 15, SD), p='steel_dark'), 'glass', light=8)
prop('fume_hood', M((0, 0, 1, 16, 2, 16, 'resin_black'), (0, 2, 1, 1, 16, 16, WH), (15, 2, 1, 16, 16, 16, WH), (1, 2, 14.6, 15, 16, 16, WH), (0, 14, 1, 16, 16, 16, WH), (1, 8, 1.4, 15, 14, 1.8, 'glass_clear')), 'metal')
prop('desk_lamp', M((5.5, 0, 6, 10.5, 1, 11, SD), (7.5, 1, 8.6, 8.5, 9, 9.6, 'brass'), (5.4, 8.6, 3.4, 10.6, 11, 8.6, {'d': 'lamp_glow', '*': 'enamel_green'}), (7.5, 9, 7, 8.5, 10, 9.6, 'brass')), 'metal', 'lamp', light=11)
prop('water_cooler', M((4, 0, 4, 12, 15, 12, WH), (6, 10, 3, 7, 11.4, 4, 'metal_blue'), (9, 10, 3, 10, 11.4, 4, 'metal_red'), (4.6, 15, 4.6, 11.4, 25, 11.4, 'glass_clear')), 'metal')
prop('waste_bin', M((4, 0, 4, 12, 1, 12, SD), (4, 1, 4, 12, 11, 4.6, 'mesh_dark'), (4, 1, 11.4, 12, 11, 12, 'mesh_dark'), (4, 1, 4, 4.6, 11, 12, 'mesh_dark'), (11.4, 1, 4, 12, 11, 12, 'mesh_dark'), (5, 1, 5, 11, 7, 11, 'linen'), p='steel_dark'), 'metal')
prop('globe', M((5, 0, 5, 11, 1, 11, D), (7.4, 1, 7.4, 8.6, 4, 8.6, 'brass'), (4, 4, 4, 12, 12, 12, 'paper_map', F(rot=((8, 8, 8), 0, 20, 18)))))
prop('wall_telephone', M((5, 4, 13.6, 11, 13, 16, 'plastic_dark'), (4, 10.6, 12.6, 12, 12.6, 14, 'plastic_dark'), (6, 5, 13.2, 10, 9, 13.6, 'face_keyboard')), 'metal', 'wall')

# ---------------------------------------------------------------- lighting
prop('street_lamp_base', M((4, 0, 4, 12, 2, 12, 'iron_cast'), (5, 2, 5, 11, 8, 11, 'iron_cast'), (6.4, 8, 6.4, 9.6, 16, 9.6, 'iron_cast'), (5.6, 13, 5.6, 10.4, 14, 10.4, 'iron_cast')), 'metal')
prop('street_lamp_post', M((6.8, 0, 6.8, 9.2, 16, 9.2, 'iron_cast')), 'metal')
prop('street_lantern', M((6.8, 0, 6.8, 9.2, 3, 9.2, 'iron_cast'), (5, 3, 5, 11, 4, 11, 'iron_cast'), (5.4, 4, 5.4, 10.6, 11.4, 10.6, 'lamp_glass'), (4, 11.4, 4, 12, 12.6, 12, 'iron_cast'), (5.6, 12.6, 5.6, 10.4, 14.4, 10.4, 'iron_cast'), (7.4, 14.4, 7.4, 8.6, 16, 8.6, 'iron_cast')), 'metal', 'lamp', light=15)
prop('highway_lamp_base', M((3.6, 0, 3.6, 12.4, 1.4, 12.4, 'concrete_raw'), (6, 1.4, 6, 10, 16, 10, 'steel_worn')), 'metal')
prop('highway_lamp_post', M((6.4, 0, 6.4, 9.6, 16, 9.6, 'steel_worn')), 'metal')
prop('highway_lamp_head', M((6.4, 0, 6.4, 9.6, 14, 9.6, 'steel_worn'), (7, 12.6, -10, 9, 14.4, 9, 'steel_worn', F(shape=False)), (5, 11.6, -16, 11, 14.6, -5, {'d': 'lamp_glow', '*': 'steel_worn'}, F(shape=False))), 'metal', 'lamp', light=14)
prop('wall_lantern', M((7, 11, 11, 9, 12.4, 16, 'iron_cast'), (6, 7, 15, 10, 14, 16, 'iron_cast'), (5.6, 3, 8.6, 10.4, 9.4, 13.4, 'lamp_glass'), (5, 9.4, 8, 11, 10.8, 14, 'iron_cast'), (5.4, 2, 8.4, 10.6, 3, 13.6, 'iron_cast')), 'metal', 'wall_lamp', light=14)
prop('fluorescent_light', M((1, 14, 5.6, 15, 16, 10.4, WH), (1.6, 12.8, 6.4, 14.4, 14, 9.6, 'lamp_glow')), 'metal', 'ceiling_lamp', light=14)
prop('dead_fluorescent_light', M((1, 14, 5.6, 15, 16, 10.4, 'enamel_stained'), (1.6, 12.8, 6.4, 14.4, 14, 9.6, 'lamp_dead')), 'metal', 'ceiling')
prop('hanging_fluorescent_light', M((1, 10, 5.6, 15, 12, 10.4, 'enamel_stained', F(rot=((1, 16, 8), 0, 0, -16))), (1.6, 8.8, 6.4, 14.4, 10, 9.6, 'lamp_dead', F(rot=((1, 16, 8), 0, 0, -16))), (1.4, 12, 7.8, 1.8, 16, 8.2, SD)), 'metal', 'ceiling')
prop('pendant_lamp', M((7.7, 8, 7.7, 8.3, 16, 8.3, SD), (4.6, 4, 4.6, 11.4, 6, 11.4, 'enamel_green'), (6, 6, 6, 10, 8, 10, 'enamel_green'), (6.6, 2.6, 6.6, 9.4, 4.4, 9.4, 'lamp_glow')), 'metal', 'ceiling_lamp', light=13)
prop('chandelier', M((7.6, 8, 7.6, 8.4, 16, 8.4, 'brass'), (6.6, 4, 6.6, 9.4, 8, 9.4, 'brass'), (1, 4.6, 7.4, 15, 5.8, 8.6, 'brass'), (7.4, 4.6, 1, 8.6, 5.8, 15, 'brass'), *[(a, 5.8, b, a + 1.6, 9.4, b + 1.6, 'candle_wax') for a, b in ((1, 7.2), (13.4, 7.2), (7.2, 1), (7.2, 13.4))],
                      *[(a, 9.4, b, a + 1, 11.4, b + 1, 'lamp_glow') for a, b in ((1.3, 7.5), (13.7, 7.5), (7.5, 1.3), (7.5, 13.7))]), 'metal', 'ceiling_lamp', light=15)
prop('candles', M((4, 0, 5, 6, 5, 7, 'candle_wax'), (8, 0, 8, 10, 7, 10, 'candle_wax'), (10, 0, 4, 12, 3.4, 6, 'candle_wax'), (4.7, 5, 5.7, 5.3, 6.6, 6.3, 'lamp_glow'), (8.7, 7, 8.7, 9.3, 8.6, 9.3, 'lamp_glow'), (10.7, 3.4, 4.7, 11.3, 5, 5.3, 'lamp_glow')), 'cloth', 'lamp', light=8)
prop('exit_sign', M((1, 5, 14.6, 15, 12, 16, {'n': 'sign_exit', '*': 'enamel'}, F(fit='n'))), 'metal', 'wall', light=6)
prop('neon_sign', M((0, 3, 14.6, 16, 14, 16, {'n': 'sign_neon', '*': 'plastic_dark'}, F(fit='n'))), 'metal', 'wall', light=8)

# ---------------------------------------------------------------- services
prop('electrical_panel', M((1, 0, 12, 15, 16, 16, {'n': 'face_electric', '*': 'metal_grey'}, F(fit='n'))), 'metal', 'wall')
prop('radiator', M((0.5, 2, 12.6, 15.5, 13, 15.4, 'radiator'), (1, 0, 13.4, 2, 2, 14.6, ST), (14, 0, 13.4, 15, 2, 14.6, ST)), 'metal')
prop('wall_vent', M((1, 2, 14.6, 15, 14, 16, {'n': 'face_vent', '*': ST}, F(fit='n'))), 'metal', 'wall')
prop('ac_unit', M((0, 2, 4, 16, 14, 16, {'n': 'face_fan', '*': WH}, F(fit='n')), (1, 0, 6, 2, 2, 16, SD), (14, 0, 6, 15, 2, 16, SD)), 'metal')
prop('ceiling_vent', M((1, 14.6, 1, 15, 16, 15, {'d': 'face_vent', '*': ST}, F(fit='d'))), 'metal', 'ceiling')
prop('ceiling_fan', M((7.4, 11, 7.4, 8.6, 16, 8.6, 'brass'), (6, 9, 6, 10, 11.4, 10, 'brass'), (-6, 10, 6.4, 6, 10.6, 9.6, W, F(shape=False)), (10, 10, 6.4, 22, 10.6, 9.6, W, F(shape=False)), (6.4, 10, -6, 9.6, 10.6, 6, W, F(shape=False)), (6.4, 10, 10, 9.6, 10.6, 22, W, F(shape=False))), 'metal', 'ceiling')
prop('exhaust_fan', M((0, 0, 9, 16, 16, 16, {'n': 'face_fan', 's': 'face_fan', '*': SD}, F(fit='ns'))), 'metal')
prop('machine_press', M((0, 0, 0, 16, 5, 16, 'metal_grey'), (1, 5, 11, 15, 16, 16, {'n': 'face_engine', '*': 'metal_green'}, F(fit='n')), (4, 5, 3, 12, 6.4, 10, ST)), 'metal')
prop('machine_press_top', M((1, 0, 11, 15, 12, 16, 'metal_green'), (0, 6, 1, 16, 15, 16, {'n': 'face_engine', '*': 'metal_green'}, F(fit='n')), (5, -5, 4, 11, 6, 9, ST), (4, -7, 3, 12, -5, 10, SD)), 'metal')
prop('generator', M((0, 1, 1, 16, 14, 15, {'n': 'face_engine', 's': 'face_engine', '*': 'metal_green'}, F(fit='ns')), (0, 0, 2, 16, 1, 4, SD), (0, 0, 12, 16, 1, 14, SD), (3, 14, 6, 6, 19, 9, 'rusted_plate')), 'metal')
prop('lathe', M((0, 0, 3, 5, 10, 14, 'metal_green'), (11, 0, 3, 16, 10, 14, 'metal_green'), (0, 10, 3, 16, 12, 14, ST), (0, 12, 5, 5, 18, 12, {'n': 'face_engine', '*': 'metal_green'}, F(fit='n')), (5, 14, 7.4, 13, 15.4, 8.8, ST), (12, 12, 6, 16, 17, 10, 'metal_green')), 'metal')
prop('workbench_vice', M((0, 12, 1, 16, 14, 15, W), *legs(0.5, 1.5, 15.5, 14.5, 12, 2.4, D), (1, 4, 2, 15, 5, 14, W), (9, 14, 1, 13, 17, 6, SD), (9, 14, 0, 13, 17, 1, SD), (2, 14, 8, 7, 14.8, 10, ST), (3, 14, 11, 9, 15, 12, 'metal_red')))
prop('boiler', M((1, 0, 1, 15, 16, 15, 'metal_red'), (0, 2, 3, 16, 4, 13, SD), (0, 12, 3, 16, 14, 13, SD), (3, 5, 0, 13, 11, 1, 'iron_cast')), 'metal')
prop('boiler_top', M((1, 0, 1, 15, 8, 15, 'metal_red'), (3, 8, 3, 13, 11, 13, 'metal_red'), (6, 11, 6, 10, 16, 10, SD), (4, 2, 0, 9, 7, 1, 'sign_clock', F(fit='n'))), 'metal')
prop('fire_extinguisher', M((5.4, 1, 11.4, 10.6, 12, 16, 'metal_red'), (6.6, 12, 12.6, 9.4, 14, 15, SD), (9, 5, 11, 10, 13, 12, 'rubber')), 'metal', 'wall')
prop('first_aid_box', M((2, 3, 13, 14, 13, 16, {'n': 'sign_medical', '*': WH}, F(fit='n'))), 'metal', 'wall_container')

# ---------------------------------------------------------------- street
prop('fire_hydrant', M((4.6, 0, 4.6, 11.4, 1.6, 11.4, 'metal_red'), (5.6, 1.6, 5.6, 10.4, 11, 10.4, 'metal_red'), (3.4, 6.4, 6.6, 12.6, 9.2, 9.4, 'metal_red'), (6.4, 6, 3.6, 9.6, 9.4, 5.6, ST), (5, 11, 5, 11, 12, 11, 'metal_red'), (6.4, 12, 6.4, 9.6, 14, 9.6, 'metal_red')), 'metal')
prop('street_bin', M((3, 0, 3, 13, 13, 13, 'metal_green'), (2.6, 13, 2.6, 13.4, 14.4, 13.4, SD), (5, 14.4, 5, 11, 15, 11, 'rubber')), 'metal', 'container')
prop('dumpster', M((0, 1, 1, 16, 13, 16, 'metal_green'), (0, 13, 1, 16, 14.6, 16, 'plastic_dark'), (0, 8, 0, 16, 10, 1, 'metal_green'), (1, 0, 2, 3, 1, 4, 'rubber'), (13, 0, 2, 15, 1, 4, 'rubber')), 'metal', 'container')
prop('garbage_bag', M((3, 0, 3, 13, 8, 13, 'face_bag'), (4.6, 7, 4.6, 11.4, 10.4, 11.4, 'face_bag', F(rot=((8, 8, 8), 6, 20, 8))), (6.8, 10, 6.8, 9.2, 13, 9.2, 'face_bag', F(rot=((8, 10, 8), 0, 30, 14)))), 'cloth')
prop('garbage_bags', M((0.6, 0, 1, 8.6, 7, 9, 'face_bag'), (7.4, 0, 6, 15.6, 8, 14.6, 'face_bag', F(rot=((11, 0, 10), 0, 18, 0))), (2, 0, 9, 8.6, 5.4, 15.4, 'face_bag', F(rot=((5, 0, 12), 0, -14, 0))), (4, 6.6, 4, 11, 12.4, 10.6, 'face_bag', F(rot=((8, 8, 8), 4, 28, 6)))), 'cloth')
prop('park_bench', M((0, 7, 3, 16, 8, 5.4, W), (0, 7, 6, 16, 8, 8.4, W), (0, 7, 9, 16, 8, 11.4, W), (0, 10.4, 12.6, 16, 12.8, 13.6, W, F(rot=((8, 8, 13), -10, 0, 0))), (0, 13.6, 12.8, 16, 16, 13.8, W, F(rot=((8, 8, 13), -10, 0, 0))),
                     (1, 0, 3.4, 2.4, 7, 5, 'iron_cast'), (1, 0, 10, 2.4, 7, 11.6, 'iron_cast'), (13.6, 0, 3.4, 15, 7, 5, 'iron_cast'), (13.6, 0, 10, 15, 7, 11.6, 'iron_cast'), (1, 6, 3, 2.4, 7, 12, 'iron_cast'), (13.6, 6, 3, 15, 7, 12, 'iron_cast'),
                     (1, 7, 12, 2.4, 16, 13, 'iron_cast', F(rot=((8, 8, 13), -10, 0, 0))), (13.6, 7, 12, 15, 16, 13, 'iron_cast', F(rot=((8, 8, 13), -10, 0, 0)))))
prop('bollard', M((6, 0, 6, 10, 12, 10, 'iron_cast'), (5.4, 9, 5.4, 10.6, 10.4, 10.6, 'iron_cast'), (6.6, 12, 6.6, 9.4, 13.4, 9.4, 'iron_cast')), 'metal')
prop('traffic_cone', M((3, 0, 3, 13, 1, 13, 'plastic_orange'), (5, 1, 5, 11, 5, 11, 'plastic_orange'), (6, 5, 6, 10, 9, 10, WH), (6.8, 9, 6.8, 9.2, 13, 9.2, 'plastic_orange')), 'cloth')
prop('road_barrier', M((0, 8, 7, 16, 14, 9, 'hazard_panel', F(fit='ns')), (1.6, 0, 4, 3, 14, 5.4, SD), (1.6, 0, 10.6, 3, 14, 12, SD), (13, 0, 4, 14.4, 14, 5.4, SD), (13, 0, 10.6, 14.4, 14, 12, SD), p='hazard_panel'), 'metal')
prop('jersey_barrier', M((0, 0, 2, 16, 3, 14, 'concrete_stained'), (0, 3, 4.4, 16, 7, 11.6, 'concrete_stained'), (0, 7, 6, 16, 15, 10, 'concrete_stained')), 'stone')
prop('tyre_stack', M((2, 0, 2, 14, 4, 14, 'face_tyre'), (1.4, 4, 2.6, 13.4, 8, 14.6, 'face_tyre'), (2.6, 8, 1.6, 14.6, 12, 13.6, 'face_tyre')), 'cloth')
prop('old_tyre', M((1, 0, 1, 15, 4, 4.6, 'face_tyre'), (1, 0, 11.4, 15, 4, 15, 'face_tyre'), (1, 0, 4.6, 4.6, 4, 11.4, 'face_tyre'), (11.4, 0, 4.6, 15, 4, 11.4, 'face_tyre')), 'cloth')
prop('fuel_pump', M((2, 0, 4, 14, 2, 12, 'concrete_raw'), (3, 2, 4.6, 13, 24, 11.4, {'n': 'face_pump', 's': 'face_pump', '*': 'metal_red'}, F(fit='ns')), (13, 10, 6.4, 15, 16, 8.4, 'plastic_dark'), (14, 3, 7, 14.8, 12, 7.8, 'rubber')), 'metal')
prop('post_box', M((3, 0, 3, 13, 14, 13, 'metal_red'), (2.6, 14, 2.6, 13.4, 16, 13.4, 'metal_red'), (4, 11, 2.6, 12, 12, 3, 'plastic_dark'), (5, 5, 2.7, 11, 9, 3, 'linen')), 'metal', 'container')
prop('mailbox', M((7, 0, 7, 9, 11, 9, D), (5, 11, 3, 11, 16, 14, 'metal_grey'), (11, 13, 9, 11.6, 17, 10, 'metal_red')), 'wood')
prop('sign_post', M((7, 0, 7, 9, 16, 9, D), (1, 8, 6, 15, 14, 7, {'n': 'sign_way', '*': W}, F(fit='n'))), 'wood')
prop('sign_post_double', M((7, 0, 7, 9, 16, 9, D), (-2, 10, 6, 14, 15, 7, {'n': 'sign_way', '*': W}, F(fit='n', shape=False, rot=((8, 8, 8), 0, 16, 0))), (2, 3.6, 9, 18, 8.4, 10, {'s': 'sign_way', '*': W}, F(fit='s', shape=False, rot=((8, 8, 8), 0, -24, 4)))), 'wood')
prop('road_post', M((7.2, 0, 7.2, 8.8, 16, 8.8, 'steel_worn')), 'metal')
for s in ('speed', 'warning', 'no_entry'):
    prop(f'road_sign_{s}', M((7.2, 0, 7.4, 8.8, 14, 9, 'steel_worn'), p='steel_worn').box(0.5, 0.5, 6.8, 15.5, 15.5, 7.2, {'n': f'sign_{s}', 's': f'sign_{s}_back'}, faces='ns', fit='ns'), 'metal')
prop('milestone', M((4, 0, 6, 12, 11, 10, 'limestone_ashlar'), (5, 11, 6.4, 11, 13, 9.6, 'limestone_ashlar')), 'stone')
prop('phone_booth', M((0, 0, 0, 16, 1, 16, 'metal_red'), (0, 1, 0, 2, 16, 2, 'metal_red'), (14, 1, 0, 16, 16, 2, 'metal_red'), (0, 1, 14, 2, 16, 16, 'metal_red'), (14, 1, 14, 16, 16, 16, 'metal_red'), (0.6, 1, 2, 1, 16, 14, 'window_grid'), (15, 1, 2, 15.4, 16, 14, 'window_grid'), (2, 1, 15, 14, 16, 15.4, 'window_grid'), p='metal_red'), 'metal')
prop('phone_booth_top', M((0, 0, 0, 2, 13, 2, 'metal_red'), (14, 0, 0, 16, 13, 2, 'metal_red'), (0, 0, 14, 2, 13, 16, 'metal_red'), (14, 0, 14, 16, 13, 16, 'metal_red'), (0.6, 0, 2, 1, 13, 14, 'window_grid'), (15, 0, 2, 15.4, 13, 14, 'window_grid'), (2, 0, 15, 14, 13, 15.4, 'window_grid'),
                          (-0.6, 13, -0.6, 16.6, 16, 16.6, 'metal_red'), (5, 5, 11, 11, 13, 15, 'plastic_dark'), p='metal_red'), 'metal', light=5)

# ---------------------------------------------------------------- village, farm, garden
prop('flower_pot_clay', M((4.6, 0, 4.6, 11.4, 7, 11.4, 'terracotta_pot'), (4, 7, 4, 12, 9, 12, {'u': 'loam', '*': 'terracotta_pot'}), p='terracotta_pot').plane(1, 8, 15, 21, 'geranium', rot=((8, 0, 8), 0, 45, 0)).plane(1, 8, 15, 21, 'geranium', rot=((8, 0, 8), 0, 135, 0)), 'ceramic')
prop('window_box', M((0.5, 6, 11, 15.5, 11, 16, {'u': 'loam', '*': W}), p=W).plane(0, 10, 16, 21, 'geranium', z=13.5).plane(0, 10, 16, 20, 'geranium', z=13.4, rot=((8, 10, 13.4), 24, 0, 0)), 'wood', 'wall')
prop('planter', M((0, 0, 0, 16, 11, 2, W), (0, 0, 14, 16, 11, 16, W), (0, 0, 2, 2, 11, 14, W), (14, 0, 2, 16, 11, 14, W), (2, 0, 2, 14, 10, 14, 'loam'), p=W).plane(1, 9, 15, 22, 'geranium', rot=((8, 0, 8), 0, 45, 0)).plane(1, 9, 15, 22, 'geranium', rot=((8, 0, 8), 0, 135, 0)))
prop('potted_palm', M((4, 0, 4, 12, 8, 12, 'terracotta_pot'), (3.4, 8, 3.4, 12.6, 10, 12.6, {'u': 'loam', '*': 'terracotta_pot'}), p='terracotta_pot').plane(-4, 9, 20, 32, 'banana', rot=((8, 0, 8), 0, 40, 0)).plane(-4, 9, 20, 32, 'banana', rot=((8, 0, 8), 0, 130, 0)), 'ceramic')
prop('dead_potted_plant', M((4, 0, 4, 12, 8, 12, 'terracotta_pot'), (3.4, 8, 3.4, 12.6, 10, 12.6, {'u': 'dirt_dry', '*': 'terracotta_pot'}), p='terracotta_pot').plane(1, 9, 15, 23, 'dry_grass_a', rot=((8, 0, 8), 0, 40, 0)).plane(1, 9, 15, 23, 'dry_grass_a', rot=((8, 0, 8), 0, 130, 0)), 'ceramic')
prop('firewood', M(*[(0.4, y, z, 15.6, y + 4.6, z + 4.6, {'e': 'log_end_small', 'w': 'log_end_small', '*': 'bark_dark'}, F(fit='ew')) for y, z in ((0, 0.6), (0, 5.6), (0, 10.6), (4.6, 3), (4.6, 8.2), (9.2, 5.6))]))
prop('chopping_block', M((2, 0, 2, 14, 9, 14, {'u': 'log_end_small', '*': 'bark_dark'}, F(fit='u')), (7, 9, 4, 8, 18, 5, L, F(rot=((8, 9, 5), 0, 0, 24), shape=False)), (7, 9, 2, 8.4, 13, 8, SD, F(rot=((8, 9, 5), 0, 0, 24), shape=False))))
prop('rain_barrel', M((2, 0, 2, 14, 15, 14, {'u': 'water_still', '*': W}), (1.4, 3, 1.4, 14.6, 4.4, 14.6, SD), (1.4, 11, 1.4, 14.6, 12.4, 14.6, SD)))
prop('handcart', M((1, 7, 0, 15, 8, 14, W), (1, 8, 0, 2, 12, 14, W), (14, 8, 0, 15, 12, 14, W), (1, 8, 13, 15, 12, 14, W), (-0.4, 0, 3, 1, 12, 15, 'wheel_wood', F(fit='ew')), (15, 0, 3, 16.4, 12, 15, 'wheel_wood', F(fit='ew')), (2, 7, -10, 3.4, 8, 0, D, F(shape=False)), (12.6, 7, -10, 14, 8, 0, D, F(shape=False)), (3, 8, 3, 13, 11, 12, 'straw')))
prop('wheelbarrow', M((3, 6, 5, 13, 7, 14, ST), (2.4, 7, 5, 3.4, 11, 15, ST), (12.6, 7, 5, 13.6, 11, 15, ST), (3, 7, 4, 13, 10, 5, ST), (7, 0, 1, 9, 6, 7, 'wheel', F(fit='ew')), (3, 0, 12, 4, 6, 13, SD), (12, 0, 12, 13, 6, 13, SD), (3, 8, 15, 4, 9, 23, W, F(shape=False)), (12, 8, 15, 13, 9, 23, W, F(shape=False)), (4, 7, 6, 12, 10, 13, 'loam')))
prop('scarecrow', M((7.2, 0, 7.2, 8.8, 30, 8.8, D), (-2, 18, 7.2, 18, 19.6, 8.8, D, F(shape=False)), (4, 11, 6, 12, 21, 10, 'cloth_ochre'), (0, 17.4, 6.4, 4, 20.4, 9.6, 'cloth_ochre'), (12, 17.4, 6.4, 16, 20.4, 9.6, 'cloth_ochre'), (4.6, 21.4, 4.6, 11.4, 28, 11.4, 'burlap'), (2.4, 27, 2.4, 13.6, 28, 13.6, 'straw'), (5, 28, 5, 11, 31.4, 11, 'straw')))
prop('beehive_skep', M((2, 0, 2, 14, 1.4, 14, W), (3, 1.4, 3, 13, 6, 13, 'straw'), (4, 6, 4, 12, 9, 12, 'straw'), (5.4, 9, 5.4, 10.6, 11.4, 10.6, 'straw'), (7, 1.4, 2.6, 9, 3, 3.2, 'plastic_dark')))
prop('birdbath', M((4.6, 0, 4.6, 11.4, 2, 11.4, 'limestone_ashlar'), (6.6, 2, 6.6, 9.4, 10, 9.4, 'limestone_ashlar'), (2.6, 10, 2.6, 13.4, 12.6, 13.4, {'u': 'water_still', '*': 'limestone_ashlar'})), 'stone')
prop('garden_statue', M((3.6, 0, 3.6, 12.4, 4, 12.4, 'limestone_ashlar'), (5, 4, 6, 11, 14, 10, 'limestone_ashlar'), (4, 13, 6.4, 12, 19, 9.8, 'limestone_ashlar'), (5.8, 19, 6, 10.2, 24, 10, 'limestone_ashlar'), (3, 9, 5, 4.4, 18, 7, 'limestone_ashlar', F(rot=((4, 18, 6), -30, 0, 0))), (11.6, 11, 6.6, 13, 18, 8.8, 'limestone_ashlar')), 'stone')
prop('gravestone', M((3, 0, 6.4, 13, 13, 9.6, 'granite_ashlar'), (4, 13, 6.4, 12, 15, 9.6, 'granite_ashlar'), (2, 0, 5, 14, 2, 11, 'granite_ashlar')), 'stone')
prop('leaning_gravestone', M((3, -1, 6.4, 13, 12, 9.6, 'granite_mossy', F(rot=((8, 0, 8), 11, 4, 9))), (4, 12, 6.4, 12, 14, 9.6, 'granite_mossy', F(rot=((8, 0, 8), 11, 4, 9)))), 'stone')
prop('hanging_inn_sign', M((7.2, 13.4, 0, 8.8, 15, 16, 'iron_cast'), (7.4, 1, 1, 8.6, 12.4, 12.4, {'e': 'sign_inn', 'w': 'sign_inn', '*': D}, F(fit='ew')), (7.7, 12.4, 3, 8.3, 13.4, 3.6, 'iron_cast'), (7.7, 12.4, 10, 8.3, 13.4, 10.6, 'iron_cast')), 'wood', 'wall')
prop('shop_sign', M((0, 4, 14.4, 16, 13, 16, {'n': 'sign_shop', '*': D}, F(fit='n'))), 'wood', 'wall')
prop('cafe_sign', M((0, 4, 14.4, 16, 13, 16, {'n': 'sign_cafe', '*': D}, F(fit='n'))), 'wood', 'wall')
prop('market_goods', M((1, 0, 2, 7.4, 4, 14, 'crate'), (8.6, 0, 2, 15, 4, 14, 'crate'), (1.8, 4, 3, 6.6, 6, 13, 'fruit_red'), (9.4, 4, 3, 14.2, 6, 13, 'fruit_green')))
prop('sacks', M((1, 0, 5, 8, 9, 12, 'burlap'), (8, 0, 3, 15, 8, 10, 'burlap', F(rot=((11, 0, 7), 0, 20, 0))), (3, 9, 7, 6, 11, 10, 'burlap'), (4, 0, 11, 11, 6, 16, 'burlap')), 'cloth', 'container')
prop('wall_tools', M((3, 1, 15, 4, 15, 16, W), (1.6, 12, 14.8, 5.4, 15.4, 16, SD), (7.4, 1, 15, 8.4, 15, 16, W), (6, 1, 14.8, 9.8, 5, 16, SD), (12, 2, 15, 13, 15, 16, W), (10.8, 13, 14.8, 14.6, 14.4, 16, SD)), 'wood', 'wall')
prop('altar', M((0, 0, 2, 16, 13, 14, 'marble_white'), (-1, 13, 1, 17, 15, 15, 'marble_white', F(shape=False)), (3, 15, 5, 13, 15.4, 11, 'linen')), 'stone')
prop('pew', M((0, 7, 3, 16, 8.4, 12, D), (0, 8.4, 11, 16, 18, 12.4, D), (0, 0, 3, 1.4, 7, 12, D), (14.6, 0, 3, 16, 7, 12, D)), 'wood')
prop('pipe_organ', M((0, 0, 5, 16, 16, 16, {'n': 'face_organ', '*': D}, F(fit='n'))), 'wood')
prop('anvil_stump', M((3, 0, 3, 13, 7, 13, {'u': 'log_end_small', '*': 'bark_dark'}, F(fit='u')), (5, 7, 4.4, 11, 9, 11.6, 'iron_cast'), (6, 9, 6, 10, 11, 10, 'iron_cast'), (5, 11, 2, 11, 14, 14, 'iron_cast')), 'metal')

# ---------------------------------------------------------------- camps, wrecks and nature
prop('camp_tent', M((-8, 0, 0, 8, 1, 16, 'canvas', F(rot=((-8, 0, 8), 0, 0, 45), shape=False)), (8, 0, 0, 24, 1, 16, 'canvas', F(rot=((24, 0, 8), 0, 0, -45), shape=False)), (7.4, 0, 0.4, 8.6, 11.4, 1.6, D), (0, 0, 0, 16, 0.4, 16, 'blanket_army')), 'cloth')
prop('cold_campfire', M(*[(a, 0, b, a + 3.4, 2.4, b + 3, 'boulder', F(rot=((a, 0, b), 0, r, 0))) for a, b, r in ((1, 3, 10), (4, 0.4, -12), (9, 0.4, 14), (12, 4, 30), (11.6, 9, -20), (8, 12.4, 8), (3.6, 12, -16), (0.6, 8, 24))], (5, 0, 5, 11, 1, 11, 'charcoal'), (4, 0.6, 7, 12, 2, 8.6, 'charcoal', F(rot=((8, 0, 8), 0, 32, 4))), (4, 1.2, 7, 12, 2.6, 8.4, 'charcoal', F(rot=((8, 0, 8), 0, -44, -5)))), 'stone')
prop('car_front', M((0.4, 3, 2, 15.6, 9, 16, 'car_paint'), (1, 9, 10, 15, 10, 16, 'car_paint'), (0, 2, 0.6, 16, 5.4, 2, SD), (1.4, 5.6, 1.4, 4.4, 8, 2, 'lamp_dead'), (11.6, 5.6, 1.4, 14.6, 8, 2, 'lamp_dead'), (5, 5.6, 1.6, 11, 8, 2, 'face_vent'), (0, 0, 5, 2, 5.4, 11, 'wheel', F(fit='ew')), (14, 0, 5, 16, 5.4, 11, 'wheel', F(fit='ew'))), 'metal')
prop('car_cabin', M((0.4, 3, 0, 15.6, 9.4, 16, 'car_paint'), (1.4, 9.4, 1.6, 2.2, 16, 15, 'window_grime'), (13.8, 9.4, 1.6, 14.6, 16, 15, 'window_grime'), (1.6, 9.4, 1, 14.4, 16, 1.8, 'window_grime', F(rot=((8, 9.4, 1.4), 18, 0, 0))), (1.4, 16, 2.6, 14.6, 17.4, 16, 'car_paint'), (3, 6, 6, 7, 13, 8, 'cloth_charcoal'), (9, 6, 6, 13, 13, 8, 'cloth_charcoal'), p='car_paint'), 'metal')
prop('car_rear', M((0.4, 3, 0, 15.6, 10, 14, 'car_paint'), (1.4, 10, 0, 2.2, 16, 4, 'window_grime'), (13.8, 10, 0, 14.6, 16, 4, 'window_grime'), (1.6, 10, 4, 14.4, 16.6, 4.8, 'window_grime', F(rot=((8, 10, 4), -22, 0, 0))), (0, 2, 14, 16, 5.4, 15.4, SD), (1, 6, 13.8, 4, 8.6, 14.4, 'metal_red'), (12, 6, 13.8, 15, 8.6, 14.4, 'metal_red'), (0, 0, 4, 2, 5.4, 10, 'wheel', F(fit='ew')), (14, 0, 4, 16, 5.4, 10, 'wheel', F(fit='ew')), p='car_paint'), 'metal')

prop('chimney_pot', M((3, 0, 3, 13, 3, 13, 'terracotta_pot'), (4.6, 3, 4.6, 11.4, 13, 11.4, 'terracotta_pot'), (4, 13, 4, 12, 15, 12, {'u': 'loam', '*': 'terracotta_pot'}), p='terracotta_pot'), 'ceramic', kind='chimney')
