# TorcidaRank — Produto

> Consolidado a partir de: `TorcidaRank_Escopo_Projeto.md` e `requisitos_funcionais.md`.
> Em caso de conflito, o escopo de produto (seções 1–9) prevalece sobre os detalhes de requisitos.

---

## 1. Visão do Produto

O **TorcidaRank** é um aplicativo centrado em mapa interativo para visualizar, explorar e ranquear
a distribuição territorial de torcidas de futebol.

A proposta central é permitir que o usuário:

- entre em uma experiência visual premium e imersiva;
- veja no mapa a concentração territorial das torcidas;
- compare forças de torcida por região;
- navegue do macro para o micro em diferentes níveis geográficos;
- identifique liderança, disputa e presença regional dos clubes;
- participe como usuário autenticado, vinculando seu time e sua localização ao produto.

O produto é **map-first**: o mapa não é um componente secundário — ele é o centro da experiência.

---

## 2. Problema que o Produto Resolve

Discussões sobre "qual torcida é maior" ficam presas em pesquisas estáticas, recortes muito amplos
e pouca visualização territorial. O TorcidaRank resolve isso oferecendo:

- visualização territorial clara com leitura visual de densidade/presença;
- exploração intuitiva por mapa com drilldown regional;
- rankings contextualizados por recorte geográfico;
- experiência moderna, fluida e com percepção de produto premium.

---

## 3. Princípio Central da Experiência

> **"Abrir o app e cair em uma arena territorial viva, interativa e explorável, onde o mapa é o palco principal da disputa entre torcidas."**

- O mapa é o protagonista; overlays e painéis apoiam, não competem.
- A interface transmite sensação de produto premium, atual e visualmente forte.
- Exploração progressiva: pan, zoom, foco territorial, leitura visual imediata.

---

## 4. Proposta de Valor

O TorcidaRank combina simultaneamente:

- **visualização territorial** + **ranking competitivo** + **identidade do usuário**;
- **exploração geográfica progressiva** + **leitura de presença/força de torcida**;
- produto com alto apelo visual e potencial de retenção.

O usuário deve sentir que está usando algo entre um mapa interativo de alta qualidade, um painel
vivo de disputa territorial e uma plataforma social-identitária baseada em clube e região.

---

## 5. Referência Técnica da Camada de Mapa

A única diretriz técnica fixada previamente: **MapLibre** deve ser a base da camada de mapa.
Toda a arquitetura ao redor (backend, banco, tiles, CI/CD) foi escolhida a partir dessa decisão.

---

## 6. Atores

| Ator | Descrição |
|---|---|
| **Usuário Torcedor (primário)** | Autenticado, com time principal e localização-base. Explora mapa e rankings. |
| **Usuário Visitante (secundário)** | Pré-autenticação; experiência limitada (decisão pendente — ver §14). |
| **Operador/Administrador** | Mantém base de times, dados territoriais e curadoria. |
| **Sistema** | Pipelines de ingestão, ranking, autenticação, notificações. |

---

## 7. Convenções

- **RF** = Requisito Funcional · **RNF** = Não Funcional · **RA** = Arquitetura · **RN** = Negócio.
- **DEVE** = obrigatório · **DEVERIA** = recomendado forte · **NÃO DEVE** = proibido (RFC 2119).

---

## 8. Requisitos Funcionais (RF)

### 8.1. Autenticação e Identidade

**RF-AUTH-001 — Cadastro de conta**
O app DEVE oferecer ao menos um fluxo de criação de conta (e-mail + senha ou social) em até 3 passos,
com validação de dados e persistência recuperável.

**RF-AUTH-002 — Login e restauração de sessão**
O app DEVE autenticar e restaurar sessão automaticamente dentro do período de validade do token.
Logout encerra a sessão e invalida o token local.

**RF-AUTH-003 — Recuperação de acesso**
DEVE existir fluxo de recuperação de senha/acesso coerente com o método de autenticação.

**RF-AUTH-004 — Exclusão de conta / LGPD**
O app DEVE fornecer opção de exclusão de conta a partir do perfil, com confirmação e efeitos descritos.

**RF-USER-005 — Definição do time principal**
O usuário DEVE poder selecionar seu time principal via busca textual. A escolha é persistida no perfil
e pode ser alterada (cooldown a definir — ver §14).

**RF-USER-006 — Localização-base**
O usuário DEVE informar sua localização-base (cidade/bairro/CEP — não GPS como obrigação).
A localização-base persiste e influencia o contexto inicial do mapa.

**RF-USER-007 — Perfil do usuário**
O perfil DEVE exibir apelido, time principal, localização-base, data de criação e (opcionalmente) avatar.

### 8.2. Experiência Map-first

**RF-MAP-001 — Tela inicial = mapa**
A tela pós-login DEVE ser o mapa interativo, centrado preferencialmente na localização-base do usuário.
Tempo até mapa interativo utilizável: ≤ 2,5s em 4G (ver RNF-PERF-001).

**RF-MAP-002 — Base MapLibre**
A camada de mapa DEVE ser implementada com **MapLibre** (GL Native ou equivalente Flutter).

**RF-MAP-003 — Navegação natural**
O mapa DEVE suportar pan, zoom (pinch/double-tap), rotação e tilt estáveis em Android e iOS.

**RF-MAP-004 — Overlays flutuantes**
Controles, cards e painéis DEVEM flutuar sobre o mapa de forma discreta, sem cobrir áreas de
leitura-chave por padrão.

**RF-MAP-005 — Foco territorial**
O usuário DEVE poder focar em país, estado, cidade ou bairro; ao focar, o mapa reposiciona com
animação fluida e painéis de apoio refletem o novo contexto.

**RF-MAP-006 — Busca por local/time**
DEVE existir campo de busca para localizar regiões (cidade, estado, bairro) e clubes.

### 8.3. Drilldown Territorial

**RF-DRILL-001 — Hierarquia territorial**
O produto DEVE suportar: **mundo → país → estado → cidade → bairro**.
MVP pode cobrir subconjunto, mas arquitetura DEVE ser preparada para todos os níveis.

**RF-DRILL-002 — Transições por zoom**
O drilldown DEVE acontecer naturalmente conforme o zoom, alternando o tipo de agregação territorial.

**RF-DRILL-003 — Drilldown por seleção**
O usuário DEVE poder tocar em um polígono/região para entrar naquele nível e ver seu ranking associado.

**RF-DRILL-004 — Breadcrumb territorial**
DEVE existir indicador visual mostrando o caminho atual (ex.: *Brasil > SP > São Paulo > Pinheiros*).

### 8.4. Ranking Contextual

**RF-RANK-001 — Ranking por recorte geográfico**
O app DEVE exibir ranking de torcidas consistente com o nível atual: mundial, nacional, estadual,
municipal ou local.

**RF-RANK-002 — Atualização automática**
Ao mudar o contexto (pan/zoom/seleção), o ranking DEVE ser atualizado automaticamente.

**RF-RANK-003 — Comparação no recorte**
O painel de ranking DEVE mostrar top N torcidas do recorte atual com indicadores visuais de diferença
(percentual, barra de participação).

**RF-RANK-004 — Indicadores de frescor**
O ranking DEVE apresentar referência da última atualização, mesmo que discreta.

### 8.5. Visualização de Densidade / Presença

**RF-VIS-001 — Camadas visuais de intensidade**
O mapa DEVE oferecer camadas visuais (heatmap, coropleto, clusters) representando distribuição das torcidas.

**RF-VIS-002 — Cores por clube**
Cada clube DEVE ter paleta associada, usada consistentemente nas visualizações (respeitando acessibilidade).

**RF-VIS-003 — Modos de leitura** *(DEVERIA)*
Alternância entre modos: **dominância**, **disputa**, **densidade**, **força relativa** (fórmulas a definir — ver §15).

**RF-VIS-004 — Legenda contextual**
DEVE existir legenda mínima, contextual ao modo de visualização ativo.

### 8.6. Camada de Contexto e Apoio

**RF-CTX-001 — Painel de resumo territorial**
DEVE haver card com nome da região, top torcidas, indicadores-chave (participação %, número estimado).

**RF-CTX-002 — Filtros** *(DEVERIA)*
O usuário DEVERIA poder filtrar por clube, modo de visualização e (futuro) por período/fonte.

**RF-CTX-003 — Ações complementares**
DEVE haver botões para: recentralizar na localização-base, compartilhar visão atual, abrir perfil do clube.

### 8.7. Engajamento do Usuário

**RF-ENG-001 — Experiência personalizada por time** *(DEVERIA)*
Ao abrir o mapa, o usuário DEVERIA ver destaque/contexto do seu time principal no território atual.

**RF-ENG-002 — Compartilhamento social** *(DEVERIA)*
O app DEVERIA permitir compartilhar imagem/link da visão atual (decisão de inclusão no MVP — ver §14).

**RF-ENG-003 — Notificações** *(pós-MVP)*
O sistema PODERÁ enviar notificações push contextuais (ex.: mudança de liderança na cidade-base).

**RF-ENG-004 — Onboarding rápido**
O onboarding DEVE ter no máximo alguns passos (time principal + localização-base) e ser direto ao mapa.

### 8.8. Administração e Curadoria (interno)

**RF-ADM-001 — Catálogo de clubes**
DEVE existir catálogo central de clubes com identidade visual (cores, logo) e metadados.

**RF-ADM-002 — Base territorial**
DEVE existir base com hierarquias territoriais (país/UF/município/bairro) referenciadas por códigos
estáveis (IBGE, ISO).

**RF-ADM-003 — Ingestão de dados de torcida**
DEVE existir pipeline reproduzível, auditável e versionado para ingestão e atualização de distribuições.

---

## 9. Requisitos Não Funcionais (RNF)

### 9.1. Performance

- **RNF-PERF-001:** Tempo até primeiro frame interativo do mapa: ≤ 2,5s em 4G em dispositivos mid-range.
- **RNF-PERF-002:** Pan/zoom: ≥ 50 fps em dispositivos mid-range modernos.
- **RNF-PERF-003:** Consultas de ranking: p95 ≤ 400ms no backend (caches quentes).
- **RNF-PERF-004:** Uso de memória controlado para dispositivos de 3–4 GB.
- **RNF-PERF-005:** Tiles com cache local para reduzir consumo de dados.

### 9.2. Escalabilidade

- **RNF-SCALE-001:** Arquitetura horizontal — serviços stateless, cache em camadas, CDN para tiles.
- **RNF-SCALE-002:** Modelo de dados suporta crescimento mundo → bairro sem rupturas estruturais.
- **RNF-SCALE-003:** Pipeline de ingestão desacoplado da API de consulta.

### 9.3. Disponibilidade e Resiliência

- **RNF-AVAIL-001:** Meta de disponibilidade: ≥ 99,5% ao mês.
- **RNF-AVAIL-002:** Falhas em serviços externos (tiles, auth) com mensagens amigáveis e retries.
- **RNF-AVAIL-003:** App degradação graciosa: navegável com cache mesmo sob falha parcial de rede.

### 9.4. Segurança

- **RNF-SEC-001:** Toda comunicação via TLS.
- **RNF-SEC-002:** Credenciais em storage seguro do SO (Keychain/Keystore — nunca SharedPreferences simples).
- **RNF-SEC-003:** Tokens com expiração e suporte a refresh.
- **RNF-SEC-004:** Endpoints exigem auth/autorização, salvo quando explicitamente públicos.
- **RNF-SEC-005:** Logs NÃO DEVEM conter dados sensíveis (senhas, tokens, documentos).
- **RNF-SEC-006:** Dependências monitoradas quanto a CVEs; bumps de segurança priorizados.
- **RNF-SEC-007:** Rate limiting e throttling nos endpoints críticos.

### 9.5. Privacidade / LGPD

- **RNF-PRIV-001:** Política de privacidade clara e acessível no app.
- **RNF-PRIV-002:** Permissões sensíveis (GPS, notificações) com justificativa.
- **RNF-PRIV-003:** Usuário pode exportar/excluir seus dados.
- **RNF-PRIV-004:** Dados de localização-base com granularidade adequada (sem precisão excessiva).

### 9.6. Observabilidade

- **RNF-OBS-001:** Backend emite logs estruturados (JSON) correlacionáveis por `request_id`.
- **RNF-OBS-002:** Métricas de negócio e técnicas (latência, erro, throughput, hit de cache).
- **RNF-OBS-003:** Rastreamento distribuído (ex.: OpenTelemetry — engine a definir).
- **RNF-OBS-004:** App mobile reporta crashes e eventos-chave em ferramenta de monitoramento.
- **RNF-OBS-005:** Alertas críticos notificam o time responsável fora de horário comercial.

### 9.7. Acessibilidade e Internacionalização

- **RNF-A11Y-001:** Contrastes WCAG AA para leitura textual.
- **RNF-A11Y-002:** Áreas interativas com tamanho mínimo recomendado pelas plataformas.
- **RNF-I18N-001:** Estrutura de textos permite internacionalização futura; MVP em pt-BR.

### 9.8. Qualidade de Software

- **RNF-QA-001:** Lint/format obrigatórios no CI.
- **RNF-QA-002:** Testes unitários cobrem regras de negócio críticas (ranking, drilldown, auth).
- **RNF-QA-003:** Testes de integração cobrem endpoints críticos.
- **RNF-QA-004:** Testes básicos de UI/golden no Flutter para componentes-chave.
- **RNF-QA-005:** Cobertura mínima sugerida: ≥ 60% backend, ≥ 40% frontend.

---

## 10. Requisitos de Arquitetura (RA)

**RA-001:** Backend organizado por domínios: **Identity/Auth**, **Catalog**, **Ranking**, **Ingestion**, **Notifications (futuro)**. Pode começar como monolito modular.

**RA-002:** Frontend Flutter consome APIs públicas/autenticadas. Camada de mapa usa MapLibre com tiles configuráveis por ambiente.

**RA-003:** Estilo MapLibre configurável por ambiente e atualizável sem nova build.

**RA-004:** Cache em múltiplas camadas: cliente (tiles, ranking), API (por recorte/nível/filtro), borda/CDN.

**RA-005:** APIs documentadas (OpenAPI) e versionadas. Breaking changes via ciclo controlado.

**RA-006:** Territórios modelados com chave estável (código IBGE), geometria, hierarquia e nível. Distribuição: `(território, clube, período, valor)`.

**RA-007:** Ao menos 3 ambientes: **dev**, **staging/homolog**, **prod**. Secrets injetados via variáveis de ambiente.

**RA-008:** Ingestão de dados territoriais reproduzível, auditável e versionada.

**RA-009:** Logs, métricas e traces presentes desde o MVP.

**RA-010:** Build, lint, test, package e deploy automatizados via CI/CD (GitHub Actions).

**RA-011:** Feature flags para liberar funcionalidades gradualmente *(DEVERIA)*.

**RA-012:** App continua utilizável para navegação básica mesmo com serviço auxiliar fora.

---

## 11. Requisitos de Negócio (RN)

**RN-001 — Percepção premium:** produto moderno, fluido e visualmente forte desde a primeira interação.

**RN-002 — Fundação para monetização futura:** viabilizar planos premium, mídia contextual e parcerias com clubes. Nada implementado no MVP, mas nada fecha essas portas.

**RN-003 — Crescimento de cobertura:** produto nasce preparado para expandir além do recorte inicial.

**RN-004 — Retenção e engajamento:** ganchos de retenção via identidade por time e mudanças de contexto.

**RN-005 — Credibilidade dos dados:** fonte, período e metodologia visíveis quando solicitados.

---

## 12. Jornadas Críticas

1. **Onboarding → Mapa:** criar conta → definir time principal → definir localização-base → cair no mapa.
2. **Exploração territorial:** pan/zoom → drilldown por zoom ou seleção → ver ranking contextual → alternar modo de visualização.
3. **Foco no próprio time:** abrir perfil → ajustar time ou localização → voltar ao mapa com contexto personalizado.
4. **Compartilhamento:** selecionar região → compartilhar "print" ou link com ranking atual.
5. **Recuperação de sessão:** abrir app offline → ver último contexto do mapa em cache.

---

## 13. Critérios de Aceite do MVP

- Usuário cria conta, faz login e chega ao mapa em poucos segundos.
- Mapa MapLibre fluido em Android e iOS.
- Drilldown funcional em pelo menos **país → estado → cidade** (Brasil como recorte-piloto).
- Ranking contextual muda corretamente conforme recorte.
- Camada de densidade/presença com leitura intuitiva.
- Painel de contexto reflete o recorte atual.
- Pipeline de deploy e ingestão documentado e funcional.
- Observabilidade básica no ar (logs + métricas + crash reporting).

---

## 14. Requisitos em Validação

> **Não implementar enquanto não houver decisão registrada via PR.**

| ID | Ponto em aberto |
|---|---|
| **V-001** | **Critério de contabilização do torcedor:** (A) localização-base apenas · (B) + mínimo de sessões · (C) + e-mail confirmado · (D) geofencing soft pós-MVP. |
| **V-002** | **Cooldown na troca de time principal:** prazo (30/60/90 dias), efeito retroativo no ranking, prevenção de "turismo de torcida". |
| **V-003** | **Usuário visitante pré-autenticação:** (A) sem acesso · (B) mapa somente leitura · (C) onboarding postergado. **Resolvida em 2026-12-03 (Paulo): mapa e rankings públicos.** Visitante vê mapa de calor, rankings, times, comparar e Panorama; o cadastro (CEP + time) serve para participar, filtrar o próprio território e ter perfil. Cadastro incompleto navega livremente com o selo "Completar cadastro" e só entra nas contagens depois de completo. |
| **V-004** | **Threshold mínimo de exibição no ranking:** N torcedores por nível (evitar 1 torcedor = 100% de dominância). **Resolvida em 2026-12-03:** todo território com ≥ 1 torcedor aparece; a % do líder só a partir de 5 torcedores (abaixo disso, o número absoluto). |
| **V-005** | **Frequência de atualização do ranking:** tempo real · batch por hora · cache com TTL 5–15min. |
| **V-006** | **Compartilhamento social no MVP:** RF-ENG-002 como DEVERIA — entra no MVP ou na próxima release? |
| **V-007** | **Cobertura territorial inicial:** Brasil completo em nível estado/capital + cidades > 500k hab.? |

---

## 15. Pontos a Detalhar (TBD)

> Lacunas que precisam de decisão antes de implementação. Não bloqueiam o MVP salvo indicação.

| ID | Ponto |
|---|---|
| **T-001** | **Fórmulas dos modos de visualização:** dominância (limiar ≥ 50%?), disputa (delta < 5%?), densidade (por km² ou por habitante?), força relativa. |
| **T-002** | ~~**Regras de desempate no ranking** quando dois clubes têm exatamente o mesmo percentual.~~ ✅ **Resolvido 2026-06-12** — em empate, o ranking exibe os escudos de todos os times presentes na entidade (top 10 por total), sem eleger um "dominante" único. Ver `TODO.md` § "Ranking mostrava só Santos em empate (T-002)", commit `c3d1836`. |
| **T-003** | **Clubes estrangeiros no catálogo:** apenas times brasileiros no MVP? O que fazer com Real Madrid, Liverpool? |
| **T-004** | **Granularidade mínima da localização-base no MVP:** bairro ou apenas cidade? Usuário no nível cidade conta em rankings de bairro? |
| **T-005** | **Moderação e prevenção de abuso:** localização falsa, contas múltiplas para inflar ranking, penalidades, denúncia. |
| **T-006** | **Retenção e anonimização de dados de localização** após exclusão de conta (LGPD). |
| **T-007** | **Estratégia de cold start:** dados de pesquisas externas como estimativa inicial ou começar zerado? |
| **T-008** | **Catálogo de times:** quais ligas/séries no lançamento, quem mantém logos/cores, como tratar promoção/rebatismo. |
| **T-009** | **Acessibilidade das cores de clubes no mapa:** ajuste automático de contraste ou modo daltonismo. |
| **T-010** | **Versão web para links de compartilhamento:** OG tags, deep link com fallback, Flutter web no MVP ou diferido? |
