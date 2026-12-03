-- =============================================================
-- public.stats_contagem — definição VIGENTE em produção
-- =============================================================
-- Fonte da verdade da função. Extraída com pg_get_functiondef em 2026-12-03,
-- depois da migration 2026-12-04_k_anonimato_contagens.sql.
-- md5(pg_get_functiondef) = b00bf2768f949efdd6be5092c3e30a1d
--
-- Histórico: 2026-12-01_stats_contagem_rpc.sql → 2026-12-04_k_anonimato_contagens.sql
-- Qualquer mudança: nova migration em backend/db/migrations/ + atualizar este arquivo.
--
-- ACL vigente: EXECUTE para anon, authenticated, service_role (sem PUBLIC).
-- =============================================================

CREATE OR REPLACE FUNCTION public.stats_contagem(p_agrupar text[], p_time_id integer DEFAULT NULL::integer, p_sexo text DEFAULT NULL::text, p_estado_db_id integer DEFAULT NULL::integer, p_municipio_ibge_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_permitidos CONSTANT text[] := ARRAY[
    'sexo','faixa_etaria','time_id','bairro_id',
    'municipio_ibge_id','estado_db_id','regiao_id_ibge'];
  -- k-anonimato: grupos com atributo demográfico abaixo de K não são devolvidos.
  v_k          CONSTANT integer := 5;
  v_demografico boolean;
  v_cols    text;
  v_notnull text;
  v_result  jsonb;
BEGIN
  -- Whitelist: impede injeção via nomes de coluna
  IF p_agrupar IS NULL OR cardinality(p_agrupar) = 0
     OR NOT (p_agrupar <@ v_permitidos) THEN
    RAISE EXCEPTION 'stats_contagem: p_agrupar invalido (%)', p_agrupar;
  END IF;

  v_demografico := (p_agrupar && ARRAY['sexo','faixa_etaria']) OR p_sexo IS NOT NULL;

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
      HAVING NOT $5 OR count(*) >= $6
    ) g
  $q$, v_cols, v_notnull)
  INTO v_result
  USING p_time_id, p_sexo, p_estado_db_id, p_municipio_ibge_id, v_demografico, v_k;

  RETURN v_result;
END;
$function$
;
