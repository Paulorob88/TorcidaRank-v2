import { describe, expect, it } from 'vitest'
import { calcularPeso, PISO_SATURACAO } from './heatmapPeso'

describe('calcularPeso', () => {
  it('usa o piso de saturação quando o máximo visível é pequeno', () => {
    // 1 torcedor isolado não pode virar calor máximo
    expect(calcularPeso(1, 1)).toBeCloseTo(1 / PISO_SATURACAO)
    expect(calcularPeso(50, 50)).toBeCloseTo(0.5)
  })

  it('normaliza pelo máximo visível quando ele passa do piso', () => {
    expect(calcularPeso(500, 1000)).toBeCloseTo(0.5)
    expect(calcularPeso(1000, 1000)).toBe(1)
  })

  it('limita o peso entre 0 e 1', () => {
    expect(calcularPeso(300, 100)).toBe(1)
    expect(calcularPeso(0, 1000)).toBe(0)
    expect(calcularPeso(-5, 1000)).toBe(0)
  })

  it('trata total inválido como zero', () => {
    expect(calcularPeso(Number.NaN, 1000)).toBe(0)
  })

  it('funciona com máximo visível zero', () => {
    expect(calcularPeso(10, 0)).toBeCloseTo(0.1)
  })
})
