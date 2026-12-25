"""One file for each square kilometre along the line: ground, buildings, trees and vines."""
import sys,os,json,gzip,struct; sys.path.insert(0,os.path.dirname(__file__))
from lib import *; import pyarrow.compute as pc
from shapely import wkb,STRtree,box; from shapely.geometry import Polygon,LineString
from shapely.ops import unary_union
from rasterio.features import rasterize; from rasterio.transform import from_origin
from scipy.ndimage import maximum_filter,binary_dilation,gaussian_filter,distance_transform_edt,map_coordinates
from scipy.spatial import cKDTree; from PIL import Image; from multiprocessing import Pool
OUT=DATA+'t/'
L=np.load(G+'line.npy'); D=json.load(open(G+'dist.json')); LK=cKDTree(L[:,:2])
def shp(f,filt,cols=[]):
    t=pq.read_table(G+f+'.parquet',columns=['geometry','class','subtype']+cols,filters=filt).to_pylist(); out=[]
    for x in t:
        g=wkb.loads(x['geometry'])
        for q in getattr(g,'geoms',[g]):
            if q.geom_type=='Polygon': out.append((Polygon(en(q.exterior.coords),[en(i.coords) for i in q.interiors]),x))
            elif q.geom_type=='LineString': out.append((LineString(en(q.coords)),x))
    return out
def setup(dxf=True):
    global LAKE,VINE,OB,BR,RAIL,DX,PLAT,OUT_
    OUT_={tuple(x) for x in json.load(open(G+'clash.json'))}
    b=[g.buffer(4) for g,_ in shp('infrastructure',(pc.field('class')=='platform'))]; b=[g for g in b if g.geom_type=='Polygon']; PLAT=(b,STRtree(b)); global PC; PC=cKDTree(np.array([g.centroid.coords[0] for g in b]))
    w=shp('water',(pc.field('class')=='lake')); LAKE=max((g for g,_ in w if g.geom_type=='Polygon'),key=lambda g:g.area) if LINE=='geneva' else None
    VINE=[g.buffer(0) for g,_ in shp('land_use',(pc.field('class')=='vineyard')) if g.geom_type=='Polygon']; VINE=(VINE,STRtree(VINE))
    b=[g for g,_ in shp('building',None) if g.geom_type=='Polygon']; OB=(b,STRtree(b))
    s=shp('segment',None,['road_flags','rail_flags']); fl=lambda x:{v for k in('road_flags','rail_flags') for f in (x[k] or []) for v in f['values']}
    b=[g for g,x in s if 'is_bridge' in fl(x)]; BR=(b,STRtree(b))
    b=[g for g,x in s if x['subtype']=='rail' and x['class'] not in('subway','tram','funicular') and not fl(x)&{'is_tunnel','is_disused','is_abandoned'}]; RAIL=(b,STRtree(b))
    global RIVER; RIVER=None
    if os.path.exists(G+'river.npz'): a=np.load(G+'river.npz'); RIVER=(np.stack([a['d'],a['z']]).astype('f4'),float(a['x']),float(a['y']))
    DX={}
    for f in sorted(os.listdir(G+'bld')) if dxf else []:
        a=np.load(G+'bld/'+f); v,fc,bi,ly=a['v'],a['f'],a['b'],a['l']
        if not len(fc): continue
        o=np.argsort(bi,kind='stable'); fc,bi=fc[o],bi[o]; st=np.flatnonzero(np.r_[True,np.diff(bi)>0,True])
        for i,j in zip(st,st[1:]):
            
            if (f[:-4],int(bi[i])) in OUT_: continue
            p=v[fc[i:j]]; c=p.reshape(-1,3).mean(0); DX.setdefault(f'{int(c[0]//1000)}-{int(c[1]//1000)}',[]).append((p,ly[bi[i]]))
def near(tr,b): return [tr[0][i] for i in tr[1].query(b)]
def grid(d,t,n):
    """A grid with one more ring than the tile, from its neighbours."""
    e,k=map(int,t.split('-')); g=np.full((3*n,3*n),np.nan,'f4')
    for a in range(3):
        for b in range(3):
            f=G+f'{d}/{e-1+a}-{k+1-b}.npy'
            if os.path.exists(f): g[b*n:b*n+n,a*n:a*n+n]=np.load(f)
    if np.isnan(g).any():
        i=distance_transform_edt(np.isnan(g),return_distances=False,return_indices=True); g=g[tuple(i)]
    return g
def buildings(t,x0,y0,h0,dtm,full,dsm):
    pos=[];uv=[];st=[]; cov=[]
    f=G+f'img1/{t}.jpg'; f=f if os.path.exists(f) else G+f'img2/{t}.jpg'; pic=np.asarray(Image.open(f)) if os.path.exists(f) else np.full((8,8,3),128,'u1'); pn=pic.shape[0]
    def roof(c): # one colour for the whole roof: what the photograph shows most, as 5+6+5 bits
        k=pic[np.clip(((y0+1000-c[:,1])/1000*pn).astype(int),0,pn-1),np.clip(((c[:,0]-x0)/1000*pn).astype(int),0,pn-1)].astype(float); l=k.sum(1); k=k[(l>=np.percentile(l,35))&(l<=np.percentile(l,85))] if len(k)>5 else k; q=np.median(k,0) if len(k) else np.array([128.,120,115]); m=q.mean(); q=np.clip(m+(q-m)*1.15,0,255); q=q*max(1,58/max(m,1)); q=np.clip(q,0,255).astype(int)
        v=(q[0]>>3)<<11|(q[1]>>2)<<5|(q[2]>>3); return v-65536 if v>32767 else v
    def add(tri,ground,fid,plain=False):
        a=tri[:,1]-tri[:,0]; b=tri[:,2]-tri[:,0]; nr=np.cross(a,b); ar=np.linalg.norm(nr,axis=1); k=ar>.05; tri,nr,ar=tri[k],nr[k],ar[k]
        if not len(tri): return
        nr/=ar[:,None]; wall=np.abs(nr[:,2])<.2
        top=tri[...,2].max(); foot=ar[~wall&(np.abs(nr[:,2])>.2)].sum()/4
        # floors nobody sees
        k=~((np.abs(nr[:,2])>.95)&(tri[...,2].max(1)<ground+1.2)); tri,nr,wall=tri[k],nr[k],wall[k]
        if not len(tri): return
        H=np.percentile(tri[wall][...,2],75)-ground if wall.any() else 3
        typ=2 if foot>900 and H<16 else 1 if H>8.5 or foot>330 else 0
        fl=max(1,round(H/(4.5 if typ==2 else 2.9))); fh=max(2.4,H/fl); U=np.zeros((len(tri),3,2))
        w=np.flatnonzero(wall)
        if len(w):
            ang=np.arctan2(nr[w,1],nr[w,0]); ang=np.where(ang<0,ang+np.pi,ang); key={}
            for q,i in enumerate(w):
                d=(tri[i,0,0]-x0)*np.cos(ang[q])+(tri[i,0,1]-y0)*np.sin(ang[q]); key.setdefault((round(ang[q]*12)%38,round(d*1.2)),[]).append(i)
            for g in key.values():
                a=nr[g[0]]; tx,ty=-a[1],a[0]; u=(tri[g][...,0]-x0)*tx+(tri[g][...,1]-y0)*ty; u-=u.min(); W=u.max(); bay=max(0,round(W/(6. if typ==2 else 2.9))) if W>1.8 and not plain else 0
                U[g,:,0]=(u/max(W,.1)*bay) if bay else -1; U[g,:,1]=(tri[g][...,2]-ground)/fh
        up=np.flatnonzero(~wall)
        if len(up): # the colour at many places on the roof, larger faces more often
            wt=np.random.default_rng(fid).random((160,2)); wt=np.where(wt.sum(1,keepdims=True)>1,1-wt,wt); a=np.abs(np.cross(tri[up,1]-tri[up,0],tri[up,2]-tri[up,0])[:,2])+1e-6; i=up[np.searchsorted(np.cumsum(a)/a.sum(),(np.arange(160)+.5)/160).clip(0,len(up)-1)]; q=tri[i,0]+wt[:,:1]*(tri[i,1]-tri[i,0])+wt[:,1:]*(tri[i,2]-tri[i,0]); U[up,:,0]=roof(q)/200
        pos.append(tri.reshape(-1,3)); uv.append(U.reshape(-1,2)); st.append(np.repeat(np.c_[np.where(wall,typ+1,0),np.full(len(tri),fid),np.full(len(tri),min(255,max(1,fl))),np.zeros(len(tri))],3,0))
    def g_at(x,y): return dtm[min(499,max(0,int((y0+1000-y)/2))),min(499,max(0,int((x-x0)/2)))]
    n=0
    for tri,ly in DX.get(t,[]):
        c=tri.reshape(-1,3); m=c.mean(0)
        # Station roofs: the stations have their own, see src/way/stations.js
        if PC.query(m[:2])[0]<160:
            q=c[:,:2]; f=box(*q.min(0),*q.max(0)); on=near(PLAT,f)+[b.buffer(2.2) for b in near(RAIL,f)]
            if on:
                a=np.abs(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])[:,2]); k=a>.3; g=unary_union([Polygon(z).buffer(.01) for z in tri[k][...,:2]]) if k.any() else None
                if g is not None and g.area>0 and g.intersection(unary_union(on)).area>.45*g.area: continue
        if not full and str(ly)!='s' and (np.ptp(c[:,2])<4.5 or len(tri)>400): continue
        fid=int(abs(m[0]*7.3+m[1]*3.1))%256; fid={'b':fid*110//256,'s':fid*110//256,'c':110+fid*80//256,'g':190+fid*66//256}.get(str(ly),fid); add(tri,g_at(m[0],m[1]),fid,str(ly)=='s'); n+=1
        q=tri[np.abs(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])[:,2])>.5][...,:2]
        cov+=[(Polygon(z),1) for z in q]
    tf=from_origin(x0,y0+1000,1,1); cv=rasterize(cov,(1000,1000),transform=tf,dtype='u1') if cov else np.zeros((1000,1000),'u1')
    m2=0
    if full and dsm is not None:
        dt=np.repeat(np.repeat(dtm,2,0),2,1); hh=dsm-dt
        for g in near(OB,box(x0,y0,x0+1000,y0+1000)):
            c=g.centroid
            if not(x0<=c.x<x0+1000 and y0<=c.y<y0+1000) or g.area<25: continue
            if PC.query([c.x,c.y])[0]<160 or g.area>800:
                on=near(PLAT,g)+[b.buffer(2.2) for b in near(RAIL,g)]
                if on and g.buffer(0).intersection(unary_union(on)).area>(.2 if PC.query([c.x,c.y])[0]<160 else .5)*g.area: continue
            k=rasterize([(g,1)],(1000,1000),transform=tf,dtype='u1')if g.area>2000 else None
            if k is None:
                a,b,e,f=[int(v) for v in g.bounds]; a-=x0;b-=y0;e-=x0-1;f-=y0-1; r0,r1=max(0,1000-f-1),min(1000,1000-b+1); c0,c1=max(0,a),min(1000,e+1)
                if r1<=r0 or c1<=c0: continue
                k=rasterize([(g,1)],(r1-r0,c1-c0),transform=from_origin(x0+c0,y0+1000-r0,1,1),dtype='u1'); sl=(slice(r0,r1),slice(c0,c1))
            else: sl=(slice(None),slice(None))
            k=k>0
            if k.sum()<12 or cv[sl][k].mean()>.25: continue
            H=float(np.percentile(hh[sl][k],60))
            if H<2.5 or H>120: continue
            cv[sl][k]=1; z=float(np.median(dt[sl][k])); g=g.simplify(.4); p=np.array(g.exterior.coords)[:-1]
            if len(p)<3: continue
            if Polygon(p).exterior.is_ccw is False: p=p[::-1]
            q=np.roll(p,-1,0); lo=np.full(len(p),z-1.5); hi=np.full(len(p),z+H)
            A=np.c_[p,lo];B=np.c_[q,lo];C=np.c_[q,hi];E=np.c_[p,hi]; T=[np.stack([A,B,C],1),np.stack([A,C,E],1)]
            import mapbox_earcut as ec
            i=ec.triangulate_float64(p,np.array([len(p)])).reshape(-1,3); T.append(np.c_[p,hi][i]); add(np.concatenate(T),z,int(p[0].sum())%256); m2+=1
    if not pos: return b'',0,cv,(n,m2)
    P=np.concatenate(pos);U=np.concatenate(uv);S=np.concatenate(st).astype('u1')
    a=np.zeros(len(P),dtype=[('p','<i2',3),('u','<i2',2),('s','u1',2),('f','u1',2)])
    a['p'][:,0]=np.clip((P[:,0]-x0-500)*50,-32767,32767);a['p'][:,1]=np.clip((P[:,2]-h0)*50,-32767,32767);a['p'][:,2]=np.clip(-(P[:,1]-y0-500)*50,-32767,32767)
    a['u']=np.clip(np.round(U*200),-32768,32767);a['s']=S[:,:2];a['f']=S[:,2:]
    return a.tobytes(),len(a),cv,(n,m2)
def trees(t,x0,y0,h0,dtm3,cv,dist):
    full=dist<700 and os.path.exists(G+f'dsm/{t}.npy'); n=1000 if full else 250; c=1000/n
    dsm=np.load(G+(f'dsm/{t}.npy' if full else f'dsm4/{t}.npy'))
    q=(np.arange(n)+.5)*c/2-.5+500; R,C=np.meshgrid(q,q,indexing='ij'); g=map_coordinates(dtm3,[R,C],order=1); h=dsm-g
    tf=from_origin(x0,y0+1000,c,c); bb=box(x0,y0,x0+1000,y0+1000)
    no=np.zeros((n,n),bool)
    if full: no|=binary_dilation(cv>0,iterations=2)
    else: no|=rasterize([(b,1) for b in near(OB,bb)] or [(box(0,0,1,1),1)],(n,n),transform=tf,dtype='u1',all_touched=True)>0
    s=[(b.buffer(9),1) for b in near(BR,bb)]+[(b.buffer(4.5),1) for b in near(RAIL,bb)]+[(b,1) for b in near(PLAT,bb)]
    if s: no|=rasterize(s,(n,n),transform=tf,dtype='u1')>0
    h=np.where(no|(h>45),0,h); hs=gaussian_filter(h,.8) if full else h
    big=maximum_filter(hs,9 if full else 5); mid=maximum_filter(hs,5 if full else 3)
    pk=((hs==big)|((hs==mid)&(hs<7 if full else False)))&(h>(2.6 if full else 5))
    r,k=np.nonzero(pk)
    if not len(r): return b'',0
    im=np.asarray(Image.open(G+(f'img1/{t}.jpg' if full else f'img2/{t}.jpg')).resize((n,n),Image.BOX)).astype(int); col=im[r,k]
    # not lamp posts, cranes or cars: something green or brown, or tall
    bl=col[:,2]-(col[:,0]+col[:,1])/2; ok=(bl<6)|(h[r,k]>9); r,k,col=r[ok],k[ok],col[ok]
    rng=np.random.default_rng(int(t.replace('-','')));cap=5200 if dist<250 else 3500 if full else 2300 if dist<2500 else 1100
    if len(r)>cap: i=rng.permutation(len(r))[:cap]; r,k,col=r[i],k[i],col[i]
    H=h[r,k]; a=np.zeros(len(r),dtype=[('x','<u2'),('z','<u2'),('y','<i2'),('h','u1'),('r','u1'),('c','u1',3),('k','u1')])
    j=rng.uniform(-.4,.4,(2,len(r)))
    a['x']=(k+.5+j[0])*c*65;a['z']=(r+.5+j[1])*c*65;a['y']=(g[r,k]-h0)*50;a['h']=np.clip(H*5,0,255)
    # how far the crown goes: till it is half as high
    w=np.full(len(r),.5)
    for m in range(1,8 if full else 3):
        e=np.minimum.reduce([h[np.clip(r+m*dy,0,n-1),np.clip(k+m*dx,0,n-1)] for dx,dy in((1,0),(-1,0),(0,1),(0,-1))]); w=np.where((e>H*.5)&(w>=(m-1)*c),(m+.5)*c,w)
    a['r']=np.clip(np.clip(w,H*.16,H*.42)*12,8,255);a['c']=col;a['k']=((w<H*.2)&(H>13)&(col.sum(1)<230)).astype('u1')
    return a.tobytes(),len(a)
def vines(t,x0,y0,h0,dtm):
    """Which way the rows run is read from the photograph."""
    f=G+f'img1/{t}.jpg'
    if not os.path.exists(f): return b'',0
    bb=box(x0,y0,x0+1000,y0+1000); V=[v.intersection(bb) for v in near(VINE,bb)]; V=[v for v in V if v.area>300]
    if not V: return b'',0
    im=np.asarray(Image.open(f).convert('L')).astype('f4'); im=im-gaussian_filter(im,4); px=1000/2048
    out=[]; mid=L[LK.query([[x0+500,y0+500]])[1][0],:2]
    for c in range(0,1000,50):
        for d in range(0,1000,50):
            q=box(x0+c,y0+d,x0+c+50,y0+d+50)
            if LK.query([[x0+c+25,y0+d+25]])[0][0]>420: continue
            hit=[v for v in V if v.intersects(q)]
            if not hit: continue
            w=unary_union(hit).intersection(q).buffer(-.8)
            if w.area<60: continue
            r1=int((1000-d)/px);r0=int((950-d)/px);k0=int(c/px);k1=int((c+50)/px); a=im[r0:r1,k0:k1]; gy,gx=np.gradient(a)
            th=.5*np.arctan2(2*(gx*gy).mean(),(gx*gx-gy*gy).mean()) # across the rows, in picture axes
            dx,dy=-np.sin(th),-np.cos(th) # along the rows, y to the north
            nx,ny=-dy,dx; cx,cy=x0+c+25,y0+d+25; off=(cx-x0)*nx+(cy-y0)*ny; sp=2.0
            for z in np.arange(np.ceil((off-36)/sp)*sp,off+36,sp):
                bx,by=x0+z*nx,y0+z*ny; m=(cx-bx)*dx+(cy-by)*dy; s=w.intersection(LineString([(bx+(m-38)*dx,by+(m-38)*dy),(bx+(m+38)*dx,by+(m+38)*dy)]))
                for l in getattr(s,'geoms',[s]):
                    if l.geom_type=='LineString' and l.length>3: out.append([*l.coords[0],*l.coords[-1]])
    if not out: return b'',0
    o=np.array(out); a=np.zeros((len(o),6),'<i2'); at=lambda x,y:dtm[np.clip(((y0+1000-y)/2).astype(int),0,499),np.clip(((x-x0)/2).astype(int),0,499)]
    for i in(0,1): a[:,3*i]=(o[:,2*i]-x0-500)*50; a[:,3*i+1]=(at(o[:,2*i],o[:,2*i+1])-h0)*50; a[:,3*i+2]=-(o[:,2*i+1]-y0-500)*50
    return a.tobytes(),len(a)
def heights(t):
    """The ground of a square as the game draws it."""
    e,n=map(int,t.split('-')); x0,y0=e*1000,n*1000; dist=D[t]; full=dist<700; d3=grid('dtm',t,500); dtm=d3[500:1000,500:1000]
    step=4 if dist<200 else 8 if full else 20; m=1000//step
    q=(np.arange(m+1)*step)/2-.5+500; R,C=np.meshgrid(q,q,indexing='ij'); sm=gaussian_filter(d3,.6 if step==4 else 1.2 if step==8 else 3.5); h=map_coordinates(sm,[R,C],order=1)
    X,Y=np.meshgrid(x0+np.arange(m+1)*step,y0+1000-np.arange(m+1)*step)
    # the bed of the lake
    b=box(x0-300,y0-300,x0+1300,y0+1300); lk=LAKE.intersection(b) if LAKE else Polygon(); water=0.
    if not lk.is_empty:
        k=rasterize([(lk,1)],(800,800),transform=from_origin(x0-300,y0+1300,2,2),dtype='u1'); dd=distance_transform_edt(k)*2-distance_transform_edt(1-k)*2
        v=map_coordinates(dd,[(np.arange(m+1)*step+300)[:,None].repeat(m+1,1)/2,(np.arange(m+1)*step+300)[None].repeat(m+1,0)/2],order=1); water=float((v>0).mean())
        h=np.where(v>0,372-np.minimum(9,.25+v*.22),np.maximum(h,372.35))
    if RIVER is not None: # rivers and canals each have their own height
        w,x1,y1=RIVER; c=(X-x1)/4-.5; r=(y1-Y)/4-.5; dd=map_coordinates(w[0],[r,c],order=1,mode='nearest'); lv=map_coordinates(w[1],[r,c],order=1,mode='nearest'); h=np.where(dd>-2,lv-.25-np.minimum(4,np.maximum(0,dd)*.3),np.where((dd>-12)&(h<lv+.15),lv+.15,h))
    # room for the ballast
    dl,i=LK.query(np.c_[X.ravel(),Y.ravel()]); z=L[i,2]; dl=dl.reshape(h.shape);z=z.reshape(h.shape); lim=z-.75+np.maximum(0,dl-7)*.9; h=np.where((dl<30)&(np.abs(h-z)<(9 if LINE=='geneva' else 25)),np.minimum(h,lim),h)
    return h,d3,dtm,water
def tile(t):
    e,n=map(int,t.split('-')); x0,y0=e*1000,n*1000; dist=D[t]; full=dist<700; step=4 if dist<200 else 8 if full else 20; h,d3,dtm,water=heights(t)
    h0=float(np.floor(h.min())); H=np.round((h-h0)*20).astype('<i4'); HD=np.diff(H,axis=1,prepend=0); HD[:,0]=np.diff(H[:,0],prepend=0); HD=HD.astype('<i2')
    dsm=np.load(G+f'dsm/{t}.npy') if full and os.path.exists(G+f'dsm/{t}.npy') else None
    B,nb,cv,cnt=(b'',0,None,(0,0)) if water>.999 else buildings(t,x0,y0,h0,dtm,full,dsm)
    T,nt=(b'',0) if water>.999 else trees(t,x0,y0,h0,d3,cv,dist)
    V,nv=vines(t,x0,y0,h0,dtm) if dist<420 else (b'',0)
    hd=json.dumps(dict(step=step,h0=h0,b=nb,t=nt,v=nv)).encode(); hd+=b' '*(-len(hd)%4); body=struct.pack('<I',len(hd))+hd
    for s in(HD.tobytes(),B,T,V): body+=s+b'\0'*(-len(s)%4)
    open(OUT+t+'.bin','wb').write(gzip.compress(body,9)); return t,dist,water,nb//3,nt,nv,cnt,len(gzip.compress(body,6))
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); setup(); ts=[t for t in sorted(D,key=D.get)]
    if len(sys.argv)>1: ts=sys.argv[1].split(',')
    with Pool(4) as p: r=list(p.imap_unordered(tile,ts,chunksize=2))
    if len(ts)<30: [print(x) for x in r]
    print('tiles',len(r),'MB',sum(x[-1] for x in r)/1e6,'tris',sum(x[3] for x in r)/1e6,'trees',sum(x[4] for x in r)/1e6,'vines',sum(x[5] for x in r))
    json.dump({x[0]:[round(x[1]),round(x[2],2)] for x in r},open(G+'done.json','w'))
