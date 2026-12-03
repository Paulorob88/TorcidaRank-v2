import { describe, expect, it } from 'vitest'
import { escreverEstadoMapa, lerEstadoMapa } from './urlMapa'

describe('estado do mapa na URL', () => {
  it('lê todos os parâmetros válidos', () => {
    const e = lerEstadoMapa(new URLSearchParams('time=palmeiras&uf=sp&sexo=feminino&z=6.2&c=-46.6,-23.5&sel=municipio:3280'))
    expect(e).toEqual({
      time: 'palmeiras',
      uf: 'SP',
      sexo: 'feminino',
      zoom: 6.2,
      centro: [-46.6, -23.5],
      selecao: { nivel: 'municipio', id: 3280 },
    })
  })

  it('ignora valores inválidos', () => {
    const e = lerEstadoMapa(new URLSearchParams('uf=SPX&sexo=x&z=99&c=500,1&sel=planeta:1'))
    expect(e).toEqual({ time: null, uf: null, sexo: null, zoom: null, centro: null, selecao: null })
  })

  it('ida e volta preserva o estado', () => {
    const original = lerEstadoMapa(new URLSearchParams('time=gremio&z=9.5&c=-51.2300,-30.0300&sel=bairro:156982'))
    expect(lerEstadoMapa(escreverEstadoMapa(original))).toEqual(original)
  })

  it('omite parâmetros vazios', () => {
    expect(escreverEstadoMapa({ time: null, uf: null, sexo: null, zoom: null, centro: null, selecao: null }).toString()).toBe('')
  })
})
