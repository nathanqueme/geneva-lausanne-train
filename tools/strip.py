"""A sharp picture of the ground (25 cm) and its exact height, 64 m to each side of the line, unrolled along it."""
import sys,os,json,gzip; sys.path.insert(0,os.path.dirname(__file__))
import numpy as np,rasterio; from lib import G,DATA,MID,LINE; from rail import H; from PIL import Image
from rasterio.enums import Resampling; from concurrent.futures import ThreadPoolExecutor; from multiprocessing import Pool
from scipy.ndimage import map_coordinates
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5',GDAL_HTTP_RETRY_DELAY='1',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
O=DATA; L=np.load(G+'line.npy'); ds=5.; S=np.arange(len(L))*ds; END=S[-1]; C=256.; N=int(np.ceil(END/C))
def frame(s):
    p=np.c_[np.interp(s,S,L[:,0]),np.interp(s,S,L[:,1])]; a=np.c_[np.interp(s-6,S,L[:,0]),np.interp(s-6,S,L[:,1])]; b=np.c_[np.interp(s+6,S,L[:,0]),np.interp(s+6,S,L[:,1])]; d=b-a; d/=np.hypot(*d.T)[:,None]+1e-9; return p,d,np.interp(s,S,L[:,2])
def places(s,o): # o > 0 to the left
    p,d,z=frame(s); return p[:,0][:,None]-d[:,1][:,None]*o[None],p[:,1][:,None]+d[:,0][:,None]*o[None],z
def ex(k): i=np.arange(1024); return places(np.minimum(k*C+(i+.5)*.25,END),(np.arange(512)+.5)*.25-64)
def tiles():
    e,n,_=places(np.arange(0,END,10),np.arange(-64,65,8.)); return sorted(set(zip((e//1000).astype(int).ravel(),(n//1000).astype(int).ravel())))
I=json.load(open(G+'swissimage-dop10.json')) if LINE=='geneva' else {}
def get(t):
    o=G+f'img0/{t[0]}-{t[1]}.npy'
    if os.path.exists(o): return 1
    u=next((u for u in I.get(f'{t[0]}-{t[1]}',(0,[]))[1] if '_0.1_' in u and u.endswith('.tif')),None)
    if not u: print('no picture',t); return 0
    try:
        with rasterio.open('/vsicurl/'+u) as r: a=r.read([1,2,3],out_shape=(3,5000,5000),resampling=Resampling.average)
        np.save(o+'.p.npy',a); os.rename(o+'.p.npy',o); return 1
    except Exception as x: print(t,str(x)[:90],flush=True); return 0
def cut(k):
    e,n,_=ex(k); out=np.zeros(e.shape+(3,),'u1'); te=(e//1000).astype(int);tn=(n//1000).astype(int)
    for t in set(zip(te.ravel(),tn.ravel())):
        f=G+f'img0/{t[0]}-{t[1]}.npy'
        if not os.path.exists(f): continue
        a=np.load(f,mmap_mode='r'); m=(te==t[0])&(tn==t[1]); x=(e[m]-t[0]*1000)/.2-.5; y=(t[1]*1000+1000-n[m])/.2-.5; x0,y0=max(0,int(x.min())-1),max(0,int(y.min())-1); b=a[:,y0:int(y.max())+3,x0:int(x.max())+3].astype('f4')
        for c in range(3): out[...,c][m]=map_coordinates(b[c],[y-y0,x-x0],order=1,mode='nearest').clip(0,255)
    Image.fromarray(out.transpose(1,0,2)).save(O+f's/{k}.webp',quality=52,method=5); return os.path.getsize(O+f's/{k}.webp') # x: along, y: from right to left
def heights():
    s=np.minimum(np.arange(0,N*C+1,4.),END); o=np.linspace(-64,64,43); e,n,z=places(s,o); h=H(e.ravel(),n.ravel()).reshape(e.shape); 
    from scipy.ndimage import gaussian_filter; h=np.where(np.isnan(h),MID,h); h=gaussian_filter(h,.55); a=np.abs(o)[None]; lim=z[:,None]-.75+np.maximum(0,a-7)*.9; h=np.where((a<30)&(np.abs(h-z[:,None])<(9 if LINE=='geneva' else 25)),np.minimum(h,lim),h)
    q=np.round((h-z[:,None])*50).astype('<i2'); b=gzip.compress(np.diff(q,axis=0,prepend=np.zeros((1,43),'<i2')).astype('<i2').tobytes(),9); open(O+'strip.bin','wb').write(b); print('heights',q.shape,len(b)//1000,'KB')
if __name__=='__main__':
    os.makedirs(G+'img0',exist_ok=True); os.makedirs(O+'s',exist_ok=True); w=sys.argv[1]
    if w=='get': t=tiles(); print(len(t)); print(sum(ThreadPoolExecutor(12).map(get,t)))
    if w=='cut':
        with Pool(3) as p: r=p.map(cut,range(N)); print(N,sum(r)/1e6,'MB')
    if w=='heights': heights()
