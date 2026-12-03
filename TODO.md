# TODO — TorcidaRank v2

## Bloqueado — precisa do Paulo

- [ ] **Teste autenticado da `buscar_cep` (CEP 02752080).** Sem sessão a função responde
      401 `nao_autorizado`, como esperado. Chamá-la autenticada exige um usuário real
      (criar conta de teste em produção ou usar a senha de alguém está fora do que posso fazer).
      O token do CEP Aberto foi validado direto na API: HTTP 200 para esse CEP.
      Como testar: `npm run dev`, entrar em http://localhost:5173 e, no console do navegador, rodar
      `(await import('/src/lib/supabase.ts')).supabase.functions.invoke('buscar_cep', { body: { cep: '02752080' } })`.
      Erro 500 `configuracao` significa que o secret não chegou à função.
- [ ] **Bairro errado para o CEP 02752080 (decisão).** O CEP Aberto devolve o bairro "Vila Carbone"
      (Zona Norte) com coordenada -23.548, -46.5316 (Zona Leste). A resolução espacial da v1, que
      vem primeiro, casa com **Vila Carrão (105820)**. "Vila Carbone" existe no banco (156982),
      mas o centroide dele fica a uns 17 km dali. Opções: (a) dar prioridade ao nome exato no
      município quando a coordenada cai longe do bairro com esse nome; (b) trocar a fonte de
      coordenadas (Google Geocoding / CNEFE, que já estão em "Pendentes de decisão" no CONTEXT.md);
      (c) manter como está. **Paulo escolheu (a) em 2026-12-03.** Proposta pronta, aguardando OK:
      `backend/db/migrations/2026-12-04_find_bairro_by_nome.sql` (unaccent + RPC) e a nova ordem
      nome → polígono → centroide < 1 km → criação em `buscar_cep` e `upsert_bairro`.
      O `bairro_id` de usuários existentes não muda.
- [ ] **Supabase Auth → URL Configuration:** Site URL `https://torcidarank.com.br`. Redirect URLs:
      `https://torcidarank.com.br/**`, `https://www.torcidarank.com.br/**`, `http://localhost:5173/**`.
- [ ] **Google OAuth:** no Google Cloud, origens JS `https://torcidarank.com.br` e
      `http://localhost:5173`; redirect `https://vdxujzpdgmwbkfwlsnss.supabase.co/auth/v1/callback`.
      O botão "Entrar com Google" ainda não existe no site e só deve ser criado depois disso.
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
- [ ] Google OAuth, bloqueado: ver acima
- [x] Endereço: CEP + CPF + celular + sexo + data de nascimento (validadores com testes)
- [x] Edge Function `buscar_cep` publicada (token do CEP Aberto só no secret)
- [ ] Teste autenticado da `buscar_cep`, bloqueado: ver acima
- [x] Seleção de time

## Fase 3 — Ranking, Stats e Perfil

- [x] Ranking (estado/município/bairro, filtros de time, sexo e estado) e Stats sobre `stats_contagem`
- [x] Piso de k-anonimato (K = 5) em `stats_contagem` e no heatmap com sexo (aplicado em 2026-12-03)
- [ ] Mitigar a dedução por subtração (arredondamento das contagens demográficas), ver
      `docs/arquitetura.md` §5.1
- [x] Perfil: dados pessoais, troca de time (180 dias), troca de endereço (90 dias), excluir conta, sair

## Fase 4 — Lançamento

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
- [ ] Remover seed (`DELETE FROM user_profiles WHERE origem = 'seed_dev'`)
- [ ] Observabilidade (Sentry)

## Limitações conhecidas

- **RLS de `user_profiles`:** a política "Users can manage own profile" (ALL) deixa o próprio
  usuário alterar `verification_level` e `origem` via API. A brecha já existia na v1.
  Para fechar: política de UPDATE com coluna restrita ou trigger.
- **Escudos:** `times.crest_url` está vazio para todos os times, então o site mostra um monograma com a cor do time.
- **Troca de endereço:** a RPC `change_address` só grava `bairro_id`. O site atualiza CEP, cidade,
  UF, bairro e coordenadas logo depois, com um update na própria linha. Isso não é atômico.
