"""Step 1. Atlas tiles -> glow grid (1/40 degree) and land mask. Row 0 is 65 S, column 0 is 180 W."""
import gzip, json
import cv2, numpy as np
from paths import CACHE
W,H=14400,5600
g=np.zeros((H,W),np.float32)  # row 0 = lat -65 (south)
for tx in range(1,73):
  for ty in range(1,29):
    a=np.frombuffer(gzip.open(CACHE/f'atlas/astronomy/binary_tiles/2025/binary_tile_{tx}_{ty}.dat.gz').read(),np.int8).astype(np.int32)
    first=128*a[0]+a[1]; b=a[1:].reshape(600,600).copy(); b[0,0]=first
    b[:,0]=np.cumsum(b[:,0]); b=np.cumsum(b,1)
    r=(5/195)*(np.exp(.0195*b)-1)
    g[(ty-1)*200:ty*200,(tx-1)*200:tx*200]=r.reshape(200,3,200,3).mean((1,3))
np.maximum(g,0,out=g); np.save(CACHE/'glow.npy',g)
print('max',g.max(),'frac0',(g==0).mean())
m=np.zeros((H,W),np.uint8)
def polys(f):
  for ft in json.load(open(f))['features']:
    q=ft['geometry']
    if q: yield from (q['coordinates'] if q['type']=='MultiPolygon' else [q['coordinates']])
def fill(f,v):
  for p in polys(f):
    pts=[np.round((np.array(r)[:,:2]+[180,65])*40*16-8).astype(np.int32) for r in p]
    cv2.fillPoly(m,pts,v,shift=4)
fill(CACHE/'naturalearth/geojson/ne_10m_land.geojson',1); fill(CACHE/'naturalearth/geojson/ne_10m_lakes.geojson',0)
np.save(CACHE/'land.npy',m); print('land',m.mean())
