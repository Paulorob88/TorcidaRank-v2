import { describe, expect, it } from 'vitest'
import { larguraBarra, linhasQueCabem, ordenarRanking, tomDaPosicao } from './rankingBarras'

const itens = [
  { id: 1, nome: 'Vasco', total: 3 },
  { id: 2, nome: 'Palmeiras', total: 10 },
  { id: 3, nome: 'Ávai', total: 3 },
  { id: 4, nome: 'Bahia', total: 0 },
  { id: 5, nome: 'Grêmio', total: 7 },
]

describe('ordenarRanking', () => {
  it('maior total primeiro, empate pelo nome em pt-BR, sem quem tem zero', () => {
    expect(ordenarRanking(itens).map((i) => i.nome)).toEqual(['Palmeiras', 'Grêmio', 'Ávai', 'Vasco'])
  })
  it('respeita o limite e não altera a lista original', () => {
    const copia = [...itens]
    expect(ordenarRanking(itens, 2).map((i) => i.id)).toEqual([2, 5])
    expect(itens).toEqual(copia)
  })
  it('lista vazia quando ninguém tem torcida', () => {
    expect(ordenarRanking([{ id: 1, nome: 'X', total: 0 }])).toEqual([])
  })
})

describe('larguraBarra', () => {
  it('escala linear a partir de zero, relativa ao 1º', () => {
    expect(larguraBarra(10, 10)).toBe(100)
    expect(larguraBarra(5, 10)).toBe(50)
    expect(larguraBarra(1, 4)).toBe(25)
    expect(larguraBarra(0, 10)).toBe(0)
  })
  it('protege contra máximo zero ou valores inválidos', () => {
    expect(larguraBarra(3, 0)).toBe(0)
    expect(larguraBarra(Number.NaN, 10)).toBe(0)
    expect(larguraBarra(20, 10)).toBe(100)
  })
})

describe('tomDaPosicao', () => {
  it('pódio em gold, o resto em cyan', () => {
    expect([1, 2, 3, 4, 10].map(tomDaPosicao)).toEqual(['gold', 'gold', 'gold', 'ciano', 'ciano'])
  })
})

describe('linhasQueCabem', () => {
  it('divide a altura em linhas de 30 px', () => {
    expect(linhasQueCabem(450)).toBe(15)
    expect(linhasQueCabem(479)).toBe(15)
  })
  it('nunca menos de 10 nem mais de 20', () => {
    expect(linhasQueCabem(120)).toBe(10)
    expect(linhasQueCabem(0)).toBe(10)
    expect(linhasQueCabem(2000)).toBe(20)
    expect(linhasQueCabem(Number.NaN)).toBe(10)
  })
})
