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
