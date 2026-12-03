-- ============================================================================
-- invite_codes.used_by → auth.users com ON DELETE SET NULL (decisão do Paulo, 2026-12-04)
-- ----------------------------------------------------------------------------
-- A FK não tinha ação: delete_own_account (DELETE FROM auth.users) falharia
-- para quem usou um convite. Com SET NULL o convite continua registrado como
-- usado, sem apontar para a conta apagada. Não altera nenhuma linha agora.
-- Idempotente.
-- ============================================================================

ALTER TABLE public.invite_codes DROP CONSTRAINT IF EXISTS invite_codes_used_by_fkey;
ALTER TABLE public.invite_codes
  ADD CONSTRAINT invite_codes_used_by_fkey
  FOREIGN KEY (used_by) REFERENCES auth.users(id) ON DELETE SET NULL;
