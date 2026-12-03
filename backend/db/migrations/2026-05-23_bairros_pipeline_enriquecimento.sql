-- =============================================================
-- 2026-05-23_bairros_pipeline_enriquecimento.sql
-- =============================================================
-- Adiciona infraestrutura de rastreabilidade de enriquecimento
-- e colunas PostGIS na tabela bairros.
--
-- Referência: ADR-004 — Pipeline de Enriquecimento Assíncrono
-- =============================================================

-- -------------------------------------------------------------
-- 1. Novas colunas de rastreabilidade
-- -------------------------------------------------------------

ALTER TABLE public.bairros
  ADD COLUMN IF NOT EXISTS enriquecimento_status          text        NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS enriquecimento_tentativas      integer     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS enriquecimento_ultima_tentativa timestamptz,
  ADD COLUMN IF NOT EXISTS osm_element_id                 bigint,
  ADD COLUMN IF NOT EXISTS osm_element_type               text;

-- Valores válidos de enriquecimento_status:
--   pendente       → recém inserido, aguardando processamento
--   coords_ok      → lat/lon confirmado via Nominatim ou OSM
--   osm_ok         → osm_element_id encontrado no Overpass
--   completo       → coords + osm_element_id + geom_poly preenchidos
--   nao_encontrado → esgotou tentativas (>= 5) sem resultado
--   revisao_manual → dado conflitante ou suspeito, requer intervenção

-- -------------------------------------------------------------
-- 2. Colunas PostGIS
-- -------------------------------------------------------------

ALTER TABLE public.bairros
  ADD COLUMN IF NOT EXISTS geom      geography(Point, 4326),
  ADD COLUMN IF NOT EXISTS geom_poly geometry(MultiPolygon, 4326);

-- -------------------------------------------------------------
-- 3. Índices
-- -------------------------------------------------------------

-- Partial index para o job de enriquecimento (só lê pendente/coords_ok)
CREATE INDEX IF NOT EXISTS idx_bairros_enriquecimento_pendente
  ON public.bairros (enriquecimento_ultima_tentativa NULLS FIRST)
  WHERE enriquecimento_status IN ('pendente', 'coords_ok');

-- Índice para fila de revisão manual
CREATE INDEX IF NOT EXISTS idx_bairros_revisao_manual
  ON public.bairros (enriquecimento_status)
  WHERE enriquecimento_status IN ('nao_encontrado', 'revisao_manual');

-- GiST para queries geoespaciais
CREATE INDEX IF NOT EXISTS idx_bairros_geom
  ON public.bairros USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_bairros_geom_poly
  ON public.bairros USING GIST (geom_poly);

-- -------------------------------------------------------------
-- 4. Backfill — bairros existentes com coords confirmadas
-- -------------------------------------------------------------

-- Bairros com precisa_revisao=false e coords preenchidas:
-- coords confirmadas → status coords_ok + popula geom
UPDATE public.bairros
SET
  enriquecimento_status = 'coords_ok',
  geom = ST_SetSRID(
           ST_MakePoint(centroid_lon, centroid_lat), 4326
         )::geography
WHERE precisa_revisao     = false
  AND centroid_lat        IS NOT NULL
  AND centroid_lon        IS NOT NULL
  AND enriquecimento_status = 'pendente';

-- Bairros com precisa_revisao=true mas que já têm coords (do CEP):
-- popula geom mas mantém status pendente (lat/lon ainda não confirmado)
UPDATE public.bairros
SET geom = ST_SetSRID(
             ST_MakePoint(centroid_lon, centroid_lat), 4326
           )::geography
WHERE precisa_revisao = true
  AND centroid_lat    IS NOT NULL
  AND centroid_lon    IS NOT NULL
  AND geom            IS NULL;

-- Bairros sem coords ficam com geom NULL e status 'pendente' (default)

-- -------------------------------------------------------------
-- 5. Constraint de valores válidos (opcional — habilitar se desejar)
-- -------------------------------------------------------------

-- ALTER TABLE public.bairros
--   ADD CONSTRAINT bairros_enriquecimento_status_check
--   CHECK (enriquecimento_status IN (
--     'pendente', 'coords_ok', 'osm_ok', 'completo',
--     'nao_encontrado', 'revisao_manual'
--   ));
