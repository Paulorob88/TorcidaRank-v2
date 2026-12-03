-- ============================================================================
-- Cadastro só com contas @gmail.com (decisão do Paulo em 2026-12-04)
-- ----------------------------------------------------------------------------
-- Aditiva e idempotente: não altera dados existentes.
--
-- Duas camadas no servidor:
--   1. public.hook_cadastro_so_gmail(jsonb): hook "before user created" do
--      Supabase Auth. Recusa com HTTP 403 e mensagem clara. Precisa ser ligado
--      no painel: Authentication → Hooks → Before User Created → Postgres →
--      schema public, função hook_cadastro_so_gmail.
--   2. Trigger BEFORE INSERT em auth.users com a mesma regra: garante a
--      restrição mesmo com o hook desligado (a mensagem que chega ao cliente
--      é genérica, "Database error saving new user").
--
-- Regra: e-mail (minúsculo, sem espaços) terminando em '@gmail.com'.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.email_e_gmail(p_email text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT coalesce(lower(btrim(p_email)) LIKE '%_@gmail.com', false)
$function$;

-- 1. Hook "before user created"
CREATE OR REPLACE FUNCTION public.hook_cadastro_so_gmail(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF public.email_e_gmail(event -> 'user' ->> 'email') THEN
    RETURN '{}'::jsonb;
  END IF;
  RETURN jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Por enquanto, o cadastro é só com contas @gmail.com'
  ));
END;
$function$;

GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.hook_cadastro_so_gmail(jsonb) TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.email_e_gmail(text) TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.hook_cadastro_so_gmail(jsonb) FROM authenticated, anon, public;

-- 2. Trigger em auth.users (garantia com o hook desligado)
CREATE OR REPLACE FUNCTION public.fn_cadastro_so_gmail()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.email_e_gmail(NEW.email) THEN
    RAISE EXCEPTION 'Por enquanto, o cadastro é só com contas @gmail.com'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.fn_cadastro_so_gmail() TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.fn_cadastro_so_gmail() FROM authenticated, anon, public;

DROP TRIGGER IF EXISTS trg_cadastro_so_gmail ON auth.users;
CREATE TRIGGER trg_cadastro_so_gmail
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.fn_cadastro_so_gmail();
