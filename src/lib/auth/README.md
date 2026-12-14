# src/lib/auth

Autenticação com Better Auth.

| Arquivo | Papel |
| --- | --- |
| `server.ts` | Configuração do Better Auth: e-mail e senha, Google direto (com `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`), cookies `__Host-` e origens confiáveis |
| `client.ts` | Cliente do navegador: entrar, cadastrar, entrar com Google (`signInGoogleDireto`) e sair |
| `email-password.ts` | Liga o login por e-mail e senha |
| `middleware.ts` | `authMiddleware`: confere a origem do pedido e a sessão em cada função de servidor |
| `verify.server.ts` | `requireUserId`: devolve o usuário da sessão ou recusa |
| `isolation.server.ts` | Confere se o pedido vem do próprio site |
| `use-current-user.ts`, `provider.tsx`, `gates.tsx` | Usuário atual e proteção das páginas no navegador |
| `pglite-dialect.ts` | Adaptador do Better Auth para o PGlite do desenvolvimento |
| `providers.ts`, `preview.ts`, `popup.server.ts`, `gate-*.ts`, `sign-in-gate.ts` | Intermediário de login e "portão" da plataforma de origem; parados no site publicado |

O papel de cada pessoa não fica aqui: fica na tabela `profiles` e é decidido em `src/lib/profile-api.ts`.
