"""The houses of the French line: outlines and heights from the BD TOPO, with tiled roofs put on top. Written like dxf.py writes the Swiss ones."""
import sys,json,math; from lib import *; from ign import grid; import mapbox_earcut as ec
from multiprocessing import Pool; from shapely.geometry import Polygon; from shapely.geometry.polygon import orient; from shapely.geometry import box; from shapely.ops import unary_union
from rasterio.features import rasterize; from rasterio.transform import from_origin; from scipy.ndimage import label
def fan(rings,z): # rings: outside first, each with one height -> triangles that look up
    v=np.concatenate(rings); h=np.concatenate([np.full(len(r),q) for r,q in zip(rings,z)]); i=ec.triangulate_float64(v,np.cumsum([len(r) for r in rings])).reshape(-1,3); p=np.c_[v,h][i]; a=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,2]; p=p[np.abs(a)>.01]; a=a[np.abs(a)>.01]; p[a<0]=p[a<0][:,::-1]; return p
ring=lambda r:np.array(r.coords)[:-1,:2]
polys=lambda g:[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>.3]
def roof(p,z,rise):
    """Every slope rises as steeply, up to where the slopes meet."""
    lo,hi=0.,25.
    for _ in range(14):
        m=(lo+hi)/2
        if p.buffer(-m,join_style='mitre').is_empty: hi=m
        else: lo=m
    r=lo; t=min(.62,max(.22,rise/r)) if r>.5 else 0
    if r<.8 or r>14: return fan([ring(p.exterior)]+[ring(i) for i in p.interiors],[z]*(1+len(p.interiors)))
    out=[]; steps=[0,r*.52,r*.95]; now=[p]
    for a,b in zip(steps,steps[1:]):
        nxt=[]
        for q in now:
            inn=[orient(k.simplify(.05)) for k in polys(q.buffer(-(b-a),join_style='mitre'))]; nxt+=inn
            R=[ring(q.exterior)]+[ring(i) for i in q.interiors]; Z=[z+a*t]*len(R); hole=[ring(k.exterior) for k in inn]
            if any(len(k.interiors) for k in inn): inn2=[(k,i) for k in inn for i in k.interiors]; out+=[fan([ring(q.exterior)]+hole,[z+a*t]+[z+b*t]*len(hole))]; out+=[fan([ring(i)]+[ring(h) for h in q.interiors if Polygon(i).contains(Polygon(h))],[z+b*t]+[z+a*t]*sum(Polygon(i).contains(Polygon(h)) for h in q.interiors)) for k,i in inn2]
            else: out.append(fan(R+hole,Z+[z+b*t]*len(hole)))
        now=nxt
    for q in now: out.append(fan([ring(q.exterior)]+[ring(i) for i in q.interiors],[z+steps[-1]*t]*(1+len(q.interiors))))
    return np.concatenate(out)
OLD=('Eglise','Chapelle','Château','Tour, donjon')
def scan(p,e,n,S): # what the laser saw inside an outline: heights and places
    a,b,c,d=p.bounds; c0,c1=max(0,int(a-e)),min(1000,int(c-e)+1); r0,r1=max(0,int(n+1000-d)),min(1000,int(n+1000-b)+1)
    if c1-c0<3 or r1-r0<3: return None
    k=rasterize([(p,1)],(r1-r0,c1-c0),transform=from_origin(e+c0,n+1000-r0,1,1),dtype='u1')>0; return (S[r0:r1,c0:c1],k,e+c0,n+1000-r0) if k.sum()>20 else None
def prism(p,base,z,top): # walls, and a roof that comes to a point
    a=ring(orient(p).exterior); b=np.roll(a,-1,0); q=lambda v,h:np.c_[v,np.full(len(v),h)]; A,C,D,E=q(a,base),q(b,base),q(b,z),q(a,z); m=np.tile([*np.array(p.centroid.coords[0]),top],(len(a),1)); return np.concatenate([np.stack([A,C,D],1),np.stack([A,D,E],1),np.stack([E,D,m],1)])
def towers(s,base,over):
    z,k,x,y=s; l,m=label(k&(z>over+4.5)); out=[]
    for i in range(1,m+1):
        r,c=np.nonzero(l==i)
        if len(r)<7: continue
        g=unary_union([box(x+u,y-v-1,x+u+1,y-v) for u,v in zip(c,r)]); q=g.minimum_rotated_rectangle; w=q.area; a=ring(q.exterior); L=np.hypot(*(a[1]-a[0])),np.hypot(*(a[2]-a[1])); h=z[l==i]
        if g.area/w<.88 and max(L)<1.35*min(L): o=q.centroid; f=sum(L)/4; q=Polygon([(o.x+f*1.05*math.cos(j*math.pi/4+.39),o.y+f*1.05*math.sin(j*math.pi/4+.39)) for j in range(8)]) # round or eight-sided
        if max(L)>30: continue
        wall=max(over+2,float(np.percentile(h,40))); out.append(prism(q,base,wall,max(wall+.6,float(h.max()))))
    return out
def one(t):
    J=json.load(open(G+f'bat/{t}.json')); e,n=[int(v)*1000 for v in t.split('-')]; T=[];B=[];K=[]; bad=0; dtm=np.load(G+f'dtm/{t}.npy'); more=[]
    if any(x[1] in OLD for x in J): # churches and castles have towers: the finer scan
        f=G+f'dsm1/{t}.npy'; f=G+f'dsm/{t}.npy' if os.path.exists(G+f'dsm/{t}.npy') else f
        if not os.path.exists(f): os.makedirs(G+'dsm1',exist_ok=True); np.save(f,grid('MNS',t,1000))
        S=np.load(f)
    for _,nature,use,h,gs,lo,hi,mr,mw,_,geo in J:
        for co in geo:
            if len(co)==0 or len(co[0])<4: continue
            p=Polygon([c[:2] for c in co[0]],[[c[:2] for c in i] for i in co[1:] if len(i)>3])
            if not p.is_valid: p=max(polys(p.buffer(0)) or [Polygon()],key=lambda q:q.area)
            if p.area<9: continue
            c=p.representative_point()
            if not(e<=c.x<e+1000 and n<=c.y<n+1000): continue
            p=p.simplify(.3); p=orient(Polygon(p.exterior,[i for i in p.interiors if Polygon(i).area>6]))
            if p.is_empty or p.area<9: continue
            v=ring(p.exterior); g=dtm[np.clip(((n+1000-v[:,1])/2).astype(int),0,499),np.clip(((v[:,0]-e)/2).astype(int),0,499)]; base=float(g.min())
            if not h or h<1: h=3.2 if p.area<40 else 4.5
            z=lo if lo and base+1.5<lo<base+130 else float(np.median(g))+h; rise=(hi-lo) if hi and lo and 0<hi-lo<9 else 1.4
            tile=(mr or '1')[0] in '12'; flat=(p.area>650 and not(tile and mr and p.area<1500)) or (mr and mr[0] in '34') or rise<.35 or (z-base>13 and not mr) or nature in('Industriel, agricole ou commercial','Serre','Silo')
            old=scan(p,e,n,S) if nature in OLD and p.area>25 else None
            if old:
                q=np.percentile(old[0][old[1]],[22,78]); z=max(base+3,float(q[0])); rise=float(min(8,max(.6,q[1]-q[0]))); flat=False
                if nature!='Tour, donjon': more+=[(b,'s') for b in towers(old,base-1.2,float(q[1]))]
            try: r=fan([ring(p.exterior)]+[ring(i) for i in p.interiors],[z]*(1+len(p.interiors))) if flat else roof(p,z,rise)
            except Exception: bad+=1; r=fan([ring(p.exterior)],[z])
            W=[]
            for q in [p.exterior,*p.interiors]:
                a=ring(q); b=np.roll(a,-1,0); A=np.c_[a,np.full(len(a),base-1.2)];C=np.c_[b,np.full(len(a),base-1.2)];D=np.c_[b,np.full(len(a),z)];E=np.c_[a,np.full(len(a),z)]; W+=[np.stack([A,C,D],1),np.stack([A,D,E],1)]
            x=np.concatenate([*W,r]); T.append(x); B.append(np.full(len(x),len(K)))
            w=(mw or '')[:1]; s=int(c.x*7+c.y*3)%100; K.append('s' if nature in OLD[:2] else 'b' if nature in OLD or w=='4' or (w in '09' and s<34) else 'g' if w=='3' or (not w and p.area>400) else 'c')
    for x,k in more: T.append(x); B.append(np.full(len(x),len(K))); K.append(k)
    if not T: return 0,0
    T=np.concatenate(T); np.savez(G+f'bld/{t}.npz',v=T.reshape(-1,3),f=np.arange(len(T)*3,dtype='i4').reshape(-1,3),b=np.concatenate(B).astype('i4'),l=np.array(K)); return len(K),len(T),bad
if __name__=='__main__':
    os.makedirs(G+'bld',exist_ok=True); D=json.load(open(G+'dist.json'))
    with Pool(4) as p: r=p.map(one,sorted(D),chunksize=4)
    print('houses',sum(x[0] for x in r),'triangles',sum(x[1] for x in r),'without a slope',sum(x[2] for x in r if len(x)>2))
