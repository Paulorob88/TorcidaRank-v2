-- Remove RLS policy órfã em public.bairros.
--
-- A migration 2026-05-26_revoke_bairros_insert_anon.sql revogou o GRANT
-- de INSERT/UPDATE de anon/authenticated na tabela bairros (criação de
-- bairros passou a ser responsabilidade exclusiva da Edge Function
-- upsert_bairro, via service_role), mas não removeu a RLS policy
-- "bairros_insert" (cmd=INSERT, roles={anon,authenticated}, with_check=true)
-- criada antes dessa revogação.
--
-- Hoje essa policy é inofensiva — sem o GRANT base, ela não tem efeito.
-- Mas é uma policy permissiva (with_check=true aceita qualquer linha)
-- esquecida no banco: se o GRANT de INSERT for restaurado por engano em
-- uma migration futura, a tabela volta a ficar 100% aberta para
-- INSERT por anon/authenticated sem nenhuma validação.
--
-- Fix: remover a policy órfã. Não afeta nada em produção, já que o
-- caminho real de criação de bairros (Edge Function upsert_bairro)
-- usa client service_role, que ignora RLS.

DROP POLICY IF EXISTS bairros_insert ON public.bairros;
