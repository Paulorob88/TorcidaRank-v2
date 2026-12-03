-- =============================================================
-- 2026-05-28_cron_popular_geom_poly.sql
-- =============================================================
-- Agenda a Edge Function popular_geom_poly_bairros via
-- pg_cron + pg_net para processar bairros em osm_ok (Etapa 3).
--
-- Cada invocação busca até 50 ways + 10 relations no Overpass,
-- grava geom_poly via set_bairro_geom_poly RPC e marca completo.
--
-- Pré-requisitos:
--   1. Edge Function deployada (supabase/functions/popular_geom_poly_bairros)
--   2. CRON_SECRET definido no painel da Edge Function (mesmo valor de
--      enriquecer_bairros_pendentes — reutiliza o segredo existente)
--   3. app.cron_secret já configurado no banco (ver 2026-05-26_cron_enriquecer_bairros.sql)
-- =============================================================

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net  WITH SCHEMA extensions;

-- Idempotente
SELECT cron.unschedule('popular-geom-poly-bairros')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'popular-geom-poly-bairros'
);

-- Agenda a cada 3 minutos (mesmo ritmo da Etapa 2)
SELECT cron.schedule(
  'popular-geom-poly-bairros',
  '*/3 * * * *',
  $$
  SELECT net.http_post(
    url     := 'https://vdxujzpdgmwbkfwlsnss.supabase.co/functions/v1/popular_geom_poly_bairros',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'x-cron-secret', current_setting('app.cron_secret', true)
    ),
    body    := '{"source":"pg_cron"}'::jsonb
  ) AS request_id;
  $$
);
