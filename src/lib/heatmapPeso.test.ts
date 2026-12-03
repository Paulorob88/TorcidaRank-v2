import { describe, expect, it } from 'vitest'
import { calcularPeso, denominador, fatorIntensidade, PISO_K, REFORCO_MAXIMO, escalaConjunta } from './heatmapPeso'

describe('calcularPeso (escala log adaptativa, ux-site §8)', () => {
  it('é monotônico no total', () => {
    const escala = { maxVisivel: 50_000, p90: 30_000 }
    let anterior = 0
    for (const total of [1, 2, 5, 10, 100, 1_000, 10_000, 50_000]) {
      const peso = calcularPeso(total, escala)
      expect(peso).toBeGreaterThan(anterior)
      anterior = peso
    }
  })

  it('1 torcedor isolado fica abaixo de 0,5 por causa do piso K', () => {
    expect(calcularPeso(1, { maxVisivel: 1, p90: 1 })).toBeLessThan(0.5)
    expect(calcularPeso(1, { maxVisivel: 1, p90: 1 })).toBeCloseTo(Math.log(2) / Math.log(1 + PISO_K))
  })

  it('poucos dados ficam visíveis: 3 de 3 passa de 0,7', () => {
    expect(calcularPeso(3, { maxVisivel: 3, p90: 3 })).toBeGreaterThan(0.7)
  })

  it('o máximo do recorte vale 1', () => {
    expect(calcularPeso(50_000, { maxVisivel: 50_000, p90: 40_000 })).toBe(1)
    expect(calcularPeso(5, { maxVisivel: 5, p90: 5 })).toBe(1)
  })

  it('outlier acima de 2 × p90 não comprime o resto', () => {
    // Sem o teto por p90, a capital com 1 milhão deixaria 1.000 torcedores com peso ~0,5.
    const comTeto = calcularPeso(1_000, { maxVisivel: 1_000_000, p90: 1_000 })
    const semOutlier = calcularPeso(1_000, { maxVisivel: 2_000, p90: 1_000 })
    expect(comTeto).toBeCloseTo(semOutlier)
    expect(comTeto).toBeGreaterThan(0.9)
    expect(calcularPeso(1_000_000, { maxVisivel: 1_000_000, p90: 1_000 })).toBe(1)
  })

  it('base de 50 mil pontos sem NaN e dentro de 0..1', () => {
    const totais = Array.from({ length: 50_000 }, (_, i) => (i * 7919) % 100_000)
    const escala = { maxVisivel: 99_999, p90: 90_000 }
    for (const t of totais) {
      const peso = calcularPeso(t, escala)
      expect(Number.isNaN(peso)).toBe(false)
      expect(peso).toBeGreaterThanOrEqual(0)
      expect(peso).toBeLessThanOrEqual(1)
    }
  })

  it('trata entradas inválidas como zero', () => {
    expect(calcularPeso(0, { maxVisivel: 10, p90: 5 })).toBe(0)
    expect(calcularPeso(-3, { maxVisivel: 10, p90: 5 })).toBe(0)
    expect(calcularPeso(Number.NaN, { maxVisivel: 10, p90: 5 })).toBe(0)
    expect(calcularPeso(2, { maxVisivel: Number.NaN, p90: Number.NaN })).toBeGreaterThan(0)
  })
})

describe('denominador', () => {
  it('nunca fica abaixo do piso K', () => {
    expect(denominador({ maxVisivel: 0, p90: 0 })).toBe(PISO_K)
    expect(denominador({ maxVisivel: 3, p90: 3 })).toBe(PISO_K)
  })

  it('usa 2 × p90 quando ele é menor que o máximo', () => {
    expect(denominador({ maxVisivel: 1_000_000, p90: 1_000 })).toBe(2_000)
    expect(denominador({ maxVisivel: 800, p90: 1_000 })).toBe(800)
  })
})

describe('fatorIntensidade', () => {
  it('reforça com poucos pontos e volta a 1 com a base grande', () => {
    expect(fatorIntensidade(3)).toBe(REFORCO_MAXIMO)
    expect(fatorIntensidade(1_000)).toBe(1)
    expect(fatorIntensidade(50_000)).toBe(1)
  })
  it('nunca cresce quando o número de pontos aumenta', () => {
    let anterior = Infinity
    for (const n of [0, 1, 5, 10, 20, 50, 100, 300, 999, 1_000, 10_000]) {
      const f = fatorIntensidade(n)
      expect(f).toBeLessThanOrEqual(anterior)
      expect(f).toBeGreaterThanOrEqual(1)
      anterior = f
    }
  })
})

describe('escalaConjunta (Time × Time)', () => {
  it('usa o maior valor visível e o maior p90 entre os dois', () => {
    expect(escalaConjunta({ maxVisivel: 1797, p90: 400 }, { maxVisivel: 89, p90: 30 })).toEqual({ maxVisivel: 1797, p90: 400 })
  })
  it('o mesmo total tem o mesmo peso dos dois lados (nenhum time ganha vantagem visual)', () => {
    const a = { maxVisivel: 1605, p90: 300 }
    const b = { maxVisivel: 89, p90: 20 }
    const comum = escalaConjunta(a, b)
    expect(calcularPeso(89, comum)).toBe(calcularPeso(89, escalaConjunta(b, a)))
    // Pesando cada um pela própria escala, 89 viraria brasa máxima só do lado B.
    expect(calcularPeso(89, b)).toBe(1)
    expect(calcularPeso(89, comum)).toBeLessThan(1)
  })
  it('ignora valores inválidos', () => {
    expect(escalaConjunta({ maxVisivel: Number.NaN, p90: -1 }, { maxVisivel: 10, p90: 4 })).toEqual({ maxVisivel: 10, p90: 4 })
  })
})
