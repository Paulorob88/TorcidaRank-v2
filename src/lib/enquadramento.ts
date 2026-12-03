/** Ponto do calor com a contagem de torcedores. */
export interface PontoContado {
  lon: number
  lat: number
  total: number
}

/** Fração de torcedores ignorada em cada ponta de cada eixo (pontos isolados não alargam o quadro). */
const CAUDA = 0.025
/** Menor lado do quadro, em graus: uma cidade só não vira um zoom de rua. */
const LADO_MINIMO = 1.5

function corte(valores: { v: number; total: number }[], fracao: number): [number, number] {
  const ordenados = [...valores].sort((x, y) => x.v - y.v)
  const soma = ordenados.reduce((s, x) => s + x.total, 0)
  let acumulado = 0
  let min = ordenados[0].v
  let max = ordenados.at(-1)!.v
  let achouMin = false
  for (const x of ordenados) {
    acumulado += x.total
    if (!achouMin && acumulado > soma * fracao) {
      min = x.v
      achouMin = true
    }
    if (acumulado >= soma * (1 - fracao)) {
      max = x.v
      break
    }
  }
  return [min, max]
}

/**
 * Área onde os torcedores estão: o quadro que contém 95% deles em cada eixo
 * (2,5% cortados em cada ponta), com lado mínimo de 1,5°. `null` sem pontos.
 */
export function enquadramentoDosDados(pontos: PontoContado[]): [[number, number], [number, number]] | null {
  const validos = pontos.filter((p) => p.total > 0 && Number.isFinite(p.lon) && Number.isFinite(p.lat))
  if (validos.length === 0) return null
  let [oeste, leste] = corte(validos.map((p) => ({ v: p.lon, total: p.total })), CAUDA)
  let [sul, norte] = corte(validos.map((p) => ({ v: p.lat, total: p.total })), CAUDA)
  if (leste - oeste < LADO_MINIMO) {
    const c = (leste + oeste) / 2
    ;[oeste, leste] = [c - LADO_MINIMO / 2, c + LADO_MINIMO / 2]
  }
  if (norte - sul < LADO_MINIMO) {
    const c = (norte + sul) / 2
    ;[sul, norte] = [c - LADO_MINIMO / 2, c + LADO_MINIMO / 2]
  }
  return [
    [oeste, sul],
    [leste, norte],
  ]
}
