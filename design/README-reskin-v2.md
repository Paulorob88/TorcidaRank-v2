# Handoff: TorcidaRank — Reskin Visual v2 ("Premium Dark")

> **Para o Claude Code / desenvolvedor:** este é um **reskin SOMENTE VISUAL** do app TorcidaRank
> (Flutter, repo `github.com/Paulorob88/TorcidaRank-app-v1`). **Não** é um rebuild.
> A funcionalidade implementada até hoje — navegação, estado, chamadas de dados, gráficos —
> **permanece exatamente como está**. O objetivo é trocar a camada de aparência (paleta, tipografia,
> estilo de cards/gráficos) por uma direção visual nova, sem regredir nada que já funciona.

---

## 1. Overview

A v1 do app usava uma paleta navy/ouro fosco (`#0F172A` + `#C69520`) com tipografia Inter.
A **v2 "Premium Dark"** sobe o contraste e o acabamento:

- **Navy mais profundo** (`#061521`) com cards em azul-petróleo (`#0B1F33` / `#102B45`)
- **Ciano elétrico** (`#00D5FF`) para dados/função e **dourado vivo** (`#FFC928`) para liderança/conquista
- **Dupla tipográfica**: **Sora** em títulos/números/siglas, **Inter** no corpo
- Acabamentos: pódio diferenciado (ouro/prata/bronze) no ranking, indicador no bottom-nav,
  anel dourado no avatar, gráficos restilizados.

Telas cobertas pelo mock v2: **Mapa, Ranking, Estatísticas, Perfil**.
Login e Cadastro **não foram redesenhados** — aplicam a mesma troca de paleta/fonte (seção 8.5).

---

## 2. Sobre os arquivos de referência

Os arquivos em `reference/` são **protótipos em HTML/React** — mostram a aparência-alvo, **não** são
código pra copiar. A tarefa é **reproduzir o visual no codebase Flutter existente**, reaproveitando
os widgets/telas que já existem em `frontend/lib/`.

| Arquivo | O que é |
| --- | --- |
| `reference/TorcidaRank Conceito v2.html` | Abre as 4 telas lado a lado num canvas. Abra no navegador pra ver o alvo. |
| `reference/screens-v2.jsx` | Código React das 4 telas. Use como fonte da verdade de cor/spacing/layout. |
| `reference/design-canvas.jsx` | Só a moldura do canvas (ignorar — é andaime de prototipagem). |
| `app_theme.dart` | **Arquivo Flutter pronto pra colar** com todos os tokens + ThemeData. |

**Equivalências HTML → Flutter** (iguais à v1):

| HTML / React | Flutter |
| --- | --- |
| `Material Symbols Rounded` | `Icons.*_rounded` |
| `<div>` + `borderRadius` + `border` | `Container` + `BoxDecoration` (`AppDecor.card()`) |
| `flex` / `gap` | `Row`/`Column` + `SizedBox` / `spacing:` |
| `fontFamily: Sora` | `GoogleFonts.sora(...)` (`AppText.h1` etc.) |
| `fontFamily: Inter` | `GoogleFonts.inter(...)` (`AppText.body` etc.) |
| `fontFeatureSettings:'tnum'` | `FontFeature.tabularFigures()` |

---

## 3. Fidelity

**High-fidelity (hifi).** Cores, tipografia, raios e espaçamentos são finais. Reproduza pixel-perfect
usando os tokens de `app_theme.dart`. Os **dados dos gráficos no mock são placeholders** — mantenha o
binding real que já existe no app; o mock define apenas o *estilo* das barras/legendas.

---

## 4. A regra de ouro: visual sim, estrutura não

| ✅ PODE mudar (visual) | 🚫 NÃO TOCAR (quebra) |
| --- | --- |
| Cor, fonte, peso, `letterSpacing`, raio, borda, padding, gap | Árvore de widgets / hierarquia de telas |
| Estilo de barras/legendas dos gráficos (cor, raio, opacidade) | Binding e fonte de dados dos gráficos |
| Ícones (`Icons.*_rounded`) e tamanhos | Navegação, rotas, `Navigator`, deep links |
| Fundo/borda/raio de cards e inputs | `setState` / providers / bloc / lógica de estado |
| Indicador ativo do bottom-nav, badges, anel do avatar | Chamadas de API, modelos, parsing |
| Diferenciação de pódio (ouro/prata/bronze) | IDs de teste / chaves de widget existentes |

Se uma mudança exigir reescrever lógica ou reestruturar widget tree pra "ficar bonita", **pare e
sinalize** em vez de forçar — provavelmente dá pra resolver só com estilo.

---

## 5. O coração do reskin: mapa de tokens v1 → v2

Praticamente todo o trabalho é **trocar valores antigos pelos novos**. Se a v1 já usa um arquivo de
tokens central, edite só ele. Se houver cores hardcoded espalhadas (`Color(0xFF0F172A)` no meio das
telas), faça find-and-replace guiado por esta tabela:

| Papel | v1 (antigo) | **v2 (novo)** | Token novo |
| --- | --- | --- | --- |
| Fundo do app | `#0F172A` | **`#061521`** | `AppColors.bg` |
| Fundo do mapa | `#070D1A` | **`#061521`** | `AppColors.bg` |
| Card | `#131E33` | **`#0B1F33`** | `AppColors.card` |
| Card destacado (#1) | — (novo) | **`#102B45`** | `AppColors.cardHi` |
| Input / superfície recuada | `#0B1424` | **`#081827`** | `AppColors.cardDk` |
| **Dourado** | `#C69520` | **`#FFC928`** | `AppColors.gold` |
| Gold dim (fill) | `rgba(198,149,32,.16)` | **`rgba(255,201,40,.10)`** | `AppColors.goldDim` |
| Gold border | `rgba(198,149,32,.45)` | **`rgba(255,201,40,.45)`** | `AppColors.borderGd` |
| **Ciano** | `#06B6D4` | **`#00D5FF`** | `AppColors.cyan` |
| Cyan dim (fill) | `rgba(6,182,212,.10)` | **`rgba(0,213,255,.10)`** | `AppColors.cyanDim` |
| Cyan border | `rgba(6,182,212,.40)` | **`rgba(0,213,255,.35)`** | `AppColors.borderCy` |
| Texto primário | `#FFFFFF` | **`#F4F8FF`** | `AppColors.t1` |
| Texto secundário | `rgba(255,255,255,.42)` | **`#8FA7C2`** | `AppColors.t2` |
| Texto fraco / placeholder | `rgba(255,255,255,.28)` | **`#5F748C`** | `AppColors.t3` |
| Borda padrão | `rgba(255,255,255,.08)` | **`rgba(255,255,255,.08)`** (igual) | `AppColors.border` |

**Mudança de largura de borda:** a v1 usava `0.5px`. A **v2 usa `1px`** em todas as bordas
(`Border.all(width: 1)`). Atualizar onde houver `BorderSide(width: 0.5)`.

**Sombras:** continua **sem `BoxShadow`** em componentes de conteúdo. Exceção da v2: o card flutuante
"Território dominante" sobre o mapa pode ter `BoxShadow(blurRadius: 30, color: Colors.black38)` para
descolar do mapa.

---

## 6. Como plugar o `app_theme.dart`

1. Adicione `google_fonts: ^6.2.1` ao `pubspec.yaml` e rode `flutter pub get`.
2. Copie `app_theme.dart` para `frontend/lib/theme/app_theme.dart`.
3. No `MaterialApp`:
   ```dart
   MaterialApp(
     theme: buildTorcidaTheme(),
     // ...
   )
   ```
4. Migre **uma tela por vez** substituindo cores/estilos hardcoded por `AppColors.*`, `AppText.*`,
   `AppRadii.*`, `AppDecor.*`. Não remova os tokens antigos até todas as telas migrarem.

---

## 7. Mudanças de tipografia (Sora + Inter)

A v1 era só Inter. A v2 introduz **Sora** para hierarquia:

| Onde | Estilo v2 | Helper |
| --- | --- | --- |
| Título de tela ("Cidades mais quentes") | Sora 25/700 | `AppText.h1` |
| Nome da zona no card do mapa ("São Paulo") | Sora 22/700 | `AppText.h2` |
| Números grandes (`1.24M`, `#1`, `12.4k`) | Sora 24/700 tabular | `AppText.metric` |
| Números médios / rank | Sora 18/700 tabular | `AppText.metricSm` |
| Sigla do clube no brasão | Sora 12/700 branco | `AppText.crest` |
| Corpo, itens de menu | Inter 14/400-600 | `AppText.body` / `bodyBold` |
| Label secundário | Inter 12.5/500 | `AppText.label` |
| ALLCAPS de tela (`PERFIL`, `RANKING`) | Inter 11/600 +2px | `AppText.allcaps` |
| Tag dourada (`TERRITÓRIO DOMINANTE`) | Inter 10.5/700 +1.6px gold | `AppText.tag` |

**Regra:** todo número usa Sora + `FontFeature.tabularFigures()`. Texto de leitura usa Inter.

---

## 8. Spec visual tela a tela

Medidas do mock = largura de phone 380px. Em Flutter use proporções/`EdgeInsets` equivalentes;
padding horizontal de tela = **20px** (`AppSpacing.screenH`).

### 8.1 Bottom navigation (todas as telas)
- Altura ~76, fundo `rgba(6,21,33,.92)` com `BackdropFilter` blur 8, borda superior 6% topo.
- 4 itens: **Mapa** (`map_rounded`), **Ranking** (`leaderboard_rounded`), **Stats** (`bar_chart_rounded`), **Perfil** (`person_rounded`).
- **Tint contextual do item ativo:** ciano em Mapa/Stats, **dourado em Ranking/Perfil**. Ícone do ativo: `fill`/peso maior.
- **Novo na v2:** barra indicadora (largura 18, altura 3, raio 2) abaixo do item ativo, na cor do tint.
- Inativo: `AppColors.t3`.

### 8.2 Mapa
- Fundo `AppColors.bg`. Silhueta do Brasil decorativa com fill `#123A5A @50%` + borda ciano `rgba(0,213,255,.5)`.
  *(Em produção isto é o MapLibre Dark Matter — só restilizar a heatmap, ver abaixo.)*
- **Heatmap (rampa nova):** azul `#0078FF` (frio) → ciano `#00D5FF` (médio) → **dourado `#FFC928` → branco** (pico).
  Núcleo do hotspot: ponto branco 5px + anel dourado.
- Header: wordmark `TORCIDA`(gold)`RANK`(branco) à esquerda; botão `tune_rounded` ciano num quadrado
  38×38 raio 12, fundo `rgba(8,24,39,.7)`, borda `borderCy`.
- **Seletor de nível** (segmented): `Estado · Município · Bairro`, fundo `rgba(8,24,39,.7)` raio 13,
  segmento ativo com fundo `goldDim` + borda `borderGd` + texto gold.
- **Card "Território dominante"** (flutuante, ancorado ao hotspot):
  - Fundo `rgba(8,24,39,.9)` + blur, borda `borderGd`, raio **22** (`AppRadii.xxl`), `BoxShadow` permitida.
  - Tag `TERRITÓRIO DOMINANTE` (`AppText.tag`) com ícone `local_fire_department_rounded` gold.
  - Brasão (disco 42 cor do clube, anel `borderGd`) + nome da zona `AppText.h2` + linha "Corinthians lidera".
  - Rodapé com 3 métricas separadas por divisória: `#1` (gold) · `12.4k` (cyan) · `64 bairros` (cyan).

### 8.3 Ranking
- Header `RANKING` (allcaps) + `tune_rounded` ciano. Título `Cidades` + `mais quentes`(gold) (`AppText.h1`).
- **Tabs**: `Município · Estado · Bairro` com underline dourado no ativo + borda inferior 8%.
- **Chips de filtro**: `Brasil`(ativo ciano) · `Todos os times` · `Mês`. Ativo: fundo `cyanDim`, borda `borderCy`, texto ciano.
- **Linhas — pódio diferenciado (NOVO na v2):**
  | Rank | Card | Borda | Nº / valor | Brasão |
  | --- | --- | --- | --- | --- |
  | **1** | `cardHi` (elevado, altura 70) | `borderGd` | gold | 40px + anel gold |
  | **2** | `card` (altura 70) | prata `rgba(201,212,227,.30)` | prata `#C9D4E3` | 40px |
  | **3** | `card` (altura 70) | bronze `rgba(201,138,60,.35)` | bronze `#C98A3C` | 40px |
  | 4+ | `card` (altura 58) | `border` | `t3` | 32px |
  - Cada linha: rank · brasão · (cidade `bodyBold` + bairro `caption` + barra de progresso) · valor (Sora) + "torcedores".
  - Barra de progresso: trilho 6%, preenchimento gold no #1, ciano @70% nos demais.

### 8.4 Estatísticas — tela com scroll (MANTER funcionalidades de hoje + restilizar)
Ordem dos blocos (todos `AppDecor.card()` raio 16):
1. Header `ESTATÍSTICAS` + `ios_share_rounded`; título `Brasil ·` + `abril`(cyan); subtítulo data.
2. **Métricas 2×2** — card com ícone circular tingido + número Sora + label. (`groups`/cyan, `trending_up`/gold, `location_city`/cyan, `shield`/cyan).
3. **Distribuição por sexo** *(funcionalidade de hoje — só restilizar)*: barra **empilhada** horizontal
   altura 16 raio 8 → masculino `cyan`, feminino `gold`, outro `t3 @50%`; legenda abaixo com bolinha + label + `%` (Sora).
4. **Faixas etárias** *(funcionalidade de hoje)*: **histograma vertical**, 6 buckets (`13–17 … 60+`);
   barra do pico em **gold**, demais em **cyan @60%**; `%` Sora no topo; labels sob divisória.
5. **Distribuição territorial** *(funcionalidade de hoje)*: **barras horizontais por região**
   (Sudeste/Nordeste/Sul/Norte/Centro-Oeste); líder em gold, resto ciano @65%; trilho 6%; `%` à direita (Sora).
6. **Top 6 times** — histograma vertical, líder gold, demais ciano com opacidade decrescente (`AppChart.seriesOpacity`).

> **Importante:** os gráficos 3–5 já existem no app (implementados hoje). **Não recriar a lógica** —
> apenas trocar cores/raios/labels pelos tokens. Mantenha o data binding atual.
> O card "convide para liberar idade/região" da v1 **sai** (os dados agora são exibidos).

### 8.5 Perfil — MANTER funcionalidades de hoje, só recolorir
Estrutura idêntica à atual; só troca de paleta/fonte:
- **Avatar** 88px, fundo `cardHi`, **anel dourado** `outline 2px gold offset 2` (era 1.5px na v1), inicial "L" em Sora gold.
- Nome `Luciano` (Sora 21/700) + `location_on_rounded` ciano + `São Paulo · SP` (ciano).
- **Badge `Torcedor #1.204`** (`emoji_events_rounded` gold) — chip `goldDim` + `borderGd`. *(manter este texto da v1, não "fundador")*
- **Trio de stats**: `3 times`(gold) · `127 dias ativo`(cyan) · `SP estado`(cyan) — cards `goldDim`/`cyanDim`, altura 78, raio 14.
- **Menu** (linhas `AppDecor.card()` raio 14, altura 56, `chevron_right_rounded` `t3`):
  `Meus times`(gold, "3 ativos") · `Minha localização`(cyan, "SP") · `Notificações`(cyan, badge "2" gold) · `Estatísticas`(cyan).
- Itens "Compartilhar app"/"Sair" e card "Time do coração" **não fazem parte da v1** — não adicionar.

### 8.6 Login & Cadastro (não redesenhados)
Aplicar só o mapa de tokens (seção 5) + fontes (seção 7): fundo `bg`, inputs `cardDk` borda 1px `border`,
CTA principal em `gold`, "continuar com Google" e campos com acento `cyan`. Layout permanece o da v1.

---

## 9. Especificação dos gráficos (estilo, não dados)

```
Distribuição por sexo  → stacked bar h16 r8; masc=cyan, fem=gold, outro=t3@50%; legenda dot+label+%(Sora)
Faixas etárias         → vertical bars; pico=gold, resto=cyan@60%; % no topo (Sora); label sob divisória 1px border
Distribuição territorial → horizontal bars; líder=gold, resto=cyan@65%; trilho=AppChart.track; %(Sora) à direita
Top 6 times            → vertical bars; #0=gold, demais=cyan c/ AppChart.seriesOpacity(i)
```
Use o pacote de gráficos que o app já usa (ex. `fl_chart`): troque apenas `color`, `borderRadius`,
e cores de label. **Não** mexa em datasource/transform.

---

## 10. Sequência segura de migração

1. Adicione `app_theme.dart` + `google_fonts`, plugue `buildTorcidaTheme()` no `MaterialApp`. **Commit.**
2. **Perfil** (mais simples) → migre cores/fontes, valide, **commit**.
3. **Ranking** → adicione pódio prata/bronze + tokens, valide, **commit**.
4. **Estatísticas** → restilize gráficos + cards, valide o data binding intacto, **commit**.
5. **Mapa** → header, seletor, card flutuante, rampa do heatmap, **commit**.
6. **Login/Cadastro** → só troca de paleta/fonte, **commit**.
7. Bottom-nav (indicador + tints) — pode ir junto do passo 2. **Commit.**
8. Só então **remova as cores antigas** órfãs.

Cada passo é isolado e reversível. Rode o app entre commits.

---

## 11. Checklist de aceite

- [ ] Nenhuma cor hardcoded da v1 (`#0F172A`, `#C69520`, `#06B6D4`, `#131E33`) restante.
- [ ] Todos os números em Sora + tabular figures; corpo em Inter.
- [ ] Bordas em 1px; sem `BoxShadow` (exceto card flutuante do mapa).
- [ ] Bottom-nav com indicador + tint contextual (ciano Mapa/Stats, gold Ranking/Perfil).
- [ ] Ranking com pódio ouro/prata/bronze.
- [ ] Stats: 3 gráficos (sexo/idade/região) restilizados **com os dados reais preservados**.
- [ ] Perfil: badge "#1.204", trio de stats e "Minha localização" presentes (funcionalidade da v1 intacta).
- [ ] Navegação, estado e chamadas de dados **inalterados** — app se comporta igual, só muda a aparência.

---

## 12. Arquivos neste pacote

| Arquivo | Uso |
| --- | --- |
| `README.md` | Este documento (auto-suficiente). |
| `app_theme.dart` | Tokens + ThemeData + helpers — colar em `lib/theme/`. |
| `reference/TorcidaRank Conceito v2.html` | Mock visual das 4 telas (abrir no navegador). |
| `reference/screens-v2.jsx` | Código React de referência (cores/spacing/layout exatos). |
| `reference/design-canvas.jsx` | Andaime do canvas (ignorar). |
