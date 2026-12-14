# APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

"""Gera migrations/0008_previsoes_destaques.sql a partir do CSV de destaques da Célula 13.5.

Uso: python3 -I gerar_0008_previsoes_destaques.py <csv_destaques> <saida.sql>
Somente leitura do CSV; o SQL é idempotente (on conflict do nothing).
"""
import hashlib, os, sys
import pandas as pd

src, out = sys.argv[1], sys.argv[2]
d = pd.read_csv(src)
esperado = ['t0_utc', 'produto', 'caso', 'metodo', 'municipio', 'horizonte_min', 'chuva_prevista_mm_h', 'chuva_observada_mm_h']
assert list(d.columns) == esperado, d.columns
assert d.notna().all().all()
assert set(d.horizonte_min) <= {30, 60, 90, 120}
assert not d.duplicated(['t0_utc', 'metodo', 'municipio', 'horizonte_min']).any()
sha = hashlib.sha256(open(src, 'rb').read()).hexdigest()

q = lambda s: "'" + str(s).replace("'", "''") + "'"
DESTAQUE = 'Destaque: maior chuva observada no teste cego de 2026'
L = [
  '-- APS 2026.2 · Etapa 4.6: previsões por município das janelas em destaque do teste cego de 2026.',
  f'-- Origem: {os.path.basename(src)} (Célula 13.5, somente leitura), SHA-256 {sha}.',
  f'-- {d.t0_utc.nunique()} janelas × 6 métodos × 19 municípios × 4 horizontes = {len(d)} linhas. Horários em UTC.',
  '-- Idempotente: on conflict do nothing.',
  '',
  '-- O estudo de caso convectivo de 10/09/2026 fica fora de fev–mai: recebe um recorte próprio.',
  "insert into dataset (nome, produto, particao, periodo_inicio, periodo_fim, quadros, janelas, fonte) values "
  "('IMERG Late Run — estudo de caso convectivo (10/09/2026)', 'IMERG Late Run v7', 'teste_cego', '2026-09-10', '2026-09-10', 0, 1, "
  "'NASA GPM IMERG v07, recorte RMF reamostrado a 2 km (128 × 128)') on conflict (produto, particao, periodo_inicio) do nothing;",
  '',
]
janelas = d.drop_duplicates('t0_utc')[['t0_utc', 'caso']].sort_values('t0_utc')
for _, r in janelas.iterrows():
  t0 = r.t0_utc + ':00Z'
  caso = 'null' if r.caso == DESTAQUE else q(r.caso)
  L.append(
    f"insert into janela (id_dataset, t0, caso) select id_dataset, {q(t0)}, {caso} from dataset "
    f"where produto = 'IMERG Late Run v7' and particao = 'teste_cego' and {q(t0[:10])}::date between periodo_inicio and periodo_fim "
    f"order by periodo_inicio desc limit 1 on conflict (id_dataset, t0) do nothing;")
L.append('')
for t0, g in d.sort_values(['t0_utc', 'metodo', 'municipio', 'horizonte_min']).groupby('t0_utc', sort=True):
  vals = ',\n'.join(
    f"({q(r.metodo)},{q(r.municipio)},{int(r.horizonte_min)},{r.chuva_prevista_mm_h:.3f},{r.chuva_observada_mm_h:.3f})"
    for r in g.itertuples())
  L.append(
    f"-- janela {t0} UTC\n"
    "insert into previsao_municipio (id_janela, id_metodo, id_municipio, horizonte_min, chuva_prevista_mm_h, chuva_observada_mm_h)\n"
    "select j.id_janela, me.id_metodo, mu.id_municipio, v.h, v.p, v.o\n"
    f"from (values\n{vals}\n) as v(sigla, mun, h, p, o)\n"
    f"join janela j on j.t0 = {q(t0 + ':00Z')}::timestamptz\n"
    "join dataset ds on ds.id_dataset = j.id_dataset and ds.particao = 'teste_cego'\n"
    "join metodo me on me.sigla = v.sigla\n"
    "join municipio mu on mu.nome = v.mun\n"
    "on conflict (id_janela, id_metodo, id_municipio, horizonte_min) do nothing;\n")
open(out, 'w').write('\n'.join(L))
print(f'{out}: {janelas.shape[0]} janelas, {len(d)} previsões, {os.path.getsize(out)/1e6:.2f} MB')
