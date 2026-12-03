-- =============================================================
-- 2026-05-26_fix_set_bairro_geom_poly_collection.sql
-- =============================================================
-- ST_MakeValid pode retornar GeometryCollection para polígonos
-- com auto-interseções. ST_CollectionExtract(..., 3) extrai
-- apenas as partes Polygon/MultiPolygon antes do cast estrito.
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
                  ST_CollectionExtract(
                    ST_MakeValid(
                      ST_GeomFromGeoJSON(p_geojson)
                    ),
                    3  -- 3 = Polygon
                  )
                )::geometry(MultiPolygon, 4326),
    enriquecimento_status           = 'completo',
    enriquecimento_ultima_tentativa = now()
  WHERE id = p_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_bairro_geom_poly(integer, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.set_bairro_geom_poly(integer, text) TO service_role;
