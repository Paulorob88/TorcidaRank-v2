-- =============================================================
-- 2026-05-26_revoke_bairros_insert_anon.sql
-- =============================================================
-- Revoga INSERT e UPDATE diretos em bairros para clientes não
-- privilegiados. A Edge Function upsert_bairro (ADR-003) assume
-- essa responsabilidade usando service_role internamente.
--
-- Pré-requisito: Edge Function upsert_bairro deployada e validada.
-- =============================================================

-- Revoga INSERT — novos bairros devem passar pela Edge Function
REVOKE INSERT ON public.bairros FROM anon;
REVOKE INSERT ON public.bairros FROM authenticated;

-- Revoga UPDATE — atualização de coords também é responsabilidade da EF
REVOKE UPDATE ON public.bairros FROM anon;
REVOKE UPDATE ON public.bairros FROM authenticated;

-- Garante que service_role mantém acesso total (scripts de importação)
GRANT INSERT, UPDATE, DELETE ON public.bairros TO service_role;

-- SELECT permanece aberto (necessário para o app ler bairros)
-- GRANT SELECT ON public.bairros TO anon, authenticated; -- já existe via RLS
