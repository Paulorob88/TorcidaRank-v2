-- RPC para exclusão de conta pelo próprio usuário (RF-AUTH-004 / LGPD).
-- SECURITY DEFINER para que o postgres role (dono da função) possa
-- deletar de auth.users, que não é acessível diretamente pelo role authenticated.
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  -- user_profiles é deletado via ON DELETE CASCADE em auth.users → user_id
  -- fan_count_* são atualizados via trigger trg_fan_counts_user_profiles
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
