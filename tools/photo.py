"""The ground as seen from the air, a picture for each tile."""
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__))
import numpy as np; from lib import G,DATA,FAR,LINE; from PIL import Image,ImageEnhance; from multiprocessing import Pool
O=DATA+'p/'; D=json.load(open(G+'dist.json'))
def one(t):
    n=1536 if D[t]<130 else 1024 if D[t]<700 else 512; f=G+f'img1/{t}.jpg'
    if not os.path.exists(f): f=G+f'img2/{t}.jpg'; n=512
    if not os.path.exists(O+'../far.webp'): raise SystemExit('run horizon.py first')
    if not os.path.exists(f):  # over the border: the satellite's picture
        e,k=map(int,t.split('-')); x=(e-FAR[0]//1000)*16; y=(FAR[3]//1000-k-1)*16; Image.open(O+'../far.webp').convert('RGB').crop((x,y,x+16,y+16)).resize((256,256),Image.BICUBIC).save(O+t+'.webp',quality=60); return 256,0
    if '--missing' in sys.argv and os.path.exists(O+t+'.webp'): return 0,0
    a=Image.open(f).resize((n,n),Image.LANCZOS)
    if LINE!='geneva': # the shade of trees is bluish in these photographs
        v=np.asarray(a.convert('RGB')).astype('f4'); r,g,b=v[...,0],v[...,1],v[...,2]; w=np.clip((g-r)/6+.5,0,1)*np.clip((g+6-b)/6,0,1); v=np.stack([r+(np.maximum(r,g*.86)-r)*w,g,b+(np.minimum(b,g*.72)-b)*w],-1); a=Image.fromarray(np.clip(v,0,255).astype('u1'))
    a.save(O+t+'.webp',quality=50 if n==1536 else 56,method=4); return n,os.path.getsize(O+t+'.webp')
if __name__=='__main__':
    os.makedirs(O,exist_ok=True); ts=sorted(D) if len(sys.argv)<2 or sys.argv[1][0]=='-' else sys.argv[1].split(',')
    with Pool(2) as p: r=p.map(one,ts,chunksize=4)
    for n in(1536,1024,512): q=[b for a,b in r if a==n]; print(n,len(q),sum(q)/1e6,'MB')
