/**
 * Estilo do calor compartilhado pelos mapas (explorador, perfil, comparar):
 * raio e intensidade por zoom do ux-site §8. O 'zoom' só pode entrar num
 * interpolate de topo, por isso o fator de reforço entra nos valores.
 */
export function intensidadeHeatmap(fator: number) {
  return ['interpolate', ['linear'], ['zoom'], 2, 1.4 * fator, 5, 1.1 * fator, 8, 0.8 * fator, 12, 0.6 * fator] as never
}

/** Maior no zoom afastado (uma cidade vira mancha no país); do zoom 7 em diante, a curva calibrada da v1. */
export const RAIO_HEATMAP = ['interpolate', ['linear'], ['zoom'], 2, 26, 5, 24, 7, 22, 9, 24, 11, 22, 12, 20] as never

/** Peso do ponto (0–1, já calculado na escala log + p90). */
export const PESO_HEATMAP = ['interpolate', ['linear'], ['coalesce', ['to-number', ['get', 'weight']], 0], 0, 0, 1, 1] as never
