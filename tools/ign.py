"""The French ground, roofs, trees, photographs and buildings, from the IGN's open data (data.geopf.fr)."""
import sys,json,urllib.request,io,time; from lib import *
import rasterio; from rasterio.io import MemoryFile; from PIL import Image
from concurrent.futures import ThreadPoolExecutor; from scipy.spatial import cKDTree
p=np.load(G+'path.npy'); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; a=np.arange(0,s[-1],50); q=np.c_[np.interp(a,s,p[:,0]),np.interp(a,s,p[:,1])]; K=cKDTree(q)
def dist(e,n): x=np.array([[max(e,min(e+1000,v[0])),max(n,min(n+1000,v[1]))] for v in q]); return float(np.hypot(*(x-q).T).min())
D={}
for e in range(int(q[:,0].min()//1000)-4,int(q[:,0].max()//1000)+5):
    for n in range(int(q[:,1].min()//1000)-4,int(q[:,1].max()//1000)+5):
        d=dist(e*1000,n*1000)
        if d<4000: D[f'{e}-{n}']=d
json.dump(D,open(G+'dist.json','w'))
def url(u,k=6):
    for i in range(k):
        try: return urllib.request.urlopen(u,timeout=60).read()
        except Exception as x: err=x; time.sleep(1.5*(i+1))
    raise err
def wms(layer,t,n,fmt): e,k=[int(v)*1000 for v in t.split('-')]; return url(f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&CRS=EPSG:2154&BBOX={e},{k},{e+1000},{k+1000}&LAYERS={layer}&WIDTH={n}&HEIGHT={n}&FORMAT={fmt}')
LI='IGNF_LIDAR-HD_%s_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'
def grid(kind,t,n):
    with MemoryFile(wms(LI%kind,t,n,'image/geotiff')) as m, m.open() as r: z=r.read(1).astype('f4')
    bad=~((z>50)&(z<900))
    if bad.any(): # the laser has not been everywhere
        with MemoryFile(wms('ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES'+('' if kind=='MNT' else '.MNS'),t,n,'image/geotiff')) as m, m.open() as r: z[bad]=r.read(1).astype('f4')[bad]; print(kind,t,'holes',round(float(bad.mean()),3),flush=True)
    return z
def job(j):
    k,t=j; o=G+f'{k}/{t}.'+('jpg' if k[0]=='i' else 'json' if k=='bat' else 'npy')
    if os.path.exists(o): return 1
    try:
        if k=='dtm': np.save(o,grid('MNT',t,500))
        elif k=='dsm': np.save(o,grid('MNS',t,1000))
        elif k=='dsm4': np.save(o,grid('MNS',t,250))
        elif k=='bat':
            e,n=[int(v)*1000 for v in t.split('-')]; f=[]
            while True:
                j=json.loads(url(f'https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&SRSNAME=EPSG:2154&BBOX={e},{n},{e+1000},{n+1000},EPSG:2154&OUTPUTFORMAT=application/json&COUNT=5000&STARTINDEX={len(f)}&SORTBY=cleabs')); f+=j['features']
                if len(j['features'])<5000: break
            json.dump([[x['properties'].get(c) for c in('cleabs','nature','usage_1','hauteur','altitude_minimale_sol','altitude_minimale_toit','altitude_maximale_toit','materiaux_de_la_toiture','materiaux_des_murs','date_d_apparition')]+[x['geometry']['coordinates']] for x in f],open(o,'w'))
        else: b=wms('HR.ORTHOIMAGERY.ORTHOPHOTOS',t,2048 if k=='img1' else 500,'image/jpeg'); Image.open(io.BytesIO(b)).load(); open(o,'wb').write(b)
        return 1
    except Exception as x: print(k,t,str(x)[:100],flush=True); return 0
if __name__=='__main__':
    N=[t for t in sorted(D,key=D.get) if D[t]<700]; A=sorted(D,key=D.get); print(len(A),'tiles, near',len(N),flush=True)
    for k in('dtm','dsm','dsm4','bat','img1','img2'): os.makedirs(G+k,exist_ok=True)
    J=[(k,t) for t in N for k in('dtm','dsm','img1','bat')]+[(k,t) for t in A for k in('dtm','bat','dsm4','img2')]
    with ThreadPoolExecutor(12) as x: r=list(x.map(job,J))
    print('done',sum(r),len(r))
