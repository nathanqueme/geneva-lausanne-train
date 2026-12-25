import urllib.request,re,json
from concurrent.futures import ThreadPoolExecutor
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def ls(p): return re.findall('<Prefix>([^<]*)</Prefix>',urllib.request.urlopen(B+'?list-type=2&delimiter=/&prefix='+p,timeout=30).read().decode())[1:]
def meta(p):
    try: j=json.load(urllib.request.urlopen(B+p+p.split('/')[-2]+'.json',timeout=30)); q=j['properties']; return (round(q['eo:cloud_cover'],1),round(q.get('s2:nodata_pixel_percentage',0)),p)
    except Exception as e: return (999,0,p)
out={}
for t in ['31/T/GM','32/T/LS','32/T/LR','31/T/GL','31/T/GN','32/T/LT']:
    c=[p for y in(2026,2025,2024) for m in(5,6) for p in ls(f'sentinel-s2-l2a-cogs/{t}/{y}/{m}/')]
    with ThreadPoolExecutor(16) as ex: r=sorted(m for m in ex.map(meta,c) if m[1]<30)
    out[t]=r[:4]; print(t,r[:3])
json.dump(out,open('sen.json','w'))
