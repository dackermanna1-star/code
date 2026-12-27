#!/usr/bin/env python3
"""Stage 0 - acquire the raw survey data.

Everything Brooklyn is built from comes through here.  Socrata tables are paged
in parallel and cached on disk (data/raw/<name>/<page>.csv.gz), so a re-run only
fetches what is missing.   usage: fetch.py [name ...]
"""
import sys, os, json, gzip, time, urllib.request, urllib.parse, concurrent.futures as cf
from pathlib import Path
RAW = Path(__file__).resolve().parent.parent / 'data' / 'raw'
NYC, NYS = 'https://data.cityofnewyork.us', 'https://data.ny.gov'
# lat/lon window: Brooklyn plus the skyline you can see from it
N, W, S, E = 40.822, -74.06, 40.530, -73.775
BN, BW, BS, BE = 40.7455, -74.048, 40.5600, -73.826      # tight Brooklyn window
box  = lambda f='the_geom': f'within_box({f},{N},{W},{S},{E})'
bbox = lambda f='the_geom': f'within_box({f},{BN},{BW},{BS},{BE})'
T = {  # name: (host, id, select, where, page)
 'buildings': (NYC,'5zhs-2jue','the_geom,name,bin,base_bbl,mappluto_bbl,construction_year,feature_code,ground_elevation,height_roof,last_status_type,doitt_id',box(),20000),
 'pluto': (NYC,'64uk-42ks','bbl,borough,address,bldgclass,landuse,lotarea,bldgarea,comarea,resarea,officearea,retailarea,garagearea,strgearea,factryarea,numbldgs,numfloors,unitsres,unitstotal,lotfront,lotdepth,bldgfront,bldgdepth,ext,proxcode,lottype,yearbuilt,yearalter1,yearalter2,histdist,landmark,builtfar,zonedist1,overlay1,ownername,latitude,longitude',"borough in ('BK','QN','MN')",50000),
 'roadbed': (NYC,'i36f-5ih7','the_geom,sub_code,feat_code',bbox(),5000),
 'sidewalk': (NYC,'52n9-sdep','the_geom,sub_code,feat_code',bbox(),5000),
 'transport': (NYC,'r9cu-9r7b','the_geom,sub_code,feat_code,name',box(),5000),
 'misc': (NYC,'92m5-3pwp','the_geom,descriptio,sub_code,feat_code',bbox(),5000),
 'railline': (NYC,'anc7-97cy','the_geom,sub_code,feat_code,name',bbox(),5000),
 'railstruct': (NYC,'dwer-xbgx','the_geom,sub_code,feat_code',bbox(),5000),
 'parks': (NYC,'y6ja-fw4f','the_geom,park_name,sub_code,feat_code,landuse,parknum,system',box(),2500),
 'openspace': (NYC,'b7j8-z8a7','the_geom,name,feature_co,sub_featur',bbox(),5000),
 'hydro': (NYC,'pjs3-c3z5','the_geom,name,sub_code,feat_code',box(),1000),
 'hydrostruct': (NYC,'6hbv-tek4','the_geom,elevation,sub_code,feat_code',box(),5000),
 'parkinglot': (NYC,'7cgt-uhhz','the_geom,sub_code,feat_code',bbox(),5000),
 'elevation': (NYC,'9uxf-ng6q','the_geom,elevation,sub_code,feat_code',box(),50000),
 'boardwalk': (NYC,'p9cw-7gsv','the_geom,sub_code,feat_code',box(),1000),
 'centerline': (NYC,'inkn-q76z','*',box(),10000),
 'trees': (NYC,'hn5i-inap','dbh,tpstructure,tpcondition,genusspecies,location',"tpstructure in ('Full','Shaft') AND "+bbox('location'),50000),
 'hydrants': (NYC,'5bgh-vtsn','the_geom,unitid',bbox(),50000),
 'busshelter': (NYC,'t4f2-8md7','location1,shelter_id,on_street,cross_stre,corner',bbox('location1'),5000),
 'litter': (NYC,'8znf-7b2c','point,baskettype,direction',bbox('point'),50000),
 'linknyc': (NYC,'s4kf-3yrf','latitude,longitude,planned_kiosk_type,link_installation_status',"boro='Brooklyn'",5000),
 'bikerack': (NYC,'592z-n7dk','the_geom,racktype',bbox(),50000),
 'seating': (NYC,'esmy-s8q5','the_geom,category,asset_subtype',bbox(),50000),
 'lpc': (NYC,'gpmc-yuvp','bin,bbl,des_addres,date_low,date_high,style_prim,style_sec,mat_prim,mat_sec,build_type,use_orig,hist_dist,build_nme',"borough='BK'",10000),
 'storefront': (NYC,'92iy-9c3n','reporting_year,property_street_address_or,vacant_on_12_31,primary_business_activity,bin,bbl,latitude,longitude',"upper(borough)='BROOKLYN' AND reporting_year>='2022'",50000),
 'restaurants': (NYC,'43nn-pn8j','camis,dba,building,street,cuisine_description,latitude,longitude,bin,max(inspection_date) as d',"boro='Brooklyn'",50000),
 'licenses': (NYC,'w7w3-xahh','business_name,dba_trade_name,business_category,license_status,address_building,address_street_name,bin,latitude,longitude',"address_borough='Brooklyn' AND license_status='Active'",50000),
 'parkstruct': (NYC,'n8q6-i44s','bin,description,location,public_restroom',"borough='B'",5000),
 'poletop': (NYC,'tbgj-tdd6','pole_type,latitude,longitude',"borough='Brooklyn'",50000),
 'lpi': (NYC,'xc4v-ntf4','the_geom,main_street,cross_stree',bbox(),10000),
 'median': (NYC,'ees7-4ufv','the_geom,sub_code,feat_code',bbox(),5000),
 'pavedge': (NYC,'vs44-rznx','the_geom,sub_code,feat_code',bbox(),10000),
 'retwall': (NYC,'s2pi-ccum','the_geom,sub_code,feat_code',bbox(),5000),
 'pools': (NYC,'6uj9-35vn','the_geom,sub_code,feat_code',bbox(),5000),
 'boro': (NYC,'gthc-hcne','*',None,10),
 'nta': (NYC,'9nt8-h7nd','the_geom,ntaname,ntatype,boroname,cdtaname',None,400),
 'shoreline': (NYC,'59xk-wagz','the_geom,sub_code,feat_code',box(),2000),
 'curb': (NYC,'5xvt-8cbk','the_geom,sub_code,feat_code',bbox(),20000),
 'meters': (NYC,'693u-uax6','*',"borough='Brooklyn'",50000),
 'basins': (NYC,'2w2g-fk3i','the_geom,unitid',bbox(),50000),
 'parksigns': (NYC,'nfid-uabd','order_number,sign_code,sign_description,arrow_direction,support,sign_x_coord,sign_y_coord',"borough='Brooklyn' AND record_type='Current' AND sign_design_voided_on_date is null",50000),
 'humps': (NYC,'jknp-skuy','the_geom,on_street,humps',bbox(),5000),
 'address': (NYC,'uf93-f8nk','the_geom,house_number,house_number_suffix,house_number_range,hyphen_type,full_street_name,zipcode,bin',"boroughcode='3'",50000),
 'commonplace': (NYC,'t95h-5fsr','the_geom,feature_name,facility_type,facility_domains,bin',"boroughcode='3'",50000),
 'alarms': (NYC,'v57i-gtxb','borobox,box_type,latitude,longitude',"borough='Brooklyn'",5000),
 'buslanes': (NYC,'ycrg-ses3','the_geom,street,facility,lane_type,lane_color,bltrafdir,direction,segmentid,streetwidt',bbox(),5000),
 'sheds': (NYC,'rbx6-tga4','bin,house_no,street_name,work_type,issued_date,expired_date,latitude,longitude',"upper(borough)='BROOKLYN' AND upper(work_type) in('SIDEWALK SHED','SCAFFOLD','SUPPORTED SCAFFOLD') AND issued_date>'2025-06-01'",50000),
 'subwayent': (NYS,'i9wp-a4ja','*',"borough='B'",5000),
 'stations': (NYS,'39hk-dx4f','*',None,5000),
}
def get(url, tries=6):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding':'gzip'}), timeout=180) as r:
                b = r.read(); return gzip.decompress(b) if r.headers.get('Content-Encoding')=='gzip' else b
        except Exception as e:
            err = e; time.sleep(1.5*(i+1))
    raise RuntimeError(f'{url[:160]} -> {err}')
def page(job):
    name, i = job; host, id_, sel, where, n = T[name]
    out = RAW/name/f'{i:04d}.csv.gz'
    if out.exists(): return name, i, -1
    q = {'$select':sel,'$limit':n,'$offset':i*n}
    if where: q['$where'] = where
    if 'max(' in sel: q['$group'] = sel.split(',max(')[0]; q['$order']='camis'
    else: q['$order'] = ':id'
    b = get(f'{host}/resource/{id_}.csv?'+urllib.parse.urlencode(q))
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix('.tmp'); tmp.write_bytes(gzip.compress(b,4)); tmp.rename(out)
    return name, i, len(b)
def count(name):
    host,id_,sel,where,n = T[name]
    if 'max(' in sel: return name, n   # one page
    q={'$select':'count(*)'}
    if where: q['$where']=where
    return name, int(list(json.loads(get(f'{host}/resource/{id_}.json?'+urllib.parse.urlencode(q)))[0].values())[0])
if __name__ == '__main__':
    names = sys.argv[1:] or list(T); t0=time.time()
    with cf.ThreadPoolExecutor(20) as ex:
        counts = dict(ex.map(count, names)); jobs=[]
        for k in names:
            print(f'{k:12s} {counts[k]:>9,d} rows', flush=True)
            jobs += [(k,i) for i in range(max(1,-(-counts[k]//T[k][4])))]
        (RAW/'counts.json').write_text(json.dumps(counts))
        tot=0
        for f in cf.as_completed([ex.submit(page,j) for j in jobs]):
            try: name,i,b=f.result(); tot+=max(b,0)
            except Exception as e: print('FAIL',e,flush=True)
    print(f'done {len(jobs)} pages, {tot/1e6:.0f} MB in {time.time()-t0:.0f}s')
