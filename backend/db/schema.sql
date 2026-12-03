-- ============================================================================
-- TorcidaRank — Schema do banco de dados
-- ----------------------------------------------------------------------------
-- Alvo: PostgreSQL >= 14 / Supabase (sem PostGIS).
-- Campos geoespaciais são armazenados como JSONB (GeoJSON) para
-- compatibilidade nativa com MapLibre no frontend Flutter.
--
-- Ordem de execução:
--   1) schema.sql   (este arquivo)
--   2) seed.sql     (massa de dados inicial)
--   3) queries.sql  (exemplos de consulta — opcional)
--
-- Este script é IDEMPOTENTE: usa IF NOT EXISTS / blocos DO onde aplicável,
-- para poder ser re-executado em ambientes de desenvolvimento.
-- ============================================================================

-- Extensão necessária para gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- ENUM: regiao_tipo_enum
-- Identifica o tipo de recorte territorial referenciado por metrica_torcida_regiao.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'regiao_tipo_enum') THEN
        CREATE TYPE regiao_tipo_enum AS ENUM ('pais', 'estado', 'cidade', 'regiao');
    END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- Tabela: paises
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS paises (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE,
    codigo_iso CHAR(3) NOT NULL UNIQUE
);

-- ----------------------------------------------------------------------------
-- Tabela: estados
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS estados (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    sigla CHAR(2) NOT NULL,
    pais_id INTEGER NOT NULL REFERENCES paises (id) ON DELETE RESTRICT,
    geojson JSONB,
    UNIQUE (nome, pais_id),
    UNIQUE (sigla, pais_id)
);

CREATE INDEX IF NOT EXISTS idx_estados_pais_id ON estados (pais_id);

-- ----------------------------------------------------------------------------
-- Tabela: cidades
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cidades (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    estado_id INTEGER NOT NULL REFERENCES estados (id) ON DELETE RESTRICT,
    geojson JSONB,
    UNIQUE (nome, estado_id)
);

CREATE INDEX IF NOT EXISTS idx_cidades_estado_id ON cidades (estado_id);

-- ----------------------------------------------------------------------------
-- Tabela: regioes (bairros / recortes intra-cidade)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS regioes (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    cidade_id INTEGER NOT NULL REFERENCES cidades (id) ON DELETE RESTRICT,
    geojson JSONB,
    centroid_lat DOUBLE PRECISION,
    centroid_lon DOUBLE PRECISION,
    UNIQUE (nome, cidade_id)
);

CREATE INDEX IF NOT EXISTS idx_regioes_cidade_id ON regioes (cidade_id);
CREATE INDEX IF NOT EXISTS idx_regioes_centroid ON regioes (centroid_lat, centroid_lon);

-- ----------------------------------------------------------------------------
-- Tabela: times
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS times (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE,
    sigla TEXT NOT NULL UNIQUE,
    estado_id INTEGER NOT NULL REFERENCES estados (id) ON DELETE RESTRICT,
    descricao TEXT
);

-- Compatibilidade com bancos ja existentes sem a coluna estado_id em times.
ALTER TABLE IF EXISTS times
    ADD COLUMN IF NOT EXISTS estado_id INTEGER;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'times_estado_id_fkey'
          AND conrelid = 'times'::regclass
    ) THEN
        ALTER TABLE times
            ADD CONSTRAINT times_estado_id_fkey
            FOREIGN KEY (estado_id) REFERENCES estados (id) ON DELETE RESTRICT;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_times_estado_id ON times (estado_id);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM times
        WHERE estado_id IS NULL
    ) THEN
        ALTER TABLE times
            ALTER COLUMN estado_id SET NOT NULL;
    END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- Tabela: cores (paleta visual por time — 1:1)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cores (
    id SERIAL PRIMARY KEY,
    time_id INTEGER NOT NULL UNIQUE REFERENCES times (id) ON DELETE CASCADE,
    cor_primaria TEXT NOT NULL,
    cor_secundaria TEXT
);

-- ----------------------------------------------------------------------------
-- Tabela: usuarios
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    senha_hash TEXT,
    time_id INTEGER REFERENCES times (id) ON DELETE SET NULL,
    regiao_id INTEGER REFERENCES regioes (id) ON DELETE SET NULL,
    cep VARCHAR(12),
    cidade_id INTEGER REFERENCES cidades (id) ON DELETE SET NULL,
    estado_id INTEGER REFERENCES estados (id) ON DELETE SET NULL,
    pais_id INTEGER REFERENCES paises (id) ON DELETE SET NULL,
    data_cadastro TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_usuarios_time_id ON usuarios (time_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_regiao_id ON usuarios (regiao_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_cidade_id ON usuarios (cidade_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_estado_id ON usuarios (estado_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_pais_id ON usuarios (pais_id);

-- ----------------------------------------------------------------------------
-- Tabela: metrica_torcida_regiao
-- Armazena o total de torcedores de cada time em cada recorte territorial.
-- regiao_id é "dinâmico": referencia paises.id, estados.id, cidades.id
-- ou regioes.id de acordo com regiao_tipo (não é FK fixa).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS metrica_torcida_regiao (
    id SERIAL PRIMARY KEY,
    time_id INTEGER NOT NULL REFERENCES times (id) ON DELETE CASCADE,
    regiao_tipo REGIAO_TIPO_ENUM NOT NULL,
    regiao_id INTEGER NOT NULL,
    total_torcedores INTEGER NOT NULL CHECK (total_torcedores >= 0),
    dt_ultima_atualizacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (time_id, regiao_tipo, regiao_id)
);

CREATE INDEX IF NOT EXISTS idx_metrica_time_id
ON metrica_torcida_regiao (time_id);

CREATE INDEX IF NOT EXISTS idx_metrica_tipo_regiao
ON metrica_torcida_regiao (regiao_tipo, regiao_id);

CREATE INDEX IF NOT EXISTS idx_metrica_ranking
ON metrica_torcida_regiao (regiao_tipo, regiao_id, total_torcedores DESC);

-- ----------------------------------------------------------------------------
-- Compatibilidade: coluna osm_relation_id em municipios_ibge (v7 import)
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS municipios_ibge
    ADD COLUMN IF NOT EXISTS osm_relation_id BIGINT;

CREATE INDEX IF NOT EXISTS idx_municipios_osm_relation
    ON municipios_ibge(osm_relation_id)
    WHERE osm_relation_id IS NOT NULL;

-- ============================================================================
-- Fim do schema.
-- ============================================================================
