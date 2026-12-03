import { beforeEach, describe, expect, it } from 'vitest'
import { guardarVolta, lerVolta, limparVolta } from './rotas'

describe('volta depois do login', () => {
  beforeEach(() => {
    const dados = new Map<string, string>()
    globalThis.sessionStorage = {
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, v),
      removeItem: (k: string) => void dados.delete(k),
    } as Storage
  })

  it('guarda e devolve o caminho interno com a busca', () => {
    guardarVolta('/mapa?z=9.00&c=-46.6,-23.5')
    expect(lerVolta()).toBe('/mapa?z=9.00&c=-46.6,-23.5')
  })

  it('recusa caminho externo', () => {
    guardarVolta('//exemplo.invalid/x')
    expect(lerVolta()).toBeNull()
    guardarVolta('https://exemplo.invalid')
    expect(lerVolta()).toBeNull()
  })

  it('limpa depois de usar', () => {
    guardarVolta('/ranking')
    limparVolta()
    expect(lerVolta()).toBeNull()
  })
})
