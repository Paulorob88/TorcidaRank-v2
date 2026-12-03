-- =============================================================
-- 2026-05-25_postgis_set_bairro_geom_poly_rpc.sql
-- =============================================================
-- RPC auxiliar usada pelo script popular_osm_poligonos_bairros.dart
-- para gravar geom_poly a partir de GeoJSON text.
-- =============================================================

CREATE OR REPLACE FUNCTION public.set_bairro_geom_poly(
  p_id      integer,
  p_geojson text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE bairros
  SET
    geom_poly = ST_Multi(
                  ST_MakeValid(
                    ST_GeomFromGeoJSON(p_geojson)
                  )
                )::geometry(MultiPolygon, 4326),
    enriquecimento_status           = 'completo',
    enriquecimento_ultima_tentativa = now()
  WHERE id = p_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_bairro_geom_poly(integer, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.set_bairro_geom_poly(integer, text) TO service_role;
