"""The line itself, every other rail near it, platforms, stations, roads with traffic, and the far country."""
import sys,os,json,gzip,struct; sys.path.insert(0,os.path.dirname(__file__))
from lib import *; from tiles import shp,L,LK,LineString; import pyarrow.compute as pc
from rail import H; from shapely.geometry import Point,box; from scipy.ndimage import gaussian_filter1d as gf
O=DATA
s=np.r_[0,np.cumsum(np.hypot(*np.diff(L[:,:2],axis=0).T))]
fl=lambda x:{v for k in('road_flags','rail_flags') for f in (x.get(k) or []) for v in f['values']}
def put(name,b): open(O+name,'wb').write(gzip.compress(b,9)); print(name,len(gzip.compress(b,6))//1000,'KB')
W=lambda a:np.stack([a[:,0]-E0,a[:,2],-(a[:,1]-N0)],1).astype('<f4')
put('line.bin',W(L).tobytes())
def lines(items,hw,kind):
    """Ways cut into even steps, with a height that goes with the line's near the line."""
    out=[]
    for g,x in items:
        n=max(2,int(g.length/8)+1); p=np.array([g.interpolate(q,True).coords[0][:2] for q in np.linspace(0,1,n)])
        d,i=LK.query(p)
        if d.min()>hw: continue
        z=H(p[:,0],p[:,1]); z=np.where(np.isnan(z),MID,z); f=fl(x)
        if kind=='rail':
            near=np.abs(z-L[i,2])<2.6; k=np.clip((60-d)/35,0,1)*near; z=np.where(k>0,L[i,2]*k+z*(1-k),z)
            if len(z)>4: z=gf(z,1.6,mode='nearest')
        br='is_bridge' in f
        if br and n>2:  # a bridge goes straight over what is under it
            q=np.linspace(0,1,n); a,b=z[0],z[-1]; z=np.maximum(z,a+(b-a)*q)
            if kind=='road': 
                m=(d<14); 
                if m.any(): z=np.maximum(z,np.where(d<40,L[i,2]+6.2,0)*1.0) if z[m].mean()>L[i[m],2].mean()-1 else z
        out.append((p,z,f,x,g))
    return out
seg=shp('segment',None,['road_flags','rail_flags','names','level_rules'])
rails=[(g,x) for g,x in seg if x['subtype']=='rail' and x['class'] in('standard_gauge','unknown','narrow_gauge') and not fl(x)&{'is_disused','is_abandoned','is_tunnel','is_under_construction'}]
main=LineString(L[:,:2]).buffer(1.0)
if LINE!='geneva': # what is not our own track, also where it is only a part of a long way
    rails=[(q,x) for g,x in rails for h in [g.difference(main)] for q in getattr(h,'geoms',[h]) if q.length>25]
r=lines(rails,400,'rail'); b=b''; tot=0
keep=[]
for p,z,f,x,g in r:
    if g.intersection(main).length>.75*g.length and g.length>30: continue # that is our own
    keep.append((p,z,f,x)); a=W(np.c_[p,z]); b+=struct.pack('<HH',len(a),1 if 'is_bridge' in f else 0)+a.tobytes(); tot+=g.length
put('rails.bin',b); print('other rails km',tot/1000,len(keep))
CL={'motorway':(3,11),'trunk':(2,9),'primary':(2,8),'secondary':(1,7),'tertiary':(1,6.5),'residential':(0,5.5),'unclassified':(0,5),'motorway_link':(1,6),'living_street':(0,5)}
rd=lines([(g,x) for g,x in seg if x['subtype']=='road' and x['class'] in CL and 'is_tunnel' not in fl(x)],650,'road'); b=b'';nb=0
for p,z,f,x,g in rd:
    if not(CL[x['class']][0]>0 or 'is_bridge' in f): continue
    br='is_bridge' in f; nb+=br; a=W(np.c_[p,z]); b+=struct.pack('<HBB',len(a),CL[x['class']][0]|(8 if br else 0),int(CL[x['class']][1]*10))+a.tobytes()
put('roads.bin',b); print('roads',len(rd),'bridges',nb)
names=[n for n,_,_ in STOPS] if LINE!='geneva' else ['Genève','Genève-Sécheron','Chambésy','Les Tuileries','Genthod-Bellevue','Creux-de-Genthod','Versoix','Pont-Céard','Mies','Tannay','Coppet','Nyon','Gland','Rolle','Allaman','Etoy','St-Prex','Morges','Morges-Saint-Jean','Lonay-Préverenges','Denges-Echandens','Renens','Prilly-Malley','Lausanne']
SPOT={n:LK.query(en([[a,b]])[0]) for n,a,b in STOPS} if LINE!='geneva' else {}
inf=pq.read_table(G+'infrastructure.parquet',columns=['class','names','geometry','source_tags']).to_pylist()
from shapely import wkb
SP=dict(SPOT)
for x in inf:
    if x['class'] in('railway_station','railway_halt'):
        n=(x['names'] or {}).get('primary'); c=wkb.loads(x['geometry']).centroid; q=en([[c.x,c.y]])[0]; d,i=LK.query(q)
        if n in names and d<300 and (n not in SP or d<SP[n][0]): SP[n]=(d,i)
plat=[(g,x) for g,x in shp('infrastructure',(pc.field('class')=='platform'),['source_tags']) if LK.query(np.array(g.centroid.coords[0]))[0]<130]
P=[];pb=b''
for g,x in plat:
    c=np.array(g.centroid.coords[0]); d,i=LK.query(c)
    if min(abs(s[i]-s[SP[n][1]]) for n in SP)>420: continue
    if g.geom_type=='LineString': g=g.buffer(1.7,cap_style='flat')
    if g.length<70: continue
    g=g.simplify(.25); q=np.array(g.exterior.coords)[:-1]; j=LK.query(q)[1]; a=W(np.c_[q,L[j,2]]); pb+=struct.pack('<H',len(a))+struct.pack('<H',0)+a.tobytes(); P.append((s[i],d,g))
put('platforms.bin',pb); print('platforms',len(P))
st=[]
for n in names:
    if n not in SP: print('missing',n); continue
    k=s[SP[n][1]]; m=[]
    for q,d,g in P:
        if abs(q-k)<420:
            j=LK.query(np.array(g.exterior.coords))[1]; m.append((g.distance(Point(L[LK.query(np.array(g.centroid.coords[0]))[1],:2])),s[j].min(),s[j].max(),d))
    m.sort(); near=[x for x in m if x[0]<2.6 and x[2]-x[1]>60]
    a=dict(name=n,at=round(float(k),1),plats=[[round(float(v),1) for v in x] for x in m[:4]]); 
    if near: a['at']=round(float(max(near,key=lambda x:x[2]-x[1])[1]+max(near,key=lambda x:x[2]-x[1])[2])/2,1)
    st.append(a); print(n,a)
json.dump(dict(length=float(s[-1]),stations=st,ds=5),open(O+'line.json','w'),ensure_ascii=False)
