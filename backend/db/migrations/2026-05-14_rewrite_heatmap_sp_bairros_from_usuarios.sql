-- Reescreve heatmap_sp_bairros para contar diretamente da tabela usuarios,
-- eliminando a dependência de fan_count_bairro (que era seed data).
CREATE OR REPLACE FUNCTION public.heatmap_sp_bairros()
RETURNS TABLE(lat double precision, lng double precision, total integer)
LANGUAGE sql
STABLE
AS $$
    SELECT
        b.centroid_lat::FLOAT,
        b.centroid_lon::FLOAT,
        COUNT(u.id)::INT AS total
    FROM public.bairros b
    JOIN public.usuarios u ON u.bairro_id = b.id
    WHERE b.centroid_lat IS NOT NULL
      AND b.centroid_lon IS NOT NULL
    GROUP BY b.id, b.centroid_lat, b.centroid_lon
    HAVING COUNT(u.id) > 0;
$$;
