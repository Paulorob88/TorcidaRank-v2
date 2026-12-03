-- ============================================================================
-- TorcidaRank — Queries de exemplo
-- ----------------------------------------------------------------------------
-- Consultas de referência para validar o schema, apoiar o frontend Flutter
-- e servir de documentação executável.
--
-- Todas as queries pressupõem que schema.sql + seed.sql foram executados.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Dados consolidados de usuários (perfil + time + localização hierárquica)
-- ----------------------------------------------------------------------------
SELECT
    u.nome AS usuario,
    u.email,
    u.cep,
    t.nome AS time,
    r.nome AS regiao,
    c.nome AS cidade,
    e.nome AS estado,
    p.nome AS pais
FROM usuarios AS u
LEFT JOIN times AS t ON u.time_id = t.id
LEFT JOIN regioes AS r ON u.regiao_id = r.id
LEFT JOIN cidades AS c ON u.cidade_id = c.id
LEFT JOIN estados AS e ON u.estado_id = e.id
LEFT JOIN paises AS p ON u.pais_id = p.id
ORDER BY u.data_cadastro;

-- ----------------------------------------------------------------------------
-- 2) Total de torcedores por time em cada região (bairro)
-- ----------------------------------------------------------------------------
SELECT
    t.nome AS time,
    r.nome AS regiao,
    m.total_torcedores
FROM metrica_torcida_regiao AS m
LEFT JOIN times AS t ON m.time_id = t.id
LEFT JOIN regioes AS r ON m.regiao_id = r.id
WHERE m.regiao_tipo = 'regiao'
ORDER BY m.total_torcedores DESC;

-- ----------------------------------------------------------------------------
-- 3) Listar todos os times com estado de origem e cores
-- ----------------------------------------------------------------------------
SELECT
    t.nome AS time,
    t.sigla,
    e.sigla AS estado_origem,
    c.cor_primaria,
    c.cor_secundaria
FROM times AS t
INNER JOIN estados AS e ON t.estado_id = e.id
LEFT JOIN cores AS c ON t.id = c.time_id
ORDER BY t.nome;

-- ----------------------------------------------------------------------------
-- 4) Regiões com suas cidades e GeoJSON (payload para o mapa)
-- ----------------------------------------------------------------------------
SELECT
    r.id AS regiao_id,
    r.nome AS regiao,
    c.nome AS cidade,
    r.centroid_lat,
    r.centroid_lon,
    r.geojson
FROM regioes AS r
LEFT JOIN cidades AS c ON r.cidade_id = c.id
ORDER BY c.nome, r.nome;

-- ----------------------------------------------------------------------------
-- 5) Ranking de times em uma região específica (ex.: Pinheiros, regiao_id = 3)
--    Padrão da query usada pelo app quando o usuário entra em "drilldown bairro".
-- ----------------------------------------------------------------------------
SELECT
    t.nome AS time,
    t.sigla,
    m.total_torcedores,
    RANK() OVER (ORDER BY m.total_torcedores DESC) AS posicao
FROM metrica_torcida_regiao AS m
INNER JOIN times AS t ON m.time_id = t.id
WHERE
    m.regiao_tipo = 'regiao'
    AND m.regiao_id = 3
ORDER BY m.total_torcedores DESC;

-- ----------------------------------------------------------------------------
-- 6) Time dominante por bairro (top-1 de cada região)
--    Útil para colorir o mapa com o "dono territorial" de cada bairro.
-- ----------------------------------------------------------------------------
SELECT DISTINCT ON (m.regiao_id)
    r.id AS regiao_id,
    r.nome AS regiao,
    t.nome AS time_dominante,
    m.total_torcedores
FROM metrica_torcida_regiao AS m
INNER JOIN regioes AS r ON m.regiao_id = r.id
INNER JOIN times AS t ON m.time_id = t.id
WHERE m.regiao_tipo = 'regiao'
ORDER BY m.regiao_id ASC, m.total_torcedores DESC;

-- ----------------------------------------------------------------------------
-- 7) Agregação: total de torcedores de cada time por cidade
--    (soma métricas de bairros que pertencem à mesma cidade)
-- ----------------------------------------------------------------------------
SELECT
    c.nome AS cidade,
    t.nome AS time,
    SUM(m.total_torcedores) AS torcedores_na_cidade
FROM metrica_torcida_regiao AS m
INNER JOIN regioes AS r ON m.regiao_id = r.id
INNER JOIN cidades AS c ON r.cidade_id = c.id
INNER JOIN times AS t ON m.time_id = t.id
WHERE m.regiao_tipo = 'regiao'
GROUP BY c.nome, t.nome
ORDER BY c.nome ASC, torcedores_na_cidade DESC;

-- ----------------------------------------------------------------------------
-- 8) Contagem de usuários cadastrados por time (popularidade real do app)
-- ----------------------------------------------------------------------------
SELECT
    t.nome AS time,
    COUNT(u.id) AS usuarios_cadastrados
FROM times AS t
LEFT JOIN usuarios AS u ON t.id = u.time_id
GROUP BY t.nome
ORDER BY usuarios_cadastrados DESC, t.nome ASC;

-- ============================================================================
-- Fim das queries de exemplo.
-- ============================================================================
