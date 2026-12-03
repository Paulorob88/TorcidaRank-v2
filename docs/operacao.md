# TorcidaRank — Operação

> Consolidado a partir de: `ESTRATEGIA_GEOLOCALIZACAO.md`, `IMPORTACAO_BAIRROS.md`, `DEVELOPMENT.md`.

---

## 1. Geolocalização — Estratégia

### 1.1 Problema e Solução Adotada

O TorcidaRank exibe heatmap de torcedores no Brasil. Para plotar cada usuário, é preciso lat/lng.
Pedir GPS é invasivo e impreciso para endereço residencial. Solução: **CEP como fonte de verdade**.

Em dias de campanha (ex: dia de jogo) podem surgir 10k+ cadastros simultâneos.
Chamar APIs externas para cada cadastro quebraria os limites gratuitos (CEP Aberto: 10k req/dia).

**Opção adotada — Híbrido (Opção C):**
banco populado previamente com coords de todos os distritos do Brasil; APIs externas chamadas apenas
para bairros novos não cadastrados. Com o tempo o banco cresce organicamente com dados reais.

```
Campanha com 10k cadastros simultâneos:
  - Bairros já no banco → zero chamadas API ✅
  - Bairros novos     → 1 chamada CEP Aberto por bairro ✅
  - Bairro sem coords → herda do distrito/município ✅
```

### 1.2 Hierarquia Territorial IBGE

```
País → Região → Estado → Município → Distrito → Subdistrito → Bairro
```

| Nível | Total | Com coords | Fonte principal |
|---|---|---|---|
| Regiões | 5 | 100% | manual |
| Estados | 27 | 100% | manual |
| Municípios | 5.571 | 100% | media_distritos |
| Distritos | 10.751 | 100% | CEP Aberto + Nominatim |
| Subdistritos | 646 | 5% | cep_aberto |
| Bairros SP | 426+ | 100% | OpenStreetMap |

### 1.3 Hierarquia de Fallback para Coords

```
Bairro sem coords?
        ↓ herda de
Distrito pai (distritos_ibge)
        ↓ sem coords? herda de
Município (municipios_ibge)
        ↓ sem coords? herda de
Estado (estados_ibge)
```

- `usuarios.usa_coords_herdadas = true` quando coords vieram de nível superior.
- Script horário atualiza para `false` quando bairro recebe coords próprias.

---

## 2. Fontes de Dados de Geolocalização

### 2.1 IBGE API Localidades

- URL: `https://servicodados.ibge.gov.br/api/v1/localidades`
- Gratuita, sem autenticação, sem limite de requisições.
- Retorna hierarquia completa **sem coordenadas**.
- Usada para popular `regioes/estados/municipios/distritos/subdistritos`.

### 2.2 CEP Aberto

- URL: `https://www.cepaberto.com/api/v3`
- Gratuita com cadastro; token necessário.
- Limite: 10.000 req/dia, 1 req/segundo.
- Retorna: bairro, cidade, estado, lat, lng, código IBGE.
- Usada para: cadastro de usuários + popular coords de distritos em batch.

```
GET /cep?cep={cep}
Header: Authorization: Token token={seu_token}
```

### 2.3 OpenStreetMap / Overpass API

- URL: `https://overpass-api.de/api/interpreter`
- Gratuita, sem autenticação, sem limite formal.
- Usada para: importar bairros de capitais com polígonos e centroids precisos.

Query para SP:
```
[out:json][timeout:180];
area["name"="São Paulo"]["admin_level"="8"]->.sp;
(
  node["place"="suburb"](area.sp);
  node["place"="neighbourhood"](area.sp);
  way["place"="suburb"](area.sp);
  way["place"="neighbourhood"](area.sp);
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="9"](area.sp);
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="10"](area.sp);
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="11"](area.sp);
);
out center tags;
```

### 2.4 Nominatim (OpenStreetMap)

- URL: `https://nominatim.openstreetmap.org`
- Gratuito; limite 1 req/segundo (bloqueio de IP se ultrapassar).
- Rate limiter implementado: 1.5s entre requisições + retry automático em 429 (1min, 2min, 3min).
- Usado para: coords de distritos não encontrados pelo CEP Aberto + validação via reverse geocoding.

### 2.5 Google Maps Geocoding (futuro)

- Requer API Key e faturamento ativo; crédito gratuito: 40.000 req/mês.
- Usado para: validação de bairros pendentes quando disponível.
- Configurado via `GOOGLE_MAPS_KEY` no `.env`.

---

## 3. Fluxo de Cadastro do Usuário

```
Usuário informa CEP no app
        ↓
CepService.processarCep(cep)
        ↓
1. Consulta CEP Aberto
   → retorna: bairro, cidade, uf, cidadeIbge, lat, lng
        ↓
2. resolverBairroId()
   ├── Busca municipios_ibge.id pelo cidadeIbge (FK direta)
   ├── Busca bairro por nome + municipio_id
   │   ├── Encontrou com coords     → retorna id (zero API calls)
   │   ├── Encontrou sem coords + agora tem coords → UPDATE + retorna id
   │   ├── Não encontrou + tem coords → INSERT + retorna id
   │   └── Não encontrou + sem coords → INSERT precisa_revisao=true + retorna id
        ↓
3. CoordsService.resolverCoords(bairroId)
   ├── Bairro tem coords?       → (nivel='bairro',    herdada=false)
   ├── Distrito pai tem coords? → (nivel='distrito',  herdada=true)
   ├── Município tem coords?    → (nivel='municipio', herdada=true)
   └── Estado tem coords?       → (nivel='estado',    herdada=true)
        ↓
4. Salva em usuarios:
   bairro_id, usa_coords_herdadas, coords_nivel, coords_validadas
        ↓
5. Trigger trg_fan_counts em usuarios atualiza:
   fan_count_bairro, fan_count_distrito, fan_count_municipio,
   fan_count_estado, fan_count_regiao
```

### 3.1 Fluxo de Validação Horária de Bairros Pendentes

```
Script validar_bairros_pendentes.dart (a cada 1 hora)
        ↓
SELECT bairros WHERE precisa_revisao=true
ORDER BY validacao_ultima_tentativa ASC NULLS FIRST LIMIT 100
        ↓
Para cada bairro:
  1. Tenta Google Geocoding (se GOOGLE_MAPS_KEY configurado)
  2. Fallback: Nominatim
        ↓
Encontrou?
  SIM → UPDATE coords; UPDATE usuarios (usa_coords_herdadas=false); precisa_revisao=false
  NÃO → incrementa validacao_tentativas; atualiza validacao_ultima_tentativa
```

---

## 4. Importação de Bairros

### 4.1 Pipeline Nacional (principal)

O script `scripts/importar_bairros_nacional.dart` processa **todos os 5.471 municípios** em uma
única execução, com:

- 3 workers concorrentes consumindo uma queue compartilhada.
- Retomada automática (filtra por `bairros_importados_em IS NULL`).
- Idempotente (`ON CONFLICT (nome, municipio_id) DO NOTHING`).
- Bounding box ~15km a partir das coords do município.
- Pausa de 1.1s por worker (respeita rate limit do Overpass).
- Timeout de 35s por município; quem estoura → `bairros_import_timeout = true`.
- Marca `bairros_importados_em = NOW()` ao final (sucesso ou timeout).

```bash
cd scripts
dart pub get
dart run importar_bairros_nacional.dart
```

### 4.2 Reprocessar Timeouts

```bash
dart run reimportar_timeouts.dart   # 1 worker, timeout 60s, pode rodar múltiplas vezes
```

### 4.3 Monitorar Progresso

```sql
SELECT
  COALESCE(e.sigla, 'TOTAL')                                                AS sigla,
  COUNT(*)                                                                  AS total,
  COUNT(*) FILTER (WHERE m.bairros_importados_em IS NOT NULL
                     AND (m.bairros_import_timeout = false
                          OR m.bairros_import_timeout IS NULL))             AS ok,
  COUNT(*) FILTER (WHERE m.bairros_import_timeout = true)                   AS timeouts,
  COUNT(*) FILTER (WHERE m.bairros_importados_em IS NULL)                   AS pendentes,
  COALESCE((
    SELECT COUNT(*) FROM bairros b WHERE b.municipio_id = ANY(ARRAY_AGG(m.id))
  ), 0)                                                                     AS bairros_encontrados
FROM municipios_ibge m
JOIN estados_ibge e ON e.id_ibge = m.estado_id_ibge
GROUP BY GROUPING SETS ((e.sigla), ())
ORDER BY CASE WHEN e.sigla IS NULL THEN 1 ELSE 0 END, bairros_encontrados DESC;
```

### 4.4 Pipeline de Enriquecimento de Bairros (ADR-004)

Após a importação nacional, cada bairro precisa ter `osm_element_id` e `geom_poly` preenchidos.
Esse processo é feito em **3 etapas sequenciais**, cada uma processada por um script dedicado.

#### Fluxo Visual

```
┌─────────────────────────────────────────────────────────────────────┐
│           ETAPA 1 — importar_bairros_nacional.dart                  │
│                                                                     │
│  Overpass: area(3600000000 + osm_relation_id)                       │
│  Filtra: place=suburb|neighbourhood|village|hamlet                  │
│  Salva: nome, centroid_lat, centroid_lon, osm_element_id(*),        │
│         osm_element_type(*)   (*) quando disponível no OSM          │
│                                                                     │
│  Status resultante: coords_ok                                       │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│   ETAPA 2 — Edge Function: enriquecer_bairros_pendentes             │
│             (pg_cron a cada 3 min, lote de 50 bairros)              │
│                                                                     │
│  Para cada bairro com status=coords_ok e osm_element_id IS NULL:    │
│                                                                     │
│  Tentativa 1: Nominatim reverse(lat, lon, zoom=14)  ← suburb level  │
│    → retorna o elemento OSM nas coords do centroide                 │
│    → verifica se o nome do elemento bate com o nome do bairro       │
│    → ✅ match: salva osm_type + osm_id                              │
│                                                                     │
│  Tentativa 2 (fallback): Nominatim search(nome, viewbox 5km)        │
│    → bounded=1, limit=1                                             │
│    → valida se nome do resultado bate com o bairro buscado          │
│    → ✅ match: salva osm_type + osm_id                              │
│                                                                     │
│  Timeout/rate-limit → api_error: registra timestamp,                │
│    NÃO incrementa tentativas (bairro não é penalizado)              │
│  Não encontrado → incrementa tentativas                             │
│  Rate limit: 1 req/s (pausa 1200ms) — ToS Nominatim                │
│  Máx 5 tentativas sem resultado → status='nao_encontrado'           │
│                                                                     │
│  Status resultante:                                                  │
│    node  → completo  (ponto, sem polígono possível)                 │
│    way / relation → osm_ok  (pronto para Etapa 3)                   │
│    falha definitiva → nao_encontrado                                │
└────────────────────────────┬────────────────────────────────────────┘
                             │  (apenas status=osm_ok, type≠node)
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│           ETAPA 3 — popular_osm_poligonos_bairros.dart              │
│                                                                     │
│  Para cada bairro com status=osm_ok e geom_poly IS NULL:            │
│                                                                     │
│  way      → Overpass: way(ID); out geom;                            │
│             → anel direto dos nós do way                            │
│  relation → Overpass: relation(ID); out geom;                       │
│             → monta anéis dos outer ways por endpoint compartilhado  │
│                                                                     │
│  Chama RPC: set_bairro_geom_poly(id, geojson)                       │
│    → ST_Multi(ST_MakeValid(ST_GeomFromGeoJSON(...)))                │
│    → geometry(MultiPolygon, 4326)                                   │
│                                                                     │
│  2 workers paralelos — Overpass não tem rate limit estrito          │
│  Timeout 60s → permanece osm_ok, reprocessado na próxima rodada     │
│                                                                     │
│  Status resultante: completo                                        │
└─────────────────────────────────────────────────────────────────────┘
```

#### Diagrama de Estados

```
                  [importar_bairros_nacional]
                            │
              ┌─────────────▼─────────────┐
              │          coords_ok         │
              └─────────────┬─────────────┘
                            │  [EF enriquecer_bairros_pendentes / pg_cron 3min]
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
      ┌──────────────┐           ┌──────────────────┐
      │   osm_ok     │           │  nao_encontrado  │
      │ (way/relat.) │           │  (≥5 tentativas) │
      └──────┬───────┘           └──────────────────┘
             │  [popular_osm_poligonos_bairros]
             │
   ┌─────────┴──────────┐
   │                    │
   ▼                    ▼
┌──────────┐     ┌──────────────────┐
│ completo │     │    completo      │
│ (com     │     │  (node — apenas  │
│ geom_poly│     │  ponto, sem poly)│
└──────────┘     └──────────────────┘
```

#### Estratégia de auto-correção de coordenadas incorretas (v4 — 2026-06-09)

**Problema resolvido:** O CEP Aberto pode retornar coordenadas geograficamente erradas
para o CEP informado (ex: CEP 02752-080 / Vila Carbone, SP retornou coords da Zona Leste
em vez da Zona Norte — diferença de ~21km). Sem correção automática, o pipeline falhava
o reverse geocode nas coords erradas, incrementava tentativas e após 5 falhas marcava
`nao_encontrado` — bairro ficava invisível no heatmap indefinidamente.

**Solução:** `enriquecer_bairros_pendentes` v4 aplica 4 estratégias em cascata:

```
Estratégia 1 — Reverse geocode nas coords atuais (zoom=14, suburb)
  → Nominatim devolve o elemento OSM naquele ponto
  → Verifica se o nome retornado bate com o nome do bairro
  → ✅ match: salva OSM ID — coords estavam corretas

Estratégia 2 — Forward bounded 5km ao redor das coords atuais
  → Busca bairro por nome dentro da área das coords atuais
  → ✅ match: salva OSM ID

Estratégia 3 — Forward UNBOUNDED por nome + cidade (sem restrição geográfica)
  → Detecta bairros cujas coords do CEP Aberto estão erradas
  → Nominatim encontra o bairro em outro ponto da cidade
  → ✅ match: salva OSM ID + atualiza centroid para coords corretas
              fonte_coords = 'nominatim_corrigido'
              Correção e OSM ID em um único ciclo de 3 minutos

Estratégia 4 — Forward por LOGRADOURO (rua do CEP) + cidade
  → Quando bairro não está indexado no Nominatim, mas a rua está
  → Usa coordenadas da rua como nova âncora do centroid do bairro
  → ✅ correção: atualiza centroid para coords da rua
                 fonte_coords = 'nominatim_corrigido'
                 reset enriquecimento_tentativas = 0
                 Próximo ciclo (3 min): Estratégia 1 tenta reverse
                 nas coords corretas e resolve com alta probabilidade
```

**Pré-requisito:** coluna `bairros.logradouro` (migration 2026-06-09) + `upsert_bairro` v4
(recebe e persiste o logradouro do CEP Aberto) + `CepService` passa `logradouro` ao invocar
a Edge Function.

**Resultado:** fluxo totalmente automático. Coordenadas erradas do CEP Aberto são detectadas
e corrigidas pelo pipeline em no máximo 2 ciclos de 3 minutos (6 min). Zero intervenção manual.

**Validação em produção (2026-06-09, bairro 156983 "Parque Peruche") — primeira tentativa
FALHOU, corrigida na v6:** o pipeline (Estratégia 3, v4/v5) corrigiu o centroid para
`-23.6404612, -46.5107193` — "Praça Francisco de Paula Peruche", **Vila Curuçá, Santo
André, a ~25km da localização real** (Casa Verde, São Paulo, outro município) — e marcou
`enriquecimento_status='completo'` **sem erro nem alerta**. Esse resultado foi
inicialmente (e erroneamente) documentado aqui como sucesso. O usuário identificou o
problema manualmente. Causa raiz: falso positivo em `nomesBatem()` — ver seção
"RISCO CRÍTICO: falso positivo em `nomesBatem()`" abaixo.

Após o fix (v6) e a correção manual do centroid para `-23.4998722, -46.6505623`
(Rua José de Oliveira, Jardim São Bento, Casa Verde — a própria rua do CEP do bairro), o
reverse geocode (Estratégia 1) no ciclo seguinte encontrou "Unidade Básica de Saúde
Parque Peruche" (`-23.4975435, -46.6550248`, Casa Verde, ~700m do centroid corrigido) e
marcou `enriquecimento_status='osm_ok'`. Resultado final correto e verificado.

**Lição:** nunca declarar "validado em produção" sem checar manualmente a
distância/plausibilidade geográfica do resultado — um match de nome "técnico" não
garante a localização correta.

---

#### ⚠️ RISCO CRÍTICO: `verify_jwt` em redeploy de Edge Functions chamadas por `pg_cron`

**Nunca** redeployar uma Edge Function (via `deploy_edge_function` ou MCP equivalente) sem
verificar/replicar explicitamente o valor atual de `verify_jwt`. O parâmetro tem **default
`true`** na ferramenta de deploy. Se omitido, qualquer função que antes tinha `verify_jwt: false`
passa a exigir um JWT válido no header `Authorization` — e o **API Gateway do Supabase rejeita
com 401 antes mesmo do código da função rodar**.

Funções chamadas por `pg_cron`/`pg_net` (como `enriquecer_bairros_pendentes` e
`popular_geom_poly_bairros`) se autenticam via header customizado `x-cron-secret`, **não**
via JWT — elas precisam de `verify_jwt: false`. Se o gateway passar a exigir JWT, o cron
quebra **silenciosamente**: sem erro visível no app, sem alerta, só visível em
`get_logs(service=edge-function)` como `401`.

**Incidente real (2026-06-09):** o redeploy de `enriquecer_bairros_pendentes` v3→v4 (para
implementar a auto-correção de coordenadas acima) omitiu `verify_jwt`, que foi para `true`.
O cron `enriquecer-bairros-pendentes` (a cada 3 min) recebeu **401 em toda execução** por
~40 minutos — o pipeline parou de processar bairros novos sem nenhum sinal de erro no app.
Detectado ao investigar por que o bairro 156983 não saía de `coords_ok`. Corrigido com
redeploy v5 passando `verify_jwt: false` explicitamente; confirmado nos logs que voltou a
retornar `200`.

**Checklist obrigatório antes de redeployar qualquer Edge Function:**
1. `list_edge_functions` → anotar o `verify_jwt` atual da função.
2. Passar o **mesmo valor** no `deploy_edge_function`.
3. Após o deploy, checar `get_logs(service=edge-function)` no próximo ciclo de cron
   (ou invocar manualmente) e confirmar `200`, não `401`.

---

#### ⚠️ RISCO CRÍTICO: falso positivo em `nomesBatem()` pode mover um bairro ~25km para outro município

**O que aconteceu (2026-06-09, bairro 156983 "Parque Peruche"):** as versões v4/v5 de
`nomesBatem(a, b)` consideravam "match" se **qualquer** palavra significativa (>2 chars)
de `b` existisse no conjunto de palavras de `a` — bastava UMA palavra em comum.

Na Estratégia 3 (forward unbounded "nome + cidade"), a busca por "Parque Peruche, São
Paulo" no Nominatim retornou 3 candidatos, nesta ordem:
1. "Praça Francisco de Paula Peruche" (Vila Curuçá, Santo André) — só compartilha "peruche"
2. "Unidade Básica de Saúde Parque Peruche" (Casa Verde, São Paulo) — compartilha "parque" E "peruche"
3. "CEI Parque Peruche" (Casa Verde, São Paulo) — compartilha "parque" E "peruche"

`nomesBatem("Parque Peruche", "Praça Francisco de Paula Peruche")` retornava `true`
(bastou "peruche" bater), então o algoritmo aceitou o **primeiro** candidato — que fica
em **outro município**, a ~25km de distância. O pipeline gravou esse centroid errado,
`osm_element_type='way'`/`osm_element_id=1174950962` (a praça em Santo André) e marcou
`enriquecimento_status='completo'` — **sem nenhum erro ou alerta visível**.

O usuário identificou o problema manualmente, por conhecer a localização real do bairro
("parque peruche fica na casa verde e o ponto está agora na vila curuça, ~25km da
distância correta").

**Fix (v6):** `nomesBatem(nomeBairro, nomeCandidato)` agora exige que **TODAS** as
palavras significativas (>2 chars, excluindo preposições/artigos "de/da/do/dos/das/e")
do nome do bairro estejam presentes no nome do candidato:

```typescript
const STOPWORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

function palavrasSignificativas(s: string): string[] {
  return normalize(s).split(' ').filter(w => w.length > 2 && !STOPWORDS.has(w))
}

function nomesBatem(nomeBairro: string, nomeCandidato: string): boolean {
  const palavrasBairro = palavrasSignificativas(nomeBairro)
  const palavrasCandidato = new Set(palavrasSignificativas(nomeCandidato))
  if (palavrasBairro.length === 0) return false
  return palavrasBairro.every(w => palavrasCandidato.has(w))
}
```

Com essa mudança: "Praça Francisco de Paula Peruche" → falta "parque" → **rejeitado**.
"Unidade Básica de Saúde Parque Peruche" / "CEI Parque Peruche" → têm "parque" e
"peruche" → **aceitos**.

**Reparo de dados:** bairro 156983 teve o centroid corrigido manualmente para
`-23.4998722, -46.6505623` (Rua José de Oliveira, Jardim São Bento, Casa Verde — a
própria rua do CEP do bairro), `osm_element_id`/`osm_element_type` zerados,
`enriquecimento_status='coords_ok'`, `enriquecimento_tentativas=0` para reprocessamento.
Auditoria (`SELECT ... FROM bairros WHERE fonte_coords='nominatim_corrigido'`) confirmou
que **apenas esse bairro** estava com essa fonte de coords — nenhum outro registro
afetado. Reprocessado com sucesso pela v6 (Estratégia 1, reverse geocode →
"UBS Parque Peruche", ~700m de distância, mesmo bairro/Casa Verde).

**Lição estrutural:** correspondência de nomes geográficos por "qualquer palavra em
comum" é perigosa quando o nome do bairro contém uma palavra genérica (ex: "Parque",
"Praça", "Jardim", "Vila") combinada com um nome próprio que também aparece em outros
lugares — o match correto exige TODAS as palavras significativas. Mesmo "match
completo" não garante a MESMA entidade geográfica (poderia haver dois "Parque Peruche"
em municípios diferentes); o risco residual é mitigado por: (a) Estratégia 3 já
restringe a busca por cidade (`nome + municipioNome`); (b) a Estratégia 1 (reverse
geocode nas coords já corrigidas pela Estratégia 4/logradouro) é mais confiável que a 3,
pois parte de coordenadas geográficas reais, não de busca textual por nome.

#### Por que Nominatim na Etapa 2 (e não Overpass)?

Overpass é feito para queries geoespaciais complexas — buscar por **nome** dentro de uma
área requer que o servidor compute o polígono da área primeiro, o que causa timeouts
sistemáticos (87–100% na prática). Nominatim é projetado exatamente para `name → osm_id`:
queries simples, resposta em < 1s.

#### Como bairros homônimos são distinguidos

Cada registro na tabela `bairros` tem `centroid_lat/lon` que veio do Overpass **filtrado
pela relation_id do município** na Etapa 1. Logo:

- "Bairro do Limão" de Angatuba tem centroide em ~(-23.49, -48.41)
- "Bairro do Limão" de SP capital tem centroide em ~(-23.51, -46.66)

O reverse geocode do Nominatim na Etapa 2 usa essas coords como âncora — retorna o elemento
OSM naquele ponto específico. O forward search usa `viewbox` de 5km + `bounded=1`, o que
torna impossível capturar um bairro de outro município (distâncias de centenas de km).

A identidade de cada bairro no banco é `(nome, municipio_id)` — o nome sozinho nunca é chave.

#### Estado SP — 2026-05-27

| Status | Contagem | Obs |
|---|---|---|
| `completo` | 9.255+ | geom_poly + osm_element_id preenchidos |
| `nao_encontrado` | ~375 starvation + Correios-only | ver Q3 pendente |
| `osm_ok` (outros estados) | 4.953 | aguardam Etapa 3 (Q5) |

#### Comandos de execução

```bash
cd scripts

# Etapa 1 (se precisar reimportar)
dart run importar_bairros_nacional.dart

# Etapa 2 — AUTOMATIZADO via Edge Function + pg_cron (a cada 3 min)
# Não requer execução manual. Monitorar via queries abaixo.
# Script legado (não usar em produção): enriquecer_bairros_osm_id.dart

# Etapa 3 — ainda manual; rodar por estado após pg_cron enriquecer
dart run popular_osm_poligonos_bairros.dart SP
dart run popular_osm_poligonos_bairros.dart RJ   # ou outro estado
```

#### Monitoramento

```sql
-- Progresso por status (SP = estado_id_ibge 35)
SELECT
  enriquecimento_status,
  COUNT(*)                                              AS total,
  COUNT(*) FILTER (WHERE osm_element_type = 'way')     AS ways,
  COUNT(*) FILTER (WHERE osm_element_type = 'relation') AS relations,
  COUNT(*) FILTER (WHERE osm_element_type = 'node')    AS nodes
FROM bairros b
JOIN municipios_ibge m ON m.id = b.municipio_id
WHERE m.estado_id_ibge = 35
GROUP BY enriquecimento_status
ORDER BY enriquecimento_status;

-- Últimos bairros enriquecidos (acompanhar ao vivo)
SELECT
  b.nome, mi.nome AS municipio, b.osm_element_type,
  b.osm_element_id, b.enriquecimento_status,
  'https://www.openstreetmap.org/' || b.osm_element_type
    || '/' || b.osm_element_id AS osm_url,
  b.enriquecimento_ultima_tentativa
FROM bairros b
JOIN municipios_ibge mi ON mi.id = b.municipio_id
WHERE mi.estado_id_ibge = 35
  AND b.enriquecimento_ultima_tentativa IS NOT NULL
ORDER BY b.enriquecimento_ultima_tentativa DESC
LIMIT 20;

-- Bairros na fila de starvation (tentativas >= 3, status ainda coords_ok)
-- Candidatos ao reset Q3
SELECT
  b.nome, mi.nome AS municipio,
  b.enriquecimento_tentativas,
  b.enriquecimento_ultima_tentativa
FROM bairros b
JOIN municipios_ibge mi ON mi.id = b.municipio_id
JOIN estados_ibge e ON e.id_ibge = mi.estado_id_ibge
WHERE b.enriquecimento_status = 'coords_ok'
  AND b.enriquecimento_tentativas >= 3
  AND e.sigla = 'SP'  -- trocar pelo estado desejado
ORDER BY b.enriquecimento_tentativas DESC, b.nome;
```

### 4.5 Import por Cidade Específica (legado)

```bash
dart run importar_bairros_sp.dart "São Paulo" 3280   # id é municipios_ibge.id
```

### 4.5 Vincular Bairros aos Distritos

```sql
UPDATE bairros b
SET distrito_ibge_id = (
  SELECT d.id_ibge
  FROM distritos_ibge d
  JOIN municipios_ibge m ON d.municipio_id_ibge = m.id_ibge
  WHERE m.id = b.municipio_id
  ORDER BY
    POWER(d.centroid_lat - b.centroid_lat, 2) +
    POWER(d.centroid_lon - b.centroid_lon, 2) ASC
  LIMIT 1
)
WHERE b.municipio_id = <ID_DO_MUNICIPIO>
AND b.distrito_ibge_id IS NULL
AND b.centroid_lat IS NOT NULL;
```

### 4.6 Resultado Esperado por Porte

| Porte | Exemplos | Bairros esperados |
|---|---|---|
| Metrópole | São Paulo, Rio, BH | 200–500 |
| Grande cidade | Campinas, Fortaleza | 50–150 |
| Cidade média | Ribeirão Preto, Joinville | 20–80 |
| Cidade pequena | Interior, Norte/Nordeste | 5–30 |

Municípios muito pequenos ou com baixa cobertura OSM (interior Norte/Nordeste) podem retornar
zero bairros — comportamento esperado. O `CepService` cadastra novos bairros automaticamente
quando o usuário informa o CEP.

### 4.7 Estratégia de Rollout e Limitações

**Rollout faseado — SP é o piloto:**
Bairros, polígonos PostGIS e validação cruzada de coordenadas são testados em SP-capital antes de serem replicados para outros estados.
Não expandir a importação de bairros para novas cidades enquanto o ciclo SP não estiver validado (PostGIS Frentes 1 + 2 concluídas).

**Limitações intencionais até o fim do piloto:**
- Apenas SP-capital tem 426 bairros importados — zoom ≥ 12 fora de SP mostra dados esparsos (comportamento esperado nesta fase).
- Distritos fora de SP-capital são raros no IBGE (SP: 96, BH: 3, RJ: 1) — aceito como restrição do nível intermediário.
- OSM pode retornar elementos não-bairros (rios, ruas) com tags incorretas; o script filtra prefixos como "Rua ", "Avenida ", "Rio ", "Córrego ", "Rodovia ".

---

## 5. Scripts de Importação e Validação

| Script | Descrição | Comando |
|---|---|---|
| `importar_cadeia_completa.dart` | Importa hierarquia IBGE completa (5 tabelas) | `dart run scripts/importar_cadeia_completa.dart` |
| `importar_bairros_nacional.dart` | Import nacional (todos os 5.471 municípios) | `dart run scripts/importar_bairros_nacional.dart` |
| `reimportar_timeouts.dart` | Reprocessa municípios com timeout | `dart run scripts/reimportar_timeouts.dart` |
| `importar_bairros_sp.dart` | Import de uma cidade específica | `dart run scripts/importar_bairros_sp.dart "SP" ID` |
| `popular_coords_distritos.dart` | Popula coords distritos via CEP Aberto | `dart run scripts/popular_coords_distritos.dart` |
| `popular_coords_nominatim.dart` | Popula coords restantes via Nominatim | `dart run scripts/popular_coords_nominatim.dart` |
| `validar_estado.dart` | Valida coords de 1 estado | `dart run scripts/validar_estado.dart SP` |
| `validar_bairros_pendentes.dart` | Valida bairros pendentes via Google/Nominatim | `dart run scripts/validar_bairros_pendentes.dart` |
| `validar_todos_estados.ps1` | Roda `validar_estado.dart` para todos os estados | `.\scripts\validar_todos_estados.ps1` |
| `agendar_validacao.ps1` | Executa `validar_bairros_pendentes.dart` a cada 1h | `.\scripts\agendar_validacao.ps1` |

### Histórico de Importações

| Data | Fonte | Nível | Registros |
|---|---|---|---|
| 2026-05-09 | OSM | Bairros SP-capital | 426 |
| 2026-05-09 | IBGE API | Regiões/Estados/Municípios/Distritos/Subdistritos | 16.999 |
| 2026-05-09 | CEP Aberto | Coords distritos | 5.097 |
| 2026-05-09 | Nominatim | Coords distritos | 2.814 |
| 2026-05-09 | Gemini + manual | Coords distritos | 417 |

---

## 6. Setup do Ambiente de Desenvolvimento

### 6.1 Pré-requisitos

- Flutter 3.41.7 + Dart 3.11.5
- Android Studio com Android SDK API 36
- Java 17 como JDK padrão (File → Project Structure → SDK Location)
- Emulador Android API 21+ ou dispositivo físico

```bash
flutter doctor -v   # verificar instalação
```

### 6.2 Clonar e Instalar Dependências

```bash
git clone https://github.com/Paulorob88/TorcidaRank-app-v1.git
cd TorcidaRank-app-v1/frontend
flutter pub get
```

### 6.3 Configurar Credenciais

`lib/core/constants/supabase_constants.dart`:
```dart
static const String url = 'https://SEU_PROJETO.supabase.co';
static const String anonKey = 'SUA_ANON_KEY';
```

`lib/screens/arena_screen.dart`:
```dart
static const String mapStyleUrl =
    'https://api.maptiler.com/maps/streets-v2-dark/style.json?key=SUA_KEY';
```

### 6.4 Verificar Setup

```bash
flutter analyze   # deve retornar "No issues found"
flutter devices   # deve listar emulador ou dispositivo
flutter run       # roda o app
```

---

## 7. Fluxo de Trabalho Git

### Branches

| Branch | Propósito |
|---|---|
| `main` | Produção — protegida |
| `develop` | Integração contínua — base para features |
| `feature/<escopo>` | Nova funcionalidade |
| `fix/<escopo>` | Correção de bug |
| `chore/<escopo>` | Infra, deps, docs |
| `hotfix/<escopo>` | Correção crítica direto em main |

### Fluxo Padrão

```bash
git checkout develop && git pull origin develop
git checkout -b feature/minha-feature
# implementar...
git add lib/caminho/arquivo.dart
git commit -m "feat(escopo): descrição da mudança"
git push origin feature/minha-feature
# Abrir PR para develop
```

### Padrão de Commits (Conventional Commits)

```
feat(arena): adicionar heatmap de densidade
fix(map): corrigir gestos bloqueados pelo bottom sheet
chore(deps): atualizar maplibre_gl para 0.26.0
docs(arch): documentar decisão do EagerGestureRecognizer
refactor(auth): extrair lógica de sessão para AuthService
```

---

## 8. Comandos Flutter Úteis

```bash
flutter analyze                   # análise estática (zero antes de todo commit)
flutter test                      # testes
flutter clean && flutter pub get  # limpar build cache
flutter pub outdated              # dependências desatualizadas
flutter emulators --launch Pixel_8_API_35
flutter run -d emulator-5554
flutter build apk --release       # APK de release
flutter build appbundle --release # App Bundle (Google Play)
flutter logs                      # logs do dispositivo em tempo real
```

Hot reload: `r` no terminal. Hot restart: `R`.

---

## 9. Troubleshooting

### 9.1 Gestos de zoom/pan bloqueados no mapa

**Causa:** `DraggableScrollableSheet` em `Positioned.fill` vence a arena de gestos.
**Solução:**
```dart
import 'package:flutter/foundation.dart' show Factory;
import 'package:flutter/gestures.dart'
    show EagerGestureRecognizer, OneSequenceGestureRecognizer;

MapLibreMap(
  gestureRecognizers: <Factory<OneSequenceGestureRecognizer>>{
    Factory<OneSequenceGestureRecognizer>(() => EagerGestureRecognizer()),
  },
)
```

### 9.2 `Factory` não reconhecido como tipo

**Causa:** conflito entre import interno de `maplibre_gl` e acesso via `flutter/material.dart`.
**Solução:** usar imports explícitos com `show` (ver item 9.1 acima).

### 9.3 Erro de compilação Android: compileSdk incompatível

**Solução:** garantir em `android/app/build.gradle.kts`:
```kotlin
compileSdk = 36; targetSdk = 36
compileOptions { sourceCompatibility = JavaVersion.VERSION_17 }
kotlinOptions { jvmTarget = JavaVersion.VERSION_17.toString() }
```

### 9.4 Mapa preto / estilo não carrega

**Causas:** API key MapTiler inválida/expirada · URL do estilo incorreta · sem internet no emulador.
Testar a `mapStyleUrl` diretamente no browser antes de depurar o app.

### 9.5 Heatmap some após mudança de estilo

**Causa:** `_heatmapAdded = true` mas novo estilo não tem a source/layer.
**Solução:** hot restart (`R` no terminal) para reinicializar o estado.

### 9.6 Login Google retorna null

**Causa:** `webClientId` vazio em `login_screen.dart`.
**Solução:** configurar OAuth Client ID do Google Cloud Console.

### 9.7 Auth bypass ativo

`SplashScreen` navega direto para `ArenaScreen`. Para reativar, descomente o bloco de verificação
de sessão em `lib/screens/splash_screen.dart` (marcado com `TODO: reativar autenticação`).

---

## 10. Campos de Controle nas Tabelas Geo

| Campo | Tabelas | Descrição |
|---|---|---|
| `fonte_coords` | distritos, municipios, bairros | Origem das coordenadas |
| `precisa_revisao` | idem | Flag para revisão manual |
| `coords_atualizadas_em` | todas geo | Timestamp da última atualização |
| `validacao_tentativas` | bairros | Nº de tentativas de validação |
| `validacao_ultima_tentativa` | bairros | Data da última tentativa |
| `origem` | fan_count_municipio, fan_count_estado | `'seed_dev'` marca dados fake |

### Valores de `fonte_coords`

| Valor | Descrição |
|---|---|
| `cep_aberto` | Retornado pelo CEP Aberto no cadastro |
| `openstreetmap` | Importado via Overpass API em batch |
| `nominatim_validado` | Validado e confirmado via reverse geocoding |
| `nominatim_corrigido` | Estava divergente, corrigido pelo Nominatim |
| `google_geocoding` | Corrigido via Google Geocoding API |
| `media_distritos` | Calculado como média dos distritos do município |
| `manual` | Inserido manualmente |
| `pendente` | Aguardando primeira tentativa de validação |
| `nao_encontrado` | Todas as tentativas esgotadas sem sucesso |
| `desconhecida_divergente` | Divergente sem correção disponível — revisar |

## Domínio e publicação da v2 (web) — 2026-12-03

O site responde em **https://torcidarank.com.br** (raiz). Configuração em `wrangler.jsonc`:
`routes` com `custom_domain: true` para `torcidarank.com.br` e `www.torcidarank.com.br`.

**Redirect www → raiz** (Redirect Rule da zona, criada no painel, não em código):
Cloudflare → torcidarank.com.br → Rules → Redirect Rules → Create rule (Single Redirect):

- Quando: `Hostname` igual a `www.torcidarank.com.br`
- Então: URL dinâmica `concat("https://torcidarank.com.br", http.request.uri.path)`,
  status **301**, **preservar query string** marcado.

**Não mexer** em DNS de e-mail (MX, SPF, DKIM, DMARC do Resend) ao criar os custom domains:
o `wrangler deploy` cria apenas os registros dos hostnames do Worker.

**Variáveis de build:** `VITE_SITE_URL` vem de `.env.production` (`https://torcidarank.com.br`)
no `npm run build`; em desenvolvimento, `.env.local` usa `http://localhost:5173`.
O Supabase Auth usa esse valor como `emailRedirectTo`.

**Supabase Auth (painel → Authentication → URL Configuration):**

- Site URL: `https://torcidarank.com.br`
- Redirect URLs: `https://torcidarank.com.br/**`, `https://www.torcidarank.com.br/**`,
  `http://localhost:5173/**`
