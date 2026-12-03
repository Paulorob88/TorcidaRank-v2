# ADR-004 — Pipeline de Enriquecimento Assíncrono de Bairros

- **Data:** 2026-05-23
- **Status:** Aceito

---

## Contexto

Quando um usuário informa um CEP cujo bairro não existe na base, o sistema cria o registro
automaticamente via `CepService`. Esse bairro nasce com dados incompletos:

- Pode ter lat/lon do CEP Aberto (coordenada aproximada do CEP, não do bairro)
- Não tem `osm_element_id` (ID OSM do próprio bairro)
- Não tem polígono de fronteira (`geom_poly`)
- Não tem coluna PostGIS `geom` derivada

O cadastro do usuário **não pode ser bloqueado** pela ausência desses dados — o heatmap
funciona com fallback hierárquico (bairro → distrito → município → estado). Mas o dado
precisa ser enriquecido em background para que o ponto do heatmap ganhe precisão progressiva.

Além disso, a auditoria exige rastreabilidade completa: saber se um bairro foi validado,
quantas tentativas foram feitas, qual a fonte de cada dado e se há necessidade de revisão manual.

Problemas do modelo atual (`precisa_revisao boolean`):
- Binário — não representa as etapas intermediárias do pipeline
- Não registra tentativas nem timestamps por etapa
- Não distingue "sem coords" de "tentei e não encontrei" de "dado conflitante"

---

## Decisão

### Modelo de status em etapas

Substituir o campo binário `precisa_revisao` por um campo de texto `enriquecimento_status`
com os seguintes estados:

| Status | Significado |
|---|---|
| `pendente` | Bairro recém criado, aguardando primeiro processamento |
| `coords_ok` | Lat/lon confirmado (Nominatim ou OSM) |
| `osm_ok` | `osm_element_id` encontrado no Overpass |
| `completo` | Coords + osm_element_id + geom_poly preenchidos |
| `nao_encontrado` | Esgotou tentativas (`enriquecimento_tentativas >= 5`) sem resultado |
| `revisao_manual` | Dado conflitante ou suspeito — requer intervenção humana |

Transições válidas:
```
pendente → coords_ok → osm_ok → completo
pendente → nao_encontrado
pendente → revisao_manual
coords_ok → nao_encontrado
coords_ok → revisao_manual
```

`precisa_revisao` é mantido para compatibilidade com o código existente (`CepService`,
`validar_bairros_pendentes.dart`) até que seja migrado para o novo modelo.

### Colunas adicionadas em `bairros`

```sql
enriquecimento_status         text NOT NULL DEFAULT 'pendente'
enriquecimento_tentativas     integer NOT NULL DEFAULT 0
enriquecimento_ultima_tentativa timestamptz
osm_element_id                bigint        -- ID OSM do bairro (node/way/relation)
osm_element_type              text          -- 'node' | 'way' | 'relation'
geom                          geography(Point, 4326)           -- PostGIS centroid
geom_poly                     geometry(MultiPolygon, 4326)     -- polígono de fronteira
```

### Fluxo completo de cadastro + enriquecimento

```
Usuário informa CEP
        ↓
CepService → CEP Aberto API
        ↓
Bairro existe?
  SIM → retorna bairro_id
  NÃO → INSERT via Edge Function upsert_bairro (ADR-003)
        status='pendente', coords do CEP se disponíveis
        ↓
CoordsService → fallback hierárquico
        ↓
INSERT em usuarios (bairro_id, usa_coords_herdadas, coords_nivel)
        ↓
Trigger fan_count → heatmap atualizado no próximo ciclo pg_cron (1h)

        ↓ (background, assíncrono)

Edge Function: enriquecer_bairros_pendentes()
  acionada por pg_cron a cada 1h
        ↓
  SELECT bairros WHERE status IN ('pendente','coords_ok')
    AND tentativas < 5
    AND (ultima_tentativa IS NULL
         OR ultima_tentativa < NOW() - INTERVAL '1h')
  LIMIT 50
        ↓
  Para cada bairro:
    Etapa 1 — Nominatim: confirma lat/lon → status='coords_ok'
                         atualiza geom geography(Point)
    Etapa 2 — Overpass:  busca osm_element_id → status='osm_ok'
    Etapa 3 — Overpass:  busca geom_poly MultiPolygon → status='completo'
    Falha (5x):          status='nao_encontrado'
    Conflito:            status='revisao_manual'
        ↓
  UPDATE usuarios SET usa_coords_herdadas=false
  WHERE bairro_id = $id AND usa_coords_herdadas = true
```

### Rastreabilidade para revisão manual

A query de auditoria padrão:

```sql
SELECT b.nome, b.enriquecimento_status, b.enriquecimento_tentativas,
       b.enriquecimento_ultima_tentativa, b.fonte_coords,
       m.nome AS municipio, e.sigla AS uf
FROM bairros b
JOIN municipios_ibge m ON m.id = b.municipio_id
JOIN estados_ibge e ON e.id_ibge = m.estado_id_ibge
WHERE b.enriquecimento_status IN ('nao_encontrado', 'revisao_manual')
ORDER BY b.enriquecimento_ultima_tentativa DESC NULLS LAST;
```

---

## Implementação — Scripts de Batch (2026-05)

O pipeline foi implementado como scripts Dart standalone (sem Edge Function ainda):

| Script | Etapa | Ferramenta | Workers |
|--------|-------|-----------|---------|
| `importar_bairros_nacional.dart` | 1 — Import | Overpass (`area(relation_id)`) | 3 |
| `enriquecer_bairros_osm_id.dart` | 2 — osm_element_id | **Nominatim** (reverse + forward) | 1 |
| `popular_osm_poligonos_bairros.dart` | 3 — geom_poly | Overpass (`way/relation ID; out geom`) | 2 |

### Por que Nominatim na Etapa 2 (decisão táctica)

A versão inicial da Etapa 2 usava Overpass com `area(3600000000 + relation_id)` para filtrar
bairros por município e buscar por nome. Resultado: **87–100% de timeouts** — o servidor
precisa computar o polígono do município antes de filtrar, operação pesada demais em escala.

Overpass é feito para queries geoespaciais complexas; **Nominatim é feito para name → osm_id**.
A troca eliminou os timeouts completamente.

### Desambiguação de bairros homônimos por centroide

Bairros com o mesmo nome em municípios diferentes são distinguidos pelas suas coordenadas,
não pelo nome. Cada registro em `bairros` tem `centroid_lat/lon` importado com o filtro de
`relation_id` do seu município — é uma âncora geográfica única.

```
"Bairro do Limão" de Angatuba   → centroid (~-23.49, -48.41)
"Bairro do Limão" de SP capital → centroid (~-23.51, -46.66)

Nominatim reverse(lat, lon, zoom=16) retorna o elemento OSM naquele ponto.
Forward search usa viewbox 5km + bounded=1 — impossível capturar bairro de outro município.
```

A identidade de cada bairro no banco é `(nome, municipio_id)` — nome sozinho nunca é chave.

---

## Consequências

### Positivas

- Cadastro nunca bloqueado por falta de dados geoespaciais — heatmap funciona imediatamente
  via fallback hierárquico; precisão melhora progressivamente conforme o job roda.
- Rastreabilidade completa: cada bairro tem histórico de tentativas, fonte de cada dado
  e status claro para triagem manual.
- Pipeline idempotente: rodar o job múltiplas vezes não duplica dados.
- Escalável: o job processa em lotes de 50 por hora; para o volume esperado no MVP
  (dezenas de bairros novos/dia) uma hora é mais que suficiente.
- Prepara a base para PostGIS completo (Frentes 1 e 2) sem breaking change — as colunas
  `geom` e `geom_poly` são adicionadas nulas e preenchidas progressivamente.

### Negativas / Riscos

- **Período de imprecisão:** entre o cadastro e o enriquecimento (até 1h), o usuário
  aparece no heatmap com coords do nível pai. Aceitável para o MVP.
- **Bairros `nao_encontrado`:** municípios com cobertura OSM fraca (interior Norte/Nordeste)
  podem nunca chegar a `completo`. Esses ficam visíveis na fila de revisão manual.
- **CEP Aberto como fonte de coords:** lat/lon do CEP é centroide da faixa CEP, não do
  bairro — pode ter desvio de centenas de metros. O Nominatim corrige na Etapa 1 do job.
- **Edge Function `upsert_bairro` (ADR-003) ainda não implementada:** enquanto não estiver
  em produção, novos bairros continuam sendo inseridos diretamente pelo cliente com anon key
  — risco de segurança documentado.
- **`geom_poly` depende do pipeline OSM completo:** só disponível após Frentes 1 + 2
  (migration PostGIS + script `popular_osm_poligonos.dart`). Enquanto ausente, o heatmap
  usa centroides — sem impacto funcional no MVP.

---

## Adendo 2026-05-27 — Postmortem, Correções e Estado Atual

### Migração Dart → Edge Function

A Etapa 2 foi reimplementada como Edge Function `enriquecer_bairros_pendentes` acionada por
pg_cron a cada **3 minutos** (vs. o script Dart original). Razões:

- Scripts Dart exigem execução manual ou infraestrutura de cron externa ao Supabase.
- Edge Function roda dentro do projeto, sem dependências externas.
- pg_cron elimina o risco de esquecer de rodar o script.
- Rate limit Nominatim (1 req/s) ainda respeitado via `DELAY_MS = 1200ms` global na função.

### Três bugs corrigidos em 2026-05-27

#### Bug 1 — `zoom=16` retornava nome de rua, não suburb

O reverse geocode do Nominatim usava `zoom=16` (nível de rua: retorna `highway`, `road`,
endereços). Bairros precisam de `zoom=14` (nível `suburb`). O comentário no código estava
correto (`zoom=14 = nível suburb`) mas a URL estava errada com `zoom=16`.

**Impacto:** a maioria dos bairros falhava no passo 1 e precisava do fallback forward search.
**Correção:** `zoom=16` → `zoom=14` na URL do reverse geocode.

#### Bug 2 — `null` de timeout tratado como "não encontrado"

Quando o Nominatim retornava `null` (timeout/rate-limit/erro de rede), o código tratava como
se o bairro não existisse no OSM — incrementava `enriquecimento_tentativas` e eventualmente
marcava `nao_encontrado`.

**Impacto:** bairros válidos eram descartados após 5 falhas de API — não do bairro em si.
**Correção:** novo retorno `'api_error'` — timeout não penaliza tentativas; apenas registra
o timestamp `enriquecimento_ultima_tentativa`. Contagem de tentativas preservada para o que
for verdadeiramente "não encontrado no OSM".

#### Bug 3 — Forward search aceitava qualquer resultado sem validar o nome

O forward search (Nominatim `search?q=...`) retornava o primeiro resultado sem checar se o
nome batia com o bairro buscado. Isso causava falsos positivos — ex: buscar "Vila Prado"
poderia retornar uma "Rua Vila Prado" distante.

**Impacto:** osm_element_id incorreto gravado, causando polígono errado na Etapa 3.
**Correção:** `nomesBatem(nome, fwdNome)` aplicado ao resultado do forward search. Se o nome
não bater, retorna `null` (contabiliza tentativa) em vez de aceitar o resultado incorreto.

### Postmortem — Caso Limão (bairro id=105741, SP capital)

**Sintoma:** bairro Limão atingia `nao_encontrado` após 5 tentativas, apesar de ter relation
OSM válida (3049358) com polígono correto em SP capital.

**Root cause:** dois fatores independentes:
1. `zoom=16` sempre retornava nome de via (Bug 1) → passo 1 sempre falhava
2. Forward search às vezes retornava `null` por instabilidade de API (Bug 2) → tentativas
   eram penalizadas mesmo em falhas de rede, não do bairro

**Prova:** com zoom=14, o reverse geocode retorna "Vila Prado" (sub-bairro dentro do Limão)
— o centroide do Limão cai dentro de Vila Prado no OSM. Portanto zoom=14 ainda falha no
passo 1 para o Limão. A correção foi o Bug 2: o forward search retornou corretamente
`relation 3049358` na primeira tentativa após o reset — a falha anterior era da API, não do
bairro.

**Validação end-to-end:**
- tentativas resetadas para -1 (truque: -1 < MAX_TENT=5, coloca na frente da fila)
- pg_cron às 06:09 UTC: processou Limão → `osm_ok` com `osm_element_id=3049358`
- `dart run popular_osm_poligonos_bairros.dart SP` → 1 polígono gravado
- Estado final: `completo`, `geom_poly=MULTIPOLYGON` (~200 vértices)

### Novas migrations aplicadas

| Migration | Data | Descrição |
|---|---|---|
| `2026-05-27_add_find_bairro_by_coords_rpc.sql` | 2026-05-27 | RPC PostGIS `find_bairro_by_coords` — ponto-em-polígono + centroide mais próximo |
| `2026-05-27_add_bairro_id_to_user_profiles.sql` | 2026-05-27 | FK `user_profiles.bairro_id` fecha cadeia de rastreabilidade para o heatmap |

### `upsert_bairro` v2 — resolução espacial antes do nome

A Edge Function `upsert_bairro` foi atualizada para usar `find_bairro_by_coords` antes de
qualquer busca por nome. Ordem de resolução:

1. **Espacial polígono:** ponto dentro de `geom_poly` existente → match exato
2. **Espacial centroide:** centroide mais próximo em raio < 1km
3. **Nome:** ilike no município
4. **Criação:** novo bairro como último recurso (`precisa_revisao=true`)

Isso evita o problema de "bairros fantasma": um CEP com nome "Vila Carbone" cujas coordenadas
caem dentro do polígono do "Limão" retorna o Limão diretamente, sem criar um novo registro.

### SP — Estado em 2026-05-27

| Status | Total | % |
|---|---|---|
| `completo` | 9.255+ | 88,4% |
| `nao_encontrado` | ~375 (starvation) + restante (Correios) | ~11,6% |
| `osm_ok` (aguardando Etapa 3) | 4.953 (outros estados) | — |

**Observação sobre starvation:** ~375 bairros SP atingiram `tentativas≥3` sem resultado
porque a fila de 50 bairros sempre priorizava `tentativas=0` (starvation). Esses são em
maioria features OSM legítimas, não bairros Correios-only. Pendente: Q3 (reset seletivo)
e Q4 (anti-starvation no batch).

### Itens pendentes (Q3–Q5)

- **Q3:** Reset seletivo de `enriquecimento_tentativas=0` para bairros SP com `tentativas≥3`
  que são features OSM legítimas (excluindo loteamentos, condomínios, residenciais).
- **Q4:** Reservar 5/50 slots do batch para bairros com `tentativas>0` — evita starvation
  estrutural. Tradeoff: 10% de throughput para garantir progresso dos retries.
- **Q5:** Automação da Etapa 3 (geom_poly). Atualmente manual via
  `dart run popular_osm_poligonos_bairros.dart ESTADO`. Opções: pg_cron separado ou
  integrar na Edge Function existente após checar osm_element_type.
