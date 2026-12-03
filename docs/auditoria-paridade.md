# Auditoria de paridade v1 → v2 e correção do mapa

> Etapa 1 da reformulação "site premium" — 2026-12-03, branch `feat/site-premium`.
> Fontes lidas: `C:\Dev\TorcidaRank-app-v1\frontend\lib\**` (telas, services, widgets),
> `supabase/functions/**`, `backend/db/migrations/**`, `CLAUDE.md` da v1; banco consultado
> pelo Supabase MCP **só com SELECT** (nada aplicado).

## 0. Cruzamento das decisões com a documentação

| Decisão | Situação | Observação |
|---|---|---|
| v2 como **site premium** desktop + celular (1440 / 1024 / 390) | **CONTRADIZ-DOC** | `CLAUDE.md` diz que `design/reference/screens-v2.jsx` é "fonte da verdade visual" e a etapa anterior foi "mobile-first 360–430 px". Proposta: ao aprovar a etapa 2, o `CLAUDE.md` passa a apontar `docs/ux-site.md` como fonte da verdade e `screens-v2.jsx` vira referência de identidade (cores, tipografia, componentes). |
| Mapa de calor e rankings **públicos** | **DIVERGÊNCIA (procedimental)** | Resolve o V-003 de `docs/produto.md §14` com a opção (B) "mapa somente leitura" e a amplia para rankings. O `produto.md` pede "decisão registrada via PR" antes de implementar. Proposta: registrar V-003 = B+ranking no `produto.md` no primeiro commit da etapa 3. Para conseguir testar o mapa nesta etapa, já deixei `/` e `/ranking` públicos (`RotaPublica`). Stats e Perfil continuam exigindo login. |
| Cadastro para participar, filtrar por bairro, comparar e ter perfil | **ALINHADO** | `produto.md §1` ("participe como usuário autenticado"). |
| Paleta, marca e fontes de `tokens.css` mantidas, com acabamento premium | **ALINHADO** | `CLAUDE.md` proíbe alterar os tokens. Acabamento novo só com tokens novos em outro arquivo, sem mexer nos existentes. |
| Domínio `https://torcidarank.com.br` | **ALINHADO** | `CLAUDE.md`, seção "Domínio". |
| Escudos como monograma (sigla + cores), sem escudos oficiais | **ALINHADO** | `times.crest_url` está nulo nos 80 times. RF-VIS-002 (cores por clube) é atendido. RF-ADM-001 cita "logo", mas o monograma cumpre a função sem risco de marca. |
| `/times/:slug` e `/comparar` (Time × Time) | **ALINHADO** | `produto.md §1` ("compare forças de torcida por região") e RF-CTX-003 ("abrir perfil do clube"). |
| Breadcrumb Brasil › UF › Cidade › Bairro | **ALINHADO** | RF-DRILL-004. A v1 não tinha. |
| Branch `feat/site-premium` (não `develop`) | **DIVERGÊNCIA (leve)** | `CLAUDE.md` manda trabalhar em `develop`. Decisão explícita sua; o merge vai para `develop` (nunca `main`). |
| Playwright como devDependency e screenshot obrigatório por tela | **SILÊNCIO** | Atende RNF-QA-004 ("testes básicos de UI"), adaptado à web. |
| Navegação no topo (desktop) e menu de site (celular) | **SILÊNCIO** | Detalhado na etapa 2. |
| Piso de k-anonimato | **ALINHADO** | `TODO.md` ("Piso de k-anonimato em `stats_contagem` antes do lançamento público") e V-004. Ver §3. |
| Correção do worker do MapLibre | **ALINHADO** | RF-MAP-002. |

## 1. Correção do mapa ("Não foi possível carregar o mapa base")

Eram **duas causas**:

1. **Worker do MapLibre 6.20 não registrado.** Criei `src/lib/maplibre.ts`: ele chama `setWorkerUrl(workerUrl)`
   (com `maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url`) antes de qualquer `Map`, importa o
   CSS e reexporta `Map`/`AttributionControl`/`GeoJSONSource` como imports nomeados. A
   `MapaPagina` passou a importar só desse módulo. O build gera
   `dist/assets/maplibre-gl-worker-*.js` (556 kB).
2. **Container do mapa com altura 0.** Achei esta com o Playwright. Antes, o CSS do MapLibre entrava
   antes do nosso; agora ele vem no chunk do mapa, depois do `app.css`, e o
   `.maplibregl-map { position: relative }` vencia o nosso `.mapa__canvas { position: absolute; inset: 0 }`.
   Resultado: canvas de 480×300 escondido. Corrigido com `.mapa .mapa__canvas` (especificidade maior).

**Verificação:** `vite dev` (5173) e `npm run build` + `npx wrangler dev` (8787). O basemap MapTiler
aparece com o contorno gold nas duas telas. Console sem nenhum erro de app em todas as rotas
públicas, nos dois ambientes e nos dois tamanhos.

O Chromium headless usa WebGL por software (SwiftShader) e emite
`GL Driver Message … GPU stall due to ReadPixels`. É ruído do ambiente de teste, não do site, e
não aparece num navegador com GPU. O script filtra só essa mensagem, com comentário explicando.

## 2. Playwright: capturas

- Script: `scripts/qa/capturar.mjs <url-base> <saida> [prefixo]`. Abre as rotas públicas em 1440×900 e
  390×844 e registra `console.error`/`console.warn`, `pageerror`, requests falhos e respostas HTTP ≥ 400.
  Sai com código 1 se houver qualquer um deles.
- Rotas: `/`, `/ranking`, `/boas-vindas`, `/entrar`, `/cadastro`, `/esqueci-senha`, `/privacidade`.
- Saída: `docs/screens/dev-*.png`, `docs/screens/build-*.png` e `relatorio.json` de cada ambiente.
  **Resultado: 28/28 capturas sem erro.**

O que as capturas mostram (vai para a etapa 2):

- No desktop tudo é uma coluna de 480 px centralizada com barra inferior de app. É o problema que motivou a reformulação.
- O pino de calor **não aparece** no mapa: são 3 torcedores em São Paulo e o piso de saturação 100 da v1
  dá peso 0,03. É paridade com a v1, mas com a base atual o "mapa vivo" da home parece vazio.
  Preciso decidir isso na etapa 2. Proposta: piso relativo ao recorte, ou camada de pontos com
  raio mínimo visível quando o total for baixo.
- O basemap vem com nomes em inglês ("Brazil", "Bolivia"). Dá para trocar o idioma dos rótulos para pt
  no estilo, no cliente.
- O controle de atribuição aparece como uma pílula branca sobre o mapa. Isso é estilo nosso e será redesenhado.

## 3. Permissões do papel `anon` (consulta só de leitura)

| Objeto | anon pode? | Proteção | Avaliação para o site público |
|---|---|---|---|
| `heatmap_por_viewport(8 params)` | EXECUTE ✅ | SECURITY DEFINER; só `HAVING … > 0` | Atende o mapa público. **Sem piso**: com `p_sexo` em nível bairro, um ponto com total 1 revela o sexo de uma pessoa naquele bairro. |
| `stats_contagem(5 params)` | EXECUTE ✅ | SECURITY DEFINER; whitelist de colunas; **sem piso** | Atende ranking e stats. **Risco real:** `p_agrupar = {bairro_id, sexo, faixa_etaria, time_id}` devolve linhas com `total = 1`, ou seja, "no bairro X existe 1 pessoa, mulher, 30–39 anos, palmeirense". Hoje são 4 perfis reais, então quase todo recorte fino identifica alguém. Isso contradiz a política de privacidade publicada ("o que aparece são apenas números agregados"). |
| `fan_count_estado/regiao/municipio/distrito/bairro` | SELECT ✅ (policy `leitura_publica`) | Só contagem por área × time | OK: é a essência do produto e não traz demografia. |
| `times`, `estados_ibge`, `regioes_ibge`, `municipios_ibge`, `distritos_ibge`, `bairros` | SELECT ✅ | Catálogo público | OK. |
| `user_profiles` | GRANT SELECT ✅, mas RLS `auth.uid() = user_id` | anon não vê nenhuma linha | OK. |
| `stats_demographics`, `stats_demographics_full` | ❌ | Fechadas em 2026-12-01 | OK, não usadas. |
| `change_team`, `change_address`, `delete_own_account` | EXECUTE ✅ | `RAISE` quando `auth.uid()` é nulo | OK funcionalmente. Revogar de anon seria higiene opcional. |
| `find_bairro_by_coords` | EXECUTE ✅ | STABLE, só leitura | Baixo risco. Opcional revogar de anon (só a Edge Function usa). |
| `invite_codes` | SELECT ✅ (`invite_codes_select_publico`) | — | **Os 50 códigos (todos livres) ficam legíveis por qualquer visitante.** Sem impacto hoje, porque a feature não é usada (§4). Revogar se os convites forem descartados. |
| `heatmap_cache`, `territorial_rankings` | SELECT ✅ | 0 linhas | Tabelas mortas (ADR-005). |

**Nenhum GRANT falta para o site público.** O que falta é **privacidade**. Abaixo, a migration proposta.
**NÃO foi aplicada.**

### Migration proposta: `2026-12-04_k_anonimato_contagens.sql` (aguarda seu OK)

- **Regra:** constante `K = 5`. Toda linha agregada que **combina um atributo demográfico** (`sexo`,
  `faixa_etaria`, ou filtro `p_sexo`) com **qualquer recorte geográfico ou de time** sai da resposta
  quando `total < K`. Também sai a linha `bairro_id`, mesmo sem demografia, quando houver filtro de sexo.
- **O que não muda:** contagens só por área × time (sem demografia) continuam exatas, inclusive
  `total = 1`. É o que alimenta mapa e ranking, e "alguém neste bairro torce para o time X" é a
  premissa pública do produto que o usuário aceita ao se cadastrar.
- `stats_contagem`: `CREATE OR REPLACE` com a mesma assinatura (sem DROP necessário) e
  `HAVING count(*) >= K` condicional quando `p_agrupar && {sexo, faixa_etaria}` ou `p_sexo IS NOT NULL`.
  Totais nacionais por sexo e faixa também entram na regra: com 4 usuários, o gráfico de sexo some até haver 5 por grupo.
- `heatmap_por_viewport`: `CREATE OR REPLACE` com a mesma assinatura. Quando `p_sexo IS NOT NULL`, os
  ramos que leem `user_profiles` usam `HAVING COUNT(up.id) >= K` em vez de `> 0`.
- **Opcional, na mesma migration:** `REVOKE EXECUTE … FROM anon` em `change_team`, `change_address`,
  `delete_own_account` e `find_bairro_by_coords`. Se os convites forem descartados:
  `DROP POLICY invite_codes_select_publico` (não apaga dados).

**Impacto visível hoje (4 perfis reais):** a distribuição por sexo, as faixas etárias e o filtro de
sexo no mapa e no ranking mostram o estado vazio ("dados insuficientes para preservar o anonimato"
— desenhado, não inventado). Mapa e ranking sem filtro de sexo não mudam.
**Alternativa:** K = 3, que libera mais cedo e protege menos. Recomendo 5.

## 4. Paridade funcional v1 → v2

Legenda — **Existe:** ✅ sim · ⚠️ parcial · ❌ não · ➖ fora de escopo por decisão.
**Testado:** "auto" = coberto por Playwright/vitest nesta etapa; "manual" = só com conta real.

### 4.1 Autenticação e sessão

| Funcionalidade (v1) | Regra na v1 | v2 | Funciona / testado | Como testar |
|---|---|---|---|---|
| Splash / gate de sessão | `getUser()`: AuthException → signOut; erro de rede → **assume sessão válida** (uso offline); e-mail não confirmado → signOut; gate `emailConfirmedAt + bairro_id + time_id` | ✅ `ProvedorAuth` + `Guardas` (signOut só em `isAuthApiError`, como a v1) | Rotas anônimas: auto. Com sessão: **não testado** | Manual: entrar, fechar a aba, reabrir com e sem rede. |
| Boas-vindas | Criar conta / Google / Apple / Já tenho conta; sem convite | ⚠️ sem Google e Apple | Auto (screenshot) | `/boas-vindas`. |
| Cadastro e-mail + código | `signInWithOtp(shouldCreateUser, data.full_name)` → `verifyOTP(email)` → `updateUser(password)`; reenvio por `auth.resend` | ✅ (reenvio via novo `signInWithOtp`, mesmo efeito) | Tela: auto. Fluxo: **não testado** (exige e-mail real) | Manual: e-mail novo → código → senha. |
| Login e-mail + senha | `signInWithPassword` → roteia por `bairro_id`/`time_id` | ✅ | Tela: auto. Login: **não testado** | Manual. |
| Esqueci a senha | `signInWithOtp(shouldCreateUser:false)` → `verifyOTP` → `updateUser(password)` → `signOut` | ✅ (3 passos) | Tela: auto. Fluxo: **não testado** | Manual. |
| Google OAuth | Nativo: `google_sign_in` + `signInWithIdToken` | ❌ | — | Na web precisa de `signInWithOAuth({provider:'google', redirectTo: SITE_URL})` e do provedor Google com Client ID **web** no Supabase. Configuração sua (TODO "Bloqueado"). Quando liberar, eu implemento. |
| Apple | Visível mas não configurado (adiado para v1.5) | ➖ | — | Mantenho fora. |
| Login por telefone / SMS | Telas reservadas para v1.5, fora do fluxo | ➖ | — | Mantenho fora. |
| **Códigos de convite** | Tabela `invite_codes` + RPC `redeem_invite_code`. Beta fechado criado (V-001) e **revertido** por V-002 em 2026-06-10; app v1 não usa; 50 códigos livres | ❌ | — | **Pergunta para você:** descarto de vez (e fecho a leitura pública, §3) ou mantenho para um beta fechado do site? |
| Nome do usuário | `full_name`, com fallback para `name` (Google) | ⚠️ só `full_name` | — | Ajuste de 1 linha quando o Google entrar. |
| Sair | `signOut` | ✅ | **Não testado** | Manual. |

### 4.2 Cadastro: endereço, documentos e time

| Funcionalidade (v1) | Regra na v1 | v2 | Funciona / testado | Como testar |
|---|---|---|---|---|
| CEP → endereço (`lookupCep`) | CEP Aberto **direto do app com o token no bundle**; erros `notFound` (CEP ≠ 8 dígitos ou vazio), `offline` (HTTP ≠ 200, timeout 10 s, exceção), `noBairro` (bairro vazio) | ✅ Edge Function `buscar_cep` (token só no secret). Erros: `cep_invalido`/`nao_encontrado` = notFound, `indisponivel` = offline, `sem_bairro` = noBairro, mais `nao_autorizado` e `configuracao` | Sem sessão → 401: auto. Token → HTTP 200 direto no CEP Aberto. **Chamada autenticada: não testada** | Manual (roteiro no `TODO.md`). Edge Function em produção: `buscar_cep` **versão 2** (eu publiquei a 1). Possivelmente você republicou ao configurar o secret; confirme. |
| Bairro → `bairro_id` (`upsert_bairro`) | Espacial (polígono / centroide 1 km) → nome (ilike) → cria com `precisa_revisao` | ✅ mesma lógica dentro da `buscar_cep` | Lógica espacial conferida por SQL | ⚠️ CEP 02752080 cai em **Vila Carrão** e não em Vila Carbone, porque a coordenada do CEP Aberto está errada (decisão pendente, `TODO.md`). |
| Coordenadas de fallback (`coords_service`) | Bairro → distrito → município → estado quando o CEP vem sem lat/lon | ⚠️ a `buscar_cep` grava a lat/lon do CEP Aberto (ou nulo); sem cascata | — | Sem impacto no mapa: o heatmap agrega por `bairro_id`, não pela coordenada do perfil. Fica registrado. |
| CPF | 11 dígitos + dígitos verificadores; erro "incompleto" só depois de sair do campo | ✅ `validadores.ts` (vitest) | Auto (vitest) | — |
| Celular | 11 dígitos, DDD válido, 9 inicial; salvo como `+55…` | ✅ | Auto (vitest) | — |
| Sexo | masculino / feminino / outro / prefiro não informar (obrigatório) | ✅ | — | Manual. |
| Nascimento | Idade mínima 13 anos | ✅ | Auto (vitest) | — |
| Duplicidade CPF / telefone | Índices únicos parciais → erro 23505 → mensagem por campo | ✅ `mensagemDuplicidade` | **Não testado** | Manual: segunda conta com o mesmo CPF. |
| `geocode_source`, `verification_level` | `'cep_aberto'`, `'email_verified'` | ✅ | — | — |
| Seleção de time | Busca textual; grava `time_id` | ✅ | **Não testado** | Manual. |

### 4.3 Mapa

| Funcionalidade (v1) | Regra na v1 | v2 | Funciona / testado | Como testar |
|---|---|---|---|---|
| Basemap + contorno do Brasil em gold | MapTiler `streets-v2-dark` | ✅ | **Auto (corrigido nesta etapa)** | `/`. |
| Heatmap por viewport | RPC `heatmap_por_viewport`, debounce, peso `total / max(maxVisível, 100)`, curvas de raio, cor e intensidade da `arena_screen` | ✅ | Auto (vitest da normalização). Visual: o ponto existe, mas fica quase invisível com 3 torcedores (§2) | `/`, zoom em SP. |
| Drill-down por nível (zoom) | < 8 município · < 12 distrito · ≥ 12 bairro (no RPC) | ✅ pílula de nível | Auto (pílula "Município") | Zoom manual. |
| Drill-down por toque em região | Desligado na v1 (SIGSEGV do plugin) | ❌ | — | Viável na web; entra na etapa 2 (RF-DRILL-003). |
| Breadcrumb | Não existia | ❌ | — | Etapa 2 (RF-DRILL-004). |
| Filtros TIME / ESTADO / SEXO | `filter_panel.dart`; estado faz voo para o centroide | ✅ | **Não testado** (interação) | Etapa 3 com Playwright. |
| Card "zona mais quente" | `hot_zone_card.dart` | ✅ | Auto (screenshot) | `/`. |
| Recentralizar | Botão "home", que volta ao Brasil | ✅ | — | — |
| Recentralizar na localização-base do usuário | RF-CTX-003; não existia na v1 | ❌ | — | Etapa 2. |

### 4.4 Ranking

| Funcionalidade (v1) | Regra na v1 | v2 | Funciona / testado | Como testar |
|---|---|---|---|---|
| Abas Estado / Município / Bairro | `fan_count_*`, top 50 | ✅ (via `stats_contagem`) | Auto (screenshot) | `/ranking`. |
| Filtro de time | chip + folha | ✅ | — | — |
| Filtro de sexo | via `stats_demographics_full` (fechada) | ✅ via `stats_contagem` | — | Sujeito ao K da §3. |
| Escopo geográfico | Município: por **estado**. Bairro: por estado **ou município** | ⚠️ só estado | — | Falta escopo por município nos bairros. Etapa 3. |
| Empate (T-002) | Mostra escudos de todos os empatados | ✅ (até 3) | — | — |
| Frescor (RF-RANK-004) | "atualizado em" | ✅ `fan_count_municipio.atualizado_em` | Auto | — |

### 4.5 Stats (logado)

| Seção (v1) | v2 | Observação |
|---|---|---|
| Distribuição por sexo | ✅ | Sujeito ao K. |
| Idades (faixas) | ✅ | Sujeito ao K. |
| Por região | ✅ | — |
| Top 10 estados | ✅ | — |
| **Top 10 municípios** | ❌ | A v2 mostra "Top 10 times" no lugar. Etapa 3 recoloca. |
| Presença territorial (estados com torcida) | ✅ (cartões de métricas) | — |

### 4.6 Perfil (logado)

| Funcionalidade (v1) | Regra na v1 | v2 | Testado | Como testar |
|---|---|---|---|---|
| Identidade, "dias ativo", estado | — | ✅ | **Não** | Manual. |
| Dados pessoais (nome, sexo, nascimento) | `updateUser(full_name)` + update no perfil | ✅ | **Não** | Manual. |
| Trocar time | RPC `change_team`, cooldown de 180 dias, aviso "Entendido" | ✅ | **Não** | Manual. **Trava a troca por 180 dias.** |
| Trocar endereço | RPC `change_address`, cooldown de 90 dias | ✅ (+ update de cep/cidade/UF/coords, não atômico) | **Não** | Manual. **Trava por 90 dias.** |
| Excluir conta | RPC `delete_own_account` | ✅ (confirmação digitando EXCLUIR) | **Não** | Só com conta descartável. |
| Atalho "Estatísticas" | Linha de menu | ⚠️ aba própria | — | — |
| **Redes sociais** | Instagram, Facebook e YouTube `@torcidarank` | ❌ | — | Entra no rodapé do site (etapa 2). Confirme se as contas existem. |
| Política de privacidade | — | ✅ `/privacidade` | Auto | — |

### 4.7 Infra, backend e outros

| Item | Situação |
|---|---|
| Edge Functions em produção | `upsert_bairro` v5 (não usada pela v2), `buscar_cep` v2, `enriquecer_bairros_pendentes` v7, `popular_geom_poly_bairros` v2 |
| `pg_cron` | Os 3 jobs (`enriquecer-bairros-pendentes`, `popular-geom-poly-bairros`, `recalcular-heatmap-horario`) estão **inativos**. Bairros criados pelo cadastro (`precisa_revisao`) não são enriquecidos automaticamente. Era assim no fim da v1; registrar. |
| Sessão offline / mapa em cache (jornada 5) | ❌ Sem service worker. A v1 tinha só "não derrubar sessão offline", e a v2 também tem. Cache de mapa offline fica fora de escopo, salvo decisão sua. |
| Compartilhar visão (RF-ENG-002, V-006) | ❌ nas duas versões; ganha sentido na web (link com estado na URL). Proposta na etapa 2. |
| Busca de local ou time (RF-MAP-006) | ❌ nas duas versões. Proposta na etapa 2. |

## 5. Perguntas para você

1. **Códigos de convite:** descarto (e fecho a leitura pública da tabela) ou mantenho para um beta fechado?
2. **Migration de k-anonimato (§3):** aprova com K = 5? Incluo os REVOKEs opcionais?
3. **Redes sociais** (`@torcidarank` no Instagram, Facebook e YouTube): as contas existem e vão para o rodapé?
4. **Heatmap com poucos dados:** mantenho o piso 100 da v1 (mapa quase vazio hoje) ou adoto o piso relativo / pontos mínimos visíveis da proposta da etapa 2?
