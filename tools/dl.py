import json,sys,os,rasterio,numpy as np
from rasterio.enums import Resampling
from concurrent.futures import ThreadPoolExecutor
from lib import *
from PIL import Image; from scipy.spatial import cKDTree; import urllib.request
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5',GDAL_HTTP_RETRY_DELAY='1',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
p=np.load(G+'path.npy'); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; q=np.c_[np.interp(np.arange(0,s[-1],50),s,p[:,0]),np.interp(np.arange(0,s[-1],50),s,p[:,1])]; K=cKDTree(q)
def dist(t):
    e,n=[int(x)*1000 for x in t.split('-')]; d,i=K.query([[e+500,n+500]]); x=q[i[0]]
    return np.hypot(max(e-x[0],0,x[0]-e-1000),max(n-x[1],0,x[1]-n-1000))
A,I,S,B=[json.load(open(G+f+'.json')) for f in('swissalti3d','swissimage-dop10','swisssurface3d-raster','swissbuildings3d_2')]
def pick(d,t,pat): return next((u for u in d.get(t,(0,[]))[1] if pat in u and u.endswith('.tif')),None)
def rd(u,n,rs,bands):
    with rasterio.open('/vsicurl/'+u) as r: return r.read(bands,out_shape=((len(bands),n,n)),resampling=rs)
def job(j):
    k,t=j
    try:
        if k=='dtm': o=G+f'dtm/{t}.npy'; u=pick(A,t,'_2_2056')
        elif k=='dsm': o=G+f'dsm/{t}.npy'; u=pick(S,t,'_0.5_')
        elif k=='img1': o=G+f'img1/{t}.jpg'; u=pick(I,t,'_0.1_')
        elif k=='img2': o=G+f'img2/{t}.jpg'; u=pick(I,t,'_2_2056')
        else:
            o=G+f'dxf/{t}.zip'
            if not os.path.exists(o): open(o+'.p','wb').write(urllib.request.urlopen(B[t][1][0],timeout=100).read()); os.rename(o+'.p',o)
            return 1
        if os.path.exists(o) or not u: return 1
        if k=='dtm': np.save(o,rd(u,500,Resampling.average,[1])[0].astype('f4'))
        elif k=='dsm': np.save(o,rd(u,1000,Resampling.average,[1])[0].astype('f4'))
        else: Image.fromarray(np.moveaxis(rd(u,2048 if k=='img1' else 500,Resampling.average,[1,2,3]),0,2)).save(o,quality=93)
        return 1
    except Exception as e: print(k,t,str(e)[:120],flush=True); return 0
D={t:dist(t) for t in A}; near=[t for t in D if D[t]<700]; json.dump(D,open(G+'dist.json','w'))
print(len(D),'near',len(near),flush=True)
J=[('dxf',t) for t in B]+[('dtm',t) for t in sorted(D,key=D.get)]+[('img1',t) for t in near]+[('dsm',t) for t in near]+[('img2',t) for t in D]
with ThreadPoolExecutor(20) as ex: r=list(ex.map(job,J))
print('done',sum(r),len(r))
