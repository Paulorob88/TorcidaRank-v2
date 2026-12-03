-- =============================================================
-- 2026-07-02_team_change_history.sql
-- =============================================================
-- Cooldown de troca de time principal (180 dias).
-- Resolve docs/produto.md §14 V-002 e TODO "Cooldown de troca
-- de time = 6 meses + tabela de histórico".
--
-- Registra cada troca de time feita pelo usuário via ProfileScreen.
-- A RPC change_team() faz toda a validação e escrita; clientes
-- não têm acesso direto de escrita nesta tabela.
-- =============================================================

-- 1. Tabela de histórico de trocas
CREATE TABLE public.team_change_history (
  id               BIGSERIAL    PRIMARY KEY,
  user_id          UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  time_id_anterior INT,
  time_id_novo     INT          NOT NULL,
  changed_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX team_change_history_user_id_idx
  ON public.team_change_history (user_id, changed_at DESC);

-- 2. RLS — usuário lê apenas o próprio histórico; escritas só via RPC
ALTER TABLE public.team_change_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own_team_history"
  ON public.team_change_history
  FOR SELECT
  USING (auth.uid() = user_id);

GRANT SELECT ON public.team_change_history TO authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.team_change_history FROM anon, authenticated;

-- 3. RPC change_team
--    Valida cooldown de 180 dias, registra histórico e atualiza time_id.
--    Retorna JSONB:
--      {success: true, changed: true}           — troca realizada
--      {success: true, changed: false}          — mesmo time selecionado (no-op)
--      {success: false, reason: 'cooldown',
--       blocked_until: <ISO timestamp>}         — dentro do período de bloqueio
CREATE OR REPLACE FUNCTION public.change_team(p_time_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id         UUID := auth.uid();
  v_current_time_id INT;
  v_last_changed_at TIMESTAMPTZ;
  v_cooldown_days   CONSTANT INT := 180;
  v_blocked_until   TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT time_id INTO v_current_time_id
  FROM user_profiles
  WHERE user_id = v_user_id;

  -- No-op: mesmo time selecionado
  IF v_current_time_id = p_time_id THEN
    RETURN jsonb_build_object('success', true, 'changed', false);
  END IF;

  -- Verifica cooldown com base no último registro de troca
  SELECT changed_at INTO v_last_changed_at
  FROM team_change_history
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

  -- Registra histórico
  INSERT INTO team_change_history (user_id, time_id_anterior, time_id_novo)
  VALUES (v_user_id, v_current_time_id, p_time_id);

  -- Atualiza perfil
  UPDATE user_profiles
  SET time_id = p_time_id, updated_at = NOW()
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object('success', true, 'changed', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.change_team(INT) TO authenticated;
