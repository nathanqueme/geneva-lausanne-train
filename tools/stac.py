import json,sys,urllib.request,re
from lib import *
c=sys.argv[1]; out={}
p=np.load(G+'path.npy'); from pyproj import Transformer
I=Transformer.from_crs(2056,4326,always_xy=True)
# strips along the track
s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; n=8
for k in range(n):
    q=p[(s>=s[-1]*k/n)&(s<=s[-1]*(k+1)/n)]; e0,n0=q.min(0)-[4600,1500]; e1,n1=q.max(0)+[1500,4600]
    lo=I.transform(e0,n0); hi=I.transform(e1,n1)
    u=f"https://data.geo.admin.ch/api/stac/v0.9/collections/{c}/items?bbox={lo[0]:.4f},{lo[1]:.4f},{hi[0]:.4f},{hi[1]:.4f}&limit=100"
    while u:
        for a in range(4):
            try: j=json.load(urllib.request.urlopen(u,timeout=30)); break
            except Exception as ex: err=ex
        for f in j['features']:
            m=re.match(r'.*?_(\d{4}(?:-\d\d)?)_(\S+)$',f['id'][len(c.split('.')[-1])-0:] if 0 else f['id'].replace(c.split('.')[-1],'x'))
            if not m: continue
            y,t=m.groups(); hs={a['href'].split('/')[-1]:a['href'] for a in f['assets'].values()}
            if hs and (t not in out or out[t][0]<y): out[t]=(y,list(hs.values()))
        u=next((l['href'] for l in j.get('links',[]) if l['rel']=='next'),None)
json.dump(out,open(G+c.split('.')[-1]+'.json','w')); print(c,len(out),list(out.items())[0])
