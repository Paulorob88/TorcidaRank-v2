/**
 * Normalização do heatmap (docs/ux-site.md §8, aprovada em 2026-12-03).
 *
 * Substitui o piso fixo de 100 da v1, que deixava 3 torcedores praticamente
 * invisíveis. A escala é logarítmica e relativa ao recorte visível:
 *
 *   D    = max(min(maxVisível, 2 × p90), K)
 *   peso = ln(1 + total) / ln(1 + D)            (limitado a 0..1)
 *
 * - K = 5, o mesmo piso do k-anonimato: 1 torcedor isolado nunca vira brasa máxima.
 * - 2 × p90 satura os outliers (a capital) sem apagar o resto do país.
 * - O log preserva a ordem e é o padrão para contagens com cauda longa.
 */
export const PISO_K = 5

export interface EscalaHeatmap {
  maxVisivel: number
  p90: number
}

/** Denominador D da escala, exposto para a legenda mostrar o valor de saturação. */
export function denominador({ maxVisivel, p90 }: EscalaHeatmap): number {
  const max = Number.isFinite(maxVisivel) && maxVisivel > 0 ? maxVisivel : 0
  const teto = Number.isFinite(p90) && p90 > 0 ? Math.min(max, 2 * p90) : max
  return Math.max(teto, PISO_K)
}

/** Peso (0–1) de um ponto com `total` torcedores dentro do recorte visível. */
export function calcularPeso(total: number, escala: EscalaHeatmap): number {
  if (!Number.isFinite(total) || total <= 0) return 0
  const d = denominador(escala)
  return Math.min(Math.log1p(total) / Math.log1p(d), 1)
}

/**
 * Reforço da intensidade do calor quando há poucos pontos no recorte.
 * Com até 10 pontos, 1,6×; a partir de 1.000, 1× (curva calibrada da v1);
 * entre os dois, cai em escala log. Com a base grande, muitos pontos
 * sobrepostos já somam densidade, e o reforço saturaria tudo de branco.
 */
export const REFORCO_MAXIMO = 1.6

export function fatorIntensidade(pontos: number): number {
  if (!Number.isFinite(pontos) || pontos <= 10) return REFORCO_MAXIMO
  if (pontos >= 1_000) return 1
  return REFORCO_MAXIMO - (REFORCO_MAXIMO - 1) * ((Math.log10(pontos) - 1) / 2)
}

/**
 * Escala comum a duas camadas (Time × Time): o maior valor visível e o maior
 * p90 entre os dois recortes. Os dois times são pesados pelo mesmo D, então o
 * mesmo número de torcedores tem o mesmo calor dos dois lados.
 */
export function escalaConjunta(a: EscalaHeatmap, b: EscalaHeatmap): EscalaHeatmap {
  const positivo = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)
  return { maxVisivel: Math.max(positivo(a.maxVisivel), positivo(b.maxVisivel)), p90: Math.max(positivo(a.p90), positivo(b.p90)) }
}
