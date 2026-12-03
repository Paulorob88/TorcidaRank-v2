-- Migration: 2026-05-22_rls_quick_wins.sql
-- Habilita RLS nas tabelas de referência IBGE.
-- spatial_ref_sys pertence à extensão PostGIS (owner: supabase_admin)
-- e não pode ser alterada via migration de usuário — protegida por design.
-- Policy DELETE de usuarios fica para a frente LGPD funcional (não basta
-- permitir DELETE, precisa coordenar FKs e anonimização).
-- Idempotente: pode ser re-executada sem efeito colateral.

-- ============================================================
-- Habilita RLS nas tabelas IBGE de referência
-- (policies SELECT já existiam em pg_policies mas eram
--  código morto enquanto RLS estava desligado)
-- ============================================================
ALTER TABLE public.estados_ibge      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regioes_ibge      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.distritos_ibge    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subdistritos_ibge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.municipios_ibge   ENABLE ROW LEVEL SECURITY;

