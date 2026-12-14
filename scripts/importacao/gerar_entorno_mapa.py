# APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

"""Gera public/media/rmf_entorno.json: municípios do Ceará vizinhos à RMF (recortados ao quadro do mapa)
e um ponto de referência de cada município da RMF (centroide; ponto interno quando o centroide cai fora).

Uso: python3 -I gerar_entorno_mapa.py <geojs-23-mun.json> <saida.json>
Fonte: tbrugz/geodata-br (malha municipal do IBGE). Mesma simplificação da migração 0006 (0,001°).
"""
import json, sys
from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

RMF = {'2301000', '2303501', '2303709', '2303956', '2304285', '2304400', '2304954', '2305233', '2306256', '2307650',
       '2307700', '2309607', '2309706', '2310209', '2310258', '2310852', '2312403', '2312601', '2313500'}
src, out = sys.argv[1], sys.argv[2]
feats = json.load(open(src, encoding='utf-8'))['features']
cod = lambda f: str(f['properties'].get('id') or f['properties'].get('cod') or f['properties'].get('codigo_ibg'))
rmf = [f for f in feats if cod(f) in RMF]
assert len(rmf) == 19, len(rmf)
uni = unary_union([shape(f['geometry']) for f in rmf])
x0, y0, x1, y1 = uni.bounds
mx, my = (x1 - x0) * 0.06, (y1 - y0) * 0.06
quadro = box(x0 - mx, y0 - my, x1 + mx, y1 + my)

def arred(g):
    return json.loads(json.dumps(mapping(g), separators=(',', ':')), parse_float=lambda s: round(float(s), 4))

entorno = []
for f in feats:
    if cod(f) in RMF:
        continue
    g = shape(f['geometry'])
    if not g.intersects(quadro):
        continue
    g = g.intersection(quadro).simplify(0.001, preserve_topology=True)
    if g.is_empty or g.area < 1e-6:
        continue
    entorno.append({'nome': f['properties'].get('name'), 'geometria': arred(g)})

pontos = {}
for f in rmf:
    g = shape(f['geometry']).simplify(0.001, preserve_topology=True)
    p = g.centroid if g.contains(g.centroid) else g.representative_point()
    pontos[f['properties']['name']] = [round(p.x, 4), round(p.y, 4)]

json.dump({'fonte': 'IBGE via tbrugz/geodata-br; recorte ao quadro da RMF com margem de 6%',
           'quadro': [round(v, 4) for v in quadro.bounds], 'entorno': entorno, 'pontos': pontos},
          open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'{out}: {len(entorno)} municípios vizinhos, {len(pontos)} pontos')
