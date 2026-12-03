-- =============================================================
-- 2026-12-04 — resolução de bairro por nome normalizado
-- =============================================================
-- Aprovada pelo Paulo em 2026-12-03. Nova ordem de resolução em
-- buscar_cep e upsert_bairro:
--   1. nome exato normalizado (unaccent + lower + trim) no município  ← NOVO, primeiro
--   2. polígono (find_bairro_by_coords, ponto em geom_poly)
--   3. centroide < 1 km (find_bairro_by_coords, geom)
--   4. criação (precisa_revisao = true)
--
-- Motivo: a coordenada do CEP Aberto pode errar muito (CEP 02752080: o ponto
-- vem na Zona Leste, a 16,6 km do bairro), mas o nome do bairro costuma estar certo.
--
-- Aditiva: cria a extensão unaccent (schema extensions) e duas funções novas.
-- NÃO altera bairros nem user_profiles; bairro_id de usuários existentes fica como está.
-- =============================================================

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- Normalização: sem acento, minúscula, sem espaços nas pontas e com espaços
-- internos colapsados. unaccent de 2 argumentos (dicionário explícito) é
-- determinístico, o que permite IMMUTABLE.
CREATE OR REPLACE FUNCTION public.normalizar_nome_bairro(p_nome text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $function$
  SELECT regexp_replace(
           lower(trim(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_nome, '')))),
           '\s+', ' ', 'g')
$function$;

-- Bairro do município cujo nome normalizado é igual ao informado.
-- Desempate (87 grupos de homônimos só por acento no banco em 2026-12-03, como
-- "Santo Antonio"/"Santo Antônio"):
--   grafia idêntica (sem diferenciar maiúsculas) > tem polígono > tem geom >
--   tem centroide > menor id.
CREATE OR REPLACE FUNCTION public.find_bairro_by_nome(p_nome text, p_municipio_id integer)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT b.id
  FROM public.bairros b
  WHERE b.municipio_id = p_municipio_id
    AND public.normalizar_nome_bairro(b.nome) = public.normalizar_nome_bairro(p_nome)
  ORDER BY (lower(trim(b.nome)) = lower(trim(p_nome))) DESC,
           (b.geom_poly IS NOT NULL) DESC,
           (b.geom IS NOT NULL) DESC,
           (b.centroid_lat IS NOT NULL) DESC,
           b.id
  LIMIT 1
$function$;

-- Só as Edge Functions (service_role) usam.
REVOKE ALL ON FUNCTION public.find_bairro_by_nome(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_bairro_by_nome(text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.normalizar_nome_bairro(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.normalizar_nome_bairro(text) TO service_role;

-- ── Verificação ──────────────────────────────────────────────
-- SELECT public.find_bairro_by_nome('Vila Carbone', 3280);   -- 156982
-- SELECT public.find_bairro_by_nome('vila  carbone ', 3280); -- 156982
-- SELECT public.normalizar_nome_bairro('  Jardim São  José'); -- 'jardim sao jose'
