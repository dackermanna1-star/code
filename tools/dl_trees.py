import requests,json,sys,concurrent.futures as cf
B='https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services'
def run(svc,where,fields,out,page=2000):
    U=f'{B}/{svc}/FeatureServer/0/query'
    env=dict(geometry='-122.425,47.545,-122.283,47.692',geometryType='esriGeometryEnvelope',inSR='4326',where=where,f='json')
    n=requests.post(U,data={**env,'returnCountOnly':'true'},timeout=60).json()['count']
    def pg(o):
        for t in range(5):
            try:
                r=requests.post(U,data={**env,'outFields':fields,'outSR':'4326','resultOffset':o,'resultRecordCount':page,'orderByFields':'OBJECTID','geometryPrecision':6},timeout=90).json()
                if 'features' in r: return [[f['geometry']['x'],f['geometry']['y'],*[f['attributes'].get(k) for k in fields.split(',')]] for f in r['features'] if f.get('geometry')]
            except Exception as e: err=e
        print('fail',o); return []
    with cf.ThreadPoolExecutor(12) as ex: rows=[x for p in ex.map(pg,range(0,n,page)) for x in p]
    json.dump(rows,open(out,'w')); print(svc,n,len(rows))
a=sys.argv[1]
if a=='c': run('TreeCentroids_2021_Seattle','Hgt_Q98>14 AND Radius>5','Hgt_Q98,Radius,Type','raw/trees/crowns.json')
else: run('SDOT_Trees_(Active)',"CURRENT_STATUS='INSVC'",'GENUS,DIAM','raw/trees/sdot.json')
