-- =============================================================
-- 2026-05-27_add_find_bairro_by_coords_rpc.sql
-- =============================================================
-- Resolve bairro_id por coordenada em dois passos:
--   1. Point-in-polygon: ponto dentro de geom_poly existente
--   2. Centroide mais próximo dentro de p_max_dist_metros (default 1km)
--
-- Chamada pelo upsert_bairro ANTES do fallback por nome,
-- evitando criação de bairros fantasma (ex: "Vila Carbone"
-- sendo criado separado do "Limão" ao qual geograficamente pertence).
-- =============================================================

CREATE OR REPLACE FUNCTION public.find_bairro_by_coords(
  p_lat             float8,
  p_lon             float8,
  p_municipio_id    integer,
  p_max_dist_metros float8 DEFAULT 1000
)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bairro_id integer;
  v_ponto     geography;
BEGIN
  v_ponto := ST_MakePoint(p_lon, p_lat)::geography;

  -- 1. Point-in-polygon (match exato — usa geom_poly quando disponível)
  SELECT id INTO v_bairro_id
  FROM bairros
  WHERE municipio_id = p_municipio_id
    AND geom_poly IS NOT NULL
    AND ST_Within(v_ponto::geometry, geom_poly::geometry)
  ORDER BY id
  LIMIT 1;

  IF v_bairro_id IS NOT NULL THEN
    RETURN v_bairro_id;
  END IF;

  -- 2. Centroide mais próximo dentro do raio (bairros sem polígono ainda)
  SELECT id INTO v_bairro_id
  FROM bairros
  WHERE municipio_id = p_municipio_id
    AND geom IS NOT NULL
    AND ST_DWithin(geom::geography, v_ponto, p_max_dist_metros)
  ORDER BY ST_Distance(geom::geography, v_ponto), id
  LIMIT 1;

  RETURN v_bairro_id;  -- NULL se nada encontrado no raio
END;
$$;

REVOKE EXECUTE ON FUNCTION public.find_bairro_by_coords(float8, float8, integer, float8) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.find_bairro_by_coords(float8, float8, integer, float8) TO service_role;
