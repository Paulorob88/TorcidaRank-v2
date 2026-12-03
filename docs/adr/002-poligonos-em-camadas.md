# ADR-002 — Polígonos em Camadas por Nível Administrativo

- **Data:** 2026-05-14
- **Status:** Aceito

---

## Contexto

O heatmap precisa exibir distribuição de torcedores em escala nacional (Brasil inteiro visível
no zoom 3) e em escala de bairro (zoom 12+). As opções consideradas:

**Opção A — Pontos individuais por usuário**
Carregar as coords de cada `user_profile` direto no mapa.
Inviável: 1M+ usuários = 1M+ pontos. Latência, memória e egress proibitivos.

**Opção B — Um único nível pré-agregado (ex: só municípios)**
Heatmap sempre por município, independente do zoom.
Inviável: em zoom 12 o usuário espera ver bairros — município é granularidade grossa demais.

**Opção C — Polígonos em camadas (nível por zoom)**
Tabelas separadas por nível administrativo (`municipios_ibge`, `distritos_ibge`, `bairros`),
cada uma com centroide e contagem agregada (`fan_count_municipio`, `fan_count_distrito`,
`fan_count_bairro`). A RPC decide qual camada servir baseado no zoom do viewport.

A Opção C foi adotada.

---

## Decisão

Representar o território em camadas independentes, uma por nível da hierarquia IBGE:

```
País → Região → Estado → Município → Distrito → Subdistrito → Bairro
```

Cada nível tem:
- Tabela geográfica (`municipios_ibge`, `distritos_ibge`, `bairros`, …) com centroide e
  identificador IBGE estável.
- Tabela de contagem (`fan_count_municipio`, `fan_count_distrito`, `fan_count_bairro`, …)
  populada por trigger em `usuarios`.
- Índice GiST no centroide para filtro por bounding box.

A RPC `heatmap_por_viewport(zoom, bbox)` decide a camada a servir:

| Zoom | Camada | Fonte |
|---|---|---|
| < 8 | municipio | fan_count_municipio + municipios_ibge |
| 8 – 11.9 | distrito | fan_count_distrito + distritos_ibge |
| ≥ 12 | bairro | fan_count_bairro + bairros |

O cliente Flutter **nunca agrega** — recebe sempre um `FeatureCollection` GeoJSON pronto,
com no máximo ~500 pontos por viewport. É regra inviolável (ver `docs/arquitetura.md §2`).

Polígonos de fronteira reais (OSM MultiPolygon) são a próxima camada a adicionar — necessários
para coropleto e drilldown por toque — mas não fazem parte do MVP de heatmap.

---

## Consequências

### Positivas

- O cliente recebe ≤ 500 pontos por chamada em qualquer zoom — latência e memória controlados.
- Trocar de camada (zoom in/out) é apenas mudar qual `fan_count_*` a RPC consulta — sem
  refatoração do cliente.
- Adicionar novos níveis geográficos (ex: setor censitário) é criar nova tabela + nova faixa
  de zoom na RPC — sem mudança no protocolo cliente/servidor.
- Hierarquia de fallback de coordenadas (bairro → distrito → município → estado) é natural
  dentro do mesmo modelo de camadas.

### Negativas / Riscos

- **Cobertura desigual por camada:** bairros existem apenas para SP-capital (426). Zoom ≥ 12
  fora de SP retorna poucos ou nenhum ponto — mapa parece vazio em cidades sem bairros OSM.
  Mitigação de curto prazo: pipeline nacional de importação via Overpass (em andamento).
- **Transição de camada visível:** ao cruzar zoom 8 ou zoom 12, pontos somem e reaparecem
  com nova granularidade. Pode causar percepção de "flash". Mitigação futura: overlap de camadas
  com fade (requer suporte de `setLayerProperties` em HeatmapLayer — não disponível no
  maplibre_gl 0.26).
- **Distritos fora de SP são raros no IBGE:** SP tem 96, BH tem 3, RJ tem 1. Entre zooms 8 e 12
  a camada de distrito aparece vazia em quase todo o Brasil. Workaround atual: aceitar como
  limitação do MVP.
- **Polígonos reais ainda ausentes:** o heatmap usa centroides como pontos — não há fronteiras
  desenhadas. Coropleto e drilldown por toque dependem da adição futura de `geometry(MultiPolygon)`
  nas tabelas IBGE, populadas via OSM relations.
