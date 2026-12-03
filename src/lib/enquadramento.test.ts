import { describe, expect, it } from 'vitest'
import { enquadramentoDosDados } from './enquadramento'

describe('enquadramentoDosDados', () => {
  it('sem pontos → null', () => {
    expect(enquadramentoDosDados([])).toBeNull()
    expect(enquadramentoDosDados([{ lon: -46, lat: -23, total: 0 }])).toBeNull()
  })
  it('ponto isolado com poucos torcedores não alarga o quadro', () => {
    const pontos = [
      { lon: -46.6, lat: -23.5, total: 500 },
      { lon: -43.2, lat: -22.9, total: 500 },
      { lon: -60.0, lat: -3.1, total: 5 },
    ]
    const [[oeste, sul], [leste, norte]] = enquadramentoDosDados(pontos)!
    expect(oeste).toBeCloseTo(-46.6)
    expect(leste).toBeCloseTo(-43.2)
    expect(sul).toBeLessThan(-23.5) // 0,6° de altura viram 1,5° (lado mínimo)
    expect(norte).toBeGreaterThan(-23)
    expect(norte).toBeLessThan(-22)
  })
  it('uma cidade só: lado mínimo de 1,5°', () => {
    const [[oeste, sul], [leste, norte]] = enquadramentoDosDados([{ lon: -46.6, lat: -23.5, total: 10 }])!
    expect(leste - oeste).toBeCloseTo(1.5)
    expect(norte - sul).toBeCloseTo(1.5)
  })
})
