-- APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

-- Nomes de colunas em português apenas para as tabelas do app.
-- As tabelas de autenticação (user, session, account, verification) permanecem como o Better Auth exige.

alter table profiles rename column user_id to id_usuario;
alter table profiles rename column image_url to url_imagem;
alter table profiles rename column institution to instituicao;
alter table profiles rename column role to tipo;
alter table profiles rename column phone to telefone;
alter table profiles rename column course to curso;
alter table profiles rename column occupation to cargo;
alter table profiles rename column region to regiao;
alter table profiles rename column language to idioma;
alter table profiles rename column notify_email to notificar_email;
alter table profiles rename column notify_push to notificar_push;
alter table profiles rename column alert_frequency to frequencia_alerta;
alter table profiles rename column status to situacao;
alter table profiles rename column linked to vinculado;
alter table profiles rename column member_since to membro_desde;
alter table profiles rename column last_access to ultimo_acesso;

alter table emergency_activations rename column user_id to id_usuario;
alter table emergency_activations rename column actor_name to nome_ator;
alter table emergency_activations rename column level to nivel;
alter table emergency_activations rename column note to observacao;
alter table emergency_activations rename column created_at to criado_em;
