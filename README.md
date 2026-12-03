# TorcidaRank v2

O mapa das torcidas de futebol do Brasil — versão web.

O torcedor se cadastra com o CEP e o time do coração e vê o mapa de calor das torcidas,
com drill-down estado → município → distrito → bairro, ranking territorial e estatísticas.

## Stack

- **Front:** React + Vite + TypeScript, MapLibre GL JS (basemap MapTiler)
- **Hospedagem:** Cloudflare Workers (static assets)
- **Backend:** Supabase (PostgreSQL + PostGIS, Auth, Edge Functions, pg_cron)

## Começando

```bash
cp .env.example .env.local
npm install
npm run dev
```

Deploy: `npm run deploy` (requer `wrangler login`).

## Estrutura

```
src/                 app web
backend/db/          migrations e schema do Supabase
supabase/functions/  Edge Functions
scripts/             pipeline de geodados IBGE/OSM (Dart)
docs/                produto, arquitetura, operação, ADRs
design/reference/    protótipo visual das telas
```

Regras de trabalho e contexto completo: [`CLAUDE.md`](CLAUDE.md).

Sucessor de `TorcidaRank-app-v1` (Flutter, congelado).
