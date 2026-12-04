# Expansão — fases futuras

Itens decididos e **adiados**. Nada disto está no site hoje; quando entrar, registrar em `docs/decisoes.md`.

## Torcedores no exterior (só times brasileiros; site em português)

Adiado em 2026-12-04: por enquanto o cadastro é só para quem mora no Brasil. Quem não mora tem a saída
"Não moro no Brasil" na etapa de endereço (aviso "Por enquanto, só no Brasil" + exclusão da conta).

### Já pronto no banco (inerte, sem uso no site)

Migration `backend/db/migrations/2026-12-04_torcedores_exterior.sql` (commit `eb471a0`), aplicada em produção:

- `user_profiles.pais_codigo char(2) NOT NULL DEFAULT 'BR'` e `cidade_exterior text`; todos os perfis são `BR`.
- CHECK `chk_user_profiles_local_por_pais`: no Brasil, sem cidade do exterior e, com time, com bairro; no
  exterior, sem bairro e, com time, com cidade.
- `fan_count_pais (pais_codigo, time_id, total_torcedores)`, mantida pelo trigger `trg_fan_counts_user_profiles`
  (que dispara também em `UPDATE OF pais_codigo`). Sem leitura direta para `anon`/`authenticated`.
- `stats_contagem` conta só `pais_codigo = 'BR'`; o heatmap só lê bairros, então o exterior nunca entra no Brasil.
- `change_address` volta o perfil para o Brasil; `change_address_exterior(p_pais_codigo, p_cidade)` muda para o
  exterior. As duas dividem o prazo de 90 dias (`address_change_history` ganhou `pais_codigo_anterior/novo`).
- RPC pública `ranking_exterior()` com k-anonimato K = 5 por país × time ("Outros países" para os menores).
- Testes: `backend/db/tests/2026-12-04_exterior.sql` (trigger, CHECK, k-anonimato; roda numa transação desfeita).
- Base de teste: 30 perfis `seed_dev` no exterior (`scripts/seed_dev_exterior.sql`), inertes; saem com a mesma
  remoção da base de teste (TODO.md).

### Fase futura (não fazer agora)

- Opção "Moro fora do Brasil" na etapa de endereço: país + cidade + nascimento + sexo; CPF e celular opcionais
  (CPF brasileiro; celular internacional E.164). Idade mínima de 16 anos na União Europeia, 13 nos demais.
- Lista ISO 3166-1 completa de países com nomes em português e busca.
- Sugestão da opção pelo país do visitante (cabeçalho `CF-IPCountry`, via um Worker com `run_worker_first`),
  só sugestão, nunca bloqueio.
- Código postal do exterior e importação de cidades do mundo (GeoNames, tabela `cidades_mundo`).
- Aba "Exterior" no `/ranking`: mapa-múndi (MapLibre, sem a máscara do Brasil) com um círculo por país no
  centróide (Natural Earth), tamanho pelos torcedores e cor do time líder (regra de `coresComparacao`), só países
  com 5+; ranking de países e dos times mais fortes no exterior.
- Home: "+ N torcedores no exterior" (N ≥ 5) com link para a aba.
- `/perfil`: mostrar o país; "Trocar endereço" entre Brasil e exterior (90 dias).
- `/privacidade`: seção para quem mora fora do Brasil (dados, base legal, exclusão) e GDPR para residentes da UE.
