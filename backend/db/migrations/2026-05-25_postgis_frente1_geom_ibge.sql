-- =============================================================
-- 2026-05-25_postgis_frente1_geom_ibge.sql
-- =============================================================
-- Frente 1 PostGIS: adiciona coluna geom geography(Point, 4326)
-- e índice GiST nas 5 tabelas IBGE hierárquicas.
-- Backfill a partir de centroid_lat/centroid_lon existentes.
--
-- Cobertura de coords no momento da migration:
--   regioes_ibge:       5/5     (100%)
--   estados_ibge:       27/27   (100%)
--   municipios_ibge:    5571/5571 (100%)
--   distritos_ibge:     10751/10751 (100%)
--   subdistritos_ibge:  36/646  (5%) — restante populado via popular_coords_subdistritos.dart
-- =============================================================

-- -------------------------------------------------------------
-- 1. Adicionar coluna geom nas 5 tabelas
-- -------------------------------------------------------------

ALTER TABLE public.regioes_ibge
  ADD COLUMN IF NOT EXISTS geom geography(Point, 4326);

ALTER TABLE public.estados_ibge
  ADD COLUMN IF NOT EXISTS geom geography(Point, 4326);

ALTER TABLE public.municipios_ibge
  ADD COLUMN IF NOT EXISTS geom geography(Point, 4326);

ALTER TABLE public.distritos_ibge
  ADD COLUMN IF NOT EXISTS geom geography(Point, 4326);

ALTER TABLE public.subdistritos_ibge
  ADD COLUMN IF NOT EXISTS geom geography(Point, 4326);

-- -------------------------------------------------------------
-- 2. Índices GiST
-- -------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_regioes_ibge_geom
  ON public.regioes_ibge USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_estados_ibge_geom
  ON public.estados_ibge USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_municipios_ibge_geom
  ON public.municipios_ibge USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_distritos_ibge_geom
  ON public.distritos_ibge USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_subdistritos_ibge_geom
  ON public.subdistritos_ibge USING GIST (geom);

-- -------------------------------------------------------------
-- 3. Backfill a partir de centroid_lat/centroid_lon
-- -------------------------------------------------------------

UPDATE public.regioes_ibge
SET geom = ST_SetSRID(ST_MakePoint(centroid_lon, centroid_lat), 4326)::geography
WHERE centroid_lat IS NOT NULL
  AND centroid_lon IS NOT NULL
  AND geom IS NULL;

UPDATE public.estados_ibge
SET geom = ST_SetSRID(ST_MakePoint(centroid_lon, centroid_lat), 4326)::geography
WHERE centroid_lat IS NOT NULL
  AND centroid_lon IS NOT NULL
  AND geom IS NULL;

UPDATE public.municipios_ibge
SET geom = ST_SetSRID(ST_MakePoint(centroid_lon, centroid_lat), 4326)::geography
WHERE centroid_lat IS NOT NULL
  AND centroid_lon IS NOT NULL
  AND geom IS NULL;

UPDATE public.distritos_ibge
SET geom = ST_SetSRID(ST_MakePoint(centroid_lon, centroid_lat), 4326)::geography
WHERE centroid_lat IS NOT NULL
  AND centroid_lon IS NOT NULL
  AND geom IS NULL;

UPDATE public.subdistritos_ibge
SET geom = ST_SetSRID(ST_MakePoint(centroid_lon, centroid_lat), 4326)::geography
WHERE centroid_lat IS NOT NULL
  AND centroid_lon IS NOT NULL
  AND geom IS NULL;
