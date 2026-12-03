-- =============================================================
-- 2026-12-04 — k-anonimato nas contagens + revogações do papel anon
-- =============================================================
--
-- Aprovada pelo Paulo em 2026-12-03 (etapa 1 da reformulação "site premium",
-- ver docs/auditoria-paridade.md §3).
--
-- 1. stats_contagem: linhas que envolvem sexo ou faixa etária (no agrupamento
--    ou no filtro p_sexo) só saem com total >= 5. Contagens por área × time
--    sem atributo demográfico continuam exatas.
-- 2. heatmap_por_viewport: nos ramos com filtro p_sexo (lidos de
--    user_profiles), pontos com menos de 5 torcedores somem e o total_global
--    abaixo de 5 vira 0. Ramos sem p_sexo (fan_count_*) não mudam.
-- 3. Revoga EXECUTE de anon (e de PUBLIC, de onde anon herda) em change_team,
--    change_address, delete_own_account e find_bairro_by_coords.
--    authenticated e service_role mantêm o acesso.
-- 4. Revoga SELECT de anon e authenticated em invite_codes (beta fechado
--    descartado). A tabela e os dados ficam; a policy de leitura fica
--    inócua sem o GRANT.
--
-- Mesmas assinaturas → CREATE OR REPLACE, sem DROP FUNCTION (PGRST203 não se
-- aplica). Idempotente: pode rodar de novo sem efeito adicional.
-- =============================================================

BEGIN;

-- ── 1. stats_contagem ────────────────────────────────────────
-- Corpo idêntico a 2026-12-01_stats_contagem_rpc.sql (md5 conferido com a
-- produção em 2026-12-03), mais a condição de k-anonimato no HAVING.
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
$function$;

-- ── 2. heatmap_por_viewport ──────────────────────────────────
-- A função tem ~13,6 kB e o texto em produção difere do arquivo
-- 2026-06-18_sexo_filter.sql (só comentários/espaços). Para não reescrever o
-- corpo à mão, a alteração é feita sobre a definição viva, com trava: só
-- aplica se o corpo for exatamente o revisado em 2026-12-03 (md5 abaixo).
-- Trocas:
--   (a) 4 ocorrências de  HAVING COUNT(up.id) > 0  →  HAVING COUNT(up.id) >= 5
--       (município, distrito ×2 e bairro, todos com p_sexo; os ramos sem p_sexo usam SUM(...) e não mudam)
--   (b) total_global com p_sexo abaixo de 5 vira 0
DO $migracao$
DECLARE
  v_oid  regprocedure := 'public.heatmap_por_viewport(double precision,double precision,double precision,double precision,double precision,integer,text,text)'::regprocedure;
  v_src  text;
  v_def  text;
  v_md5_revisado CONSTANT text := '0975d46241f9c3113d579eebe847bd45';
  v_trecho_total CONSTANT text :=
    E'          AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge);\n    END IF;\n\n    IF v_nivel = ''regiao'' THEN';
BEGIN
  SELECT prosrc INTO v_src FROM pg_proc WHERE oid = v_oid;

  -- Já aplicada (idempotência)
  IF position('HAVING COUNT(up.id) >= 5' IN v_src) > 0 THEN
    RAISE NOTICE 'heatmap_por_viewport já tem k-anonimato; nada a fazer';
    RETURN;
  END IF;

  IF md5(v_src) <> v_md5_revisado THEN
    RAISE EXCEPTION 'heatmap_por_viewport mudou desde a revisão (md5 %); revisar a migration', md5(v_src);
  END IF;

  IF (length(v_src) - length(replace(v_src, 'HAVING COUNT(up.id) > 0', ''))) / length('HAVING COUNT(up.id) > 0') <> 4 THEN
    RAISE EXCEPTION 'esperava 4 ocorrências de HAVING COUNT(up.id) > 0';
  END IF;
  IF position(v_trecho_total IN v_src) = 0 THEN
    RAISE EXCEPTION 'trecho do total_global com p_sexo não encontrado';
  END IF;

  v_def := pg_get_functiondef(v_oid);
  v_def := replace(v_def, 'HAVING COUNT(up.id) > 0', 'HAVING COUNT(up.id) >= 5');
  v_def := replace(
    v_def,
    v_trecho_total,
    E'          AND (v_estado_id_ibge IS NULL OR m.estado_id_ibge = v_estado_id_ibge);\n        -- k-anonimato (2026-12-04): total por sexo abaixo de 5 não é revelado\n        IF v_total_glob < 5 THEN v_total_glob := 0; END IF;\n    END IF;\n\n    IF v_nivel = ''regiao'' THEN'
  );
  EXECUTE v_def;
END;
$migracao$;

-- ── 3. Revogações do papel anon ──────────────────────────────
-- change_team e change_address têm EXECUTE para PUBLIC (de onde anon herda).
REVOKE EXECUTE ON FUNCTION public.change_team(integer)        FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.change_address(bigint)      FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_own_account()        FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.find_bairro_by_coords(double precision, double precision, integer, double precision)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.change_team(integer)   TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.change_address(bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_own_account()   TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.find_bairro_by_coords(double precision, double precision, integer, double precision)
  TO authenticated, service_role;

-- ── 4. invite_codes: fim da leitura pública ──────────────────
REVOKE SELECT ON public.invite_codes FROM anon, authenticated;

COMMIT;

-- ── Verificação (rodar depois) ───────────────────────────────
-- SELECT has_function_privilege('anon', 'public.change_team(integer)', 'EXECUTE');           -- false
-- SELECT has_function_privilege('authenticated', 'public.change_team(integer)', 'EXECUTE');  -- true
-- SELECT has_table_privilege('anon', 'public.invite_codes', 'SELECT');                       -- false
-- SELECT public.stats_contagem(ARRAY['sexo'], NULL, NULL, NULL, NULL);                       -- só grupos com total >= 5
-- SELECT public.stats_contagem(ARRAY['estado_db_id','time_id'], NULL, NULL, NULL, NULL);     -- inalterado (exato)
