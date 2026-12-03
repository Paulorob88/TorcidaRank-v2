-- ============================================================================
-- TorcidaRank - Migracao: associar estado de origem em times
-- Data: 2026-05-12
-- Objetivo:
--   1) adicionar times.estado_id
--   2) criar FK para estados(id)
--   3) indexar a coluna
--   4) exigir preenchimento para permitir NOT NULL
-- ============================================================================

ALTER TABLE public.times
    ADD COLUMN IF NOT EXISTS estado_id INTEGER;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'times_estado_id_fkey'
          AND conrelid = 'public.times'::regclass
    ) THEN
        ALTER TABLE public.times
            ADD CONSTRAINT times_estado_id_fkey
            FOREIGN KEY (estado_id) REFERENCES public.estados (id) ON DELETE RESTRICT;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_times_estado_id
ON public.times (estado_id);

-- Backfill de exemplo para o seed padrao do projeto.
UPDATE public.times AS t
SET estado_id = e.id
FROM public.estados AS e
WHERE t.estado_id IS NULL
  AND (
      (t.sigla IN ('FLA', 'FLU', 'VAS') AND e.sigla = 'RJ')
   OR (t.sigla IN ('SPFC', 'PAL')       AND e.sigla = 'SP')
   OR (t.sigla = 'BOC'                  AND e.sigla = 'BA')
  );

DO $$
DECLARE
    v_missing_count INTEGER;
BEGIN
    SELECT COUNT(*)
      INTO v_missing_count
      FROM public.times
     WHERE estado_id IS NULL;

    IF v_missing_count > 0 THEN
        RAISE EXCEPTION
            'Existem % times sem estado_id. Preencha os registros faltantes e rode novamente o trecho de NOT NULL.',
            v_missing_count;
    END IF;

    ALTER TABLE public.times
        ALTER COLUMN estado_id SET NOT NULL;
END
$$;
