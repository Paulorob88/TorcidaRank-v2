-- ============================================================================
-- ⚠ NUNCA RODAR EM PRODUÇÃO. Só para testes locais ou num projeto Supabase de teste. A produção foi
-- zerada em 2026-12-04 e recebe só torcedores reais.
-- TorcidaRank — base de teste: 10.000 torcedores em São Paulo e Rio de Janeiro
-- ----------------------------------------------------------------------------
-- Uso: rodar no SQL Editor do Supabase (ou execute_sql). Não roda duas vezes:
-- se já houver perfis com origem = 'seed_dev', não insere nada.
--
-- Como segue a lição da v1 (backend/db/migrations/2026-06-01_seed_dev_5000_users.sql):
--   - INSERT só em user_profiles, com user_id = NULL (a coluna aceita null).
--     Não cria contas em auth.users, então não há e-mail, senha nem login.
--   - origem = 'seed_dev' e updated_at = '2099-01-01' marcam os perfis falsos.
--   - O trigger trg_fan_counts_user_profiles faz a cascata natural:
--     fan_count_bairro → distrito → municipio → estado → regiao.
--     Nada é escrito direto nos fan_count_*.
--   - CPF, telefone e CEP ficam NULL (o schema permite).
--
-- Distribuição:
--   - 6.000 no município de São Paulo (id 3280) e 4.000 no Rio de Janeiro (id 2693).
--   - Bairros reais já cadastrados e com centroide. Bairros com polígono pesam 3×.
--   - Times: SP puxa Corinthians, Palmeiras, São Paulo e Santos; RJ puxa
--     Flamengo, Vasco, Fluminense e Botafogo; os outros entram com pouco peso.
--   - Sexo: 58% masculino, 38% feminino, 2% outro, 2% prefiro não informar.
--   - Idade: 13 a 85 anos, concentrada entre 18 e 54.
--   - Sorteio com semente fixa: o mesmo script gera a mesma base.
--
-- REMOÇÃO (antes do lançamento; está no TODO.md):
--   DELETE FROM public.user_profiles WHERE origem = 'seed_dev';
--   O trigger desconta -1 em cascata e zera os fan_count_* desses perfis.
-- ============================================================================

SELECT setseed(0.2026);

WITH
cidades(municipio_id, uf, cidade, n) AS (VALUES
  (3280, 'SP', 'São Paulo', 6000),
  (2693, 'RJ', 'Rio de Janeiro', 4000)
),
-- Peso de cada time por cidade (soma 100 em cada uma).
pesos_time(municipio_id, time_id, peso) AS (VALUES
  -- São Paulo: Corinthians 9, Palmeiras 2, São Paulo 6, Santos 17 + outros
  (3280, 9, 30), (3280, 2, 22), (3280, 6, 20), (3280, 17, 10), (3280, 5, 5),
  (3280, 16, 2), (3280, 15, 2), (3280, 11, 2), (3280, 14, 1), (3280, 1, 1),
  (3280, 13, 1), (3280, 8, 1), (3280, 3, 1), (3280, 7, 1), (3280, 4, 1),
  -- Rio de Janeiro: Flamengo 5, Vasco 11, Fluminense 14, Botafogo 1 + outros
  (2693, 5, 42), (2693, 11, 20), (2693, 14, 15), (2693, 1, 13), (2693, 9, 2),
  (2693, 2, 2), (2693, 6, 1), (2693, 15, 1), (2693, 8, 1), (2693, 7, 1),
  (2693, 17, 1), (2693, 13, 1)
),
faixa_time AS (
  SELECT municipio_id, time_id,
         sum(peso) OVER (PARTITION BY municipio_id ORDER BY time_id) - peso AS ini,
         sum(peso) OVER (PARTITION BY municipio_id ORDER BY time_id)        AS fim,
         sum(peso) OVER (PARTITION BY municipio_id)                         AS total
  FROM pesos_time
),
pesos_bairro AS (
  SELECT b.id AS bairro_id, b.nome, b.municipio_id,
         CASE WHEN b.geom_poly IS NOT NULL THEN 3 ELSE 1 END AS peso
  FROM public.bairros b
  JOIN cidades c ON c.municipio_id = b.municipio_id
  WHERE b.centroid_lat IS NOT NULL AND b.centroid_lon IS NOT NULL
),
faixa_bairro AS (
  SELECT bairro_id, nome, municipio_id,
         sum(peso) OVER (PARTITION BY municipio_id ORDER BY bairro_id) - peso AS ini,
         sum(peso) OVER (PARTITION BY municipio_id ORDER BY bairro_id)        AS fim,
         sum(peso) OVER (PARTITION BY municipio_id)                           AS total
  FROM pesos_bairro
),
sorteio AS MATERIALIZED (
  SELECT c.municipio_id, c.uf, c.cidade, gs AS n,
         random() AS r_time, random() AS r_bairro, random() AS r_sexo,
         random() AS r_idade, random() AS r_dia
  FROM cidades c
  CROSS JOIN LATERAL generate_series(1, c.n) AS gs
),
perfis AS (
  SELECT s.*, ft.time_id, fb.bairro_id, fb.nome AS bairro_nome,
         CASE
           WHEN s.r_idade < 0.08 THEN 13 + floor(s.r_idade / 0.08 * 5)::int
           WHEN s.r_idade < 0.26 THEN 18 + floor((s.r_idade - 0.08) / 0.18 * 7)::int
           WHEN s.r_idade < 0.50 THEN 25 + floor((s.r_idade - 0.26) / 0.24 * 10)::int
           WHEN s.r_idade < 0.70 THEN 35 + floor((s.r_idade - 0.50) / 0.20 * 10)::int
           WHEN s.r_idade < 0.84 THEN 45 + floor((s.r_idade - 0.70) / 0.14 * 10)::int
           WHEN s.r_idade < 0.94 THEN 55 + floor((s.r_idade - 0.84) / 0.10 * 10)::int
           ELSE                       65 + floor((s.r_idade - 0.94) / 0.06 * 21)::int
         END AS idade
  FROM sorteio s
  JOIN faixa_time ft
    ON ft.municipio_id = s.municipio_id
   AND s.r_time * ft.total >= ft.ini AND s.r_time * ft.total < ft.fim
  JOIN faixa_bairro fb
    ON fb.municipio_id = s.municipio_id
   AND s.r_bairro * fb.total >= fb.ini AND s.r_bairro * fb.total < fb.fim
)
INSERT INTO public.user_profiles (
  user_id, bairro_id, time_id, city, state, neighborhood,
  data_nascimento, sexo, verification_level, origem, updated_at,
  cpf, phone, cep
)
SELECT
  NULL, p.bairro_id, p.time_id, p.cidade, p.uf, p.bairro_nome,
  -- idade completa = p.idade (aniversário já passou neste ano em algum dia sorteado)
  (current_date - make_interval(years => p.idade) - make_interval(days => floor(p.r_dia * 364)::int))::date,
  CASE
    WHEN p.r_sexo < 0.58 THEN 'masculino'
    WHEN p.r_sexo < 0.96 THEN 'feminino'
    WHEN p.r_sexo < 0.98 THEN 'outro'
    ELSE 'prefiro_nao_informar'
  END,
  'email_verified', 'seed_dev', '2099-01-01'::timestamptz,
  NULL, NULL, NULL
FROM perfis p
WHERE NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE origem = 'seed_dev');

-- Conferência rápida
SELECT state AS uf, count(*) AS torcedores FROM public.user_profiles WHERE origem = 'seed_dev' GROUP BY 1 ORDER BY 1;
