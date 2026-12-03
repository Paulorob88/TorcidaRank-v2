-- ============================================================
-- Migration: 2026-12-01_stats_contagem_rpc.sql
-- Fase A da correção dos erros "Security Definer View" do
-- Security Advisor (stats_demographics / stats_demographics_full).
--
-- Substitui a leitura linha-a-linha das views por contagens
-- agregadas feitas no banco. Nenhum dado individual
-- (data_nascimento, linha por usuário) sai do banco: a idade
-- vira faixa etária dentro da função.
--
-- Aditiva: não altera nem remove nada existente.
-- O fechamento das views é a Fase C (migration separada).
--
-- Uso:
--   rpc('stats_contagem', params: {
--     'p_agrupar': ['estado_db_id'],   -- 1+ colunas da whitelist
--     'p_sexo': 'feminino'             -- filtros opcionais
--   })
--   -> [{"estado_db_id": 25, "total": 2}, ...]
--
-- Decisões (2026-12-01):
--   - EXECUTE liberado para anon: o app roda sem login (Splash
--     bypass) e o site futuro terá estatísticas públicas. Expõe
--     só agregados, mesmo nível das tabelas fan_count_*.
--   - Sem piso mínimo de contagem (k-anonimato) por enquanto;
--     avaliar antes do lançamento público.
-- ============================================================

CREATE OR REPLACE FUNCTION public.stats_contagem(
  p_agrupar           text[],
  p_time_id           integer DEFAULT NULL,
  p_sexo              text    DEFAULT NULL,
  p_estado_db_id      integer DEFAULT NULL,
  p_municipio_ibge_id integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_permitidos CONSTANT text[] := ARRAY[
    'sexo','faixa_etaria','time_id','bairro_id',
    'municipio_ibge_id','estado_db_id','regiao_id_ibge'];
  v_cols    text;
  v_notnull text;
  v_result  jsonb;
BEGIN
  -- Whitelist: impede injeção via nomes de coluna
  IF p_agrupar IS NULL OR cardinality(p_agrupar) = 0
     OR NOT (p_agrupar <@ v_permitidos) THEN
    RAISE EXCEPTION 'stats_contagem: p_agrupar invalido (%)', p_agrupar;
  END IF;

  SELECT string_agg(format('%I', c), ', '),
         string_agg(format('%I IS NOT NULL', c), ' AND ')
    INTO v_cols, v_notnull
    FROM (SELECT DISTINCT unnest(p_agrupar) AS c) s;

  EXECUTE format($q$
    SELECT coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb)
    FROM (
      SELECT %1$s, count(*)::int AS total
      FROM (
        SELECT up.sexo::text     AS sexo,
               up.time_id,
               up.bairro_id,
               b.municipio_id    AS municipio_ibge_id,
               e.id              AS estado_db_id,
               e.regiao_id_ibge,
               CASE
                 WHEN i.idade IS NULL THEN NULL
                 WHEN i.idade >= 90   THEN '90+'
                 WHEN i.idade < 10    THEN '<10'
                 ELSE (i.idade / 10 * 10)::text || '-' || (i.idade / 10 * 10 + 9)::text
               END               AS faixa_etaria
        FROM public.user_profiles up
        LEFT JOIN public.bairros         b ON b.id      = up.bairro_id
        LEFT JOIN public.municipios_ibge m ON m.id      = b.municipio_id
        LEFT JOIN public.estados_ibge    e ON e.id_ibge = m.estado_id_ibge
        CROSS JOIN LATERAL (
          SELECT date_part('year', age(current_date, up.data_nascimento))::int AS idade
        ) i
        WHERE ($1::integer IS NULL OR up.time_id     = $1)
          AND ($2::text    IS NULL OR up.sexo        = $2)
          AND ($3::integer IS NULL OR e.id           = $3)
          AND ($4::integer IS NULL OR b.municipio_id = $4)
      ) base
      WHERE %2$s
      GROUP BY %1$s
    ) g
  $q$, v_cols, v_notnull)
  INTO v_result
  USING p_time_id, p_sexo, p_estado_db_id, p_municipio_ibge_id;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.stats_contagem(text[], integer, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stats_contagem(text[], integer, text, integer, integer)
  TO anon, authenticated;
