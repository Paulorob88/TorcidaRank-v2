// QA das páginas (docs/ux-site.md §10): screenshots em 1440x900 e 390x844, erros de
// console/rede e verificação de acessibilidade com axe-core.
//
// Uso: node scripts/qa/capturar.mjs <url-base> <pasta-saida> [prefixo] [rotas]
//   rotas: lista separada por vírgula com os nomes abaixo (padrão: todas).
// Sai com código 1 se alguma rota tiver erro de console, erro de página, request
// falho, resposta HTTP >= 400 ou violação axe séria/crítica.
//
// Rotas protegidas (login com cadastro completo) rodam duas vezes:
//   - anônimo: só confere que a página leva a /entrar (sem captura);
//   - logado ("logado-<nome>-<tela>.png"): com uma SESSÃO DE TESTE que existe só
//     no Playwright. Nenhuma conta é criada no Auth: um token falso vai para o
//     localStorage, /auth/v1/user e o perfil (user_profiles) são respondidos aqui,
//     e as demais chamadas ao Supabase seguem com a chave pública (anônima), que
//     já lê as contagens. O perfil de teste aponta para um bairro real de SP.
import { chromium } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [base = 'http://localhost:5173', saida = 'docs/screens', prefixo = '', filtro = ''] = process.argv.slice(2)

// esperaMapa: rota com MapLibre (espera o canvas e o heatmap). 'desktop': o mapa só existe a partir de 1024 px.
// semTiles: rota sem MapLibre (home, 2026-12-04): qualquer request para api.maptiler.com é erro.
const TODAS = [
  { nome: 'home', caminho: '/', paginaInteira: true, semTiles: true },
  { nome: 'mapa', caminho: '/mapa', esperaMapa: true, protegida: true },
  { nome: 'ranking', caminho: '/ranking', protegida: true },
  { nome: 'ranking-bairros', caminho: '/ranking?nivel=bairro', protegida: true },
  { nome: 'panorama', caminho: '/ranking/panorama', protegida: true },
  { nome: 'times', caminho: '/times', protegida: true },
  { nome: 'time', caminho: '/times/palmeiras', esperaMapa: true, paginaInteira: true, protegida: true },
  // Sem times na URL, o Comparar parte dos 2 com mais torcedores; com o banco vazio, só os seletores.
  { nome: 'comparar', caminho: '/comparar', paginaInteira: true, protegida: true },
  { nome: 'comparar-fla-cor', caminho: '/comparar?a=flamengo&b=corinthians', esperaMapa: true, paginaInteira: true, protegida: true },
  { nome: 'comparar-fla-sao', caminho: '/comparar?a=flamengo&b=sao-paulo', esperaMapa: true, paginaInteira: true, protegida: true },
  { nome: 'comparar-fla-cor-lidera', caminho: '/comparar?a=flamengo&b=corinthians&modo=lidera', esperaMapa: true, paginaInteira: true, protegida: true },
  { nome: 'comparar-fla-sao-lidera', caminho: '/comparar?a=flamengo&b=sao-paulo&modo=lidera', esperaMapa: true, paginaInteira: true, protegida: true },
  { nome: 'perfil', caminho: '/perfil', esperaMapa: true, paginaInteira: true, protegida: true },
  { nome: 'entrar', caminho: '/entrar', esperaMapa: 'desktop', paginaInteira: true },
  { nome: 'cadastro', caminho: '/cadastro', esperaMapa: 'desktop', paginaInteira: true },
  { nome: 'privacidade', caminho: '/privacidade' },
  { nome: '404', caminho: '/rota-que-nao-existe' },
]
const nomes = filtro ? filtro.split(',').map((n) => n.trim()) : null
const ROTAS = nomes ? TODAS.filter((r) => nomes.includes(r.nome)) : TODAS
if (ROTAS.length === 0 && !nomes?.includes('cliques')) {
  console.error(`Nenhuma rota com esses nomes: ${filtro}. Opções: ${TODAS.map((r) => r.nome).join(', ')}`)
  process.exit(2)
}

// Mensagens do driver WebGL por software (SwiftShader) do Chromium headless: são do
// ambiente de teste, não do site, e não aparecem num navegador com GPU.
const RUIDO_AMBIENTE = /GL Driver Message|GPU stall due to ReadPixels/
// Na captura de página inteira o Chromium estica a janela e realoca o buffer dos
// canvas WebGL (o hero da home mede 100dvh). Os avisos "[.WebGL-…]" desse instante
// vêm do navegador, não de chamadas do site (conferido instrumentando o WebGL), e
// são ignorados só durante a captura.
const RUIDO_CAPTURA = /^\[\.WebGL-/

import { rodarCliques } from './cliques.mjs'
import { rodarHeroAnimado } from './heroAnimado.mjs'
import { medirContrasteHero } from './contrasteHero.mjs'
import { ligarSessaoDeTeste } from './sessaoTeste.mjs'

const TELAS = [
  { nome: '1440', viewport: { width: 1440, height: 900 }, mobile: false },
  { nome: '390', viewport: { width: 390, height: 844 }, mobile: true },
]

mkdirSync(saida, { recursive: true })
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const relatorio = []
let falhou = false

const PASSADAS = [
  { nome: 'anonimo', prefixo: '', logado: false },
  { nome: 'logado', prefixo: 'logado-', logado: true },
]

for (const passada of PASSADAS)
for (const tela of TELAS) {
  const contexto = await navegador.newContext({
    viewport: tela.viewport,
    deviceScaleFactor: 1,
    isMobile: tela.mobile,
    hasTouch: tela.mobile,
    locale: 'pt-BR',
    reducedMotion: 'reduce',
  })
  if (passada.logado) await ligarSessaoDeTeste(contexto)
  // Logado: só as rotas protegidas e a home (as telas de conta redirecionam quem já entrou).
  const rotasDaPassada = passada.logado ? ROTAS.filter((r) => r.protegida || r.nome === 'home') : ROTAS
  for (const rota of rotasDaPassada) {
    // Anônimo em rota protegida: só confere o redirecionamento para /entrar.
    if (!passada.logado && rota.protegida) {
      const pagina = await contexto.newPage()
      const erros = []
      pagina.on('pageerror', (e) => erros.push(`[pageerror] ${e.message}`))
      await pagina.goto(base + rota.caminho, { waitUntil: 'load', timeout: 45000 }).catch((e) => erros.push(`[goto] ${e.message}`))
      await pagina.waitForURL(/\/entrar/, { timeout: 15000 }).catch(() => erros.push('[acesso] não levou a /entrar'))
      await pagina
        .getByText('Entre com sua conta Gmail para ver o mapa completo.')
        .waitFor({ timeout: 15000 })
        .catch(() => erros.push('[acesso] aviso de login ausente em /entrar'))
      const urlFinal = pagina.url().replace(base, '')
      relatorio.push({ passada: passada.nome, rota: rota.caminho, tela: tela.nome, urlFinal, erros })
      if (erros.length) falhou = true
      await pagina.close()
      continue
    }
    const comMapa = rota.esperaMapa === true || (rota.esperaMapa === 'desktop' && !tela.mobile)
    const pagina = await contexto.newPage()
    const erros = []
    let capturando = false
    pagina.on('console', (m) => {
      if (capturando && RUIDO_CAPTURA.test(m.text())) return
      if ((m.type() === 'error' || m.type() === 'warning') && !RUIDO_AMBIENTE.test(m.text())) erros.push(`[console.${m.type()}] ${m.text()}`)
    })
    pagina.on('pageerror', (e) => erros.push(`[pageerror] ${e.message}`))
    if (rota.semTiles)
      pagina.on('request', (r) => {
        if (/api\.maptiler\.com/.test(r.url())) erros.push(`[maptiler] request proibido nesta página: ${r.url()}`)
      })
    pagina.on('requestfailed', (r) => {
      // Requisições canceladas pelo próprio MapLibre ao mover o mapa não são falhas.
      if (/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) return
      erros.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText ?? ''}`)
    })
    pagina.on('response', (r) => {
      if (r.status() >= 400) erros.push(`[http ${r.status()}] ${r.url()}`)
    })
    await pagina
      .goto(base + rota.caminho, { waitUntil: comMapa ? 'load' : 'networkidle', timeout: 45000 })
      .catch((e) => erros.push(`[goto] ${e.message}`))
    if (comMapa) {
      await pagina
        // Com o banco vazio (lançamento), o Comparar mostra o estado vazio no lugar do mapa: os dois valem.
        .waitForFunction(() => document.querySelector('.maplibregl-canvas, main .s-vazio') !== null, null, { timeout: 20000 })
        .catch(() => erros.push('[mapa] nem o canvas do MapLibre nem o estado vazio apareceram'))
      await pagina.waitForTimeout(5000)
    } else {
      await pagina.waitForLoadState('networkidle').catch(() => {})
      await pagina.waitForTimeout(800)
    }

    const axe = await new AxeBuilder({ page: pagina }).options({ preload: false }) // sem o fetch do CSS das fontes (bloqueado pela CSP)
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .exclude('.maplibregl-canvas')
      .analyze()
      .catch((e) => ({ violations: [], erro: e.message }))
    if (axe.erro) erros.push(`[axe] ${axe.erro}`)
    for (const v of axe.violations) {
      if (v.impact !== 'serious' && v.impact !== 'critical') continue
      const alvos = v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')
      erros.push(`[axe ${v.impact}] ${v.id}: ${v.help} → ${alvos}`)
    }

    const arquivo = join(saida, `${prefixo}${passada.prefixo}${rota.nome}-${tela.nome}.png`)
    capturando = true
    await pagina.screenshot({ path: arquivo, fullPage: !rota.esperaMapa || rota.paginaInteira === true })
    await pagina.waitForTimeout(400)
    capturando = false
    const urlFinal = pagina.url().replace(base, '')
    if (passada.logado && rota.protegida && urlFinal.split('?')[0] !== rota.caminho.split('?')[0]) erros.push(`[acesso] logado foi para ${urlFinal}`)
    relatorio.push({ passada: passada.nome, rota: rota.caminho, tela: tela.nome, urlFinal, erros })
    if (erros.length) falhou = true
    await pagina.close()
  }
  await contexto.close()
}
await navegador.close()

writeFileSync(join(saida, `${prefixo}relatorio.json`), JSON.stringify(relatorio, null, 2))
for (const r of relatorio) {
  console.log(`${r.erros.length ? 'ERRO' : 'ok  '} ${r.passada.padEnd(7)} ${r.tela} ${r.rota} -> ${r.urlFinal}`)
  for (const e of r.erros) console.log('     ' + e)
}

// Contraste do texto do hero sobre o mapa (o axe não mede texto sobre canvas): com a home no filtro.
if (!nomes || nomes.includes('home')) {
  if (!(await medirContrasteHero(base, saida))) falhou = true
  // Hero animado com dados interceptados (passeio pelas paradas, 390, movimento reduzido, zero MapTiler).
  const hero = await rodarHeroAnimado(base, saida)
  if (hero.some((h) => h.erros.length)) falhou = true
}

// Cliques reais (topo, menu do avatar, teclado, exclusão): sem filtro de rotas, ou com "cliques" no filtro.
if (!nomes || nomes.includes('cliques')) {
  const cliques = await rodarCliques(base, saida)
  if (cliques.some((c) => c.erros.length)) falhou = true
}
process.exit(falhou ? 1 : 0)
