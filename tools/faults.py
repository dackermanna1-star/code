"""Passages whose best take still has a fault. A line is faulty if it is rushed, flat or misspoken. Prints the passages to record again. Run inside TAKES_DIR."""
import sys,os; sys.argv=['x','.']; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import voice as v
bad={}
for l in v.LINES:
    i=l[0];k=v.CH[i];s=v.SC[k][i];W=v.AL[k][i];r=v.rate(W);n=len(W);w=[]
    if n>3 and r>(225 if n<9 else 212): w.append(f'rushed {r:.0f}')
    if n>3 and s['sd']<2.7: w.append(f"flat {s['sd']:.1f}")
    if sum(v.badness(m) for m in s['miss']): w.append(f"words {[m for m in s['miss'] if v.badness(m)]}")
    if min(q[3] for q in W if q[1] is not None)<.25: w.append('unclear')
    if w: bad[i]=(k,w)
P=[n for n,p in enumerate(v.PASSAGES) if any(i in bad for i in p)]
print('faults',bad,file=sys.stderr); print('takes used',{k:sum(1 for c in v.CH.values() if c==k) for k in v.takes},file=sys.stderr); print(','.join(map(str,P)))
