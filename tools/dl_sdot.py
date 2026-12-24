import requests,json,concurrent.futures as cf,time
B='https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services'
def run(svc,where,fields,out,page=1000):
    U=f'{B}/{svc}/FeatureServer/0/query'
    env=dict(geometry='-122.425,47.545,-122.283,47.692',geometryType='esriGeometryEnvelope',inSR='4326',where=where,f='json')
    n=requests.post(U,data={**env,'returnCountOnly':'true'},timeout=40).json()['count']
    def pg(o):
        for t in range(4):
            try:
                r=requests.post(U,data={**env,'outFields':fields,'outSR':'4326','resultOffset':o,'resultRecordCount':page,'orderByFields':'OBJECTID','geometryPrecision':6},timeout=50).json()
                if 'features' in r: return [(f['attributes'],f.get('geometry')) for f in r['features']]
            except Exception: pass
        print('fail',svc,o); return []
    with cf.ThreadPoolExecutor(6) as ex: rows=[x for p in ex.map(pg,range(0,n,page)) for x in p]
    json.dump(rows,open(out,'w')); print(svc,n,len(rows),flush=True)
J=[('Seattle_Streets_1','1=1','COMPKEY,ONSTREET,BLOCKNBR,SURFACEWIDTH,SPEEDLIMIT,ARTCLASS,ONEWAY,SURFACETYPE_1','raw/sdot/streets.json'),
('Sidewalks_CDL',"SW_WIDTH>0",'SEGKEY,SIDE,SW_WIDTH,FILLERWID,FILLERTYPE,CURBTYPE','raw/sdot/walks.json'),
('Current_Land_Use_Zoning_Detail_2','1=1','ZONELUT,CLASS_DESC,CATEGORY_DESC,PEDESTRIAN','raw/sdot/zoning.json')]
with cf.ThreadPoolExecutor(3) as ex: list(ex.map(lambda a:run(*a),J))
