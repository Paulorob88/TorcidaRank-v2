import { describe, expect, it } from 'vitest'
import { contraste, corDaSigla, lerHex } from './contraste'

describe('contraste', () => {
  it('preto × branco = 21:1 e cor igual = 1:1', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21)
    expect(contraste('#123456', '#123456')).toBeCloseTo(1)
  })

  it('lê hex curto e rejeita inválido', () => {
    expect(lerHex('#fff')).toEqual([255, 255, 255])
    expect(lerHex('azul')).toBeNull()
  })
})

describe('corDaSigla', () => {
  it('mantém a secundária quando contrasta o bastante (Palmeiras)', () => {
    expect(corDaSigla('#006437', '#FFFFFF')).toBe('#FFFFFF')
  })

  it('troca quando a secundária some no fundo', () => {
    // amarelo sobre amarelo claro → azul-noite
    expect(corDaSigla('#FFE500', '#FFF200')).toBe('#061521')
    // verde sobre verde escuro → branco
    expect(corDaSigla('#0B3D0B', '#1E6B1E')).toBe('#FFFFFF')
  })

  it('secundária inválida cai no melhor contraste', () => {
    expect(corDaSigla('#000000', '')).toBe('#FFFFFF')
  })
})
