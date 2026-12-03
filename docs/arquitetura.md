# TorcidaRank — Arquitetura

> Consolidado a partir de: `system_design.md`, `ARCHITECTURE.md`, `modelo_de_dados.md`,
> `DATABASE.md`, `ARQUITETURA_HEATMAP.md`, `PERFORMANCE.md`.
> Decisões mais recentes: 2026-05-19.

---

## 1. Stack

| Componente | Tecnologia | Versão |
|---|---|---|
| SDK mobile | Flutter | 3.41.7 |
| Linguagem | Dart | 3.11.5 |
| Mapa | maplibre_gl | 0.26.0 |
| Tiles / estilo | MapTiler streets-v2-dark | — |
| Backend / Auth | supabase_flutter | 2.5.0 |
| Auth social | google_sign_in | 6.2.1 |
| DB | PostgreSQL | 17.6.1 (Supabase — `vdxujzpdgmwbkfwlsnss`, us-east-2) |
| PostGIS | PostGIS | **3.3.7 (habilitado no schema public)** |
| Android compileSdk | Android SDK | 36 |
| Android minSdk | Android SDK | 21 (`flutter.minSdkVersion`) |
| Android targetSdk | Android SDK | 36 |
| JVM | Java / Kotlin | 17 |
| DevTools | Flutter DevTools | 2.54.2 |

---

## 2. Filosofia & Princípios Invioláveis

TorcidaRank não é um dashboard com mapa embutido. É um **mapa que tem um dashboard**.
Cada decisão deve ser avaliada pela pergunta: *"Isso torna o mapa mais fluido, mais rico ou mais responsivo?"*

| Princípio Ventusky | Equivalente TorcidaRank |
|---|---|
| Camadas meteorológicas animadas | HeatmapLayer de densidade de torcedores |
| Pan/zoom sem travamento | `maplibre_gl` com tiles MapTiler Dark |
| Drilldown por zoom natural | Brasil → Município → Distrito → Bairro |
| Painel lateral flutuante | `ArenaDock` (coluna direita) |
| Bottom sheet interativo | `ClubRankingSheet` + `DraggableScrollableSheet` |
| Dados reagindo ao viewport | Ranking reativo por bounding box |

### Regras invioláveis

1. **Nunca processar agregação no frontend.** O backend entrega GeoJSON pronto.
2. **Nunca carregar pontos individuais em escala nacional.** Sempre dados pré-agregados por nível.
3. **O mapa nunca para.** Tiles renderizam independentemente dos dados de torcedores.
4. **O heatmap é apenas uma camada visual.** A fonte da verdade está no PostgreSQL.
5. **O app nunca consulta `user_profiles` diretamente** para rankings ou heatmap — sempre via `heatmap_cache` ou `territorial_rankings`.

---

## 3. Diagrama de Arquitetura

```
┌─────────────────────────────────────────────────────────────────┐
│                        App Flutter                              │
│  ┌──────────────┐   ┌────────────────┐   ┌──────────────────┐  │
│  │  SplashScreen│──▶│  ArenaScreen   │   │  LoginScreen     │  │
│  └──────────────┘   │  (tela central)│   │  (auth bypass*)  │  │
│                     │ ┌────────────┐ │   └──────────────────┘  │
│                     │ │ MapLibreMap│ │                         │
│                     │ └────────────┘ │                         │
│                     │ ┌────────────┐ │                         │
│                     │ │ClubRanking │ │                         │
│                     │ │Sheet       │ │                         │
│                     │ └────────────┘ │                         │
│                     │ ┌────────────┐ │                         │
│                     │ │ ArenaDock  │ │                         │
│                     │ └────────────┘ │                         │
│                     └────────────────┘                         │
│                    HeatmapService (busca + fallback mock)       │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTPS
          ┌────────────────────┼──────────────────┐
          ▼                    ▼                  ▼
  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐
  │  Supabase    │   │  MapTiler    │   │  Google Sign-In  │
  │  Auth + DB   │   │  Tile API    │   │  OAuth           │
  │  (PostgREST) │   │  (MVT/Style) │   └──────────────────┘
  └──────────────┘   └──────────────┘
          │
          ▼
  ┌──────────────────────────────────────────┐
  │  PostgreSQL 17.6.1 + PostGIS 3.3.7       │
  │  - teams                 (read-only pub) │
  │  - user_profiles         (privado/RLS)   │
  │  - territorial_rankings  (cache 1h)      │
  │  - heatmap_cache         (cache 1h)      │
  │  - tabelas IBGE          (hierarquia)    │
  │  - fan_count_*           (triggers)      │
  └──────────────────────────────────────────┘
          │
          ▼
  ┌──────────────────────────────────────────┐
  │  pg_cron — recalcular_agregados_         │
  │            territoriais() — a cada 1h   │
  └──────────────────────────────────────────┘
```

*`LoginScreen` implementado (email + Google), mas `SplashScreen` navega direto para `ArenaScreen`. Auth será reativada quando o onboarding estiver pronto.

### Fluxo de Navegação

```
main() → Supabase.initialize() → SplashScreen
    └── 500ms → ArenaScreen
          ├── MapLibreMap (Positioned.fill)
          │     └── onStyleLoadedCallback → HeatmapService.getHeatmapPoints()
          ├── ClubRankingSheet (DraggableScrollableSheet, initialChildSize: 0.12)
          └── ArenaDock (Positioned, coluna direita)
```

### Write path vs Read path

```
WRITE PATH
App → Supabase Auth → user_profiles (insert/upsert)
                          └── pg_cron agrega na próxima janela de 1h
                              → territorial_rankings
                              → heatmap_cache

READ PATH
App → HeatmapService.getHeatmapPoints()
        └── SELECT FROM heatmap_cache  (<50ms, ~200 linhas)
                 → toGeoJson() → MapLibreMap source
```

Os dois caminhos são completamente desacoplados. O app sempre lê o snapshot mais recente do cache.

---

## 4. Modelo de Dados

### 4.1 Hierarquia Territorial IBGE

```
País → Região → Estado → Município → Distrito → Subdistrito → Bairro
```

Todas as tabelas IBGE têm: `id` (serial PK), `id_ibge` (bigint), `nome`, `centroid_lat`,
`centroid_lon`, `fonte_coords`, `precisa_revisao`, `coords_atualizadas_em`.

| Tabela | Registros | Coords |
|---|---|---|
| `regioes_ibge` | 5 | 100% |
| `estados_ibge` | 27 | 100% |
| `municipios_ibge` | 5.571 | 100% |
| `distritos_ibge` | 10.751 | 100% |
| `subdistritos_ibge` | 646 | 5% |
| `bairros` | 426+ | 100% (SP-capital — **piloto**; expansão pós-validação) |

### 4.2 Tabelas Operacionais

**`teams`** — cadastro de times. Seed: 20 times (roadmap: 60, Séries A/B/C 2026).

```sql
CREATE TABLE teams (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           VARCHAR(60)  UNIQUE NOT NULL,
  abbreviation   CHAR(3)      NOT NULL,
  name           VARCHAR(60)  NOT NULL,
  full_name      VARCHAR(120) NOT NULL,
  primary_color  CHAR(7)      NOT NULL,
  secondary_color CHAR(7)     NOT NULL,
  crest_url      VARCHAR(500),
  state          CHAR(2)      NOT NULL,
  city           VARCHAR(100),
  active         BOOLEAN      DEFAULT true,
  serie          VARCHAR(1),
  created_at     TIMESTAMPTZ  DEFAULT now(),
  updated_at     TIMESTAMPTZ  DEFAULT now()
);
```

**`user_profiles`** — perfil autenticado. Acesso restrito via RLS ao próprio usuário.

```sql
CREATE TABLE user_profiles (
  user_id          UUID        PRIMARY KEY REFERENCES auth.users(id),
  team_id          UUID,
  cep              VARCHAR(9),
  city             VARCHAR(100),
  state            CHAR(2),
  latitude         FLOAT,
  longitude        FLOAT,
  geocode_source   VARCHAR(20),
  neighborhood     VARCHAR(100),
  neighborhood_lat FLOAT,
  neighborhood_lng FLOAT,
  updated_at       TIMESTAMPTZ DEFAULT now()
);
```

**`territorial_rankings`** — cache pré-agregado. Truncado e repopulado pelo `pg_cron` a cada hora.

```sql
CREATE TABLE territorial_rankings (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id       UUID        NOT NULL,
  scope         VARCHAR(20) NOT NULL,   -- 'state' | 'city' | 'country'
  scope_value   VARCHAR(100),
  fan_count     INTEGER     NOT NULL DEFAULT 0,
  dominance     FLOAT,
  rank          SMALLINT,
  calculated_at TIMESTAMPTZ DEFAULT now()
);
```

**`heatmap_cache`** — pontos de heatmap pré-calculados. Lido pelo `HeatmapService`.

```sql
CREATE TABLE heatmap_cache (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  scope        VARCHAR(20),
  scope_value  VARCHAR(100),
  team_id      UUID,
  payload      JSONB,
  generated_at TIMESTAMPTZ DEFAULT now(),
  expires_at   TIMESTAMPTZ
);
```

### 4.3 Tabelas de Domínio (Schema IBGE)

Usadas pelo subsistema de heatmap hierárquico e pelo pipeline de importação.

| Tabela | Descrição |
|---|---|
| `times` | Times com `estado_id` (schema IBGE, paralelo a `teams`) |
| `usuarios` | Usuários com `bairro_id`, `coords_nivel`, `usa_coords_herdadas` |
| `fan_count_bairro/distrito/municipio/estado/regiao` | Agregações populadas via trigger em `usuarios` |
| `metrica_torcida_regiao` | Métricas pré-calculadas polimórficas por `regiao_tipo` |

### 4.4 Integridade Observada

- `user_profiles.team_id`, `territorial_rankings.team_id` e `heatmap_cache.team_id` não têm FK explícita para `teams(id)` no DDL atual.
- `metrica_torcida_regiao.regiao_id` é polimórfico por `regiao_tipo` — sem FK direta única.

### 4.5 Storage

| Bucket | Conteúdo | Acesso |
|---|---|---|
| `team-crests` | Escudos dos times (PNG/SVG/WebP) | Público |

---

## 5. RLS — Row Level Security

| Tabela | Política |
|---|---|
| `teams` | SELECT público para `active = true` |
| `user_profiles` | SELECT e ALL apenas para `auth.uid() = user_id` |
| `territorial_rankings` | SELECT público (dados agregados, sem PII) |
| `heatmap_cache` | SELECT público (coordenadas agregadas, sem PII) |

```sql
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Times são públicos" ON teams FOR SELECT USING (active = true);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário lê próprio perfil"    ON user_profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Usuário escreve próprio perfil" ON user_profiles FOR ALL    USING (auth.uid() = user_id);

ALTER TABLE territorial_rankings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Rankings são públicos" ON territorial_rankings FOR SELECT USING (true);

ALTER TABLE heatmap_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Heatmap é público" ON heatmap_cache FOR SELECT USING (true);
```

Funções SQL do heatmap usam `SECURITY DEFINER` para operar sem expor PII.

### 5.1 k-anonimato nas contagens públicas (2026-12-04)

Migration `2026-12-04_k_anonimato_contagens.sql`. As definições vigentes ficam em `backend/db/functions/`.

- **Regra (K = 5):**
  - `stats_contagem` não devolve grupos com menos de 5 pessoas quando o recorte envolve **sexo** ou
    **faixa etária**, no agrupamento ou no filtro `p_sexo`.
  - `heatmap_por_viewport` com `p_sexo` omite pontos com menos de 5 torcedores e devolve
    `total_global = 0` quando o total por sexo é menor que 5.
  - Contagens por área × time **sem** atributo demográfico continuam exatas: são a premissa pública
    do produto, aceita no cadastro.
- **Papel `anon`:** sem EXECUTE em `change_team`, `change_address`, `delete_own_account` e
  `find_bairro_by_coords` (revogado também de `PUBLIC`). Sem SELECT em `invite_codes`.

**Risco residual: dedução por subtração.** A supressão é por célula, isolada. Se um grupo é escondido
mas os outros grupos e o total do mesmo recorte aparecem, o grupo escondido sai por diferença. Exemplos:
- No total de uma cidade, o total exato (sem demografia) **menos** o grupo "feminino" exibido = o
  grupo "masculino" escondido.
- Vale também entre recortes vizinhos: o estado menos as outras cidades.

**Mitigação futura: arredondamento.**
- Publicar as contagens demográficas arredondadas para múltiplos de 5 (ou com arredondamento
  aleatório controlado), de modo que somas e diferenças deixem de reconstruir células pequenas.
- Avaliar também uma supressão complementar: esconder um segundo grupo quando só um ficaria oculto.

Gatilho para implementar: antes do lançamento público com volume real, ou se surgir um recorte
demográfico com poucas pessoas exibido ao lado do total exato.

---

## 6. Heatmap

> Seção baseada em `ARQUITETURA_HEATMAP.md` — decisões mais recentes: 2026-05-19.

### 6.1 Visão Geral

O heatmap exibe densidade de torcedores em múltiplos níveis geográficos com drilldown automático
por zoom. Cada ponto = 1 unidade geográfica (não 1 usuário), escalando para milhões de cadastros.
A agregação fica no servidor via tabelas `fan_count_*` (populadas por trigger em `usuarios`).

### 6.2 Decisões Arquiteturais

| Data | Decisão |
|---|---|
| 2026-05-09 | Cada ponto = 1 unidade geográfica — escala para milhões |
| 2026-05-09 | CEP como fonte de verdade — não pedir GPS |
| 2026-05-09 | Banco populado previamente — zero chamadas de API em produção |
| 2026-05-09 | Hierarquia de fallback: bairro → distrito → município → estado |
| 2026-05-09 | SECURITY DEFINER nas funções SQL — sem expor PII |
| 2026-05-14 | RPC única `heatmap_por_viewport` — drilldown server-side por zoom + bbox |
| 2026-05-14 | GeoJSON montado no servidor — cliente recebe FeatureCollection pronto |
| 2026-05-15 | GestureDetector Flutter universal (bug Android + Flutter ≥ 3.19) |
| 2026-05-15 | Centroide ponderado por torcedores nos níveis município/estado |
| 2026-05-16 | Seed de ~1.86M torcedores fake (127 cidades) para calibração visual — **nunca aplicado ao banco; substituído em 2026-06-01** |
| 2026-06-01 | Seed sintético de 5.075 usuários em 27 cidades via `user_profiles` com triggers (ver `backend/db/migrations/2026-06-01_seed_dev_5000_users.sql`) |
| 2026-05-17 | Grade de zoom redesenhada: estado/regiao removidos do visual |
| 2026-05-17 | Zoom inicial 3.0, centro do Brasil (-15.0, -55.0) |
| 2026-05-17 | RPC retorna `stats` (total_global, max_visible, p50, p90) |
| 2026-05-17 | `setLayerProperties` revertida — não suporta HeatmapLayer no maplibre_gl 0.26 |
| 2026-05-17 | Curva log fixa no `heatmapWeight` (cobre 1 a 1M torcedores) |
| 2026-05-19 | Paleta: ciano (#06B6D4) → Imperial Gold (#C69520) → brasa (#F0E060) |

### 6.3 Fluxo do Heatmap

```
Usuário move/arrasta o mapa
        ↓ (debounce 500ms via GestureDetector.onScaleEnd)
_reloadMapData()
        ↓
ctrl.getVisibleRegion() → bounds (sw, ne)
        ↓
HeatmapService.fetchHeatmap(zoom, minLon, minLat, maxLon, maxLat)
        ↓
Supabase RPC: heatmap_por_viewport(p_zoom, p_min_lon, p_min_lat, p_max_lon, p_max_lat)
        ↓
Servidor decide nível por zoom:
  zoom <  8  → municipio (fan_count_municipio + municipios_ibge)
  zoom < 12  → distrito  (fan_count_distrito  + distritos_ibge)
  zoom ≥ 12  → bairro    (fan_count_bairro    + bairros)
        ↓
Retorna JSONB: { type, nivel, features: [...], stats: { total_global, max_visible, p50, p90 } }
        ↓
ctrl.setGeoJsonSource('torcida-source', geojson)
        ↓
MapLibre GL renderiza heatmap (weight interpolado por 'total')
```

### 6.4 Grade de Zoom → Nível Geográfico

| Zoom | Nível | Fonte | Pontos esperados |
|---|---|---|---|
| < 8 | municipio | fan_count_municipio + municipios_ibge | ~127 (seed atual) |
| 8 — 11.9 | distrito | fan_count_distrito + distritos_ibge | ~95 (SP capital) |
| ≥ 12 | bairro | fan_count_bairro + bairros | 426 (SP atual) |

Os níveis `estado` e `regiao` estão implementados na RPC mas não são acessíveis pela grade visual —
em zoom baixo (3–7) geram pontos isolados em vez de mancha contínua. Disponíveis para rankings
agregados e filtros server-side.

### 6.5 Calibração Visual

**heatmapWeight — curva log fixa** (maplibre_gl 0.26 não suporta `setLayerProperties` em HeatmapLayer):

```
0       → 0.0    100     → 0.05
1000    → 0.15   10000   → 0.30
50000   → 0.55   200000  → 0.80
700000  → 1.0
```

**heatmapRadius por zoom:** `3→14px · 5→18px · 7→22px · 9→24px · 11→28px · 13→32px · 16→40px`

**heatmapIntensity por zoom:** `0→0.4 · 3→0.5 · 6→0.9 · 10→1.3 · 14→1.7`

**Paleta "TorcidaRank Imperial Gold"** (aplicada 2026-05-19):

| Stop | Cor | Significado |
|---|---|---|
| 0.00 | rgba(6,182,212,0) | transparente |
| 0.05 | rgba(6,182,212,0.25) | ciano translúcido |
| 0.15 | rgba(6,182,212,0.6) | ciano fraco |
| 0.30 | #06B6D4 | Ciano — cor da marca |
| 0.50 | #C69520 | Imperial Gold — transição |
| 0.70 | #D4A830 | dourado médio-quente |
| 0.85 | #E8C060 | dourado claro |
| 1.00 | #F0E060 | Brasa — núcleo de máxima densidade |

### 6.6 Centroide Ponderado

Para níveis `estado` e `municipio` (que agregam filhos):
```
lng_p = Σ (m.centroid_lon × m.total) / Σ m.total
lat_p = Σ (m.centroid_lat × m.total) / Σ m.total
```
Níveis `distrito` e `bairro` (folhas) usam centroide IBGE direto.

### 6.7 Workaround de Gestos — Android

Bug do maplibre_gl 0.26 + Android + Flutter ≥ 3.19: `onCameraMove` não dispara durante pinça
em Platform Views em Virtual Display. iOS funciona com gestos nativos do MapLibre.

**Solução:** `GestureDetector` Flutter universal com `zoomGesturesEnabled=false`:

```
GestureDetector
  ├── onScaleStart  → guarda _pinchBaseZoom e _pinchBaseLatLng
  ├── onScaleUpdate → CameraUpdate.zoomTo + CameraUpdate.scrollBy(+dx, +dy)
  └── onScaleEnd    → _reloadMapData() (debounce 500ms)
```

### 6.8 Seed de Dados Fake

~1.86M torcedores distribuídos em 127 municípios. Marcados com `origem = 'seed_dev'` e
`atualizado_em = '2099-01-01'`. Remover em produção:

```sql
DELETE FROM public.fan_count_municipio WHERE origem = 'seed_dev';
DELETE FROM public.fan_count_estado    WHERE origem = 'seed_dev';
```

Migration: `backend/db/migrations/2026-05-14_heatmap_hierarquico.sql`

### 6.9 Serviços Flutter

| Serviço | Arquivo | Responsabilidade |
|---|---|---|
| `HeatmapService` | `lib/services/heatmap_service.dart` | Chama RPC, retorna `HeatmapResult{geojson,stats,nivel}` |
| `CepService` | `lib/services/cep_service.dart` | Fluxo completo de cadastro via CEP |
| `CoordsService` | `lib/services/coords_service.dart` | Resolve coords na hierarquia bairro→estado |

### 6.10 Bugs Conhecidos

| Bug | Solução adotada |
|---|---|
| SIGSEGV no Mali-G57 com `setGeoJsonSource` | Upgrade maplibre_gl 0.25→0.26, Impeller off |
| `onCameraMove` não dispara em Android (Flutter ≥ 3.19) | GestureDetector Flutter universal |
| `setLayerProperties` não suporta HeatmapLayer | Curva log fixa, sem update dinâmico |
| Pan invertido após GestureDetector | Sinal positivo em `CameraUpdate.scrollBy(dx, dy)` |
| Log `[TR]` duplicado | `debugPrint` migrado para `trLog()` em `utils/tr_log.dart` |

### 6.11 Estratégia de Rollout (SP primeiro)

O heatmap está sendo **validado em São Paulo** antes da expansão nacional.
SP-capital é o piloto: bairros importados, PostGIS e cruzamento de dados serão verificados lá primeiro.

| Fase | Escopo | Estado |
|---|---|---|
| Piloto | SP-capital (426 bairros) | ✅ operacional |
| Frente 1 | PostGIS `geography(Point)` em todas as 6 tabelas IBGE | ⏳ pendente |
| Frente 2 | Polígonos OSM `MultiPolygon` para municípios SP | ⏳ pendente |
| Expansão | RJ, BH, POA, demais capitais | ⏳ pós-validação SP |
| Nacional | Todos os municípios | ⏳ pós-expansão capitais |

**Limitações intencionais até o fim do piloto SP:**
- Zoom ≥ 12 fora de SP retorna dados esparsos (sem bairros importados nas demais cidades).
- Distritos fora de SP quase inexistentes no IBGE (SP: 96, BH: 3, RJ: 1) — aceito como restrição do nível intermediário.
- Auto-escala visual revertida: aguarda suporte de `setLayerProperties` para HeatmapLayer.
- iOS não testado: workaround de gestos foi pensado para Android.

---

## 7. Performance & Cache

### 7.1 Problema: consultas diretas em user_profiles não escalam

| Métrica | Sem cache | Com heatmap_cache |
|---|---|---|
| Linhas varridas | 1.000.000+ | ~200 |
| Tempo de resposta | 2s–8s | < 50ms |
| Custo de egress | Alto | Desprezível |

### 7.2 Solução: Batch Processing com pg_cron

```sql
SELECT cron.schedule('recalcular-heatmap', '0 * * * *',
  $$ SELECT recalcular_agregados_territoriais(); $$);
```

50.000 cadastros em 1 hora → **1 recálculo atômico** em vez de 50.000 triggers individuais.

| Janela | Intervalo | Motivo |
|---|---|---|
| Dia normal (07h–22h) | 1h | Volume estável |
| Dia de jogo (Brasileirão) | 15min | Pico de engajamento |
| Madrugada (00h–06h) | 6h | Volume mínimo |

### 7.3 Camadas de Cache

```
user_profiles (fonte de verdade — 1M+ linhas)
       │ pg_cron — 1x por hora
       ▼
territorial_rankings (~500 linhas)    heatmap_cache (~200 linhas, GeoJSON)
       │                                     │
       └──────────────┬──────────────────────┘
                      │ HeatmapService
                      ▼
              App Flutter (cache em memória: 5 min)
```

### 7.4 Regra: onde ler cada tipo de dado (atualizado 2026-05-29)

| Operação | Onde ler | Observação |
|---|---|---|
| Renderizar heatmap | `fan_count_*` via RPC `heatmap_por_viewport` | `heatmap_cache` existe mas não é consumida pelo app na v1 |
| Ranking por cidade | `fan_count_municipio` + joins IBGE + `times` | `territorial_rankings` existe mas está vazia — nenhum job a popula |
| Perfil do próprio usuário | `user_profiles` (via RLS) | Trigger `trg_fan_counts_user_profiles` atualiza `fan_count_*` no INSERT/UPDATE |
| Dados de times | `times` | Tabela `teams` foi dropada em `2026-05-26_unificar_teams_times.sql` |

`territorial_rankings` e `heatmap_cache` são estruturas legadas/futuras — não estão no caminho crítico da v1.
Ver **ADR-005** (`docs/adr/005-territorial-rankings-deferred.md`) para decisão e critérios de reativação.

### 7.5 Índices de Suporte

```sql
CREATE INDEX idx_territorial_state   ON territorial_rankings(state);
CREATE INDEX idx_territorial_team_id ON territorial_rankings(team_id);
CREATE INDEX idx_teams_slug          ON teams(slug);
CREATE INDEX idx_teams_abbreviation  ON teams(abbreviation);
CREATE INDEX idx_teams_active        ON teams(active) WHERE active = true;
```

---

## 8. PostGIS 3.3.7

PostGIS 3.3.7 está habilitado no schema `public`. As tabelas IBGE usam colunas `centroid_lat`/`centroid_lon`
(float). Para ativar queries geoespaciais nativas sem breaking change:

```sql
ALTER TABLE municipios_ibge ADD COLUMN geom GEOMETRY(Point, 4326);
UPDATE municipios_ibge
  SET geom = ST_SetSRID(ST_MakePoint(centroid_lon, centroid_lat), 4326);
CREATE INDEX idx_municipios_geom ON municipios_ibge USING GIST(geom);

-- Bbox via PostGIS (muito mais rápido que cálculo manual com FLOAT)
WHERE ST_Within(geom, ST_MakeEnvelope(west, south, east, north, 4326))
```

---

## 9. Configurações Críticas Android

```kotlin
android {
  compileSdk = 36
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  kotlinOptions { jvmTarget = JavaVersion.VERSION_17.toString() }
  defaultConfig {
    minSdk = flutter.minSdkVersion  // 21
    targetSdk = 36
  }
}
```

Configuração do `MapLibreMap` (arena_screen.dart):

```dart
MapLibreMap(
  gestureRecognizers: <Factory<OneSequenceGestureRecognizer>>{
    Factory<OneSequenceGestureRecognizer>(() => EagerGestureRecognizer()),
  },
  styleString: 'https://api.maptiler.com/maps/streets-v2-dark/style.json?key=KEY',
  initialCameraPosition: const CameraPosition(
    target: LatLng(-15.0, -55.0),  // centro do Brasil
    zoom: 3.0,
  ),
  minMaxZoomPreference: const MinMaxZoomPreference(3, 16),
  zoomGesturesEnabled: false,     // gestos via GestureDetector
  scrollGesturesEnabled: false,
  compassEnabled: false,
  myLocationEnabled: false,
)
```

`EagerGestureRecognizer` faz o `MapLibreMap` vencer a arena de gestos contra o `DraggableScrollableSheet`.
`Factory` e `EagerGestureRecognizer` exigem imports explícitos com `show` — importar só `flutter/material.dart` não é suficiente.

---

## 10. ADRs

### ADR-001: MapTiler streets-v2-dark como estilo de produção
**Decisão:** tiles vetoriais MapTiler Dark.
**Razão:** visual dark alinhado ao tema (#071827), labels em português, tiles vetoriais com ruas e fronteiras nítidas.

### ADR-002: Heatmap calculado no backend
**Decisão:** backend agrega e normaliza `weight` (0.0–1.0); frontend apenas renderiza HeatmapLayer.
**Razão:** evitar processamento no mobile, consistência dos dados, cache de GeoJSON no CDN.

### ADR-003: Supabase como backend MVP
**Decisão:** PostgreSQL + Edge Functions + Auth via Supabase.
**Razão:** custo zero até 10k MAU; Auth pronto; PostgREST como escape hatch.
**Risco ativo:** projeto dorme após 1 semana sem atividade no free tier → mitigar com cron de ping.

### ADR-004: Flutter somente (sem React Native)
**Decisão:** 100% Flutter/Dart.
**Razão:** maplibre_gl tem melhor suporte em Flutter; performance nativa para renderização de mapa; único codebase Android+iOS.

### ADR-005: GestureDetector Flutter universal
**Decisão:** gestos do mapa interceptados via `GestureDetector` com `zoomGesturesEnabled=false`.
**Razão:** bug maplibre_gl 0.26 + Android + Flutter ≥ 3.19 impede `onCameraMove` durante pinça.

### ADR-006: Batch processing (pg_cron) em vez de trigger por cadastro
**Decisão:** job `pg_cron` a cada hora em vez de trigger `AFTER INSERT ON user_profiles`.
**Razão:** evita lock contention, CPU esgotada em picos e estado intermediário visível. 50k cadastros → 1 recálculo.

### ADR-007: Curva log fixa no heatmapWeight
**Decisão:** curva log estática, não dinâmica.
**Razão:** maplibre_gl 0.26 não suporta `setLayerProperties` em HeatmapLayer. A curva log escala naturalmente de 1 a 1M+ sem atualização dinâmica.

### ADR-008: CEP como fonte de verdade (não GPS)
**Decisão:** localização do usuário resolvida a partir do CEP.
**Razão:** GPS é invasivo para endereço residencial; CEP tem granularidade suficiente para heatmap por bairro/município.

### ADR-009: Resolução do bairro pelo nome antes da coordenada (2026-12-04)
**Decisão:** a `buscar_cep` (usada pelo site) e a `upsert_bairro` resolvem o `bairro_id` nesta ordem:
1. **nome exato normalizado** no município: RPC `find_bairro_by_nome` (`unaccent` + `lower` + `trim`,
   espaços colapsados; só `service_role`);
2. **polígono**: ponto do CEP dentro de `geom_poly` (`find_bairro_by_coords`);
3. **centroide** mais próximo a menos de 1 km (`find_bairro_by_coords`);
4. **criação** de bairro novo com `precisa_revisao = true` (grava a coordenada e o logradouro do CEP).

**Razão:** a coordenada do CEP Aberto erra justamente onde importa. Exemplo: CEP 02752080
("Vila Carbone", Zona Norte) vem com o ponto na Zona Leste, a 16,6 km do bairro. Com a busca
espacial primeiro, o resultado era Vila Carrão (105820). Com o nome primeiro, é Vila Carbone (156982).

**Escritas:**
- **Match por nome:** não grava nada vindo do CEP, nem coordenada nem logradouro.
  - Se o bairro não tem centroide, só marca `enriquecimento_status = 'pendente'`. Exceção: bairros em
    `revisao_manual` ou `nao_encontrado` ficam como estão.
  - Até o enriquecimento rodar, o heatmap mostra esse bairro pelo distrito/município.
- **Match espacial:** preenche a coordenada só se o bairro não tinha.
- **Usuários existentes:** o `bairro_id` deles não foi recalculado.

**Desempate entre homônimos por acento** (87 grupos em 2026-12-03, como "Santo Antonio" e
"Santo Antônio"), nesta ordem:
1. grafia idêntica;
2. bairro com polígono;
3. bairro com `geom`;
4. bairro com centroide;
5. menor `id`.

Migration: `2026-12-04_find_bairro_by_nome.sql`.
Versões publicadas: `buscar_cep` v3, `upsert_bairro` v6.

---

## 11. Infraestrutura & Custos

| Fase | Usuários | Custo estimado |
|---|---|---|
| MVP | 0 → 10k | ~$0/mês (Supabase Free + MapTiler) |
| Crescimento | 10k → 100k | ~$25–$50/mês (Supabase Pro) |
| Produção | 100k → 1M+ | ~$220–$526/mês (Scale + Redis + CDN) |

**Tiles:** manter MapTiler no MVP; migrar para **Protomaps self-hosted** quando atingir 100k usuários ativos.

---

## 12. Riscos e Mitigações

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Supabase free tier suspenso (>1 semana inativo) | Alto | Cron de ping ou migrar para Pro |
| `maplibre_gl` descontinuado no Android | Baixo | Fork ativo; manter versão estável |
| GeoJSON muito grande em nível nacional | Médio | Limitar a 500 pontos (top cidades) |
| iOS: `maplibre_gl` sem suporte completo | Médio | Testar antes de publicar na App Store |
| Tiles sem rate limit documentado | Médio | Fallback para Stadia Maps; monitorar 4xx |
| Reidentificação por subtração em contagens demográficas (k-anonimato por célula, §5.1) | Médio com base pequena | Arredondamento das contagens demográficas e/ou supressão complementar |

---

## 13. Migrations Aplicadas

| Nome | Data | Descrição |
|---|---|---|
| `create_teams_table` | 2026-05-07 | Tabela teams, 20 times seed, índices, RLS, trigger updated_at |
| `heatmap_hierarquico` | 2026-05-14 | Seed 1.86M torcedores, RPC heatmap_por_viewport |
| `add_osm_relation_timeout_to_municipios` | 2026-05-22 | (pendente aplicação) |
