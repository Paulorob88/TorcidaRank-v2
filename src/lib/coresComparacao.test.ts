import { describe, expect, it } from 'vitest'
import { BRANCO, CYAN, FUNDO_COMPARACAO, GOLD, contraste, corDoAnel, coresComparacao, degradeCalor, NUCLEO_COR_CLARA, nucleoCalor, paraHsl, saoDistintas, type CoresDoTime } from './coresComparacao'

// Cores do banco (tabela times).
const FLA: CoresDoTime = { corPrimaria: '#CC0000', corSecundaria: '#000000' }
const COR: CoresDoTime = { corPrimaria: '#000000', corSecundaria: '#FFFFFF' }
const SAO: CoresDoTime = { corPrimaria: '#CC0000', corSecundaria: '#000000' }
const BOT: CoresDoTime = { corPrimaria: '#000000', corSecundaria: '#FFFFFF' }
const PAL: CoresDoTime = { corPrimaria: '#006437', corSecundaria: '#FFFFFF' }
const FLU: CoresDoTime = { corPrimaria: '#6F0000', corSecundaria: '#009A44' }
const CAM: CoresDoTime = { corPrimaria: '#000000', corSecundaria: '#FFFFFF' }

function ehVermelho(hex: string) {
  const [h, s] = paraHsl(hex)
  return (h <= 15 || h >= 345) && s >= 0.6
}
function ehVerde(hex: string) {
  const [h, s] = paraHsl(hex)
  return h >= 90 && h <= 170 && s >= 0.6
}
function ehBranco(hex: string) {
  return hex === '#FFFFFF' || hex === BRANCO
}

function conferirRegra(cores: { a: string; b: string }) {
  expect(contraste(cores.a, FUNDO_COMPARACAO)).toBeGreaterThanOrEqual(3)
  expect(contraste(cores.b, FUNDO_COMPARACAO)).toBeGreaterThanOrEqual(3)
  expect(saoDistintas(cores.a, cores.b)).toBe(true)
}

describe('coresComparacao', () => {
  it('FLA × COR → vermelho × branco', () => {
    const c = coresComparacao(FLA, COR)
    expect(ehVermelho(c.a)).toBe(true)
    expect(ehBranco(c.b)).toBe(true)
    conferirRegra(c)
  })

  it('FLA × SAO → vermelho × alternativa do SAO, distinta', () => {
    const c = coresComparacao(FLA, SAO)
    expect(ehVermelho(c.a)).toBe(true)
    expect(ehVermelho(c.b)).toBe(false)
    conferirRegra(c)
  })

  it('COR × BOT → branco × cyan', () => {
    const c = coresComparacao(COR, BOT)
    expect(ehBranco(c.a)).toBe(true)
    expect(c.b).toBe(CYAN)
    conferirRegra(c)
  })

  it('PAL × FLU → verde × grená clareado (distinto)', () => {
    const c = coresComparacao(PAL, FLU)
    expect(ehVerde(c.a)).toBe(true)
    expect(ehVermelho(c.b)).toBe(true)
    conferirRegra(c)
  })

  it('PAL × CAM → verde × branco', () => {
    const c = coresComparacao(PAL, CAM)
    expect(ehVerde(c.a)).toBe(true)
    expect(ehBranco(c.b)).toBe(true)
    conferirRegra(c)
  })

  it('B sem cor própria utilizável cai no branco e, se o branco for do A, no cyan', () => {
    const semCor: CoresDoTime = { corPrimaria: '#000000', corSecundaria: null }
    expect(coresComparacao(FLA, semCor).b).toBe(BRANCO)
    expect(coresComparacao(semCor, semCor)).toEqual({ a: BRANCO, b: CYAN })
  })

  it('A cyan → B nunca repete o cyan', () => {
    const soCyan: CoresDoTime = { corPrimaria: CYAN, corSecundaria: null }
    const c = coresComparacao(soCyan, soCyan)
    expect(c.a).toBe(CYAN)
    expect([BRANCO, GOLD]).toContain(c.b)
  })

  it('cor inválida ou ausente cai para as próximas candidatas', () => {
    expect(coresComparacao({ corPrimaria: null, corSecundaria: 'xyz' }, COR).a).toBe(BRANCO)
  })
})

describe('corDoAnel', () => {
  it('anel escuro em cor clara e claro em cor escura', () => {
    expect(corDoAnel('#FFFFFF')).toBe('#061521')
    expect(corDoAnel(GOLD)).toBe('#061521')
    expect(corDoAnel('#1A1A80')).toBe(BRANCO)
  })
})

describe('degradê do calor', () => {
  it('núcleo com a cor do time a 100% (sem clarear)', () => {
    expect(degradeCalor('#D60000')).toEqual(['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(214,0,0,0)', 0.2, 'rgba(214,0,0,0.35)', 0.6, '#D60000', 1, '#D60000'])
    expect(nucleoCalor('#007E45')).toBe('#007E45')
  })
  it('cor clara: do transparente ao branco, núcleo levemente cyan', () => {
    expect(nucleoCalor('#FFFFFF')).toBe(NUCLEO_COR_CLARA)
    expect(nucleoCalor(BRANCO)).toBe(NUCLEO_COR_CLARA)
    expect(degradeCalor('#FFFFFF').slice(-4)).toEqual([0.6, '#FFFFFF', 1, '#DFF8FF'])
  })
})
