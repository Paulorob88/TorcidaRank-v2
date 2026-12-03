# Progresso da etapa 3 (site premium)

Uma linha por página, na ordem do `docs/ux-site.md` §11. A coluna "Pré-visualização" traz a URL de
versão da Cloudflare (`npm run preview:versao`, Worker `torcidarank-v2-preview`, sem o domínio
torcidarank.com.br). Enquanto o wrangler não estiver logado neste computador, a coluna diz "pendente"
e o QA vale pelo `npm run qa:telas` (screenshots em `docs/screens/etapa3/`).

| Data | Página | Commit | Pré-visualização | O que mudou |
|---|---|---|---|---|
| 2026-12-04 | Fundação (site.css, topo, menu do celular, rodapé, 404, guardas, SEO, heatmap log+p90, basemap pt) | ver git log | pendente (wrangler sem login) | Casca nova do site; escala do heatmap com testes; V-003 no produto.md; QA com axe |
| 2026-12-04 | /mapa (explorador) | ver git log | pendente (wrangler sem login) | Painel de 400 px e folha inferior com 3 alturas; busca de estado/cidade/time; trilha Brasil › UF › cidade › bairro; filtros na URL; painel do território com líder, empate e % só a partir de 5; presença + alvo de 44 px; anel do território; legenda com a escala real |
| 2026-12-04 | / (home) | ver git log | pendente (wrangler sem login) | Hero com o mapa vivo (voo Brasil → UF → cidade líder, pausa no hover/foco e com reduced-motion), selo AO VIVO com totais reais, CEP → cadastro, ranking ao vivo com frescor (carrossel no celular), Time × Time com mapa dourado × ciano, Como funciona |
| 2026-12-04 | /ranking e /ranking/panorama | ver git log | pendente (wrangler sem login) | Ranking com abas Estados/Cidades/Bairros, escopo UF e cidade (em Bairros), time e sexo na URL; tabela com pódio, líder/empate, participação (% a partir de 5) e distribuição no hover; cartões no celular; frescor. Panorama público com métricas, times, estados, top 10 cidades, regiões, sexo e faixa etária com k-anonimato |
| 2026-12-04 | /times e /times/:slug | ver git log | pendente (wrangler sem login) | Grade de monogramas (6/3 colunas) com busca, série e UF na URL, total por time; página do time com hero na cor do time, números, mapa filtrado, onde a torcida está (estados/cidades/bairros) e onde lidera; slug inexistente → 404 |
| 2026-12-04 | /comparar | ver git log | pendente (wrangler sem login) | Seletor dourado × ciano com inverter e copiar link; sugestão dos dois times com mais torcedores; placar de torcedores, estados e cidades liderados; mapa de círculos por cidade com legenda; tabela das disputas mais apertadas |
| 2026-12-04 | /entrar, /cadastro, /recuperar-senha (+ endereço, time, /cadastro/pronto) | ver git log | pendente (wrangler sem login) | Duas colunas com mapa vivo desfocado e contador real (só no desktop); stepper Conta·Código·Endereço·Time; medidor de senha; código em 6 caixas com colar e reenvio em 60 s; CEP pré-preenchido da home com cartão do bairro; time com Série A em destaque e confirmação grande; "Você está no mapa" voando ao centroide; Google atrás de VITE_GOOGLE_OAUTH |
| 2026-12-04 | /perfil e /privacidade (+ limpeza) | ver git log | pendente (wrangler sem login) | Perfil em duas colunas: meu território (mini mapa, posição do meu time no bairro/cidade/estado, comparar), cartões de dados, time e endereço com prazos, privacidade, sair e zona de perigo com EXCLUIR; diálogos nativos. Privacidade no visual novo. app.css e componentes antigos removidos; QA final 13 rotas × 2 telas sem erro |
