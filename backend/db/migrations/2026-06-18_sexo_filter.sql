-- =============================================================
-- 2026-06-18_sexo_filter.sql
-- =============================================================
-- 1. VIEW stats_demographics_full
--    Expõe dados demográficos + IDs de localização por usuário,
--    para filtro por sexo em Stats, Ranking e Heatmap.
--    security_invoker=false bypassa RLS de user_profiles
--    (mesma abordagem de stats_demographics).
--
-- 2. heatmap_por_viewport com p_sexo TEXT DEFAULT NULL
--    Quando NULL: usa fan_count_* (caminho existente, inalterado).
--    Quando NOT NULL: agrupa user_profiles por localização.
-- =============================================================

-- 1. VIEW ─────────────────────────────────────────────────────

CREATE OR REPLACE VIEW public.stats_demographics_full
  WITH (security_invoker = false)
AS
SELECT
  up.sexo,
  up.data_nascimento,
  up.time_id,
  up.bairro_id,
  b.municipio_id          AS municipio_ibge_id,
  e.id                    AS estado_db_id,
  e.regiao_id_ibge
FROM public.user_profiles up
JOIN public.bairros           b ON b.id        = up.bairro_id
JOIN public.municipios_ibge   m ON m.id        = b.municipio_id
JOIN public.estados_ibge      e ON e.id_ibge   = m.estado_id_ibge
WHERE up.bairro_id IS NOT NULL;

GRANT SELECT ON public.stats_demographics_full TO anon, authenticated;

-- 2. heatmap_por_viewport com p_sexo ──────────────────────────
-- Baseada na versão 2026-06-09 (fallback distrito sem distrito).
-- Adiciona apenas p_sexo e os blocos IF p_sexo IS NOT NULL nos
-- níveis municipio, distrito e bairro. Regiao/estado mantêm
-- fan_count_* (nível muito agregado — sexo não altera leitura).

CREATE OR REPLACE FUNCTION public.heatmap_por_viewport(
    p_zoom       double precision,
    p_min_lon    double precision DEFAULT -180,
    p_min_lat    double precision DEFAULT -90,
    p_max_lon    double precision DEFAULT  180,
    p_max_lat    double precision DEFAULT   90,
    p_time_id    integer          DEFAULT NULL,
    p_estado_uf  text             DEFAULT NULL,
    p_sexo       text             DEFAULT NULL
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
    v_estado_id_ibge BIGINT;
BEGIN
    IF      p_zoom < 8  THEN v_nivel := 'municipio';
    ELSIF   p_zoom < 12 THEN v_nivel := 'distrito';
    ELSE                     v_nivel := 'bairro';
    END IF;

    IF p_estado_uf IS NOT NULL THEN
        SELECT id_ibge INTO v_estado_id_ibge
        FROM public.estados_ibge WHERE sigla = p_estado_uf LIMIT 1;
    END IF;

    -- Total global ───────────────────────────────────────────
    IF p_sexo IS NULL THEN
        SELECT COALESCE(SUM(total_torcedores), 0) INTO v_total_glob
        FROM public.fan_count_estado
        WHERE (p_time_id IS NULL OR time_id = p_time_id);
    ELSE
        SELECT COUNT(*) INTO v_total_glob
        FROM public.user_profiles up
        JOIN public.bairros b         ON b.id = up.bairro_id
        JOIN public.municipios_ibge m ON m.id = b.municipio_id
        WHERE up.sexo = p_sexo
          AND (p_time_id IS NULL OR up.time_id = p_time_id)
          AND up.bairro_id IS NOT NULL
          AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge);
    END IF;

    -- Regiao (nível mais amplo — mantém fan_count_*) ─────────
    IF v_nivel = 'regiao' THEN
        WITH totais_estado AS (
            SELECT estado_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_estado
            WHERE (p_time_id IS NULL OR time_id = p_time_id)
            GROUP BY estado_ibge_id HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT r.id, r.nome,
                SUM(e.centroid_lon * te.total) / SUM(te.total) AS lng_p,
                SUM(e.centroid_lat * te.total) / SUM(te.total) AS lat_p,
                SUM(te.total) AS total
            FROM public.regioes_ibge r
            JOIN public.estados_ibge e ON e.regiao_id_ibge = r.id_ibge
            JOIN totais_estado te ON te.estado_ibge_id = e.id
            GROUP BY r.id, r.nome HAVING SUM(te.total) > 0
        ),
        agg_viewport AS (SELECT * FROM agg WHERE lat_p BETWEEN p_min_lat AND p_max_lat AND lng_p BETWEEN p_min_lon AND p_max_lon)
        SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.lng_p,a.lat_p)),'properties',jsonb_build_object('nivel','regiao','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
        INTO v_features, v_totais FROM agg_viewport a;

    -- Estado (mantém fan_count_*) ────────────────────────────
    ELSIF v_nivel = 'estado' THEN
        WITH totais_mun AS (
            SELECT municipio_ibge_id, SUM(total_torcedores) AS total
            FROM public.fan_count_municipio
            WHERE (p_time_id IS NULL OR time_id = p_time_id)
            GROUP BY municipio_ibge_id HAVING SUM(total_torcedores) > 0
        ),
        agg AS (
            SELECT e.id, e.nome, e.sigla,
                SUM(m.centroid_lon * tm.total) / SUM(tm.total) AS lng_p,
                SUM(m.centroid_lat * tm.total) / SUM(tm.total) AS lat_p,
                SUM(tm.total) AS total
            FROM public.estados_ibge e
            JOIN public.municipios_ibge m ON m.estado_id_ibge = e.id_ibge
            JOIN totais_mun tm ON tm.municipio_ibge_id = m.id
            GROUP BY e.id, e.nome, e.sigla HAVING SUM(tm.total) > 0
        ),
        agg_viewport AS (SELECT * FROM agg WHERE lat_p BETWEEN p_min_lat AND p_max_lat AND lng_p BETWEEN p_min_lon AND p_max_lon)
        SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.lng_p,a.lat_p)),'properties',jsonb_build_object('nivel','estado','id',a.id,'nome',a.nome,'sigla',a.sigla,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
        INTO v_features, v_totais FROM agg_viewport a;

    -- Municipio ──────────────────────────────────────────────
    ELSIF v_nivel = 'municipio' THEN
        IF p_sexo IS NULL THEN
            WITH agg AS (
                SELECT m.id, m.nome, m.centroid_lon AS lng_p, m.centroid_lat AS lat_p,
                       SUM(fcm.total_torcedores)::int AS total
                FROM public.municipios_ibge m
                JOIN public.fan_count_municipio fcm ON fcm.municipio_ibge_id = m.id
                WHERE (p_time_id IS NULL OR fcm.time_id = p_time_id)
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY m.id, m.nome, m.centroid_lon, m.centroid_lat
                HAVING SUM(fcm.total_torcedores) > 0
            ),
            agg_viewport AS (SELECT * FROM agg WHERE lat_p BETWEEN p_min_lat AND p_max_lat AND lng_p BETWEEN p_min_lon AND p_max_lon)
            SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.lng_p,a.lat_p)),'properties',jsonb_build_object('nivel','municipio','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
            INTO v_features, v_totais FROM agg_viewport a;
        ELSE
            WITH agg AS (
                SELECT m.id, m.nome, m.centroid_lon AS lng_p, m.centroid_lat AS lat_p,
                       COUNT(up.id)::int AS total
                FROM public.user_profiles up
                JOIN public.bairros b ON b.id = up.bairro_id
                JOIN public.municipios_ibge m ON m.id = b.municipio_id
                WHERE up.sexo = p_sexo
                  AND (p_time_id IS NULL OR up.time_id = p_time_id)
                  AND up.bairro_id IS NOT NULL
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY m.id, m.nome, m.centroid_lon, m.centroid_lat
                HAVING COUNT(up.id) > 0
            ),
            agg_viewport AS (SELECT * FROM agg WHERE lat_p BETWEEN p_min_lat AND p_max_lat AND lng_p BETWEEN p_min_lon AND p_max_lon)
            SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.lng_p,a.lat_p)),'properties',jsonb_build_object('nivel','municipio','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
            INTO v_features, v_totais FROM agg_viewport a;
        END IF;

    -- Distrito ───────────────────────────────────────────────
    ELSIF v_nivel = 'distrito' THEN
        IF p_sexo IS NULL THEN
            WITH agg AS (
                SELECT d.id, d.nome, d.centroid_lat, d.centroid_lon,
                       SUM(fcd.total_torcedores) AS total
                FROM public.fan_count_distrito fcd
                JOIN public.distritos_ibge  d ON d.id      = fcd.distrito_ibge_id
                JOIN public.municipios_ibge m ON m.id_ibge = d.municipio_id_ibge
                WHERE d.centroid_lat BETWEEN p_min_lat AND p_max_lat
                  AND d.centroid_lon BETWEEN p_min_lon AND p_max_lon
                  AND (p_time_id       IS NULL OR fcd.time_id      = p_time_id)
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY d.id, d.nome, d.centroid_lat, d.centroid_lon
                HAVING SUM(fcd.total_torcedores) > 0
                UNION ALL
                SELECT NULL::int AS id, b.nome, b.centroid_lat, b.centroid_lon,
                       SUM(fcb.total_torcedores) AS total
                FROM public.fan_count_bairro fcb
                JOIN public.bairros         b ON b.id = fcb.bairro_id
                JOIN public.municipios_ibge m ON m.id = b.municipio_id
                WHERE b.distrito_ibge_id IS NULL
                  AND b.centroid_lat IS NOT NULL
                  AND b.centroid_lat BETWEEN p_min_lat AND p_max_lat
                  AND b.centroid_lon BETWEEN p_min_lon AND p_max_lon
                  AND (p_time_id       IS NULL OR fcb.time_id      = p_time_id)
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY b.nome, b.centroid_lat, b.centroid_lon
                HAVING SUM(fcb.total_torcedores) > 0
            )
            SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.centroid_lon,a.centroid_lat)),'properties',jsonb_build_object('nivel','distrito','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
            INTO v_features, v_totais FROM agg a;
        ELSE
            WITH agg AS (
                SELECT d.id, d.nome, d.centroid_lat, d.centroid_lon,
                       COUNT(up.id)::int AS total
                FROM public.user_profiles up
                JOIN public.bairros b ON b.id = up.bairro_id
                JOIN public.distritos_ibge d ON d.id = b.distrito_ibge_id
                JOIN public.municipios_ibge m ON m.id_ibge = d.municipio_id_ibge
                WHERE d.centroid_lat BETWEEN p_min_lat AND p_max_lat
                  AND d.centroid_lon BETWEEN p_min_lon AND p_max_lon
                  AND up.sexo = p_sexo
                  AND (p_time_id IS NULL OR up.time_id = p_time_id)
                  AND up.bairro_id IS NOT NULL
                  AND b.distrito_ibge_id IS NOT NULL
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY d.id, d.nome, d.centroid_lat, d.centroid_lon
                HAVING COUNT(up.id) > 0
                UNION ALL
                SELECT NULL::int AS id, b.nome, b.centroid_lat, b.centroid_lon,
                       COUNT(up.id)::int AS total
                FROM public.user_profiles up
                JOIN public.bairros b ON b.id = up.bairro_id
                JOIN public.municipios_ibge m ON m.id = b.municipio_id
                WHERE b.distrito_ibge_id IS NULL
                  AND b.centroid_lat IS NOT NULL
                  AND b.centroid_lat BETWEEN p_min_lat AND p_max_lat
                  AND b.centroid_lon BETWEEN p_min_lon AND p_max_lon
                  AND up.sexo = p_sexo
                  AND (p_time_id IS NULL OR up.time_id = p_time_id)
                  AND up.bairro_id IS NOT NULL
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY b.nome, b.centroid_lat, b.centroid_lon
                HAVING COUNT(up.id) > 0
            )
            SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.centroid_lon,a.centroid_lat)),'properties',jsonb_build_object('nivel','distrito','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
            INTO v_features, v_totais FROM agg a;
        END IF;

    -- Bairro ─────────────────────────────────────────────────
    ELSE
        IF p_sexo IS NULL THEN
            WITH agg AS (
                SELECT b.id, b.nome, b.centroid_lat, b.centroid_lon,
                       SUM(fcb.total_torcedores) AS total
                FROM public.fan_count_bairro fcb
                JOIN public.bairros         b ON b.id = fcb.bairro_id
                JOIN public.municipios_ibge m ON m.id = b.municipio_id
                WHERE b.centroid_lat BETWEEN p_min_lat AND p_max_lat
                  AND b.centroid_lon BETWEEN p_min_lon AND p_max_lon
                  AND (p_time_id       IS NULL OR fcb.time_id      = p_time_id)
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY b.id, b.nome, b.centroid_lat, b.centroid_lon
                HAVING SUM(fcb.total_torcedores) > 0
            )
            SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.centroid_lon,a.centroid_lat)),'properties',jsonb_build_object('nivel','bairro','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
            INTO v_features, v_totais FROM agg a;
        ELSE
            WITH agg AS (
                SELECT b.id, b.nome, b.centroid_lat, b.centroid_lon,
                       COUNT(up.id)::int AS total
                FROM public.user_profiles up
                JOIN public.bairros b ON b.id = up.bairro_id
                JOIN public.municipios_ibge m ON m.id = b.municipio_id
                WHERE b.centroid_lat BETWEEN p_min_lat AND p_max_lat
                  AND b.centroid_lon BETWEEN p_min_lon AND p_max_lon
                  AND up.sexo = p_sexo
                  AND (p_time_id IS NULL OR up.time_id = p_time_id)
                  AND up.bairro_id IS NOT NULL
                  AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge)
                GROUP BY b.id, b.nome, b.centroid_lat, b.centroid_lon
                HAVING COUNT(up.id) > 0
            )
            SELECT COALESCE(jsonb_agg(jsonb_build_object('type','Feature','geometry',jsonb_build_object('type','Point','coordinates',jsonb_build_array(a.centroid_lon,a.centroid_lat)),'properties',jsonb_build_object('nivel','bairro','id',a.id,'nome',a.nome,'total',a.total))),'[]'::jsonb), array_agg(a.total::int)
            INTO v_features, v_totais FROM agg a;
        END IF;
    END IF;

    IF v_totais IS NOT NULL AND array_length(v_totais, 1) > 0 THEN
        SELECT MAX(t), PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY t)::int,
               PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY t)::int
        INTO v_max_vis, v_p50, v_p90 FROM unnest(v_totais) AS t;
    ELSE
        v_max_vis := 0; v_p50 := 0; v_p90 := 0;
    END IF;

    RETURN jsonb_build_object(
        'type','FeatureCollection','nivel',v_nivel,'features',v_features,
        'stats',jsonb_build_object(
            'total_global',v_total_glob,'max_visible',v_max_vis,
            'p50',v_p50,'p90',v_p90));
END;
$function$;
