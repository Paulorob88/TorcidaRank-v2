import { describe, expect, it } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import { ROTULO_PT, traduzirEstilo } from './estiloPt'

const base = (layers: StyleSpecification['layers']): StyleSpecification => ({ version: 8, sources: {}, layers })

describe('traduzirEstilo', () => {
  it('troca text-field de nome por name:pt com fallback', () => {
    const estilo = traduzirEstilo(
      base([{ id: 'pais', type: 'symbol', source: 's', layout: { 'text-field': '{name:en}' } }]),
    )
    expect(estilo.layers[0].type === 'symbol' && estilo.layers[0].layout?.['text-field']).toEqual(ROTULO_PT)
  })

  it('não mexe em número de rodovia, casas nem em camadas que não são símbolo', () => {
    const layers: StyleSpecification['layers'] = [
      { id: 'escudo', type: 'symbol', source: 's', layout: { 'text-field': '{ref}' } },
      { id: 'casa', type: 'symbol', source: 's', layout: { 'text-field': ['get', 'housenumber'] } },
      { id: 'fundo', type: 'background', paint: { 'background-color': '#000' } },
    ]
    expect(traduzirEstilo(base(layers)).layers).toEqual(layers)
  })
})
