-- Migration: 2026-06-09_add_logradouro_to_bairros.sql
--
-- Adiciona coluna logradouro à tabela bairros.
--
-- CONTEXTO DO PROBLEMA:
-- O CEP Aberto às vezes retorna coordenadas incorretas para o bairro (ex: CEP
-- 02752-080 / Vila Carbone retornou coords da Zona Leste em vez da Zona Norte).
-- O pipeline enriquecer_bairros_pendentes tenta o reverse geocode nessas coords
-- erradas, o nome não bate, incrementa tentativas e eventualmente marca
-- 'nao_encontrado' — bairro fica invisível no heatmap.
--
-- SOLUÇÃO:
-- O logradouro (rua/avenida) do CEP é uma âncora de geocoding mais estável
-- do que as coords do CEP Aberto: o Nominatim indexa ruas com alta cobertura,
-- mesmo quando não conhece o bairro pelo nome.
--
-- FLUXO COM CORREÇÃO AUTOMÁTICA (enriquecer_bairros_pendentes v4):
--   Estratégia 1: Reverse geocode nas coords atuais → nome bate → OSM ID ✅
--   Estratégia 2: Forward bounded 5km nas coords → nome bate → OSM ID ✅
--   Estratégia 3: Forward UNBOUNDED nome + cidade → detecta coords erradas
--                 → retorna OSM ID + coords corretas (nominatim_corrigido) ✅
--   Estratégia 4: Forward por LOGRADOURO + cidade → rua encontrada
--                 → corrige centroid para coords da rua (nominatim_corrigido)
--                 → reset tentativas=0 → próximo ciclo tenta reverse com sucesso ✅
--
-- Com a Estratégia 4, mesmo bairros não indexados no Nominatim (como Vila Carbone)
-- têm suas coordenadas corrigidas automaticamente via nome da rua do CEP.
-- Zero intervenção manual necessária.

ALTER TABLE public.bairros
  ADD COLUMN IF NOT EXISTS logradouro TEXT;

-- Retroativo: preenche bairro 156982 (Vila Carbone) com logradouro
-- obtido via BrasilAPI para o próximo ciclo já ter a âncora disponível.
UPDATE public.bairros
SET logradouro = 'Rua João Pires Coelho'
WHERE id = 156982
  AND logradouro IS NULL;
