"""Download the CC0 source material (Poly Haven, ambientCG) and OFL fonts used by the build.
Usage: python fetch.py RAW_DIR"""
import sys, os, json, io, zipfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
raw = sys.argv[1]; os.makedirs(raw, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 asset-fetch'}
def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
        except Exception as e: err = e
    raise err
PH_TEX = '''linoleum_brown old_linoleum_flooring_01 distressed_painted_planks dirty_tiles snow_02 oak_veneer_01 white_maple_veneer
plywood wood_table_worn sapele_veneer_02 rusty_metal_02 cotton_jersey denim_fabric brown_leather rough_linen knitted_fleece dirt bark_willow
blue_metal_plate concrete_wall_006 white_bricks painted_plaster_wall wooden_panels'''.split()
ACG = '''PaintedPlaster002 PaintedPlaster004 PaintedPlaster017 Plaster001 Plaster007 WoodFloor051 OfficeCeiling001 PaintedWood008A PaintedWood004
PaintedMetal004 Fabric048 Paper001 Cork004 SurfaceImperfections013 SurfaceImperfections003 SurfaceImperfections015 Scratches005 Leaking004 Leaking008 Leaking002 Leaking006'''.split()
MODELS = '''television_02 vintage_microscope chemistry_set wall_clock plastic_broom potted_plant_01 potted_plant_02 potted_plant_04 dirty_football
marble_bust_01 korean_fire_extinguisher_01 metal_trash_can cassette_player vintage_electric_kettle trashbag cardboard_box_01 book_encyclopedia_set_01
pachira_aquatica_01 dustpan painted_wooden_stool stationery_supplies bunsen_burner pot_enamel_01'''.split()
HDRI = ['urban_courtyard_02', 'construction_yard']
def tex(n):
    d = f'{raw}/{n}'; os.makedirs(d, exist_ok=True)
    if os.path.exists(d+'/rough.jpg'): return n
    f = json.loads(get(f'https://api.polyhaven.com/files/{n}'))
    for key, out in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough')):
        open(f'{d}/{out}.jpg','wb').write(get(f[key]['1k']['jpg']['url']))
    return n
def acg(n):
    d = f'{raw}/{n}'
    if os.path.isdir(d) and os.listdir(d): return n
    os.makedirs(d, exist_ok=True)
    for kind in ('1K-JPG','1K-PNG'):
        try: z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={n}_{kind}.zip'))); break
        except Exception as e: z = None
    if z is None: return n+' FAILED'
    for i in z.namelist():
        b = os.path.basename(i)
        for k, o in (('Color','diff'),('NormalGL','nor'),('Roughness','rough'),('Opacity','alpha')):
            if k in b and b.lower().endswith(('jpg','png')): open(f'{d}/{o}{b[-4:].lower()}','wb').write(z.read(i))
    return n
def model(n):
    d = f'{raw}/{n}'
    if os.path.exists(d+'/done'): return n
    f = json.loads(get(f'https://api.polyhaven.com/files/{n}'))['gltf']['1k']['gltf']
    os.makedirs(d, exist_ok=True); open(f'{d}/{n}.gltf','wb').write(get(f['url']))
    for rel, v in f['include'].items():
        p = os.path.normpath(f'{d}/{rel}')
        if not p.startswith(os.path.normpath(d)): continue
        os.makedirs(os.path.dirname(p), exist_ok=True); open(p,'wb').write(get(v['url']))
    open(d+'/done','w').write('1'); return n
def hdri(n):
    p = f'{raw}/{n}.jpg'
    if not os.path.exists(p):
        f = json.loads(get(f'https://api.polyhaven.com/files/{n}')); open(p,'wb').write(get(f['tonemapped']['url']))
    return n
def safe(fn, n):
    try: return fn(n)
    except Exception as e: return f'{n} FAILED {e}'
with ThreadPoolExecutor(16) as ex:
    R = [ex.submit(safe, fn, n) for fn, L in ((tex,PH_TEX),(acg,ACG),(model,MODELS),(hdri,HDRI)) for n in L]
    for r in R:
        if 'FAILED' in r.result(): print(r.result())
# public-domain portraits for the literature room
PORT = ['Kiprensky_Pushkin.jpg','Mikhail_lermontov.jpg','NV_Gogol.png','L.N.Tolstoy_Prokudin-Gorsky.jpg','Chekhov_1898_by_Osip_Braz.jpg']
pd = raw+'/../portraits'; os.makedirs(pd, exist_ok=True)
for i,f in enumerate(PORT):
    if not os.path.exists(f'{pd}/{i}.img'): open(f'{pd}/{i}.img','wb').write(get(f'https://commons.wikimedia.org/w/index.php?title=Special:Redirect/file/{f}&width=500'))
print('fetched')
