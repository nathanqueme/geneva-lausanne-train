"""The Alps, the Jura and the whole lake, coarse, for the distance."""
import sys,os,json,gzip; sys.path.insert(0,os.path.dirname(__file__))
from lib import *; from shapely import wkb; from shapely.geometry import Polygon; from PIL import Image; import mapbox_earcut as ec
from rasterio.features import rasterize; from rasterio.transform import from_origin
O=DATA; X0,X1,Y0,Y1=FAR
H=np.load(G+'far.npy')
if LINE=='geneva':
    t=pq.read_table(G+'water.parquet',columns=['class','geometry'],filters=[('class','=','lake')]).to_pylist(); best=None
    for x in t:
        g=wkb.loads(x['geometry'])
        for q in getattr(g,'geoms',[g]):
            if q.geom_type=='Polygon' and (best is None or q.area>best.area): best=q
    L=Polygon(en(best.exterior.coords),[en(i.coords) for i in best.interiors]); print('lake km2',L.area/1e6)
    k=rasterize([(L.buffer(-30),1)],H.shape,transform=from_origin(X0-62.5,Y1+62.5,125,125),dtype='u1')>0
    H=np.where(k,300,np.maximum(H,np.where(np.abs(H-372)<2,373,H)))  # 300 marks the lake
q=np.round(H*4).astype('<i4'); d=np.diff(q,axis=1,prepend=0); d[:,0]=np.diff(q[:,0],prepend=0); b=gzip.compress(d.astype('<i2').tobytes(),9); open(O+'far.bin','wb').write(b); print('far',H.shape,len(b)/1e6,'MB')
if LINE=='geneva': # the other line's waters come from river.py
    g=L.buffer(5).simplify(1.5); r=[np.array(g.exterior.coords)[:-1]]+[np.array(i.coords)[:-1] for i in g.interiors if Polygon(i).area>400]
    v=np.concatenate(r); i=ec.triangulate_float64(v,np.cumsum([len(a) for a in r])); a=np.c_[v[:,0]-E0,-(v[:,1]-N0)].astype('<f4')
    b=gzip.compress(np.array([len(a),len(i)],'<u4').tobytes()+a.tobytes()+i.astype('<u4').tobytes(),9); open(O+'lake.bin','wb').write(b); print('lake',len(a),len(i)//3,len(b)//1000,'KB')
im=np.asarray(Image.open(G+'far.png')).astype('f4')/255; im=np.clip(im*1.25+.02,0,1)**.86; Image.fromarray((im*255).astype('u1')).save(O+'far.webp',quality=62,method=5); print(os.path.getsize(O+'far.webp')/1e6)
D=json.load(open(G+'dist.json')); json.dump(sorted(D),open(O+'tiles.json','w'))
