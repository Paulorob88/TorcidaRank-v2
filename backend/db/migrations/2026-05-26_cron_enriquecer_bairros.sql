-- =============================================================
-- 2026-05-26_cron_enriquecer_bairros.sql
-- =============================================================
-- Agenda a Edge Function enriquecer_bairros_pendentes via
-- pg_cron + pg_net para processar os bairros em coords_ok
-- em background, sem intervenção manual por estado.
--
-- Pré-requisitos:
--   1. Edge Function deployada (supabase/functions/enriquecer_bairros_pendentes)
--   2. CRON_SECRET definido no painel da Edge Function (env vars)
--   3. Executar ANTES deste script:
--        ALTER DATABASE postgres SET app.cron_secret = '<mesmo valor do CRON_SECRET>';
--      (não commitar a chave no repositório)
-- =============================================================

-- Garante extensões necessárias
CREATE EXTENSION IF NOT EXISTS pg_cron  WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net   WITH SCHEMA extensions;

-- Remove agendamento anterior se existir (idempotente)
SELECT cron.unschedule('enriquecer-bairros-pendentes')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'enriquecer-bairros-pendentes'
);

-- Agenda a cada 3 minutos
-- Cada invocação processa 50 bairros (~110s máximo respeitando ToS Nominatim).
SELECT cron.schedule(
  'enriquecer-bairros-pendentes',
  '*/3 * * * *',
  $$
  SELECT net.http_post(
    url     := 'https://vdxujzpdgmwbkfwlsnss.supabase.co/functions/v1/enriquecer_bairros_pendentes',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'x-cron-secret', current_setting('app.cron_secret', true)
    ),
    body    := '{"source":"pg_cron"}'::jsonb
  ) AS request_id;
  $$
);
