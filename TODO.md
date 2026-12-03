# TODO — TorcidaRank v2

## Fase 0 — Base (2026-12-02)

- [x] Criar projeto Vite + React + TS + MapLibre + supabase-js + wrangler
- [x] Copiar backend, Edge Functions, scripts, docs e design da v1
- [ ] Criar repo GitHub `Paulorob88/TorcidaRank-v2` (privado) e fazer o primeiro push em `develop`
- [ ] Preencher `.env.local` (Supabase publishable key + MapTiler)
- [ ] Primeiro deploy no Cloudflare (`npm run deploy`) no endereço `*.workers.dev`
- [ ] Decidir domínio e apontar no Cloudflare

## Fase 1 — Mapa

- [ ] Mapa MapLibre com basemap MapTiler `streets-v2-dark` e contorno do Brasil em gold
- [ ] Heatmap real via RPC `heatmap_por_viewport` (portar curvas de `arena_screen.dart`
      e normalização de `heatmap_service.dart`)
- [ ] Filtros TIME + ESTADO + SEXO
- [ ] Validar no Samsung Galaxy A15 (navegador)

## Fase 2 — Cadastro e login

- [ ] Login/registro com e-mail + código (Supabase Auth + Resend) e Google OAuth
      (cadastrar URLs de retorno do domínio web no Supabase e no Google Cloud)
- [ ] Endereço: CEP + CPF + telefone + sexo + data de nascimento
- [ ] Mover chamada do CEP Aberto para Edge Function (token em `supabase secrets`)
- [ ] Seleção de time

## Fase 3 — Ranking, Stats e Perfil

- [ ] Ranking e Stats sobre a RPC `stats_contagem`
- [ ] Piso de k-anonimato em `stats_contagem` antes do lançamento público
- [ ] Perfil: troca de time (180 dias), troca de endereço (90 dias), excluir conta

## Fase 4 — Lançamento

- [ ] PWA (manifest + service worker) para instalar no celular
- [ ] Política de Privacidade pública
- [ ] Remover seed (`DELETE FROM user_profiles WHERE origem = 'seed_dev'`)
- [ ] Observabilidade (Sentry)
