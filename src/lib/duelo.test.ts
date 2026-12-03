import { describe, expect, it } from 'vitest'
import { cruzarDuelo, disputasApertadas } from './duelo'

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
  it('só cidades com os dois times, da menor diferença relativa para a maior', () => {
    const { areas } = cruzarDuelo(
      [{ areaId: 1, total: 10 }, { areaId: 2, total: 5 }, { areaId: 3, total: 4 }],
      [{ areaId: 1, total: 1 }, { areaId: 2, total: 5 }, { areaId: 9, total: 2 }],
    )
    expect(disputasApertadas(areas).map((x) => x.areaId)).toEqual([2, 1])
  })
})
