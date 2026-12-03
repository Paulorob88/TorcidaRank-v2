-- =============================================================
-- 2026-05-25_postgis_frente2_geom_poly_municipios.sql
-- =============================================================
-- Frente 2 PostGIS: adiciona geom_poly (MultiPolygon) em
-- municipios_ibge e RPC auxiliar usada pelo script Dart.
-- =============================================================

-- -------------------------------------------------------------
-- 1. Colunas
-- -------------------------------------------------------------

ALTER TABLE public.municipios_ibge
  ADD COLUMN IF NOT EXISTS geom_poly          geometry(MultiPolygon, 4326),
  ADD COLUMN IF NOT EXISTS geom_poly_importado_em timestamptz,
  ADD COLUMN IF NOT EXISTS geom_poly_timeout  boolean NOT NULL DEFAULT false;

-- -------------------------------------------------------------
-- 2. Índice GiST
-- -------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_municipios_ibge_geom_poly
  ON public.municipios_ibge USING GIST (geom_poly);

-- Índice para fila de reprocessamento de timeouts
CREATE INDEX IF NOT EXISTS idx_municipios_ibge_geom_poly_timeout
  ON public.municipios_ibge (id)
  WHERE geom_poly_timeout = true;

-- -------------------------------------------------------------
-- 3. RPC: grava geom_poly a partir de GeoJSON text
--    Chamada pelo script popular_osm_poligonos.dart via service_role
-- -------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_municipio_geom_poly(
  p_id      integer,
  p_geojson text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE municipios_ibge
  SET
    geom_poly = ST_Multi(
                  ST_MakeValid(
                    ST_GeomFromGeoJSON(p_geojson)
                  )
                )::geometry(MultiPolygon, 4326),
    geom_poly_importado_em = now(),
    geom_poly_timeout      = false
  WHERE id = p_id;
END;
$$;

-- Apenas service_role pode chamar (scripts standalone)
REVOKE EXECUTE ON FUNCTION public.set_municipio_geom_poly(integer, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.set_municipio_geom_poly(integer, text) TO service_role;
