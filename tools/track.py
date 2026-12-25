from lib import *; from shapely import wkb; import networkx as nx
t=pq.read_table(G+'segment.parquet',columns=['id','subtype','class','connectors','rail_flags','level_rules','names','geometry']).to_pylist()
r=[x for x in t if x['subtype']=='rail' and x['class'] in('standard_gauge','unknown')]
from collections import Counter
print(len(r),Counter(str(v) for x in r for f in (x['rail_flags'] or []) for v in f['values']))
g=nx.Graph(); GR=g; 
for x in r:
    c=en(wkb.loads(x['geometry']).coords); s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]
    fl={v for f in (x['rail_flags'] or []) for v in f['values']}
    cs=sorted(x['connectors'],key=lambda k:k['at'])
    w=1.0 if not fl&{'is_under_construction','is_abandoned','is_disused'} else 50
    nm=(x['names'] or {}).get('primary') or ''
    for a,b in zip(cs,cs[1:]):
        L=s[-1]; A,B=a['at']*L,b['at']*L
        pts=np.array([[np.interp(q,s,c[:,0]),np.interp(q,s,c[:,1])] for q in sorted({A,B,*[z for z in s if A<z<B]})])
        if B-A<.01: g.add_edge(a['connector_id'],b['connector_id'],w=0,pts=pts,id=x['id'],a=a['connector_id']); continue
        g.add_edge(a['connector_id'],b['connector_id'],w=(B-A)*w,pts=pts,id=x['id'],a=a['connector_id'],nm=nm)
P={}
for u,v,d in g.edges(data=True):
    P[d['a']]=d['pts'][0]; P[v if d['a']==u else u]=d['pts'][-1]
K=list(P); X=np.array([P[k] for k in K])
def near(lon,lat): q=en([[lon,lat]])[0]; i=np.argsort(np.hypot(*(X-q).T))[:40]; return [K[j] for j in i],q
a,_=near(6.1385,46.2082); b,_=near(6.6340,46.5163)
best=None
for s in a[:6]:
    d,p=nx.single_source_dijkstra(g,s,weight='w')
    for e in b[:12]:
        if e in d and (best is None or d[e]<best[0]): best=(d[e],p[e])
L,p=best; pts=[]
for u,v in zip(p,p[1:]):
    d=g[u][v]; q=d['pts'] if d['a']==u else d['pts'][::-1]; pts+=list(q if not pts else q[1:])
pts=np.array(pts); print('length km',L/1000,len(pts)); np.save(G+'path.npy',pts)
names=Counter(g[u][v].get('nm') for u,v in zip(p,p[1:])); print(names.most_common(8))
# In Lausanne, end on a track that has a platform beside it.
from shapely.geometry import LineString,Polygon
from shapely import wkb as W_
inf=pq.read_table(G+'infrastructure.parquet',columns=['class','geometry'],filters=[('class','=','platform')]).to_pylist(); c0=en([[6.6292,46.517]])[0]; PL=[]
for x in inf:
    g=W_.loads(x['geometry']); 
    if g.geom_type!='Polygon': continue
    g=Polygon(en(g.exterior.coords))
    if np.hypot(*(np.array(g.centroid.coords[0])-c0))<260 and g.length>400: PL.append(g)
print('platforms',[(round(g.length),round(g.area)) for g in PL])
res=[]
d,P2=nx.single_source_dijkstra(GR,p[0],weight='w')
def points(p):
    pts=[]
    for u,v in zip(p,p[1:]):
        e=GR[u][v]; q=e['pts'] if e['a']==u else e['pts'][::-1]; pts+=list(q if not pts else q[1:])
    return np.array(pts)
for k in {*near(6.6340,46.5163)[0],*near(6.6325,46.5166)[0],*near(6.6345,46.5160)[0]}:
    if k not in P2 or d[k]>L+400: continue
    q=points(P2[k]); l=LineString(q[-60:]); m=max((l.buffer(2.7).intersection(g).area,round(l.distance(g),2)) for g in PL); o=np.array([l.interpolate(z).coords[0] for z in np.arange(0,l.length,15)]); turn=np.abs(np.diff(np.unwrap(np.arctan2(*np.diff(o,axis=0).T[::-1])))).max(); res.append((m[0] if turn<1 else 0,-d[k],k))
res.sort(reverse=True); print([(round(a),round(-b),k[-4:]) for a,b,k in res[:12]]); pts=points(P2[res[0][2]]); np.save(G+'path.npy',pts); print('end',pts[-1],len(pts))
