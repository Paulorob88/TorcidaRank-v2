# CONTEXT — estado de handoff

## 2026-12-02 — criação do projeto v2

- Projeto criado com Vite + React 19 + TypeScript, MapLibre GL JS, supabase-js,
  react-router-dom e wrangler. Build e lint passando.
- Tela inicial é só a marca (nenhuma funcionalidade ainda).
- Copiados da v1: `backend/db/` (43 migrations + schema/queries/seed), 3 Edge Functions,
  `scripts/` do pipeline IBGE/OSM, `docs/` + ADRs, referência de design v2,
  contorno do Brasil (convertido para GeoJSON).
- **Não** copiados: Flutter, Android/iOS, Firebase, telas de telefone/SMS,
  `design_handoff_v1`, workflows de CI/release da v1 (o `deploy-supabase.yml` da v1
  usava `supabase db push`, que lê `supabase/migrations/` e não `backend/db/migrations/`).
- Supabase `vdxujzpdgmwbkfwlsnss` ativo (ACTIVE_HEALTHY em 2026-12-02); banco não alterado.

## Decisões tomadas

- Stack: React + Vite + TS + MapLibre GL JS, Cloudflare Workers (static assets), mesmo Supabase.
- Repositório próprio `TorcidaRank-v2`; migrations e Edge Functions passam a viver aqui.
- Fluxo de bairro da v1 mantido (resolução espacial → nome → criação, ADR-003/004).
- Consulta ao CEP Aberto sai do cliente e vai para a Edge Function (token não pode ir ao navegador).

## Pendentes de decisão

- Domínio: `app.torcidarank.com.br` ou raiz `torcidarank.com.br`.
- Fonte de coordenada do CEP: manter CEP Aberto, ativar Google Geocoding (código já existe em
  `scripts/validar_bairros_pendentes.dart`) ou avaliar CNEFE/IBGE.
- Uso da Malha de Bairros IBGE 2022 para completar polígonos onde o OSM falha.
