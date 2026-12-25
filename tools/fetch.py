import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq, sys, time, os
f=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path='/root/.ccr/ca-bundle.crt')
theme,typ=sys.argv[1:3]; box=(6.08,46.17,6.68,46.57); t=time.time()
d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/',filesystem=f,format='parquet')
w,s,e,n=box; c=(pc.field('bbox','xmin')<e)&(pc.field('bbox','xmax')>w)&(pc.field('bbox','ymin')<n)&(pc.field('bbox','ymax')>s)
drop={'version','sources','theme','type'}
x=d.to_table(columns=[k for k in d.schema.names if k not in drop],filter=c); pq.write_table(x,f'{typ}.parquet'); print(typ,x.num_rows,round(time.time()-t),'s',x.schema.names)
