-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- Perfis e registro do protocolo de emergência do F-PluvIA Metropolitan.
-- O papel é atribuído no servidor a partir do e-mail verificado da conta.

create table if not exists profiles (
  user_id text primary key,
  email text not null unique,
  name text not null,
  image_url text,
  institution text not null default '',
  role text not null check (role in ('comum', 'pesquisador', 'administrador')),
  phone text not null default '',
  course text not null default '',
  occupation text not null default '',
  region text not null default 'Região Metropolitana de Fortaleza (RMF)',
  language text not null default 'Português (Brasil)',
  notify_email boolean not null default true,
  notify_push boolean not null default true,
  alert_frequency text not null default 'Imediata',
  status text not null default 'ativo' check (status in ('ativo', 'inativo')),
  linked boolean not null default false,
  member_since timestamptz not null default now(),
  last_access timestamptz not null default now()
);

create index if not exists profiles_role_idx on profiles (role);
create index if not exists profiles_status_idx on profiles (status);

create table if not exists emergency_activations (
  id serial primary key,
  user_id text not null,
  actor_name text not null,
  level text not null,
  note text not null,
  created_at timestamptz not null default now()
);

create index if not exists emergency_activations_created_idx on emergency_activations (created_at desc);
