# ADR-001 — PostGIS Adotado como Motor Geoespacial

- **Data:** 2026-05-09
- **Status:** Aceito

---

## Contexto

As tabelas IBGE (`municipios_ibge`, `distritos_ibge`, `bairros`, etc.) armazenam coordenadas
como dois floats separados (`centroid_lat`, `centroid_lon`). Isso funcionou para o MVP inicial,
mas criou limitações concretas:

1. **Bounding box** na RPC `heatmap_por_viewport` calculada com aritmética de float — correta,
   mas mais lenta e sem suporte a índice espacial.
2. **Queries de proximidade** (ex: "bairro mais próximo do CEP do usuário") requerem
   `POWER(lat1-lat2,2) + POWER(lon1-lon2,2)` — sem índice, full scan em 10k+ linhas.
3. **Polígonos de fronteira** (necessários para coropleto e drilldown por toque) exigem
   `GEOMETRY` ou `GEOGRAPHY` — floats não são suficientes.
4. PostGIS 3.3.7 já estava habilitado no schema `public` pelo Supabase — sem custo de setup.

A questão era: formalizar PostGIS como motor geoespacial ou continuar com floats e calcular
manualmente?

---

## Decisão

Adotar PostGIS 3.3.7 como motor geoespacial canônico do TorcidaRank.

Regras que derivam desta decisão:

- **Coordenadas novas** nascem como `geography(Point, 4326)` com índice `GiST` — nunca como
  par de floats soltos.
- **Tabelas IBGE existentes** ganham coluna `geom` progressivamente via migration, sem remover
  `centroid_lat`/`centroid_lon` até que toda dependência esteja migrada.
- **Bounding box** usa `ST_Within(geom, ST_MakeEnvelope(..., 4326))` em vez de aritmética de float.
- **Proximidade** usa `ST_DWithin` ou `<->` (operador de distância KNN do GiST).
- **Polígonos de fronteira** (OSM relations) armazenados como `geometry(MultiPolygon, 4326)`.

---

## Consequências

### Positivas

- Índice GiST cobre bbox, proximidade e containment em uma única estrutura — queries
  geoespaciais ordens de magnitude mais rápidas em tabelas com 10k+ linhas.
- `ST_Within`, `ST_DWithin`, `ST_Centroid`, `ST_Area` disponíveis sem extensão adicional.
- Suporte nativo a polígonos de fronteira — abre caminho para coropleto e drilldown por toque
  (toca no polígono do estado → drilla para municípios).
- PostGIS já estava habilitado — zero custo de adoção.
- `geography(Point, 4326)` trata a Terra como esfera — distâncias em metros sem conversão manual.

### Negativas / Riscos

- **Coexistência de floats e geom** durante a migração progressiva: código novo usa `geom`,
  código legado usa `centroid_lat`/`centroid_lon`. Risco de inconsistência se uma coluna for
  atualizada e a outra não. Mitigação: trigger de sincronização ou migração completa por tabela.
- **`spatial_ref_sys` é propriedade da extensão** (`owner: supabase_admin`) — não pode ser
  alterada via migration de usuário. RLS não pode ser habilitado por nós; a tabela fica
  exposta a leitura via anon key (risco baixo, dados públicos do SRID).
- **OSM relations como polígonos** ainda não estão armazenadas — o pipeline atual importa
  apenas centroides. A coluna `osm_relation_id` em `municipios_ibge` existe mas não foi
  populada com geometria completa.
- Dart scripts standalone não têm biblioteca PostGIS nativa — queries geoespaciais nos scripts
  são SQL via `supabase.rpc()` ou `supabase.from().select()` com funções SQL. Aceitável.
