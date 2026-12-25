"""Poly Haven CC0 props -> decimated meshes sharing one texture atlas; plus a dog. Writes GLB-free pieces into props.bin"""
import bpy, bmesh, requests, os, sys, io, json, gzip, struct, numpy as np, concurrent.futures as cf, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from PIL import Image
C = os.environ.get('PH', '/tmp/claude-0/s/802124868758/scratchpad/ph')+'/mod'; os.makedirs(C, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__))
L = dict(fire_hydrant=900, potted_plant_01=2600, potted_plant_04=2200, modern_arm_chair_01=1600, sofa_02=2200, hand_truck=1500, metal_trash_can=900, trashbag=700, utility_box_01=700, modern_coffee_table_01=900, WetFloorSign_01=400, garden_gnome=1500, painted_wooden_bench=800, planter_box_01=700, concrete_road_barrier=300, korean_fire_extinguisher_01=900, wall_clock=600, rubber_boots=2600, plastic_crate_01=900, wicker_basket_01=1100, shrub_02=1400, fern_02=1500, standing_chalkboard_01=600, exterior_aircon_unit=700)
def files(i):
    d = f'{C}/{i}'; os.makedirs(d+'/textures', exist_ok=True); j = requests.get(f'https://api.polyhaven.com/files/{i}', timeout=30).json(); g = j['gltf']['1k']['gltf']; f = f'{d}/{i}.gltf'
    if not os.path.exists(f): open(f, 'wb').write(requests.get(g['url'], timeout=60).content)
    for k, v in g['include'].items():
        if any(q in k for q in ('_nor_gl_1k', '_arm_1k', '_rough_1k')) and k.endswith('jpg'): Image.new('RGB', (4, 4), (128, 128, 255)).save(f'{d}/{k}'); continue
        if not os.path.exists(f'{d}/{k}') or os.path.getsize(f'{d}/{k}') != v['size']: open(f'{d}/{k}', 'wb').write(requests.get(v['url'], timeout=90).content)
    return i, sum(v['size'] for v in g['include'].values())//1024
with cf.ThreadPoolExecutor(12) as ex: print(list(ex.map(files, L)), flush=True)
TS, NX = 512, 8; tiles = []; out = {}; arr = dict(P=[], N=[], U=[], I=[]); nv = ni = 0
for name, tri in L.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{C}/{name}/{name}.gltf'); ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    tot = sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in ms); P, N, U, I = [], [], [], []; b = 0
    for o in ms:
        bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tri/tot); o.modifiers.new('t', 'TRIANGULATE'); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = bpy.data.meshes.new_from_object(e); me.transform(o.matrix_world); uv = me.uv_layers[0].data; mt = {}
        for si, sl in enumerate(o.material_slots):
            im = next((n.image for n in sl.material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and ('diff' in n.image.name or 'col' in n.image.name.lower())), None)
            if im is None: mt[si] = -1; continue
            f = bpy.path.abspath(im.filepath) or f'{C}/{name}/textures/{im.name}'
            if not os.path.exists(f): f = next(f'{C}/{name}/textures/{q}' for q in os.listdir(f'{C}/{name}/textures') if im.name.split('.')[0] in q)
            if f not in tiles: tiles.append(f)
            mt[si] = tiles.index(f)
        for p in me.polygons:
            t = mt.get(p.material_index, -1)
            if t < 0: continue
            q = [uv[l].uv for l in p.loop_indices]; mu, mv = math.floor(sum(x[0] for x in q)/3), math.floor(sum(x[1] for x in q)/3)
            for l, x in zip(p.loop_indices, q):
                v = me.vertices[me.loops[l].vertex_index]; n = me.corner_normals[l].vector; P.append((v.co.x, v.co.z, -v.co.y)); N.append((n.x, n.z, -n.y)); a, c = min(.997, max(.003, x[0]-mu)), min(.997, max(.003, x[1]-mv)); U.append(((t % NX+a)/NX, t//NX+1-c)); I.append(b); b += 1
    P, N, U = np.array(P), np.array(N), np.array(U); P -= [(P[:, 0].min()+P[:, 0].max())/2, P[:, 1].min(), (P[:, 2].min()+P[:, 2].max())/2]; out[name] = (P, N, U); print(name, len(P)//3, P.max(0)-P.min(0), flush=True)
rows = -(-len(tiles)//NX); A = Image.new('RGB', (NX*TS, rows*TS)); 
for k, f in enumerate(tiles): A.paste(Image.open(f).convert('RGB').resize((TS, TS), Image.LANCZOS), (k % NX*TS, k//NX*TS))
AL = Image.new('L', A.size, 255)
for k, f in enumerate(tiles):
    i = f.split('/')[-3]
    if any(s in i for s in ('plant', 'shrub', 'fern')) and 'pot_' not in f:
        j = requests.get(f'https://api.polyhaven.com/files/{i}', timeout=30).json(); a = next((q for q in j if 'alpha' in q.lower()), None)
        if a: u = j[a]['1k'].get('png', j[a]['1k'].get('jpg'))['url']; AL.paste(Image.open(io.BytesIO(requests.get(u, timeout=60).content)).convert('L').resize((TS, TS)), (k % NX*TS, k//NX*TS))
A.putalpha(AL); A.save(HERE+'/../game/tex/props.webp', quality=80, method=4); print('atlas', A.size, len(tiles), os.path.getsize(HERE+'/../game/tex/props.webp')//1024, 'KB')
meta = {}
for k, (P, N, U) in out.items():
    U = U/[1, rows]; key = np.c_[np.round(P*2000), np.round(N*40), np.round(U*8000)].astype(int); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); lo = P.min(0); s = np.maximum(np.ptp(P, 0), 1e-5); ix = inv.ravel()
    arr['P'].append(np.round((P[f]-lo)/s*65535).astype(np.uint16)); arr['N'].append(np.round(N[f]*127).astype(np.int8)); arr['U'].append(np.round(U[f]*65535).astype(np.uint16)); arr['I'].append(ix.astype(np.uint16)); meta[k] = dict(v=[nv, len(f)], i=[ni, len(ix)], lo=lo.round(4).tolist(), s=s.round(4).tolist()); nv += len(f); ni += len(ix)
head = dict(meta=meta, arrays={}); body = b''
for k, a in arr.items(): a = np.concatenate(a); a = np.ascontiguousarray(a.T if a.ndim > 1 else a); body += b'\0'*((-len(body)) % 8); head['arrays'][k] = [a.dtype.name, len(body), a.size]; body += a.tobytes()
h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*((-(len(h)+4)) % 8); z = gzip.compress(struct.pack('<I', len(h))+h+body, 9, mtime=0); open(HERE+'/../game/data/props.bin', 'wb').write(z); print('props.bin', len(z)//1024, 'KB')
