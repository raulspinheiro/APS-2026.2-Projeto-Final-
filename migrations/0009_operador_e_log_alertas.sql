-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- APS 2026.2 · Etapa 4.13
-- (1) Novo papel "operador" (Operador - Defesa Civil): emite e altera alertas. Só o administrador atribui;
--     o login nunca o concede automaticamente (classifyEmail só gera comum, pesquisador ou administrador).
-- (2) Registro de auditoria dos alertas: quem emitiu, editou, mudou o status ou excluiu, e quando.
--     Sem chave estrangeira para alerta: o registro sobrevive à exclusão do alerta.

alter table profiles drop constraint if exists profiles_role_check;
alter table profiles drop constraint if exists profiles_tipo_check;
alter table profiles add constraint profiles_tipo_check
  check (tipo in ('comum', 'pesquisador', 'operador', 'administrador'));

create table if not exists alerta_log (
  id_log serial primary key,
  id_alerta integer,
  acao text not null check (acao in ('emitido', 'editado', 'status', 'excluido')),
  titulo text not null,
  municipio text not null,
  nivel text not null,
  status text not null,
  detalhe text not null default '',
  id_usuario text not null,
  nome_usuario text not null default '',
  criado_em timestamptz not null default now()
);

create index if not exists alerta_log_criado_idx on alerta_log (criado_em desc);
create index if not exists alerta_log_alerta_idx on alerta_log (id_alerta);
