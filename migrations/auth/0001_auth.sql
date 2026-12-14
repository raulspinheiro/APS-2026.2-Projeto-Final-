-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- Esquema do Better Auth (identidade + sessões para "Entrar com o Grok").
--
-- Gerado pela CLI do Better Auth para o adaptador Postgres — NÃO EDITE à
-- mão. `@/lib/auth/server` executa o Better Auth contra estas tabelas quando
-- DATABASE_URL está definido. As colunas estão em camelCase e DEVEM permanecer entre aspas duplas para que o
-- Postgres preserve a caixa pela qual o Better Auth consulta.
--
-- As migrações nesta pasta são a única fonte da verdade do seu esquema. Elas
-- se aplicam ao Neon durante o build da Vercel (`npm run build`) e ao fallback
-- local do PGLite automaticamente na inicialização, para que o dev corresponda à produção. Arquivos
-- aplicados são registrados pelo nome em `_migrations` e NUNCA rodam de novo.
--
-- Coloque o esquema do SEU app em NOVOS arquivos ordenados (0002_*.sql, 0003_*.sql, …), nunca
-- neste. Para tabelas do app, prefira snake_case e dê às tabelas por usuário uma
-- coluna `user_id TEXT NOT NULL` (TEXT, não UUID — o id do usuário de desenvolvimento do preview é
-- a string 'dev-user'), depois restrinja toda consulta ao usuário autenticado
-- no servidor (veja as skills `neon` + `auth` e src/lib/auth/verify.server.ts).

create table if not exists "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create table if not exists "session" (
  "id" text not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create table if not exists "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null
);

create table if not exists "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");
