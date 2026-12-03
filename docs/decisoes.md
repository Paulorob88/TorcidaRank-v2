# Decisões tomadas sem consulta

Registro do que nem o `docs/ux-site.md` nem as instruções do Paulo cobriam. Regra (2026-12-03): escolher a
opção mais simples, acessível e coerente com o ux-site.md, registrar aqui e seguir em frente.

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-04 | `upsert_bairro` v6 foi reescrita a partir do código **em produção** (v5), e não da cópia antiga do repositório | A v5 publicada era diferente do repo: já usava o nome primeiro (via `ilike`), raio espacial de 300 m e gravava o `logradouro`. Partir da produção evita perder o `logradouro`. O repo agora espelha o que está publicado. |
| 2026-12-04 | O raio espacial voltou de 300 m para **1 km** nas duas funções | A regra aprovada diz "centroide < 1 km". Os falsos positivos que levaram aos 300 m vinham de o espacial rodar antes do nome. Agora o nome vem primeiro e o espacial só atua quando o nome não existe no município. |
| 2026-12-04 | No match por nome, nem o `logradouro` do CEP é gravado. Ele só entra em bairro **novo**, inclusive na `buscar_cep` | O resultado esperado no teste da 02752080 é "sem escrita". Assim, o único efeito colateral possível de um match por nome é marcar como `pendente` um bairro que não tem centroide. |
| 2026-12-04 | O bairro achado por nome e sem centroide **não** volta para `pendente` se estiver em `revisao_manual` ou `nao_encontrado` | Esses dois estados são finais ou manuais. Reabri-los em silêncio apagaria a decisão de quem revisou. |
