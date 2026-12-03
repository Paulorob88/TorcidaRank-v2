-- ══════════════════════════════════════════════════════════════
-- VIEW: stats_demographics
-- Data: 2026-06-01
--
-- user_profiles tem RLS USING (auth.uid() = user_id).
-- security_invoker=false executa a view com o owner (postgres,
-- BYPASSRLS), ignorando a RLS da tabela base para leitura.
--
-- Campos expostos (não-identificáveis):
--   sexo, data_nascimento, time_id, origem
--
-- Campos excluídos intencionalmente:
--   id, user_id, cep, city, state, neighborhood, latitude,
--   longitude, phone, phone_verified_at, device_fingerprint,
--   verification_level, bairro_id, geocode_source, updated_at,
--   neighborhood_lat, neighborhood_lng
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE VIEW public.stats_demographics
  WITH (security_invoker = false)
AS
SELECT
  sexo,
  data_nascimento,
  time_id,
  origem
FROM public.user_profiles;

GRANT SELECT ON public.stats_demographics TO anon, authenticated;
