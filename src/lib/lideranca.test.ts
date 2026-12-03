import { describe, expect, it } from 'vitest'
import { areasLideradas, calcularLideranca, mostraPercentual, rotuloTorcedores } from './lideranca'

describe('calcularLideranca', () => {
  it('vazio sem torcedores', () => {
    expect(calcularLideranca([])).toEqual({ tipo: 'vazio' })
    expect(calcularLideranca([{ timeId: 1, total: 0 }])).toEqual({ tipo: 'vazio' })
  })

  it('líder com a fração do total', () => {
    expect(calcularLideranca([{ timeId: 2, total: 2 }, { timeId: 15, total: 1 }])).toEqual({
      tipo: 'lider',
      timeId: 2,
      total: 2,
      fracao: 2 / 3,
    })
  })

  it('empate quando os primeiros têm o mesmo total', () => {
    expect(calcularLideranca([{ timeId: 9, total: 3 }, { timeId: 4, total: 3 }, { timeId: 1, total: 1 }])).toEqual({
      tipo: 'empate',
      timeIds: [4, 9],
      total: 3,
    })
  })
})

describe('mostraPercentual', () => {
  it('só a partir de 5 torcedores no território', () => {
    expect(mostraPercentual(4)).toBe(false)
    expect(mostraPercentual(5)).toBe(true)
  })
})

describe('rotuloTorcedores', () => {
  it('singular e plural com milhar', () => {
    expect(rotuloTorcedores(1)).toBe('1 torcedor')
    expect(rotuloTorcedores(1234)).toBe('1.234 torcedores')
  })
})

describe('areasLideradas', () => {
  it('conta só onde o time é o nº 1 sozinho', () => {
    const linhas = [
      { areaId: 1, timeId: 2, total: 2 },
      { areaId: 1, timeId: 15, total: 1 },
      { areaId: 2, timeId: 2, total: 1 },
      { areaId: 3, timeId: 2, total: 1 },
      { areaId: 3, timeId: 15, total: 1 },
      { areaId: 4, timeId: 15, total: 5 },
    ]
    expect(areasLideradas(linhas, 2)).toEqual([1, 2])
    expect(areasLideradas(linhas, 15)).toEqual([4])
  })
})
