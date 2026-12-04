-- ============================================================================
-- ⚠ NUNCA RODAR EM PRODUÇÃO. Só para testes locais ou num projeto Supabase de teste. A produção foi
-- zerada em 2026-12-04 e recebe só torcedores reais.
-- TorcidaRank — base de teste: 30 torcedores no exterior
-- ----------------------------------------------------------------------------
-- Mesma marcação da base de teste do Brasil (scripts/seed_dev.sql):
--   user_id = NULL (sem conta no Auth), origem = 'seed_dev', updated_at = '2099-01-01'.
-- O trigger trg_fan_counts_user_profiles preenche fan_count_pais; nada é escrito
-- direto nas contagens. Não roda duas vezes (confere se já há seed no exterior).
--
-- Distribuição pensada para exercitar o k-anonimato (K = 5 por país × time):
--   Portugal 10 (Flamengo 6, Corinthians 2, Vasco 2)  → aparece; líder Flamengo
--   EUA       8 (São Paulo 5, Palmeiras 3)            → aparece; líder São Paulo
--   Japão     6 (Corinthians 5, Palmeiras 1)          → aparece; líder Corinthians
--   Irlanda   3 (Flamengo 2, Grêmio 1)                → "Outros países"
--   Argentina 3 (Internacional 2, Flamengo 1)         → "Outros países"
--
-- REMOÇÃO: a mesma da base do Brasil (TODO.md):
--   DELETE FROM public.user_profiles WHERE origem = 'seed_dev';
-- ============================================================================

INSERT INTO public.user_profiles
  (user_id, pais_codigo, cidade_exterior, time_id, sexo, data_nascimento, verification_level, geocode_source, origem, updated_at)
SELECT NULL, v.pais, v.cidade, t.id, v.sexo, v.nascimento::date, 'email_verified', 'NONE', 'seed_dev', '2099-01-01'::timestamptz
FROM (VALUES
  ('PT', 'Lisboa',       'flamengo',      'masculino', '1988-03-14'),
  ('PT', 'Lisboa',       'flamengo',      'feminino',  '1992-07-02'),
  ('PT', 'Porto',        'flamengo',      'masculino', '1979-11-23'),
  ('PT', 'Porto',        'flamengo',      'masculino', '2001-01-30'),
  ('PT', 'Braga',        'flamengo',      'feminino',  '1995-05-18'),
  ('PT', 'Coimbra',      'flamengo',      'masculino', '1984-09-09'),
  ('PT', 'Lisboa',       'corinthians',   'masculino', '1990-12-12'),
  ('PT', 'Faro',         'corinthians',   'feminino',  '1998-04-04'),
  ('PT', 'Lisboa',       'vasco',         'masculino', '1975-06-21'),
  ('PT', 'Porto',        'vasco',         'outro',     '1993-02-17'),
  ('US', 'Nova York',    'sao-paulo',     'masculino', '1986-08-08'),
  ('US', 'Miami',        'sao-paulo',     'feminino',  '1991-10-10'),
  ('US', 'Boston',       'sao-paulo',     'masculino', '1983-03-03'),
  ('US', 'Orlando',      'sao-paulo',     'masculino', '1999-09-19'),
  ('US', 'Newark',       'sao-paulo',     'feminino',  '1987-01-25'),
  ('US', 'Nova York',    'palmeiras',     'masculino', '1980-05-05'),
  ('US', 'Miami',        'palmeiras',     'masculino', '1996-11-11'),
  ('US', 'Boston',       'palmeiras',     'prefiro_nao_informar', '1989-07-07'),
  ('JP', 'Tóquio',       'corinthians',   'masculino', '1985-02-02'),
  ('JP', 'Hamamatsu',    'corinthians',   'masculino', '1990-06-06'),
  ('JP', 'Nagoia',       'corinthians',   'feminino',  '1994-04-14'),
  ('JP', 'Toyota',       'corinthians',   'masculino', '1978-12-01'),
  ('JP', 'Hamamatsu',    'corinthians',   'feminino',  '2000-08-28'),
  ('JP', 'Tóquio',       'palmeiras',     'masculino', '1982-10-20'),
  ('IE', 'Dublin',       'flamengo',      'masculino', '1997-03-27'),
  ('IE', 'Dublin',       'flamengo',      'feminino',  '1993-09-30'),
  ('IE', 'Cork',         'gremio',        'masculino', '1988-01-15'),
  ('AR', 'Buenos Aires', 'internacional', 'masculino', '1991-05-25'),
  ('AR', 'Buenos Aires', 'internacional', 'feminino',  '1995-12-24'),
  ('AR', 'Córdoba',      'flamengo',      'masculino', '1986-07-31')
) AS v(pais, cidade, slug, sexo, nascimento)
JOIN public.times t ON t.slug = v.slug
WHERE NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE origem = 'seed_dev' AND pais_codigo <> 'BR');
