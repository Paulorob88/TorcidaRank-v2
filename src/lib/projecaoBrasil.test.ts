import { describe, expect, it } from 'vitest'
import { arestasDoContorno, CAIXA_BRASIL, CAIXA_UF } from './geoBrasil'
import { corCalor } from './paletaCalor'
import { cameraNoTempo, enquadrar, naTela, paradaNoTempo, paradasComTorcida, projetar, ROTEIRO_HERO, TRANSICAO_MS } from './projecaoBrasil'
import { pesarCidades, percentil } from '../services/heroCalor'

describe('projeção do hero', () => {
  it('enquadra a caixa dentro da área livre', () => {
    const area = { top: 64, right: 400, bottom: 50, left: 300 }
    const c = enquadrar(CAIXA_BRASIL, 1440, 900, area)
    const [x0, y0] = naTela(projetar(CAIXA_BRASIL.oeste, CAIXA_BRASIL.norte), c, 1440, 900)
    const [x1, y1] = naTela(projetar(CAIXA_BRASIL.leste, CAIXA_BRASIL.sul), c, 1440, 900)
    expect(x0).toBeGreaterThanOrEqual(300 - 0.5)
    expect(x1).toBeLessThanOrEqual(1040 + 0.5)
    expect(y0).toBeGreaterThanOrEqual(64 - 0.5)
    expect(y1).toBeLessThanOrEqual(850 + 0.5)
    // Encosta em pelo menos um dos lados (encaixe máximo).
    expect(Math.min(Math.abs(x0 - 300), Math.abs(y0 - 64))).toBeLessThan(1)
  })

  it('tem as 27 UFs e o Brasil contém cada uma', () => {
    expect(CAIXA_UF.size).toBe(27)
    for (const c of CAIXA_UF.values()) {
      expect(c.oeste).toBeGreaterThanOrEqual(CAIXA_BRASIL.oeste)
      expect(c.norte).toBeLessThanOrEqual(CAIXA_BRASIL.norte)
    }
  })

  it('contorno: só as arestas que uma UF usa', () => {
    const quadradoA = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
    const quadradoB = [[[1, 0], [2, 0], [2, 1], [1, 1], [1, 0]]]
    expect(arestasDoContorno([quadradoA, quadradoB])).toHaveLength(6)
  })

  it('roteiro pula estados sem calor; sem nenhum, fica só o Brasil', () => {
    expect(paradasComTorcida(ROTEIRO_HERO, new Set(['RJ', 'CE'])).map((p) => p.uf)).toEqual([null, 'RJ', 'CE'])
    expect(paradasComTorcida(ROTEIRO_HERO, new Set())).toHaveLength(1)
  })

  it('câmera parada nas paradas e em viagem entre elas', () => {
    const paradas = paradasComTorcida(ROTEIRO_HERO, new Set(['SP']))
    const cameras = [{ x: 0, y: 0, escala: 100 }, { x: 1, y: 1, escala: 400 }]
    expect(cameraNoTempo(paradas, cameras, 1000)).toEqual(cameras[0])
    expect(paradaNoTempo(paradas, 1000)).toBe(0)
    const meio = cameraNoTempo(paradas, cameras, 5000 + TRANSICAO_MS / 2)
    expect(meio.escala).toBeCloseTo(200, 5)
    expect(paradaNoTempo(paradas, 5000 + TRANSICAO_MS / 2)).toBeNull()
    expect(paradaNoTempo(paradas, 5000 + TRANSICAO_MS + 100)).toBe(1)
    // O laço volta ao Brasil.
    const ciclo = 5000 + 4000 + 2 * TRANSICAO_MS
    expect(cameraNoTempo(paradas, cameras, ciclo + 10)).toEqual(cameras[0])
  })
})

describe('calor do hero', () => {
  it('paleta: transparente no zero, branco no topo', () => {
    expect(corCalor(0)).toBe('rgba(0,120,255,0)')
    expect(corCalor(1)).toBe('rgba(255,255,255,1)')
    expect(corCalor(0.6)).toBe('rgba(255,201,40,1)')
  })

  it('peso log + p90: a capital satura e as menores continuam visíveis', () => {
    expect(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9)
    const cidades = pesarCidades([{ total: 5000 }, ...Array.from({ length: 9 }, () => ({ total: 20 }))])
    expect(cidades[0].peso).toBe(1)
    expect(cidades[1].peso).toBeGreaterThan(0.5)
  })
})
