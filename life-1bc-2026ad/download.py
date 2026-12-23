import json,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
R=os.path.dirname(os.path.abspath(__file__))+'/ph'
def get(u,p=None):
    for k in range(3):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=60).read()
            if p: os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(d)
            return d
        except Exception as e: err=e
    print('FAIL',u,err)
def model(i,res='1k'):
    f=json.loads(get(f'https://api.polyhaven.com/files/{i}')); b=f['blend']; r=res if res in b else sorted(b)[0]; b=b[r]['blend']
    jobs=[(b['url'],f'{R}/m/{i}/{i}.blend')]+[(v['url'],f'{R}/m/{i}/{k}') for k,v in b.get('include',{}).items()]
    with ThreadPoolExecutor(6) as ex: list(ex.map(lambda j:os.path.exists(j[1]) or get(*j),jobs))
    print('model',i,r,round(sum(os.path.getsize(j[1]) for j in jobs if os.path.exists(j[1]))/1e6,1),'MB')
def hdri(i,res='4k'):
    p=f'{R}/h/{i}.hdr'; os.path.exists(p) or get(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/{res}/{i}_{res}.hdr',p); print('hdri',i,round(os.path.getsize(p)/1e6,1))
def tex(i,res='2k'):
    f=json.loads(get(f'https://api.polyhaven.com/files/{i}')); n=0
    for k,a in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp')):
        if k in f and res in f[k]:
            fmt='jpg' if 'jpg' in f[k][res] else list(f[k][res])[0]; p=f'{R}/t/{i}/{a}.{fmt}'; os.path.exists(p) or get(f[k][res][fmt]['url'],p); n+=1
    print('tex',i,n)
if __name__=='__main__':
    kind=sys.argv[1]; r=sys.argv[2]
    with ThreadPoolExecutor(5) as ex: list(ex.map(lambda i:{'m':model,'h':hdri,'t':tex}[kind](i,r),sys.argv[3:]))
