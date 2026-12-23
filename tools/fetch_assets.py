"""Download raw CC0 assets into a cache directory:  python3 tools/fetch_assets.py <cache-dir>"""
import json,os,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
from asset_list import *
C=sys.argv[1]; UA=['-A','asset-fetch/1.0']
def curl(url,out,tries=4):
    if os.path.exists(out) and os.path.getsize(out)>200: return
    os.makedirs(os.path.dirname(out),exist_ok=True)
    for _ in range(tries):
        r=subprocess.run(['curl','-sfL','-m','900',*UA,'-o',out+'.part',url])
        if r.returncode==0: os.replace(out+'.part',out); return
    print('FAILED',url)
def files(i):
    f=f'{C}/api/{i}.json'; curl(f'https://api.polyhaven.com/files/{i}',f); return json.load(open(f))
jobs=[]
def tex(a):
    n,(i,res)=a; d=files(i)
    for key,out in (('Diffuse','diff'),('nor_gl','nor'),('arm','arm'),('Rough','rough'),('AO','ao')):
        k=next((x for x in d if x.lower()==key.lower() or (key=='Diffuse' and x.lower() in('diffuse','diff','col','col_1','coll1'))),None)
        if k and res in d[k] and 'jpg' in d[k][res]: jobs.append((d[k][res]['jpg']['url'],f'{C}/tex/{n}_{out}.jpg'))
def mod(i):
    d=files(i)
    if 'gltf' not in d: print('no gltf for',i,list(d)); return
    d=d['gltf']['1k']['gltf']; b=f'{C}/models/{i}'
    jobs.append((d['url'],f'{b}/{i}.gltf'))
    for k,v in d['include'].items(): jobs.append((v['url'],f'{b}/{k}'))
with ThreadPoolExecutor(8) as e:
    list(e.map(tex,TEXTURES.items())); list(e.map(mod,[*PROPS,*ROCKS,*PLANTS]))
for k,u in NASA.items(): jobs.append((u,f'{C}/nasa/{k}{os.path.splitext(u)[1]}'))
for i in [*PROPS,*ROCKS,*PLANTS]:      # opacity masks ship separately from the glTF
    d=files(i)
    for k in d:
        if k.lower().endswith('alpha') and '1k' in d[k]: jobs.append((d[k]['1k']['png']['url'],f'{C}/models/{i}/alpha_{k}.png'))
print(len(jobs),'files')
with ThreadPoolExecutor(10) as e: list(e.map(lambda j:curl(*j),jobs))
