import { describe, expect, it } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import { focarNoBrasil, mascaraMundoMenosBrasil } from './focoBrasil'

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
