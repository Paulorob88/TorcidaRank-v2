-- Torcedores no exterior (decisão de 2026-12-04). Migration aditiva e idempotente.
--
-- 1. user_profiles ganha pais_codigo (ISO 3166-1 alfa-2, padrão 'BR': os perfis
--    existentes recebem 'BR' pelo DEFAULT, só a coluna nova é preenchida) e
--    cidade_exterior. Perfil do exterior nunca tem bairro.
-- 2. fan_count_pais (país × time), mantida pelo mesmo trigger dos fan_count_*.
--    Perfis do exterior não têm bairro, então nunca entram nos fan_count do
--    Brasil nem no heatmap (que só lê bairros e fan_count_*).
-- 3. stats_contagem passa a contar só perfis do Brasil (agrupada só por time,
--    contaria também o exterior).
-- 4. change_address volta o perfil para o Brasil; change_address_exterior muda
--    para (ou dentro do) exterior. As duas dividem o prazo de 90 dias.
-- 5. RPC pública ranking_exterior com k-anonimato K = 5 por país × time.
-- 6. Contas abandonadas: função + job diário do pg_cron, criado DESATIVADO.

-- 1 ─────────────────────────────────────────────────────────────────────────
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS pais_codigo char(2) NOT NULL DEFAULT 'BR';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS cidade_exterior text;

ALTER TABLE public.user_profiles DROP CONSTRAINT IF EXISTS chk_user_profiles_pais_codigo;
ALTER TABLE public.user_profiles ADD CONSTRAINT chk_user_profiles_pais_codigo CHECK (pais_codigo ~ '^[A-Z]{2}$');

ALTER TABLE public.user_profiles DROP CONSTRAINT IF EXISTS chk_user_profiles_cidade_exterior;
ALTER TABLE public.user_profiles ADD CONSTRAINT chk_user_profiles_cidade_exterior
  CHECK (cidade_exterior IS NULL OR char_length(btrim(cidade_exterior)) BETWEEN 1 AND 100);

-- Brasil: sem cidade do exterior. Exterior: sem bairro (não entra nas contagens do Brasil).
-- Perfil completo (com time): bairro no Brasil, cidade no exterior.
ALTER TABLE public.user_profiles DROP CONSTRAINT IF EXISTS chk_user_profiles_local_por_pais;
ALTER TABLE public.user_profiles ADD CONSTRAINT chk_user_profiles_local_por_pais CHECK (
  CASE WHEN pais_codigo = 'BR'
    THEN cidade_exterior IS NULL AND (time_id IS NULL OR bairro_id IS NOT NULL)
    ELSE bairro_id IS NULL AND (time_id IS NULL OR cidade_exterior IS NOT NULL)
  END
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_pais ON public.user_profiles (pais_codigo) WHERE pais_codigo <> 'BR';

-- Histórico de endereço também registra trocas de/para o exterior.
ALTER TABLE public.address_change_history ALTER COLUMN bairro_id_novo DROP NOT NULL;
ALTER TABLE public.address_change_history ADD COLUMN IF NOT EXISTS pais_codigo_anterior char(2);
ALTER TABLE public.address_change_history ADD COLUMN IF NOT EXISTS pais_codigo_novo char(2);

-- 2 ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.fan_count_pais (
  pais_codigo      char(2)     NOT NULL CHECK (pais_codigo ~ '^[A-Z]{2}$' AND pais_codigo <> 'BR'),
  time_id          integer     NOT NULL REFERENCES public.times(id),
  total_torcedores integer     NOT NULL DEFAULT 0 CHECK (total_torcedores >= 0),
  atualizado_em    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (pais_codigo, time_id)
);
-- Sem política de leitura: com poucos torcedores por país, a contagem crua
-- identificaria pessoas. Leitura só pela RPC ranking_exterior (k-anonimato).
ALTER TABLE public.fan_count_pais ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fan_count_pais FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_ajustar_fan_count_pais(p_pais_codigo char(2), p_time_id integer, p_delta integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.fan_count_pais (pais_codigo, time_id, total_torcedores, atualizado_em)
    VALUES (p_pais_codigo, p_time_id, GREATEST(0, p_delta), now())
  ON CONFLICT (pais_codigo, time_id) DO UPDATE
    SET total_torcedores = GREATEST(0, fan_count_pais.total_torcedores + p_delta),
        atualizado_em    = now();
END;
$function$;
REVOKE ALL ON FUNCTION public.fn_ajustar_fan_count_pais(char, integer, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_trigger_fan_counts_user_profiles()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_mudou boolean := TG_OP = 'UPDATE' AND (OLD.time_id IS DISTINCT FROM NEW.time_id
                                         OR OLD.bairro_id IS DISTINCT FROM NEW.bairro_id
                                         OR OLD.pais_codigo IS DISTINCT FROM NEW.pais_codigo);
BEGIN
    -- Sai a contagem antiga (exclusão, troca de time, troca de endereço ou de país).
    IF TG_OP = 'DELETE' OR v_mudou THEN
        IF OLD.bairro_id IS NOT NULL AND OLD.time_id IS NOT NULL THEN
            PERFORM public.fn_ajustar_fan_counts(OLD.bairro_id, OLD.time_id, -1);
        END IF;
        IF OLD.pais_codigo <> 'BR' AND OLD.time_id IS NOT NULL THEN
            PERFORM public.fn_ajustar_fan_count_pais(OLD.pais_codigo, OLD.time_id, -1);
        END IF;
    END IF;

    -- Entra a contagem nova (cadastro, troca de time, troca de endereço ou de país).
    IF TG_OP = 'INSERT' OR v_mudou THEN
        IF NEW.bairro_id IS NOT NULL AND NEW.time_id IS NOT NULL THEN
            PERFORM public.fn_ajustar_fan_counts(NEW.bairro_id, NEW.time_id, +1);
        END IF;
        IF NEW.pais_codigo <> 'BR' AND NEW.time_id IS NOT NULL THEN
            PERFORM public.fn_ajustar_fan_count_pais(NEW.pais_codigo, NEW.time_id, +1);
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$function$;

-- O trigger também precisa disparar na troca de país (antes: só UPDATE OF bairro_id, time_id).
DROP TRIGGER IF EXISTS trg_fan_counts_user_profiles ON public.user_profiles;
CREATE TRIGGER trg_fan_counts_user_profiles
  AFTER INSERT OR DELETE OR UPDATE OF bairro_id, time_id, pais_codigo ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.fn_trigger_fan_counts_user_profiles();

-- 3 ─────────────────────────────────────────────────────────────────────────
-- Mesma assinatura e corpo de 2026-12-04_k_anonimato_contagens.sql, com o filtro pais_codigo = 'BR'.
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
  v_k CONSTANT integer := 5;
  v_demografico boolean;
  v_cols text;
  v_notnull text;
  v_result jsonb;
BEGIN
  -- Whitelist: impede injeção via nomes de coluna
  IF p_agrupar IS NULL OR cardinality(p_agrupar) = 0 OR NOT (p_agrupar <@ v_permitidos) THEN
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
        SELECT up.sexo::text AS sexo,
               up.time_id,
               up.bairro_id,
               b.municipio_id AS municipio_ibge_id,
               e.id AS estado_db_id,
               e.regiao_id_ibge,
               CASE
                 WHEN i.idade IS NULL THEN NULL
                 WHEN i.idade >= 90 THEN '90+'
                 WHEN i.idade < 10 THEN '<10'
                 ELSE (i.idade / 10 * 10)::text || '-' || (i.idade / 10 * 10 + 9)::text
               END AS faixa_etaria
        FROM public.user_profiles up
        LEFT JOIN public.bairros b ON b.id = up.bairro_id
        LEFT JOIN public.municipios_ibge m ON m.id = b.municipio_id
        LEFT JOIN public.estados_ibge e ON e.id_ibge = m.estado_id_ibge
        CROSS JOIN LATERAL (
          SELECT date_part('year', age(current_date, up.data_nascimento))::int AS idade
        ) i
        WHERE up.pais_codigo = 'BR'
          AND ($1::integer IS NULL OR up.time_id = $1)
          AND ($2::text IS NULL OR up.sexo = $2)
          AND ($3::integer IS NULL OR e.id = $3)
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

-- 4 ─────────────────────────────────────────────────────────────────────────
-- Volta (ou troca) para um bairro do Brasil. Mesma assinatura da v1.
CREATE OR REPLACE FUNCTION public.change_address(p_bairro_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id              UUID := auth.uid();
  v_current_bairro_id    BIGINT;
  v_current_pais         CHAR(2);
  v_last_changed_at      TIMESTAMPTZ;
  v_cooldown_days        CONSTANT INT := 90;
  v_blocked_until        TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT bairro_id, pais_codigo INTO v_current_bairro_id, v_current_pais
  FROM user_profiles
  WHERE user_id = v_user_id;

  IF v_current_pais = 'BR' AND v_current_bairro_id = p_bairro_id THEN
    RETURN jsonb_build_object('success', true, 'changed', false);
  END IF;

  SELECT changed_at INTO v_last_changed_at
  FROM address_change_history
  WHERE user_id = v_user_id
  ORDER BY changed_at DESC
  LIMIT 1;

  IF v_last_changed_at IS NOT NULL
     AND v_last_changed_at + (v_cooldown_days || ' days')::INTERVAL > NOW() THEN
    v_blocked_until := v_last_changed_at + (v_cooldown_days || ' days')::INTERVAL;
    RETURN jsonb_build_object(
      'success',       false,
      'reason',        'cooldown',
      'blocked_until', v_blocked_until
    );
  END IF;

  INSERT INTO address_change_history (user_id, bairro_id_anterior, bairro_id_novo, pais_codigo_anterior, pais_codigo_novo)
  VALUES (v_user_id, v_current_bairro_id, p_bairro_id, v_current_pais, 'BR');

  UPDATE user_profiles
  SET bairro_id = p_bairro_id, pais_codigo = 'BR', cidade_exterior = NULL, updated_at = NOW()
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object('success', true, 'changed', true);
END;
$function$;

-- Muda para o exterior (ou de país/cidade dentro dele), com o mesmo prazo de 90 dias.
-- Limpa os dados do endereço brasileiro: o bairro sai das contagens pelo trigger.
CREATE OR REPLACE FUNCTION public.change_address_exterior(p_pais_codigo text, p_cidade text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id           UUID := auth.uid();
  v_pais              CHAR(2) := upper(btrim(p_pais_codigo));
  v_cidade            TEXT := btrim(p_cidade);
  v_current_bairro_id BIGINT;
  v_current_pais      CHAR(2);
  v_current_cidade    TEXT;
  v_last_changed_at   TIMESTAMPTZ;
  v_cooldown_days     CONSTANT INT := 90;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF v_pais IS NULL OR v_pais !~ '^[A-Z]{2}$' OR v_pais = 'BR' THEN
    RAISE EXCEPTION 'pais_invalido';
  END IF;
  IF v_cidade IS NULL OR char_length(v_cidade) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'cidade_invalida';
  END IF;

  SELECT bairro_id, pais_codigo, cidade_exterior INTO v_current_bairro_id, v_current_pais, v_current_cidade
  FROM user_profiles
  WHERE user_id = v_user_id;

  IF v_current_pais = v_pais AND v_current_cidade = v_cidade THEN
    RETURN jsonb_build_object('success', true, 'changed', false);
  END IF;

  SELECT changed_at INTO v_last_changed_at
  FROM address_change_history
  WHERE user_id = v_user_id
  ORDER BY changed_at DESC
  LIMIT 1;

  IF v_last_changed_at IS NOT NULL
     AND v_last_changed_at + (v_cooldown_days || ' days')::INTERVAL > NOW() THEN
    RETURN jsonb_build_object(
      'success',       false,
      'reason',        'cooldown',
      'blocked_until', v_last_changed_at + (v_cooldown_days || ' days')::INTERVAL
    );
  END IF;

  INSERT INTO address_change_history (user_id, bairro_id_anterior, bairro_id_novo, pais_codigo_anterior, pais_codigo_novo)
  VALUES (v_user_id, v_current_bairro_id, NULL, v_current_pais, v_pais);

  UPDATE user_profiles
  SET pais_codigo = v_pais, cidade_exterior = v_cidade,
      bairro_id = NULL, cep = NULL, city = NULL, state = NULL, neighborhood = NULL,
      latitude = NULL, longitude = NULL, neighborhood_lat = NULL, neighborhood_lng = NULL,
      geocode_source = 'NONE', updated_at = NOW()
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object('success', true, 'changed', true);
END;
$function$;
REVOKE ALL ON FUNCTION public.change_address_exterior(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_address_exterior(text, text) TO authenticated;

-- 5 ─────────────────────────────────────────────────────────────────────────
-- Ranking do exterior com k-anonimato K = 5 por país × time:
--   paises: países com 5+ torcedores, com o total do país e só os times com 5+
--           ali (lider = o maior desses; sem time com 5+, lider nulo);
--   outros_paises: soma dos países com menos de 5 (nenhum país é nomeado);
--   times: total de cada time somando todos os países, só os com 5+;
--   total: torcedores no exterior.
CREATE OR REPLACE FUNCTION public.ranking_exterior()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH k AS (SELECT 5 AS v),
  celulas AS (
    SELECT pais_codigo::text AS pais, time_id, total_torcedores AS total
    FROM public.fan_count_pais
    WHERE total_torcedores > 0
  ),
  por_pais AS (
    SELECT pais, sum(total)::int AS total FROM celulas GROUP BY pais
  ),
  paises AS (
    SELECT p.pais, p.total,
           coalesce((
             SELECT jsonb_agg(jsonb_build_object('time_id', c.time_id, 'total', c.total) ORDER BY c.total DESC, c.time_id)
             FROM celulas c WHERE c.pais = p.pais AND c.total >= (SELECT v FROM k)
           ), '[]'::jsonb) AS times
    FROM por_pais p
    WHERE p.total >= (SELECT v FROM k)
  ),
  por_time AS (
    SELECT time_id, sum(total)::int AS total FROM celulas GROUP BY time_id HAVING sum(total) >= (SELECT v FROM k)
  )
  SELECT jsonb_build_object(
    'k', (SELECT v FROM k),
    'total', coalesce((SELECT sum(total) FROM por_pais), 0)::int,
    'paises', coalesce((
      SELECT jsonb_agg(jsonb_build_object('pais_codigo', pais, 'total', total, 'lider', times -> 0 -> 'time_id', 'times', times) ORDER BY total DESC, pais)
      FROM paises
    ), '[]'::jsonb),
    'outros_paises', coalesce((SELECT sum(total) FROM por_pais WHERE total < (SELECT v FROM k)), 0)::int,
    'times', coalesce((
      SELECT jsonb_agg(jsonb_build_object('time_id', time_id, 'total', total) ORDER BY total DESC, time_id)
      FROM por_time
    ), '[]'::jsonb)
  );
$function$;
GRANT EXECUTE ON FUNCTION public.ranking_exterior() TO anon, authenticated;

-- 6 ─────────────────────────────────────────────────────────────────────────
-- Exclui contas com cadastro incompleto (sem perfil, sem endereço/cidade ou sem
-- time) criadas há mais de 30 dias. A cascata de auth.users remove perfil e
-- históricos; o trigger ajusta as contagens. Devolve quantas contas saíram.
CREATE OR REPLACE FUNCTION public.excluir_contas_abandonadas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_total integer;
BEGIN
  WITH alvo AS (
    SELECT u.id
    FROM auth.users u
    LEFT JOIN public.user_profiles up ON up.user_id = u.id
    WHERE u.created_at < now() - interval '30 days'
      AND (
        up.id IS NULL
        OR up.time_id IS NULL
        OR (up.pais_codigo = 'BR' AND up.bairro_id IS NULL)
        OR (up.pais_codigo <> 'BR' AND up.cidade_exterior IS NULL)
      )
  ), apagados AS (
    DELETE FROM auth.users u USING alvo WHERE u.id = alvo.id RETURNING 1
  )
  SELECT count(*)::int INTO v_total FROM apagados;
  RETURN v_total;
END;
$function$;
REVOKE ALL ON FUNCTION public.excluir_contas_abandonadas() FROM PUBLIC, anon, authenticated;

-- Job diário (04:15 UTC), criado DESATIVADO: ativar antes do lançamento (TODO.md).
DO $do$
DECLARE
  v_job bigint;
BEGIN
  SELECT jobid INTO v_job FROM cron.job WHERE jobname = 'excluir-contas-abandonadas';
  IF v_job IS NULL THEN
    v_job := cron.schedule('excluir-contas-abandonadas', '15 4 * * *', 'SELECT public.excluir_contas_abandonadas()');
  END IF;
  PERFORM cron.alter_job(v_job, active := false);
END;
$do$;
