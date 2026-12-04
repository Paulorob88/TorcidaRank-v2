// QA do hero animado da home (2026-12-04): mapa próprio em SVG + canvas, sem tiles.
//
// Uso: node scripts/qa/heroAnimado.mjs <url-base> <pasta-saida>
//
// O banco de produção está vazio; as capturas usam contagens INTERCEPTADAS aqui no
// Playwright (nada é escrito no banco): o POST /rest/v1/rpc/stats_contagem é
// respondido com o placar fictício abaixo; as coordenadas das cidades e os
// catálogos vêm do Supabase de verdade (dados públicos).
//
// Falha (código 1) se: houver QUALQUER request para api.maptiler.com, erro de
// console/página, violação axe séria/crítica, o calor não aparecer, ou o clique
// no mapa não levar a /entrar.
import { chromium } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Placar fictício só para a captura: [municipios_ibge.id, torcedores]. */
const CIDADES = [
  [3280, 4200], [2930, 610], [2826, 820], [3252, 380], [3105, 290], [3262, 340], [3205, 260], [3299, 210], [3260, 300], [3275, 230], [2785, 90], [3182, 60],
  [2693, 3600], [2673, 520], [2650, 410], [2675, 380], [2698, 450], [2642, 120], [2680, 90], [2717, 80],
  [1760, 1500], [1899, 240], [2518, 260], [2114, 180], [1766, 150], [2194, 70], [2051, 60],
  [5400, 1000], [5385, 140], [5440, 90], [508, 60], [5445, 80],
  [4382, 1000], [4152, 210], [4367, 120], [4136, 160], [4421, 90], [4361, 60],
  [1613, 420], [1047, 380], [3456, 360], [10021, 300], [9869, 220], [112, 160], [170, 150], [3849, 120], [2625, 110], [5086, 90],
  [614, 80], [788, 70], [1147, 60], [9671, 50], [9573, 50], [5333, 40], [1205, 30], [444, 12], [17, 10], [67, 8], [304, 7], [139, 6],
]
/** Times: [times.id, fração do total]. */
const TIMES = [[5, 0.24], [9, 0.19], [2, 0.11], [6, 0.1], [11, 0.07], [7, 0.06], [15, 0.06], [13, 0.05], [4, 0.05], [3, 0.03], [19, 0.02], [14, 0.02]]
const TOTAL = CIDADES.reduce((s, [, n]) => s + n, 0)

/** Resposta do stats_contagem para cada agrupamento pedido pela home. */
function responderContagem(corpo) {
  const agrupar = corpo?.p_agrupar ?? []
  const timeId = corpo?.p_time_id ?? null
  const fracao = timeId === null ? 1 : (TIMES.find(([id]) => id === timeId)?.[1] ?? 0)
  if (agrupar.length === 1 && agrupar[0] === 'municipio_ibge_id')
    return CIDADES.map(([id, n], i) => ({ municipio_ibge_id: id, total: Math.round(n * fracao * (timeId === null ? 1 : 0.6 + ((i * 7 + timeId) % 9) / 10)) })).filter((l) => l.total >= 5)
  if (agrupar.length === 1 && agrupar[0] === 'time_id') return TIMES.map(([id, f]) => ({ time_id: id, total: Math.round(TOTAL * f) }))
  return []
}

async function interceptar(contexto) {
  await contexto.route(/\/rest\/v1\/rpc\/stats_contagem/, async (rota) => {
    let corpo = null
    try {
      corpo = rota.request().postDataJSON()
    } catch {
      corpo = null
    }
    await rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(responderContagem(corpo)) })
  })
}

function vigiar(pagina, erros) {
  pagina.on('request', (r) => {
    if (/api\.maptiler\.com/.test(r.url())) erros.push(`[maptiler] request proibido no hero: ${r.url()}`)
  })
  pagina.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') erros.push(`[console.${m.type()}] ${m.text()}`)
  })
  pagina.on('pageerror', (e) => erros.push(`[pageerror] ${e.message}`))
}

async function esperarCalor(pagina, erros) {
  await pagina
    .waitForFunction(() => Number(document.querySelector('.hero-mapa')?.getAttribute('data-pontos') ?? 0) > 0, null, { timeout: 20000 })
    .catch(() => erros.push('[hero] o calor não apareceu (data-pontos = 0)'))
}

/** Paradas do roteiro (projecaoBrasil.ts), na ordem: a captura espera o hero marcar cada uma (data-parada). */
const CAPTURAS = ['BR', 'SP', 'RJ', 'MG', 'CE', 'RS']

export async function rodarHeroAnimado(base, saida) {
  mkdirSync(saida, { recursive: true })
  const navegador = await chromium.launch()
  const resultados = []

  // 1440: o passeio inteiro, com o calor interceptado.
  {
    const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'pt-BR', reducedMotion: 'no-preference' })
    await interceptar(contexto)
    const pagina = await contexto.newPage()
    const erros = []
    vigiar(pagina, erros)
    await pagina.goto(base + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => erros.push(`[goto] ${e.message}`))
    await esperarCalor(pagina, erros)
    const hero = pagina.locator('.home-hero')
    for (const uf of CAPTURAS) {
      const chegou = await pagina
        .waitForFunction((alvo) => document.querySelector('.hero-mapa')?.getAttribute('data-parada') === alvo, uf, { timeout: 45000 })
        .then(() => true, () => false)
      if (!chegou) {
        erros.push(`[hero] a câmera não parou em ${uf}`)
        continue
      }
      await pagina.waitForTimeout(600)
      await hero.screenshot({ path: join(saida, `hero-${uf.toLowerCase()}-1440.png`) })
    }
    const axe = await new AxeBuilder({ page: pagina }).options({ preload: false }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    for (const v of axe.violations) if (v.impact === 'serious' || v.impact === 'critical') erros.push(`[axe ${v.impact}] ${v.id}: ${v.help}`)
    // Clique no vão entre o texto e o painel: visitante vai para /entrar.
    await pagina.mouse.click(860, 520)
    await pagina.waitForURL(/\/entrar/, { timeout: 10000 }).catch(() => erros.push(`[hero] clique no mapa foi para ${pagina.url()}`))
    resultados.push({ caso: 'hero 1440 (passeio + clique)', erros })
    await contexto.close()
  }

  // 390 com calor, e 1440 com movimento reduzido (Brasil parado).
  for (const caso of [
    { nome: 'hero-390', viewport: { width: 390, height: 844 }, mobile: true, reducedMotion: 'no-preference' },
    { nome: 'hero-reduzido-1440', viewport: { width: 1440, height: 900 }, mobile: false, reducedMotion: 'reduce' },
  ]) {
    const contexto = await navegador.newContext({ viewport: caso.viewport, deviceScaleFactor: 1, isMobile: caso.mobile, hasTouch: caso.mobile, locale: 'pt-BR', reducedMotion: caso.reducedMotion })
    await interceptar(contexto)
    const pagina = await contexto.newPage()
    const erros = []
    vigiar(pagina, erros)
    await pagina.goto(base + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => erros.push(`[goto] ${e.message}`))
    await esperarCalor(pagina, erros)
    await pagina.waitForTimeout(2000)
    await pagina.screenshot({ path: join(saida, `${caso.nome}.png`), fullPage: caso.mobile })
    resultados.push({ caso: caso.nome, erros })
    await contexto.close()
  }

  await navegador.close()
  for (const r of resultados) {
    console.log(`${r.erros.length ? 'ERRO' : 'ok  '} ${r.caso}`)
    for (const e of r.erros) console.log('     ' + e)
  }
  return resultados
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [base = 'http://localhost:5173', saida = 'docs/screens'] = process.argv.slice(2)
  const r = await rodarHeroAnimado(base, saida)
  process.exit(r.some((x) => x.erros.length) ? 1 : 0)
}
