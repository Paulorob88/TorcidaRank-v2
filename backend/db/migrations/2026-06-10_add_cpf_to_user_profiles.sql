-- V-002: coleta obrigatória de CPF no cadastro (AddressScreen).
-- Reverte a decisão "CPF fora da v1 e v1.1" — usuário decidiu coletar
-- CPF + telefone no cadastro para evitar contas duplicadas.
-- phone já tem idx_user_profiles_phone_unique (parcial) desde
-- 2026-06-01_add_demographic_verification_fields.sql, sem mudanças aqui.

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS cpf VARCHAR(11);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_profiles_cpf_format'
  ) THEN
    ALTER TABLE public.user_profiles
      ADD CONSTRAINT chk_user_profiles_cpf_format
      CHECK (cpf IS NULL OR cpf ~ '^[0-9]{11}$');
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_profiles_cpf_unique
  ON public.user_profiles(cpf)
  WHERE cpf IS NOT NULL;
