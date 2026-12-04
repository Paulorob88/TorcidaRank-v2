/**
 * Paleta do calor (a mesma do 'heatmap-color' do MapaCalor): transparente →
 * azul → ciano → dourado → núcleo branco, por densidade 0–1.
 */
export const PARADAS_CALOR: readonly [number, readonly [number, number, number, number]][] = [
  [0, [0, 120, 255, 0]],
  [0.05, [0, 120, 255, 0.2]],
  [0.2, [0, 120, 255, 1]],
  [0.4, [0, 213, 255, 1]],
  [0.6, [255, 201, 40, 1]],
  [0.8, [255, 224, 122, 1]],
  [1, [255, 255, 255, 1]],
]

/** Cor RGBA da paleta na densidade `d` (0–1), com o alfa multiplicado por `alfa`. */
export function corCalor(d: number, alfa = 1): string {
  const x = Math.max(0, Math.min(1, Number.isFinite(d) ? d : 0))
  let i = 1
  while (i < PARADAS_CALOR.length - 1 && PARADAS_CALOR[i][0] < x) i++
  const [x0, c0] = PARADAS_CALOR[i - 1]
  const [x1, c1] = PARADAS_CALOR[i]
  const t = x1 === x0 ? 1 : (x - x0) / (x1 - x0)
  const m = (k: number) => c0[k] + (c1[k] - c0[k]) * t
  return `rgba(${Math.round(m(0))},${Math.round(m(1))},${Math.round(m(2))},${+(m(3) * alfa).toFixed(3)})`
}
