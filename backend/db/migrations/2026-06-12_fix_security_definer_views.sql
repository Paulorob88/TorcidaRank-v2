-- Migration: 2026-06-12_fix_security_definer_views.sql
-- Resolve os 2 ERROR "Security Definer View" do Supabase Security Advisor
-- (ver TODO.md "Segurança — Pré-launch"):
--   - public.stats_demographics
--   - public.v_usuario_plano_ativo
-- Idempotente: pode ser re-executada sem efeito colateral.

-- ============================================================
-- 1. stats_demographics
-- ============================================================
-- security_invoker=false é INTENCIONAL (ver migration
-- 2026-06-01_create_stats_demographics_view.sql): a view expõe só colunas
-- não-identificáveis (sexo, data_nascimento, time_id, origem) para leitura
-- pública agregada, contornando de propósito a RLS de user_profiles
-- (auth.uid() = user_id).
--
-- Porém o GRANT padrão do Supabase (ALTER DEFAULT PRIVILEGES) concedeu
-- também INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER a anon/authenticated
-- nesta view. Como é uma view "simples" (1 tabela, sem agregação/DISTINCT/JOIN),
-- o Postgres a torna automaticamente "updatable" — ou seja, anon/authenticated
-- poderiam escrever em user_profiles através da view, contornando a RLS (o
-- owner da view tem BYPASSRLS). Revoga essas permissões, deixando só SELECT
-- (única operação pretendida pela migration original).
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.stats_demographics
  FROM anon, authenticated;

-- ============================================================
-- 2. v_usuario_plano_ativo
-- ============================================================
-- View criada fora do repo (sem migration original), com security_invoker=false
-- (padrão). Isso contorna a RLS de "assinaturas"
-- (policy usuario_ve_propria_assinatura: auth.uid() = usuario_id) e expõe
-- plano/status de TODOS os usuários a anon/authenticated.
--
-- Recria com security_invoker=true: a RLS de "assinaturas"/"planos" volta a
-- valer normalmente — cada usuário autenticado só vê sua própria linha
-- (auth.uid() = usuario_id), que é o comportamento esperado para "plano ativo
-- do usuário atual". View ainda não é consumida pelo frontend (RN-002,
-- fundação para monetização futura — nada implementado no MVP).
CREATE OR REPLACE VIEW public.v_usuario_plano_ativo
  WITH (security_invoker = true)
AS
SELECT DISTINCT ON (a.usuario_id)
  a.usuario_id,
  p.slug AS plano_slug,
  p.nome AS plano_nome,
  a.status,
  a.inicio_em,
  a.expira_em,
  (p.slug <> 'free'
    AND a.status = 'ativa'
    AND (a.expira_em IS NULL OR a.expira_em > now())) AS is_premium
FROM assinaturas a
JOIN planos p ON p.id = a.plano_id
ORDER BY a.usuario_id, a.inicio_em DESC;

-- anon nunca tem auth.uid() (sempre NULL) — nunca veria linhas via RLS, mas
-- revoga o acesso por princípio de menor privilégio.
REVOKE ALL ON public.v_usuario_plano_ativo FROM anon;
GRANT SELECT ON public.v_usuario_plano_ativo TO authenticated;

-- O CREATE OR REPLACE VIEW acima reaplica os grants padrão do Supabase
-- (ALTER DEFAULT PRIVILEGES), dando a "authenticated"
-- INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER além de SELECT. A view
-- (DISTINCT ON + JOIN) não é "updatable", mas por menor privilégio
-- mantemos só SELECT.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.v_usuario_plano_ativo
  FROM authenticated;
