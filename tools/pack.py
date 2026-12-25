"""Copies the game to <out> with its assets joined into a few JSON packs, which load far faster from a web host than
500 small files and use only ordinary web formats: glTF JSON for models, WebP and MP3 as data: URIs, and plain numbers
for characters, animation and sky light.
usage: python3 tools/pack.py <out>"""
import sys,os,json,shutil,struct,array
from base64 import b64encode
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');O=sys.argv[1]
if os.path.exists(O):sys.exit(O+' exists already, choose a new folder')
os.makedirs(O+'/assets/packs')
for d in('src','vendor','assets/fonts'):shutil.copytree(f'{R}/{d}',f'{O}/{d}')
for f in('index.html','style.css'):shutil.copy(f'{R}/{f}',f'{O}/{f}')
uri=lambda b,mime:f'data:{mime};base64,'+b64encode(b).decode()
nums=lambda b,t:array.array(t,b).tolist()

def gltf(b):
    """GLB -> glTF JSON: geometry in one buffer, every image as its own data: URI."""
    n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bin_=b[28+n:];views=j['bufferViews'];used={i['bufferView'] for i in j.get('images',[])}
    for i in j.get('images',[]):
        v=views[i.pop('bufferView')];o=v.get('byteOffset',0);i['uri']=uri(bin_[o:o+v['byteLength']],i['mimeType'])
    geo=bytearray();keep=[];new={}
    for k,v in enumerate(views):
        if k in used:continue
        src=v.get('extensions',{}).get('EXT_meshopt_compression',v)
        if src['buffer']!=0:raise SystemExit('unexpected buffer layout')
        o=src.get('byteOffset',0);geo+=b'\0'*(-len(geo)%8);src['byteOffset']=len(geo);geo+=bin_[o:o+src['byteLength']];new[k]=len(keep);keep.append(v)
    j['bufferViews']=keep;j['buffers'][0]={'byteLength':len(geo),'uri':uri(geo,'application/octet-stream')}
    for a in j.get('accessors',[]):
        if 'sparse' in a:raise SystemExit('sparse accessor')
        if 'bufferView' in a:a['bufferView']=new[a['bufferView']]
    return j
def chr_(b):
    n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);o=4+n
    h['data']=[nums(b[o+s:o+s+l],t) for (s,l),t in zip((v[:2] for v in h['views']),'hbHBBHH')];return h
def hdr(b):
    k=b.index(b'\n',b.index(b'\n\n')+2)+1;return{'head':b[:k].decode(),'rgbe':nums(b[k:],'B')}
def convert(p,b):
    e=p.rsplit('.',1)[1]
    if e=='json':return json.loads(b),0
    if e=='webp':return uri(b,'image/webp'),1
    if e=='mp3':return uri(b,'audio/mpeg'),1
    if e=='glb':g=gltf(b);return g,1+len(g.get('images',[]))
    if e=='chr':return chr_(b),0
    if e=='hdr':return hdr(b),0
    if e=='bin':return nums(b,'h'),0
    raise SystemExit('no converter for '+p)
# what only the city uses gets packs of its own, so that nobody who plays Maple Hollow downloads it
SRC={f:open(os.path.join(r,f)).read() for r,_,n in os.walk(f'{R}/src') for f in n if f.endswith('.js')};CITY=('brooklyn.js','blocks.js','signrects.js','stock.js')
quoted=lambda w,city:any(f"'{w}'" in s for f,s in SRC.items() if (f in CITY)==city)
def city(p):
    d,w=os.path.split(p);w=w.rsplit('.',1)[0]
    if d=='tex':w=w.rsplit('_',1)[0]
    elif d!='models/props':return False
    return quoted(w,True) and not quoted(w,False)
def group(p):
    if city(p):return'city'
    if p.startswith('audio/'):return'audio'
    if p.startswith('models/props/'):return'props'
    if p.startswith('models/cars/'):return'cars'
    if p.startswith('models/')and not p.endswith('.json'):return'guns'
    return'core'
A=f'{R}/assets';fs=sorted(os.path.relpath(os.path.join(r,f),A) for r,_,n in os.walk(A) for f in n);packs={};files={};open_={}
for p in fs:
    if p.startswith('fonts/')or p.startswith('.'):continue
    v,n=convert(p,open(f'{A}/{p}','rb').read());s=json.dumps(v,separators=(',',':'));g=group(p);c=open_.get(g)
    if not c or c[1]+n>70 or c[2]+len(s)>8e6:i=sum(k.startswith(g+'-') for k in packs)+1;c=open_[g]=[f'{g}-{i}',0,0];packs[c[0]]=[]
    packs[c[0]].append(json.dumps(p)+':'+s);c[1]+=n;c[2]+=len(s);files[p]=c[0]
sizes={}
for k,rows in packs.items():
    b=('{\n'+',\n'.join(rows)+'\n}\n').encode();open(f'{O}/assets/packs/{k}.json','wb').write(b);sizes[k]=len(b)
open(f'{O}/src/packs.js','w').write('// written by tools/pack.py: size of each pack in bytes, and the pack that holds each file\nexport default '+json.dumps({'sizes':sizes,'files':files},indent=0)+'\n')
print({k:round(v/1e6,1) for k,v in sizes.items()},len(files),'files',round(sum(sizes.values())/1e6,1),'MB')
