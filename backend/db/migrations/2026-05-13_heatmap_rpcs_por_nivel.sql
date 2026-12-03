CREATE OR REPLACE FUNCTION public.heatmap_sp_distritos()
RETURNS TABLE (lat FLOAT, lng FLOAT, total INT)
LANGUAGE sql STABLE AS $$
    SELECT
        d.centroid_lat::FLOAT,
        d.centroid_lon::FLOAT,
        COALESCE(SUM(fcd.total_torcedores), 0)::INT
    FROM public.distritos_ibge d
    LEFT JOIN public.fan_count_distrito fcd ON fcd.distrito_ibge_id = d.id
    JOIN public.municipios_ibge m ON m.id_ibge = d.municipio_id_ibge
    JOIN public.estados_ibge e ON e.id_ibge = m.estado_id_ibge
    WHERE e.nome = 'São Paulo'
    AND d.centroid_lat IS NOT NULL
    GROUP BY d.id, d.centroid_lat, d.centroid_lon
    HAVING COALESCE(SUM(fcd.total_torcedores), 0) > 0;
$$;

CREATE OR REPLACE FUNCTION public.heatmap_sp_municipios()
RETURNS TABLE (lat FLOAT, lng FLOAT, total INT)
LANGUAGE sql STABLE AS $$
    SELECT
        m.centroid_lat::FLOAT,
        m.centroid_lon::FLOAT,
        COALESCE(SUM(fcm.total_torcedores), 0)::INT
    FROM public.municipios_ibge m
    LEFT JOIN public.fan_count_municipio fcm ON fcm.municipio_ibge_id = m.id
    JOIN public.estados_ibge e ON e.id_ibge = m.estado_id_ibge
    WHERE e.nome = 'São Paulo'
    AND m.centroid_lat IS NOT NULL
    GROUP BY m.id, m.centroid_lat, m.centroid_lon
    HAVING COALESCE(SUM(fcm.total_torcedores), 0) > 0;
$$;
