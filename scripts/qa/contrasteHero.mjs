// Contraste do texto do hero sobre o mapa (o axe não avalia texto sobre canvas):
// esconde os textos, captura o fundo atrás de cada um e compara a cor do texto
// com o pixel de fundo mais desfavorável. AA: 4,5:1 (texto normal) ou 3:1 (grande).
// Chamado pelo qa:telas; isolado: node scripts/qa/contrasteHero.mjs <url-base> <pasta-saida>
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ALVOS = '.home-hero__ao-vivo, .home-hero__titulo, .home-hero__apoio, .home-hero__micro, .home-hero__explorar'
export async function medirContrasteHero(base, saida) {
mkdirSync(saida, { recursive: true })
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const relatorio = []
for (const [w, h] of [[1440, 900], [1280, 800], [1920, 1080]]) {
  const pg = await navegador.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
  await pg.goto(base + '/', { waitUntil: 'networkidle' })
  await pg.waitForSelector('.home-hero .maplibregl-canvas')
  await pg.waitForTimeout(3500)
  await pg.screenshot({ path: join(saida, `hero-${w}x${h}.png`) })
  const textos = await pg.evaluate((sel) => [...document.querySelectorAll(sel)].flatMap((el) => {
    // Cada nó de texto com a cor do seu pai (o título tem a linha branca e a gold); ícones ficam de fora.
    const nos = []
    const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (andar.nextNode()) if (andar.currentNode.textContent.trim() && !andar.currentNode.parentElement.closest('.icone')) nos.push(andar.currentNode)
    return nos.map((no) => {
      const f = no.parentElement
      const r = document.createRange(); r.selectNodeContents(no)
      const b = r.getBoundingClientRect(); const cs = getComputedStyle(f)
      const tam = parseFloat(cs.fontSize); const peso = parseInt(cs.fontWeight, 10)
      return { texto: f.textContent.trim().slice(0, 30), cor: cs.color, grande: tam >= 24 || (tam >= 18.66 && peso >= 700), x: b.x, y: b.y, w: b.width, h: b.height }
    })
  }), ALVOS)
  await pg.addStyleTag({ content: `${ALVOS} { visibility: hidden !important } .home-hero__acao { visibility: hidden !important }` })
  await pg.waitForTimeout(300)
  const fundo = await pg.screenshot()
  const resultado = await pg.evaluate(async ({ src, textos }) => {
    const img = new Image(); img.src = src; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const lum = ([r, gg, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b) }
    return textos.map((t) => {
      const d = g.getImageData(Math.max(0, Math.floor(t.x)), Math.max(0, Math.floor(t.y)), Math.max(1, Math.ceil(t.w)), Math.max(1, Math.ceil(t.h))).data
      const cor = t.cor.match(/\d+(\.\d+)?/g).map(Number)
      const lt = lum(cor)
      let pior = Infinity
      for (let i = 0; i < d.length; i += 4) {
        const lf = lum([d[i], d[i + 1], d[i + 2]])
        const cr = (Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05)
        if (cr < pior) pior = cr
      }
      const minimo = t.grande ? 3 : 4.5
      return { texto: t.texto, contraste: Math.round(pior * 100) / 100, minimo, ok: pior >= minimo }
    })
  }, { src: 'data:image/png;base64,' + fundo.toString('base64'), textos })
  for (const r of resultado) console.log(`${r.ok ? 'ok  ' : 'FALHA'} ${w}x${h} ${r.contraste}:1 (mín. ${r.minimo}) "${r.texto}"`)
  relatorio.push({ tela: `${w}x${h}`, resultado })
  await pg.close()
}
await navegador.close()
writeFileSync(join(saida, 'contraste-hero.json'), JSON.stringify(relatorio, null, 2))
return relatorio.every((r) => r.resultado.every((x) => x.ok))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base = 'http://localhost:5173', saida = 'docs/screens/hero-85'] = process.argv.slice(2)
  process.exit((await medirContrasteHero(base, saida)) ? 0 : 1)
}
