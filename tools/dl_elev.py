import math,requests,concurrent.futures as cf
z=14
def t(lon,lat): 
    n=2**z; r=math.radians(lat); return int((lon+180)/360*n), int((1-math.asinh(math.tan(r))/math.pi)/2*n)
x0,y1=t(-122.43,47.54); x1,y0=t(-122.278,47.697)
def g(a):
    x,y=a; r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=60); open(f'raw/elev/{x}_{y}.png','wb').write(r.content); return r.status_code
L=[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]
with cf.ThreadPoolExecutor(12) as ex: print(x0,x1,y0,y1,set(ex.map(g,L)),len(L))
