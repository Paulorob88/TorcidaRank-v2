-- RPCs gratuitas: total de torcedores (todos os times) por nível
CREATE OR REPLACE FUNCTION public.rpc_total_torcedores_bairro(p_bairro_id INT)
RETURNS INT LANGUAGE sql STABLE AS $$
    SELECT COALESCE(SUM(total_torcedores), 0)::INT
    FROM public.fan_count_bairro WHERE bairro_id = p_bairro_id;
$$;

CREATE OR REPLACE FUNCTION public.rpc_total_torcedores_municipio(p_municipio_id INT)
RETURNS INT LANGUAGE sql STABLE AS $$
    SELECT COALESCE(SUM(total_torcedores), 0)::INT
    FROM public.fan_count_municipio WHERE municipio_ibge_id = p_municipio_id;
$$;

CREATE OR REPLACE FUNCTION public.rpc_total_torcedores_estado(p_estado_id INT)
RETURNS INT LANGUAGE sql STABLE AS $$
    SELECT COALESCE(SUM(total_torcedores), 0)::INT
    FROM public.fan_count_estado WHERE estado_ibge_id = p_estado_id;
$$;

-- RPCs premium: filtro por time específico
CREATE OR REPLACE FUNCTION public.rpc_torcedores_por_time_bairro(p_bairro_id INT, p_time_id INT)
RETURNS INT LANGUAGE sql STABLE AS $$
    SELECT COALESCE(total_torcedores, 0)::INT
    FROM public.fan_count_bairro
    WHERE bairro_id = p_bairro_id AND time_id = p_time_id;
$$;

-- RPCs premium: ranking de times por território
CREATE OR REPLACE FUNCTION public.rpc_ranking_times_bairro(p_bairro_id INT, p_limit INT DEFAULT 10)
RETURNS TABLE (time_id INT, time_nome TEXT, total_torcedores INT, posicao INT)
LANGUAGE sql STABLE AS $$
    SELECT fcb.time_id, t.nome, fcb.total_torcedores,
           ROW_NUMBER() OVER (ORDER BY fcb.total_torcedores DESC)::INT
    FROM public.fan_count_bairro fcb
    JOIN public.times t ON t.id = fcb.time_id
    WHERE fcb.bairro_id = p_bairro_id AND fcb.total_torcedores > 0
    ORDER BY fcb.total_torcedores DESC LIMIT p_limit;
$$;

CREATE OR REPLACE FUNCTION public.rpc_ranking_times_estado(p_estado_id INT, p_limit INT DEFAULT 10)
RETURNS TABLE (time_id INT, time_nome TEXT, total_torcedores INT, posicao INT)
LANGUAGE sql STABLE AS $$
    SELECT fce.time_id, t.nome, fce.total_torcedores,
           ROW_NUMBER() OVER (ORDER BY fce.total_torcedores DESC)::INT
    FROM public.fan_count_estado fce
    JOIN public.times t ON t.id = fce.time_id
    WHERE fce.estado_ibge_id = p_estado_id AND fce.total_torcedores > 0
    ORDER BY fce.total_torcedores DESC LIMIT p_limit;
$$;
