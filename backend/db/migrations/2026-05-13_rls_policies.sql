-- RLS em tabelas de referência (leitura pública)
ALTER TABLE public.planos              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_cores          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_count_bairro    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_count_distrito  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_count_municipio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_count_estado    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_count_regiao    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.times               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assinaturas         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios            ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leitura_publica" ON public.planos           FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.time_cores       FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.fan_count_bairro    FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.fan_count_distrito  FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.fan_count_municipio FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.fan_count_estado    FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.fan_count_regiao    FOR SELECT USING (true);
CREATE POLICY "leitura_publica" ON public.times               FOR SELECT USING (true);

CREATE POLICY "usuario_ve_propria_assinatura"     ON public.assinaturas FOR SELECT USING (auth.uid() = usuario_id);
CREATE POLICY "usuario_insere_propria_assinatura" ON public.assinaturas FOR INSERT WITH CHECK (auth.uid() = usuario_id);

CREATE POLICY "usuario_ve_proprio"       ON public.usuarios FOR SELECT USING (auth.uid() = id);
CREATE POLICY "usuario_insere_proprio"   ON public.usuarios FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "usuario_atualiza_proprio" ON public.usuarios FOR UPDATE USING (auth.uid() = id);

-- Remove tabelas legadas
DROP TABLE IF EXISTS public.metrica_torcida_regiao CASCADE;
DROP TABLE IF EXISTS public.cores CASCADE;
DROP TABLE IF EXISTS public.distritos CASCADE;
DROP TABLE IF EXISTS public.regioes CASCADE;

-- Corrige função fn_ajustar_fan_counts com joins corretos por id_ibge
CREATE OR REPLACE FUNCTION public.fn_ajustar_fan_counts(
    p_bairro_id INT,
    p_time_id   INT,
    p_delta     INT
)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
    v_distrito_id  INT;
    v_municipio_id INT;
    v_estado_id    INT;
    v_regiao_id    INT;
BEGIN
    SELECT d.id, m.id, e.id, r.id
    INTO v_distrito_id, v_municipio_id, v_estado_id, v_regiao_id
    FROM public.bairros b
    JOIN public.distritos_ibge  d ON d.id_ibge = b.distrito_ibge_id
    JOIN public.municipios_ibge m ON m.id_ibge  = d.municipio_id_ibge
    JOIN public.estados_ibge    e ON e.id_ibge  = m.estado_id_ibge
    JOIN public.regioes_ibge    r ON r.id_ibge  = e.regiao_id_ibge
    WHERE b.id = p_bairro_id;

    INSERT INTO public.fan_count_bairro (bairro_id, time_id, total_torcedores, atualizado_em)
        VALUES (p_bairro_id, p_time_id, GREATEST(0, p_delta), NOW())
    ON CONFLICT (bairro_id, time_id) DO UPDATE
        SET total_torcedores = GREATEST(0, fan_count_bairro.total_torcedores + p_delta),
            atualizado_em    = NOW();

    IF v_distrito_id IS NOT NULL THEN
        INSERT INTO public.fan_count_distrito (distrito_ibge_id, time_id, total_torcedores, atualizado_em)
            VALUES (v_distrito_id, p_time_id, GREATEST(0, p_delta), NOW())
        ON CONFLICT (distrito_ibge_id, time_id) DO UPDATE
            SET total_torcedores = GREATEST(0, fan_count_distrito.total_torcedores + p_delta),
                atualizado_em    = NOW();
    END IF;

    IF v_municipio_id IS NOT NULL THEN
        INSERT INTO public.fan_count_municipio (municipio_ibge_id, time_id, total_torcedores, atualizado_em)
            VALUES (v_municipio_id, p_time_id, GREATEST(0, p_delta), NOW())
        ON CONFLICT (municipio_ibge_id, time_id) DO UPDATE
            SET total_torcedores = GREATEST(0, fan_count_municipio.total_torcedores + p_delta),
                atualizado_em    = NOW();
    END IF;

    IF v_estado_id IS NOT NULL THEN
        INSERT INTO public.fan_count_estado (estado_ibge_id, time_id, total_torcedores, atualizado_em)
            VALUES (v_estado_id, p_time_id, GREATEST(0, p_delta), NOW())
        ON CONFLICT (estado_ibge_id, time_id) DO UPDATE
            SET total_torcedores = GREATEST(0, fan_count_estado.total_torcedores + p_delta),
                atualizado_em    = NOW();
    END IF;

    IF v_regiao_id IS NOT NULL THEN
        INSERT INTO public.fan_count_regiao (regiao_ibge_id, time_id, total_torcedores, atualizado_em)
            VALUES (v_regiao_id, p_time_id, GREATEST(0, p_delta), NOW())
        ON CONFLICT (regiao_ibge_id, time_id) DO UPDATE
            SET total_torcedores = GREATEST(0, fan_count_regiao.total_torcedores + p_delta),
                atualizado_em    = NOW();
    END IF;
END;
$$;
