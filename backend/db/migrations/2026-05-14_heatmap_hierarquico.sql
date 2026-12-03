-- =============================================================
-- Migration: heatmap hierárquico por viewport
-- Arquivo:   2026-05-14_heatmap_hierarquico.sql
-- =============================================================
--
-- A função heatmap_por_viewport(p_zoom, p_min_lon, p_min_lat,
-- p_max_lon, p_max_lat) retorna um GeoJSON FeatureCollection
-- agregado pelo nível geográfico apropriado para o zoom atual:
--
--   zoom <  6   → estado
--   zoom <  8   → municipio
--   zoom < 12   → distrito
--   zoom ≥ 12   → bairro
--
-- O nível 'regiao' permanece no código da função para uso futuro
-- (ranking nacional, filtros agregados), mas NÃO é acessível pela
-- grade de zoom atual.
--
-- Centroides nos níveis estado/municipio são PONDERADOS pelos
-- filhos populados de torcedores (não centro geográfico IBGE):
--
--   estado    → ponderado pelos municípios populados
--   municipio → ponderado pelos distritos populados
--
-- Distrito e bairro usam centroid_lat/lon IBGE direto (folhas).
--
-- Importante: partimos das tabelas IBGE (regioes_ibge, etc.) e
-- NÃO das fan_count_*, para evitar duplicação por time_id.
-- Cada linha em fan_count_* representa (entidade, time), então
-- somar direto multiplicaria o resultado pela quantidade de
-- times distintos.
-- =============================================================

CREATE OR REPLACE FUNCTION public.heatmap_por_viewport(
    p_zoom    double precision,
    p_min_lon double precision DEFAULT -180,
    p_min_lat double precision DEFAULT -90,
    p_max_lon double precision DEFAULT  180,
    p_max_lat double precision DEFAULT  90
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_nivel    TEXT;
    v_features JSONB;
BEGIN
    -- Faixas de zoom -> nivel geografico
    -- Nivel 'regiao' eh agregacao logica, NAO eh exibido no mapa.
    IF      p_zoom < 6  THEN v_nivel := 'estado';
    ELSIF   p_zoom < 8  THEN v_nivel := 'municipio';
    ELSIF   p_zoom < 12 THEN v_nivel := 'distrito';
    ELSE                     v_nivel := 'bairro';
    END IF;

    IF v_nivel = 'regiao' THEN
        -- Mantido para uso futuro (ranking nacional, filtros agregados).
        -- Nao acessivel via heatmap_por_viewport com a grade atual.
        WITH totais_estado AS (
            SELECT estado_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_estado
            GROUP BY estado_ibge_id
            HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT
                r.id,
                r.nome,
                SUM(e.centroid_lon * te.total) / SUM(te.total) AS lng_p,
                SUM(e.centroid_lat * te.total) / SUM(te.total) AS lat_p,
                SUM(te.total)                                    AS total
            FROM public.regioes_ibge r
            JOIN public.estados_ibge e ON e.regiao_id_ibge = r.id_ibge
            JOIN totais_estado       te ON te.estado_ibge_id = e.id
            GROUP BY r.id, r.nome
            HAVING SUM(te.total) > 0
        ),
        agg_viewport AS (
            SELECT * FROM agg
            WHERE lat_p BETWEEN p_min_lat AND p_max_lat
              AND lng_p BETWEEN p_min_lon AND p_max_lon
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'type', 'Feature',
            'geometry', jsonb_build_object(
                'type', 'Point',
                'coordinates', jsonb_build_array(a.lng_p, a.lat_p)
            ),
            'properties', jsonb_build_object(
                'nivel', 'regiao',
                'id',    a.id,
                'nome',  a.nome,
                'total', a.total
            )
        )), '[]'::jsonb)
        INTO v_features
        FROM agg_viewport a;

    ELSIF v_nivel = 'estado' THEN
        WITH totais_mun AS (
            SELECT municipio_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_municipio
            GROUP BY municipio_ibge_id
            HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT
                e.id,
                e.nome,
                e.sigla,
                SUM(m.centroid_lon * tm.total) / SUM(tm.total) AS lng_p,
                SUM(m.centroid_lat * tm.total) / SUM(tm.total) AS lat_p,
                SUM(tm.total)                                    AS total
            FROM public.estados_ibge    e
            JOIN public.municipios_ibge m  ON m.estado_id_ibge = e.id_ibge
            JOIN totais_mun             tm ON tm.municipio_ibge_id = m.id
            GROUP BY e.id, e.nome, e.sigla
            HAVING SUM(tm.total) > 0
        ),
        agg_viewport AS (
            SELECT * FROM agg
            WHERE lat_p BETWEEN p_min_lat AND p_max_lat
              AND lng_p BETWEEN p_min_lon AND p_max_lon
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'type', 'Feature',
            'geometry', jsonb_build_object(
                'type', 'Point',
                'coordinates', jsonb_build_array(a.lng_p, a.lat_p)
            ),
            'properties', jsonb_build_object(
                'nivel', 'estado',
                'id',    a.id,
                'nome',  a.nome,
                'sigla', a.sigla,
                'total', a.total
            )
        )), '[]'::jsonb)
        INTO v_features
        FROM agg_viewport a;

    ELSIF v_nivel = 'municipio' THEN
        WITH totais_dist AS (
            SELECT distrito_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_distrito
            GROUP BY distrito_ibge_id
            HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT
                m.id,
                m.nome,
                SUM(d.centroid_lon * td.total) / SUM(td.total) AS lng_p,
                SUM(d.centroid_lat * td.total) / SUM(td.total) AS lat_p,
                SUM(td.total)                                   AS total
            FROM public.municipios_ibge m
            JOIN public.distritos_ibge  d  ON d.municipio_id_ibge = m.id_ibge
            JOIN totais_dist            td ON td.distrito_ibge_id = d.id
            GROUP BY m.id, m.nome
            HAVING SUM(td.total) > 0
        ),
        agg_viewport AS (
            SELECT * FROM agg
            WHERE lat_p BETWEEN p_min_lat AND p_max_lat
              AND lng_p BETWEEN p_min_lon AND p_max_lon
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'type', 'Feature',
            'geometry', jsonb_build_object(
                'type', 'Point',
                'coordinates', jsonb_build_array(a.lng_p, a.lat_p)
            ),
            'properties', jsonb_build_object(
                'nivel', 'municipio',
                'id',    a.id,
                'nome',  a.nome,
                'total', a.total
            )
        )), '[]'::jsonb)
        INTO v_features
        FROM agg_viewport a;

    ELSIF v_nivel = 'distrito' THEN
        WITH agg AS (
            SELECT d.id, d.nome, d.centroid_lat, d.centroid_lon,
                   SUM(fcd.total_torcedores) AS total
            FROM public.fan_count_distrito fcd
            JOIN public.distritos_ibge d ON d.id = fcd.distrito_ibge_id
            WHERE d.centroid_lat BETWEEN p_min_lat AND p_max_lat
              AND d.centroid_lon BETWEEN p_min_lon AND p_max_lon
            GROUP BY d.id, d.nome, d.centroid_lat, d.centroid_lon
            HAVING SUM(fcd.total_torcedores) > 0
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'type', 'Feature',
            'geometry', jsonb_build_object(
                'type', 'Point',
                'coordinates', jsonb_build_array(a.centroid_lon, a.centroid_lat)
            ),
            'properties', jsonb_build_object(
                'nivel', 'distrito',
                'id',    a.id,
                'nome',  a.nome,
                'total', a.total
            )
        )), '[]'::jsonb)
        INTO v_features
        FROM agg a;

    ELSE -- bairro
        WITH agg AS (
            SELECT b.id, b.nome, b.centroid_lat, b.centroid_lon,
                   SUM(fcb.total_torcedores) AS total
            FROM public.fan_count_bairro fcb
            JOIN public.bairros b ON b.id = fcb.bairro_id
            WHERE b.centroid_lat BETWEEN p_min_lat AND p_max_lat
              AND b.centroid_lon BETWEEN p_min_lon AND p_max_lon
            GROUP BY b.id, b.nome, b.centroid_lat, b.centroid_lon
            HAVING SUM(fcb.total_torcedores) > 0
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'type', 'Feature',
            'geometry', jsonb_build_object(
                'type', 'Point',
                'coordinates', jsonb_build_array(a.centroid_lon, a.centroid_lat)
            ),
            'properties', jsonb_build_object(
                'nivel', 'bairro',
                'id',    a.id,
                'nome',  a.nome,
                'total', a.total
            )
        )), '[]'::jsonb)
        INTO v_features
        FROM agg a;
    END IF;

    RETURN jsonb_build_object(
        'type',     'FeatureCollection',
        'nivel',    v_nivel,
        'features', v_features
    );
END;
$function$;
