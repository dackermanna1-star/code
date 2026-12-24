"""Site plan (metres). Blender axes: +X east, +Y north, +Z up."""
ROAD = dict(y0=-20.7, y1=-13.3)            # Cutler Canal Rd, runs E-W
SIDE = dict(x0=20.8, x1=27.2)              # Eloise St, runs N from the T
DRIVES = [(-14.0, -6.5), (5.5, 13.0)]      # curb cuts on the main road (x ranges)
SDRIVE = (-3.0, 3.5)                       # curb cut on the side street (y range)
STORE = dict(x0=-9.0, x1=4.0, y0=4.0, y1=14.0, h=3.7, par=4.25)
BAY = dict(x0=4.0, x1=10.0, y0=4.0, y1=14.0)
WALK = dict(y0=2.4, z=0.15)
CANOPY = dict(x0=-10.0, x1=8.0, y0=-9.6, y1=-2.0, z=4.3, h=0.85)
ISL = dict(y=-5.8, w=1.15, a=(-8.3, -2.7), b=(0.7, 6.3)); PUMPS = [(-7.1, 1), (-3.9, 2), (1.9, 3), (5.1, 4)]
CANAL = dict(y0=20.6, y1=25.4, d=1.5)
NEAR = (-30.0, -28.0, 34.0, 28.0)          # ground map windows (x0,y0,x1,y1)
FAR = (-72.0, -54.0, 72.0, 46.0)
# asphalt / gravel areas other than the streets: (x0,y0,x1,y1)
LOTS = [(-18.2, -11.6, 19.6, 13.6), (-16.5, 13.0, 10.5, 18.6), (-13.5, -28.0, 9.0, -22.4), (-45.0, -30.5, -25.0, -22.4), (29.0, -10.8, 49.0, 9.0)]
