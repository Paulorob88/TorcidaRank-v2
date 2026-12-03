/** Total de um time numa área (cidade). */
export interface TotalArea {
  areaId: number
  total: number
}

export type Lado = 'a' | 'b' | 'empate'

export interface AreaDuelo {
  areaId: number
  a: number
  b: number
  lado: Lado
}

export interface ResumoDuelo {
  totalA: number
  totalB: number
  /** Cidades onde A tem mais torcedores que B (inclui onde só A tem). */
  cidadesA: number
  cidadesB: number
  empates: number
  areas: AreaDuelo[]
}

/** Cruza os totais por cidade de dois times (comparação só entre os dois). */
export function cruzarDuelo(a: TotalArea[], b: TotalArea[]): ResumoDuelo {
  const mapa = new Map<number, { a: number; b: number }>()
  for (const l of a) if (l.total > 0) mapa.set(l.areaId, { a: l.total, b: 0 })
  for (const l of b) {
    if (l.total <= 0) continue
    const atual = mapa.get(l.areaId) ?? { a: 0, b: 0 }
    atual.b += l.total
    mapa.set(l.areaId, atual)
  }
  const areas: AreaDuelo[] = [...mapa.entries()].map(([areaId, v]) => ({
    areaId,
    a: v.a,
    b: v.b,
    lado: v.a > v.b ? 'a' : v.b > v.a ? 'b' : 'empate',
  }))
  return {
    totalA: areas.reduce((s, x) => s + x.a, 0),
    totalB: areas.reduce((s, x) => s + x.b, 0),
    cidadesA: areas.filter((x) => x.lado === 'a').length,
    cidadesB: areas.filter((x) => x.lado === 'b').length,
    empates: areas.filter((x) => x.lado === 'empate').length,
    areas,
  }
}

/** Diferença relativa máxima para uma cidade contar como disputa apertada. */
export const DIFERENCA_APERTADA = 0.3

/** Diferença entre os dois lados relativa ao total (0 = empate; 1 = só um lado). */
export function diferencaRelativa(x: Pick<AreaDuelo, 'a' | 'b'>): number {
  const soma = x.a + x.b
  return soma > 0 ? Math.abs(x.a - x.b) / soma : 0
}

/** Disputas mais apertadas: cidades com os dois times e diferença ≤ 30%, menor diferença primeiro. */
export function disputasApertadas(areas: AreaDuelo[], limite = 5): AreaDuelo[] {
  return areas
    .filter((x) => x.a > 0 && x.b > 0 && diferencaRelativa(x) <= DIFERENCA_APERTADA)
    .sort((x, y) => Math.abs(x.a - x.b) / (x.a + x.b) - Math.abs(y.a - y.b) / (y.a + y.b) || y.a + y.b - (x.a + x.b))
    .slice(0, limite)
}
