# TorcidaRank v1 — Limitações Declaradas

Limitações conhecidas e aceitas no escopo da v1. Não são dívidas técnicas;
são decisões explícitas de escopo a serem endereçadas nas versões indicadas.

---

## Heatmap — zoom de distrito (zoom 8–11)

**Status:** FUNCIONAL em dev com dados de calibração ✓

`fan_count_distrito` inflado artificialmente (×200, piso 2.000) para compensar
curva `heatmapWeight` em `arena_screen.dart` calibrada para datasets de 1M+ usuários.
Com seed de 5.075 usuários, distritos ficavam com max=320 — abaixo do limiar
mínimo visível (~1.000 torcedores por distrito).

Em produção com usuários reais a inconsistência se resolve naturalmente conforme
o volume cresce. `fan_count_distrito` será reconstruído pelo trigger ao deletar o seed.

**Zoom ≥ 12 (bairro):** não testado com dados reais de escala suficiente —
calibração do nível bairro a verificar com volume real.

---

## Filtros do Mapa

### Filtro por período (D / S / M / T) — visual-only

**Status:** chip destaca a seleção visualmente, mas não altera o resultado da query.

**Causa:** o RPC `heatmap_por_viewport` aceita apenas `p_zoom` e viewport bounds.
Não expõe parâmetro `p_period`.

**Versão alvo:** v1.1 — estender `heatmap_por_viewport` com `p_period` e
conectar `_period` do state ao `fetchHeatmap`.

---

### Layer "Time" — ausente da UI

**Status:** botão removido do `FilterPanel`. `HeatLayer` enum tem valor único `density`.

**Causa:** backend não implementa filtro por `time_id` no heatmap viewport.

**Versão alvo:** v1.1 — adicionar `HeatLayer.team`, expor botão no painel e
passar `p_team_id` ao RPC quando backend suportar.

---

### Layer "Disputa Territorial" — ausente da UI

**Status:** botão removido do `FilterPanel`.

**Causa:** backend não implementa cálculo de disputa territorial entre torcidas.

**Versão alvo:** v1.2 — adicionar `HeatLayer.fight` após algoritmo de disputa
estar disponível no backend.

---

## Clubes

### Crests / escudos dos clubes — placeholder de sigla

**Status:** disco circular com 3 letras (COR, FLA, CAM…) em todas as telas.

**Causa:** assets de crests reais não fornecidos. Decisão de escopo alinhada com PM.

**Versão alvo:** a definir — substituir placeholders por SVGs reais quando
o time de design/PM fornecer os assets.

---

## Perfil do Usuário

### Badge de ranking "Torcedor #X.XXX" — ausente

**Status:** badge omitido da ProfileScreen.

**Causa:** não existe tabela de ranking de usuários no schema atual.

**Versão alvo:** v1.1 — implementar ranking após definição do modelo de pontuação.

---

### Múltiplos times favoritos — limitado a 1

**Status:** ProfileScreen mostra "1 / times" quando `user_profiles.time_id` está preenchido.

**Causa:** `user_profiles.time_id` é campo único (integer). Schema não suporta lista de times.

**Versão alvo:** v1.1 — criar tabela `user_teams` (N:N) e atualizar ProfileScreen.

---

### Badge de contagem de notificações — ausente

**Status:** menu row "Notificações" exibido sem badge numérico.

**Causa:** não existe tabela de notificações no schema.

**Versão alvo:** a definir com PM.

---

## Ranking

### territorial_rankings — tabela não utilizada na v1

`territorial_rankings` existe no schema mas está vazia e sem job que a popule.
O ranking v1 lê diretamente de `fan_count_municipio` via join com `municipios_ibge`,
`estados_ibge` e `times`. Indicadores de `dominance` e `rank` pré-calculados ficam para v1.1.

**Versão alvo:** v1.1 — criar job que popula `territorial_rankings` a partir de `fan_count_*`.

---

### Filtros de time e período no Ranking — visual-only

**Status:** chips "Todos os times" e "Mês" exibidos mas sem efeito na query.

**Causa:** query de ranking (`fan_count_municipio`) não tem parâmetros de filtro no PostgREST.
Exigiria RPC dedicado ou view filtrada.

**Versão alvo:** v1.1 — criar RPC `ranking_municipio(p_team_id, p_period)`.

---

### Bairro mais quente por cidade no Ranking — ausente

**Status:** coluna de bairro não exibida nas linhas de ranking (campo omitido).

**Causa:** `fan_count_municipio` não contém dado de bairro. Exigiria sub-query em
`fan_count_bairro` por cidade/time.

**Versão alvo:** v1.1 — adicionar join com top bairro por municipio.

---

## StatsScreen

### StatsScreen — fora da v1

A tela de estatísticas foi removida do escopo da v1 por duas razões:

**Componentes sem schema de suporte:**
- "Variação % vs mês anterior" — requer tabela de snapshots mensais inexistente
- "Cidade em crescimento" — requer série histórica por cidade inexistente

**Componentes com schema mas sem dado:**
- Torcedores ativos, TOP 6 times, Bairro mais quente, Estados cobertos —
  schema existe mas tabelas (`user_profiles`, `fan_count_*`) estão vazias na v1

| Componente | Schema | Dado | Query |
|---|---|---|---|
| Torcedores ativos | ✅ | ❌ zero | `SELECT COUNT(*) FROM user_profiles` |
| +18% vs mês anterior | ❌ | ❌ | Requer snapshot table inexistente |
| Chart TOP 6 times | ✅ | ❌ zero | `SELECT time_id, SUM(total_torcedores) FROM fan_count_municipio GROUP BY time_id LIMIT 6` |
| Cidade em crescimento | ❌ | ❌ | Requer série histórica por cidade inexistente |
| Bairro mais quente | ✅ | ❌ zero | `SELECT ... FROM fan_count_bairro ORDER BY total_torcedores DESC LIMIT 1` |
| Estados cobertos | ✅ | ❌ zero | `SELECT COUNT(DISTINCT estado_id_ibge) FROM fan_count_municipio JOIN municipios_ibge` |

Aba Stats mantida no BottomNav com placeholder "Em breve". Será reativada quando:
(1) houver volume de cadastros após o lançamento e (2) for criada uma tabela de
snapshots históricos para alimentar métricas de variação temporal.

**Versão alvo:** v1.1

---

### Gráficos de sexo/idade e filtro por sexo — quebrados no app Flutter (2026-12-01)

**Status:** com o app Flutter **congelado** (decisão de produto 2026-12-01,
avaliando migração para site/PWA), os gráficos de distribuição por sexo e
por idade da StatsScreen e o filtro por sexo de Ranking/Stats **deixaram de
funcionar** após o fechamento das views `stats_demographics` e
`stats_demographics_full`.

**Causa:** as views expunham 1 linha por usuário (sexo, data_nascimento,
time_id, bairro_id) para `anon`/`authenticated` com `security_invoker=false`
— erro "Security Definer View" do Security Advisor e risco LGPD. A migration
`2026-12-01_fechar_stats_demographics_views.sql` ativou
`security_invoker=true` e revogou todos os privilégios de `anon`/`authenticated`.
`stats_service.dart` e `ranking_service.dart` ainda leem as views e agora
recebem erro de permissão. Perda aceita: `frontend/` não foi alterado.

**Consumo correto daqui em diante:** `rpc('stats_contagem')` (migration
`2026-12-01_stats_contagem_rpc.sql`), que devolve só contagens agregadas,
nunca dado individual:

```dart
supabase.rpc('stats_contagem', params: {
  'p_agrupar': ['sexo'],          // whitelist: sexo, faixa_etaria, time_id,
                                  // bairro_id, municipio_ibge_id,
                                  // estado_db_id, regiao_id_ibge
  'p_time_id': 2,                 // filtros opcionais: p_time_id, p_sexo,
                                  // p_estado_db_id, p_municipio_ibge_id
});
// -> formato: [{"sexo": "feminino", "total": N}, {"sexo": "masculino", "total": M}]
```

**Pendência antes do lançamento público — piso mínimo de contagem
(k-anonimato):** `stats_contagem` hoje devolve grupos de qualquer tamanho,
inclusive `total = 1`. Combinando filtros (ex.: time + município + sexo +
faixa etária) é possível isolar um indivíduo. Avaliar ocultar ou agrupar
grupos com `total < 3` (ou outro piso definido) antes do lançamento.

**Versão alvo:** site/PWA (consumir `stats_contagem`); piso de k-anonimato
antes do lançamento público.

---

## Ranking

### Dominance de time por cidade — calculada em query, não pré-computada

**Status:** `territorial_rankings` existe mas está vazia. Ranking v1 lê `fan_count_municipio`
direto; `dominance` e `rank` não são pré-calculados.

**Versão alvo:** v1.x — ver ADR-005 (`docs/adr/005-territorial-rankings-deferred.md`).

---

## Dados

### fan_count_estado e fan_count_regiao — populadas via trigger

**Status:** populadas automaticamente via `fn_ajustar_fan_counts` quando usuários se cadastram
(cascade bairro → distrito → municipio → estado → regiao). Com seed de 5.075 usuários, ambas
têm dados. Em produção, crescem proporcionalmente ao volume de cadastros.

**Nota:** nenhum nível do heatmap visual lê `fan_count_estado` ou `fan_count_regiao` diretamente
na v1 (níveis estado e regiao foram removidos da grade de zoom — ver `arquitetura.md §6.4`).
Disponíveis para rankings agregados futuros.

---

### spatial_ref_sys — RLS Disabled in Public (PostGIS)

**Status:** Security Advisor sinaliza `rls_disabled_in_public` para
`public.spatial_ref_sys`.

**Causa:** tabela pertence à extensão PostGIS, `owner=supabase_admin`. Migrations
de usuário rodam como `postgres`, que não tem permissão para `ALTER TABLE` em
objeto de `supabase_admin` — confirmado em 2026-06-12 (`2026-05-22_rls_quick_wins.sql`
já documentava essa limitação corretamente).

**Risco real:** baixo — `spatial_ref_sys` contém apenas definições de sistemas
de referência espacial (EPSG), dado público e não sensível, sem relação com
dados de usuários.

**Versão alvo:** não endereçável via migration de usuário; aceito como exceção
permanente, comum em projetos Supabase com PostGIS.

---

### Seed de desenvolvimento — inconsistência intencional

**Status:** `fan_count_distrito` inflado artificialmente (×200, piso 2.000) para calibração visual.
Demais tabelas `fan_count_*` refletem os 5.075 usuários do seed via trigger.

**Remover antes do launch:**
```sql
DELETE FROM user_profiles WHERE origem = 'seed_dev';
-- triggers cascadeiam -1 automaticamente em todas as fan_count_*
```

---

## [ROADMAP] Aba TIME — Jogos e Resultados

**Status:** Fora do escopo de v1. Registrado para avaliação em v1.5 ou v2.

**Descrição:**
Adicionar uma quinta aba "TIME" na bottom navigation bar, exibindo
informações esportivas em tempo real e agenda do time de coração do
usuário autenticado.

**Funcionalidades previstas:**
- Card de jogo AO VIVO (placar, minuto, gols) — exibido apenas quando
  o time estiver em campo
- Próximo jogo (data, adversário, campeonato, estádio)
- Últimos resultados
- Classificação no campeonato atual

**Fonte de dados:** api-futebol.com.br
- Endpoint ao vivo:        GET /v1/ao-vivo
- Próximas partidas:       GET /v1/times/{time_id}/proximas-partidas
- Partidas anteriores:     GET /v1/times/{time_id}/partidas-anteriores
- Autenticação:            Bearer token no header Authorization
- Plano gratuito:          100 req/dia (suficiente para beta com cache)
- Plano ao vivo:           ~R$ 75/mês (atualização a cada 30s)

**Estratégia de cache sugerida:**
  Armazenar resposta da API em tabela auxiliar no Supabase
  (ex: `cache_jogos`) com coluna `atualizado_em`. Revalidar apenas
  se `atualizado_em` < now() - interval '5 minutes', evitando
  consumo desnecessário de requisições.

**Diferencial competitivo (v2+):**
  Cruzar dado do jogo com o heatmap territorial — exibir onde estão
  concentrados os torcedores do time adversário na cidade do usuário
  no dia da partida.

**Pré-requisitos para implementação:**
  - `time_id` da api-futebol mapeado para cada clube cadastrado
    na tabela `clubes` do Supabase (nova coluna `api_futebol_id`)
  - Perfil do usuário implementado (Etapa 7 concluída)
  - Definição do plano de API (gratuito para beta, pago para produção)

**Decisão pendente:** escolha do plano (gratuito vs pago) deve
considerar DAU no momento da implementação.
