-- ══════════════════════════════════════════════════════════════
-- Seed: 5.075 torcedores realistas em 27 cidades brasileiras
-- Data: 2026-06-01
--
-- Fluxo: INSERT em user_profiles (user_id=NULL, origem='seed_dev')
-- Os triggers fn_trigger_fan_counts_user_profiles disparam naturalmente,
-- populando fan_count_bairro → distrito → municipio → estado → regiao.
--
-- Pré-requisitos aplicados:
--   - bairros.distrito_ibge_id preenchido (migration 2026-06-01_vincular_bairros)
--   - user_profiles.user_id nullable (migration 2026-06-01_add_demographic)
--   - user_profiles.origem coluna existente
--
-- Para remover:
--   DELETE FROM user_profiles WHERE origem = 'seed_dev';
--   (triggers disparam -1 em cascata, zerando fan_count_*)
-- ══════════════════════════════════════════════════════════════

INSERT INTO user_profiles (
  user_id, bairro_id, time_id, city, state,
  data_nascimento, sexo, verification_level, origem
)
WITH
city_cfg(municipio_id, city_name, uf, n_users, teams) AS (VALUES
  (3280,  'São Paulo',       'SP', 1100, ARRAY[9,9,9,9,2,2,2,6,6,5]::int[]),
  (2693,  'Rio de Janeiro',  'RJ',  800, ARRAY[5,5,5,5,11,11,14,1,9,2]::int[]),
  (1760,  'Belo Horizonte',  'MG',  350, ARRAY[15,15,15,5,5,9,2,4,13,14]::int[]),
  (4382,  'Porto Alegre',    'RS',  300, ARRAY[13,13,13,4,4,4,5,5,9,2]::int[]),
  (2826,  'Campinas',        'SP',  250, ARRAY[9,9,9,2,2,2,6,5,17,14]::int[]),
  (3456,  'Curitiba',        'PR',  250, ARRAY[24,24,24,2,2,9,9,5,5,13]::int[]),
  (1047,  'Recife',          'PE',  200, ARRAY[20,20,20,20,5,5,9,2,11,14]::int[]),
  (1613,  'Salvador',        'BA',  200, ARRAY[8,8,8,8,5,5,9,2,11,14]::int[]),
  (5400,  'Fortaleza',       'CE',  200, ARRAY[3,3,3,3,5,5,9,2,11,14]::int[]),
  (112,   'Manaus',          'AM',  165, ARRAY[5,5,5,5,9,9,2,15,14,11]::int[]),
  (3205,  'Ribeirão Preto',  'SP',  100, ARRAY[9,9,9,2,2,6,6,5,17,15]::int[]),
  (9869,  'Goiânia',         'GO',  200, ARRAY[5,5,5,9,9,9,2,15,13,11]::int[]),
  (170,   'Belém',           'PA',  115, ARRAY[5,5,5,5,9,2,11,14,13,15]::int[]),
  (3849,  'Florianópolis',   'SC',   75, ARRAY[13,13,4,4,5,5,9,2,24,11]::int[]),
  (5086,  'São Luís',        'MA',   75, ARRAY[5,5,5,5,9,2,11,14,13,15]::int[]),
  (614,   'Natal',           'RN',   75, ARRAY[5,5,5,9,2,11,20,14,13,15]::int[]),
  (1147,  'Maceió',          'AL',   50, ARRAY[5,5,5,9,2,11,20,14,13,15]::int[]),
  (788,   'João Pessoa',     'PB',   50, ARRAY[5,5,20,9,2,11,5,14,13,15]::int[]),
  (9573,  'Campo Grande',    'MS',  150, ARRAY[5,5,5,9,2,2,15,13,11,14]::int[]),
  (9671,  'Cuiabá',          'MT',  100, ARRAY[5,5,5,9,2,2,15,13,11,14]::int[]),
  (2625,  'Vitória',         'ES',   50, ARRAY[5,5,5,9,2,2,14,13,11,15]::int[]),
  (5333,  'Teresina',        'PI',   50, ARRAY[5,5,5,9,2,2,14,13,11,15]::int[]),
  (1205,  'Aracaju',         'SE',   50, ARRAY[5,5,5,9,2,2,8,13,11,14]::int[]),
  (17,    'Porto Velho',     'RO',   30, ARRAY[5,5,5,9,2,15,13,11,14,1]::int[]),
  (139,   'Boa Vista',       'RR',   30, ARRAY[5,5,5,9,2,15,13,11,14,1]::int[]),
  (67,    'Rio Branco',      'AC',   30, ARRAY[5,5,5,9,2,15,13,11,14,1]::int[]),
  (444,   'Palmas',          'TO',   30, ARRAY[5,5,5,9,2,15,13,11,14,1]::int[])
),
expanded AS (
  SELECT c.municipio_id, c.city_name, c.uf, c.teams, gs AS user_num
  FROM city_cfg c CROSS JOIN LATERAL generate_series(1, c.n_users) AS gs
),
bairro_ranked AS (
  SELECT b.id AS bairro_id, b.municipio_id,
         (ROW_NUMBER() OVER (PARTITION BY b.municipio_id ORDER BY b.id) - 1) AS rn
  FROM bairros b
),
bairro_count AS (
  SELECT municipio_id, COUNT(*) AS cnt FROM bairros GROUP BY municipio_id
),
assigned AS (
  SELECT
    e.city_name, e.uf, br.bairro_id,
    e.teams[1 + ((e.user_num - 1) % array_length(e.teams, 1))] AS time_id,
    (CURRENT_DATE - make_interval(years => (
      CASE
        WHEN (e.user_num % 100) < 5  THEN 12 + (e.user_num % 6)
        WHEN (e.user_num % 100) < 40 THEN 18 + (e.user_num % 18)
        WHEN (e.user_num % 100) < 75 THEN 36 + (e.user_num % 20)
        WHEN (e.user_num % 100) < 95 THEN 56 + (e.user_num % 20)
        ELSE                              76 + (e.user_num % 19)
      END
    )))::date AS data_nascimento,
    CASE
      WHEN (e.user_num % 100) < 65 THEN 'masculino'
      WHEN (e.user_num % 100) < 95 THEN 'feminino'
      WHEN (e.user_num % 100) < 98 THEN 'outro'
      ELSE                               'prefiro_nao_informar'
    END AS sexo
  FROM expanded e
  JOIN bairro_count bc ON bc.municipio_id = e.municipio_id
  JOIN bairro_ranked br ON br.municipio_id = e.municipio_id
    AND br.rn = ((e.user_num - 1) % bc.cnt)
)
SELECT NULL::uuid, bairro_id, time_id, city_name, uf,
       data_nascimento, sexo, 'unverified', 'seed_dev'
FROM assigned;

-- AJUSTE PÓS-SEED (calibração visual):
-- fan_count_distrito foi multiplicado por ~200 com piso mínimo de
-- 2.000 para atingir o limiar de renderização do MapLibre.
-- A curva heatmapWeight em arena_screen.dart foi calibrada para
-- datasets de 1M+ usuários. Com seed de 5.075 usuários, distritos
-- ficavam com max=320 (limiar mínimo visível: ~1.000).
-- fan_count_distrito está intencionalmente inconsistente com
-- user_profiles para fins de visualização do heatmap em dev.
-- Remover junto com o seed antes do launch.
