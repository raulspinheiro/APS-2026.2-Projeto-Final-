# APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

"""Georreferencia a imagem de satélite da RMF: ajusta x = a·lon + b, y = c·lat + d
casando o contorno vermelho da imagem com a fronteira da união dos 19 municípios (malha IBGE)."""
import json, sys
import numpy as np
from PIL import Image
from scipy import ndimage, optimize
from shapely.geometry import shape
from shapely.ops import unary_union

img_path, geo_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
RMF = {'2301000','2303501','2303709','2303956','2304285','2304400','2304954','2305233','2306256','2307650',
       '2307700','2309607','2309706','2310209','2310258','2310852','2312403','2312601','2313500'}
feats = json.load(open(geo_path, encoding='utf-8'))['features']
uni = unary_union([shape(f['geometry']) for f in feats if str(f['properties']['id']) in RMF])
geoms = list(uni.geoms) if uni.geom_type == 'MultiPolygon' else [uni]
ext = max(geoms, key=lambda g: g.area).exterior
pts = np.array([ext.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, 3000)])

a = np.asarray(Image.open(img_path).convert('RGB')).astype(int)
H, W = a.shape[:2]
mask = (a[..., 0] > 200) & (a[..., 1] < 90) & (a[..., 2] < 90)
dist = ndimage.distance_transform_edt(~mask)
ys, xs = np.nonzero(mask)

lon0, lat0, lon1, lat1 = pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max()
sa = (xs.max() - xs.min()) / (lon1 - lon0); sc = -(ys.max() - ys.min()) / (lat1 - lat0)
x0 = [sa, xs.min() - sa * lon0, sc, ys.min() - sc * lat1]

def custo(p):
    x = p[0] * pts[:, 0] + p[1]; y = p[2] * pts[:, 1] + p[3]
    xi = np.clip(np.round(x).astype(int), 0, W - 1); yi = np.clip(np.round(y).astype(int), 0, H - 1)
    fora = ((x < 0) | (x >= W) | (y < 0) | (y >= H)).sum()
    return dist[yi, xi].mean() + 50 * fora / len(x)

r = optimize.minimize(custo, x0, method='Nelder-Mead', options={'xatol': 1e-4, 'fatol': 1e-4, 'maxiter': 20000})
for _ in range(3):
    r = optimize.minimize(custo, r.x, method='Nelder-Mead', options={'xatol': 1e-5, 'fatol': 1e-5, 'maxiter': 20000})
p = r.x
x = p[0] * pts[:, 0] + p[1]; y = p[2] * pts[:, 1] + p[3]
d = dist[np.clip(np.round(y).astype(int), 0, H-1), np.clip(np.round(x).astype(int), 0, W-1)]
print('erro médio (px):', round(float(d.mean()), 2), '| p90:', round(float(np.percentile(d, 90)), 2), '| máx:', round(float(d.max()), 1))
print('razão de escala |c|/a (esperado ≈ 1/cos(lat) ≈ 1,002):', round(abs(p[2]) / p[0], 4))
json.dump({'largura': W, 'altura': H, 'a': p[0], 'b': p[1], 'c': p[2], 'd': p[3],
           'erro_medio_px': float(d.mean())}, open(out, 'w'), indent=1)
