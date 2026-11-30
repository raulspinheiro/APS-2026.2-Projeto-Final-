# F-PluvIA Metropolitan: interface web

Versão 5.7, de 30/11/2026. Publicada em https://fpluvia-rmf.duckdns.org e entregue no trabalho final de APS 2026.2 (IFCE, campus Maracanaú). Cada pasta tem um `README.md` com o que há nela.

## O que é

Sistema de previsão de chuva e alerta de inundações para os 19 municípios da Região Metropolitana de Fortaleza. Mostra as previsões do modelo F-PluvIA (VQGAN + Transformer, dados IMERG da NASA) e permite emitir alertas por regras de limiar.

## Tecnologias

- **Linguagem:** TypeScript (`.ts` e `.tsx`); scripts de apoio em JavaScript (`.mjs`); esquema do banco em SQL.
- **Front-end:** React 19, TanStack Start (SSR e funções de servidor), TanStack Router, Tailwind CSS.
- **Back-end:** Node.js 22, empacotado pelo Nitro (preset `node-server` em produção); validação com zod.
- **Autenticação:** Better Auth, com e-mail e senha (hash) e Google (cliente OAuth próprio, Google Auth Platform).
- **Banco:** PostgreSQL, 16 tabelas em 3 módulos, 10 migrações; PGlite em memória no desenvolvimento.
- **Tempo real:** sala de operação P2P por WebRTC (sinalização em `/api/rtc`, STUN do Google e da Cloudflare).
- **Padrões de projeto:** Observer (central de alertas) e Adapter (camada de autenticação).

## Infraestrutura de produção

- VM Oracle Cloud Always Free `VM.Standard.E2.1.Micro` (1 OCPU, 1 GB de memória com 4 GB de swap), Ubuntu 26.04 Minimal, região `sa-vinhedo-1`.
- Postgres na própria VM; sistema rodando como serviço `systemd` (`fpluvia`).
- Caddy com HTTPS automático (Let's Encrypt) no subdomínio DuckDNS `fpluvia-rmf.duckdns.org`.
- Portas abertas: 22, 80 e 443 (Security List da Oracle e iptables da VM).
- Domínio verificado no Google Search Console pelo arquivo `public/googleb855719e0e5cdec6.html` (não apagar).

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `src/` | Código da interface: `routes/` (páginas e API), `components/` (telas), `lib/` (servidor, autenticação, regras, P2P) |
| `attachments/` | Protótipos de tela feitos antes da implementação |
| `artifacts/` | Imagens geradas na plataforma Grok durante o desenvolvimento |
| `migrations/` | 10 migrações SQL, aplicadas em ordem pelo `scripts/migrate.mjs` |
| `public/` | Imagens, logomarca, ícones e o arquivo de verificação do Google |
| `deploy/` | `instalar.sh`, `atualizar.sh`, `fpluvia.service` e `Caddyfile` para a Oracle Cloud |
| `scripts/` | Migração, inicialização do dev e testes |
| `server/` | Middleware do Nitro |

## Como rodar

**Local (VS Code):** Node 22.9 ou mais novo → `npm install` → copiar `.env.example` para `.env` (Google opcional) → `npm run dev` → http://localhost:8080. No Windows com PowerShell bloqueado, use `npm.cmd`.

**Oracle Cloud:** enviar o projeto para a VM e rodar `bash deploy/instalar.sh SEU-SUBDOMINIO.duckdns.org`. Para atualizar depois: `bash deploy/atualizar.sh`. O passo a passo completo está no guia "F-PluvIA Metropolitan no VS Code e na Oracle Cloud".

## Variáveis de ambiente (`.env`, nunca vai para o repositório)

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL` | Postgres; vazio no desenvolvimento (usa PGlite) |
| `BETTER_AUTH_URL` | Endereço público (`https://fpluvia-rmf.duckdns.org`); vazio no localhost |
| `BETTER_AUTH_SECRET` | Chave das sessões (`openssl rand -hex 32`) |
| `ADMIN_EMAIL` | E-mail que vira administrador ao entrar pelo Google com e-mail confirmado |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Login com Google |
| `VITE_CONTATO_EMAIL` | E-mail de contato nas páginas de privacidade e termos (opcional) |
| `VITE_GOOGLE_LOGIN` | `false` só para esconder o botão do Google |
| `NITRO_PRESET`, `PORT`, `HOST` | Usados pelo instalador na VM (`node-server`, `3000`, `127.0.0.1`) |

## Histórico das versões desta etapa

| Versão | Mudança principal |
| --- | --- |
| 5.1 | Previsões do F-PluvIA-VQ (migração 0009) como padrão no mapa, nas previsões e nos alertas |
| 5.2 | Login fora da plataforma Grok: e-mail e senha e Google direto |
| 5.3 | Projeto completo, preset `node-server`, scripts de implantação, papéis só com e-mail confirmado pelo Google |
| 5.4 | Remoção do que era exclusivo da plataforma Grok; correção do Vite no Windows; imagens das vistas explodidas e do estudo de caso |
| 5.5 | Logomarca na interface, ícone da aba e textos sem "Neon" |
| 5.6 | Páginas públicas de Política de Privacidade e Termos de Serviço; arquivo de verificação do Google |
| 5.7 | E-mail do administrador lido de `ADMIN_EMAIL`, fora do código; um `README.md` em cada pasta |

Detalhes de cada versão em `ALTERACOES_v5.md` e `ALTERACOES_v4.md`.

## Verificação

- `tsc --noEmit`: sem erros.
- `npm test`: 85 aprovados; as 12 falhas são dos testes do modelo da plataforma Grok (instalação como app e cartões de compartilhamento) e já falhavam no projeto original.
- Compilação de produção com Postgres 16: as 10 migrações aplicadas; `/`, `/login`, `/privacidade`, `/termos`, a logomarca e o arquivo de verificação do Google respondendo.

## Não incluído, de propósito

`node_modules/`, `.output/` (gerados por `npm install` e pela compilação), o `.env` com as chaves, a chave SSH da VM, o token do DuckDNS e os dados brutos do notebook (ficam no Google Drive do projeto).

## Limitações conhecidas

- Sala P2P sem servidor TURN: em redes muito restritivas a conexão direta pode falhar.
- A sinalização da sala guarda os pares em memória, o que serve para um servidor só.
- O código do intermediário de login do Grok, do "portão" dos apps publicados, da ponte da prévia e da página PWA continua no projeto, parado.
- Verificação de marca do Google: domínio já verificado, reenvio pendente na Central de verificação.
