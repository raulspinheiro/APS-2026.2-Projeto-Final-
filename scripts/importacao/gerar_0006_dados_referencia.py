# APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

"""Gera migrations/0006_dados_referencia.sql a partir dos resultados do TCC (somente leitura).

Fontes (backup_vf_1911/02_tabelas e malha do IBGE via geodata-br):
- municípios: geojs-23-mun.json (mesma malha usada na Célula 5 do notebook), 19 municípios da RMF;
- métodos: arquitetura_parametros_gptcast8 e velocidade_inferencia_teste2025;
- datasets: resumo_particoes e teste_cego_2026_meses_e_produtos;
- métricas: teste_cego_2026_metricas_por_lead, fpluvia_metricas_classificacao (2025 e 2026),
  fpluvia_f1_municipio_bootstrap_dias, teste_cego_2026_bootstrap_dias e bootstrap_diario_teste2025.

Uso: python3 gerar_0006_dados_referencia.py <dir_tabelas> <geojson_ce> <saida.sql>
"""
import json
import math
import re
import sys

import pandas as pd
from shapely.geometry import mapping, shape

TAB, GEOJSON, SAIDA = sys.argv[1], sys.argv[2], sys.argv[3]
TC = f"{TAB}/teste_cego_2026"
SUF = "G4_RTX6000_Blackwell_95GB"

RMF = ['Aquiraz', 'Cascavel', 'Caucaia', 'Chorozinho', 'Eusébio', 'Fortaleza', 'Guaiúba', 'Horizonte',
       'Itaitinga', 'Maracanaú', 'Maranguape', 'Pacajus', 'Pacatuba', 'Paracuru', 'Paraipaba',
       'Pindoretama', 'São Gonçalo do Amarante', 'São Luís do Curu', 'Trairi']


def q(v):
    """Literal SQL seguro."""
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(round(float(v), 6)) if isinstance(v, float) else str(v)
    return "'" + str(v).replace("'", "''") + "'"


def sigla(nome):
    n = nome.lower()
    if "média de 8" in n:
        return "F-PluvIA-C8"
    if "zero-shot" in n:
        return "Zero-Shot"
    if "fine-tuned" in n:
        return "F-PluvIA-G"
    if "linda" in n:
        return "LINDA"
    if "lk" in n or "lucas" in n:
        return "Lucas-Kanade"
    if "persist" in n:
        return "Persistência"
    raise ValueError(nome)


def br(x, nd=1, sinal=True):
    """Número no formato brasileiro, sem '-0,0' nem '+0,0'."""
    x = round(float(x), nd) + 0.0
    if x == 0:
        return f"{0:.{nd}f}".replace(".", ",")
    t = f"{x:+.{nd}f}" if sinal else f"{x:.{nd}f}"
    return t.replace(".", ",")


def conjunto(txt):
    return "teste_cego_2026" if str(txt).startswith("2026") else "teste_2025"


def nivel(txt):
    t = str(txt).lower()
    return "atencao" if t.startswith("aten") else "alerta" if t.startswith("alerta") else "severo" if t.startswith("severo") else None


def horizonte(txt):
    m = re.match(r"\+(\d+)", str(txt).strip())
    return int(m.group(1)) if m else None


def ic(txt):
    """'60.4 – 67.0', '0.349 a 0.479', '+7.4 – +10.7' -> (inf, sup)."""
    nums = re.findall(r"[-+]?\d+(?:[.,]\d+)?", str(txt))
    if len(nums) < 2:
        return None, None
    a, b = (float(x.replace(",", ".")) for x in nums[:2])
    return min(a, b), max(a, b)


L = ["-- Dados de referência do F-PluvIA Metropolitan (US03), gerados por",
     "-- importacao/gerar_0006_dados_referencia.py a partir dos resultados do TCC.",
     "-- SOMENTE LEITURA: valores copiados das tabelas do backup; nada é recalculado.",
     "-- Idempotente: reaplicar não duplica (on conflict do nothing).", ""]

# ------------------------------------------------------------------ municípios
gj = json.load(open(GEOJSON, encoding="utf-8"))
feats = [f for f in gj["features"] if f["properties"]["name"] in RMF]
assert len(feats) == 19, sorted(set(RMF) - {f["properties"]["name"] for f in feats})
L.append("-- 19 municípios da RMF (malha municipal do IBGE redistribuída pelo projeto geodata-br; geometria simplificada a ~0,001°)")
for f in sorted(feats, key=lambda f: f["properties"]["name"]):
    g = shape(f["geometry"]).simplify(0.001, preserve_topology=True)
    c = g.centroid
    geo = json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), 5))
    geo_txt = json.dumps({"type": "Feature", "properties": {"nome": f["properties"]["name"]}, "geometry": geo},
                         ensure_ascii=False, separators=(",", ":"))
    L.append("insert into municipio (codigo_ibge, nome, geojson, centroide_lat, centroide_lon) values "
             f"({q(str(f['properties']['id']))}, {q(f['properties']['name'])}, {q(geo_txt)}::jsonb, "
             f"{round(c.y, 6)}, {round(c.x, 6)}) on conflict (codigo_ibge) do nothing;")

# ------------------------------------------------------------------ métodos
arq = pd.read_csv(f"{TAB}/arquitetura_parametros_gptcast8_{SUF}.csv")
vel = pd.read_csv(f"{TAB}/velocidade_inferencia_teste2025_{SUF}_N1729_amostragem2024_media8.csv")
L += ["", "-- 6 métodos comparados no TCC (parâmetros: arquitetura_parametros_gptcast8; tempo: velocidade_inferencia_teste2025)"]
tot = 395640601      # arquitetura_parametros_gptcast8: total (VQGAN 90.707.737 + Transformer 304.932.864)
TRANSF = 304932864
tempo = {sigla(r["Modelo"]): float(r["Tempo_Medio_4Passos_s"]) for _, r in vel.iterrows()}
MET = [
    ("F-PluvIA-G", "GPTCast-8x8 ajustado à RMF — decodificação gulosa", "generativo",
     "gulosa (top-k 1, determinística)", tot, TRANSF,
     "Modelo vencedor do TCC: VQGAN congelada e Transformer (arquitetura GPT-2) ajustado com IMERG Final Run 2019–2023."),
    ("F-PluvIA-C8", "GPTCast-8x8 ajustado à RMF — média de 8 sorteios", "generativo",
     "média aritmética de 8 sorteios estocásticos", tot, TRANSF,
     "Mesmos pesos do F-PluvIA-G; espalha a chuva fraca (razão de volume 1,24 em 2025)."),
    ("Zero-Shot", "GPTCast-8x8 original (pré-treinado com radar italiano)", "generativo",
     "amostragem top-k 10", tot, 0,
     "Sem ajuste à RMF; referência de transferência direta entre sensores."),
    ("LINDA", "LINDA (pysteps)", "extrapolacao", "", None, None,
     "Extrapolação lagrangiana com equação integro-diferencial (Pulkkinen et al., 2021); roda em CPU."),
    ("Lucas-Kanade", "Fluxo óptico Lucas-Kanade (pysteps)", "extrapolacao", "", None, None,
     "Estima o movimento do campo de chuva e o desloca (Lucas; Kanade, 1981); roda em CPU."),
    ("Persistência", "Persistência", "referencia", "", None, None,
     "Repete o último quadro observado; referência mínima."),
]
for s, nome, tipo, dec, pt, pa, desc in MET:
    L.append("insert into metodo (sigla, nome, tipo, decodificacao, parametros_total, parametros_ajustados, "
             "tempo_previsao_s, descricao) values "
             f"({q(s)}, {q(nome)}, {q(tipo)}, {q(dec)}, {q(pt)}, {q(pa)}, {q(tempo.get(s))}, {q(desc)}) "
             "on conflict (sigla) do nothing;")

# ------------------------------------------------------------------ datasets
L += ["", "-- Catálogo de produtos IMERG (resumo_particoes e teste_cego_2026_meses_e_produtos)",
      "-- quadros = 48 por dia (meio-horários); conferido com a contagem real de 2026 (5.760)."]
DS = [
    ("IMERG Final Run — treino (fev–mai 2019–2023)", "IMERG Final Run v7", "treino", "2019-02-01", "2023-05-31", 601 * 48, 9940),
    ("IMERG Final Run — validação (fev–mai 2024)", "IMERG Final Run v7", "validacao", "2024-02-01", "2024-05-31", 121 * 48, 2224),
    ("IMERG Final Run — teste (fev–mai 2025)", "IMERG Final Run v7", "teste", "2025-02-01", "2025-05-31", 120 * 48, 1729),
    ("IMERG Late Run — teste cego (fev–mai 2026)", "IMERG Late Run v7", "teste_cego", "2026-02-01", "2026-05-31", 5760, 2108),
]
for nome, prod, part, i, f, qd, jn in DS:
    L.append("insert into dataset (nome, produto, particao, periodo_inicio, periodo_fim, quadros, janelas, fonte) values "
             f"({q(nome)}, {q(prod)}, {q(part)}, {q(i)}, {q(f)}, {qd}, {jn}, "
             f"{q('NASA GPM IMERG v07, recorte RMF reamostrado a 2 km (128 × 128)')}) "
             "on conflict (produto, particao, periodo_inicio) do nothing;")

# ------------------------------------------------------------------ regra inicial
L += ["", "-- Regra de limiar inicial: níveis do artigo (média do município, mm/h)",
      "insert into regra_limiar (nome, limiar_atencao, limiar_alerta, limiar_severo, ativa, atualizado_por) "
      "select 'Limiares do artigo do TCC', 0.5, 1.0, 5.0, true, 'sistema' "
      "where not exists (select 1 from regra_limiar);"]

# ------------------------------------------------------------------ métricas
M = []  # (sigla, conjunto, unidade, nivel, horizonte, nome, valor, inf, sup, fonte, obs)

f_lead = "teste_cego_2026_metricas_por_lead"
d = pd.read_csv(f"{TC}/{f_lead}_{SUF}_amostragem2024_media8.csv")
CONT = {"MAE [mm/h] (↓)": ("MAE", None), "RMSE [mm/h] (↓)": ("RMSE", None),
        "Volume Prev/Obs (=1)": ("volume", None), "Correlação (↑)": ("correlacao", None),
        "BIAS_0.5": ("BIAS", "atencao"), "BIAS_1.0": ("BIAS", "alerta"), "BIAS_5.0": ("BIAS", "severo")}
for _, r in d.iterrows():
    for col, (nm, nv) in CONT.items():
        M.append((sigla(r["Método"]), conjunto(r["Período"]), "pixel", nv, horizonte(r["Lead"]), nm,
                  float(r[col]), None, None, f_lead, ""))

f_cls = "fpluvia_metricas_classificacao_teste_cego_2026"
c = pd.read_csv(f"{TC}/{f_cls}_{SUF}_N2108_amostragem2024_media8.csv")
CAT = {"Acurácia [%]": "acuracia", "Precisão / PPV [%]": "precisao", "Recall / POD [%]": "POD",
       "F1 [%]": "F1", "FAR [%]": "FAR", "CSI / IoU [%]": "CSI", "Taxa base observada [%]": "taxa_base"}
for _, r in c.iterrows():
    uni = "pixel" if r["Unidade"] == "pixel" else "municipio"
    hz = horizonte(r["Lead Time"])
    for col, nm in CAT.items():
        if uni == "municipio" and nm == "F1" and hz is None:
            continue  # vem do bootstrap por dias, com IC
        M.append((sigla(r["Modelo"]), conjunto(r["Conjunto"]), uni, nivel(r["Nível de alerta"]), hz, nm,
                  float(r[col]), None, None, f_cls, ""))

f_f1 = "fpluvia_f1_municipio_bootstrap_dias_2025_2026"
b = pd.read_csv(f"{TC}/{f_f1}_{SUF}_amostragem2024_media8.csv")
for _, r in b.iterrows():
    lo, hi = ic(r["F1 IC95 [%]"])
    obs = ""
    if isinstance(r["FT-G em relação ao método"], str):
        dlo, dhi = ic(r["ΔF1 (FT-G − método) IC95"])
        obs = (f"F-PluvIA-G {r['FT-G em relação ao método']} (ΔF1 G − este, IC 95%: "
               f"{br(dlo)} a {br(dhi)} pontos; {int(r['Dias'])} dias)")
    M.append((sigla(r["Modelo"]), conjunto(r["Conjunto"]), "municipio", nivel(r["Nível de alerta"]), None, "F1",
              float(r["F1 [%]"]), lo, hi, f_f1, obs))

# IC por bootstrap de dias para MAE e CSI (pixel, média dos 4 horizontes)
f_b26 = "teste_cego_2026_bootstrap_dias"
b26 = pd.read_csv(f"{TC}/{f_b26}_{SUF}_amostragem2024_media8.csv")
f_b25 = "bootstrap_diario_teste2025"
b25 = pd.read_csv(f"{TAB}/{f_b25}_{SUF}_N1729_amostragem2024_media8.csv")
ICS = {}
for _, r in b26.iterrows():
    s = sigla(r["Método"])
    ICS[(s, "teste_cego_2026", "MAE", None)] = (ic(r["MAE IC95 [mm/h]"]), f_b26, r.get("ΔMAE (FT − método) IC95"))
    ICS[(s, "teste_cego_2026", "CSI", "alerta")] = (ic(r["CSI ≥ 1.0 IC95"]), f_b26, r.get("ΔCSI ≥ 1.0 (FT − método) IC95"))
for _, r in b25.iterrows():
    s = sigla(r["Modelo"])
    ICS[(s, "teste_2025", "MAE", None)] = (ic(r["MAE mm/h (IC 95%)"]), f_b25, r.get("Ajustado − este: ΔMAE (IC 95%)"))
    ICS[(s, "teste_2025", "CSI", "atencao")] = (ic(r["CSI ≥ 0.5 (IC 95%)"]), f_b25, r.get("Ajustado − este: ΔCSI (IC 95%)"))

M2 = []
for m in M:
    s, cj, uni, nv, hz, nm, val, lo, hi, fonte, obs = m
    k = (s, cj, nm, nv)
    if uni == "pixel" and hz is None and k in ICS:
        (lo2, hi2), f2, delta = ICS[k]
        esc = 100.0 if nm == "CSI" else 1.0  # CSI da classificação está em %, o bootstrap em fração
        lo, hi = lo2 * esc, hi2 * esc
        fonte = f"{fonte} + {f2}"
        if isinstance(delta, str) and delta.strip():
            dl, dh = ic(delta)
            obs = f"Δ{nm} (F-PluvIA-G − este), IC 95%: {br(dl * esc, 3 if esc == 1 else 1)} a {br(dh * esc, 3 if esc == 1 else 1)}"
        if not (lo <= val <= hi):
            obs = (obs + "; " if obs else "") + "valor agregado fora do IC por dias (médias diferentes)"
    M2.append((s, cj, uni, nv, hz, nm, val, lo, hi, fonte, obs))

L += ["", f"-- {len(M2)} métricas (pixel e município; testes 2025 e 2026); fonte_tabela = tabela de origem do TCC"]
for s, cj, uni, nv, hz, nm, val, lo, hi, fonte, obs in M2:
    L.append("insert into metrica (id_metodo, conjunto, unidade, nivel, horizonte_min, nome, valor, ic95_inf, ic95_sup, "
             "fonte_tabela, observacao) select id_metodo, "
             f"{q(cj)}, {q(uni)}, {q(nv)}, {q(hz)}, {q(nm)}, {q(val)}, {q(lo)}, {q(hi)}, {q(fonte)}, {q(obs)} "
             f"from metodo where sigla = {q(s)} on conflict do nothing;")

open(SAIDA, "w", encoding="utf-8").write("\n".join(L) + "\n")
print(f"municípios 19 · métodos {len(MET)} · datasets {len(DS)} · métricas {len(M2)} · tempos {tempo}")
