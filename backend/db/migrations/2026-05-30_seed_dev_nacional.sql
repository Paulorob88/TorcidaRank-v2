-- SEED DEV: cobertura nacional com capitais de todos os estados
-- 29 cidades, ~169k torcedores, distribuição realista por time
-- Remover: DELETE FROM fan_count_municipio WHERE origem = 'seed_dev';

DELETE FROM fan_count_municipio WHERE origem = 'seed_dev';

INSERT INTO fan_count_municipio (municipio_ibge_id, time_id, total_torcedores, atualizado_em, origem) VALUES
-- SP (3280) 32k, RJ (2693) 29.3k, BH (1760) 11.4k, POA (4382) 16.5k
-- Campinas (2826) 12k, Ribeirão Preto (3205) 6k, Curitiba (3456) 9.5k
-- Brasília (10021) 6.6k, Fortaleza (5400) 5.1k, Salvador (1613) 6.2k
-- Recife (1047) 6.4k, Goiânia (9869) 3.3k, Manaus (112) 2.1k
-- Belém (170) 3k, Florianópolis (3849) 3.2k, São Luís (5086) 1.4k
-- Campo Grande (9573) 2.4k, Cuiabá (9671) 1.9k, Natal (614) 1.3k
-- João Pessoa (788) 1.4k, Teresina (5333) 1k, Vitória (2625) 1.4k
-- Aracaju (1205) 1k, Maceió (1147) 800, Porto Velho (17) 900
-- Boa Vista (139) 600, Rio Branco (67) 900, Macapá (304) 650, Palmas (444) 900
(3280,9,12000,now(),'seed_dev'),(3280,2,8500,now(),'seed_dev'),(3280,6,5500,now(),'seed_dev'),
(3280,17,2000,now(),'seed_dev'),(3280,5,1800,now(),'seed_dev'),(3280,1,700,now(),'seed_dev'),
(3280,14,500,now(),'seed_dev'),(3280,11,500,now(),'seed_dev'),(3280,15,300,now(),'seed_dev'),
(3280,4,200,now(),'seed_dev'),
(2693,5,15000,now(),'seed_dev'),(2693,11,5000,now(),'seed_dev'),(2693,14,4000,now(),'seed_dev'),
(2693,1,3500,now(),'seed_dev'),(2693,9,1800,now(),'seed_dev'),
(1760,15,8000,now(),'seed_dev'),(1760,5,1500,now(),'seed_dev'),(1760,9,900,now(),'seed_dev'),
(1760,4,600,now(),'seed_dev'),(1760,2,400,now(),'seed_dev'),
(4382,13,8000,now(),'seed_dev'),(4382,4,7000,now(),'seed_dev'),(4382,5,1000,now(),'seed_dev'),
(4382,9,500,now(),'seed_dev'),
(2826,9,4500,now(),'seed_dev'),(2826,2,3200,now(),'seed_dev'),(2826,6,2000,now(),'seed_dev'),
(2826,17,1000,now(),'seed_dev'),(2826,5,700,now(),'seed_dev'),(2826,15,300,now(),'seed_dev'),
(2826,1,200,now(),'seed_dev'),(2826,11,100,now(),'seed_dev'),
(3205,9,2000,now(),'seed_dev'),(3205,6,1500,now(),'seed_dev'),(3205,2,1200,now(),'seed_dev'),
(3205,17,600,now(),'seed_dev'),(3205,5,400,now(),'seed_dev'),(3205,15,200,now(),'seed_dev'),
(3205,1,100,now(),'seed_dev'),
(3456,24,6000,now(),'seed_dev'),(3456,2,1500,now(),'seed_dev'),(3456,9,1200,now(),'seed_dev'),
(3456,5,800,now(),'seed_dev'),
(10021,5,3000,now(),'seed_dev'),(10021,9,1800,now(),'seed_dev'),(10021,2,1200,now(),'seed_dev'),
(10021,11,600,now(),'seed_dev'),
(5400,3,4000,now(),'seed_dev'),(5400,5,700,now(),'seed_dev'),(5400,9,400,now(),'seed_dev'),
(1613,8,5000,now(),'seed_dev'),(1613,5,800,now(),'seed_dev'),(1613,11,400,now(),'seed_dev'),
(1047,20,5000,now(),'seed_dev'),(1047,5,1000,now(),'seed_dev'),(1047,9,400,now(),'seed_dev'),
(9869,5,1500,now(),'seed_dev'),(9869,9,1200,now(),'seed_dev'),(9869,6,600,now(),'seed_dev'),
(112,5,1400,now(),'seed_dev'),(112,9,700,now(),'seed_dev'),
(170,5,2000,now(),'seed_dev'),(170,9,700,now(),'seed_dev'),(170,2,300,now(),'seed_dev'),
(3849,13,1200,now(),'seed_dev'),(3849,4,1000,now(),'seed_dev'),(3849,5,600,now(),'seed_dev'),
(3849,2,400,now(),'seed_dev'),
(5086,5,1000,now(),'seed_dev'),(5086,9,400,now(),'seed_dev'),
(9573,5,1200,now(),'seed_dev'),(9573,9,800,now(),'seed_dev'),(9573,2,400,now(),'seed_dev'),
(9671,5,1000,now(),'seed_dev'),(9671,9,600,now(),'seed_dev'),(9671,2,300,now(),'seed_dev'),
(614,5,800,now(),'seed_dev'),(614,9,300,now(),'seed_dev'),(614,20,200,now(),'seed_dev'),
(788,5,800,now(),'seed_dev'),(788,20,400,now(),'seed_dev'),(788,9,200,now(),'seed_dev'),
(5333,5,700,now(),'seed_dev'),(5333,9,300,now(),'seed_dev'),
(2625,5,900,now(),'seed_dev'),(2625,9,500,now(),'seed_dev'),
(1205,5,700,now(),'seed_dev'),(1205,9,300,now(),'seed_dev'),
(1147,5,600,now(),'seed_dev'),(1147,9,200,now(),'seed_dev'),
(17,5,600,now(),'seed_dev'),(17,9,300,now(),'seed_dev'),
(139,5,400,now(),'seed_dev'),(139,9,200,now(),'seed_dev'),
(67,5,600,now(),'seed_dev'),(67,9,300,now(),'seed_dev'),
(304,5,500,now(),'seed_dev'),(304,9,150,now(),'seed_dev'),
(444,5,600,now(),'seed_dev'),(444,9,300,now(),'seed_dev')
ON CONFLICT DO NOTHING;
