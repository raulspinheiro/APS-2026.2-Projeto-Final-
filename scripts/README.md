# scripts

Scripts de apoio, em JavaScript (`.mjs`), e seus testes (`*.test.mjs`, rodados por `npm test`).

| Arquivo | Para quê |
| --- | --- |
| `migrate.mjs`, `migration-plan.mjs` | Aplicam as migrações SQL em ordem no Postgres do `DATABASE_URL` |
| `with-app-env.mjs` | Inicia o Vite no `npm run dev` (no Windows, passa pelo shell por causa do `vite.cmd`) |
| `sign-out-plan.mjs` | Passos da saída do sistema, usados pelo cliente de autenticação |
| `grok-pwa-plugin.mjs`, `grok-pwa-shared.mjs`, `install-page.html` | Página de instalação como app (PWA) herdada da plataforma de origem |
| `importacao/` | Scripts que geraram e validaram os dados das migrações; ver `importacao/README.md` |
