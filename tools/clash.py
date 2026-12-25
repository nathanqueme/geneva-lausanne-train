"""Which houses stand where the train has to pass? They are left out by tiles.py."""
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__))
import numpy as np; from lib import G; from scipy.spatial import cKDTree
L=np.load(G+'line.npy'); K=cKDTree(L[:,:2]); hit={}
for f in sorted(os.listdir(G+'bld')):
    a=np.load(G+'bld/'+f); v,fc,b=a['v'],a['f'],a['b']
    if not len(fc): continue
    d,_=K.query(v[:,:2],distance_upper_bound=60); near=np.isfinite(d); k=np.flatnonzero(near[fc].any(1)); t=v[fc[k]]
    # points inside each triangle, every ~0.7 m
    for tri,bi in zip(t,b[k]):
        n=int(min(60,max(2,np.ceil(max(np.linalg.norm(tri[1]-tri[0]),np.linalg.norm(tri[2]-tri[0]),np.linalg.norm(tri[2]-tri[1]))/.8)))); i,j=np.meshgrid(np.arange(n+1),np.arange(n+1)); m=i+j<=n; w=np.c_[i[m],j[m]]/n; p=tri[0]+w[:,:1]*(tri[1]-tri[0])+w[:,1:]*(tri[2]-tri[0])
        d,q=K.query(p[:,:2]); s=q; h=p[:,2]-L[q,2]
        # distance from the line itself, not from its points
        g=L[np.minimum(q+1,len(L)-1),:2]-L[np.maximum(q-1,0),:2]; g/=np.hypot(*g.T)[:,None]; o=np.abs((p[:,0]-L[q,0])*g[:,1]-(p[:,1]-L[q,1])*g[:,0]); e=np.abs((p[:,0]-L[q,0])*g[:,0]+(p[:,1]-L[q,1])*g[:,1])
        x=(o<1.75)&(h>.4)&(h<5.6)&(e<4)
        if x.any(): r=hit.setdefault((f[:-4],int(bi)),[1e9,0,0,9,-9]); r[0]=min(r[0],q[x].min()*5);r[1]=max(r[1],q[x].max()*5);r[2]+=int(x.sum());r[3]=min(r[3],h[x].min().round(1));r[4]=max(r[4],h[x].max().round(1))
for k,r in sorted(hit.items(),key=lambda x:x[1][0]): print(k,r)
json.dump([list(k) for k in hit],open(G+'clash.json','w'))
