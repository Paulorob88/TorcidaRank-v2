-- =============================================================
-- 2026-05-27_add_bairro_id_to_user_profiles.sql
-- =============================================================
-- Fecha a cadeia de rastreabilidade:
--   user_profiles → bairros → municipios_ibge → estados_ibge
--
-- Sem este FK o bairro_id resolvido pelo upsert_bairro era
-- descartado e o heatmap não conseguia agregar por bairro.
-- =============================================================

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS bairro_id integer REFERENCES public.bairros(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS user_profiles_bairro_id_idx
  ON public.user_profiles(bairro_id);
