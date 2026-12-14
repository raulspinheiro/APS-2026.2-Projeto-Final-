-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- Domínio do F-PluvIA Metropolitan (TAP v3, Seção 7 — modelo relacional v5).
--
-- Tabelas do sistema em português e snake_case (padrão da 0004). As tabelas do
-- Better Auth (user, session, account, verification) não são tocadas.
-- O id do usuário é ligado de forma LÓGICA (texto, sem FOREIGN KEY), como em
-- `profiles`: o preview usa o usuário 'dev-user', que não existe em "user".
--
-- Os dados meteorológicos (municípios, métodos, datasets, janelas, previsões e
-- métricas) são importados, somente leitura, dos resultados do TCC (US03) —
-- a plataforma nunca os altera.

-- ---------------------------------------------------------------- Catálogo e replay
create table if not exists municipio (
  id_municipio serial primary key,
  codigo_ibge text not null unique,
  nome text not null unique,
  geojson jsonb not null,
  centroide_lat numeric(9, 6) not null,
  centroide_lon numeric(9, 6) not null
);

create table if not exists dataset (
  id_dataset serial primary key,
  nome text not null,
  produto text not null,
  particao text not null check (particao in ('treino', 'validacao', 'teste', 'teste_cego')),
  periodo_inicio date not null,
  periodo_fim date not null,
  quadros integer not null default 0 check (quadros >= 0),
  janelas integer not null default 0 check (janelas >= 0),
  fonte text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (periodo_fim >= periodo_inicio),
  unique (produto, particao, periodo_inicio)
);

create table if not exists janela (
  id_janela serial primary key,
  id_dataset integer not null references dataset (id_dataset) on delete cascade,
  t0 timestamptz not null,
  caso text,
  unique (id_dataset, t0)
);

create index if not exists janela_caso_idx on janela (caso) where caso is not null;

-- ---------------------------------------------------------------- Modelo, previsões e métricas
create table if not exists metodo (
  id_metodo serial primary key,
  sigla text not null unique,
  nome text not null,
  tipo text not null check (tipo in ('generativo', 'extrapolacao', 'referencia')),
  decodificacao text not null default '',
  parametros_total bigint,
  parametros_ajustados bigint,
  tempo_previsao_s numeric(10, 4),
  descricao text not null default ''
);

create table if not exists previsao_municipio (
  id_previsao serial primary key,
  id_janela integer not null references janela (id_janela) on delete cascade,
  id_metodo integer not null references metodo (id_metodo) on delete cascade,
  id_municipio integer not null references municipio (id_municipio) on delete cascade,
  horizonte_min smallint not null check (horizonte_min in (30, 60, 90, 120)),
  chuva_prevista_mm_h numeric(8, 3) not null check (chuva_prevista_mm_h >= 0),
  chuva_observada_mm_h numeric(8, 3) check (chuva_observada_mm_h >= 0),
  unique (id_janela, id_metodo, id_municipio, horizonte_min)
);

create index if not exists previsao_municipio_janela_idx on previsao_municipio (id_janela, horizonte_min);

create table if not exists metrica (
  id_metrica serial primary key,
  id_metodo integer not null references metodo (id_metodo) on delete cascade,
  conjunto text not null check (conjunto in ('validacao_2024', 'teste_2025', 'teste_cego_2026')),
  unidade text not null check (unidade in ('pixel', 'municipio')),
  nivel text check (nivel in ('atencao', 'alerta', 'severo')),
  horizonte_min smallint check (horizonte_min in (30, 60, 90, 120)),
  nome text not null,
  valor numeric(12, 5) not null,
  ic95_inf numeric(12, 5),
  ic95_sup numeric(12, 5),
  fonte_tabela text not null,
  observacao text not null default '',
  check (ic95_inf is null or ic95_sup is null or ic95_inf <= ic95_sup)
);

-- Uma métrica por combinação (nível e horizonte nulos contam como valor próprio).
create unique index if not exists metrica_unica_idx on metrica (
  id_metodo, conjunto, unidade, coalesce(nivel, '-'), coalesce(horizonte_min, 0), nome
);

-- ---------------------------------------------------------------- Regras, alertas e notificações
create table if not exists regra_limiar (
  id_regra serial primary key,
  nome text not null,
  limiar_atencao numeric(6, 2) not null check (limiar_atencao > 0),
  limiar_alerta numeric(6, 2) not null,
  limiar_severo numeric(6, 2) not null,
  ativa boolean not null default false,
  atualizado_por text not null default '',
  atualizado_em timestamptz not null default now(),
  check (limiar_atencao < limiar_alerta and limiar_alerta < limiar_severo)
);

-- No máximo uma regra ativa por vez.
create unique index if not exists regra_limiar_uma_ativa_idx on regra_limiar (ativa) where ativa;

create table if not exists alerta (
  id_alerta serial primary key,
  id_municipio integer not null references municipio (id_municipio) on delete restrict,
  id_previsao integer references previsao_municipio (id_previsao) on delete set null,
  id_regra integer references regra_limiar (id_regra) on delete set null,
  nivel text not null check (nivel in ('atencao', 'alerta', 'severo')),
  titulo text not null,
  mensagem text not null default '',
  status text not null default 'ativo' check (status in ('ativo', 'monitorando', 'encerrado', 'arquivado')),
  id_responsavel text not null,
  emitido_em timestamptz not null default now(),
  encerrado_em timestamptz,
  check (encerrado_em is null or encerrado_em >= emitido_em)
);

create index if not exists alerta_status_idx on alerta (status, emitido_em desc);
create index if not exists alerta_municipio_idx on alerta (id_municipio);

create table if not exists notificacao (
  id_notificacao serial primary key,
  id_alerta integer not null references alerta (id_alerta) on delete cascade,
  id_usuario text not null,
  lida boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (id_alerta, id_usuario)
);

create index if not exists notificacao_usuario_idx on notificacao (id_usuario, lida, criado_em desc);

-- ---------------------------------------------------------------- Ajustes nas tabelas existentes
-- Município acompanhado (substituirá o texto `regiao` quando a interface migrar).
alter table profiles add column if not exists id_municipio integer references municipio (id_municipio) on delete set null;

-- Protocolo de emergência ligado ao alerta que o motivou (US19).
alter table emergency_activations add column if not exists id_alerta integer references alerta (id_alerta) on delete set null;
