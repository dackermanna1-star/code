"""Download every third-party asset into $WORK (default ./work) and extract the rider's base body to body.npz."""
import concurrent.futures as cf, glob, json, os, subprocess, zipfile
W = os.path.realpath(os.environ.get('WORK', 'work')); UA = 'blender-scene-script'
MODELS = {'2k': 'horse_statue_01 namaqualand_cliff_02 grass_medium_01 grass_medium_02 shrub_01 shrub_02 shrub_03 shrub_04 nettle_plant '
                'wild_rooibos_bush rock_moss_set_01 dry_branches_medium_01 rock_face_02 modular_fort_01'.split(),
          '1k': 'island_tree_01 island_tree_02 tree_small_02 searsia_burchellii mountainside'.split()}
TEX = 'castle_wall_slates grey_roof_tiles_02 forest_ground_04 cliff_side leafy_grass'.split()
HBM = 'https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip'

def get(url, out):
    if os.path.exists(out) and os.path.getsize(out): return
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(['curl', '-sfL', '--retry', '3', '-A', UA, url, '-o', out], check=True)

def api(a): return json.loads(subprocess.run(['curl', '-sf', '--retry', '3', '-A', UA, f'https://api.polyhaven.com/files/{a}'], capture_output=True, check=True).stdout)

def model(a, res):
    b = api(a)['blend']; b = b[res if res in b else sorted(b)[0]]['blend']; root = f'{W}/ph/{a}'; out = [(b['url'], f'{root}/{a}.blend')]
    for p, x in b.get('include', {}).items():
        t = os.path.realpath(f'{root}/{p}'); assert t.startswith(root + '/'), p
        out.append((x['url'], t))
    return out

def tex(a):
    j = api(a); return [(j[k]['2k']['jpg']['url'], f'{W}/tex/{a}_{s}.jpg') for k, s in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('Rough', 'rough'), ('Displacement', 'disp')) if k in j]

def body():
    import bpy, numpy as np
    with bpy.data.libraries.load(glob.glob(W + '/hbm/*/*.blend')[0]) as (a, b): b.objects = ['GEO-body_male_realistic']
    m = b.objects[0].data; m.calc_loop_triangles(); V = np.array([v.co for v in m.vertices]); V -= [(V[:, 0].min() + V[:, 0].max()) / 2, 0, V[:, 2].min()]
    np.savez(W + '/body.npz', V=V, F=np.array([t.vertices[:] for t in m.loop_triangles]))

if __name__ == '__main__':
    with cf.ThreadPoolExecutor(12) as ex:
        jobs = [ex.submit(model, a, r) for r, l in MODELS.items() for a in l] + [ex.submit(tex, a) for a in TEX]
        files = [f for j in jobs for f in j.result()] + [(HBM, W + '/hbm.zip')]
        list(ex.map(lambda f: get(*f), files))
    zipfile.ZipFile(W + '/hbm.zip').extractall(W + '/hbm'); body(); print(len(files), 'files in', W)
