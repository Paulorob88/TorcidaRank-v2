# Decisões tomadas sem consulta

Registro do que nem o `docs/ux-site.md` nem as instruções do Paulo cobriam. Regra (2026-12-03): escolher a
opção mais simples, acessível e coerente com o ux-site.md, registrar aqui e seguir em frente.

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-04 | `upsert_bairro` v6 foi reescrita a partir do código **em produção** (v5), e não da cópia antiga do repositório | A v5 publicada era diferente do repo: já usava o nome primeiro (via `ilike`), raio espacial de 300 m e gravava o `logradouro`. Partir da produção evita perder o `logradouro`. O repo agora espelha o que está publicado. |
| 2026-12-04 | O raio espacial voltou de 300 m para **1 km** nas duas funções | A regra aprovada diz "centroide < 1 km". Os falsos positivos que levaram aos 300 m vinham de o espacial rodar antes do nome. Agora o nome vem primeiro e o espacial só atua quando o nome não existe no município. |
| 2026-12-04 | No match por nome, nem o `logradouro` do CEP é gravado. Ele só entra em bairro **novo**, inclusive na `buscar_cep` | O resultado esperado no teste da 02752080 é "sem escrita". Assim, o único efeito colateral possível de um match por nome é marcar como `pendente` um bairro que não tem centroide. |
| 2026-12-04 | O bairro achado por nome e sem centroide **não** volta para `pendente` se estiver em `revisao_manual` ou `nao_encontrado` | Esses dois estados são finais ou manuais. Reabri-los em silêncio apagaria a decisão de quem revisou. |
| 2026-12-04 | Cadastro incompleto navega **livremente** por todo o site, inclusive `/mapa` e `/ranking`. Só o `/perfil` leva à etapa que falta | A frase "só entra no mapa e no ranking depois de completo" fala do **torcedor** entrar nas contagens, não da página. A mensagem de 2026-12-03 confirma: "navega livre com o selo". Nos dados isso já acontece, porque sem bairro e time o perfil não soma em nenhum território. |
| 2026-12-04 | `--tr-t3` (#5f748c) não é usado em texto pequeno; texto secundário usa `--tr-t2` | O t3 dá 3,8:1 sobre o fundo e reprova AA (§10 exige AA). Os tokens não foram alterados; o t3 fica para traços decorativos. |
| 2026-12-04 | As páginas de conta (`/entrar`, `/cadastro`, `/recuperar-senha`) usam o mesmo topo e rodapé do site | Consistência de navegação. O wireframe do §5.6 só define o miolo de duas colunas. |
| 2026-12-04 | O CSS de cada página fica ao lado da página (`pages/<rota>/*.css`), e o `site.css` concentra a base | O CSS de cada rota vai no chunk dela, sem crescer o carregamento da home. O `app.css` antigo é removido quando a última página migrar. |
| 2026-12-04 | `heatmap-intensity` passa a 1 no zoom 3, 0,8 no zoom 8 e 0,6 no zoom 12 (antes 0,4 → 0,3) | Com o peso log + p90 os pontos já não saturam. A intensidade da v1 deixava o calor quase invisível no Brasil inteiro com poucos torcedores. O raio aprovado não mudou. |
| 2026-12-04 | A camada de presença vai de 75% de opacidade (peso 0) a 35% (peso 1), com raio de 4–6 px | Com 60% → 15%, o ponto de um bairro com todo o peso sumia sob o calor fraco do zoom alto. |
| 2026-12-04 | A busca de municípios carrega uma vez a lista enxuta (id, nome, UF; 5.570 linhas, em páginas de 1.000) e filtra no navegador | O PostgREST não tem `unaccent`: "sao" não acharia "São". A lista só carrega quando a busca é usada, e é só leitura de tabela pública. |
| 2026-12-04 | O território selecionado (bairro/distrito) ganha um anel dourado no mapa. No celular, o centro do mapa sobe acima da folha inferior (`setPadding`) | Mostra onde fica o lugar do painel e evita que a folha cubra o ponto. |
| 2026-12-04 | A URL do `/mapa` guarda `time`, `uf`, `sexo`, `sel=nivel:id`, `z` e `c`, com `replace` (sem poluir o histórico) | Link compartilhável (§3) sem que cada arrasto vire uma entrada no "voltar". |
