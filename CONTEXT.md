# CONTEXT — estado de handoff

## 2026-12-04 (fim do dia) — lote final para teste (branch `feat/site-premium`, sem merge)

Tudo enviado ao origin; **nenhum merge** (o Paulo aprova depois de testar). build, lint (sem avisos), 67 testes
vitest e qa:telas (44 verificações: rotas públicas, redirecionamento das protegidas e páginas com sessão de
teste; 1440 e 390; zero erro de console; axe sem violações sérias) passam. Dev server: `npm run dev -- --host`.

| Item | Commit |
|---|---|
| Base de teste: 10.000 perfis `seed_dev` em SP (6.000) e RJ (4.000), sem Auth (`scripts/seed_dev.sql`) | `d51fd5a` |
| Home: título "Qual é o seu time do coração?" e painel do Ranking de times | `8d54a12` |
| Mapa, ranking, panorama, times e comparar exigem cadastro completo | `c8e1687` |
| Login e cadastro só com Google, só @gmail.com (hook + trigger no servidor) | `4154042` |
| Hero conforme a especificação | `9b57ff3` |
| Hero: mapa dinâmico e painel ancorado à direita | `969ce59` |
| qa:telas com rotas protegidas e sessão de teste | `c41bc33` |

**Pendências do Paulo** (detalhes em `TODO.md` → "Precisa do Paulo"): Redirect URLs do Supabase com
`http://localhost:5173/**`; ligar o hook `hook_cadastro_so_gmail`; desligar o provedor Email; publicar o app
na tela de consentimento do Google; rodar `scripts/qa/ceps-teste.js` (20 CEPs) com a conta real.

**Em aberto para decisão:** o Brasil do hero ocupa ~53% da altura em 1440×900 (pedido: 85–90%). Ver a linha
correspondente em `docs/decisoes.md`.

**Antes do lançamento:** remover a base de teste e o schema `backup_2026_12_03` (TODO.md).

## 2026-12-04 — site premium (branch `feat/site-premium`, sem merge)

Branch `feat/site-premium`, tudo enviado ao origin. **Nenhum merge em `develop`/`main`**: o Paulo aprova
depois de testar. `npm run build`, `npm run lint` (sem avisos), `npm test` (49 testes) e o QA de telas
(`scripts/qa/capturar.mjs`, 13 rotas × 1440/390, zero erro de console, axe sem violações sérias) passam.

### Parte A (banco) — pronta
Regra do bairro por nome normalizado → polígono → centroide < 1 km → criação (ADR-009). `buscar_cep` v3 e
`upsert_bairro` v6 publicadas. Nenhuma outra escrita no banco.

### Parte B (site) — páginas na ordem do ux-site §11

| Página | Commit |
|---|---|
| Base visual (topo, rodapé, tokens do site, estados) | `d4b583b` |
| `/mapa` (explorador com painel do território, busca, filtros na URL) | `6d2d844` |
| `/` home (hero com mapa vivo, CEP, ranking ao vivo, Time × Time, como funciona) | `ad6c231` |
| `/ranking` e `/ranking/panorama` | `3212c72` |
| `/times` e `/times/:slug` | `2f59321` |
| `/comparar` | `1c9dae9` |
| `/entrar`, `/cadastro` (4 etapas + `/cadastro/pronto`), `/recuperar-senha` | `d415a6e` |
| `/perfil` e `/privacidade`; remoção do `app.css` e das telas antigas | `e96ac03` |

Decisões de design em `docs/decisoes.md`; uma linha por página em `docs/progresso.md`; capturas em
`docs/screens/etapa3/`.

### O que não foi verificado aqui
- Telas logadas (`/cadastro/endereco`, `/cadastro/time`, `/cadastro/pronto`, `/perfil`) e os diálogos de
  troca: exigem uma sessão real. Tipos, lint e testes passam; o roteiro de teste está no TODO.
- Pré-visualização na Cloudflare: wrangler sem login neste computador.

## 2026-12-03 — RELATÓRIO DA NOITE

Branch `develop`, tudo enviado para o origin. `npm run build`, `npm run lint` (sem avisos) e
`npm test` (vitest: 17 testes de validadores e normalização do heatmap) passam.

### O que ficou pronto, por etapa

| Etapa | Situação | Commit |
|---|---|---|
| 0. Proteções (`.claude/settings.json` deny) | pronto | `7699406` |
| 1. Mapa: heatmap real, contorno gold, filtros TIME/ESTADO/SEXO, card "zona mais quente" | pronto | `3d84e33` |
| 2. Navegação: barra inferior Mapa/Ranking/Stats/Perfil (react-router, mobile-first) | pronto | `cc44ef4` |
| 3. Auth: boas-vindas, cadastro com código de 6 dígitos, login, esqueci a senha, gate | pronto | `cc44ef4` |
| 4. Endereço (`buscar_cep`, CPF, celular, sexo, nascimento ≥ 13 anos, duplicidade) + time | pronto; teste autenticado pendente | `cc44ef4` |
| 5. Ranking (estado/município/bairro × time/sexo/estado) e Stats sobre `stats_contagem` | pronto | `cc44ef4` |
| 6. Perfil: dados, trocar time (180 d), trocar endereço (90 d), excluir conta, sair | pronto | `cc44ef4` |
| 7. PWA: manifest e ícones | pronto | `36e75fb` |
| Domínio: rotas no `wrangler.jsonc`, `/privacidade`, `VITE_SITE_URL`, docs | pronto (sem deploy) | commit final |

### Banco e Edge Functions

- **Migrations aplicadas: nenhuma.** As RPCs existentes cobriram tudo: `heatmap_por_viewport`,
  `stats_contagem`, `change_team`, `change_address`, `delete_own_account` e `find_bairro_by_coords`.
  As views `stats_demographics*` não são lidas.
- **Edge Function nova:** `buscar_cep` (v1, `verify_jwt` ligado). Recebe só o CEP, consulta o
  CEP Aberto com o secret `CEP_ABERTO_TOKEN` e resolve o `bairro_id` com a lógica da `upsert_bairro`
  (espacial, depois nome, depois criação). Pode **inserir** um bairro novo ou **preencher coordenadas
  nulas** em `bairros`, como a `upsert_bairro` já fazia. Funções existentes: não redeployadas.
- Secret `CEP_ABERTO_TOKEN`: o Paulo cadastrou pelo painel. O token responde HTTP 200 no CEP Aberto.

### Bloqueado ou para decidir

Detalhes em `TODO.md`, seção "Bloqueado — precisa do Paulo":

1. **Teste autenticado da `buscar_cep`.** Sem sessão ela responde 401, como deve. O roteiro para
   testar logado está no TODO.
2. **CEP 02752080 resolve para o bairro errado.** O CEP Aberto devolve a coordenada na Zona Leste
   e a regra espacial casa com Vila Carrão (105820) em vez de Vila Carbone (156982). É preciso decidir
   a regra ou a fonte de coordenadas.
3. **Supabase Auth:** Site URL `https://torcidarank.com.br`. Redirect URLs:
   `https://torcidarank.com.br/**`, `https://www.torcidarank.com.br/**`, `http://localhost:5173/**`.
4. **Google OAuth:** origens JS `https://torcidarank.com.br` e `http://localhost:5173`; redirect
   `https://vdxujzpdgmwbkfwlsnss.supabase.co/auth/v1/callback`. O botão Google ainda não existe no site.
5. **Cloudflare:** `npx wrangler login`, depois `npm run deploy`. Em seguida, criar a Redirect Rule
   www → raiz (`docs/operacao.md`, seção "Domínio"). DNS de e-mail não foi tocado.
6. Conferir se os templates de e-mail do Auth mostram o código `{{ .Token }}`.

### Observações

- O `public/favicon.png` herdado era o logo padrão do Flutter. Ícones novos foram gerados de
  `public/icons/icone.svg` (pin gold sobre o fundo dos tokens). Se houver um logo oficial,
  basta trocar esse SVG.
- A RLS de `user_profiles` (ALL do próprio usuário) deixa alterar `verification_level` e `origem`
  pela API. A brecha já existia na v1; ver as limitações no TODO.
- Não testei no navegador: a extensão do Chrome estava desconectada. Rotas e assets responderam
  200 no `vite dev`, e build e lint estão limpos.

### Para testar no celular (depois do deploy, ou com `npm run dev -- --host` na mesma rede)

1. Boas-vindas → Criar conta → código chega por e-mail (ver spam) → endereço (CEP, CPF, celular,
   nascimento, sexo) → time → mapa.
2. Mapa: arrastar e dar zoom (município → distrito → bairro), filtros TIME, ESTADO e SEXO,
   botão "home", card "zona mais quente".
3. Ranking: abas Município/Estado/Bairro e chips de estado, time e sexo.
4. Stats: métricas, barra por sexo, faixas etárias, regiões, estados, top times e filtros.
5. Perfil: editar dados, trocar time (fica bloqueado por 180 dias), trocar endereço (90 dias),
   política de privacidade, sair, entrar de novo, "esqueci a senha".
6. Chrome → menu → "Instalar app": ícone e abertura em tela cheia.
7. **Não** testar "Excluir conta" com a conta principal: a exclusão é definitiva.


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

- Domínio (2026-12-03): raiz `https://torcidarank.com.br`, www → raiz (301). `VITE_SITE_URL` define a URL dos redirects de Auth.
- Acesso sem login (2026-12-03, ux-site): mapa, ranking, panorama, times e comparar são **públicos**; o cadastro serve para participar e ter perfil.

- Stack: React + Vite + TS + MapLibre GL JS, Cloudflare Workers (static assets), mesmo Supabase.
- Repositório próprio `TorcidaRank-v2`; migrations e Edge Functions passam a viver aqui.
- Fluxo de bairro da v1 mantido (resolução espacial → nome → criação, ADR-003/004).
- Consulta ao CEP Aberto sai do cliente e vai para a Edge Function (token não pode ir ao navegador).

## Pendentes de decisão

- Fonte de coordenada do CEP: manter CEP Aberto, ativar Google Geocoding (código já existe em
  `scripts/validar_bairros_pendentes.dart`) ou avaliar CNEFE/IBGE.
- Uso da Malha de Bairros IBGE 2022 para completar polígonos onde o OSM falha.
