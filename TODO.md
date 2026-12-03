# TODO — TorcidaRank v2

## Precisa do Paulo

- [ ] **Teste dos 20 CEPs reais (SP e RJ) na `buscar_cep`.** A função exige a sessão de um usuário real
      (`auth.getUser()`); a service_role não passa nesse teste e eu não crio contas no Auth. Depois de criar sua conta:
      `npm run dev`, entrar em http://localhost:5173, colar `scripts/qa/ceps-teste.js` no console. A tabela mostra
      bairro, bairro_id e match_method de cada CEP (20 consultas ao CEP Aberto; pode criar bairro se nada casar).
- [ ] **Testar e aprovar o branch `feat/site-premium`** (sem merge feito). Roteiro logado, com um
      **e-mail novo** (não usar a conta principal para trocar time/endereço nem excluir):
      1. Home → digitar um CEP de rua → "Marcar território" → /cadastro com o CEP guardado.
      2. Cadastro: nome, e-mail novo, senha → código de 6 dígitos do e-mail (testar colar) →
         endereço (CEP já consultado, CPF, celular, nascimento, sexo) → time → "Você está no mapa".
      3. Sair, entrar de novo em /entrar; "Esqueceu a senha?" com o mesmo e-mail.
      4. /perfil: conferir "Meu território" (mini mapa e posições), editar dados pessoais; com a conta
         de teste, trocar time (fica bloqueado 180 dias) e endereço (90 dias); por último, se quiser,
         excluir a **conta de teste** digitando EXCLUIR.
      5. No celular: as mesmas telas em 390 px (cadastro só com o formulário, diálogos como sheet).
- [ ] **Pré-visualizações na Cloudflare (wrangler sem login neste computador).** Rodar uma vez
      `npx wrangler login` e `npm run preview:criar`: cria o Worker separado `torcidarank-v2-preview` em
      *.workers.dev, **sem** o domínio. Depois, cada `npm run preview:versao` gera uma URL de versão para
      testar no celular. A config fica em `wrangler.preview.jsonc`, sem `routes` nem `custom_domain`.
- [ ] **Teste autenticado da `buscar_cep` (CEP 02752080).** Sem sessão a função responde
      401 `nao_autorizado`, como esperado. Chamá-la autenticada exige um usuário real
      (criar conta de teste em produção ou usar a senha de alguém está fora do que posso fazer).
      O token do CEP Aberto foi validado direto na API: HTTP 200 para esse CEP.
      Como testar: `npm run dev`, entrar em http://localhost:5173 e, no console do navegador, rodar
      `(await import('/src/lib/supabase.ts')).supabase.functions.invoke('buscar_cep', { body: { cep: '02752080' } })`.
      Erro 500 `configuracao` significa que o secret não chegou à função.
- [x] **Bairro errado para o CEP 02752080.** Regra nova aplicada em 2026-12-04 (ADR-009 em
      `docs/arquitetura.md`): nome normalizado → polígono → centroide < 1 km → criação.
      `buscar_cep` v3 e `upsert_bairro` v6 publicadas. `find_bairro_by_nome('Vila Carbone', 3280)` = 156982.
- [ ] **Supabase Auth → URL Configuration:** Site URL `https://torcidarank.com.br`. Redirect URLs:
      `https://torcidarank.com.br/**`, `https://www.torcidarank.com.br/**`, `http://localhost:5173/**`.
- [ ] **Google OAuth (opção principal de entrada; o site já está pronto, atrás de `VITE_GOOGLE_OAUTH`).**
      1. Google Cloud → APIs e serviços → **Tela de consentimento OAuth**: tipo Externo; nome "TorcidaRank";
         e-mail de suporte; domínio autorizado `torcidarank.com.br`; escopos `openid`, `email`, `profile`
         (nenhum sensível); política de privacidade `https://torcidarank.com.br/privacidade`; publicar o app
         (sair de "Teste").
      2. Google Cloud → **Credenciais → Criar ID do cliente OAuth** → Aplicativo da Web:
         - Origens JavaScript autorizadas: `https://torcidarank.com.br` e `http://localhost:5173`
         - URI de redirecionamento autorizado (só este): `https://vdxujzpdgmwbkfwlsnss.supabase.co/auth/v1/callback`
      3. Supabase → Authentication → **Sign In / Providers → Google**: ativar e colar o Client ID e o Client Secret
         do passo 2.
      4. Supabase → Authentication → **URL Configuration**: Site URL `https://torcidarank.com.br`; Redirect URLs
         `https://torcidarank.com.br/**`, `https://www.torcidarank.com.br/**`, `http://localhost:5173/**`
         (o site volta do Google para `/entrar`, coberto por `/**`).
      5. Testar em localhost com `VITE_GOOGLE_OAUTH=true` no `.env.local`. Depois ligar em produção trocando
         para `VITE_GOOGLE_OAUTH=true` no `.env.production` (é um commit; o build lê a variável).
- [ ] **Cloudflare:** `npx wrangler login` e `npm run deploy` (cria os custom domains de `wrangler.jsonc`).
      Depois, criar a Redirect Rule www → raiz (passo a passo em `docs/operacao.md`, seção "Domínio").
- [ ] **Template de e-mail OTP** (Supabase → Auth → Email Templates): conferir se "Magic Link" e
      "Confirm signup" mostram `{{ .Token }}` (código de 6 dígitos), como na v1.

## Fase 0 — Base (2026-12-02)

- [x] Criar projeto Vite + React + TS + MapLibre + supabase-js + wrangler
- [x] Copiar backend, Edge Functions, scripts, docs e design da v1
- [x] Repo GitHub e push em `develop`
- [x] Preencher `.env.local` (Supabase publishable key + MapTiler)
- [ ] Primeiro deploy no Cloudflare (`npm run deploy`), bloqueado: ver acima
- [x] Decidir domínio: `torcidarank.com.br` (raiz), com www redirecionando

## Fase 1 — Mapa

- [x] Mapa MapLibre com basemap MapTiler `streets-v2-dark` e contorno do Brasil em gold
- [x] Heatmap real via RPC `heatmap_por_viewport` (curvas de `arena_screen.dart`, piso 100)
- [x] Filtros TIME + ESTADO + SEXO
- [x] Card "zona mais quente"
- [ ] Validar no Samsung Galaxy A15 (navegador)

## Fase 2 — Cadastro e login

- [x] Cadastro com e-mail + código de 6 dígitos, login com e-mail e senha, recuperação de senha por código
- [x] Continuar com Google como opção principal em /entrar e /cadastro (atrás de VITE_GOOGLE_OAUTH; configuração: ver acima)
- [x] Endereço: CEP + CPF + celular + sexo + data de nascimento (validadores com testes)
- [x] Edge Function `buscar_cep` publicada (token do CEP Aberto só no secret)
- [ ] Teste autenticado da `buscar_cep`, bloqueado: ver acima (esperado para 02752080: bairro_id 156982,
      match_method `name_normalized`, nenhuma escrita em `bairros`)
- [x] Seleção de time

## Fase 3 — Ranking, Stats e Perfil

- [x] Ranking (estado/município/bairro, filtros de time, sexo e estado) e Stats sobre `stats_contagem`
- [x] Piso de k-anonimato (K = 5) em `stats_contagem` e no heatmap com sexo (aplicado em 2026-12-03)
- [ ] Mitigar a dedução por subtração (arredondamento das contagens demográficas), ver
      `docs/arquitetura.md` §5.1
- [x] Perfil: dados pessoais, troca de time (180 dias), troca de endereço (90 dias), excluir conta, sair
- [x] Site premium (ux-site §11): home, mapa, ranking/panorama, times, comparar, conta, perfil, privacidade
      (branch `feat/site-premium`, 2026-12-04)

## Fase 4 — Lançamento

### Antes do lançamento

- [ ] **Remover a base de teste** (10.000 torcedores em SP e RJ, `scripts/seed_dev.sql`, aplicada em 2026-12-04):
      `DELETE FROM public.user_profiles WHERE origem = 'seed_dev';` — o trigger desconta em cascata e zera os
      `fan_count_*` desses perfis. Conferir depois: `SELECT sum(total_torcedores) FROM fan_count_municipio;` igual
      ao número de perfis reais.
- [ ] **`DROP SCHEMA backup_2026_12_03 CASCADE`**: o backup da limpeza de 2026-12-04 guarda e-mails e hashes de
      senha de contas apagadas (`auth_users`, `auth_identities`, `user_profiles`). Não manter depois de
      validar a base de teste. Sem acesso para `anon`, `authenticated` e `public`.

- [ ] **Religar os 3 jobs do pg_cron antes do lançamento** (`enriquecer-bairros-pendentes`,
      `popular-geom-poly-bairros`, `recalcular-heatmap-horario`). Ficam desligados durante o
      desenvolvimento por decisão do Paulo (2026-12-03). Sem eles, bairros criados no cadastro
      (`precisa_revisao`) não são enriquecidos.
- [x] Aplicada em produção (2026-12-03) `backend/db/migrations/2026-12-04_k_anonimato_contagens.sql`:
      K = 5 em recortes com sexo/idade, REVOKE de anon em change_team/change_address/delete_own_account/
      find_bairro_by_coords, fim da leitura pública de `invite_codes`. Definições vigentes em
      `backend/db/functions/`.
- [x] Códigos de convite: beta fechado descartado (2026-12-03). Tabela e dados mantidos; leitura pública
      revogada na migration acima.

- [x] PWA: manifest e ícones (sem service worker; offline não faz parte do escopo)
- [x] Política de Privacidade pública em `/privacidade`
- [ ] Observabilidade (Sentry)

## Limitações conhecidas

- **Bairro achado por nome e sem centroide:** fica `enriquecimento_status = 'pendente'`, mas o
  `enriquecer_bairros_pendentes` publicado só processa `coords_ok` (precisa de coordenada para o
  reverse geocode). Esses bairros só ganham coordenada com um passo de geocoding direto (nome + município,
  ou o logradouro). Até lá, o heatmap mostra o torcedor pelo distrito/município. Hoje nenhum bairro
  está nessa situação por causa da regra nova.

- **RLS de `user_profiles`:** a política "Users can manage own profile" (ALL) deixa o próprio
  usuário alterar `verification_level` e `origem` via API. A brecha já existia na v1.
  Para fechar: política de UPDATE com coluna restrita ou trigger.
- **Escudos:** `times.crest_url` está vazio para todos os times, então o site mostra um monograma com a cor do time.
- **Troca de endereço:** a RPC `change_address` só grava `bairro_id`. O site atualiza CEP, cidade,
  UF, bairro e coordenadas logo depois, com um update na própria linha. Isso não é atômico.
