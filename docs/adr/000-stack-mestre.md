# ADR-000 — Stack Mestre do TorcidaRank

- **Data:** 2026-04-21
- **Status:** Aceito

---

## Contexto

O TorcidaRank é um app map-first para visualização territorial de torcidas de futebol.
As restrições de partida eram:

- Custo zero até ~10k MAU (MVP bootstrapped, sem funding inicial).
- Mapa interativo com drilldown geográfico como protagonista da experiência.
- Um único desenvolvedor para frontend + backend + geodados + infra no MVP.
- Base de dados geoespacial (hierarquia IBGE + bairros OSM + heatmap) desde o dia um.
- Time-to-market curto: semanas, não meses.

A decisão de stack é transversal a todas as outras ADRs deste projeto. Ela precisa ser
registrada antes das decisões específicas por camada.

---

## Decisão

Adotar a seguinte stack:

| Camada | Tecnologia | Versão |
|---|---|---|
| App mobile | Flutter | 3.x |
| Linguagem | Dart | 3.x |
| Camada de mapa | MapLibre GL (maplibre_gl) | 0.26.0 |
| Tiles / estilo | MapTiler streets-v2-dark | — |
| Backend / BaaS | Supabase | cloud |
| Banco de dados | PostgreSQL (via Supabase) | 17.6.1 |
| Extensão geo | PostGIS | 3.3.7 |
| Auth | Supabase Auth (email + Google) | — |
| API REST | PostgREST (embutido no Supabase) | — |
| Escritas privilegiadas | Supabase Edge Functions (Deno) | — |
| Scripts de importação | Dart standalone (sem supabase_flutter) | — |
| CI / Deploy | GitHub Actions | — |

MapLibre foi a única diretriz técnica fixada antes desta decisão — toda a stack ao redor
foi escolhida para suportá-la (ver `docs/produto.md §5`).

---

## Consequências

### Positivas

- Custo zero até ~10k MAU: Supabase Free + MapTiler free tier cobrem o MVP inteiro.
- Auth, PostgREST, Storage e Edge Functions incluídos no Supabase — sem serviços extras.
- Flutter entrega Android + iOS em um único codebase; `maplibre_gl` tem o melhor suporte
  Flutter para MapLibre entre os wrappers disponíveis.
- PostGIS desde o primeiro dia: queries geoespaciais nativas sem overhead de serviço externo.
- Dart standalone para scripts de importação: mesma linguagem do frontend, sem Node.js ou Python.

### Negativas / Riscos

- **Supabase free tier dorme** após 7 dias sem atividade — mitigar com cron de ping antes do
  lançamento (ver ADR-003 Supabase como backend MVP, inline em `docs/arquitetura.md`).
- **`maplibre_gl` 0.26** tem bugs conhecidos no Android + Flutter ≥ 3.19 (ver ADR-005 inline).
  Workaround via GestureDetector universal foi necessário.
- **Vendor lock no Supabase**: migração para outro backend exigiria reescrita de Auth, RLS e
  Edge Functions. Aceitável para o MVP; revisar se o produto escalar além de 100k MAU.
- **Duas tabelas de times** (`teams` UUID/EN e `times` int/PT) coexistem por decisão histórica
  — dívida arquitetural a unificar (ver TODO.md — Dívida arquitetural).
