"""Import scanned/CC props with Blender -> raw/build/props/<name>.npz + packed textures web/assets/tex/p_*.
usage: props.py [names...]   (parallel: run several with disjoint names)"""
import sys, os, re, json, hashlib, math
import numpy as np
from texlib import RAW, OUT, BUILD, ROOT
from PIL import Image
PD = f'{BUILD}/props'; os.makedirs(PD, exist_ok=True)
MO, OB = f'{RAW}/models', f'{RAW}/objaverse'
def ph(n, **k): return dict(src=f'{MO}/{n}/{n}.gltf', **k)
def ob(n, **k): return dict(src=f'{OB}/{n}.glb', **k)
CAR = dict(veh=True, tris=15000, tex=512)
P = {
 'trashcan': ph('metal_trash_can', only=r'^metal_trash_can(_handle.*)?$', tris=2200), 'trashcan_r': ph('metal_trash_can', only=r'rust(_handle.*)?$', tris=2200), 'trashlid': ph('metal_trash_can', only=r'^metal_trash_can_lid$', tris=700, tex=256),
 'trashbag': ph('trashbag', tris=2600), 'cardbox': ph('cardboard_box_01', tris=1400), 'tyre': ph('old_tyre', tris=1700, flat=True), 'chair': ph('plastic_monobloc_chair_01', tris=3300), 'camera1': ph('security_camera_01', tris=1800, tex=256, wall=True), 'camera2': ph('security_camera_02', tris=1800, tex=256, wall=True),
 'powerbox': ph('power_box_01', tris=2400, tex=512, wall=True), 'utilbox1': ph('utility_box_01', tris=2400), 'utilbox2': ph('utility_box_02', tris=2800), 'cigpack': ph('cigarette_pack', only='main|foil', tris=700, tex=256), 'lighter': ph('vintage_lighter', tris=500, tex=256), 'wetfloor': ph('WetFloorSign_01', tex=512),
 'register': ph('CashRegister_01', only='body', tris=7000, tex=1024), 'regdrawer': ph('CashRegister_01', only='drawer', tris=1000, tex=1024, wall=True), 'plasticbroom': ph('plastic_broom', only='', tris=1800, tex=256), 'broom': ph('wooden_broom', tris=1600, tex=256), 'dustpan': ph('dustpan', tris=800, tex=256), 'handtruck': ph('hand_truck', tris=2600, tex=512), 'plunger': ph('plunger', tris=700, tex=256),
 'bleach': ph('bleach_bottle', tris=800, tex=512), 'cleaner1': ph('all_purpose_cleaner', tris=900, tex=512), 'draino': ph('drain_cleaner', tris=700, tex=256), 'extinguisher': ph('korean_fire_extinguisher_01', tris=2600, tex=512), 'microwave': ph('vintage_microwave', only='', tris=4000), 'steelshelf': ph('steel_frame_shelves_01', s=.1, tris=2600, tex=512), 'wornrack': ph('worn_metal_rack', tris=3200, tex=512),
 'hydrant': ph('fire_hydrant', tris=3600, tex=512), 'propane': ph('propane_tank', tris=900, tex=512), 'manhole': ph('water_manhole_cover', tris=1200, tex=512), 'branches': ph('dry_branches_medium_01', tris=3200, tex=512), 'coveredcar': ph('covered_car', tris=7000, tex=1024), 'crate1': ph('plastic_crate_01', tris=2200, tex=512), 'crate2': ph('plastic_crate_02', tris=2000, tex=512), 'crate3': ph('plastic_crate_03', tris=2400, tex=512),
 'gallon': ph('plastic_bottle_gallon', tris=1200, tex=512), 'seclight': ph('security_light', tris=1200, tex=256, wall=True), 'walllamp': ph('industrial_wall_lamp', tris=1300, tex=512, wall=True), 'rat': ph('street_rat', tris=2600, tex=512), 'hosereel': ph('garden_hose_wall_mounted_01', tris=3000, tex=512, wall=True), 'clipboard': ph('clipboard', tris=800, tex=512), 'pencup': ph('stationery_supplies', only='pencilcup|pencil_used|pen_red', tris=900, tex=256),
 'cleaner5l': ph('multi_cleaner_5_litre', tris=900, tex=512), 'cleaner2': ph('multi_cleaner_bottle', tris=900, tex=256), 'spraycan': ph('lubricant_spray', tris=700, tex=256), 'oiltin': ph('oil_tin', tris=700, tex=256), 'jerrycan': ph('plastic_jerrycan', tris=1400, tex=512), 'bananas': ph('bananas', only='', tris=1500, tex=512), 'lime': ph('food_lime_01', only='', tris=600, tex=256), 'woodchair': ph('painted_wooden_chair_01', tex=512), 'stool': ph('metal_stool_01', tris=1500, tex=256),
 'tv': ph('Television_01', tex=512), 'boombox': ph('boombox', tris=2400, tex=512), 'woodcrate': ph('wooden_crate_01', tris=1200, tex=512), 'wheelrim': ph('rusted_wheel_rim_01', tris=1800, tex=512), 'football': ph('dirty_football', tris=900, tex=256), 'gnome': ph('garden_gnome', tris=1800, tex=256), 'planter': ph('planter_box_01', tris=1000, tex=512), 'cement': ph('cement_bag', tex=512), 'splitac': ph('exterior_aircon_unit', tris=2600, tex=512, wall=True),
 'shrubA': ph('shrub_02', only='_a$', tris=5200, tex=1024, plant=True), 'shrubB': ph('shrub_02', only='_c$', tris=6200, tex=1024, plant=True), 'shrubC': ph('shrub_02', only='_d$', tris=3800, tex=1024, plant=True), 'bush1': ph('shrub_03', only='_a$', tris=1500, tex=512, plant=True), 'bush2': ph('shrub_04', only='', first=1, tris=2500, tex=512, plant=True), 'weed1': ph('weed_plant_02', only='_a_LOD0', tris=1100, tex=512, plant=True), 'weed2': ph('weed_plant_02', only='_b_LOD0', tris=900, tex=512, plant=True), 'weed3': ph('weed_plant_02', only='_d_LOD0', tris=700, tex=512, plant=True),
 'dandelion1': ph('dandelion_01', only='_c_LOD0', tris=1500, tex=512, plant=True), 'dandelion2': ph('dandelion_01', only='_e_LOD0', tris=1200, tex=512, plant=True), 'nettle': ph('nettle_plant', only='tall_a_LOD0', tris=1800, tex=512, plant=True, s=2.2), 'fern': ph('fern_02', first=1, tris=2400, tex=512, plant=True),
 'sedan_g': ob('892b2684', L=5.15, **CAR), 'sedan_k': ob('8509a7f8', L=5.1, **CAR), 'wagon': ob('aa0becb6', L=5.2, **CAR), 'pickup78': ob('30700a84', L=4.9, **CAR), 'pickup85': ob('67beae18', L=4.75, drop='Rollbar|bars', **CAR), 'suv': ob('2866efdf', L=4.35, **CAR), 'boxtruck': ob('cbc508a5', L=6.7, **CAR),
 'dumpster': ob('15e01b41', only='^Dumpster\\.', tex=1024, W=2.05, yaw=0), 'dumplidL': ob('15e01b41', only='Lid_Left', tex=1024, W=2.05, wall=True, piv='lid'), 'dumplidR': ob('15e01b41', only='Lid_Right', tex=1024, W=2.05, wall=True, piv='lid'), 'icebox': ob('ef3e64b3', tex=1024, H=1.75), 'newsbox': ob('29cca5a8', tex=512, H=1.22), 'phonepost': ob('9b930054', tex=512, H=1.6),
 'cart': ob('b96f8964', H=1.0), 'toilet': ob('389d5427', tex=1024, H=.76), 'coffeemaker': ob('383923d4', H=.42, tex=512, tris=3000), 'trashbags2': ob('9e769751', H=.62, tex=1024), 'palmA': ob('557ea8d4', H=11.0, tex=1024, plant=True), 'palmB': ob('24bc514a', H=13.0, tris=5200, tex=1024, plant=True), 'palmC': ob('00f2b57d', H=3.4, tris=4000, tex=512, plant=True),
}
def main(names):
    import bpy
    from mathutils import Matrix, Vector
    def find_img(sock, depth=0):
        if not sock.is_linked or depth > 8: return None
        n = sock.links[0].from_node
        if n.type == 'TEX_IMAGE': return n.image
        for i in n.inputs:
            r = find_img(i, depth+1)
            if r: return r
    cache = {}
    def pix(im, size=None):
        if im.name not in cache: w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); cache[im.name] = np.clip(a.reshape(h, w, 4)[::-1], 0, 1)
        a = cache[im.name]; 
        if size and (a.shape[0] != size or a.shape[1] != size): a = np.dstack([np.asarray(Image.fromarray(a[..., c]).resize((size, size), Image.LANCZOS)) for c in range(4)])
        return np.clip(a, 0, 1)
    def material(m, spec, name):
        b = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
        if b is None: return dict(tex=None, col=[.5]*3, r=.6, metal=0)
        g = lambda k: b.inputs[k]; bi, ni, ri, ai = find_img(g('Base Color')), find_img(g('Normal')), find_img(g('Roughness')), find_img(g('Alpha')); ei = find_img(g('Emission Color')); T = min(spec.get('tex', 1024), 1024)
        d = dict(tex=None, col=[float(x) for x in g('Base Color').default_value[:3]] if not bi else [1, 1, 1], r=float(g('Roughness').default_value) if not ri else 1.0, metal=float(g('Metallic').default_value) if not ri else 1.0, a=float(g('Alpha').default_value))
        if bi:
            src = max(bi.size); size = min(T, max(64, 2**int(round(math.log2(max(src, 1)))))); C = pix(bi, size); A = C[..., 3].copy(); col = C[..., :3].copy(); rough = np.full((size, size), d['r'], np.float32); met = np.zeros((size, size), np.float32)
            if ri: RM = pix(ri, size); rough = RM[..., 1]; met = RM[..., 2] if g('Metallic').is_linked else met; col = col*(1-.7*(1-RM[..., :1])) if RM[..., 0].std() > .02 else col
            N = pix(ni, size) if ni else np.dstack([np.full((size, size), .5)]*2+[np.ones((size, size))]*2); alpha = bool(ai) and A.min() < .5
            if ai and ai is not bi: A = pix(ai, size)[..., 0]; alpha = True
            key = hashlib.md5((bi.name+str(size)+(ri.name if ri else str(d['r']))+(ni.name if ni else '')+str(C[::37, ::41].sum())).encode()).hexdigest()[:8]; d['metal'] = 0.0; mv = met.std() > .08 and .04 < met.mean() < .96
            if not mv and met.mean() > .5: d['metal'] = 1.0
            a = A if alpha else (1-.5*(met > .5) if mv else None); rgba = np.dstack([col]+([a] if a is not None else [])); im = Image.fromarray((rgba*255+.5).clip(0, 255).astype(np.uint8)); p = f'{OUT}/p_{key}_d.webp'
            if alpha:   # bleed colour into transparent texels
                from scipy import ndimage as nd; mm = A > .4; ix = nd.distance_transform_edt(~mm, return_distances=False, return_indices=True); q = np.asarray(im).copy(); q[..., :3] = q[ix[0], ix[1], :3]; im = Image.fromarray(q)
            im.save(p, quality=84, exact=True) if a is not None else im.save(p, quality=84); n8 = np.dstack([N[..., 0], N[..., 1], rough]); Image.fromarray((n8*255+.5).clip(0, 255).astype(np.uint8)).save(f'{OUT}/p_{key}_n.jpg', quality=86, subsampling=0)
            d.update(tex='p_'+key, r=1.0, alpha=bool(alpha), mvar=bool(mv), avg=[float(x) for x in (col[A > .4] if alpha else col.reshape(-1, 3)).mean(0)])
        return d
    def one(name):
        s = P[name]; bpy.ops.wm.read_factory_settings(use_empty=True); cache.clear(); bpy.ops.import_scene.gltf(filepath=s['src']); vl = bpy.context.view_layer; vl.update(); ob_ = [o for o in bpy.context.scene.objects if o.type == 'MESH' and len(o.data.polygons)]
        allpts = np.array([list(o.matrix_world@Vector(c)) for o in ob_ for c in o.bound_box]); ext = allpts.max(0)-allpts.min(0)
        if s.get('drop'): ob_ = [o for o in ob_ if not re.search(s['drop'], o.name)]
        if s.get('only'): ob_ = [o for o in ob_ if re.search(s['only'], re.sub(r'\.\d+$', '', o.name) if '\\.' not in s['only'] else o.name)]
        if s.get('first'): ob_ = sorted(ob_, key=lambda o: o.name)[:s['first']]
        veh = s.get('veh'); assert ob_, name
        if veh: ob_ = [o for o in ob_ if not re.search('Engine|Transfer|suspension|exhaust|gearknob|Rarview|sweeper|Brakes', o.name, re.I)]
        pre = Matrix.Identity(4)
        if veh:
            long_x = ext[0] > ext[1]; h = [o for o in bpy.context.scene.objects if o.type == 'MESH' and re.search(r'headlight|^lights_lights', o.name, re.I)]; ctr = (allpts.max(0)+allpts.min(0))/2
            if name == 'suv': hp = [np.array(o.matrix_world@v.co) for o in ob_ if 'light_dust_bottom' in o.name for v in o.data.vertices]
            else: hp = [np.array(o.matrix_world@v.co) for o in h for v in o.data.vertices]
            fw = np.mean(hp, 0)-ctr; ax = 0 if long_x else 1; ang = (0 if fw[0] > 0 else math.pi) if ax == 0 else (-math.pi/2 if fw[1] > 0 else math.pi/2); pre = Matrix.Rotation(ang, 4, 'Z'); sc = s['L']/max(ext[0], ext[1])
        elif 'L' in s: sc = s['L']/max(ext[:2])
        elif 'H' in s: q = np.array([list(o.matrix_world@v.co) for o in ob_ for v in o.data.vertices]); sc = s['H']/(q[:, 2].max()-q[:, 2].min())
        elif 'W' in s: sc = s['W']/2.36
        else: sc = s.get('s', 1)
        parts, tot = {}, sum(len(o.data.polygons) for o in ob_); dg = None
        ntri = sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in ob_); ratio = min(1, s.get('tris', 1e9)/max(1, ntri))
        for o in ob_:
            o.data.materials  # keep
            if ratio < .97 and len(o.data.polygons) > 60:
                if s.get('plant') and ntri > s['tris']*1.2: pass
                else: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
        dg = bpy.context.evaluated_depsgraph_get()
        for o in ob_:
            e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); nt = len(me.loop_triangles)
            if not nt: continue
            t = np.empty(nt*3, np.int32); me.loop_triangles.foreach_get('loops', t); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); cn = np.empty(len(me.loops)*3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); uv = np.zeros(len(me.loops)*2, np.float32)
            if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2); mi = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', mi); Mx = np.array(pre@o.matrix_world); N3 = np.linalg.inv(Mx[:3, :3]).T; flip = np.linalg.det(Mx[:3, :3]) < 0; t = t.reshape(-1, 3); t = t[:, ::-1] if flip else t
            if s.get('plant') and ratio < .8:   # thin foliage: drop whole leaf islands, enlarge the survivors
                import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components; ve = lv[t]; nv = len(co); g = sp.coo_matrix((np.ones(len(ve)*2), (np.r_[ve[:, 0], ve[:, 1]], np.r_[ve[:, 1], ve[:, 2]])), (nv, nv)); k, lab = connected_components(g, False); rs = np.random.default_rng(1); cnt = np.bincount(lab[ve[:, 0]], minlength=k); keep = (rs.random(k) < ratio*1.05) | (cnt > cnt.max()*.5); gr = 1/math.sqrt(max(ratio, .12)); cen = np.stack([np.bincount(lab, co[:, i], k)/np.maximum(np.bincount(lab, minlength=k), 1) for i in range(3)], 1); big = cnt > cnt.max()*.5; f = np.where(big, 1, min(gr, 1.9)); co = cen[lab]+(co-cen[lab])*f[lab][:, None]; t = t[keep[lab[ve[:, 0]]]]; mi = mi[keep[lab[ve[:, 0]]]]
            Pn = (np.c_[co, np.ones(len(co))]@Mx.T)[:, :3][lv]*sc; Nn = cn@N3.T; Nn /= np.linalg.norm(Nn, axis=1)[:, None]+1e-9
            for k in np.unique(mi):
                mt = o.data.materials[k] if k < len(o.data.materials) else None; tag = ''
                if veh:
                    q = (o.name+' '+(mt.name if mt else '')).lower(); tag = 'wheel' if re.search('^wheel', o.name, re.I) else ('head' if re.search(r'headlight_?glass|^lights_glass', q) else ('tail' if re.search('stoplight|brakelight|taillights_glass', q) else ('glass' if ('glass' in q and 'rim' not in q and 'turn' not in q and 'reverse' not in q and 'rollbar' not in q) else ('body' if re.search(r'body|body_colou?r', mt.name if mt else '', re.I) and mt and find_img(mt.node_tree.nodes['Principled BSDF'].inputs['Base Color']) is None else ''))))
                    if name == 'suv' and 'light_dust_headlights' in o.name: tag = 'lightsall'
                tt = t[mi == k]; u, inv = np.unique(tt, return_inverse=True); parts.setdefault((tag, mt.name if mt else '-'), []).append((Pn[u], Nn[u], uv[u], inv.reshape(-1, 3)))
            e.to_mesh_clear()
        A = np.concatenate([p[0] for v in parts.values() for p in v]); lo, hi = A.min(0), A.max(0); off = np.zeros(3) if s.get('wall') else np.array([(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2]])
        out, npz, tr = [], {}, 0
        def emit(tag, mk, L_, piv=None):
            nonlocal tr
            n0 = 0; Q = [[], [], [], []]
            for p, n, u, t in L_: Q[0].append(p); Q[1].append(n); Q[2].append(u); Q[3].append(t+n0); n0 += len(p)
            p, n, u, t = map(np.concatenate, Q); p = p-off; q = np.round(np.c_[p*2e4, n*127, u*8192]).astype(np.int64); _, fi, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); p, n, u, t = p[fi], n[fi], u[fi], inv.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
            if piv is not None: p = p-piv
            i = len(out); npz.update({f'P{i}': p.astype(np.float32), f'N{i}': n.astype(np.float32), f'U{i}': u.astype(np.float32), f'T{i}': t.astype(np.int32)}); tr += len(t); out.append(dict(tag=tag, mat=mats[mk], piv=None if piv is None else [float(x) for x in piv]))
        mats = {k: material(bpy.data.materials.get(k), s, name) for k in {k for _, k in parts}}
        for (tag, mk), L_ in sorted(parts.items()):
            if tag == 'wheel':
                p = np.concatenate([x[0] for x in L_]); c = (lo+hi)/2
                for qx in (1, -1):
                    for qy in (1, -1):
                        sel = []
                        for a, n, u, t in L_:
                            m = a[t].mean(1); k = (np.sign(m[:, 0]-c[0]) == qx) & (np.sign(m[:, 1]-c[1]) == qy)
                            if k.any(): sel.append((a, n, u, t[k]))
                        if sel: v = np.concatenate([a[t.ravel()] for a, n, u, t in sel])-off; w_ = (v.min(0)+v.max(0))/2; emit(f'wheel{"F" if qx > 0 else "R"}{"L" if qy > 0 else "R"}', mk, [(a, n, u, t) for a, n, u, t in sel], w_)
            else: emit(tag, mk, L_)
        np.savez_compressed(f'{PD}/{name}.npz', **npz); json.dump(dict(parts=out, lo=(lo-off).tolist(), hi=(hi-off).tolist(), tris=tr, plant=bool(s.get('plant')), veh=bool(veh)), open(f'{PD}/{name}.json', 'w')); print('PROP', name, 'dim', np.round(hi-lo, 2).tolist(), 'tris', tr, 'parts', len(out), 'tags', sorted({o['tag'] for o in out if o['tag']}) if veh else '', flush=True)
    import traceback
    for name in names:
        try: one(name)
        except Exception as e: print('PROPERR', name, type(e).__name__, str(e)[:120], traceback.extract_tb(e.__traceback__)[-1].lineno, flush=True)
if __name__ == '__main__': main(sys.argv[1:] or list(P))
