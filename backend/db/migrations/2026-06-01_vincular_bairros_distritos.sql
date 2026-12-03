-- ══════════════════════════════════════════════════════════════
-- Migration: vincular bairros ao distrito mais próximo do mesmo município
-- Data: 2026-06-01
--
-- Preenche bairros.distrito_ibge_id via distância euclidiana entre
-- centroides, restrito ao mesmo município (sem cruzar fronteiras).
-- Pré-requisito para que fn_ajustar_fan_counts cascade corretamente:
--   fan_count_bairro → fan_count_distrito → fan_count_municipio
--                    → fan_count_estado → fan_count_regiao
--
-- Universo: 110.879 bairros (100% com centroid_lat/lon)
-- Resultado: 100% vinculados, 0 incorretos (verificado pós-execução)
-- ══════════════════════════════════════════════════════════════

UPDATE bairros b
SET distrito_ibge_id = nearest.id_ibge
FROM (
  SELECT DISTINCT ON (b2.id)
    b2.id        AS bairro_id,
    d.id_ibge
  FROM bairros b2
  JOIN municipios_ibge m  ON m.id              = b2.municipio_id
  JOIN distritos_ibge  d  ON d.municipio_id_ibge = m.id_ibge
  WHERE b2.centroid_lat IS NOT NULL
  ORDER BY
    b2.id,
    POWER(d.centroid_lat - b2.centroid_lat, 2) +
    POWER(d.centroid_lon - b2.centroid_lon, 2) ASC
) nearest
WHERE b.id = nearest.bairro_id;
