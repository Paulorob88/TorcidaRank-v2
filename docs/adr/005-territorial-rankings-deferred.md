# ADR-005 — territorial_rankings como evolução pós-v1

- **Data:** 2026-06-01
- **Status:** Aceito

---

## Contexto

A arquitetura original previa `territorial_rankings` como fonte primária de leitura
do ranking, populada por `pg_cron` a cada hora com dados de `fan_count_*` agregados,
`dominance` calculado e `rank` pré-calculado por recorte.

Na implementação da v1, a tabela existe no schema mas:
- Nenhum `pg_cron` job a popula (o job `recalcular-heatmap-horario` popula `heatmap_cache`, não `territorial_rankings`)
- 0 rows em produção
- Nenhuma função SQL mantém a tabela atualizada

O `RankingScreen` da v1 lê diretamente de `fan_count_municipio` com join em
`municipios_ibge`, `estados_ibge` e `times`, com ordenação calculada em tempo de query.

---

## Decisão

Na v1, o `RankingScreen` lê diretamente de `fan_count_municipio`.

`territorial_rankings` fica como tabela morta na v1 e será ativada em v1.x quando:

1. Volume de cadastros justificar pré-computação periódica (referência: > 10.000 usuários ativos)
2. Houver necessidade de campos derivados (`rank`, `dominance`, percentual regional)
   que ficaria custoso calcular em tempo de query
3. O p95 do `RankingScreen` ultrapassar 800ms

---

## Consequências

### Positivas

- v1 entrega sem dependência de job assíncrono
- Sem lag entre cadastro e visualização no ranking (trigger atualiza `fan_count_*` imediatamente)
- Menos complexidade operacional na v1

### Negativas

- Cada acesso ao `RankingScreen` executa window function sobre `fan_count_municipio`
  (custo de query maior que SELECT em tabela pré-computada)
- Sem campo `dominance` pré-calculado — percentual de dominância por cidade não exibido na v1
- Quando volume crescer, será necessário criar o job que popula `territorial_rankings`
  ou aceitar latência crescente

---

## Trigger para revisão

- > 10.000 usuários ativos cadastrados, **OU**
- p95 do `RankingScreen` > 800ms, **OU**
- Necessidade de exibir `dominance` histórica (séries temporais)
