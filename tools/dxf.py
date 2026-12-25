import sys,zipfile,io,os,numpy as np
from multiprocessing import Pool
from lib import G
def one(z):
    o=G+'bld/'+z[:-4]+'.npz'
    if os.path.exists(o): return 0
    V=[];F=[];Bi=[];nb=0;base=0;Ly=[]
    with zipfile.ZipFile(G+'dxf/'+z) as a:
        f=a.open(a.namelist()[0]); 
        for l in f:
            if l.strip()==b'ENTITIES': break
        kind=b'';x=y=h=0.;fl=0;ix=[0,0,0,0];lay=b''
        cnt=0
        while True:
            c=f.readline()
            if not c: break
            v=f.readline(); c=c.strip()
            if c==b'0':
                if kind==b'VERTEX':
                    if fl&64: V.append((x,y,h))
                    elif fl&128:
                        i=[abs(k)-1+base for k in ix if k]
                        for k in range(1,len(i)-1): F.append((i[0],i[k],i[k+1])); Bi.append(nb-1)
                elif kind==b'POLYLINE': Ly.append(lay)
                kind=v.strip(); fl=0; ix=[0,0,0,0]
                if kind==b'POLYLINE': base=len(V); nb+=1
                if kind==b'ENDSEC': break
            elif c==b'10': x=float(v)
            elif c==b'20': y=float(v)
            elif c==b'30': h=float(v)
            elif c==b'70': fl=int(v)
            elif c in(b'71',b'72',b'73',b'74'): ix[c[1]-49]=int(v)
            elif c==b'8': lay=v.strip()
    np.savez(o,v=np.array(V,'f8'),f=np.array(F,'i4'),b=np.array(Bi,'i4'),l=np.array([x.decode('latin1') for x in Ly])); return nb
if __name__=='__main__':
    zs=sorted(os.listdir(G+'dxf'),key=lambda z:-os.path.getsize(G+'dxf/'+z))
    with Pool(4) as p:
        r=list(p.imap_unordered(one,[z for z in zs if z.endswith('.zip')])); print('buildings',sum(r))
