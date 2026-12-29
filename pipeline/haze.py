"""Step 2. Recover light sources from the atlas, then re-spread their glow through other air.

Keep the aerosol constants in step with public/physics.js.
"""
import time
import numpy as np, scipy.fft as sf
from paths import CACHE
# Single scattering up a zenith column + Garstang-style double-scatter boost.
c,sR=.104,.0117           # molecular inverse scale height /km, scattering /km at V band
def air(V):
  sa=max(3.912/V-sR,.004); K=sa/.130; return sa,.657+.059*K
def tau(V): sa,a=air(V); return sR/c+sa/a
R=6371.
def f(d,V):
  d=np.asarray(d,float)[...,None]; sa,a=air(V)
  e=np.linspace(0,1,90); h=30*e**2.2+.02; w=np.gradient(h)
  H=h+d*d/(2*R); s=np.sqrt(d*d+H*H); cz=H/s; z=np.arccos(np.clip(cz,-1,1))
  G=F=.15; I=(2*G*(1-F)*cz+.554*F*z**4)/(2*np.pi)
  up=lambda b:(1-np.exp(-b*H))/b
  tR=sR*up(c)/cz; tA=sa*up(a)/cz
  ds=1+tA+tR/3
  mu=np.cos(np.pi-z); g=.65  # light turned down the zenith column scatters through pi - z
  pR=3/(16*np.pi)*(1+mu*mu); pA=(1-g*g)/(4*np.pi*(1+g*g-2*g*mu)**1.5)
  dn=np.exp(-(sR*(1-np.exp(-c*h))/c+sa*(1-np.exp(-a*h))/a))
  return (I/s**2*np.exp(-tR-tA)*ds*(sR*np.exp(-c*h)*pR+sa*np.exp(-a*h)*pA)*dn*w).sum(-1)
B=27.6; LV=[100,55,B,16,10,6,3]
if __name__=='__main__':
  dd=np.array([1,3,10,20,40,80,150,250])
  for V in LV: print(V,'mag ext',round(1.086*tau(V),2),np.round(f(dd,V)/f(dd,B),2))
  b=f(dd,B); print('slopes',np.round(np.diff(np.log(b))/np.diff(np.log(dd)),2))
  g=np.load(CACHE/'glow.npy'); obs=g.reshape(1400,4,3600,4).mean((1,3)).astype(np.float32); land=np.load(CACHE/'land.npy').reshape(1400,4,3600,4).mean((1,3))
  tab=np.concatenate([[0],np.geomspace(.5,420,300)]); T={V:f(np.maximum(tab,.8),V) for V in LV}
  P=36; band=25; out=np.zeros((len(LV),1400,3600),np.float32); src=np.zeros((1400,3600),np.float32); t=time.time()
  ob=np.pad(obs,((P,P),(0,0)))
  for y0 in range(0,1400,band):
    lat=-65+(y0+band/2)*.1; n=band+2*P; o=ob[y0:y0+n]
    if o.max()<=0: continue
    N=sf.next_fast_len(n+P,real=True)
    yy=np.arange(N); yy=np.where(yy>N/2,yy-N,yy); xx=np.arange(3600); xx=np.where(xx>1800,xx-3600,xx)
    kx=11.12*np.cos(np.radians(lat)); q=(np.arange(5)-2)/5; d2=0
    ks={V:0 for V in LV}
    near=np.abs(xx)<=min(1700,int(400/kx)+1); X=xx[near]
    for a in q:
      for b in q:
        d=np.hypot((yy[:,None]+a)*11.12,(X[None]+b)*kx); m=(d<400)&(np.abs(yy[:,None])<=P)
        for V in LV: ks[V]=ks[V]+np.where(m,np.interp(d,tab,T[V]),0)/25
    s0=ks[B].sum(); K={}
    for V in LV:
      k=np.zeros((N,3600),np.float32); k[:,near]=ks[V]/s0; K[V]=sf.rfft2(k,workers=2)
    con=lambda x,V:np.maximum(sf.irfft2(sf.rfft2(x,(N,3600),workers=2)*K[V],(N,3600),workers=2)[:n],0)
    x=o.copy()+1e-5; one=con(np.ones_like(o),B)+1e-6
    for i in range(60): x*=con(o/(con(x,B)+1e-4),B)/one
    sl=slice(P,P+band); src[y0:y0+band]=x[sl]
    for i,V in enumerate(LV): out[i,y0:y0+band]=con(x,V)[sl]
  print('RL s',time.time()-t)
  fit=out[LV.index(B)]; m=(obs>.02)&(land>.5); e=2.5*np.log10((1+fit[m])/(1+obs[m])); print('refit mag err: median|e|',np.median(abs(e)),'p95',np.percentile(abs(e),95))
  ratio=(out+2e-3)/(fit+2e-3); np.save(CACHE/'ratio.npy',ratio.astype(np.float32))
