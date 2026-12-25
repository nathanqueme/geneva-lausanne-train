# the line: evenly spaced points, smoothed, with a height that a train could follow
from lib import *; import os
from scipy.ndimage import gaussian_filter1d as gf
p=np.load(G+'path.npy'); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=np.r_[True,np.diff(s)>.01]; p,s=p[k],s[k]
ds=5.; S=np.arange(0,s[-1],ds); q=np.c_[np.interp(S,s,p[:,0]),np.interp(S,s,p[:,1])]
q0=q.copy(); q=np.c_[gf(q[:,0],2.6,mode='nearest'),gf(q[:,1],2.6,mode='nearest')]; print('smoothing moved max',np.hypot(*(q-q0).T).max())
cache={}
def H(e,n):
    out=np.full(len(e),np.nan)
    ti=np.floor(e/1000).astype(int);tj=np.floor(n/1000).astype(int)
    for t in set(zip(ti,tj)):
        f=G+f'dtm/{t[0]}-{t[1]}.npy'
        if not os.path.exists(f): continue
        a=cache.setdefault(t,np.load(f)); m=(ti==t[0])&(tj==t[1])
        c=np.clip(((e[m]-t[0]*1000)/2).astype(int),0,499); r=np.clip(((t[1]*1000+1000-n[m])/2).astype(int),0,499); out[m]=a[r,c]
    return out
if __name__=='__main__':
    h=H(q[:,0],q[:,1]); print('nan',np.isnan(h).sum(),h.min(),h.max())
    from scipy.signal import medfilt
    # bridges: ground falls away below the track; take an upper envelope over 60 m
    from scipy.ndimage import maximum_filter1d as mx, minimum_filter1d as mn
    env=mn(mx(h,41),41); z=gf(medfilt(env,41),24,mode='nearest'); print('grade max %',100*np.abs(np.diff(z)/ds).max(),'env-h',np.percentile(env-h,[50,90,99,100]),'z-h',np.percentile(z-h,[0,1,5,50,95,99,100]))
    np.save(G+'line.npy',np.c_[q,z])
    for n,lo,la in [('Genève',6.1426,46.2102),('Coppet',6.1879,46.3173),('Nyon',6.236,46.3843),('Gland',6.2691,46.42),('Rolle',6.3364,46.4628),('Allaman',6.3997,46.4758),('Morges',6.494,46.5111),('Renens',6.5789,46.537),('Lausanne',6.6292,46.517)]:
        x=en([[lo,la]])[0]; d=np.hypot(*(q-x).T); i=d.argmin(); print(n,'km',round(S[i]/1000,2),'off',round(d[i],1),'h',round(z[i],1))
