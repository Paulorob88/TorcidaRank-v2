import { describe, expect, it } from 'vitest'
import { cruzarDuelo, diferencaRelativa, disputasApertadas } from './duelo'

describe('cruzarDuelo', () => {
  it('soma totais e conta cidades lideradas por lado', () => {
    const r = cruzarDuelo(
      [{ areaId: 1, total: 2 }, { areaId: 2, total: 1 }, { areaId: 4, total: 3 }],
      [{ areaId: 1, total: 1 }, { areaId: 3, total: 5 }, { areaId: 4, total: 3 }],
    )
    expect(r.totalA).toBe(6)
    expect(r.totalB).toBe(9)
    expect(r.cidadesA).toBe(2)
    expect(r.cidadesB).toBe(1)
    expect(r.empates).toBe(1)
  })

  it('ignora totais zerados', () => {
    expect(cruzarDuelo([{ areaId: 1, total: 0 }], []).areas).toEqual([])
  })
})

describe('disputasApertadas', () => {
  it('só cidades com os dois times e diferença até 30%', () => {
    const { areas } = cruzarDuelo(
      [{ areaId: 1, total: 10 }, { areaId: 2, total: 5 }, { areaId: 3, total: 4 }],
      [{ areaId: 1, total: 1 }, { areaId: 2, total: 5 }, { areaId: 9, total: 2 }],
    )
    expect(disputasApertadas(areas).map((x) => x.areaId)).toEqual([2]) // a cidade 1 (10 × 1, 82%) passa dos 30%
  })
})

describe('disputas só até 30% de diferença', () => {
  it('cidade com 71% de diferença não é disputa apertada', () => {
    const { areas } = cruzarDuelo([{ areaId: 1, total: 310 }, { areaId: 2, total: 60 }], [{ areaId: 1, total: 1797 }, { areaId: 2, total: 40 }])
    expect(disputasApertadas(areas).map((x) => x.areaId)).toEqual([2])
    expect(diferencaRelativa({ a: 60, b: 40 })).toBeCloseTo(0.2)
  })
  it('nenhuma cidade dentro do limite → lista vazia', () => {
    const { areas } = cruzarDuelo([{ areaId: 1, total: 1605 }], [{ areaId: 1, total: 89 }])
    expect(disputasApertadas(areas)).toEqual([])
  })
})
