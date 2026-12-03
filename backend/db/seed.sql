-- ============================================================================
-- TorcidaRank — Seed de desenvolvimento
-- ----------------------------------------------------------------------------
-- Massa de dados mínima para validar o schema e viabilizar o desenvolvimento
-- do frontend (mapa, rankings, perfil do usuário).
--
-- Pré-requisito: schema.sql já foi executado.
--
-- Esta seed é IDEMPOTENTE quando executada em banco limpo. Se o banco já
-- contiver os dados (unique constraints violadas), re-execute em outro banco
-- ou trunque as tabelas antes.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Paises
-- ----------------------------------------------------------------------------
INSERT INTO paises (nome, codigo_iso) VALUES
('Brasil', 'BRA'),
('Argentina', 'ARG')
ON CONFLICT (nome) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Estados
-- IDs esperados (ordem de inserção a partir de banco limpo):
--   1 -> RJ (Brasil)
--   2 -> SP (Brasil)
--   3 -> BA (Buenos Aires, Argentina)
-- ----------------------------------------------------------------------------
INSERT INTO estados (nome, sigla, pais_id, geojson) VALUES
('Rio de Janeiro', 'RJ', 1, NULL),
('São Paulo', 'SP', 1, NULL),
('Buenos Aires', 'BA', 2, NULL)
ON CONFLICT (nome, pais_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Cidades
-- IDs esperados:
--   1 -> Rio de Janeiro (RJ)
--   2 -> Niterói       (RJ)
--   3 -> São Paulo     (SP)
--   4 -> Campinas      (SP)
--   5 -> Buenos Aires  (BA)
-- ----------------------------------------------------------------------------
INSERT INTO cidades (nome, estado_id, geojson) VALUES
('Rio de Janeiro', 1, NULL),
('Niterói', 1, NULL),
('São Paulo', 2, NULL),
('Campinas', 2, NULL),
('Buenos Aires', 3, NULL)
ON CONFLICT (nome, estado_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Regiões (bairros)
-- IDs esperados:
--   1 -> Copacabana (Rio de Janeiro)
--   2 -> Icaraí     (Niterói)
--   3 -> Pinheiros  (São Paulo)
--   4 -> Centro     (Buenos Aires)
-- ----------------------------------------------------------------------------
INSERT INTO regioes (nome, cidade_id, geojson, centroid_lat, centroid_lon) VALUES
('Copacabana', 1, NULL, -22.971964, -43.182570),
('Icaraí', 2, NULL, -22.903450, -43.099230),
('Pinheiros', 3, NULL, -23.567776, -46.693430),
('Centro', 5, NULL, -34.603684, -58.381559)
ON CONFLICT (nome, cidade_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Times
-- IDs esperados:
--   1 -> Flamengo
--   2 -> Fluminense
--   3 -> Vasco da Gama
--   4 -> São Paulo FC
--   5 -> Palmeiras
--   6 -> Boca Juniors
-- ----------------------------------------------------------------------------
INSERT INTO times (nome, sigla, estado_id, descricao) VALUES
('Flamengo', 'FLA', 1, 'Clube de Regatas do Flamengo'),
('Fluminense', 'FLU', 1, 'Fluminense Football Club'),
('Vasco da Gama', 'VAS', 1, 'Club de Regatas Vasco da Gama'),
('São Paulo FC', 'SPFC', 2, 'São Paulo Futebol Clube'),
('Palmeiras', 'PAL', 2, 'Sociedade Esportiva Palmeiras'),
('Boca Juniors', 'BOC', 3, 'Club Atlético Boca Juniors')
ON CONFLICT (nome) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Cores (1:1 com times)
-- ----------------------------------------------------------------------------
INSERT INTO cores (time_id, cor_primaria, cor_secundaria) VALUES
(1, '#F40009', '#000000'),
(2, '#008B42', '#FFFFFF'),
(3, '#1C2354', '#FFFFFF'),
(4, '#D80027', '#FFFFFF'),
(5, '#198C19', '#FFFFFF'),
(6, '#003087', '#FFD100')
ON CONFLICT (time_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Usuários (UUID gerado pelo banco)
-- ----------------------------------------------------------------------------
INSERT INTO usuarios (id, nome, email, time_id, regiao_id, cep, cidade_id, estado_id, pais_id) VALUES
(gen_random_uuid(), 'João Silva', 'joao@example.com', 1, 1, '22060-001', 1, 1, 1),
(gen_random_uuid(), 'Maria Souza', 'maria@example.com', 2, 2, '24210-485', 2, 1, 1),
(gen_random_uuid(), 'Carlos Perez', 'carlos@example.com', 4, 3, '05422-000', 3, 2, 1),
(gen_random_uuid(), 'Ana Torres', 'ana.torres@example.com', 5, 3, '05422-111', 3, 2, 1),
(gen_random_uuid(), 'Luciana Dias', 'luciana@example.com', 6, 4, '1000', 5, 3, 2)
ON CONFLICT (email) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Métricas iniciais de torcida por região (recorte "regiao" = bairro)
-- ----------------------------------------------------------------------------
INSERT INTO metrica_torcida_regiao (time_id, regiao_tipo, regiao_id, total_torcedores) VALUES
(1, 'regiao', 1, 12345),
(2, 'regiao', 2, 6222),
(3, 'regiao', 3, 953),
(4, 'regiao', 3, 4210),
(5, 'regiao', 3, 9100),
(6, 'regiao', 4, 8300)
ON CONFLICT (time_id, regiao_tipo, regiao_id) DO NOTHING;

-- ============================================================================
-- Fim da seed.
-- ============================================================================
