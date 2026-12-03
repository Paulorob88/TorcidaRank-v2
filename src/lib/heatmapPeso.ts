/**
 * Piso de normalização do weight: quantos torcedores num único ponto já
 * correspondem ao calor máximo. Sem ele, num viewport com poucos usuários o
 * ponto mais populoso vira sempre weight 1 (calor máximo) mesmo com 1 torcedor.
 * Portado de frontend/lib/services/heatmap_service.dart da v1.
 */
export const PISO_SATURACAO = 100

/**
 * Converte o total de torcedores de um ponto em weight (0–1), relativo ao maior
 * entre o ponto mais populoso do viewport e o piso de saturação.
 */
export function calcularPeso(total: number, maxVisivel: number): number {
  const denominador = Math.max(maxVisivel, PISO_SATURACAO)
  if (!Number.isFinite(total) || total <= 0) return 0
  return Math.min(total / denominador, 1)
}
