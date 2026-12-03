# Changelog — TorcidaRank

Todas as mudanças notáveis neste projeto são documentadas aqui.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/).

---

## [0.12.3] — 2026-06-04

### Added

- **Contorno do Brasil em gold:** fronteira do Brasil renderizada em `#C69520`
  via GeoJSON Natural Earth 1:110m embedado como constante Dart
  (`lib/data/brazil_border.dart`). Abordagem zero-infra: nenhum request ao
  servidor, escala ilimitada. `Country border` do MapTiler restaurado para
  cinza sutil (contexto dos demais países).

### Fixed

- **Gap no contorno do Acre/Rondônia:** a abordagem anterior de filtrar
  `adm0_l/adm0_r` nos vector tiles do MapTiler produzia lacunas nessa região
  por segmentos sem metadado de país no dataset. O GeoJSON embedado elimina
  o gap por completo.

---

## [0.12.2] — 2026-06-03

### Added

- **Filtro de estado no heatmap (todos os níveis):** `p_estado_uf TEXT DEFAULT NULL`
  na RPC `heatmap_por_viewport`. Filtro persiste em municipio, distrito e bairro via
  join com `municipios_ibge`. `heatmap_service.dart` e `arena_screen.dart` conectados.
- **FilterPanel ESTADO funcional:** seleção de estado navega câmera + filtra RPC.

### Fixed

- **`HotZoneCard` label dinâmico:** exibe "bairros" ou "municípios" conforme o
  nível de zoom do heatmap (não mais "pontos" fixo).

---

## [0.12.1] — 2026-06-02

### Fixed

- **Orientação bloqueada em retrato:** `android:screenOrientation="portrait"` no
  `AndroidManifest.xml` + `SystemChrome.setPreferredOrientations` no `main.dart`.
  App não mais rotaciona ao virar o celular.

---

## [0.12.0] — 2026-06-02

### Added

- **StatsScreen:** 6 seções com dados reais — filtro por clube, métricas gerais
  (torcedores/bairros/times), top 10 times com barras horizontais, donut de sexo
  (CustomPainter), barras etárias verticais (CustomPainter), distribuição por região.
- **StatsService** (`lib/services/stats_service.dart`): queries demográficas via
  VIEW `stats_demographics` (security_invoker=false, sem RLS, campos anônimos).
- **RankingScreen:** filtros funcionais — nível territorial (Estado/Município/Bairro),
  time (bottom sheet) e escopo geográfico (bottom sheet). Um time dominante por cidade.
- **RankingService** (`lib/services/ranking_service.dart`): queries territoriais em
  3 níveis com grouping client-side.
- **Filtro de time no mapa:** heatmap renderiza na cor do clube selecionado.
  FilterPanel com seções TIME e ESTADO funcionais (CAMADA/PERÍODO removidos).
- **RPC `heatmap_por_viewport`:** parâmetro `p_time_id INT DEFAULT NULL` adicionado.
  Retrocompatível.
- **VIEW `stats_demographics`:** exposta publicamente no Supabase (sexo,
  data_nascimento, time_id, origem).
- **Seed realista:** 5.075 usuários em 27 cidades via `user_profiles` com
  triggers naturais e dados demográficos (sexo, data_nascimento).

### Fixed

- **Cascade trigger end-to-end:** 110.879 bairros vinculados a distritos via
  centroide mais próximo (`migration 2026-06-01_vincular_bairros_distritos.sql`).
  Cascade `user_profiles → bairro → distrito → municipio → estado → regiao` funciona.

### Changed

- **FilterPanel:** seções CAMADA e PERÍODO removidas. Filtros TIME (heatmap por time)
  e ESTADO (navegação de câmera) adicionados com seletores funcionais.
- **Seed refatorado:** 5.075 usuários realistas com dados demográficos, distribuídos
  em 27 cidades via triggers (não mais inserção direta em fan_count_*).
- **`user_profiles`:** surrogate PK `id BIGSERIAL`, `user_id` nullable, campos
  demográficos (data_nascimento, sexo, phone, verification_level, device_fingerprint).

---

## [Unreleased]

### Infraestrutura — Firebase + CI/CD + Release Android — 2026-05-29

#### Adicionado

- **Firebase Crashlytics:** captura crashes e erros fatais em produção com stack
  trace completo. `FlutterError.onError` e `PlatformDispatcher.onError` roteados
  para `FirebaseCrashlytics.instance`.
- **Firebase Analytics:** `FirebaseAnalyticsObserver` conectado ao `MaterialApp`
  — rastreia navegação entre telas automaticamente. Google Analytics ativado no
  projeto Firebase com localização Brasil.
- **`firebase_options.dart`:** gerado via `flutterfire configure` para os apps
  Android (`com.torcidarank.frontend`) e iOS registrados no projeto `torcidarank-8cd81`.
- **`deploy-supabase.yml`:** workflow GitHub Actions que aplica migrations via
  `supabase db push` em push para `main` (trigger por mudanças em
  `backend/db/migrations/**`). Requer secret `SUPABASE_DB_URL`.
- **`release-android.yml`:** workflow que gera AAB assinado disparado por tag `v*`.
  Decodifica keystore a partir de `KEYSTORE_BASE64`, cria `key.properties` e
  `frontend/.env` a partir de secrets, faz `flutter build appbundle --release`,
  e publica o `.aab` como artefato de 30 dias.
- **`proguard-rules.pro`:** regras mínimas para R8 — mantém classes Flutter,
  MapLibre e Firebase.

#### Alterado

- **`build.gradle.kts`:** release signing lê `key.properties` (local) ou variáveis
  de ambiente `KEY_ALIAS`/`KEY_PASSWORD`/`KEYSTORE_PATH`/`KEYSTORE_PASSWORD` (CI).
  R8/ProGuard habilitados em release. Plugins `google-services` e
  `firebase-crashlytics` adicionados.
- **`settings.gradle.kts`:** plugins `com.google.gms.google-services 4.4.2` e
  `com.google.firebase.crashlytics 3.0.3` declarados.
- **`main.dart`:** inicialização reorganizada — Firebase init antes do Supabase;
  Crashlytics configurado; Analytics passado como dependência para `MyApp`.
- **`ci-frontend.yml`:** ambos os jobs (lint e test) criam `.env` mínimo antes de
  `flutter pub get` para satisfazer o asset declarado no `pubspec.yaml`.
- **`SplashScreen`:** bypass de auth ativado para desenvolvimento — vai direto para
  `ArenaScreen` sem checar sessão. `TODO` marcado para reativar quando telas de
  login/cadastro estiverem prontas.

#### Removido

- `sentry_flutter` removido do `pubspec.yaml` (substituído por Firebase Crashlytics).

---

### Pipeline de Enriquecimento — correções e validação end-to-end — 2026-05-27

#### Corrigido

- **Edge Function `enriquecer_bairros_pendentes` — 3 correções (v2):**
  1. **`api_error` vs `nao_encontrado`:** falhas de API (timeout, HTTP 429, network error)
     não incrementam mais `enriquecimento_tentativas`. O campo `enriquecimento_ultima_tentativa`
     é atualizado para observabilidade, mas o bairro não é penalizado. Antes, um timeout
     silencioso era indistinguível de "bairro não existe no OSM" e consumia uma das 5 chances.
     A resposta do handler agora inclui `apiErrors` para monitoramento.
  2. **Zoom do reverse geocode (16 → 14):** `zoom=16` retorna nomes de rua (nível `highway`),
     não de bairro. `zoom=14` retorna nomes de `suburb`/`neighbourhood`, que é o nível correto
     para o passo 1 do pipeline.
  3. **Validação de nome no forward search:** o passo 2 aceitava qualquer resultado não-vazio
     sem verificar se o nome batia com o bairro buscado. `nomesBatem()` é agora aplicado também
     no resultado do forward search antes de aceitar o match.

- **Diagnóstico root cause — caso Limão (id=105741):**
  - Causa confirmada: zoom=16 retornava "Avenida Nossa Senhora do Ó" (rua) → `nomesBatem` falha.
    O forward search, único caminho viável, retornava `null` por instabilidade de API nas 3
    tentativas anteriores — tratado incorretamente como "não encontrado" (Hipótese G confirmada).
  - Validação: após as 3 correções, o pipeline processou o Limão sozinho na próxima invocação
    do pg_cron, identificou `relation/3049358`, e a Etapa 3 populou `geom_poly` com o polígono
    correto (MULTIPOLYGON, ~200 vértices).

#### Adicionado

- **`find_bairro_by_coords` (PostGIS function):** resolve `bairro_id` por coordenada em dois
  passos — (1) point-in-polygon usando `geom_poly` existente; (2) centroide mais próximo dentro
  de raio configurável (default 1km). Chamada pelo `upsert_bairro` antes do fallback por nome,
  eliminando a fragmentação de bairros como "Vila Carbone" que pertencem geograficamente ao Limão.

- **`upsert_bairro` Edge Function v2:** nova ordem de resolução — (1) espacial via
  `find_bairro_by_coords`; (2) nome via ilike; (3) criação com `precisa_revisao=true`.
  O `match_method` retornado passou a incluir `'spatial_polygon_or_centroid'`.

- **Migration `bairro_id` em `user_profiles`:** fecha a cadeia de rastreabilidade
  `user_profiles → bairros → municipios_ibge → estados_ibge`. Sem este FK o `bairro_id`
  resolvido pelo `upsert_bairro` era descartado.

- **Etapa 3 SP concluída:** `popular_osm_poligonos_bairros.dart SP` processou todos os bairros
  SP com `osm_ok`. Resultado: 9.255 bairros com `geom_poly` (88,4% de cobertura de ways/relations).

#### Análise de impacto (diagnóstico completo)

- 375 bairros SP estão em `coords_ok` com `tentativas ≥ 3` (starvation por ordering).
  Maioria (~335) são loteamentos/condomínios com nomes Correios-only que não existem no OSM
  — `nao_encontrado` é o resultado correto para esses casos. Minoria (~40) são bairros OSM
  legítimos que falharam por instabilidade de API.
- 1 bairro já em `nao_encontrado` (Águas de Santa Bárbara, SP) — recuperável via reset manual.
- Queue starvation identificado: com 77k bairros em `tentativas=0`, bairros com
  `tentativas ≥ 3` ficam 3+ dias sem ser processados. Solução pendente (ver TODO).

#### Corrigido — Auth e cadastro

- `auth_service.dart`: PK `'id'` → `'user_id'` em `upsert`; removidas colunas inexistentes
  (`email`, `display_name`, `avatar_url`). `temCep()` corrigido para `.eq('user_id', ...)`.
- `cep_screen.dart`: PK `'id'` → `'user_id'`; adicionados campos `bairro_id` e
  `geocode_source` ao upsert de `user_profiles`.

---

### Security — 2026-05-23

- Habilita RLS nas tabelas de referência IBGE (`estados_ibge`,
  `regioes_ibge`, `distritos_ibge`, `subdistritos_ibge`, `municipios_ibge`)
  — policies SELECT já existiam mas eram código morto sem RLS ativo
- `spatial_ref_sys` (PostGIS): pertence à extensão (owner: supabase_admin),
  não pode ser alterada via migration de usuário — protegida por design
- Policy DELETE de `usuarios` adiada para frente LGPD funcional
  (requer mapeamento de FKs e anonimização coordenada)

### Documentação reorganizada — 2026-05-22

#### Adicionado
- `CLAUDE.md` na raiz com contexto completo para sessões Claude Code:
  stack, comandos essenciais, mapa de docs, convenções e restrições
- `docs/produto.md` — consolidação de `TorcidaRank_Escopo_Projeto.md`
  e `requisitos_funcionais.md`
- `docs/arquitetura.md` — consolidação de `system_design.md`,
  `ARCHITECTURE.md`, `modelo_de_dados.md`, `DATABASE.md`,
  `ARQUITETURA_HEATMAP.md` e `PERFORMANCE.md`
- `docs/operacao.md` — consolidação de `ESTRATEGIA_GEOLOCALIZACAO.md`,
  `IMPORTACAO_BAIRROS.md` e `DEVELOPMENT.md`
- `docs/adr/` — pasta para Architecture Decision Records

#### Removido
- `docs-backup/` — arquivos originais removidos após consolidação

#### Alterado
- `docs/README.md` — reescrito para refletir a nova estrutura em 3 docs

---

## [Unreleased]

### Identidade visual + migracao de schema + import nacional

#### Adicionado
- Paleta TorcidaRank Imperial Gold aplicada ao heatmap (ciano #06B6D4
  para baixa densidade -> Imperial Gold #C69520 para alta densidade ->
  brasa amarelada #F0E060 no nucleo). Mantem leitura instintiva
  frio->quente alinhada a identidade visual da marca
- Coluna `bairros.municipio_id` (FK direta para `municipios_ibge.id`)
  preenchida via backfill a partir de `cidade_id` legado (Caminho 1
  Fase 4, ja executada manualmente no banco antes deste ciclo)
- Coluna `municipios_ibge.bairros_import_timeout` (boolean) para
  rastrear municipios que tiveram timeout no import nacional
- Coluna `times.estado_id` (FK para `estados.id`, ON DELETE RESTRICT)
  com indice `idx_times_estado_id`. Migration idempotente em
  `backend/db/migrations/2026-05-12_add_estado_origem_to_times.sql`
- Script `scripts/importar_bairros_nacional.dart`: pipeline nacional
  com 3 workers paralelos consumindo queue compartilhada, query
  Overpass com bounding box (~15km) quando municipio tem coords,
  pausa de 1.1s por worker para respeitar rate limit, timeout de 35s,
  retomada automatica via `bairros_importados_em IS NULL`, idempotente
- Script `scripts/reimportar_timeouts.dart`: reprocessa municipios
  marcados com `bairros_import_timeout = true` com 1 worker e timeout
  de 60s
- Scripts auxiliares: `importar_cadeia_completa.dart` (cadeia IBGE
  distrito -> UF), `importar_hierarquia_sp.dart`, `gerar_mock_geojson.dart`,
  `testar_cep_aberto_bairro.dart`, `testar_ibge_subdistritos.dart`,
  `popular_coords_subdistritos.dart`
- Docs novas: `docs/modelo_de_dados.md` (diagrama ER logico completo
  com Mermaid) e `docs/system_design.md` (visao de produto e arquitetura
  sistema-nivel, versao 1.0)

#### Alterado
- `arena_screen.dart`: paleta classica azul/amarelo/vermelho/vinho
  substituida pela paleta TorcidaRank (ciano -> Imperial Gold -> brasa)
- `density_bar.dart`: 4 cores da legenda atualizadas para a nova paleta
- `main_map_screen.dart`: heatmap alinhado com a mesma paleta (tela
  atualmente nao roteada, mas pronta para futura migracao)
- `cep_service.dart` e `coords_service.dart`: removido JOIN com tabela
  legada `cidades`; lookups agora usam `municipio_id` direto em
  `municipios_ibge` (Caminho 1 Fase 5)
- `validar_bairros_pendentes.dart`: usa `municipio_id` e relacao
  `municipios_ibge!inner` em vez de `cidades`
- `importar_bairros_sp.dart`: parametriza `nome_cidade` e `municipio_id`
  via argv (antes hardcoded para SP); generalizado para qualquer cidade
- `validar_estado.dart`: logging estruturado com timestamp ISO,
  contadores de HTTP (total/ok/429/erro) e DB (update ok/falha),
  contexto explicito por chamada ao Nominatim
- `validar_todos_estados.ps1`: novo parametro `PausaEntreEstadosSegundos`
  (default 300s), paths via `Join-Path` robustos a cwd diferente,
  validacao do estado contra lista `$estadosValidos`
- `popular_coords_distritos.dart`: troca `supabase_flutter` por `supabase`
  puro (script standalone, sem runtime Flutter), adiciona paginacao por
  blocos de 500 distritos
- RPC `heatmap_sp_bairros` reescrita para contar diretamente da tabela
  `usuarios` em vez de ler `fan_count_bairro` (que era seed data)
- `pubspec.yaml` (scripts): adiciona `supabase ^2.5.0` e `dotenv ^4.0.0`
- Android `applicationId` e `namespace`: migrado de
  `com.example.frontend` para `com.torcidarank.frontend`
- iOS `PRODUCT_BUNDLE_IDENTIFIER`: migrado de `com.example.frontend`
  para `com.torcidarank.frontend` (6 ocorrencias: 3 Runner + 3 RunnerTests)
- Estrutura do diretorio kotlin: `com/example/frontend/MainActivity.kt`
  renomeado para `com/torcidarank/frontend/MainActivity.kt`
- Docs atualizadas: `docs/ARQUITETURA_HEATMAP.md` (paleta nova +
  `bairros.municipio_id`), `docs/ESTRATEGIA_GEOLOCALIZACAO.md`
  (fluxo resolverBairroId sem JOIN cidades), `docs/IMPORTACAO_BAIRROS.md`
  (reescrita completa para o pipeline nacional automatizado),
  `docs/README.md` (indexa modelo_de_dados e system_design)

#### Corrigido
- Erro factual em `docs/ARQUITETURA_HEATMAP.md`: descricao da tabela
  `bairros` listava `cidade_id (FK -> municipios_ibge.id)`, o que era
  incorreto (cidade_id apontava para `cidades.id` legado, nao para
  `municipios_ibge`)

#### Removido
- Diretorio `frontend/scripts/` (3 arquivos): duplicado obsoleto de
  `popular_coords_distritos.dart` descartado; os outros 2 originais
  (`gerar_mock_geojson.dart`, `testar_ibge_subdistritos.dart`) movidos
  para `scripts/` na raiz junto com os demais scripts standalone
- Diretorio `frontend/android/.../kotlin/com/example/frontend/`
  apos a migracao de `applicationId`

#### Commits principais
- `ac2ff82` feat(heatmap): aplicar paleta TorcidaRank Imperial Gold
- `18146a5` feat(schema): associa times ao estado de origem
- `309b26c` feat(rpc): heatmap_sp_bairros conta direto de usuarios
- `531372e` refactor(services): migra cep+coords para municipios_ibge
- `692e87c` feat(scripts): importacao nacional de bairros via Overpass
- `04298ea` feat(android,ios): migra applicationId para com.torcidarank.frontend
- `bebe69c` docs: adiciona modelo de dados e system design
- `813496d` docs: alinha 3 documentos com a migracao Caminho 1 e import nacional

#### Notas
- O import nacional ainda esta em andamento (cerca de 1000 de 5471
  municipios processados ao final do dia). Pode ser retomado a qualquer
  momento; o script pega apenas registros com `bairros_importados_em IS NULL`
- Apps Android instalados com o package legado `com.example.frontend`
  nao recebem update automatico — precisam ser reinstalados apos a
  migracao para `com.torcidarank.frontend`
- A tabela legada `cidades` permanece no banco com `cidade_id` ainda
  presente em `bairros` e `usuarios`. O drop sera feito na Fase 6 do
  Caminho 1, apos validacao end-to-end com o `municipio_id`

---

## [0.11.0] — 2026-05-17

### Heatmap auto-escalável + mudança de grade visual

#### Adicionado
- RPC `heatmap_por_viewport` agora retorna objeto `stats` no JSON:
  `{total_global, max_visible, p50, p90}` — base para auto-escala
  client-side da curva de heatmap-weight
- Classes `HeatmapStats` e `HeatmapResult` em `heatmap_service.dart`
  encapsulando o retorno tipado da RPC
- Centroide ponderado pelos torcedores nos níveis estado e município
  (antes: centroide geométrico IBGE → Sudeste caía em MG; agora:
  Sudeste cai em SP-RJ onde está a massa)
- Documentação Mermaid do fluxo do heatmap em `docs/ARQUITETURA_HEATMAP.md`

#### Alterado
- Grade de zoom redesenhada para mancha contínua:
  `< 8 município, < 12 distrito, ≥ 12 bairro`
  (níveis estado e região removidos do visual mas mantidos no SQL para
  uso futuro em rankings/filtros)
- Zoom inicial mudado de 7.0 (SP-capital) para 3.0 (Brasil central) —
  centro inicial em (-15.0, -55.0)
- Paleta de cores: vermelho puro → laranja-quente, com vinho profundo
  (#8B1A1A) no centro para alta concentração
- heatmapWeight: curva fixa em escala log (1 → 1M torcedores) substitui
  case-por-nível anterior
- heatmapRadius reduzido em zoom 3-5 (14-18px) para hierarquia visual
  entre estados pequenos e grandes
- Centro inicial do mapa: (-15.0, -55.0) Brasil central (era SP-capital)

#### Corrigido
- Bug crítico `UNSUPPORTED_LAYER_TYPE` ao tentar `setLayerProperties`
  em HeatmapLayer (não suportado no maplibre_gl 0.26.0). Solução: curva
  log fixa no heatmapWeight, sem dependência de setLayerProperties
- Race condition em zoom 12 onde features novas não atualizavam visual
- Pan invertido (sinal trocado) em gestos via GestureDetector universal
- Log duplicado `[TR] nivel=...` — adoção do `trLog()` global em
  `heatmap_service.dart` (removido `debugPrint` direto)

#### Removido
- CircleLayer sobreposta ao heatmap (criada para tooltip antigo,
  causava círculos brancos contornando cada ponto)
- Lógica de auto-escala client-side via `setLayerProperties` em
  HeatmapLayer (não suportada pela versão atual do plugin)

#### Commits principais
- `b8ac939` feat(arena): centroide ponderado para estados e municípios
- `4689079` finaliza Fase 0 do heatmap (pinch + drilldown + cleanup)
- `fd78399` fix sinal invertido pan
- `3e843e3` feat utils: trLog com timestamp ISO

---

## [0.10.0] — 2026-05-16

### Seed de torcedores fake para calibração visual

#### Adicionado
- Coluna `origem TEXT` em `fan_count_municipio` e `fan_count_estado`
  para rastrear dados fake (`origem = 'seed_dev'`)
- Seed massivo: ~1.86M torcedores fake distribuídos em 127 municípios
  brasileiros (capitais + cidades grandes/médias) com distribuição
  realista por times nacionais (Flamengo, Corinthians, Palmeiras, etc.)
  e regionais (Atlético-MG/Cruzeiro em MG, Grêmio/Inter no RS, etc.)
- Marcação dupla nos dados fake:
  `origem = 'seed_dev'` + `atualizado_em = '2099-01-01'`
- Utility global `tr_log.dart` com timestamp ISO em todos os logs

#### Alterado
- Logger do app: padronizado em `trLog()` ao invés de `debugPrint('[TR]...')`
  espalhados em arena_screen e heatmap_service

#### Notas
- Para remover dados fake:
  `DELETE FROM public.fan_count_municipio WHERE origem = 'seed_dev';`
  `DELETE FROM public.fan_count_estado WHERE origem = 'seed_dev';`

---

## [0.9.0] — 2026-05-15

### Gestos universais de pinch zoom (correção Android)

#### Corrigido
- Bug crítico do `onCameraMove` que não disparava em gestos Android com
  Flutter ≥ 3.19 + Platform Views em Virtual Display. Afeta TODO Android
  (não específico do Mali-G57). iOS funciona normal.
- Solução: `GestureDetector` Flutter envolvendo `MapLibreMap`,
  com `zoomGesturesEnabled=false` e `scrollGesturesEnabled=false`.
- Pinch detectado via `_onScaleUpdate` → `animateCamera(CameraUpdate.zoomTo)`
- Pan detectado via `_onScaleUpdate` → `CameraUpdate.scrollBy(dx, dy)`
- Reload disparado em `_onScaleEnd` (não confia em `onCameraIdle` do plugin)
- Debounce de 500ms entre pinches consecutivos

#### Alterado
- Migration `2026-05-14_heatmap_hierarquico.sql` atualizada com:
  - Grade de zoom sem `regiao` no visual
  - Centroide ponderado em estado/município
  - Retorno de `stats` (preparação para auto-escala)

---

## [0.4.1] — 2026-05-14

### Corrigido
- SIGSEGV no MapLibre Android (Mali-G57 + heatmap layer) ao renderizar
  source GeoJSON via setGeoJsonSource — upgrade maplibre_gl 0.25.0 → 0.26.0
- Impeller desabilitado no AndroidManifest como contingência (compatível
  com Skia/OpenGL via SurfaceView)

### Alterado
- Faixas de zoom recalibradas para drilldown mais granular:
  regiao (<4), estado (4-6), municipio (6-8), distrito (8-12), bairro (>=12)
- heatmap-radius reduzido em zoom baixo (3→6, 8→10) para evitar bolha sólida
- heatmap-intensity adicionando rampa por zoom (0.6 a 2.0)
- Curva de heatmap-weight diferenciada por nivel geográfico (case por
  nivel) para acomodar faixas distintas de total: bairro (0-500),
  distrito (0-1500), municipio (0-15000), estado (0-50000), regiao
  (0-200000)
- heatmap-radius reduzido em zoom 8-10 (8→8, 10→10, 11→14) para evitar
  sobreposição de bolhas no nível distrito
- heatmap-intensity recalibrada (0.5/0.9/1.2/1.6) para reduzir
  saturação geral

---

## [0.4.0] — 2026-05-14

### RPC heatmap_por_viewport com drilldown server-side

#### Adicionado
- RPC `heatmap_por_viewport(zoom, bbox)` — drilldown server-side em
  5 níveis geográficos (regiao/estado/municipio/distrito/bairro)
- Índices de centroide nas 5 tabelas geográficas IBGE para filtragem
  por bbox eficiente
- Migration `2026-05-14_heatmap_hierarquico.sql` com FKs corrigidas
  vs spec original

#### Alterado
- `HeatmapService` reescrito: substitui múltiplas RPCs por `fetchHeatmap()`
  que consome GeoJSON pronto da RPC única
- Camada heatmap: `heatmap-weight` agora interpola `total` direto
  (sem normalização client-side)
- Nível bairro usa `usuarios JOIN bairros` (dado real) em vez de
  `fan_count_bairro`
- Debounce de camera idle reduzido de 500ms para 300ms

#### Removido
- `heatmap_sp_bairros` — substituída pela `heatmap_por_viewport`
- `HeatmapPoint`, `HeatmapLevel`, normalização de weight no cliente
- Dependência de GeoJSON estático no Storage
  (`getPointsFromStorage*`, `getPointsFromStorageUsuarios*`)
- `MapLevel` enum e lógica de drilldown client-side

---

## [0.3.0] — 2026-05-12

### Validação e enriquecimento de coords IBGE

#### Adicionado
- Script `validar_estado.dart` — valida coords de distritos e municípios
  por estado via reverse geocoding Nominatim com rate limiter e
  auto-correção de divergentes
- Script `validar_bairros_pendentes.dart` — validação horária de bairros
  sem coords via Google Geocoding + Nominatim
- Script `agendar_validacao.ps1` — executa validação horária automaticamente
- Script `validar_todos_estados.ps1` — executa validação para todos os
  27 estados com pausa de 5min entre cada
- `CoordsService` — resolve coords na hierarquia
  bairro → distrito → município → estado
- Colunas em `usuarios`: usa_coords_herdadas, coords_validadas, coords_nivel
- Colunas em `bairros`: validacao_tentativas, validacao_ultima_tentativa
- Colunas em todas as tabelas geo: fonte_coords, precisa_revisao,
  coords_atualizadas_em
- Coluna `distrito_ibge_id` em bairros — vínculo geográfico por proximidade
- Documentação completa: README.md, ARQUITETURA_HEATMAP.md,
  ESTRATEGIA_GEOLOCALIZACAO.md, IMPORTACAO_BAIRROS.md
- Arquivos de controle: CONTEXT.md, TODO.md, CHANGELOG.md

#### Alterado
- `CepService` refatorado — integrado com CoordsService, retorna
  CepResult com coords resolvidas na hierarquia
- `CepService` agora cadastra bairros sem coords com `precisa_revisao=true`
  e `fonte_coords='pendente'`
- `CepService` atualiza coords de bairros existentes quando CEP Aberto
  retorna coords novas

---

## [0.2.1] — 2026-05-10

### Hierarquia IBGE completa no banco

#### Adicionado
- Hierarquia IBGE completa: regioes_ibge, estados_ibge, municipios_ibge,
  distritos_ibge, subdistritos_ibge
- 10.751 distritos com coords via CEP Aberto (5.097) + Nominatim (2.814)
  + Gemini/manual (417)
- 5.571 municípios com coords calculadas como média dos distritos
- Script `popular_coords_distritos.dart` — popula coords via CEP Aberto
  com paginação e UF correto
- Script `popular_coords_nominatim.dart` — popula coords restantes via
  Nominatim com validação de estado
- Script `popular_coords_subdistritos.dart` — tenta popular subdistritos
  via CEP Aberto
- Script `importar_cadeia_completa.dart` — importa hierarquia completa
  via IBGE API
- Suporte a `bigint` nas tabelas IBGE (IDs muito grandes para integer)

#### Corrigido
- Paginação dos scripts usando `.range(from, to)` com `.order('id')`
- Rate limiter global no Nominatim (1.5s entre requisições)
- Filtro por UF correto no CEP Aberto (antes usava SP fixo)

---

## [0.2.0] — 2026-05-09

### Projeto Flutter + Supabase + MapLibre integrados

#### Adicionado
- Projeto Flutter inicial com MapLibre GL
- Integração Supabase
- `HeatmapService` com RPC `heatmap_sp_bairros()`
- `CepService` com CEP Aberto como fonte principal
- 426 bairros de SP importados via OpenStreetMap (Overpass API)
- Script `importar_bairros_sp.dart` com duas queries (nodes/ways + relations)
- Heatmap funcionando com 500 usuários de teste
- Testes: `cep_service_test.dart`, `cep_aberto_test.dart`
- `flutter_dotenv` para gerenciamento seguro de variáveis de ambiente

---

## [0.1.8] — 2026-05-07

### Bucket Storage team-crests

#### Adicionado
- Bucket público `team-crests` no Supabase Storage para armazenar
  escudos dos times
- Política de leitura pública (`anon` pode fazer GET em qualquer objeto)
- Convenção de nomenclatura: `{slug}.png` (ex: `corinthians.png`)
- Campo `teams.crest_url VARCHAR(500)` para URL completa do escudo

---

## [0.1.7] — 2026-05-07

### Seed de times no Supabase

#### Adicionado
- Tabela `teams` criada no Supabase com migration `create_teams_table`
- 20 times inseridos como seed inicial (regiões Sul, Sudeste e Nordeste):
  FLA, COR, PAL, SAO, SAN, GRE, INT, CAM, CRU, BAH, VIT, SPT, NAU,
  FOR, CEA, CAP, CFC, VAS, BOT, FLU
- Índices: `idx_teams_state`, `idx_teams_slug`, `idx_teams_abbreviation`,
  `idx_teams_active`
- RLS ativa: política pública de SELECT para times com `active = true`
- Trigger `trg_teams_updated_at` para atualização automática de
  `updated_at`
- Função reutilizável `update_updated_at()` disponível para outras tabelas

#### Roadmap
- Expandir para 60 times (Série A, B e C 2026)

---

## [0.1.6] — 2026-05-07

### Arquitetura de cache e performance

#### Adicionado
- `HeatmapService` (`lib/services/heatmap_service.dart`) — busca pontos
  em `heatmap_cache` com fallback automático para mock
- `HeatmapPoint` — model tipado com `lat`, `lng`, `weight`, `city`
- `toGeoJson(points)` — conversão para GeoJSON compatível com MapLibre
- Arquitetura de cache em duas camadas: `heatmap_cache` (Supabase, ~1h
  TTL) + memória Flutter (~5min TTL)
- Função `recalcular_agregados_territoriais()` documentada para batch
  processing via `pg_cron`
- Documentação `docs/PERFORMANCE.md` — análise completa do problema de
  escala e solução
- Documentação `docs/DATABASE.md` — schema completo, índices, RLS e jobs

#### Alterado
- `ArenaScreen._addHeatmapLayer()` agora usa `HeatmapService` em vez de
  `MockTorcedores.geoJson` diretamente
- Import de `mock_torcedores` removido de `arena_screen.dart`

#### Decisão arquitetural
- O app **nunca** consulta `user_profiles` diretamente para dados agregados
- Write path e read path completamente desacoplados via batch job de 1h

#### Commits principais
- `d467cd7` feat(heatmap): buscar pontos do Supabase com fallback para mock

---

## [0.1.5] — 2026-05-07

### Dados mock gerados programaticamente

#### Adicionado
- `MockTorcedores` reescrito para gerar 200 pontos via `Random(42)`
  (seed fixo, resultado determinístico)
- Distribuição realista: SP(120), RJ(30), BH(15), POA(10) e 13 cidades(25)
- Cada ponto agora inclui `weight` (float 0.0–1.0) e `city` (string)
  em `properties`
- `heatmapWeight` com stop intermediário `0.5 → 0.5` para interpolação
  explícita em três pontos

#### Commits principais
- `b4e5101` feat(data): gerar 200 pontos mock programaticamente

---

## [0.1.4] — 2026-05-07

### Heatmap clássico e duplo toque

#### Adicionado
- Paleta de cores clássica no heatmap: azul → verde → amarelo → vermelho
  (10 stops)
- Duplo toque no mapa reseta câmera para posição inicial (centro do
  Brasil, zoom 3.3) com animação de 800ms
- `GestureDetector` com `behavior: HitTestBehavior.translucent` não
  interfere nos gestos nativos do MapLibre
- `_resetCamera()` usa `CameraUpdate.newCameraPosition` com `duration: 800ms`

#### Commits principais
- `bcacf02` feat(arena): paleta de heatmap clássica
- `8be97dc` feat(arena): duplo toque reseta câmera

---

## [0.1.3] — 2026-05-07

### Gestos interativos e zoom limitado

#### Adicionado
- `gestureRecognizers` com `EagerGestureRecognizer` no `MapLibreMap`
- `minMaxZoomPreference: MinMaxZoomPreference(3, 11)`
- Imports explícitos `flutter/foundation.dart` e `flutter/gestures.dart`

#### Corrigido
- Gestos de pinch-to-zoom e pan bloqueados pelo `DraggableScrollableSheet`

#### Commits principais
- `4943606` feat(arena): limitar zoom do mapa entre 3 e 11
- `9ddbfe4` feat(arena): adicionar gestureRecognizers

---

## [0.1.2] — 2026-05-07

### MapTiler streets-v2-dark

#### Adicionado
- Estilo `MapTiler streets-v2-dark` como tile source de produção
- Todas as propriedades de gesto habilitadas explicitamente
- `lib/map/dark_navy_style.dart` — estilo alternativo dark navy

#### Alterado
- Substituído estilo raster CartoCDN pelo estilo vetorial MapTiler

#### Commits principais
- `047dc45` feat(arena): trocar estilo do mapa para streets-v2-dark

---

## [0.1.1] — 2026-04-30

### Mapa funcional com heatmap inicial

#### Adicionado
- `ArenaScreen` com `MapLibreMap` em tela cheia
- Heatmap de torcedores com `HeatmapLayerProperties`
- 45 pontos GeoJSON mock em 15 cidades (`lib/data/mock_torcedores.dart`)
- `ArenaDock` — dock lateral direito
- `ClubRankingSheet` — `DraggableScrollableSheet` com ranking mock
- Toggle de visibilidade do heatmap

#### Commits principais
- `5e5a55e` feat(arena): ArenaScreen com dock lateral e bottom sheet

---

## [0.1.0] — 2026-04-25

### Integração Supabase + Auth

#### Adicionado
- Integração `supabase_flutter` em `main.dart`
- `SupabaseConstants` com URL e anonKey
- `AuthService` com `saveUserProfile()` e `signOut()`
- `LoginScreen` com email/senha e Google OAuth
- `SplashScreen` com verificação de sessão

#### Commits principais
- `7a7e9a0` feat(auth): integrar Supabase com autenticação

---

## [0.0.1] — 2026-04-15

### Setup inicial Flutter + MapLibre

#### Adicionado
- Scaffold Flutter com tema dark navy
- Dependência `maplibre_gl ^0.25.0`
- Configuração Android: `compileSdk = 36`, Java 17
- `RankingScreen`, `MainMapScreen` e widgets de suporte
- Estrutura de pastas completa
- CI/CD via GitHub Actions
- `CONTRIBUTING.md` com fluxo de branches

#### Commits principais
- `3c69f79` feat(ranking): integrar RankingScreen à navegação
- `7fedfc0` feat(ranking): criar tela base de Ranking em Flutter
- `bfc893b` fix(mapa): reverter estilo para Carto Dark Matter