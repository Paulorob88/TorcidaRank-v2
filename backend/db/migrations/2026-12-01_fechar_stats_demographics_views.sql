-- =============================================================
-- 2026-12-01_fechar_stats_demographics_views.sql
-- =============================================================
-- Fase C da correção dos erros "Security Definer View" do
-- Security Advisor (lint 0010_security_definer_view).
--
-- Contexto: public.stats_demographics e public.stats_demographics_full
-- tinham security_invoker=false e GRANT para anon/authenticated
-- (stats_demographics_full com TODOS os privilégios). Por rodarem
-- com as permissões do dono, ignoravam a RLS de user_profiles e
-- expunham 1 linha por usuário com sexo, data_nascimento, time_id
-- e bairro_id para qualquer cliente sem login (risco LGPD).
--
-- Correção:
--   - security_invoker = true: a view passa a respeitar as
--     permissões e a RLS de quem consulta;
--   - REVOKE ALL de anon/authenticated: nenhum cliente externo lê
--     mais as views. postgres/service_role mantêm acesso.
--
-- Substituto: RPC public.stats_contagem (Fase A,
-- 2026-12-01_stats_contagem_rpc.sql), que devolve só contagens
-- agregadas — nunca dado individual.
--
-- Dependências verificadas em 2026-12-01: nenhuma função ou view
-- do banco usa estas views (pg_depend + prosrc + pg_views).
--
-- Impacto aceito (app Flutter congelado, decisão de produto
-- 2026-12-01): stats_service.dart e ranking_service.dart deixam de
-- conseguir ler as views — gráficos de sexo/idade e filtro por sexo
-- no app param de funcionar. Ver V1_LIMITATIONS.md.
--
-- Idempotente: ALTER VIEW ... SET e REVOKE podem ser reaplicados.
-- =============================================================

ALTER VIEW public.stats_demographics      SET (security_invoker = true);
ALTER VIEW public.stats_demographics_full SET (security_invoker = true);

REVOKE ALL ON public.stats_demographics, public.stats_demographics_full
  FROM anon, authenticated;
