# TorcidaRank: proposta de UX do site

> **Fonte da verdade visual da v2** (decisão do Paulo, 2026-12-03). `design/reference/screens-v2.jsx`
> fica só como referência de identidade: cores, tipografia, monogramas e tom.
> Status: **aprovada em 2026-12-03** com os ajustes do §8 (raio) e do §12. Implementação: etapa 3,
> na ordem do §11.

---

## 1. Princípios

1. **O mapa é o palco.** A home é a vitrine pública: abre com o mapa real, em movimento, o Ranking de times
   e o CTA, sem login. Explorar o mapa, os rankings, os times e o comparar exige conta com cadastro completo
   (decisão do Paulo em 2026-12-04; antes era tudo público).
2. **Site, não app portado.** Usa a largura toda no desktop: grade, colunas, tabelas, hover, URLs
   compartilháveis. No celular fica enxuto, mas com padrões de web: menu no topo, rolagem, âncoras.
3. **Um dado, uma leitura.** Toda cor tem legenda, todo número tem unidade e recorte
   ("torcedores cadastrados em São Paulo · SP"). Nada de número sem contexto, nem dado inventado.
   Sem dado real, aparece um estado vazio desenhado.
4. **Honestidade de escala.** Com 4 torcedores, o site mostra isso com elegância. Com 4 milhões,
   a mesma visualização continua correta (§8).
5. **Acessível por padrão.** Contraste AA, foco visível, alvos de 44 px, `prefers-reduced-motion`,
   alternativa em lista para tudo que está só no mapa.

## 2. Identidade e sistema visual

### 2.1 O que fica (tokens.css, intocado)

- **Paleta:** azul-noite `--tr-bg #061521` e cartões `#0B1F33`/`#102B45`; gold `#FFC928` para ação,
  liderança e "você"; cyan `#00D5FF` para dado, navegação e foco.
- **Fontes:** Sora para títulos e números, com algarismos tabulares; Inter para o corpo.

### 2.2 O que entra (novo arquivo `src/styles/site.css`, sem alterar `tokens.css`)

- **Escala tipográfica fluida** com `clamp()`, de 390 px a 1440 px:

  | Estilo | Tamanho | Fonte |
  |---|---|---|
  | Display | 40 → 72 px | Sora 800 |
  | H1 | 30 → 44 px | Sora 700 |
  | H2 | 22 → 30 px | Sora 700 |
  | H3 | 17 → 20 px | Sora 600 |
  | Corpo | 15 → 16 px | Inter |
  | Legenda | 12 → 13 px | Inter |
  | Número grande | 32 → 56 px | Sora 700, tabular |
- **Espaçamento:** base de 4 px; seções com 64 → 120 px de respiro vertical.
- **Grade:**

  | Largura | Colunas | Margem | Conteúdo |
  |---|---|---|---|
  | ≥ 1440 | 12 | 48 px | máx. 1240 px |
  | ≥ 1024 | 12 | 32 px | — |
  | 768–1023 | 8 | — | — |
  | < 768 | 4 | 20 px | — |
- **Superfícies premium:**
  - Cartões com borda de 1 px `rgba(255,255,255,.06)` e realce interno no topo
    (`inset 0 1px 0 rgba(255,255,255,.04)`).
  - Sombra longa e suave, só em elementos flutuantes sobre o mapa.
  - Vidro fosco (`backdrop-filter: blur(14px)`) só nos painéis sobre o mapa.
- **Brilho de marca:** um único gradiente radial gold→cyan, bem sutil, atrás do hero. Nunca em cartões.
- **Movimento:**
  - 160–240 ms, `cubic-bezier(.2,.8,.2,1)`.
  - Números contam do valor anterior para o novo (300 ms) quando os dados mudam.
  - Tudo desligado com `prefers-reduced-motion`.
- **Foco:** anel de 2 px cyan com 2 px de afastamento em todo elemento interativo (`:focus-visible`).
- **Monograma de time:**
  - Círculo com a cor primária do time e a sigla na cor secundária.
  - Se o contraste entre as duas for menor que 4,5:1, a sigla vai em branco ou azul-noite, o que tiver mais contraste.
  - Anel externo de 1 px `rgba(255,255,255,.12)` para separar times escuros do fundo.
  - Sem escudos oficiais.
  - Tamanhos: 20, 28, 40, 64 e 120 px.
- **Ícones:** Material Symbols Rounded (já carregado). Sem emoji.

## 3. Mapa do site

| Rota | Acesso | Função |
|---|---|---|
| `/` | público | Home: hero com mapa vivo, CTA de CEP, rankings ao vivo, Time × Time, como funciona |
| `/mapa` | logado (cadastro completo) | Explorador: mapa em tela cheia, filtros, drill-down com breadcrumb, painel do território |
| `/ranking` | logado (cadastro completo) | Rankings de estados, cidades e bairros, com filtros e escopo |
| `/times` | logado (cadastro completo) | Índice dos 80 times (busca, série, UF) |
| `/times/:slug` | logado (cadastro completo) | Onde está a torcida de um time |
| `/comparar` | logado (cadastro completo) | Time A × Time B no mapa e em números (`/comparar?a=palmeiras&b=corinthians`) |
| `/ranking/panorama` | logado (cadastro completo) | Panorama demográfico (sexo, idade, regiões, top estados e municípios), com piso de k-anonimato |
| `/entrar` | público | "Continuar com Google" (só contas @gmail.com, desde 2026-12-04) |
| `/cadastro` | público → logado | Assistente: conta (Google) → endereço → time |
| `/perfil` | logado | Meu território, meus dados, trocas, conta |
| `/privacidade` | público | Política de privacidade |
| `*` | público | 404 desenhado, com atalhos para mapa e ranking |

**Redirecionamentos de compatibilidade:** `/boas-vindas` → `/` · `/esqueci-senha` e `/recuperar-senha` → `/entrar` · `/stats` e `/estatisticas` → `/ranking/panorama`.

**Estado na URL** (tudo compartilhável, RF-ENG-002):
- `/mapa?time=palmeiras&uf=SP&sexo=feminino&z=6.2&c=-46.6,-23.5`
- `/ranking?nivel=bairro&uf=SP&cidade=3550308&time=…`
- O botão "Copiar link" fica no explorador, no ranking, no time e no comparar.

## 4. Navegação

### 4.1 Desktop (≥ 1024): barra de topo fixa, 64 px

```
┌────────────────────────────────────────────────────────────────────────────┐
│ TORCIDARANK   Mapa   Ranking   Times   Comparar        [Entrar] [Marque seu território] │
└────────────────────────────────────────────────────────────────────────────┘
```

- **Fundo:** transparente sobre o hero e o mapa. Ao rolar, ganha fundo `--tr-bg` com 85 % e blur.
- **Link ativo:** sublinhado gold de 2 px.
- **Logado:** "Entrar" e o CTA dão lugar ao monograma do meu time + avatar com a inicial. Esse menu
  abre com Meu perfil, Estatísticas e Sair. Se o cadastro estiver incompleto, aparece um selo
  "Completar cadastro" (gold).

### 4.2 Celular (< 1024): topo de 56 px + menu em tela cheia

```
┌──────────────────────────────┐
│ TORCIDARANK            [☰]   │
└──────────────────────────────┘
```

- **Menu:** o botão ☰ (44×44) abre um painel em tela cheia com:
  - links grandes (Mapa, Ranking, Times, Comparar), 56 px de altura cada;
  - CTA "Marque seu território", ou o bloco do perfil se logado;
  - privacidade no rodapé.
  - Fecha com ✕, `Esc` ou ao navegar. O foco fica preso dentro do menu enquanto aberto.

**Por que não copiar a barra inferior do app:**
1. No navegador do celular, a barra inferior disputa espaço com a barra do próprio Safari ou Chrome,
   que aparece e some com a rolagem. Toques perto da borda inferior também abrem a UI do navegador.
2. No `/mapa`, o rodapé da tela pertence à *bottom sheet* do território. Duas camadas inferiores
   empilhadas tiram altura útil do mapa em telas de 390×844.
3. As páginas do site são de rolagem longa. Navegação de topo + menu é o padrão que o usuário
   espera de um site e libera 76 px de conteúdo.
4. O PWA instalado continua com o mesmo topo (`display: standalone`), mantendo a consistência.

### 4.3 Rodapé (todas as páginas, exceto `/mapa`)

- **Conteúdo:** marca + frase; colunas Explorar (Mapa, Ranking, Times, Comparar), Conta (Entrar,
  Cadastro, Perfil) e Sobre (Como funciona, Privacidade, contato `noreply@torcidarank.com.br`).
- **Linha final:** "Dados agregados de torcedores cadastrados. Atualização em tempo real." mais o
  crédito de mapa (MapTiler © OpenStreetMap).
- **Redes sociais:** ficam de fora por enquanto (decisão de 2026-12-03).

## 5. Páginas (wireframes em texto)

Convenção: `[ ]` = controle, `▓` = mapa, `░` = skeleton, `( )` = monograma. Os números e nomes nos
wireframes são **ilustrativos** (baseados no estado atual do banco). Na implementação, tudo vem dos dados reais.

### 5.1 `/` Home

**Desktop 1440**

```
┌─ topo transparente ─────────────────────────────────────────────────────────┐
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
│  ┌ coluna 5/12 ──────────────────┐ ▓▓▓▓▓▓▓ mapa vivo (Brasil, calor real) ▓▓▓▓│
│  │ AO VIVO · 10.000 torcedores · 2 cidades ▓▓▓▓▓▓ ┌ vidro fosco ────────────┐│
│  │ Qual é o seu time               ▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ Ranking de times AO VIVO││
│  │ do coração?          (display)  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ 1 (COR) Corinthians ▬▬▬ ││
│  │ Veja onde cada torcida domina   ▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ 2 (FLA) Flamengo    ▬▬  ││
│  │ no Brasil, do estado ao bairro. ▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ 3 (PAL) Palmeiras   ▬▬  ││
│  │ ┌──────────────┐┌───────────────────┐ ▓▓▓▓▓▓▓▓ │ 4 … 10 (cyan)       ▬   ││
│  │ │ CEP 00000-000││Marque seu território│ ▓▓▓▓▓▓ │ Ver ranking completo →  ││
│  │ └──────────────┘└───────────────────┘ ▓▓▓▓▓▓▓▓ └─────────────────────────┘│
│  │ Explorar o mapa →                      ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
│  └───────────────────────────────┘ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
├─────────────────────────────────────────────────────────────────────────────┤
│ RANKING AO VIVO                                          Ver ranking completo →│
│ ┌ Estados ─────────┐ ┌ Cidades ─────────┐ ┌ Bairros ──────────┐              │
│ │1 SP (PAL) 4 ▬▬▬▬ │ │1 São Paulo (PAL)3│ │1 Vila Carrão (PAL)│ … top 5 cada │
│ └──────────────────┘ └──────────────────┘ └───────────────────┘              │
├─────────────────────────────────────────────────────────────────────────────┤
│ TIME × TIME   (PAL) Palmeiras  ×  (COR) Corinthians       [Comparar outros]  │
│ ▓ mini mapa "quem lidera onde" ▓   │ 3 × 1 torcedores · lidera em 2 × 0 cidades│
├─────────────────────────────────────────────────────────────────────────────┤
│ COMO FUNCIONA  ① Crie sua conta  ② Informe seu CEP  ③ Escolha seu time       │
├─ rodapé ────────────────────────────────────────────────────────────────────┤
```

**Celular 390:** o mapa vira fundo do hero (72 vh) com degradê inferior. O texto e o CTA ficam
sobre o degradê, o campo de CEP e o botão empilhados em largura total. Logo depois do hero vem o
Ranking de times e, em seguida, o Ranking ao vivo. Os rankings viram carrossel
horizontal de 3 cartões com *scroll-snap*. Time × Time e Como funciona ficam em coluna.

**Decisões:**

- **Título.** **"Qual é o seu time do coração?"** (decisão do Paulo em 2026-12-04; antes "De quem é o seu
  bairro?"). Subtítulo: "Veja onde cada torcida domina no Brasil, do estado ao bairro." O `<title>` e o
  SEO seguem com "O Brasil é de qual torcida?".
- **Ranking de times no hero.** No desktop, painel em vidro fosco na lateral direita, sobre o mapa e
  alinhado ao bloco de texto (top 10, `RankingBarras`). Ele substitui o cartão flutuante "X lidera".
- **Mapa do hero.**
  - É real, sem rotação.
  - Faz um voo lento automático (Brasil → UF com mais torcedores → cidade líder, 8 s cada),
    pausado no hover, no foco ou com `prefers-reduced-motion`.
  - Não captura a rolagem da página (`scrollZoom` desligado). O clique leva para `/mapa` na mesma visão.
- **Selo "AO VIVO".**
  - Mostra os totais reais (`total_global` e o número de cidades com torcida).
  - Se o total for 0: "Seja o primeiro torcedor do mapa" + CTA. O mapa continua visível, só com o contorno.
- **CTA com CEP.**
  - A `buscar_cep` exige login, então a home **não consulta** o CEP: só valida o formato.
  - O CEP é guardado em `sessionStorage` e leva para `/cadastro`, onde fica pré-preenchido na etapa de endereço.
  - O texto de apoio avisa: "Seu CEP posiciona sua torcida no bairro. Ele nunca aparece para ninguém."
- **Time × Time.**
  - Usa os **dois times com mais torcedores** (dado real). Com menos de 2 times com torcida, o bloco
    vira "Escolha dois times para comparar" com seletores, sem números inventados.
- **Ranking ao vivo.** Top 5 de cada nível com skeleton; frescor ("atualizado há 3 min") no cabeçalho da seção.

### 5.2 `/mapa` Explorador

**Desktop**

```
┌ topo (fundo sólido) ────────────────────────────────────────────────────────┐
├ painel 400px ───────────┬▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓┤
│ [🔍 Buscar cidade, bairro, time] ▓                                      [+]│
│ Brasil › SP › São Paulo  ▓                                              [−]│
│ ── Filtros ──            ▓          mapa em tela cheia                  [⌂]│
│ Time   [Todos ▾]         ▓                                              [◎]│
│ Estado [Brasil ▾]        ▓   ┌ legenda ───────────────┐                    │
│ Sexo   [Todos ▾]         ▓   │ menos ▬▬▬▬▬▬▬▬ mais    │                    │
│ ── São Paulo · SP ──     ▓   │ 1      escala   3      │                    │
│ 3 torcedores · nível     ▓   │ nível: municípios      │                    │
│ (PAL) Palmeiras  66% ▬▬▬ ▓   └────────────────────────┘                    │
│ (COR) Corinthians 33% ▬  ▓                                                 │
│ [Ver ranking de bairros →]▓                         © MapTiler © OSM       │
│ [Copiar link]            ▓                                                 │
└─────────────────────────┴▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓┘
```

**Celular:** o mapa ocupa a tela; topo de 56 px com busca (ícone que expande). A *bottom sheet*
tem 3 alturas:

| Altura | Conteúdo |
|---|---|
| 96 px (recolhida) | breadcrumb + "3 torcedores · Palmeiras lidera" |
| 50 % (padrão) | filtros + top times |
| 90 % | lista completa |

Arraste pela alça, toque para alternar, e a sheet também é acessível por teclado.

**Comportamento:**

- **Drill-down por zoom** (RF-DRILL-002): mantém os níveis do RPC (município < 8 ≤ distrito < 12 ≤
  bairro). A pílula do nível fica na legenda.
- **Drill-down por clique** (RF-DRILL-003, inédito):
  - Uma camada invisível de círculos sobre os pontos permite clicar ou tocar (alvo mínimo 44 px).
  - O clique seleciona o território, voa até ele e atualiza o breadcrumb e o painel.
  - No hover (desktop), um tooltip mostra nome + total + líder.
- **Breadcrumb** (RF-DRILL-004): Brasil › UF › Cidade › Bairro; cada nível é clicável e volta o recorte.
- **Painel do território** (RF-CTX-001):

  | Território | Fonte |
  |---|---|
  | Brasil | `fan_count_estado` |
  | Estado | `stats_contagem([time_id], estado)` |
  | Cidade | `stats_contagem([time_id], municipio)` |
  | Bairro | `fan_count_bairro` filtrado por `bairro_id` |

  Mostra o total, o líder, o top 5 times com % e barra, e "empate" quando houver (T-002).
- **Busca** (RF-MAP-006):
  - Estados e times saem da memória (catálogo).
  - Municípios saem de `municipios_ibge` (`ilike`, limite 8, debounce de 250 ms, mínimo 3 letras).
  - Bairros ficam fora da busca nesta fase: sem índice por nome em todo o país, a busca ficaria lenta.
    Chega-se a eles pelo drill-down.
- **Botões do mapa:**
  - **◎ Meu território** (só logado): voa até o meu bairro.
  - **⌂:** Brasil inteiro.
  - **+/−:** zoom (desktop).
- **Rótulos do basemap em português** (§9).
- **Legenda contextual** (RF-VIS-004): mostra a escala real do recorte (mínimo e máximo visíveis) e o
  nível. Nunca exibe "%" no heatmap.

### 5.3 `/ranking`

**Desktop:** cabeçalho com título dinâmico ("Cidades mais quentes do Brasil"), abas Estados /
Cidades / Bairros, uma linha de filtros (Escopo: Brasil › UF › Cidade [só em Bairros] · Time ·
Sexo) e o botão "Copiar link". A lista vem em **tabela**:

```
#  Território              Líder            Torcedores   Participação do líder
1  São Paulo · SP          (PAL) Palmeiras        3       ▬▬▬▬▬▬▬▬ 66%
2  Campinas · SP           (PAL) Palmeiras        1       ▬▬▬▬▬▬▬▬▬▬ 100%
```

- **Pódio:** as 3 primeiras linhas com o número em gold, prata e bronze. Sem cartões gigantes.
- **Hover na linha:** mostra a distribuição por time num popover (top 5).
- **Clique na linha:** abre `/mapa` naquele território.
- **Escopo por cidade em Bairros:** recupera a paridade com a v1, que tinha.
- **Celular:** lista de cartões compactos (posição, território, monograma do líder, total, barra) e
  filtros num chip-bar com rolagem horizontal.
- **Frescor** (RF-RANK-004) no subtítulo.
- **Limite de exibição** (V-004): proponho exibir territórios com ≥ 1 torcedor (é o produto), mas
  ordenar empates pelo nome e mostrar "1 torcedor" sem %. A % do líder só aparece a partir de 5
  torcedores no território, para não mostrar "100 %" com uma pessoa. **Decisão sua** (§12).

### 5.4 `/times` e `/times/:slug`

**`/times`:** grade de monogramas (6 colunas no desktop, 3 no celular) com busca, filtro de Série
(A–D) e UF. Cada cartão mostra a sigla, o nome e o total de torcedores cadastrados. Times sem
torcedores aparecem esmaecidos com "sem torcedores ainda".

**`/times/:slug`:**

```
┌ hero: faixa com as cores do time (degradê muito sutil) ──────────────────────┐
│ (PAL 120px)  Palmeiras                         [Comparar com…] [Copiar link] │
│              Sociedade Esportiva Palmeiras · SP · Série A                     │
│  3 torcedores   ·   1 estado   ·   2 cidades   ·   lidera em 2 cidades        │
├──────────────────────────────────────────────────────────────────────────────┤
│ ▓▓▓▓▓▓▓▓▓▓▓▓ mapa filtrado por time (cor do heatmap mantida) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
├──────────────────────────────────────────────────────────────────────────────┤
│ Onde a torcida está:  Estados | Cidades | Bairros (top 10, com barras)        │
│ Onde o Palmeiras lidera: lista de cidades em que é o nº 1                     │
└──────────────────────────────────────────────────────────────────────────────┘
```

- `slug` vem de `times.slug`. Um slug inexistente mostra o 404 desenhado.
- "Lidera em N cidades": calculado de `stats_contagem([municipio_ibge_id, time_id])`, comparando o
  time com o máximo de cada cidade.
- O heatmap usa sempre a rampa da marca (cyan → gold), nunca a cor do time, para manter a leitura de
  densidade comparável entre páginas. A cor do time só aparece no hero e no monograma.

### 5.5 `/comparar`

```
┌ seletor ─────────────────────────────────────────────────────────────────────┐
│ [(PAL) Palmeiras ▾]        ×        [(COR) Corinthians ▾]      [Copiar link] │
├──────────────────────────────────────────────────────────────────────────────┤
│ Torcedores         3   ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬|▬▬▬▬▬▬▬   1                            │
│ Estados liderados  1                    0                                    │
│ Cidades lideradas  2                    0                                    │
├──────────────────────────────────────────────────────────────────────────────┤
│ ▓▓▓▓▓▓ mapa "quem lidera onde" (círculo por cidade/bairro) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
│ legenda:  ● A na frente (cor de A)  ● B na frente (cor de B)  ● empate (cinza)  tamanho = A+B │
├──────────────────────────────────────────────────────────────────────────────┤
│ Disputas mais apertadas: cidades onde a diferença é ≤ 10 % (tabela)           │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Cores A × B** (substituído em 2026-12-04; era gold × cyan fixo). Cada lado usa a cor do time pela
  regra de contraste de `src/lib/coresComparacao.ts`: primária → secundária → branco → cyan, com ≥ 3:1
  contra #0B1F33, e o lado B claramente distinto do A. Dois verdes ou dois vermelhos resolvem-se pela
  regra (o B cai para a alternativa). A cor nunca é a única pista: nome do time na dica de cada
  círculo, na legenda e no placar. Detalhes em `docs/decisoes.md`.
- **Mapa** (2026-12-04: o padrão é o calor por time, ver `docs/decisoes.md`; as bolinhas ficam em "Quem lidera"). É um MapLibre com camada `circle` por município (zoom < 8) ou bairro (zoom ≥ 12) a partir
  de `stats_contagem([municipio_ibge_id, time_id], time ∈ {A, B})`. O centroide vem de `municipios_ibge`.
- **Celular.** O placar fica em cima, o mapa em 60 vh e a tabela embaixo.
- **Seleção.** Sem times escolhidos, a página sugere os dois com mais torcedores e deixa escolher.
  Sem dados, mostra o estado vazio.

### 5.6 `/entrar` e `/cadastro`

**Desktop:** duas colunas. À esquerda, o formulário (máx. 440 px). À direita, um painel com mapa vivo
desfocado + frase da marca + contador real de torcedores. **Celular:** só o formulário, com a marca no topo.

**`/cadastro`**: um assistente com stepper visível ("1 Conta · 2 Endereço · 3 Time"). Desde 2026-12-04 a conta
é criada só com o Google (contas @gmail.com): /entrar e /cadastro têm um único botão "Continuar com Google".

| Etapa | Conteúdo |
|---|---|
| Conta | "Continuar com Google"; aceite da privacidade em texto com link; conta que não é @gmail.com é recusada com "Por enquanto, o cadastro é só com contas @gmail.com" |
| Endereço | CEP com consulta ao completar 8 dígitos; resultado em cartão ("Vila Carbone · São Paulo · SP"); CPF, celular, nascimento e sexo; erros em linha sob cada campo; duplicidade de CPF/celular com mensagem clara |
| Time | grade de monogramas com busca, os 20 da Série A em destaque; confirmação com o monograma grande |

- **Fim do assistente:** a tela "Você está no mapa" voa até o bairro do usuário e destaca o ponto.
- **Erros do CEP** (paridade com o `lookupCep`):
  - **CEP não encontrado:** "Confira o número."
  - **Serviço indisponível:** "Tente de novo em instantes", com botão de repetir.
  - **CEP sem bairro:** "Use o CEP da sua rua, não um CEP geral da cidade."

### 5.7 `/perfil` (logado)

**Desktop:** duas colunas.

- **Esquerda: "Meu território"**
  - Mini mapa do bairro.
  - Posição do meu time no meu bairro, na minha cidade e no meu estado ("Palmeiras é 1º em Vila
    Carrão, 1º em São Paulo, 1º em SP"), com dado real de `fan_count_bairro` e `stats_contagem`.
  - Atalho "Comparar meu time com…".
- **Direita: cartões de conta**
  - **Dados pessoais:** nome, sexo, nascimento editáveis; CPF mascarado; celular.
  - **Meu time:** com cooldown visível ("próxima troca em 12/05/2027").
  - **Meu endereço:** com cooldown de 90 dias.
  - **Privacidade.**
  - **Sair.**
  - **Zona de perigo:** excluir conta, com confirmação digitando EXCLUIR.

As trocas abrem diálogos modais (desktop) ou sheets (celular) com o aviso do prazo **antes** de
confirmar, como na v1. **Celular:** uma coluna, com "Meu território" primeiro.

### 5.8 `/ranking/panorama` (logado)

Painel com cartões de métricas, distribuição por sexo, faixas etárias, regiões, top 10 estados e
**top 10 municípios** (paridade com a v1). Recortes abaixo de 5 pessoas mostram um estado vazio
desenhado: "Ainda não há torcedores suficientes neste recorte para mostrar sem identificar ninguém."

## 6. Fluxos principais

1. **Visitante → participante.** Home (CEP no hero) → `/cadastro` (conta) → código → endereço (CEP
   pré-preenchido) → time → "Você está no mapa" (voo até o bairro) → `/mapa` com o meu território
   em destaque.
2. **Exploração.** Home → "Explorar o mapa" → `/mapa` → clique em SP → clique em São Paulo → painel com
   top times → "Ver ranking de bairros" → `/ranking?nivel=bairro&cidade=…` → clique num bairro → `/mapa` nele.
3. **Torcedor de um time.** Busca "Palmeiras" → `/times/palmeiras` → "Comparar com…" → `/comparar?a=palmeiras&b=…` → "Copiar link".
4. **Retorno logado.** Qualquer página → menu do avatar → `/perfil` → "Meu território" → `/mapa` no meu bairro.
5. **Cadastro incompleto.** Usuário logado sem endereço ou time vê a home e as páginas públicas com o selo
   "Completar cadastro". Mapa, rankings, times, comparar e perfil levam à etapa que falta (2026-12-04).
6. **Recuperar senha.** `/entrar` → "Esqueci minha senha" → código → nova senha → `/entrar` com aviso.

## 7. Estados de interface (obrigatórios em toda página)

| Estado | Padrão |
|---|---|
| Carregando | Skeleton no formato final (linhas de tabela, cartões, blocos de número); brilho suave desligado com reduced-motion. Nunca um spinner solto em página inteira. |
| Vazio | Ilustração mínima em traço (contorno do Brasil ou monograma vazio) + frase + ação ("Seja o primeiro torcedor de Campinas"). |
| k-anonimato | Variante do vazio com o ícone de cadeado: "Menos de 5 torcedores neste recorte. Escondemos para proteger quem está aqui." |
| Erro | Cartão com ícone, mensagem humana, botão "Tentar de novo" e, no mapa, aviso que não cobre o mapa. |
| Offline | Faixa no topo "Sem conexão. Mostrando o último dado carregado." A sessão não cai (paridade com a v1). |

## 8. Heatmap com poucos e com muitos torcedores (proposta)

**Problema:** o piso fixo de 100 da v1 (`peso = total / max(maxVisível, 100)`) deixa 3 torcedores com
peso 0,03, praticamente invisível. Sem o piso, 1 torcedor isolado vira calor máximo, e isso distorce.

**Proposta em duas camadas, ambas sobre o mesmo GeoJSON do `heatmap_por_viewport`:**

1. **Calor com normalização adaptativa logarítmica, relativa ao recorte visível.**
   ```
   D     = max(maxVisível, K)                         // K = 5, o mesmo piso do k-anonimato
   peso  = ln(1 + total) / ln(1 + D)                  // 0..1
   ```
   - **Poucos dados:** 1 torcedor sozinho → 0,39; 3 de 3 → 0,77. Aparece sem virar brasa máxima,
     porque o piso K impede.
   - **Muitos dados:** com `maxVisível = 50.000`, 1 → 0,06, 1.000 → 0,64 e 50.000 → 1. A ordem é
     sempre preservada e as áreas densas saturam primeiro. O log é o padrão para dados de contagem
     com cauda longa e era o que a v1 fazia no `heatmapWeight` ("curva log fixa", 2026-05-17).
   - **Saturação por p90:** `D` passa a ser `max(min(maxVisível, 2 × p90), K)`, usando o `p90` que o RPC
     já devolve. Assim, um único ponto extremo (a capital) não apaga o resto do país.
   - **Raio por zoom (corrigido na aprovação de 2026-12-03):** só aumenta no **zoom afastado**. Do
     zoom 7 em diante fica a curva calibrada da v1.

     ```
     zoom:  3     5     7     9     11    12
     raio:  14px  12px  22px  24px  22px  20px      (a v1 usava 3→8 e 5→7)
     ```

     A lição da v1 (CHANGELOG, recalibração do heatmap) é que raio grande nos zooms de distrito e
     bairro sobrepõe as bolhas de pontos vizinhos, e o kernel soma **densidade falsa** onde não existe
     concentração. Na visão Brasil (zoom 3–5) os pontos são municípios distantes entre si, então um raio
     maior só ajuda a enxergar. Nos zooms 7–12 os pontos ficam próximos e o raio calibrado precisa ficar.
2. **Camada de presença (círculos discretos)** sob o calor: um círculo pequeno (4–6 px, cyan 60 %,
   **sem contorno branco**) em cada ponto com `total ≥ 1`. É também o alvo de clique e de hover (§5.2).
   Garante que "existe torcida aqui" seja legível com qualquer volume, sem depender da intensidade do calor.
   A v1 removeu uma CircleLayer sobre o heatmap porque ela desenhava "círculos brancos contornando cada
   ponto". Aqui o círculo fica **por baixo** do calor, sem traço claro, e esmaece onde o peso do ponto é
   alto. Só marca presença onde o calor sozinho não aparece.

**Legenda honesta:** a barra de cor mostra os valores reais do recorte ("1 — 3 torcedores"). Assim
ninguém lê a cor como absoluta entre telas diferentes.

**Testes (vitest):**
- monotonicidade;
- 1 torcedor < 0,5 com o piso K;
- máximo = 1;
- outlier acima de 2 × p90 não comprime o resto;
- base de 50 mil pontos sem NaN.

Isso substitui `src/lib/heatmapPeso.ts` (PISO_SATURACAO = 100).

**A home não lança vazia:**
- Com qualquer torcedor cadastrado, o hero mostra os pontos de presença + o calor.
- Com zero torcedores, mostra o Brasil com contorno gold, o selo "Seja o primeiro" e o CTA, sem
  pontos falsos.

## 9. Basemap em português

O estilo `streets-v2-dark` traz os nomes em `name`, que varia por país, mais as variantes
`name:pt`/`name:en` etc. Ao carregar o estilo (`transformStyle` no `setStyle`), toda camada
`symbol` com `text-field` baseado em nome passa a usar `["coalesce", ["get", "name:pt"],
["get", "name:latin"], ["get", "name"]]`. Resultado: "Bolívia", "Paraguai", "Oceano Atlântico".

Tudo isso roda no cliente, sem mudar a chave nem o estilo no MapTiler. Vale para todos os mapas do
site, via `src/lib/maplibre.ts`. Os nomes de estados e cidades brasileiras já vêm em português no
`name`. O ganho é nos países vizinhos e nos oceanos.

Também redesenho a atribuição: texto pequeno `--tr-t3` no canto inferior direito, sem a pílula branca.

## 10. Acessibilidade e qualidade

- **Contraste:** texto `--tr-t2` sobre `--tr-bg` deve passar AA (será medido no Playwright com axe-core).
  Gold sobre azul-noite, para texto, só em ≥ 14 px bold ou ≥ 18 px.
- **Foco:** visível em tudo; ordem lógica; "Pular para o conteúdo" como primeiro link.
- **Alvos de toque:** ≥ 44×44 px (chips, botões do mapa, itens de lista).
- **Mapa:** `role="region"` com rótulo. Cada visão do mapa tem equivalente em lista (painel do
  território, ranking), para que o leitor de tela nunca dependa do canvas.
- **Formulários:** `<label>` real (hoje alguns rótulos são só para leitor de tela); erros com
  `aria-describedby`; `autocomplete` correto; `inputmode` numérico em CEP, CPF e celular.
- **Movimento:** voo automático do hero, contagem de números e skeleton shimmer, todos desligados em reduced-motion.
- **Performance:**
  - Mapa e MapLibre em chunk separado.
  - Na home, o texto do hero é renderizado antes e o mapa entra por trás.
  - Fontes com `preconnect`.
  - Meta: LCP ≤ 2,5 s em 4G (RNF-PERF-001).
- **SEO e compartilhamento:** `<title>` e `<meta description>` por rota e Open Graph com uma imagem
  estática da marca. Pré-renderizar OG por time fica para depois (T-010).
- **QA por página (etapa 3):**
  - build, lint e vitest;
  - Playwright em 1440 e 390 com screenshots conferidos e zero erro de console;
  - axe-core sem violações sérias ou críticas.

## 11. Ordem de implementação proposta (etapa 3)

1. **Fundação:**
   - `site.css`, topo, menu e rodapé;
   - `src/lib/maplibre.ts` com pt-BR e atribuição;
   - nova normalização do heatmap com testes;
   - registro do V-003 no `produto.md`;
   - gate novo (cadastro incompleto navega pelo público).
2. `/mapa` (explorador), que concentra a maior parte dos componentes do mapa.
3. `/` (home).
4. `/ranking`.
5. `/times` e `/times/:slug`.
6. `/comparar`.
7. `/entrar`, `/cadastro`, `/recuperar-senha`.
8. `/perfil`, `/ranking/panorama`, `/privacidade`, 404.
9. Atualização de `CONTEXT.md`/`TODO.md` + roteiro de teste logado.

**Reaproveitamento sem reescrita:**
- serviços: `heatmap`, `contagem`, `catalogo`, `ranking`, `estatisticas`, `cep`, `cadastro`, `perfil`;
- `auth/*` (só o gate muda);
- `validadores` e `formatar`.

**Reescrita total:** toda a camada visual (`pages/`, `components/`, `app.css`).

## 12. Decisões (respondidas pelo Paulo em 2026-12-03)

1. **Hero:** "Qual é o seu time do coração?" (trocado em 2026-12-04; era "De quem é o seu bairro?"). O `<title>` e o SEO usam "O Brasil é de qual torcida?".
2. **Estatísticas:** seção **"Panorama"** do ranking (públicas até 2026-12-04; agora exigem login, como o ranking) (`/ranking/panorama`; `/estatisticas`
   e `/stats` redirecionam para ela). Recortes com sexo ou idade respeitam o K = 5.
3. **% do líder:** só aparece com ≥ 5 torcedores no território.
4. **Comparar:** cores dos times com regra de contraste (2026-12-04; antes gold × cyan). Ver §5.5.
5. **Heatmap:** escala adaptativa log + p90 + camada de presença, **com a correção de raio** do §8.
6. **Cadastro incompleto** (revisto em 2026-12-04: as páginas que exigem login levam à etapa que falta)**:** navegava livremente por todo o site com o selo "Completar cadastro". Ele só **entra
   no mapa e no ranking** (nas contagens) depois de completo, o que já acontece nos dados: sem bairro e time,
   o perfil não soma em nenhum território. Só o `/perfil` leva à etapa que falta. Correção de leitura em
   2026-12-03, ver `docs/decisoes.md`.
