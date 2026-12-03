// QA das páginas (docs/ux-site.md §10): screenshots em 1440x900 e 390x844, erros de
// console/rede e verificação de acessibilidade com axe-core.
//
// Uso: node scripts/qa/capturar.mjs <url-base> <pasta-saida> [prefixo] [rotas]
//   rotas: lista separada por vírgula com os nomes abaixo (padrão: todas).
// Sai com código 1 se alguma rota tiver erro de console, erro de página, request
// falho, resposta HTTP >= 400 ou violação axe séria/crítica.
import { chromium } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [base = 'http://localhost:5173', saida = 'docs/screens', prefixo = '', filtro = ''] = process.argv.slice(2)

// esperaMapa: rota com MapLibre (espera o canvas e o heatmap). 'desktop': o mapa só existe a partir de 1024 px.
const TODAS = [
  { nome: 'home', caminho: '/', esperaMapa: true, paginaInteira: true },
  { nome: 'mapa', caminho: '/mapa', esperaMapa: true },
  { nome: 'ranking', caminho: '/ranking' },
  { nome: 'ranking-bairros', caminho: '/ranking?nivel=bairro' },
  { nome: 'panorama', caminho: '/ranking/panorama' },
  { nome: 'times', caminho: '/times' },
  { nome: 'time', caminho: '/times/palmeiras', esperaMapa: true, paginaInteira: true },
  { nome: 'comparar', caminho: '/comparar', esperaMapa: true, paginaInteira: true },
  { nome: 'entrar', caminho: '/entrar', esperaMapa: 'desktop', paginaInteira: true },
  { nome: 'cadastro', caminho: '/cadastro', esperaMapa: 'desktop', paginaInteira: true },
  { nome: 'recuperar-senha', caminho: '/recuperar-senha', esperaMapa: 'desktop', paginaInteira: true },
  { nome: 'privacidade', caminho: '/privacidade' },
  { nome: '404', caminho: '/rota-que-nao-existe' },
]
const nomes = filtro ? filtro.split(',').map((n) => n.trim()) : null
const ROTAS = nomes ? TODAS.filter((r) => nomes.includes(r.nome)) : TODAS
if (ROTAS.length === 0) {
  console.error(`Nenhuma rota com esses nomes: ${filtro}. Opções: ${TODAS.map((r) => r.nome).join(', ')}`)
  process.exit(2)
}

// Mensagens do driver WebGL por software (SwiftShader) do Chromium headless: são do
// ambiente de teste, não do site, e não aparecem num navegador com GPU.
const RUIDO_AMBIENTE = /GL Driver Message|GPU stall due to ReadPixels/

const TELAS = [
  { nome: '1440', viewport: { width: 1440, height: 900 }, mobile: false },
  { nome: '390', viewport: { width: 390, height: 844 }, mobile: true },
]

mkdirSync(saida, { recursive: true })
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const relatorio = []
let falhou = false

for (const tela of TELAS) {
  const contexto = await navegador.newContext({
    viewport: tela.viewport,
    deviceScaleFactor: 1,
    isMobile: tela.mobile,
    hasTouch: tela.mobile,
    locale: 'pt-BR',
    reducedMotion: 'reduce',
  })
  for (const rota of ROTAS) {
    const comMapa = rota.esperaMapa === true || (rota.esperaMapa === 'desktop' && !tela.mobile)
    const pagina = await contexto.newPage()
    const erros = []
    pagina.on('console', (m) => {
      if ((m.type() === 'error' || m.type() === 'warning') && !RUIDO_AMBIENTE.test(m.text())) erros.push(`[console.${m.type()}] ${m.text()}`)
    })
    pagina.on('pageerror', (e) => erros.push(`[pageerror] ${e.message}`))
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
        .waitForFunction(() => document.querySelector('.maplibregl-canvas') !== null, null, { timeout: 20000 })
        .catch(() => erros.push('[mapa] canvas do MapLibre não apareceu'))
      await pagina.waitForTimeout(5000)
    } else {
      await pagina.waitForLoadState('networkidle').catch(() => {})
      await pagina.waitForTimeout(800)
    }

    const axe = await new AxeBuilder({ page: pagina })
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

    const arquivo = join(saida, `${prefixo}${rota.nome}-${tela.nome}.png`)
    await pagina.screenshot({ path: arquivo, fullPage: !rota.esperaMapa || rota.paginaInteira === true })
    const urlFinal = pagina.url().replace(base, '')
    relatorio.push({ rota: rota.caminho, tela: tela.nome, urlFinal, erros })
    if (erros.length) falhou = true
    await pagina.close()
  }
  await contexto.close()
}
await navegador.close()

writeFileSync(join(saida, `${prefixo}relatorio.json`), JSON.stringify(relatorio, null, 2))
for (const r of relatorio) {
  console.log(`${r.erros.length ? 'ERRO' : 'ok  '} ${r.tela} ${r.rota} -> ${r.urlFinal}`)
  for (const e of r.erros) console.log('     ' + e)
}
process.exit(falhou ? 1 : 0)
