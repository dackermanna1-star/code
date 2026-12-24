#!/usr/bin/env python3
"""Download the CC0 source material (Poly Haven + ambientCG) used by the bake scripts.

    python3 tools/fetch_sources.py <raw_dir>

Nothing here is needed to *run* the simulator - the processed results live in assets/.
"""
import json, os, sys, subprocess, urllib.request, concurrent.futures as cf, zipfile

RAW = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'raw')
UA = {'User-Agent': 'asset-fetch/1.0'}

TEXTURES = {  # poly haven surface -> resolution
    'leafy_grass': '2k', 'forrest_ground_01': '2k', 'forest_leaves_04': '2k', 'forest_leaves_02': '2k',
    'rock_face_03': '2k', 'aerial_rocks_02': '2k', 'forest_ground_04': '2k', 'burned_ground_01': '2k',
    'jolcham_oak_bark_01': '2k', 'tree_bark_03': '2k', 'trident_maple_bark': '2k', 'dark_rock': '2k',
}
MODELS = ['rock_moss_set_01', 'rock_moss_set_02', 'boulder_01', 'fern_02', 'dead_tree_trunk',
          'dead_tree_trunk_02', 'tree_stump_01', 'tree_stump_02', 'dry_branches_medium_01',
          'shrub_04', 'shrub_01', 'nettle_plant', 'weed_plant_02', 'dandelion_01', 'flower_ursinia',
          'grass_medium_01']
LEAFSETS = ['LeafSet014', 'LeafSet016', 'LeafSet024']


def get(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 0:
        return dst
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    for attempt in range(4):
        r = subprocess.run(['curl', '-sfL', '-m', '600', '-H', 'User-Agent: asset-fetch/1.0', '-o', dst + '.part', url])
        if r.returncode == 0:
            os.replace(dst + '.part', dst)
            return dst
    raise RuntimeError(url)


def api(path):
    return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/' + path, headers=UA)))


jobs = []
for name, res in TEXTURES.items():
    f = api('files/' + name)
    for m in ('Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'):
        if m in f and res in f[m]:
            jobs.append((f[m][res]['jpg' if 'jpg' in f[m][res] else 'png']['url'], f'{RAW}/tex/{name}/{m}.jpg'))
for name in MODELS:
    f = api('files/' + name)['gltf']['1k']['gltf']
    jobs.append((f['url'], f'{RAW}/models/{name}/{name}.gltf'))
    for rel, inc in f['include'].items():
        jobs.append((inc['url'], f'{RAW}/models/{name}/{rel}'))
    # the jpg glTF drops opacity: take the separate alpha map where the asset has one
    allf = api('files/' + name)
    for k, v in allf.items():
        if k.lower() == 'alpha' and '1k' in v:
            jobs.append((v['1k']['png']['url'], f'{RAW}/models/{name}/textures/{name}_alpha_1k.png'))
    inc = allf.get('blend', {}).get('1k', {}).get('blend', {}).get('include', {})
    for rel, i in inc.items():
        if '_alpha_' in rel:
            jobs.append((i['url'], f'{RAW}/models/{name}/textures/{name}_alpha_1k.' + rel.rsplit('.', 1)[1]))
for name in LEAFSETS:
    jobs.append((f'https://ambientcg.com/get?file={name}_2K-JPG.zip', f'{RAW}/leaf/{name}.zip'))

jobs = list({dst: (url, dst) for url, dst in jobs}.values())
with cf.ThreadPoolExecutor(8) as ex:
    list(ex.map(lambda j: get(*j), jobs))
for name in LEAFSETS:
    with zipfile.ZipFile(f'{RAW}/leaf/{name}.zip') as z:
        for n in z.namelist():
            if n.lower().endswith(('.jpg', '.png')) and '..' not in n and not n.startswith('/'):
                z.extract(n, f'{RAW}/leaf/{name}')
print('ok', len(jobs), 'files')
