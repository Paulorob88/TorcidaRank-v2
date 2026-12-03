import { describe, expect, it } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import { focarNoBrasil, mascaraMundoMenosBrasil, paddingHeroBrasil, proporcaoBrasil } from './focoBrasil'

function area(anel: number[][]): number {
  let s = 0
  for (let i = 0; i < anel.length - 1; i++) s += anel[i][0] * anel[i + 1][1] - anel[i + 1][0] * anel[i][1]
  return s / 2
}

describe('mascaraMundoMenosBrasil', () => {
  it('mundo anti-horário com o Brasil como furo horário', () => {
    const [mundo, furo] = mascaraMundoMenosBrasil().features[0].geometry.coordinates
    expect(area(mundo)).toBeGreaterThan(0)
    expect(area(furo)).toBeLessThan(0)
  })
})

describe('focarNoBrasil', () => {
  const estilo = {
    version: 8,
    sources: {},
    layers: [
      { id: 'Country labels', type: 'symbol', source: 'maptiler', 'source-layer': 'place', filter: ['all', ['==', 'class', 'country'], ['has', 'iso_a2']] },
      { id: 'Place labels', type: 'symbol', source: 'maptiler', 'source-layer': 'place', filter: ['!in', 'class', 'continent', 'country'] },
    ],
  } as unknown as StyleSpecification

  it('restringe o rótulo de país ao Brasil e mantém os demais', () => {
    const r = focarNoBrasil(estilo)
    expect(JSON.stringify(r.layers[0].type === 'symbol' && r.layers[0].filter)).toContain('"BR"')
    expect(r.layers[1]).toBe(estilo.layers[1])
  })

  it('a máscara é a última camada do mapa base', () => {
    const r = focarNoBrasil(estilo)
    expect(r.layers.at(-1)?.id).toBe('mascara-brasil')
    expect(r.sources['mascara-brasil']).toBeDefined()
  })
})

describe('paddingHeroBrasil (Brasil com 85% da altura do hero)', () => {
  const base = { largura: 1440, altura: 900, direita: 400, topo: 64, fracao: 0.85, folga: 24 }
  it('a área livre tem a altura e a largura do país na altura pedida', () => {
    const p = paddingHeroBrasil(base)
    const alvo = 900 * 0.85
    expect(900 - p.top - p.bottom).toBeCloseTo(alvo + 48, 0)
    expect(1440 - p.left - p.right).toBeCloseTo(alvo * proporcaoBrasil() + 48, 0)
    expect(p.right).toBe(400)
  })
  it('a proporção do Brasil na Mercator é quase quadrada', () => {
    expect(proporcaoBrasil()).toBeGreaterThan(0.9)
    expect(proporcaoBrasil()).toBeLessThan(1)
  })
  it('nunca devolve padding negativo', () => {
    const p = paddingHeroBrasil({ ...base, largura: 900, altura: 1200 })
    expect(p.left).toBe(0)
    expect(p.bottom).toBeGreaterThanOrEqual(0)
  })
})
