-- ============================================================================
-- TorcidaRank - Migracao: adiciona osm_relation_id em municipios_ibge
-- Data: 2026-05-20
-- Objetivo:
--   1) adicionar coluna osm_relation_id (bigint, nullable)
--   2) indexar a coluna (partial index, so para nao-nulos)
--   3) preparar a base para v7 do pipeline de import de bairros
-- ============================================================================

ALTER TABLE public.municipios_ibge
    ADD COLUMN IF NOT EXISTS osm_relation_id BIGINT;

CREATE INDEX IF NOT EXISTS idx_municipios_osm_relation
    ON public.municipios_ibge(osm_relation_id)
    WHERE osm_relation_id IS NOT NULL;

COMMENT ON COLUMN public.municipios_ibge.osm_relation_id IS
'OSM relation ID do poligono administrativo do municipio (admin_level=8).
Populado via tag IBGE:GEOCODIGO. Usado para queries Overpass inequivocas
(area(3600000000 + osm_relation_id)).';
