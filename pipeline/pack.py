"""Step 3. Write the web assets in public/data. Formats are described in CLAUDE.md."""
import collections, json
import cv2, numpy as np
from paths import CACHE, OUT
G=str(CACHE/'naturalearth/geojson/ne_10m_')
for d in('glow','haze','lines'): (OUT/d).mkdir(parents=True,exist_ok=True)
png=lambda p,a:cv2.imwrite(str(OUT/p),a,[cv2.IMWRITE_PNG_COMPRESSION,9])
g=np.load(CACHE/'glow.npy'); l=np.load(CACHE/'land.npy')
v=np.where(g<.002,0,np.clip(np.round(1+np.log(np.maximum(g,1e-9)/.002)*126/np.log(400/.002)),1,127)).astype(np.uint8)|((1-l)*128).astype(np.uint8)
have=[f'{x}_{y}' for y in range(7) for x in range(18) if (v[y*800:y*800+800,x*800:x*800+800]<128).any()]
for X in range(6):
  for Y in range(4):
    s=v[Y*1600:Y*1600+1600,X*2400:X*2400+2400]
    if (s<128).any(): png(f'glow/{X}{Y}.png',s)
R=np.load(CACHE/'ratio.npy'); obs=g.reshape(1400,4,3600,4).mean((1,3))
for i,V in enumerate([100,55,None,16,10,6,3]):
  if V: 
    q=np.clip(np.round(128+20*np.log2(R[i])),0,255); q[cv2.dilate((obs>.002).astype(np.uint8),np.ones((5,5)))==0]=128
    png(f'haze/{V}.png',q.astype(np.uint8))
T=collections.defaultdict(lambda:{'r':[],'b':[]})
def add(kind,f,eps,keep=lambda p:True):
  for ft in json.load(open(G+f+'.geojson'))['features']:
    if not ft['geometry'] or not keep(ft['properties']): continue
    q=ft['geometry']; 
    for ln in (q['coordinates'] if q['type']=='MultiLineString' else [q['coordinates']]):
      a=cv2.approxPolyDP(np.array(ln,np.float32)[:,None,:2],eps,False)[:,0]
      p=np.round((a+[180,65])*100).astype(int); cur=None
      for A,B in zip(p[:-1],p[1:]):
        k=(int((A[0]+B[0])//4000),int((A[1]+B[1])//4000))
        if k!=cur: 
          s=[int(A[0]),int(A[1])]; T[k][kind].append(s); cur=k; last=A
        d=B-last
        if d.any(): s+= [int(d[0]),int(d[1])]; last=B
add('r','roads',.008,lambda p:'Ferry' not in str(p.get('type')) and p.get('featurecla')!='Ferry')
add('b','admin_0_boundary_lines_land',.01); add('b','admin_1_states_provinces_lines',.02)
lined=[f'{x}_{y}' for x,y in T if f'{x}_{y}' in have]
for X in range(6):
  j=[dict(k=k,**{a:[s for s in w if len(s)>2] for a,w in T[tuple(map(int,k.split('_')))].items()}) for k in lined if int(k.split('_')[0])//3==X]
  (OUT/f'lines/{X}.json').write_text(json.dumps(j,separators=(',',':')))
(OUT/'index.json').write_text(json.dumps([have,lined],separators=(',',':')))
print('wrote',sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file())//2**20,'MB to',OUT)
