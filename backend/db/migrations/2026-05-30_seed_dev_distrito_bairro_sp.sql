-- SEED DEV: fan_count_distrito e fan_count_bairro para SP capital
-- Cobre os níveis de zoom 8-12 (distrito) e ≥12 (bairro)
-- ATENÇÃO: estas tabelas não têm coluna 'origem'.
-- Para remover: DELETE FROM fan_count_distrito; DELETE FROM fan_count_bairro;

-- ── DISTRITO (zoom 8–11.9): 96 distritos × 5 times ────────────────
INSERT INTO fan_count_distrito (distrito_ibge_id, time_id, total_torcedores, atualizado_em)
SELECT
  d.id AS distrito_ibge_id,
  t.time_id,
  GREATEST(50,
    CASE t.time_id
      WHEN 9  THEN 500 + (abs(hashint4(d.id)) % 600)
      WHEN 2  THEN 350 + (abs(hashint4(d.id * 7)) % 500)
      WHEN 6  THEN 200 + (abs(hashint4(d.id * 13)) % 400)
      WHEN 17 THEN 100 + (abs(hashint4(d.id * 17)) % 200)
      WHEN 5  THEN 150 + (abs(hashint4(d.id * 23)) % 300)
    END
  ) AS total_torcedores,
  now()
FROM distritos_ibge d
CROSS JOIN (VALUES (9),(2),(6),(17),(5)) AS t(time_id)
WHERE d.municipio_id_ibge = (
  SELECT id_ibge FROM municipios_ibge WHERE id = 3280
)
ON CONFLICT DO NOTHING;

-- ── BAIRRO (zoom ≥ 12): 426 bairros × 5 times ─────────────────────
INSERT INTO fan_count_bairro (bairro_id, time_id, total_torcedores, atualizado_em)
SELECT
  b.id AS bairro_id,
  t.time_id,
  GREATEST(10,
    CASE t.time_id
      WHEN 9  THEN 80 + (abs(hashint4(b.id)) % 120)
      WHEN 2  THEN 55 + (abs(hashint4(b.id * 7)) % 95)
      WHEN 6  THEN 30 + (abs(hashint4(b.id * 13)) % 70)
      WHEN 17 THEN 15 + (abs(hashint4(b.id * 17)) % 35)
      WHEN 5  THEN 25 + (abs(hashint4(b.id * 23)) % 55)
    END
  ) AS total_torcedores,
  now()
FROM bairros b
CROSS JOIN (VALUES (9),(2),(6),(17),(5)) AS t(time_id)
WHERE b.municipio_id = 3280
  AND b.centroid_lat IS NOT NULL
ON CONFLICT DO NOTHING;
