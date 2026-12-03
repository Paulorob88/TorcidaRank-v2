-- Corrige ambiguidade de overload em public.heatmap_por_viewport.
--
-- A migration 2026-06-18_sexo_filter.sql criou uma nova versão da função
-- com p_sexo (8 parâmetros) via CREATE OR REPLACE, mas não removeu a
-- versão anterior de 7 parâmetros (criada em 2026-06-09, sem p_sexo).
-- Como CREATE OR REPLACE só substitui uma função de mesma assinatura,
-- as duas versões passaram a coexistir no banco. Toda chamada do
-- frontend que não informa p_sexo (7 argumentos nomeados) ficou
-- ambígua entre as duas, causando PGRST203 ("Could not choose the best
-- candidate function") e quebrando o heatmap do Mapa em produção
-- (confirmado em 2026-06-24 ao rodar o app no device físico).
--
-- Fix: remover a versão de 7 parâmetros. A versão de 8 parâmetros tem
-- p_sexo DEFAULT NULL, então chamadas sem p_sexo continuam funcionando
-- exatamente como antes (retrocompatível).

DROP FUNCTION IF EXISTS public.heatmap_por_viewport(
    double precision, double precision, double precision,
    double precision, double precision, integer, text
);
