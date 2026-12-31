"""NOBODY MISSING, episode 1: The Warehouse Note. Order of scenes + ambience/score beds."""
from kit import *
import kit
_b = None
COVER = 's303 s313 s322 s326 s501 s505 s602 s607 s702 s703 s1201 s1204 s1308 s905'.split()
def build():
    global _b
    if _b: return _b
    from scn import s0, s3, s4, s8, s12
    kit.SHOTS.clear(); s0.build(); s3.build(); s4.build(); s8.build(); s12.build(); _b = list(kit.SHOTS)
    for s in _b:
        if s.id in COVER: kit.cover(s)
    return _b
def beds(at, end):
    T = lambda i: at[i]; return [
    ('underwater', T('s006') - .5, T('s101') - .2, .5, .6, .3), ('mus_title', T('s101') - .4, T('s201') + .8, .9, .05, 1.6), ('hum', T('s302'), T('s501') - .1, .05, .5, .3), ('mus_school', T('s303'), T('s314') + .2, .46, .5, .6), ('drone_low', T('s316') + .6, T('s318'), .5, 1.2, .05), ('mus_curious', T('s322') + 1., T('s401'), .45, 1., .6), ('room', T('s501'), T('s601'), .2, .3, .3), ('mus_drive', T('s505'), T('s607') + 3., .45, 1.5, 2.),
    ('rain_out', T('s701'), T('s801'), .35, .8, .3), ('drone_low', T('s701'), T('s801') + 1, .5, 2., 1.), ('warehouse', T('s801'), T('s1201'), .75, 1.5, .1), ('mus_rooms', T('s802') - .2, T('s812'), .6, 1.5, 3.), ('strings_hi', T('s813'), T('s901') + 2, .2, 1., 1.5), ('mus_mirror', T('s904') + 2., T('s1001') + .2, .6, 2.5, .3), ('drone_low', T('s1002'), T('s1101'), .55, 1.5, .1), ('mus_run', T('s1101') - .1, T('s1105') + .3, .7, .05, .8), ('drone_low', T('s1105'), T('s1201') + 4, .4, 1., 2.),
    ('mus_home', T('s1302'), T('s1311') - .3, .47, 2., 1.2), ('rain_out', T('s1301'), T('s1401'), .08, .4, .1), ('mus_end', T('s1401') + 1.6, T('s1403') + .3, .7, .3, .8), ('warehouse', T('s1403'), end, .5, .3, .05)]
