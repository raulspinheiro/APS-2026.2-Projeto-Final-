# migrations

Esquema e dados do banco PostgreSQL, em SQL. O `scripts/migrate.mjs` aplica os arquivos em ordem de nome e registra cada um, então nenhum roda duas vezes. Roda sozinho no `npm run build` (Postgres) e ao iniciar o `npm run dev` (PGlite).

| Arquivo | O que faz |
| --- | --- |
| `0001_auth.sql` | Tabelas do Better Auth: `user`, `session`, `account`, `verification` |
| `0002_profiles.sql` | Tabelas `profiles` (papel, situação, preferências) e `emergency_activations` (protocolo de emergência) |
| `0003_one_email.sql` | Um perfil por e-mail |
| `0004_colunas_pt.sql` | Colunas em português |
| `0005_dominio_fpluvia.sql` | Domínio do F-PluvIA: `municipio`, `dataset`, `janela`, `metodo`, `previsao_municipio`, `metrica`, `regra_limiar`, `alerta`, `notificacao` |
| `0006_dados_referencia.sql` | Dados de referência: 19 municípios, 4 conjuntos de teste, 6 métodos, as métricas e a regra de limiar do artigo |
| `0007_perfil_municipio.sql` | Município acompanhado no perfil |
| `0008_previsoes_destaques.sql` | Previsões por município nas 32 janelas em destaque do teste cego de 2026 |
| `0009_operador_e_log_alertas.sql` | Papel operador e a tabela de auditoria `alerta_log` |
| `0009_previsoes_fpluvia_vq.sql` | Método F-PluvIA-VQ e as 2.432 previsões dele nas mesmas 32 janelas |
| `auth/0001_auth.sql` | Esquema opcional herdado do modelo de origem; não é aplicado, porque a leitura não desce em subpastas |

Total: 16 tabelas em 3 módulos (resultados do F-PluvIA, operação de alertas, usuários e acesso).
