# src/lib

Regras de negócio e código de servidor. Arquivos `*.server.ts` rodam só no servidor.

| Arquivo | Papel |
| --- | --- |
| `fpluvia-api.ts` | Funções de servidor do domínio: previsões, métricas, CRUD de regras de limiar e de alertas, avisos e auditoria |
| `regras-alerta.ts` | Validação (zod) das regras e dos alertas, papéis que podem operar alertas e o cálculo do nível por limiar |
| `central-alertas.ts`, `canal-alertas.ts` | Padrão Observer: no servidor, a central que avisa os usuários e grava a auditoria; no navegador, o canal que atualiza as telas |
| `profile-api.ts` | Perfis: entrada no sistema, consentimento, papel inicial (só com e-mail confirmado pelo Google) e gerenciamento |
| `adaptador-autenticacao.ts` | Padrão Adapter: `exigirAtivo` e `exigirAdmin`, que isolam o método de login do resto do sistema |
| `domain.ts` | Tipos e regras de usuário: papéis, situação, classificação do e-mail (`ADMIN_EMAIL` vem do `.env`) |
| `fpluvia.ts`, `janelas.ts` | Vocabulário do domínio (métodos, níveis, horizontes) e horários das janelas |
| `cronus.ts`, `cronus-metricas.ts`, `metricas-execucao.ts` | Fatos e métricas do ambiente Cronus (versão final do TCC) mostrados nas telas |
| `mapa-geo.ts` | Desenho dos municípios em SVG |
| `db.ts`, `db-inspect.ts` | Conexão com o banco (Postgres ou PGlite) e a inspeção do banco |
| `profile-photo.ts` | Foto de perfil |
| `env.server.ts` | Leitura das variáveis de ambiente no servidor |
| `cn.ts`, `error-component.tsx` | Utilitário de classes CSS e tela de erro |
| `auth/` | Autenticação (Better Auth); ver `auth/README.md` |
| `multiplayer/` | Sala de operação P2P (WebRTC); ver `multiplayer/README.md` |
| `og/` | Dados do cartão de compartilhamento do site |
| `preview-*.ts` | Ponte com a prévia da plataforma de origem; parados no site publicado |
