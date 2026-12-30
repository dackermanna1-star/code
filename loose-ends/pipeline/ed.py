"""ed.py: patch one shot line by name"""
import sys
R='/tmp/claude-0/s/580219458783/scratchpad/tools/'
def ed(f,n,*rs):
    L=open(R+f+'.py').read().split('\n')
    for i,l in enumerate(L):
        if f"'{n}'" in l and l.lstrip().startswith('s='):
            for x,y in rs:
                if x not in l: print('MISS',n,x); continue
                l=l.replace(x,y)
            L[i]=l; open(R+f+'.py','w').write('\n'.join(L)); return
    print('NO SHOT',n)
