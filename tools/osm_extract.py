import osmium,json,pickle,collections,time
t=time.time()
W,S,E,N=-122.4235,47.5435,-122.2825,47.6935
HW={'motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link','pedestrian'}
roads=[];nodes={};land=[];rail=[];poi=[];parts=[]
def inb(p): return W<p[0]<E and S<p[1]<N
fp=osmium.FileProcessor('raw/seattle.osm.pbf').with_locations().with_areas(osmium.filter.KeyFilter('natural','leisure','landuse','amenity','building','building:part','man_made','water','waterway'))
import shapely.wkb as wkb
wf=osmium.geom.WKBFactory()
for o in fp:
    tg=o.tags
    if o.is_node():
        if len(tg)==0: continue
        d=dict(tg); p=(o.location.lon,o.location.lat)
        if not inb(p): continue
        if 'highway' in d or 'crossing' in d: nodes[o.id]=(p,d)
        if any(k in d for k in('shop','amenity','office','tourism')): poi.append((p,d))
    elif o.is_way():
        d=dict(tg)
        try: g=[(n.ref,n.lon,n.lat) for n in o.nodes if n.location.valid()]
        except Exception: continue
        if not any(inb(q[1:]) for q in g): continue
        if d.get('highway') in HW: roads.append((o.id,d,g))
        elif 'railway' in d and d['railway'] in('rail','light_rail','monorail','tram'): rail.append((d,g))
        elif d.get('natural')=='coastline': land.append(('coast',d,g))
    elif o.is_area():
        d=dict(tg)
        kind=None
        if d.get('natural') in('water','beach','wood','scrub'): kind=d['natural']
        elif d.get('leisure') in('park','golf_course','pitch','garden','playground','marina','track','nature_reserve'): kind=d['leisure']
        elif d.get('landuse') in('grass','cemetery','forest','industrial','commercial','retail','residential','railway','recreation_ground','construction'): kind=d['landuse']
        elif d.get('amenity')=='parking' and 'building' not in d: kind='parking'
        elif d.get('man_made') in('pier','breakwater'): kind='pier'
        if kind is None and not any(k in d for k in('shop','amenity','office','tourism')): continue
        try: g=wkb.loads(wf.create_multipolygon(o),hex=True)
        except Exception: continue
        b=g.bounds
        if b[0]>E or b[2]<W or b[1]>N or b[3]<S: continue
        if kind: land.append((kind,d,g))
        if any(k in d for k in('shop','amenity','office','tourism')) and d.get('amenity')!='parking':
            c=g.representative_point(); poi.append(((c.x,c.y),d))
pickle.dump((roads,nodes,land,rail,poi),open('raw/osm.pkl','wb'))
print(time.time()-t,len(roads),len(nodes),len(land),len(rail),len(poi))
print(collections.Counter(r[1]['highway'] for r in roads)); print(collections.Counter(l[0] for l in land))
print(collections.Counter(n[1].get('highway') for n in nodes.values()).most_common(12))
print(collections.Counter(r[1].get('service') for r in roads if r[1]['highway']=='service'))
print(sum('lanes' in r[1] for r in roads if r[1]['highway']!='service'), sum(r[1]['highway']!='service' for r in roads))
