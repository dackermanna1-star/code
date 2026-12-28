import json,sys,os,urllib.request,concurrent.futures as cf
root='/tmp/rainscene/ph'
def j(u):
    r=urllib.request.Request(u,headers={'User-Agent':'blender-scene-builder'}); return json.load(urllib.request.urlopen(r,timeout=30))
def dl(u,p):
    if os.path.exists(p) and os.path.getsize(p)>0: return 0
    os.makedirs(os.path.dirname(p),exist_ok=True)
    r=urllib.request.Request(u,headers={'User-Agent':'blender-scene-builder'})
    d=urllib.request.urlopen(r,timeout=90).read(); open(p,'wb').write(d); return len(d)
jobs=[]
def asset(a):
    kind,name,res=a.split(':')
    f=j('https://api.polyhaven.com/files/'+name); out=[]
    if kind=='h': out.append((f['hdri'][res]['hdr']['url'],f'{root}/hdri/{name}.hdr'))
    elif kind=='m':
        b=f['blend'][res]['blend']; out.append((b['url'],f'{root}/models/{name}/{name}.blend'))
        for k,v in b['include'].items(): out.append((v['url'],f'{root}/models/{name}/{k}'))
    elif kind=='t':
        for m in ('Diffuse','nor_gl','Rough','Displacement','AO'):
            if m in f and res in f[m]:
                e=f[m][res]; x=e.get('jpg') or e.get('png'); out.append((x['url'],f'{root}/tex/{name}/{m}.'+x['url'].rsplit('.',1)[1]))
    return out
with cf.ThreadPoolExecutor(16) as ex:
    fs=[]
    for a,r in zip(sys.argv[1:],ex.map(lambda a:(lambda:asset(a))() ,sys.argv[1:])): fs+=r
    def t(x):
        try: return dl(*x)
        except Exception as e: print('ERR',x[0],e); return 0
    print(len(fs),'files',sum(ex.map(t,fs))/1e6,'MB')
