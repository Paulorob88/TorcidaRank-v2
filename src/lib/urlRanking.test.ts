import { describe, expect, it } from 'vitest'
import { escreverEstadoRanking, lerEstadoRanking } from './urlRanking'

describe('estado do ranking na URL', () => {
  it('padrão: cidades do Brasil', () => {
    expect(lerEstadoRanking(new URLSearchParams())).toEqual({ nivel: 'municipio', uf: null, cidade: null, time: null, sexo: null })
  })

  it('lê bairros de uma cidade', () => {
    expect(lerEstadoRanking(new URLSearchParams('nivel=bairro&uf=sp&cidade=3280&time=palmeiras&sexo=feminino'))).toEqual({
      nivel: 'bairro',
      uf: 'SP',
      cidade: 3280,
      time: 'palmeiras',
      sexo: 'feminino',
    })
  })

  it('descarta escopos que não cabem no nível', () => {
    expect(lerEstadoRanking(new URLSearchParams('nivel=estado&uf=SP&cidade=1'))).toMatchObject({ uf: null, cidade: null })
    expect(lerEstadoRanking(new URLSearchParams('nivel=municipio&uf=SP&cidade=1'))).toMatchObject({ uf: 'SP', cidade: null })
    expect(lerEstadoRanking(new URLSearchParams('nivel=bairro&cidade=1'))).toMatchObject({ uf: null, cidade: null })
  })

  it('ida e volta', () => {
    const e = lerEstadoRanking(new URLSearchParams('nivel=bairro&uf=RJ&cidade=10&sexo=masculino'))
    expect(lerEstadoRanking(escreverEstadoRanking(e))).toEqual(e)
  })
})
