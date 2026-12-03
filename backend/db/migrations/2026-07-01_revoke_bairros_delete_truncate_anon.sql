-- =============================================================
-- 2026-07-01_revoke_bairros_delete_truncate_anon.sql
-- =============================================================
-- Revoga privilégios desnecessários em bairros para clientes não
-- privilegiados (anon/authenticated).
--
-- Contexto: a migration 2026-05-26_revoke_bairros_insert_anon.sql
-- revogou INSERT/UPDATE mas deixou abertos:
--
--   DELETE     — mitigado por RLS (sem policy de DELETE, o Postgres
--                nega por padrão). Revogado como defesa em profundidade:
--                se uma policy de DELETE for adicionada por engano,
--                qualquer autenticado poderia deletar linhas arbitrárias.
--
--   TRUNCATE   — NÃO é afetado por RLS. Com o grant aberto, qualquer
--                anon pode apagar toda a tabela em uma chamada.
--                Risco real que motiva esta migration.
--
--   REFERENCES — permite criar FK apontando para bairros; desnecessário
--                para clientes externos.
--
--   TRIGGER    — permite criar triggers na tabela; não deve estar aberto
--                para anon/authenticated.
--
-- A criação e alteração de bairros é responsabilidade exclusiva da
-- Edge Function upsert_bairro (ADR-003), via client service_role.
-- SELECT permanece aberto (app lê bairros via RLS).
-- =============================================================

REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.bairros FROM anon;
REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.bairros FROM authenticated;

-- service_role mantém acesso total (scripts de importação e Edge Functions)
GRANT DELETE, TRUNCATE ON public.bairros TO service_role;
