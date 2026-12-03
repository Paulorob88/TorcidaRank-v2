-- ══════════════════════════════════════════════════════════════
-- Migration: demographic + verification fields em user_profiles
-- Data: 2026-06-01
-- ══════════════════════════════════════════════════════════════

-- 1.0 — user_id é PK: adicionar surrogate PK para torná-lo nullable.
--       Preserva FKs e queries existentes (WHERE user_id = ...).
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS id BIGSERIAL;

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS user_profiles_pkey;

ALTER TABLE public.user_profiles
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.user_profiles
  ADD PRIMARY KEY (id);

-- UNIQUE parcial: user_id único quando preenchido (equivale ao antigo PK)
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_profiles_user_id_unique
  ON public.user_profiles(user_id)
  WHERE user_id IS NOT NULL;

-- 1.1 — Campos demográficos e de verificação
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS data_nascimento DATE,
  ADD COLUMN IF NOT EXISTS sexo VARCHAR(20),
  ADD COLUMN IF NOT EXISTS verification_level VARCHAR(20) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20),
  ADD COLUMN IF NOT EXISTS phone_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS device_fingerprint VARCHAR(255),
  ADD COLUMN IF NOT EXISTS origem VARCHAR(20) NOT NULL DEFAULT 'real';

-- 1.2 — Constraints de valores válidos
ALTER TABLE public.user_profiles
  ADD CONSTRAINT check_sexo_valido
  CHECK (sexo IS NULL OR sexo IN ('masculino','feminino','outro','prefiro_nao_informar'));

ALTER TABLE public.user_profiles
  ADD CONSTRAINT check_verification_level_valido
  CHECK (verification_level IN ('unverified','email_verified','phone_verified','identity_verified'));

-- 1.3 — UNIQUE parcial para phone
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_profiles_phone_unique
  ON public.user_profiles(phone)
  WHERE phone IS NOT NULL;

-- 1.4 — Índices auxiliares
CREATE INDEX IF NOT EXISTS idx_user_profiles_verification
  ON public.user_profiles(verification_level);

CREATE INDEX IF NOT EXISTS idx_user_profiles_device
  ON public.user_profiles(device_fingerprint);

CREATE INDEX IF NOT EXISTS idx_user_profiles_origem
  ON public.user_profiles(origem);

-- 1.5 — Coluna origem em fan_count_bairro e fan_count_distrito
ALTER TABLE public.fan_count_bairro
  ADD COLUMN IF NOT EXISTS origem VARCHAR(20) NOT NULL DEFAULT 'real';

ALTER TABLE public.fan_count_distrito
  ADD COLUMN IF NOT EXISTS origem VARCHAR(20) NOT NULL DEFAULT 'real';

CREATE INDEX IF NOT EXISTS idx_fan_count_bairro_origem
  ON public.fan_count_bairro(origem);

CREATE INDEX IF NOT EXISTS idx_fan_count_distrito_origem
  ON public.fan_count_distrito(origem);
