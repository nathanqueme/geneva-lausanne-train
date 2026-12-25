import json,os,io,urllib.request,rasterio,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image; from pyproj import Transformer; from lib import G
from scipy.ndimage import map_coordinates
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
E0,E1,N0,N1=2468000,2600000,1062000,1186000
z=11; n=2**z
W=Transformer.from_crs(2056,4326,always_xy=True)
def px(e,nn):
    lo,la=W.transform(e,nn); x=(lo+180)/360*n*256; y=(1-np.arcsinh(np.tan(np.radians(la)))/np.pi)/2*n*256; return x,y
cs=px(np.array([E0,E0,E1,E1]),np.array([N0,N1,N0,N1])); x0,x1=int(cs[0].min()//256),int(cs[0].max()//256); y0,y1=int(cs[1].min()//256),int(cs[1].max()//256)
def t(q):
    for a in range(4):
        try: return q,np.array(Image.open(io.BytesIO(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{q[0]}/{q[1]}.png',timeout=30).read())).convert('RGB')).astype('f4')
        except Exception as e: pass
M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),'f4')
with ThreadPoolExecutor(16) as ex:
    for (a,b),v in ex.map(t,[(a,b) for a in range(x0,x1+1) for b in range(y0,y1+1)]): M[(b-y0)*256:(b-y0+1)*256,(a-x0)*256:(a-x0+1)*256]=v[...,0]*256+v[...,1]+v[...,2]/256-32768
st=125; e=np.arange(E0,E1+1,st); nn=np.arange(N1,N0-1,-st); EE,NN=np.meshgrid(e,nn); X,Y=px(EE,NN)
from scipy.ndimage import gaussian_filter
H=map_coordinates(gaussian_filter(M,1.0),[Y-y0*256-.5,X-x0*256-.5],order=1); np.save(G+'far.npy',H.astype('f4')); print(H.shape,H.min(),H.max())
S=json.load(open(G+'sen.json')); st=62.5; e=np.arange(E0+st/2,E1,st); nn=np.arange(N1-st/2,N0,-st); EE,NN=np.meshgrid(e,nn); out=np.zeros(EE.shape+(3,),'f4'); have=np.zeros(EE.shape,bool)
LO,LA=W.transform(EE,NN)
for k in S:
    for c,_,p in S[k][:2]:
        try:
            with rasterio.open('/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/'+p+'TCI.tif') as r:
                a=r.read(out_shape=(3,1830,1830)); T=Transformer.from_crs(4326,r.crs,always_xy=True); x,y=T.transform(LO,LA); b=r.bounds
            u=(x-b.left)/60-.5; v=(b.top-y)/60-.5; m=(u>0)&(u<1829)&(v>0)&(v<1829)&~have
            c3=np.stack([map_coordinates(a[i].astype('f4'),[v[m],u[m]],order=1) for i in range(3)],-1); ok=c3.sum(-1)>3; q=np.argwhere(m)[ok]; out[q[:,0],q[:,1]]=c3[ok]; have[q[:,0],q[:,1]]=True; print(k,c,p.split('/')[-2],have.mean().round(3),flush=True)
        except Exception as ex: print(k,str(ex)[:100])
Image.fromarray(out.clip(0,255).astype('u1')).save(G+'far.png')
Image.fromarray(out.clip(0,255).astype('u1')).resize((1056,992)).save(G+'far_s.jpg')
