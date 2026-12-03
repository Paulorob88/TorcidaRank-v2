-- ══════════════════════════════════════════════════════════════
-- Migration: invite_codes — beta fechado por convites
-- Data: 2026-06-10
-- ══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.invite_codes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code       VARCHAR(20) UNIQUE NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  used_by    UUID REFERENCES auth.users(id),
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

-- SELECT público: RegisterScreen valida o código antes do signUp,
-- quando o cliente ainda está no papel `anon` (sem sessão).
DROP POLICY IF EXISTS "invite_codes_select_publico" ON public.invite_codes;
CREATE POLICY "invite_codes_select_publico"
  ON public.invite_codes FOR SELECT
  USING (true);

-- Resgate atômico do código — chamado pelo app logo após o signUp,
-- quando auth.uid() já está disponível (usuário autenticado).
-- SECURITY DEFINER: evita expor UPDATE direto a anon/authenticated,
-- o que permitiria a qualquer usuário marcar códigos de terceiros como usados.
CREATE OR REPLACE FUNCTION public.redeem_invite_code(p_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INT;
BEGIN
  UPDATE public.invite_codes
     SET used = true, used_by = auth.uid(), used_at = now()
   WHERE code = p_code AND used = false;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.redeem_invite_code(TEXT) TO authenticated;

-- Seed: 50 códigos de teste para o beta fechado (formato TORCIDA-XXXXXX).
INSERT INTO public.invite_codes (code)
SELECT 'TORCIDA-' || upper(substr(md5(random()::text || gs::text), 1, 6))
FROM generate_series(1, 50) AS gs
WHERE NOT EXISTS (SELECT 1 FROM public.invite_codes);
