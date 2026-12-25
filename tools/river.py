"""Rivers, canals and ponds of the French line, each at its own height: a map for tiles.py and a mesh for the game."""
import sys,json,gzip; from lib import *; from ign import url,D; from shapely.geometry import shape,box; from shapely.ops import unary_union; import mapbox_earcut as ec
from rasterio.features import rasterize; from rasterio.transform import from_origin; from scipy.ndimage import gaussian_filter,distance_transform_edt,label,map_coordinates
K=np.array([[int(v) for v in t.split('-')] for t in D]); e0,n0=K.min(0)*1000; e1,n1=(K.max(0)+1)*1000; f=[]; o=G+'water.json'
if not os.path.exists(o):
    while True:
        j=json.loads(url(f'https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:surface_hydrographique&SRSNAME=EPSG:2154&BBOX={e0},{n0},{e1},{n1},EPSG:2154&OUTPUTFORMAT=application/json&COUNT=5000&STARTINDEX={len(f)}&SORTBY=cleabs')); f+=j['features']
        if len(j['features'])<5000: break
    json.dump(f,open(o,'w'))
f=json.load(open(o)); near=unary_union([box(int(a)*1000,int(b)*1000,int(a)*1000+1000,int(b)*1000+1000) for a,b in (t.split('-') for t in D)]); from collections import Counter; print(Counter(x['properties'].get('nature') for x in f))
P=[]
for x in f:
    g=shape(x['geometry']).buffer(0).intersection(near)
    if x['properties'].get('position_par_rapport_au_sol') not in(None,'0',0) or x['properties'].get('persistance')=='Intermittent': continue
    P+=[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>500]
u=unary_union([p.buffer(.05) for p in P]); P=[q for q in getattr(u,'geoms',[u])]; w,h=(e1-e0)//4,(n1-n0)//4; tf=from_origin(e0,n1,4,4)
Z=np.full((h,w),MID,'f4')
for t in D:
    a,b=[int(v)*1000 for v in t.split('-')]; r=(n1-b-1000)//4; c=(a-e0)//4; z=np.load(G+f'dtm/{t}.npy'); Z[r:r+250,c:c+250]=np.minimum.reduce([z[::2,::2],z[1::2,::2],z[::2,1::2],z[1::2,1::2]])
k=rasterize([(p,i+1) for i,p in enumerate(P)],(h,w),transform=tf,dtype='i4',all_touched=True); m=k>0; L=Z.copy()
# the height of the water: low values count, and it changes slowly along the stream; still water has one height
for q in(3,10): a=gaussian_filter(m.astype('f4'),q); L=np.where(m,np.minimum(L,gaussian_filter(np.where(m,L,0),q)/np.maximum(a,1e-3)),L)
a=gaussian_filter(m.astype('f4'),6); L=np.where(m,gaussian_filter(np.where(m,L,0),6)/np.maximum(a,1e-3),L); i=distance_transform_edt(~m,return_distances=False,return_indices=True); L=L[tuple(i)]
sm=rasterize([(p,1) for p in P],(h,w),transform=tf,dtype='u1')>0; d=(distance_transform_edt(sm)-distance_transform_edt(~sm))*4
np.savez_compressed(G+'river.npz',d=np.clip(d,-60,60).astype('f4'),z=L.astype('f4'),x=e0,y=n1)
V=[];I=[];n=0
for p in P:
    p=p.buffer(1.2).simplify(.6); b=p.bounds
    for x in np.arange(b[0]//100*100,b[2],100):
        for y in np.arange(b[1]//100*100,b[3],100):
            g=p.intersection(box(x,y,x+100,y+100))
            for q in getattr(g,'geoms',[g]):
                if q.geom_type!='Polygon' or q.area<1: continue
                r=[np.array(q.exterior.coords)[:-1]]+[np.array(i.coords)[:-1] for i in q.interiors]; v=np.concatenate(r); t=ec.triangulate_float64(v,np.cumsum([len(c) for c in r])); z=map_coordinates(L,[(n1-v[:,1])/4-.5,(v[:,0]-e0)/4-.5],order=1,mode='nearest'); V.append(np.c_[v[:,0]-E0,z,-(v[:,1]-N0)]); I.append(t+n); n+=len(v)
V=np.concatenate(V).astype('<f4');I=np.concatenate(I).astype('<u4'); b=gzip.compress(np.array([len(V),len(I)],'<u4').tobytes()+V.tobytes()+I.tobytes(),9); open(DATA+'lake.bin','wb').write(b); print('waters',len(P),'corners',len(V),len(b)//1000,'KB','heights',V[:,1].min(),V[:,1].max())
S=np.load(G+'line.npy')
for s in range(0,len(S),1):
    if s*5 in(1000,5300,5550,6100,6200): r,c=int((n1-S[s,1])/4),int((S[s,0]-e0)/4); print(s*5,'rail',S[s,2],'water',L[r,c],d[r,c])
