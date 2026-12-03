-- =============================================================
-- 2026-05-22_add_osm_relation_timeout_to_municipios.sql
-- =============================================================
--
-- Adiciona coluna osm_relation_timeout em municipios_ibge.
--
-- Proposito: separar municipios "tentei e deu timeout" (reprocessaveis)
-- de municipios "tentei e nao existe relation no OSM" (irreprocessaveis)
-- ao popular osm_relation_id via Overpass API.
--
-- Espelha o padrao ja usado em bairros_import_timeout (v6 de bairros).
--
-- Idempotente: pode rodar varias vezes sem efeito colateral.
-- =============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name   = 'municipios_ibge'
      AND column_name  = 'osm_relation_timeout'
  ) THEN
    ALTER TABLE public.municipios_ibge
      ADD COLUMN osm_relation_timeout boolean DEFAULT false;

    RAISE NOTICE 'Coluna osm_relation_timeout adicionada em municipios_ibge.';
  ELSE
    RAISE NOTICE 'Coluna osm_relation_timeout ja existe. Nada a fazer.';
  END IF;
END $$;

-- Indice parcial: acelera filtro de pendentes no script
-- (osm_relation_id IS NULL AND osm_relation_timeout = false)
CREATE INDEX IF NOT EXISTS idx_municipios_ibge_osm_pendentes
  ON public.municipios_ibge (id)
  WHERE osm_relation_id IS NULL
    AND (osm_relation_timeout = false OR osm_relation_timeout IS NULL);
