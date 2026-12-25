"""The way of the rails from Toulouse-Matabiau to Brax-Léguevin, beside the platforms where the train stops. For LINE=toulouse."""
import networkx as nx; from lib import *; from shapely import wkb; from shapely.geometry import Point; from collections import Counter
t=pq.read_table(G+'segment.parquet',columns=['id','subtype','class','connectors','rail_flags','names','geometry']).to_pylist()
r=[x for x in t if x['subtype']=='rail' and x['class'] in('standard_gauge','unknown')]; g=nx.Graph(); P={}
for x in r:
    c=en(wkb.loads(x['geometry']).coords); s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; fl={v for f in (x['rail_flags'] or []) for v in f['values']}
    if fl&{'is_abandoned','is_disused','is_under_construction'}: continue
    cs=sorted(x['connectors'],key=lambda k:k['at'])
    for a,b in zip(cs,cs[1:]):
        A,B=a['at']*s[-1],b['at']*s[-1]; q=sorted({A,B,*[z for z in s if A<z<B]}); pts=np.array([[np.interp(z,s,c[:,0]),np.interp(z,s,c[:,1])] for z in q]); g.add_edge(a['connector_id'],b['connector_id'],w=B-A,pts=pts,a=a['connector_id'],nm=(x['names'] or {}).get('primary')); P[a['connector_id']]=pts[0]; P[b['connector_id']]=pts[-1]
K=list(P); X=np.array([P[k] for k in K]); near=lambda lo,la,n=30:[K[j] for j in np.argsort(np.hypot(*(X-en([[lo,la]])[0]).T))[:n]]
A=near(1.4542,43.6114,40); B=near(1.0815,43.6142,1); best=None; res=[]; al={} # the line runs on to L'Isle-Jourdain and Auch: it is cut a little beyond Brax-Léguevin
inf=pq.read_table(G+'infrastructure.parquet',columns=['class','geometry'],filters=[('class','=','platform')]).to_pylist(); from shapely.geometry import LineString,Polygon; c0=en([[1.45421,43.61143]])[0]; PL=[]
for x in inf:
    o=wkb.loads(x['geometry'])
    if o.geom_type=='Polygon':
        o=Polygon(en(o.exterior.coords))
        if o.distance(Point(c0))<200 and o.length>300: PL.append(o)
print('platforms',[(round(o.length),round(o.area)) for o in PL])
A=near(1.4530,43.6140,60)+near(1.4522,43.6155,60)
for a in A:
    d,p=nx.single_source_dijkstra(g,a,weight='w')
    for b in B:
        if b not in d: continue
        q=[]
        for u,v in zip(p[b],p[b][1:]): e=g[u][v]; q+=list(e['pts'] if e['a']==u else e['pts'][::-1])
        l=LineString(q[:400]); m=max(l.buffer(2.7).intersection(o).length for o in PL); res.append((round(m),-d[b],a)); al[a]=(d[b],p[b])
res.sort(reverse=True); print(res[:6]); L,p=al[res[0][2]]; pts=[]
for u,v in zip(p,p[1:]): d=g[u][v]; q=d['pts'] if d['a']==u else d['pts'][::-1]; pts+=list(q if not pts else q[1:])
pts=np.array(pts); l=LineString(pts); z=l.project(Point(en([[1.23653,43.61493]])[0])); q=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]; pts=np.r_[pts[q<z+300],[l.interpolate(z+300).coords[0]]]; print('Brax at',z); print('km',L/1000,len(pts),pts[0],pts[-1]); print(Counter(g[u][v]['nm'] for u,v in zip(p,p[1:])))

# Where two tracks lie side by side at a stop, the one with the platform (here: the left one).
from shapely import STRtree
s=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]; S=np.arange(0,s[-1],5); q=np.c_[np.interp(S,s,pts[:,0]),np.interp(S,s,pts[:,1])]; W=[LineString(en(wkb.loads(x['geometry']).coords)) for x in r]; R=STRtree(W)
for a,b in ((18050,19700),(21600,23400)):
    o=np.full(len(S),np.nan); d=np.gradient(q,axis=0); d/=np.hypot(*d.T)[:,None]; n=np.c_[-d[:,1],d[:,0]]
    for i in range(a//5,b//5):
        c=LineString([q[i]+n[i]*.6,q[i]+n[i]*5.6]); z=[(np.array(p.coords[0])-q[i])@n[i] for k in R.query(c) for h in [W[k].intersection(c)] for p in getattr(h,'geoms',[h]) if p.geom_type=='Point']
        if z: o[i]=max(z)
    ok=np.flatnonzero(~np.isnan(o)); print('side track',ok[0]*5,ok[-1]*5,o[ok[::12]].round(1)); lo,hi=ok[0]-14,ok[-1]+14; m=np.isnan(o); m[:lo]=False; f=np.zeros(len(S)); f[lo:hi]=np.interp(np.arange(lo,hi),np.r_[lo,ok,hi],np.r_[0,o[ok],0]); from scipy.ndimage import gaussian_filter1d; f=gaussian_filter1d(f,3); q=q+n*f[:,None]
np.save(G+'path.npy',q)
