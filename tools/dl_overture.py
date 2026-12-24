import duckdb,time
t=time.time(); c=duckdb.connect(); c.execute("INSTALL httpfs;LOAD httpfs;INSTALL spatial;LOAD spatial;CREATE SECRET o (TYPE s3, PROVIDER config, KEY_ID '', SECRET '', REGION 'us-west-2');SET threads=16;")
def q(theme,ty,cols,out):
    c.execute(f"""COPY (SELECT {cols} FROM read_parquet('s3://overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={ty}/*.parquet') WHERE bbox.xmin>-122.425 AND bbox.xmax<-122.283 AND bbox.ymin>47.545 AND bbox.ymax<47.692) TO '{out}' (FORMAT parquet)"""); print(out,time.time()-t,flush=True)
q('buildings','building','id,height,num_floors,min_height,roof_shape,class,subtype,has_parts,facade_material,names.primary AS name,ST_AsWKB(geometry) AS geom','raw/ovt_b.parquet')
q('buildings','building_part','id,building_id,height,min_height,num_floors,roof_shape,roof_height,ST_AsWKB(geometry) AS geom','raw/ovt_p.parquet')
