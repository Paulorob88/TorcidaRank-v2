/** Mínimo de torcedores no território para mostrar a % do líder (V-004, ux-site §12). */
export const MINIMO_PERCENTUAL = 5

export interface TimeComTotal {
  timeId: number
  total: number
}

export type Lideranca =
  | { tipo: 'vazio' }
  | { tipo: 'lider'; timeId: number; total: number; fracao: number }
  | { tipo: 'empate'; timeIds: number[]; total: number }

/** Quem lidera um território (T-002: empate quando os primeiros têm o mesmo total). */
export function calcularLideranca(times: TimeComTotal[]): Lideranca {
  const validos = times.filter((t) => t.total > 0)
  if (validos.length === 0) return { tipo: 'vazio' }
  const soma = validos.reduce((s, t) => s + t.total, 0)
  const maior = Math.max(...validos.map((t) => t.total))
  const topo = validos.filter((t) => t.total === maior)
  if (topo.length > 1) return { tipo: 'empate', timeIds: topo.map((t) => t.timeId).sort((a, b) => a - b), total: maior }
  return { tipo: 'lider', timeId: topo[0].timeId, total: maior, fracao: maior / soma }
}

/** A % só aparece a partir de MINIMO_PERCENTUAL torcedores no território. */
export function mostraPercentual(totalTerritorio: number): boolean {
  return totalTerritorio >= MINIMO_PERCENTUAL
}

/** "1 torcedor" / "1.234 torcedores" */
export function rotuloTorcedores(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'torcedor' : 'torcedores'}`
}

/** Linha "área × time" das contagens agregadas. */
export interface LinhaAreaTime {
  areaId: number
  timeId: number
  total: number
}

/**
 * Áreas em que o time é o nº 1 sozinho (ux-site §5.4: compara o time com o
 * máximo de cada área). Empate no topo não conta como liderança.
 */
export function areasLideradas(linhas: LinhaAreaTime[], timeId: number): number[] {
  const porArea = new Map<number, TimeComTotal[]>()
  for (const l of linhas) {
    const lista = porArea.get(l.areaId) ?? []
    lista.push({ timeId: l.timeId, total: l.total })
    porArea.set(l.areaId, lista)
  }
  const resultado: number[] = []
  for (const [areaId, times] of porArea) {
    const l = calcularLideranca(times)
    if (l.tipo === 'lider' && l.timeId === timeId) resultado.push(areaId)
  }
  return resultado.sort((a, b) => a - b)
}

export interface PosicaoTime {
  /** 1 = líder. Empate no total divide a mesma posição. */
  posicao: number
  empatado: boolean
  total: number
}

/** Posição de um time entre os times de um território (null se ele não tem torcedores ali). */
export function posicaoDoTime(times: TimeComTotal[], timeId: number): PosicaoTime | null {
  const meu = times.find((t) => t.timeId === timeId && t.total > 0)
  if (!meu) return null
  const acima = times.filter((t) => t.total > meu.total).length
  const empatado = times.some((t) => t.timeId !== timeId && t.total === meu.total)
  return { posicao: acima + 1, empatado, total: meu.total }
}
