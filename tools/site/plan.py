"""Ground plan of the pump works round the washroom. Same axes as the room: x right, y in, z up; the washroom door is at y = 0, the works lie at y < 0.
Everything downstream (walls, light, colliders, sound zones) is derived from this file."""
import math
# zone: x0, y0, x1, y1, z0, z1 (clear inside faces)
ZONES = dict(corr=(-4.0, -2.35, 11.0, -.15, 0, 2.72), hall=(2.4, -15.0, 22.4, -2.5, 0, 7.4), brk=(-4.0, -7.6, 2.2, -2.5, 0, 2.72), off=(-4.0, -7.6, 2.2, -2.5, 3.0, 5.6), sto=(-4.0, -12.0, 2.2, -7.75, 0, 2.85), ele=(-4.0, -15.0, 2.2, -12.15, 0, 2.85), yard=(4.4, -25.0, 22.4, -15.3, -.06, 8))
ZN = list(ZONES)
EAVE, RIDGE, YR = 5.4, 7.4, -8.75          # hall roof: eaves, ridge, ridge line
TRUSS = [7.4, 12.4, 17.4]                    # portal frames (plus both gable ends)
SUN = (-.50, -.62, .537)                     # towards the sun
_l = math.sqrt(sum(c * c for c in SUN)); SUN = tuple(c / _l for c in SUN)
roofz = lambda y: RIDGE - (RIDGE - EAVE) * abs(y - YR) / 6.25
# openings: wall id -> list of (a0, z0, a1, z1, kind, name); a runs along x or y in world units
DOORS = dict(
 wash=dict(wall="y0", a=(.75, 1.70), z=(0, 2.08)), hallA=dict(wall="yN", a=(9.0, 10.7), z=(0, 2.3)), brk=dict(wall="yN", a=(-1.7, -.8), z=(0, 2.05)),
 staff=dict(wall="xW", a=(-1.75, -.85), z=(0, 2.05)), fire=dict(wall="xF", a=(-1.95, -.65), z=(0, 2.1)), off=dict(wall="xH", a=(-3.85, -2.95), z=(3.0, 5.05)), sto=dict(wall="xH", a=(-11.6, -8.2), z=(0, 2.6)), ele=dict(wall="xH", a=(-14.2, -13.3), z=(0, 2.05)), dock=dict(wall="yS", a=(16.4, 19.8), z=(0, 3.6)))
# windows: (x or y range, z range, columns, rows, share of panes gone)
WIN = dict(
 yS=[(2.9, 1.9, 7.1, 4.9, 7, 5, .30), (7.9, 1.9, 12.1, 4.9, 7, 5, .42), (12.9, 1.9, 15.9, 4.9, 5, 5, .25), (20.3, 1.9, 22.0, 4.9, 3, 5, .2)],
 xE=[(-13.6, 3.2, -9.6, 5.0, 7, 3, .30), (-7.8, 3.2, -3.9, 5.0, 7, 3, .24)],
 yNh=[(11.9, 3.2, 16.9, 4.9, 8, 3, .2), (17.9, 3.2, 21.9, 4.9, 7, 3, .3)],
 xH=[(-14.2, 3.3, -8.4, 5.0, 10, 3, .28)],
 xWs=[(-11.1, 1.95, -8.9, 2.62, 5, 1, .55)],
 xWb=[(-6.9, .95, -5.3, 2.25, 3, 3, .12), (-4.7, .95, -3.1, 2.25, 3, 3, .22)], xWo=[(-6.9, 4.0, -5.3, 5.2, 3, 3, .3), (-4.7, 4.0, -3.1, 5.2, 3, 3, 0)], xHo=[(-7.2, 4.0, -4.3, 5.1, 6, 2, .2)],
 y0=[(5.6, 1.72, 6.8, 2.42, 3, 1, 0), (7.3, 1.72, 8.5, 2.42, 3, 1, .34), (9.1, 1.72, 10.3, 2.42, 3, 1, 0)])
# roof lights: x0, x1 (strip), y0, y1; state
SKY = [(4.35, 5.45, -13.7, -9.9), (4.35, 5.45, -7.6, -4.0), (9.35, 10.45, -7.6, -4.0), (14.35, 15.45, -13.7, -9.9), (14.35, 15.45, -7.6, -4.0), (19.35, 20.45, -13.7, -9.9), (19.35, 20.45, -7.6, -4.0)]
CSKY = [(-2.8, -1.6, -1.90, -.80, 0), (3.2, 4.4, -1.90, -.80, 1), (7.4, 8.6, -1.90, -.80, 0)]   # corridor roof lights: x0, x1, y0, y1, gone
HOLE = (8.7, 11.3, -14.5, -11.7)             # sheets gone from the south slope; the rain has come in here for years
PIT = (13.6, -9.7, 17.0, -7.5)               # flooded test tank, brim full
GAL = (2.4, -7.6, 3.7, -2.5, 3.0)            # gallery in front of the office
STAIR = (3.7, -3.68, 8.05, -2.6, 16)         # x at the top, y0, x at the foot, y1, risers
# walkable tops: x0, y0, x1, y1, z at x0, z at x1
WALK = [(-9, -26, 24, 1, 0, 0), (4.4, -25.4, 22.4, -15.35, -.06, -.06), (-4.2, -7.7, 3.7, -2.4, 3.0, 3.0), (3.7, -3.75, 8.05, -2.45, 3.0, 0.0)]
