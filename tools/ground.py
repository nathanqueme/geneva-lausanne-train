"""Clean ground for close up: how far it is to the edge of the asphalt, and the calm colour of everything that is not paved."""
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__))
import tiles as TL; from tiles import *; from scipy.ndimage import median_filter,binary_opening,binary_closing,label,zoom
O=DATA; WID={'motorway':11,'motorway_link':6,'trunk':9,'trunk_link':6,'primary':8,'primary_link':5,'secondary':7,'secondary_link':5,'tertiary':6.5,'tertiary_link':5,'residential':5.5,'unclassified':5,'living_street':5,'service':3.6,'track':2.6,'pedestrian':4.5,'footway':1.8,'cycleway':2.2,'path':1.2,'steps':1.8,'unknown':3}
RANGE=8. # metres to each side that the edge map covers
def setup2():
    global RD,GREEN,PARK,OB; TL.setup(False); OB=TL.OB
    s=shp('segment',(pc.field('subtype')=='road'),['road_flags']); fl=lambda x:{v for f in(x['road_flags'] or []) for v in f['values']}
    b=[g.buffer(WID.get(x['class'],3)/2,cap_style='flat' if x['class']!='service' else 'round',join_style='round') for g,x in s if g.geom_type=='LineString' and not fl(x)&{'is_tunnel','is_bridge'} and x['class']!='path']; RD=(b,STRtree(b))
    b=[g.buffer(0) for g,x in shp('land_use',None) if g.geom_type=='Polygon' and (x['class'] in('vineyard','farmland','meadow','orchard','grass','forest','pitch','park','garden','cemetery','golf_course','allotments','village_green','recreation_ground','plant_nursery','greenhouse_horticulture'))]; GREEN=(b,STRtree(b))
    b=[g.buffer(0) for g,x in shp('infrastructure',None)+shp('land_use',None) if g.geom_type=='Polygon' and x['class'] in('parking','pedestrian','bus_station','platform')]; PARK=(b,STRtree(b)); print('roads',len(RD[0]),'green',len(GREEN[0]),'parking',len(PARK[0]),flush=True)
def fill(im,ok,s=(2,5,14,40,120)):
    """Blur that never mixes in what is masked out."""
    out=np.zeros_like(im); done=np.zeros(ok.shape,'f4'); w=ok.astype('f4')
    for q in s:
        a=gaussian_filter(w,q); k=np.clip((a-.12)/.2,0,1)*(1-done); 
        for c in range(3): out[...,c]+=k*gaussian_filter(im[...,c]*w,q)/np.maximum(a,1e-4)
        done+=k
    return out+(1-done)[...,None]*np.array([.30,.34,.20],'f4')
def ground(t):
    """2048 x 2048: signed distance to the asphalt's edge (metres, inside positive), and 1024 x 1024 colour."""
    f=G+f'work/{t}.npz'
    if os.path.exists(f): a=np.load(f); return a['d'].astype('f4')/12,a['c'].astype('f4')/255
    x0,y0=[int(v)*1000 for v in t.split('-')]; tf=from_origin(x0,y0+1000,1000/2048,1000/2048); bb=box(x0-10,y0-10,x0+1010,y0+1010); ras=lambda q:rasterize([(g,1) for g in q],(2048,2048),transform=tf,dtype='u1')>0 if q else np.zeros((2048,2048),bool)
    im=np.asarray(Image.open(G+f'img1/{t}.jpg')).astype('f4')/255; m=np.stack([gaussian_filter(im[...,c],1.6) for c in range(3)],-1); mx=m.max(-1);mn=m.min(-1);lu=m@np.array([.3,.6,.1],'f4')
    house=ras([b for b in near(OB,bb)]); green=ras(near(GREEN,bb)); road=ras(near(RD,bb)); park=ras(near(PARK,bb))
    grey=((mx-mn)/np.maximum(mx,.05)<.17)&(lu>.27)&(m[...,1]-np.maximum(m[...,0],m[...,2])<.012)&~green&~house; grey|=house&~green
    if LINE!='geneva': # dry grass of a southern summer is nearly grey, but warm; asphalt there is neutral or blue
        warm=(m[...,0]+m[...,1])/2-m[...,2]; grey=((mx-mn)/np.maximum(mx,.05)<.15)&(lu>.30)&(warm<np.where(lu>.62,.07,.022))&(m[...,1]-np.maximum(m[...,0],m[...,2])<.008)&~green&~house
    small=grey[::2,::2]; small=binary_opening(binary_closing(small,iterations=2),iterations=3); l,n=label(small)
    if n: c=np.bincount(l.ravel()); c[0]=0; small=(c>250)[l]
    grey=gaussian_filter(np.repeat(np.repeat(small,2,0),2,1).astype('f4'),3)>.5
    if LINE!='geneva': # gravel along the rails, and all the way between tracks side by side
        r=[g.buffer(5) for g in near(TL.RAIL,bb)]; r=unary_union(r).buffer(-2.2) if r else None; grey|=house|ras(list(getattr(r,'geoms',[r])) if r else [])
    pav=grey|road|park; px=1000/2048; d=(distance_transform_edt(pav)-distance_transform_edt(~pav))*px; d=gaussian_filter(d,1.0)
    # colour: without asphalt, houses, and the dark of shadows and trees
    bad=binary_dilation(pav,iterations=2)|binary_dilation(house,iterations=6)|(lu<.17)|binary_dilation((m[...,2]>m[...,1]*.93)|(m[...,0]>m[...,1]*1.33),iterations=2); half=im.reshape(1024,2,1024,2,3).mean((1,3)); c=fill(half,~bad.reshape(1024,2,1024,2).any((1,3)),(1.6,4,12,36,110)); town=gaussian_filter((~green).astype('f4').reshape(1024,2,1024,2).mean((1,3))*gaussian_filter(house.reshape(1024,2,1024,2).max((1,3)).astype('f4'),25).clip(0,.12)/.12,6)[...,None]*.5; c=c*(1-town)+np.array([.37,.43,.22],'f4')*town; L1=c@np.array([.3,.6,.1],'f4'); L2=gaussian_filter(L1,30); L=.55*L1+.45*L2; L=.40+(L-.40)*.75; c=np.clip(c*(L/np.maximum(L1,.05))[...,None],0,1)
    os.makedirs(G+'work',exist_ok=True); np.savez_compressed(f,d=np.clip(d*12,-127,127).astype('i1'),c=(c*255).astype('u1')); return d,c
enc=lambda d:Image.fromarray(np.clip(127.5+d/RANGE*127.5,0,255).astype('u1'))
def one(t):
    d,c=ground(t); enc(d.reshape(1024,2,1024,2).mean((1,3))).save(O+f'm/{t}.webp',quality=72,method=4); Image.fromarray((c*255).astype('u1')).resize((512,512),Image.BOX).save(O+f'c/{t}.webp',quality=80,method=4)
    return os.path.getsize(O+f'm/{t}.webp'),os.path.getsize(O+f'c/{t}.webp')
def piece(k): # the same, unrolled beside the line
    import strip as S; i=np.arange(1024); o=(np.arange(512)+.5)*.25-64; e,n,_=S.places(np.minimum(k*S.C+(i+.5)*.25,S.END),o); d=np.zeros(e.shape,'f4'); c=np.zeros(e.shape+(3,),'f4'); te=(e//1000).astype(int); tn=(n//1000).astype(int)
    for t in set(zip(te.ravel(),tn.ravel())):
        if not os.path.exists(G+f'work/{t[0]}-{t[1]}.npz'): d-=8*((te==t[0])&(tn==t[1])); continue
        D_,C_=ground(f'{t[0]}-{t[1]}'); m=(te==t[0])&(tn==t[1]); x=(e[m]-t[0]*1000)/1000; y=(t[1]*1000+1000-n[m])/1000; d[m]=map_coordinates(D_,[y*2048-.5,x*2048-.5],order=1,mode='nearest')
        for q in range(3): c[...,q][m]=map_coordinates(C_[...,q],[y*1024-.5,x*1024-.5],order=1,mode='nearest')
    d=gaussian_filter(d,2.6) # calm edges
    enc(d.T).save(O+f'e/{k}.webp',quality=74,method=4); Image.fromarray((c.transpose(1,0,2)*255).astype('u1')).resize((256,128),Image.BOX).save(O+f'h/{k}.webp',quality=82,method=4); return os.path.getsize(O+f'e/{k}.webp')+os.path.getsize(O+f'h/{k}.webp')
if __name__=='__main__':
    if sys.argv[1:]==['strip']:
        import strip as S
        for k in 'eh': os.makedirs(O+k,exist_ok=True)
        with Pool(4) as p: r=p.map(piece,range(S.N),chunksize=4)
        print('pieces',len(r),sum(r)/1e6,'MB'); sys.exit()
    for k in 'mc': os.makedirs(O+k,exist_ok=True)
    setup2(); ts=sorted((t for t in D if os.path.exists(G+f'img1/{t}.jpg')),key=D.get)
    if len(sys.argv)>1: ts=sys.argv[1].split(',')
    with Pool(4) as p: r=p.map(one,ts,chunksize=2)
    if len(sys.argv)<2: json.dump(sorted(ts),open(O+'fine.json','w'))
    print(len(r),'edges MB',sum(a for a,b in r)/1e6,'colour MB',sum(b for a,b in r)/1e6)
