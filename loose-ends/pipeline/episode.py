import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from kit import *
import ep1, ep2
def assets():
    P=set(); B=set(); I=set(); S=set(); Mu=set(); said=[]
    for s in ALL:
        if s.bg: B.add(s.bg)
        for l in s.L:
            if isinstance(l,Actor): [P.add((l.char,p[1])) for p in l.poses]
            elif isinstance(l,Prop) and isinstance(l.img,str): I.add(l.img)
        for a in s.audio:
            if a[0]=='v': said.append(a[2])
            if a[0] in 'sa' and a[2]: S.add(a[2])
            if a[0]=='m': Mu.add(a[2])
    return P,B,I,S,Mu,said
if __name__=='__main__':
    P,B,I,S,Mu,said=assets(); T=0
    for s in ALL: s.start=T; T+=s.frames/24
    print(len(ALL),'shots',round(T,1),'s =',round(T/60,2),'min')
    if 'list' in sys.argv: [print(f'{s.start:7.2f} {s.frames/24:6.2f} {s.name}') for s in ALL]
    from mix import sfxfile
    for n in S:
        try: sfxfile(n)
        except FileNotFoundError: print('missing sfx',n)
    print('missing sprites',sorted(p for p in P if not os.path.exists(f'{SPR}/{p[0]}/{p[1]}.json')))
    print('missing bg',[b for b in B if not os.path.exists(b if os.path.isabs(b) else f'{R}/art/bgx/{b}.png')]); print('missing props',[b for b in I if not os.path.exists(f'{R}/art/props/{b}.png')]); print('missing music',[m for m in Mu if not os.path.exists(f'{R}/music/{m}.wav')])
    miss=[i for i in IDX if i not in said]; dup={i for i in said if said.count(i)>1}; print('unspoken',miss,'dup',dup)
