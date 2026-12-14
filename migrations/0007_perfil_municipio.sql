-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- APS 2026.2 · Etapa 4.5: liga os perfis existentes ao município escolhido como região.
-- "Região Metropolitana de Fortaleza (RMF)" não corresponde a um município e fica nulo (toda a RMF).
-- A partir daqui, o servidor mantém profiles.id_municipio em sincronia ao salvar a região.
update profiles p
set id_municipio = m.id_municipio
from municipio m
where m.nome = p.regiao
  and p.id_municipio is distinct from m.id_municipio;
