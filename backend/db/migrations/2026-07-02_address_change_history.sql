-- =============================================================
-- 2026-07-02_address_change_history.sql
-- =============================================================
-- Cooldown de troca de endereço (90 dias).
-- Espelho de team_change_history/change_team para localização.
-- Decisão do usuário: cooldown de 3 meses (90 dias) confirmado
-- em 2026-07-02 (TODO "ProfileScreen — alterar CEP com cooldown").
-- =============================================================

CREATE TABLE public.address_change_history (
  id                  BIGSERIAL    PRIMARY KEY,
  user_id             UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bairro_id_anterior  BIGINT,
  bairro_id_novo      BIGINT       NOT NULL,
  changed_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX address_change_history_user_id_idx
  ON public.address_change_history (user_id, changed_at DESC);

ALTER TABLE public.address_change_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own_address_history"
  ON public.address_change_history
  FOR SELECT
  USING (auth.uid() = user_id);

GRANT SELECT ON public.address_change_history TO authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.address_change_history FROM anon, authenticated;

-- RPC change_address
--   Valida cooldown de 90 dias, registra histórico e atualiza bairro_id.
--   Retorna JSONB:
--     {success: true, changed: true}           — troca realizada
--     {success: true, changed: false}          — mesmo bairro (no-op)
--     {success: false, reason: 'cooldown',
--      blocked_until: <ISO timestamp>}         — dentro do período de bloqueio
CREATE OR REPLACE FUNCTION public.change_address(p_bairro_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id              UUID := auth.uid();
  v_current_bairro_id    BIGINT;
  v_last_changed_at      TIMESTAMPTZ;
  v_cooldown_days        CONSTANT INT := 90;
  v_blocked_until        TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT bairro_id INTO v_current_bairro_id
  FROM user_profiles
  WHERE user_id = v_user_id;

  IF v_current_bairro_id = p_bairro_id THEN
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

  INSERT INTO address_change_history (user_id, bairro_id_anterior, bairro_id_novo)
  VALUES (v_user_id, v_current_bairro_id, p_bairro_id);

  UPDATE user_profiles
  SET bairro_id = p_bairro_id, updated_at = NOW()
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object('success', true, 'changed', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.change_address(BIGINT) TO authenticated;
