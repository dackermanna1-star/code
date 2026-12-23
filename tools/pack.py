"""Copies the game to <out> with its assets joined into a few packs, which load far faster from a web host than 500 small files.
usage: python3 tools/pack.py <out>"""
import sys,os,json,shutil
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');O=sys.argv[1]
if os.path.exists(O):sys.exit(O+' exists already, choose a new folder')
os.makedirs(O+'/assets/packs')
for d in('src','vendor','assets/fonts'):shutil.copytree(f'{R}/{d}',f'{O}/{d}')
for f in('index.html','style.css'):shutil.copy(f'{R}/{f}',f'{O}/{f}')
def group(p):
    if p.startswith('audio/'):return'audio'
    if p.startswith('models/props/'):return'props'
    if p.startswith('models/cars/'):return'cars'
    if p.startswith('models/'):return 'core' if p.endswith('.json') else 'guns'
    return'core'
A=f'{R}/assets';fs=sorted(os.path.relpath(os.path.join(r,f),A) for r,_,n in os.walk(A) for f in n);files={};data={}
for p in fs:
    if p.startswith('fonts/')or p.startswith('.'):continue
    g=group(p);b=open(f'{A}/{p}','rb').read();d=data.setdefault(g,bytearray());d+=b'\0'*(-len(d)%4);files[p]=[g,len(d),len(b)];d+=b
for g,d in data.items():open(f'{O}/assets/packs/{g}.bin','wb').write(d)
open(f'{O}/src/packs.js','w').write('// written by tools/pack.py: file -> [pack, offset, length]\nexport default '+json.dumps({'sizes':{g:len(d) for g,d in data.items()},'files':files},separators=(',',':')).replace('],"','],\n"')+'\n')
print({g:round(len(d)/1e6,1) for g,d in data.items()},len(files))
