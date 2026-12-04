# Lançamento — checklist final (2026-12-04)

Estado de cada item antes de abrir o site em **https://torcidarank.com.br**.
Legenda: ✅ feito · ⏳ falta · 👤 só o Paulo pode fazer (painéis, contas, custo).

## 1. Já feito (branch `feat/site-premium`)

| Item | Estado | Onde |
|---|---|---|
| Segurança do banco: EXECUTE revogado nas funções internas e legadas, `search_path` fixo nas 14 do advisor | ✅ | `backend/db/migrations/2026-12-04_seguranca_pre_producao.sql` |
| Banco zerado: 0 contas, 0 perfis, 0 linhas em `fan_count_*`; backup `backup_2026_12_03` removido | ✅ | `docs/decisoes.md` |
| Cadastro só para quem mora no Brasil, com saída e prazo de 30 dias | ✅ | `8c8fb73` |
| Hero da home sem MapTiler (SVG + canvas próprios); a home não carrega MapLibre | ✅ | `2ef1508` |
| `robots.txt`, `sitemap.xml`, `_headers` (HSTS, CSP, nosniff, Referrer, X-Frame, Permissions) | ✅ | `public/` |
| Cloudflare Web Analytics pronto (liga com o token) | ✅ código · ⏳ token | `src/lib/analytics.ts` |
| Instagram @torcidarank no rodapé e em "Você está no mapa"; JSON-LD Organization | ✅ | `index.html`, `Rodape.tsx` |
| Merge de `feat/site-premium` em `develop` e `main` | 👤 aprovação | — |

## 2. DNS: migrar a zona para a Cloudflare 👤

Hoje a zona está no **Registro.br** (`d.sec.dns.br`, `f.sec.dns.br`). O `wrangler.jsonc` usa
`custom_domain: true`, que exige a zona na Cloudflare.

1. Cloudflare → **Add a site** → `torcidarank.com.br` → plano Free.
2. Antes de trocar os nameservers, conferir na lista importada (DNS → Records) que os registros
   do **Resend** abaixo estão lá, **idênticos**. Se faltar algum, criar à mão. Todos **DNS only**
   (nuvem cinza), nunca proxied:

   | Tipo | Nome | Valor | Prioridade |
   |---|---|---|---|
   | MX | `send` | `feedback-smtp.sa-east-1.amazonses.com` | 10 |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` | — |
   | TXT | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDJr9+u4FqFZtqFmOxWdqw7/1JE9HC9hKuekLSONkWoEKR+fbj4+XcJlO+6jN/ESxBvC7pjBe4tqOxJD8JVKPf3YMEHGYoWeyHrDciA31WJUFIms8YIZH0HxicGziEt9RJQuKZ5UjitvldAv2a22ufYkmS+Xdd97hBs7RjCn7c64wIDAQAB` | — |
   | TXT | `_dmarc` | `v=DMARC1; p=none;` | — |

   (Valores lidos do DNS público em 2026-12-04. A raiz `torcidarank.com.br` não tem MX nem A hoje.)
3. Registro.br → domínio → **DNS → Alterar servidores DNS** → os dois nameservers que a Cloudflare
   mostrar. Propagação: minutos a algumas horas.
4. Depois de ativa: Resend → Domains → `torcidarank.com.br` → **Verify** (deve continuar verde).
5. Não alterar MX/SPF/DKIM/DMARC além de recriá-los iguais.

## 3. Google Cloud: publicar o app OAuth 👤

Google Cloud → APIs e serviços → **Tela de consentimento OAuth** → publicar ("Em produção"),
escopos `openid`, `email`, `profile` (não exigem verificação). Em "Teste", só os usuários de teste
conseguem entrar. Conferir as origens JS (`https://torcidarank.com.br`) e o redirect
`https://vdxujzpdgmwbkfwlsnss.supabase.co/auth/v1/callback`.

## 4. Supabase 👤

- **Plano Pro** (custo): sem pausa por inatividade, backups diários, mais cota de Edge Functions.
- Authentication → **URL Configuration**: Site URL `https://torcidarank.com.br`; Redirect URLs
  `https://torcidarank.com.br/**`, `https://www.torcidarank.com.br/**`, `http://localhost:5173/**`.
- Authentication → **Hooks → Before User Created**: `public.hook_cadastro_so_gmail`.
- Authentication → **Providers → Email**: desligar (o site só usa Google).
- Suporte: pedir o REVOKE em `spatial_ref_sys` e `st_estimatedextent` (PostGIS, dono `supabase_admin`;
  detalhes no `TODO.md`, "Precisa do Paulo").

## 5. MapTiler: restringir a chave 👤

MapTiler → Account → **Keys** → a chave do `VITE_MAPTILER_KEY` → **Allowed HTTP origins**:
`https://torcidarank.com.br` e `http://localhost:5173`. Sem isso, qualquer site pode gastar a cota
copiando a chave do JS. O hero já não usa MapTiler; só as páginas logadas.

## 6. Jobs do pg_cron a reativar (depois do deploy)

Todos estão **desativados** hoje. Ativar com
`SELECT cron.alter_job((SELECT jobid FROM cron.job WHERE jobname = '<nome>'), active := true);`

| Job | Para quê | Quando ativar |
|---|---|---|
| `enriquecer-bairros-pendentes` | Coordenadas dos bairros novos criados no cadastro | Logo após o deploy |
| `popular-geom-poly-bairros` | Polígonos dos bairros (mapa no zoom de bairro) | Logo após o deploy |
| `excluir-contas-abandonadas` | Exclui contas com cadastro incompleto há mais de 30 dias (diário, 04:15 UTC) | Logo após o deploy (com o banco zerado, não há nada para excluir) |
| `recalcular-heatmap-horario` | Recalcula `heatmap_cache` | **Só se** o cache voltar a ser usado: o site lê `heatmap_por_viewport` direto de `fan_count_*` |

Antes de ativar os dois primeiros: conferir que as Edge Functions estão com `verify_jwt` correto
(`docs/operacao.md`, "RISCO CRÍTICO: verify_jwt em redeploy").

## 7. Ordem do deploy

1. 👤 Aprovar o merge `feat/site-premium` → `develop` → `main`.
2. 👤 Migrar o DNS para a Cloudflare (seção 2) e esperar a zona ficar **Active**.
3. 👤 (Opcional) Pegar o token do Web Analytics e colocar em `.env.production`.
4. `npm run build && npm run deploy` (`npx wrangler login` antes, na primeira vez). O deploy cria
   os custom domains `torcidarank.com.br` e `www.torcidarank.com.br`.
5. 👤 Redirect Rule www → raiz (`docs/operacao.md`, "Domínio").
6. 👤 Supabase (seção 4) e Google Cloud (seção 3).
7. 👤 Restringir a chave do MapTiler (seção 5).
8. Ativar os jobs do pg_cron (seção 6).
9. Teste de fumaça em produção: home anônima (hero sem calor, placar vazio), login com Google,
   cadastro completo com um CEP real, "Você está no mapa", mapa, ranking, perfil, exclusão de conta.
   `curl -I https://torcidarank.com.br` deve mostrar HSTS e CSP.
10. 👤 Ativar o Supabase Pro antes de divulgar.
