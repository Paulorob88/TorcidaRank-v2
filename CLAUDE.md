# TorcidaRank v2 — contexto para o Claude Code

> **LEITURA OBRIGATÓRIA ANTES DE QUALQUER FASE DE IMPLEMENTAÇÃO**
>
> Antes de propor ou implementar qualquer coisa, ler integralmente:
> - Este `CLAUDE.md` — convenções, restrições e estado atual
> - `CONTEXT.md` — estado de handoff da última sessão
> - `TODO.md` — trabalho em andamento
> - `docs/produto.md`, `docs/arquitetura.md`, `docs/operacao.md` — herdados da v1
> - Todos os arquivos em `docs/adr/` — decisões arquiteturais
>
> Cruzar TODAS as decisões da sessão com esses documentos ANTES de escrever código.
> Para cada decisão, declarar: ALINHADO / DIVERGÊNCIA / SILÊNCIO / CONTRADIZ-DOC.
> Em caso de DIVERGÊNCIA ou CONTRADIZ-DOC, parar e reportar ao usuário antes de prosseguir.

## O que é

Versão **web** do TorcidaRank (site instalável no celular), sucessora do app Flutter
`TorcidaRank-app-v1` (congelado em 2026-12-01 por falta de recursos para publicar nas lojas).
Site premium para desktop e celular (não um app portado). Mapa de calor e rankings são
**públicos**; o cadastro (CEP + time) serve para participar, filtrar, comparar e ter perfil.
Drill-down estado → município → distrito → bairro, ranking e estatísticas.

## Stack (aprovada em 2026-12-02)

| Camada | Tecnologia |
|---|---|
| Front | React 19 + Vite + TypeScript |
| Mapa | MapLibre GL JS + MapTiler (basemap) |
| Hospedagem | Cloudflare Workers com static assets (`wrangler.jsonc`) em **https://torcidarank.com.br** (www → raiz, 301) |
| Backend | Supabase `vdxujzpdgmwbkfwlsnss` — PostgreSQL + PostGIS, Auth, Edge Functions, pg_cron |
| E-mail | Resend (SMTP já configurado no Supabase) |
| Geodados | IBGE + OpenStreetMap (Overpass/Nominatim) + CEP Aberto |

## Estrutura do repositório

| Pasta | Conteúdo | Origem |
|---|---|---|
| `src/` | App web | novo |
| `src/styles/tokens.css` | Tokens v2 "Premium Dark" | `colors.dart`/`app_theme.dart` da v1 |
| `src/data/brazil-border.json` | Contorno do Brasil (Natural Earth 1:110m) | `brazil_border.dart` da v1 |
| `backend/db/` | Migrations, schema, queries, seed | v1 (fonte da verdade do banco agora é este repo) |
| `supabase/functions/` | Edge Functions `buscar_cep` (CEP → bairro, usada pelo site), `upsert_bairro`, `enriquecer_bairros_pendentes`, `popular_geom_poly_bairros` | v1 + nova |
| `scripts/` | Pipeline IBGE/OSM em Dart standalone (manutenção do banco) | v1 |
| `docs/`, `docs/adr/` | Produto, arquitetura, operação, ADRs 000–005 | v1 |
| `docs/v1/` | `CHANGELOG.md` e `V1_LIMITATIONS.md` da v1 (histórico, só leitura) | v1 |
| `docs/ux-site.md` | **Fonte da verdade visual** do site (sitemap, fluxos, wireframes, decisões) — desde 2026-12-03 | novo |
| `design/reference/` | Protótipo React das telas do app (`screens-v2.jsx`) — só referência de identidade (cores, tipografia, monogramas) | v1 |

## Como rodar

```bash
cp .env.example .env.local   # preencher chaves públicas
npm install
npm run dev        # desenvolvimento (Vite)
npm run build      # tsc + vite build → dist/
npm run lint       # oxlint
npm run preview    # build + wrangler dev (simula o Cloudflare)
npm run deploy     # build + wrangler deploy
```

## Domínio (decidido em 2026-12-03)

- Site na raiz **https://torcidarank.com.br**; `www` redireciona para a raiz (Redirect Rule da
  zona, passo a passo em `docs/operacao.md`). Rotas em `wrangler.jsonc` (`custom_domain`).
- URL base dos redirects de Auth (`emailRedirectTo`) vem de `VITE_SITE_URL`:
  `.env.production` (commitado) = `https://torcidarank.com.br`; `.env.local` = `http://localhost:5173`.
- Política de Privacidade pública em `/privacidade`; contato `noreply@torcidarank.com.br`.
- Não alterar DNS nem registros de e-mail (MX, SPF, DKIM, DMARC do Resend).

## Acesso e conta (decidido em 2026-12-04)

- **Login e cadastro só com Google**, só contas **@gmail.com**. Garantia no servidor: hook "before user created"
  `public.hook_cadastro_so_gmail` + trigger `trg_cadastro_so_gmail` em `auth.users`. Não há e-mail/senha,
  código de 6 dígitos nem recuperação de senha (`/recuperar-senha` → `/entrar`).
- **Públicas:** `/` (vitrine: hero, mapa do hero, Ranking de times, CTA), `/privacidade`, `/entrar`, `/cadastro`.
- **Exigem login com cadastro completo** (`RotaLogada`): `/mapa`, `/ranking`, `/ranking/panorama`, `/times`,
  `/times/:slug`, `/comparar`, `/perfil`. Sem login → `/entrar` e volta à página depois; cadastro incompleto
  → etapa que falta (endereço → time).

## Modo de trabalho atual (desde 2026-12-03)

- Decidir pelo `docs/ux-site.md` e pelo `docs/decisoes.md` sem perguntar; o que eles não cobrem, escolher a opção
  mais simples e acessível e registrar em `docs/decisoes.md` (data | decisão | motivo).
- Parar só para: operação destrutiva ou que altere dados existentes no banco; algo que gere custo; algo que só o
  Paulo pode fazer (vai para "Precisa do Paulo" no `TODO.md`).
- Trabalho em branch de feature (hoje `feat/site-premium`), commit e push por item. **Merge em `develop`/`main`
  só com aprovação do Paulo.** Nunca `push --force` nem `reset --hard`.

## Convenções

- **Idioma:** sempre português — mensagens, commits, comentários, CLI.
- **Migrations:** `backend/db/migrations/`, idempotentes, formato `AAAA-MM-DD_nome.sql`.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- **Branches:** trabalho em `develop`, merge para `main` quando estável.
- **Coords novas:** `geography(Point, 4326)` com índice GiST.
- **SQL:** delimitador `$function$` consistente; RPCs que retornam JSONB via `SELECT public.fn(...)`;
  conferir nomes de colunas em `information_schema.columns` antes de escrever queries.

## Regras de trabalho (herdadas da v1)

- Toda decisão arquitetural exige aprovação explícita antes da execução.
- Uma alteração de arquivo por vez, com diff completo, aguardando confirmação.
- Não misturar pedido de verificação com a ação condicional na mesma mensagem.
- Resolver o problema atual por completo antes de avançar para o próximo.
- Zero `// TODO` no código entregue, zero mocks, zero dados estáticos.
- Features sem suporte no backend vão para `TODO.md` com a limitação descrita.
- Validar antes de escalar: provar num caso concreto antes de operações em lote.
- Granular permissions — Deny: `rm -rf`, `git push --force`, `git reset --hard`.

## O que NÃO fazer

- **Nunca** colocar segredo em variável `VITE_*` — tudo que começa com `VITE_` vai para o
  navegador. `CEP_ABERTO_TOKEN`, `GOOGLE_MAPS_KEY` e `service_role` ficam só em
  `supabase secrets` e são usados dentro das Edge Functions.
- Não chamar CEP Aberto, Nominatim ou Overpass direto do navegador.
- Não alterar os tokens de `src/styles/tokens.css` sem decisão explícita.
- Não ler as views `stats_demographics` / `stats_demographics_full` — fechadas em
  2026-12-01 (LGPD). Usar a RPC `stats_contagem` (ver `docs/v1/V1_LIMITATIONS.md`).
- Não rodar migrations em produção sem revisão.
- Ao adicionar parâmetro em função já publicada via PostgREST, `DROP FUNCTION` da
  assinatura antiga na mesma migration (lição do PGRST203 de 2026-06-24).

## Herança da v1 — referências obrigatórias por tela

| Tela/serviço v2 | Ler na v1 antes de implementar |
|---|---|
| Mapa / heatmap | Escala adaptativa do `docs/ux-site.md` §8 (log + p90 + camada de presença; substitui o piso de saturação 100 da v1). Referência visual: `heatmap_service.dart` e `arena_screen.dart` (`heatmapWeight`, `heatmapIntensity`, `heatmapColor`, `heatmapRadius`, opacidade 0.65) |
| Cadastro / CEP | `cep_service.dart`, `coords_service.dart`, `address_screen.dart`, `supabase/functions/upsert_bairro` |
| Validações | `validators.dart` (CPF, idade mínima 13 anos) |
| Ranking / Stats | `ranking_service.dart`, `stats_service.dart` — **reescrever sobre `stats_contagem`** |
| Perfil | `profile_screen.dart` (RPCs `change_team` 180 dias, `change_address` 90 dias, `delete_own_account`) |

Repositório v1: `C:\Dev\TorcidaRank-app-v1` (branch `develop`, congelado).

## Estado atual

Ver `CONTEXT.md`.
