-- =============================================================
-- 2026-05-26_unificar_teams_times.sql
-- =============================================================
-- Consolida `teams` (60 clubes, uuid PK, colunas em inglês) e
-- `times` (80 clubes, int PK, colunas em PT) numa única
-- fonte de verdade: `times`.
--
-- Estratégia de backfill:
--   • Cores  → time_cores (cobre todos os 80)
--   • Metadados (slug, nome_completo, cidade, uf, crest_url)
--       → teams para 52 clubes com sigla idêntica
--       → UPDATE manual para 8 siglas divergentes
--       → UPDATE manual para 20 clubes exclusivos de times
--
-- Pré-condição: user_profiles não tem rows a preservar
--               (team_id uuid sem FK constraint, 0 linhas).
-- =============================================================

BEGIN;

-- ── 1. Novas colunas em times (nullable para permitir backfill) ──
ALTER TABLE public.times
  ADD COLUMN IF NOT EXISTS slug            TEXT,
  ADD COLUMN IF NOT EXISTS nome_completo   TEXT,
  ADD COLUMN IF NOT EXISTS primary_color   VARCHAR(7),
  ADD COLUMN IF NOT EXISTS secondary_color VARCHAR(7),
  ADD COLUMN IF NOT EXISTS crest_url       TEXT,
  ADD COLUMN IF NOT EXISTS cidade          TEXT,
  ADD COLUMN IF NOT EXISTS uf              CHAR(2),
  ADD COLUMN IF NOT EXISTS ativo           BOOLEAN NOT NULL DEFAULT TRUE;

-- ── 2. Cores de time_cores (canônica, cobre 80/80 clubes) ────────
UPDATE public.times t
SET
  primary_color   = TRIM(tc.cor_primaria),
  secondary_color = TRIM(tc.cor_secundaria)
FROM public.time_cores tc
WHERE tc.time_id = t.id;

-- ── 3. Metadados de teams para 52 siglas exatas ──────────────────
--      (cores já preenchidas; não sobrescrever)
UPDATE public.times t
SET
  slug          = te.slug,
  nome_completo = te.full_name,
  cidade        = te.city,
  uf            = TRIM(te.state),
  crest_url     = te.crest_url
FROM public.teams te
WHERE t.sigla = te.abbreviation;

-- ── 4. Backfill manual — 8 clubes com sigla divergente ───────────
-- Amazonas FC   (times: AMZ  ≠  teams: AMF)
UPDATE public.times SET slug='amazonas',       nome_completo='Amazonas Futebol Clube',                          cidade='Manaus',          uf='AM' WHERE sigla='AMZ';
-- América-MG    (times: AME  ≠  teams: AMG)
UPDATE public.times SET slug='america-mg',     nome_completo='América Futebol Clube',                           cidade='Belo Horizonte',  uf='MG' WHERE sigla='AME';
-- Caxias        (times: CAX  ≠  teams: SER)
UPDATE public.times SET slug='caxias',         nome_completo='Sociedade Esportiva e Recreativa Caxias do Sul',  cidade='Caxias do Sul',   uf='RS' WHERE sigla='CAX';
-- Londrina      (times: LON  ≠  teams: LEC)
UPDATE public.times SET slug='londrina',       nome_completo='Londrina Esporte Clube',                          cidade='Londrina',        uf='PR' WHERE sigla='LON';
-- Maringá       (times: MFC  ≠  teams: MAR)
UPDATE public.times SET slug='maringa',        nome_completo='Maringá Futebol Clube',                           cidade='Maringá',         uf='PR' WHERE sigla='MFC';
-- Santa Cruz    (times: SCC  ≠  teams: SCR)
UPDATE public.times SET slug='santa-cruz',     nome_completo='Santa Cruz Futebol Clube',                        cidade='Recife',          uf='PE' WHERE sigla='SCC';
-- Vila Nova     (times: VNO  ≠  teams: VNF)
UPDATE public.times SET slug='vila-nova',      nome_completo='Vila Nova Futebol Clube',                         cidade='Goiânia',         uf='GO' WHERE sigla='VNO';
-- Volta Redonda (times: VOR  ≠  teams: VRF)
UPDATE public.times SET slug='volta-redonda',  nome_completo='Volta Redonda Futebol Clube',                     cidade='Volta Redonda',   uf='RJ' WHERE sigla='VOR';

-- ── 5. Backfill manual — 20 clubes exclusivos de times ───────────
UPDATE public.times SET slug='abc',               nome_completo='ABC Futebol Clube',                  cidade='Natal',              uf='RN' WHERE sigla='ABC';
UPDATE public.times SET slug='altos',             nome_completo='Esporte Clube Altos',                cidade='Altos',              uf='PI' WHERE sigla='ALT';
UPDATE public.times SET slug='america-rn',        nome_completo='América Futebol Clube (Natal)',      cidade='Natal',              uf='RN' WHERE sigla='ARN';
UPDATE public.times SET slug='asa',               nome_completo='Agremiação Sportiva Arapiraquense',  cidade='Arapiraca',          uf='AL' WHERE sigla='ASA';
UPDATE public.times SET slug='brasil-de-pelotas', nome_completo='Brasil de Pelotas',                  cidade='Pelotas',            uf='RS' WHERE sigla='BPE';
UPDATE public.times SET slug='ceilandia',         nome_completo='Centro Esportivo Ceilândia',         cidade='Ceilândia',          uf='DF' WHERE sigla='CEI';
UPDATE public.times SET slug='csa',               nome_completo='Centro Sportivo Alagoano',           cidade='Maceió',             uf='AL' WHERE sigla='CSA';
UPDATE public.times SET slug='fc-cascavel',       nome_completo='FC Cascavel',                        cidade='Cascavel',           uf='PR' WHERE sigla='CAC';
UPDATE public.times SET slug='guarany-de-bage',   nome_completo='Guarany Sporting Club',              cidade='Bagé',               uf='RS' WHERE sigla='GBA';
UPDATE public.times SET slug='luverdense',        nome_completo='Luverdense Esporte Clube',           cidade='Lucas do Rio Verde', uf='MT' WHERE sigla='LUV';
UPDATE public.times SET slug='manaus',            nome_completo='Manaus Futebol Clube',               cidade='Manaus',             uf='AM' WHERE sigla='MAN';
UPDATE public.times SET slug='nova-iguacu',       nome_completo='Nova Iguaçu Futebol Clube',          cidade='Nova Iguaçu',        uf='RJ' WHERE sigla='NIG';
UPDATE public.times SET slug='pouso-alegre',      nome_completo='Pouso Alegre Futebol Clube',         cidade='Pouso Alegre',       uf='MG' WHERE sigla='POU';
UPDATE public.times SET slug='retro',             nome_completo='Retrô Futebol Clube',                cidade='Camaragibe',         uf='PE' WHERE sigla='RET';
UPDATE public.times SET slug='rio-branco-es',     nome_completo='Rio Branco Esporte Clube',           cidade='Cariacica',          uf='ES' WHERE sigla='RBE';
UPDATE public.times SET slug='sousa',             nome_completo='Sousa Esporte Clube',                cidade='Sousa',              uf='PB' WHERE sigla='SOU';
UPDATE public.times SET slug='tombense',          nome_completo='Tombense Futebol Clube',             cidade='Tombos',             uf='MG' WHERE sigla='TOM';
UPDATE public.times SET slug='trem',              nome_completo='Associação Desportiva Trem',         cidade='Macapá',             uf='AP' WHERE sigla='TRM';
UPDATE public.times SET slug='treze',             nome_completo='Treze Futebol Clube',                cidade='Campina Grande',     uf='PB' WHERE sigla='TRZ';
UPDATE public.times SET slug='tuna-luso',         nome_completo='Tuna Luso Futebol Clube',            cidade='Belém',              uf='PA' WHERE sigla='TUN';

-- ── 6. Verificar cobertura completa antes de restringir ──────────
DO $$
DECLARE
  missing INT;
BEGIN
  SELECT COUNT(*) INTO missing
  FROM public.times
  WHERE slug IS NULL
     OR nome_completo IS NULL
     OR primary_color IS NULL
     OR secondary_color IS NULL
     OR uf IS NULL;

  IF missing > 0 THEN
    RAISE EXCEPTION
      'Backfill incompleto: % linhas com NULL em colunas obrigatórias de times', missing;
  END IF;
END $$;

-- ── 7. NOT NULL e UNIQUE após validação ──────────────────────────
ALTER TABLE public.times
  ALTER COLUMN slug            SET NOT NULL,
  ALTER COLUMN nome_completo   SET NOT NULL,
  ALTER COLUMN primary_color   SET NOT NULL,
  ALTER COLUMN secondary_color SET NOT NULL,
  ALTER COLUMN uf              SET NOT NULL;

ALTER TABLE public.times
  ADD CONSTRAINT times_slug_unique UNIQUE (slug);

-- ── 8. user_profiles: troca team_id (uuid) por time_id (int) ─────
ALTER TABLE public.user_profiles
  DROP COLUMN IF EXISTS team_id;

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS time_id INTEGER REFERENCES public.times(id);

-- ── 9. Quebrar FK circular antes de remover time_cores ───────────
ALTER TABLE public.times DROP CONSTRAINT IF EXISTS times_cor_id_fkey;
ALTER TABLE public.times DROP COLUMN  IF EXISTS cor_id;

-- ── 10. Remover time_cores (cores migradas para times) ───────────
DROP TABLE IF EXISTS public.time_cores;

-- ── 11. Remover teams (metadados migrados para times) ────────────
DROP TABLE IF EXISTS public.teams;

COMMIT;
