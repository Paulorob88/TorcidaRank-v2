-- Adiciona colunas serie e cor_id em times
ALTER TABLE public.times
    ADD COLUMN IF NOT EXISTS serie CHAR(1) CHECK (serie IN ('A','B','C','D')),
    ADD COLUMN IF NOT EXISTS cor_id INT REFERENCES public.time_cores(id) ON DELETE SET NULL;

-- Cria tabela time_cores
CREATE TABLE IF NOT EXISTS public.time_cores (
    id             SERIAL PRIMARY KEY,
    time_id        INT NOT NULL REFERENCES public.times(id) ON DELETE CASCADE,
    cor_primaria   CHAR(7) NOT NULL CHECK (cor_primaria ~ '^#[0-9A-Fa-f]{6}$'),
    cor_secundaria CHAR(7) NOT NULL CHECK (cor_secundaria ~ '^#[0-9A-Fa-f]{6}$'),
    cor_texto      CHAR(7) NOT NULL CHECK (cor_texto ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT uq_time_cores UNIQUE (time_id)
);
CREATE INDEX IF NOT EXISTS idx_time_cores_time_id ON public.time_cores(time_id);

-- Seed times Série A, B, C e D 2025 (executado manualmente no Supabase)
-- Seed time_cores (executado manualmente no Supabase)
