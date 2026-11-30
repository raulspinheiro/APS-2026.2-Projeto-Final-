# F-PluvIA Metropolitan · interface web — v4

Mudanças em relação ao `v3_fpluvia-metropolitan_Web.zip`.

## Como aplicar

1. Substitua o conteúdo da pasta `src/` do projeto pelo conteúdo de `src/` deste pacote (21 arquivos mudaram ou são novos; os demais são iguais ao v3).
2. Copie `public/media/vistas_explodidas/` e `public/media/estudo_de_caso/` para a pasta `public/media/` do projeto, ao lado de `rmf_satelite.webp`.
3. Rode o app. O `routeTree.gen.ts` já inclui as rotas novas e é regerado pelo TanStack Router no modo de desenvolvimento.
4. Testes novos: `node --test src/lib/central-alertas.test.ts src/lib/canal-alertas.test.ts`.

## 1. Sistema de alertas com o padrão Observer (GoF)

| Papel | Servidor | Navegador |
| :--- | :--- | :--- |
| Subject | `CentralDeAlertas` (`lib/central-alertas.ts`) | `CanalDeAlertas` (`lib/canal-alertas.ts`) |
| Quem publica | `criarAlerta`, `atualizarAlerta`, `excluirAlerta` (`lib/fpluvia-api.ts`) | tela Alertas (cada ação) e sino (marcar como lido) |
| Observers | avisos aos usuários (sino) e auditoria (Logs de Alertas), nessa ordem | contadores do topo, lista do sino, lista de alertas e painel do Início |

- As funções de servidor não chamam mais a criação de avisos e o log em linha: publicam a mudança na central, que avisa os observadores na ordem de inscrição. O comportamento é o mesmo do v3: avisos só ao emitir, mesmo texto no log e erro interrompendo a cadeia.
- No navegador, o sino e as listas se atualizam na hora em que um alerta muda, em vez de esperar a consulta de 1 minuto, e também nas outras abas abertas (BroadcastChannel).
- Arquivos: `lib/central-alertas.ts` e `.test.ts`, `lib/canal-alertas.ts` e `.test.ts` (novos); `lib/fpluvia-api.ts`, `components/sino.tsx`, `components/shell.tsx`, `components/alertas-view.tsx` e `components/inicio-view.tsx` (alterados).

## 2. Sala de operação P2P no Mapa de Alertas

- Operadores, pesquisadores e administradores veem o que cada colega está olhando (janela, método, horizonte, previsto/observado e município), com a latência do canal direto, e podem clicar em "Seguir". O perfil comum não entra.
- `routes/api/rtc.ts` (novo): servidor de sinalização em memória. Confere a sessão, o perfil e se o id do par pertence ao usuário. O contador de sinais começa no relógio, e os sinais expiram em 60 s.
- `lib/multiplayer/use-sala-operacao.ts` (novo): hook com um id por aba, validação com zod, envio pelo canal confiável com reenvio a cada 5 s e aviso de saída no `pagehide`.
- `components/sala-operacao.tsx` (novo) e `components/mapa-view.tsx` (painel acima dos protocolos).
- `lib/multiplayer/p2p.ts`: opção `authHeaders`, para o preview ao vivo, em que a sessão vai por token, e comentários corrigidos (citavam arquivos que não existem).
- Limite: a versão em memória serve para um único processo. Com várias instâncias, salas e sinais precisam ir para o Postgres. Não há TURN configurado.

## 3. Protocolos de emergência

- `activateEmergency` (`lib/profile-api.ts`) passa a aceitar só administrador e Operador - Defesa Civil (`podeOperarAlertas`), como as demais ações de alerta. O botão só aparece para esses perfis (`components/mapa-view.tsx`).
- A trava de 60 s continua igual. Para voltar ao comportamento do v3, basta remover as duas linhas do `podeOperarAlertas` em `activateEmergency` e a condição `pode` em `Protocolos`.

## 4. Páginas novas, abertas a todos os perfis, com link no menu lateral

- **Vistas Explodidas** (`/vistas-explodidas`): as 9 imagens de `docs/vistas_explodidas/` do repositório oficial, com o README de lá adaptado (convenção de cores, ordem de leitura e notas). Cada imagem tem "Ampliar" e link para o PNG original no GitHub.
- **F-PluvIA-VQ, outros Modelos e (F1 Score) RMF** (`/f-pluvia-vq`): o tópico "Estudo de Caso do Modelo F-PluvIA-VQ sobre os 19 Municípios da Região Metropolitana de Fortaleza (F1 Score)" do README raiz adaptado. Traz o cálculo do F1 municipal e os limiares, a taxa base por nível, a figura, a tabela de F1 de 2025 e 2026 e a leitura dos resultados, com as fontes.
- Arquivos: `routes/vistas-explodidas.tsx`, `routes/f-pluvia-vq.tsx`, `components/vistas-explodidas-view.tsx`, `components/f-pluvia-vq-view.tsx` e `components/figura-ampliavel.tsx` (novos); `components/shell.tsx` (menu) e `routeTree.gen.ts`.
- Imagens: cópias em WebP com até 2.000 px de largura (cerca de 1,3 MB no total) em `public/media/`.

## Verificação

- Testes do Observer: 10 de 10 passando (`node --test`).
- Tipos: os arquivos novos e alterados passam no `tsc` (strict). Os pacotes que não vêm no zip foram substituídos por declarações vazias.
- As duas páginas novas e o painel da sala foram renderizados em HTML (react-dom/server) sem erro.
- O app em si não foi executado, porque o zip do v3 não traz `package.json`, `public/` nem a configuração do Vite.
