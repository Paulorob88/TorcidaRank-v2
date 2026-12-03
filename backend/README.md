# backend/ — TorcidaRank (API / Serviços)

Pasta do **backend** do TorcidaRank: modelagem de dados, ingestão territorial, ranking e autenticação.

A stack primária do banco é **Supabase / PostgreSQL** (sem PostGIS — os polígonos territoriais são armazenados como GeoJSON em colunas `JSONB`, compatíveis com MapLibre no frontend Flutter). As demais escolhas (linguagem da API de aplicação, cache, etc.) seguem em aberto conforme o [escopo](../docs/TorcidaRank_Escopo_Projeto.md).

---

## Estrutura atual

```
backend/
├── README.md            ← este arquivo
└── db/
    ├── migrations/      ← migrações incrementais para bancos já existentes
    ├── schema.sql       ← DDL completa (idempotente)
    ├── seed.sql         ← massa de dados de desenvolvimento
    └── queries.sql      ← queries de exemplo / referência
```

---

## Domínios previstos

- **Identity / Auth** — contas, sessão, recuperação de acesso.
- **Catalog** — clubes (`times`, `cores`) e territórios (`paises` → `estados` → `cidades` → `regioes`).
- **Ranking** — agregações contextuais por recorte geográfico (`metrica_torcida_regiao`).
- **Ingestion** — pipelines de carga e atualização dos dados territoriais/métricas.
- **Notifications** (futuro) — eventos de engajamento.

---

## Modelo de dados

### Visão geral (hierarquia territorial + torcida)

```
 paises (1) ─────< (N) estados (1) ─────< (N) cidades (1) ─────< (N) regioes
                                                                      │
                                                                      │ (centroid_lat, centroid_lon, geojson)
                                                                      ▼
 times (1) ──1:1── cores                                          (bairros)
   │                                                                  │
   │ (N)                                                              │
   ▼                                                                  │
 metrica_torcida_regiao (time_id, regiao_tipo, regiao_id) ────────────┘
   └─ regiao_id é polimórfico: aponta para paises.id / estados.id /
      cidades.id / regioes.id conforme regiao_tipo (enum).

 usuarios ─── time_id ─> times
          ─── regiao_id / cidade_id / estado_id / pais_id (localização-base)
```

### Tabelas

| Tabela | Propósito | Chaves & constraints principais |
|---|---|---|
| **`paises`** | Catálogo de países cobertos pelo app. | `id` PK; `nome` UNIQUE; `codigo_iso CHAR(3)` UNIQUE. |
| **`estados`** | Estados / províncias de um país. | `id` PK; FK `pais_id → paises`; UNIQUE `(nome, pais_id)`, `(sigla, pais_id)`; `geojson JSONB`. |
| **`cidades`** | Municípios de um estado. | `id` PK; FK `estado_id → estados`; UNIQUE `(nome, estado_id)`; `geojson JSONB`. |
| **`regioes`** | Bairros / recortes intra-cidade — unidade de drilldown mais fina do mapa. | `id` PK; FK `cidade_id → cidades`; UNIQUE `(nome, cidade_id)`; `geojson JSONB`; `centroid_lat`, `centroid_lon`. |
| **`times`** | Catálogo de clubes. | `id` PK; `nome` UNIQUE; `sigla` UNIQUE; FK `estado_id → estados` (origem do clube). |
| **`cores`** | Paleta visual de cada time (1:1 com `times`). | FK UNIQUE `time_id → times` (ON DELETE CASCADE); `cor_primaria` NOT NULL; `cor_secundaria`. |
| **`usuarios`** | Conta do torcedor com time principal e localização-base. | `id UUID` PK (`gen_random_uuid()`); `email` UNIQUE; FKs `time_id`, `regiao_id`, `cidade_id`, `estado_id`, `pais_id` com `ON DELETE SET NULL`; `data_cadastro TIMESTAMPTZ` default `NOW()`. |
| **`metrica_torcida_regiao`** | Total de torcedores de um time num recorte territorial. | FK `time_id → times` (CASCADE); `regiao_tipo regiao_tipo_enum`; `regiao_id INTEGER` (polimórfico, sem FK fixa); UNIQUE `(time_id, regiao_tipo, regiao_id)`; CHECK `total_torcedores >= 0`. |

### Enum

- **`regiao_tipo_enum`** — `('pais', 'estado', 'cidade', 'regiao')`. Indica em qual tabela territorial o `regiao_id` de `metrica_torcida_regiao` deve ser resolvido.

### Índices criados

Além das PKs e UNIQUEs, o schema cria índices para os padrões de consulta mais frequentes:

- `idx_estados_pais_id`, `idx_cidades_estado_id`, `idx_regioes_cidade_id` — drilldown territorial.
- `idx_regioes_centroid` em `(centroid_lat, centroid_lon)` — filtros por proximidade no mapa.
- `idx_times_estado_id` — filtro por estado de origem do time.
- `idx_usuarios_time_id`, `idx_usuarios_regiao_id`, `idx_usuarios_cidade_id`, `idx_usuarios_estado_id`, `idx_usuarios_pais_id` — filtros por localização-base e afinidade de time.
- `idx_metrica_time_id`, `idx_metrica_tipo_regiao`, `idx_metrica_ranking (regiao_tipo, regiao_id, total_torcedores DESC)` — ranking contextual rápido.

### Observações de design

- **Sem PostGIS:** `geojson` em `JSONB` é suficiente para o MVP porque o frontend (MapLibre) consome GeoJSON diretamente; cálculos geoespaciais podem ser migrados para PostGIS no futuro se a necessidade surgir.
- **`regiao_id` polimórfico em `metrica_torcida_regiao`:** não há FK fixa porque a mesma coluna pode apontar para tabelas distintas dependendo de `regiao_tipo`. A integridade é garantida na camada de aplicação (e pode evoluir para 4 colunas nullable + CHECK, se preferir referencial estrito).
- **Idempotência:** `schema.sql` usa `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS` e bloco `DO $$ … $$` para o enum, tornando o script seguro para re-execução em ambiente de desenvolvimento.

---

## Como executar localmente

### 1) Pré-requisitos

- **PostgreSQL 14+** (local) ou um projeto **Supabase** com acesso ao SQL Editor.
- Extensão `pgcrypto` habilitada (o script faz `CREATE EXTENSION IF NOT EXISTS`).

### 2) Rodando via `psql`

```bash
# a partir da raiz do repositório
psql "postgresql://<user>:<pwd>@<host>:<port>/<db>" -f backend/db/schema.sql
psql "postgresql://<user>:<pwd>@<host>:<port>/<db>" -f backend/db/seed.sql
psql "postgresql://<user>:<pwd>@<host>:<port>/<db>" -f backend/db/queries.sql   # opcional
```

### 3) Rodando no Supabase

1. Abra o projeto no painel do Supabase.
2. Vá em **SQL Editor → New query**.
3. Cole o conteúdo de `backend/db/schema.sql` e execute.
4. Repita com `backend/db/seed.sql`.
5. Valide com qualquer uma das queries em `backend/db/queries.sql`.

> Em projetos Supabase recém-criados, `pgcrypto` costuma já estar disponível; o comando `CREATE EXTENSION IF NOT EXISTS` é seguro.

### Migração incremental (banco já existente)

Para bancos que já tinham a tabela `times` sem `estado_id`, execute também:

```bash
psql "postgresql://<user>:<pwd>@<host>:<port>/<db>" -f backend/db/migrations/2026-05-12_add_estado_origem_to_times.sql
```

---

## Queries de referência

As consultas abaixo também estão em [`db/queries.sql`](./db/queries.sql).

### 1. Usuários com time e localização hierárquica

```sql
SELECT
    u.nome  AS usuario,
    u.email,
    u.cep,
    t.nome  AS time,
    r.nome  AS regiao,
    c.nome  AS cidade,
    e.nome  AS estado,
    p.nome  AS pais
FROM usuarios u
LEFT JOIN times   t ON u.time_id   = t.id
LEFT JOIN regioes r ON u.regiao_id = r.id
LEFT JOIN cidades c ON u.cidade_id = c.id
LEFT JOIN estados e ON u.estado_id = e.id
LEFT JOIN paises  p ON u.pais_id   = p.id
ORDER BY u.data_cadastro;
```

### 2. Total de torcedores por time em cada bairro

```sql
SELECT
    t.nome AS time,
    r.nome AS regiao,
    m.total_torcedores
FROM metrica_torcida_regiao m
LEFT JOIN times   t ON m.time_id   = t.id
LEFT JOIN regioes r ON m.regiao_id = r.id
WHERE m.regiao_tipo = 'regiao'
ORDER BY m.total_torcedores DESC;
```

### 3. Times com estado de origem e cores

```sql
SELECT
    t.nome AS time,
    t.sigla,
    e.sigla AS estado_origem,
    c.cor_primaria,
    c.cor_secundaria
FROM times t
JOIN estados e ON t.estado_id = e.id
LEFT JOIN cores c ON t.id = c.time_id
ORDER BY t.nome;
```

### 4. Regiões com cidade e GeoJSON (payload para MapLibre)

```sql
SELECT
    r.id   AS regiao_id,
    r.nome AS regiao,
    c.nome AS cidade,
    r.centroid_lat,
    r.centroid_lon,
    r.geojson
FROM regioes r
LEFT JOIN cidades c ON r.cidade_id = c.id
ORDER BY c.nome, r.nome;
```

### 5. Ranking de times numa região específica (drilldown de bairro)

```sql
SELECT
    t.nome            AS time,
    t.sigla,
    m.total_torcedores,
    RANK() OVER (ORDER BY m.total_torcedores DESC) AS posicao
FROM metrica_torcida_regiao m
JOIN times t ON m.time_id = t.id
WHERE m.regiao_tipo = 'regiao'
  AND m.regiao_id   = 3         -- ex.: Pinheiros
ORDER BY m.total_torcedores DESC;
```

### 6. Time dominante por bairro (para colorir o mapa)

```sql
SELECT DISTINCT ON (m.regiao_id)
    r.id   AS regiao_id,
    r.nome AS regiao,
    t.nome AS time_dominante,
    m.total_torcedores
FROM metrica_torcida_regiao m
JOIN regioes r ON m.regiao_id = r.id
JOIN times   t ON m.time_id   = t.id
WHERE m.regiao_tipo = 'regiao'
ORDER BY m.regiao_id, m.total_torcedores DESC;
```

### 7. Agregação de torcedores por cidade (soma dos bairros)

```sql
SELECT
    c.nome AS cidade,
    t.nome AS time,
    SUM(m.total_torcedores) AS torcedores_na_cidade
FROM metrica_torcida_regiao m
JOIN regioes r ON m.regiao_id = r.id
JOIN cidades c ON r.cidade_id = c.id
JOIN times   t ON m.time_id   = t.id
WHERE m.regiao_tipo = 'regiao'
GROUP BY c.nome, t.nome
ORDER BY c.nome, torcedores_na_cidade DESC;
```

---

## Diretrizes

- Contratos de API documentados (ex.: OpenAPI) e versionados.
- Logs estruturados, métricas e tracing desde o MVP.
- Separação clara entre camada de consulta (app) e camada de ingestão.
- Secrets gerenciados fora do repositório.

---

## Próximos passos sugeridos

1. Popular `geojson` real em `estados`, `cidades` e `regioes` (pipeline de ingestão).
2. Definir camada de API (REST/GraphQL) e linguagem do serviço de aplicação.
3. Implementar rotina de recálculo de `metrica_torcida_regiao` a partir de `usuarios`.
4. Adicionar migrações versionadas (ex.: `sqitch`, `dbmate` ou Supabase migrations) para evoluir o schema de forma rastreável.
5. Configurar ambientes dev / staging / prod, com seeds separadas.
