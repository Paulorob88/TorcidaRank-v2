-- ══════════════════════════════════════════════════════════════
-- Migration: adicionar p_estado_uf à RPC heatmap_por_viewport
--
-- ESTRATÉGIA:
-- Filtro por UF aplicado apenas no nível 'municipio' (zoom < 8),
-- onde o Brasil inteiro fica visível. Nos níveis 'distrito' e
-- 'bairro' o bbox do viewport já restringe ao estado navegado.
--
-- MUDANÇAS (marcadas com -- NOVO):
--   1. Parâmetro p_estado_uf TEXT DEFAULT NULL na assinatura
--   2. Variável v_estado_id_ibge BIGINT no DECLARE
--   3. Lookup UF → id_ibge uma única vez no BEGIN
--   4. Cláusula AND no WHERE do nível 'municipio'
--   5. DROP do overload anterior (6 params, sem p_estado_uf)
--
-- RETROCOMPATÍVEL: todos os parâmetros novos têm DEFAULT NULL.
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.heatmap_por_viewport(
    p_zoom       double precision,
    p_min_lon    double precision DEFAULT -180,
    p_min_lat    double precision DEFAULT  -90,
    p_max_lon    double precision DEFAULT  180,
    p_max_lat    double precision DEFAULT   90,
    p_time_id    int              DEFAULT NULL,
    p_estado_uf  text             DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_nivel          TEXT;
    v_features       JSONB;
    v_totais         INTEGER[];
    v_total_glob     BIGINT;
    v_max_vis        INTEGER;
    v_p50            INTEGER;
    v_p90            INTEGER;
    v_estado_id_ibge BIGINT;   -- NOVO: id_ibge do estado filtrado (NULL = todos)
BEGIN
    -- Grade de zoom:
    -- zoom <  8  → municipio
    -- zoom < 12  → distrito
    -- zoom ≥ 12  → bairro
    IF      p_zoom < 8  THEN v_nivel := 'municipio';
    ELSIF   p_zoom < 12 THEN v_nivel := 'distrito';
    ELSE                     v_nivel := 'bairro';
    END IF;

    -- NOVO: resolver UF → id_ibge uma única vez
    -- Quando p_estado_uf IS NULL, v_estado_id_ibge permanece NULL → sem filtro
    IF p_estado_uf IS NOT NULL THEN
        SELECT id_ibge INTO v_estado_id_ibge
        FROM public.estados_ibge
        WHERE sigla = p_estado_uf
        LIMIT 1;
    END IF;

    -- Total global (filtrado por time; não filtrado por estado)
    SELECT COALESCE(SUM(total_torcedores), 0)
    INTO v_total_glob
    FROM public.fan_count_estado
    WHERE (p_time_id IS NULL OR time_id = p_time_id);

    IF v_nivel = 'regiao' THEN
        -- INALTERADO (nível não visual)
        WITH totais_estado AS (
            SELECT estado_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_estado
            WHERE (p_time_id IS NULL OR time_id = p_time_id)
            GROUP BY estado_ibge_id
            HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT
                r.id, r.nome,
                SUM(e.centroid_lon * te.total) / SUM(te.total) AS lng_p,
                SUM(e.centroid_lat * te.total) / SUM(te.total) AS lat_p,
                SUM(te.total) AS total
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
                'nivel', 'regiao', 'id', a.id, 'nome', a.nome, 'total', a.total
            )
        )), '[]'::jsonb),
        array_agg(a.total::int)
        INTO v_features, v_totais
        FROM agg_viewport a;

    ELSIF v_nivel = 'estado' THEN
        -- INALTERADO (nível não visual)
        WITH totais_mun AS (
            SELECT municipio_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_municipio
            WHERE (p_time_id IS NULL OR time_id = p_time_id)
            GROUP BY municipio_ibge_id
            HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT
                e.id, e.nome, e.sigla,
                SUM(m.centroid_lon * tm.total) / SUM(tm.total) AS lng_p,
                SUM(m.centroid_lat * tm.total) / SUM(tm.total) AS lat_p,
                SUM(tm.total) AS total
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
                'nivel', 'estado', 'id', a.id, 'nome', a.nome, 'sigla', a.sigla, 'total', a.total
            )
        )), '[]'::jsonb),
        array_agg(a.total::int)
        INTO v_features, v_totais
        FROM agg_viewport a;

    ELSIF v_nivel = 'municipio' THEN
        -- MODIFICADO: filtro por estado via v_estado_id_ibge
        WITH agg AS (
            SELECT
                m.id, m.nome,
                m.centroid_lon AS lng_p,
                m.centroid_lat AS lat_p,
                SUM(fcm.total_torcedores)::int AS total
            FROM public.municipios_ibge m
            JOIN public.fan_count_municipio fcm ON fcm.municipio_ibge_id = m.id
            WHERE (p_time_id IS NULL OR fcm.time_id = p_time_id)
              AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)  -- NOVO
            GROUP BY m.id, m.nome, m.centroid_lon, m.centroid_lat
            HAVING SUM(fcm.total_torcedores) > 0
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
                'nivel', 'municipio', 'id', a.id, 'nome', a.nome, 'total', a.total
            )
        )), '[]'::jsonb),
        array_agg(a.total::int)
        INTO v_features, v_totais
        FROM agg_viewport a;

    ELSIF v_nivel = 'distrito' THEN
        -- MODIFICADO: join municipios_ibge para filtro por estado
        WITH agg AS (
            SELECT d.id, d.nome, d.centroid_lat, d.centroid_lon,
                   SUM(fcd.total_torcedores) AS total
            FROM public.fan_count_distrito fcd
            JOIN public.distritos_ibge  d ON d.id        = fcd.distrito_ibge_id
            JOIN public.municipios_ibge m ON m.id_ibge   = d.municipio_id_ibge  -- NOVO
            WHERE d.centroid_lat BETWEEN p_min_lat AND p_max_lat
              AND d.centroid_lon BETWEEN p_min_lon AND p_max_lon
              AND (p_time_id       IS NULL OR fcd.time_id      = p_time_id)
              AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)  -- NOVO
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
                'nivel', 'distrito', 'id', a.id, 'nome', a.nome, 'total', a.total
            )
        )), '[]'::jsonb),
        array_agg(a.total::int)
        INTO v_features, v_totais
        FROM agg a;

    ELSE -- bairro
        -- MODIFICADO: join municipios_ibge para filtro por estado
        WITH agg AS (
            SELECT b.id, b.nome, b.centroid_lat, b.centroid_lon,
                   SUM(fcb.total_torcedores) AS total
            FROM public.fan_count_bairro fcb
            JOIN public.bairros         b ON b.id      = fcb.bairro_id
            JOIN public.municipios_ibge m ON m.id      = b.municipio_id  -- NOVO
            WHERE b.centroid_lat BETWEEN p_min_lat AND p_max_lat
              AND b.centroid_lon BETWEEN p_min_lon AND p_max_lon
              AND (p_time_id       IS NULL OR fcb.time_id      = p_time_id)
              AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)  -- NOVO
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
                'nivel', 'bairro', 'id', a.id, 'nome', a.nome, 'total', a.total
            )
        )), '[]'::jsonb),
        array_agg(a.total::int)
        INTO v_features, v_totais
        FROM agg a;
    END IF;

    IF v_totais IS NOT NULL AND array_length(v_totais, 1) > 0 THEN
        SELECT
            MAX(t),
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY t)::int,
            PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY t)::int
        INTO v_max_vis, v_p50, v_p90
        FROM unnest(v_totais) AS t;
    ELSE
        v_max_vis := 0;
        v_p50     := 0;
        v_p90     := 0;
    END IF;

    RETURN jsonb_build_object(
        'type',     'FeatureCollection',
        'nivel',    v_nivel,
        'features', v_features,
        'stats',    jsonb_build_object(
            'total_global', v_total_glob,
            'max_visible',  v_max_vis,
            'p50',          v_p50,
            'p90',          v_p90
        )
    );
END;
$function$;

-- Remove overload anterior (6 params, sem p_estado_uf)
DROP FUNCTION IF EXISTS public.heatmap_por_viewport(
    double precision,
    double precision,
    double precision,
    double precision,
    double precision,
    integer
);
