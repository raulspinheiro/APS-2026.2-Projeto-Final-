# Interface web do F-PluvIA Metropolitan — alterações da v5 e da v5.1

Base: v4 (`v4_fpluvia-metropolitan_Web.zip`). O zip traz a pasta `src/` inteira, a `public/media` da v4 e, na v5.1,
a migração `migrations/0009_previsoes_fpluvia_vq.sql` (seção 5).

## 1. Escala de alertas e atenção (tela Alertas)

Três botões de escolha única, logo abaixo do título da tela Alertas:

| Botão | Atenção | Alerta | Severo |
| :--- | :---: | :---: | :---: |
| Escala de Trabalho do artigo científico do F-PluvIA Metropolitan | ≥ 0,5 mm/h | ≥ 1 mm/h | ≥ 5 mm/h |
| Escala INMET | ≥ 20 mm/h | ≥ 30 mm/h | ≥ 60 mm/h |
| Escala Personalizada | valor digitado | valor digitado | valor digitado |

- **Vale para o site inteiro.** A escala aplicada vira a regra de limiar ativa, que o Mapa de Alertas, as Previsões,
  a emissão de alertas e o Início já usavam. A troca é publicada no canal de alertas (padrão Observer, ação nova
  `"escala"`), e essas telas, o próprio seletor e Configurações releem a regra sem recarregar a página, inclusive em
  outras abas.
- **Quem muda:** só o administrador, como nas demais regras (`podeEditarRegras`). Os outros perfis veem qual escala
  está em uso, com os botões desabilitados e um aviso.
- **INMET:** Atenção = perigo potencial (amarelo), Alerta = perigo (laranja), Severo = grande perigo (vermelho) dos
  avisos de acumulado de chuva. Só os limites por hora entram; os critérios diários (50 e 100 mm/dia) não, porque o
  site trabalha com taxas em mm/h. A tela avisa que, na média municipal do IMERG, essa escala deixa o mapa quase sem
  alertas.
- **Personalizada:** três campos, preenchidos com a última escala personalizada (ou a ativa). A mesma validação do
  servidor roda na tela antes de enviar (valores entre 0 e 200 mm/h, crescentes).
- **Gravação (`escolherEscala`, `planoDaEscala`):** a mesma escala com os mesmos limites é só ativada; uma regra da
  mesma escala sem alertas é atualizada; senão nasce outra, porque uma regra com alertas guarda os limites com que eles
  foram emitidos. A personalizada leva os valores no nome, por exemplo "Escala personalizada (2 / 4,5 / 10 mm/h)", e um
  nome já usado ganha " · 2".
- As métricas do TCC (Dados e Gráficos, F-PluvIA-VQ) continuam medidas na escala do artigo; as telas dizem isso.

## 2. Conteúdo atualizado para o ambiente Cronus

O banco guarda a primeira execução (V1). As telas passaram a mostrar o estado final do trabalho (Cronus, com o
F-PluvIA-VQ) e a dizer de qual execução vem cada número.

| Tela | O que mudou |
| :--- | :--- |
| Dados e Gráficos | Seletor **Execução**: Cronus (versão final, padrão) ou Primeira execução (V1, seções 4.3 e 4.4 do artigo). No Cronus, a referência da comparação é o F-PluvIA-VQ, os vereditos são em relação a ele, o F-PluvIA-G entra com o veredito do duelo (Célula 13.7) e o F-PluvIA-C8 aparece com † (V1, mesmas janelas). |
| Início | Quadros de F1 do F-PluvIA-VQ (Atenção 64,8 % e Severo 42,5 %, com IC 95 %) ao lado do F-PluvIA-G. |
| Modelo de IA | Etapas com a VQGAN congelada no G e ajustada no VQ; 395,64 M parâmetros; seções novas "F-PluvIA-G e F-PluvIA-VQ" (ajuste da VQGAN e duelo), "Duas execuções, um repositório" e "Custo computacional" (KV cache e volume de tokens); cartão do F-PluvIA-VQ; descrição e execução de cada método no estado final. |
| Mapa de Alertas, Previsões, Alertas | Dizem de onde vêm as previsões por município. O seletor de método só lista os métodos com previsões no banco (o F-PluvIA-VQ entra com a migração da seção 5). Textos falam em "escala em uso". |
| F-PluvIA-VQ | Aviso atualizado; tabela com as cores dos métodos usadas no resto da interface; link para Dados e Gráficos. |
| Base de Dados | Diz que as tabelas de resultados são da V1 e onde ficam os resultados do Cronus. |
| Configurações | Texto das regras cita o seletor de escala; ações nas regras avisam as outras telas. |
| Entrada (login) | Tirados "NOAA", "LLM / CNN", "PostGIS" e "tempo real", que não correspondem ao sistema; entram NASA/JAXA GPM IMERG v7, GPTCast-8x8 (VQGAN + Transformer) e o modo reprodução. |

O F-PluvIA-VQ ganhou cor própria (índigo `#5c3d99`), conferida no validador de paleta contra os outros seis métodos
(menor ΔE 15,7 com daltonismo simulado; contraste 8:1 sobre os cartões brancos).

### De onde vêm os números do Cronus

`src/lib/cronus-metricas.ts` foi gerado por script a partir das tabelas do backup do Cronus de 24/11/2026:

- F-PluvIA-VQ e referências: tabelas `*_Cronus_VQ` (Células 13.1 e 13.2, depois da troca da Célula 13.6);
- F-PluvIA-G reproduzido: tabelas `*_Cronus`;
- veredito G × VQ: `cronus_duelo_v1_vs_vq_2025/2026` (Célula 13.7).

O script conferiu o F1 municipal de todos os métodos e o MAE médio contra o README raiz antes de gravar, e conferiu
que as referências (Zero-Shot, LINDA, Lucas-Kanade e persistência) são idênticas nas duas tabelas do Cronus. O módulo
só é lido no servidor (`getMetricas` com `execucao: "cronus"`), que junta as linhas do F-PluvIA-C8 lidas do banco.

## 3. Arquivos

Novos: `components/escala-alertas.tsx`, `lib/cronus.ts`, `lib/cronus-metricas.ts`, `lib/metricas-execucao.ts`,
`lib/metricas-execucao.test.ts`.

Alterados: `components/alertas-view.tsx`, `configuracoes-view.tsx`, `dados-view.tsx`, `inicio-view.tsx`,
`mapa-view.tsx`, `previsoes-view.tsx`, `modelo-view.tsx`, `f-pluvia-vq-view.tsx`, `base-view.tsx`,
`entry-screen.tsx`; `lib/fpluvia.ts`, `fpluvia-api.ts`, `regras-alerta.ts`, `canal-alertas.ts` e os testes
`fpluvia.test.ts` e `regras-alerta.test.ts`.

`components/modules.tsx` e `components/map-dashboard.tsx` não são usados por nenhuma rota e ainda trazem textos do
protótipo (NOAA, LLM, dados fictícios); podem ser apagados.

## 4. Verificação

- 40 testes de unidade (`node --test`): escalas, plano de gravação, canal e central de alertas, vocabulário, métricas
  do Cronus contra o README e junção com o C8 da V1.
- `tsc` sem erros nos arquivos alterados.
- Teste de renderização com jsdom (React 19), com o servidor simulado: escolha única nos três botões, envio de cada
  escala, recusa de valores inválidos, modo só leitura, recoloração do mapa ao trocar para o INMET, Dados nas duas
  execuções, Início, Previsões, Modelo de IA e Configurações; nenhum erro no console.
- Capturas das telas em Chrome sem interface, com o CSS do projeto.

Não deu para rodar a aplicação completa aqui (o banco e as migrações ficam fora do zip). Vale abrir a tela Alertas
com um administrador e conferir a troca de escala no Mapa de Alertas.

## 5. v5.1: previsões por município do F-PluvIA-VQ no banco

No Cronus, a Célula 13.5 rodou antes da troca para o F-PluvIA-VQ, e a versão original dela só procurava a pasta de
previsões do C8 e gravava o modelo ajustado como F-PluvIA-G. A Célula 13.5-VQ (independente, sem GPU) exportou as
previsões do VQ; a pasta escolhida reproduziu o F1 de Atenção de 2026 (64,8 %; a do G deu 63,8 %).

- **Migração `migrations/0009_previsoes_fpluvia_vq.sql`:** cria o método F-PluvIA-VQ, copiando a linha do
  F-PluvIA-G (as colunas são lidas do próprio banco), e grava 2.432 previsões: as mesmas 32 janelas em destaque da
  0008 × 19 municípios × 4 horizontes. O observado é o mesmo das linhas da 0008, para não mudar com o método escolhido
  (no Cronus o IMERG foi extraído de novo e difere em média 0,002 mm/h; máx. 0,036). É idempotente; se o banco
  recusar a linha do método, ela avisa e segue sem o VQ, em vez de impedir a inicialização do banco.
- **Número da migração:** as migrações são aplicadas pela ordem do nome. Se a pasta `migrations/` já tiver uma
  `0009_…` ou números maiores, renomeie este arquivo para o próximo número livre antes de aplicar.
- **Telas:** Mapa de Alertas e Novo alerta começam no F-PluvIA-VQ quando ele está no banco; Previsões o desenha
  com a linha mais grossa; os textos de origem das previsões, a tela F-PluvIA-VQ, Modelo de IA e Base de Dados dizem
  que as previsões do VQ vêm do Cronus e as dos demais métodos, da V1.
- **Verificação:** as duas migrações (a 0008 real e a 0009) rodaram em PGlite sobre um esquema reconstruído, em três
  variantes (id serial, id sem padrão e uma restrição que recusa o método): 2.432 linhas, observado igual ao da V1,
  valores conferidos com o CSV, nenhuma duplicação ao rodar duas vezes e, na variante que recusa o método, migração
  concluída sem erro e sem o VQ. Teste de renderização com e sem o VQ no banco.

## 6. v5.2: login próprio, fora da plataforma de origem

- **Problema:** o "Entrar com Google" original passa pelo intermediário de login da plataforma de origem, que só aceita retornos para endereços dela. Fora dela (VS Code e Oracle Cloud) o login não funcionava.
- **E-mail e senha:** `lib/auth/email-password.ts` ligado; formulário Entrar/Criar conta em `components/entry-screen.tsx`.
- **Google direto:** `lib/auth/server.ts` registra o provedor `google` do Better Auth quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` existem; `lib/auth/client.ts` ganhou `signInGoogleDireto()` e a flag `VITE_GOOGLE_LOGIN`. Na plataforma de origem o botão continua usando o intermediário; fora dela, o cliente OAuth do projeto. Retorno: `/api/auth/callback/google`.
- **`.env.example`** com todas as variáveis.
- **Verificado:** `tsc --noEmit` no projeto completo; servidor local gerando o redirecionamento para accounts.google.com com `redirect_uri=http://localhost:8080/api/auth/callback/google`; cadastro por e-mail respondendo com sessão.

## 7. v5.3: pacote completo para VS Code e Oracle Cloud

- **Projeto completo** (package.json, scripts, migrações 0001–0009, src v5.2), sem node_modules nem segredos.
- **Segurança dos papéis:** `lib/profile-api.ts` só dá papel de administrador ou pesquisador a e-mail confirmado pelo Google. Cadastro por e-mail e senha entra como comum e não assume perfil pré-cadastrado com o mesmo e-mail. Sem isso, qualquer pessoa poderia criar conta por senha com o e-mail do administrador no site público.
- **`vite.config.ts`:** preset do Nitro configurável por `NITRO_PRESET` (`node-server` na Oracle; `vercel` continua o padrão).
- **`package.json`:** `npm run dev` lê o `.env` (`node --env-file-if-exists`, Node 22.9 ou mais novo).
- **`deploy/`:** `instalar.sh` (Node 22, Postgres, Caddy, firewall, swap, .env, systemd), `atualizar.sh`, `fpluvia.service`, `Caddyfile`.
- **Testes:** `scripts/dominio-fpluvia.test.mjs` atualizado para 7 métodos e 17.024 previsões (com o F-PluvIA-VQ). `npm test`: 195 passam; as 13 falhas são dos testes herdados do modelo de origem e já existiam no projeto original.
- **Verificado:** build de produção com `NITRO_PRESET=node-server` e Postgres 16, 10 migrações aplicadas, servidor respondendo, cadastro por e-mail gravado no Postgres e redirecionamento do Google com o endereço de retorno correto.

- **Ajustes depois do primeiro teste no Windows:** `scripts/with-app-env.mjs` passa pelo shell no Windows (o Vite lá é `vite.cmd`; antes dava `spawn vite ENOENT`). O botão "Entrar com Google" volta a aparecer sempre, como na versão original; sem `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` no servidor, o clique mostra um aviso em vez de quebrar. `VITE_GOOGLE_LOGIN=false` só serve para escondê-lo.

## 8. v5.4: limpeza do que era exclusivo da plataforma de origem

Removido (nada no sistema dependia disso):

- `.grok/` (skills e referências do assistente da plataforma de origem), `AGENTS.md`, `AGENTS.project.md`, `startup.sh`, `vercel.json`.
- `src/lib/app-data/` (cliente dos conectores da plataforma de origem). A única constante usada fora dela passou para `src/lib/preview-host-bridge.ts`.
- Scripts do painel da plataforma de origem e seus testes: `preview.mjs`, `preview-thumbnail.mjs`, `browser-smoke.mjs`, `browser-smoke-verdict.mjs`, `browser-guard.mjs`, `check-auth-invariant.mjs`, `brand-check.mjs`, `write-atomic.mjs`, `app-env-plugin.mjs` (e o plugin no `vite.config.ts`).
- `package.json`: saíram `preview:restart`, `preview:stop` e `check:auth`; `npm test` não chama mais os testes de `app-data`.

Mantido de propósito, para não mexer na autenticação antes da entrega: intermediário de login, "portão" dos apps publicados, ponte da prévia e página PWA, todos da plataforma de origem. Ficam parados no site publicado.

Verificado: `tsc --noEmit`; `npm test` com 85 aprovados e 12 falhas, todas dos testes herdados do modelo de origem (PWA e cartões de compartilhamento) que já falhavam antes; build de produção com Postgres 16 e as 10 migrações; servidor respondendo, cadastro por e-mail e botão do Google com o aviso de "não configurado".

## 9. v5.5: logomarca

- Logomarca do F-PluvIA Metropolitan em `public/media/logo/` (96, 192 e 512 px, WebP) no lugar do ícone de nuvem, na barra lateral e na tela de entrada (`components/brand.tsx`, `components/entry-screen.tsx`).
- Ícone da aba do navegador: `public/favicon-32.png` (`routes/__root.tsx`); ícone para tela inicial do celular: `public/__grok/icon-180.png` substituído pela logomarca.
- Textos: "PostgreSQL (Neon)" virou "PostgreSQL" na tela de entrada; a página Base diz "Postgres na Oracle Cloud, em produção".

## 10. v5.6: Política de Privacidade e Termos de Serviço

- Páginas públicas `/privacidade` e `/termos` (`routes/privacidade.tsx`, `routes/termos.tsx`, componente `components/documento-legal.tsx`), abertas sem login: `routes/__root.tsx` agora trata as duas como públicas, junto com `/login`.
- O texto descreve o que o sistema guarda de fato: dados da conta (nome, e-mail, foto; senha só como hash), perfil, sessão (cookie, IP e navegador), avisos lidos e o registro de auditoria dos alertas; terceiros: Google (login), Oracle Cloud (hospedagem) e servidores STUN do Google e da Cloudflare (só na sala de operação).
- Contato: `VITE_CONTATO_EMAIL` no `.env` (opcional); sem ele, as páginas apontam para as issues do repositório no GitHub.
- Links para as duas páginas no rodapé da tela de entrada.

## 11. v5.7: pronto para o repositório público

- `src/lib/domain.ts`: o e-mail do administrador saiu do código e passou a ser lido de `ADMIN_EMAIL` no `.env` do servidor. Sem a variável, ninguém vira administrador automaticamente; perfis já criados mantêm o papel gravado no banco. `.env.example` e `deploy/instalar.sh` ganharam a linha `ADMIN_EMAIL=`.
- Um `README.md` em cada pasta, e o `README.md` da raiz no lugar do antigo `ARQUIVO.md`.
- Verificado: `tsc --noEmit`; `npm test` com 85 aprovados e as mesmas 12 falhas dos testes herdados do modelo de origem; `classifyEmail` dá administrador só para o e-mail de `ADMIN_EMAIL` e comum para e-mail vazio.
