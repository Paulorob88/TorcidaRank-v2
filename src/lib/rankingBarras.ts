/**
 * Regras do ranking em barras horizontais (componente RankingBarras):
 * só quem tem torcida, maior total primeiro, empate pelo nome (pt-BR), e
 * barra em escala linear a partir de zero, relativa ao 1º colocado.
 */
export interface ItemRankingBarras {
  id: number
  nome: string
  total: number
}

export const POSICOES_GOLD = 3

export function ordenarRanking<T extends ItemRankingBarras>(itens: readonly T[], limite = 10): T[] {
  return itens
    .filter((i) => Number.isFinite(i.total) && i.total > 0)
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
    .slice(0, Math.max(0, limite))
}

/** Largura da barra em % (0–100) do total relativo ao maior. */
export function larguraBarra(total: number, maximo: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(maximo) || maximo <= 0 || total <= 0) return 0
  return Math.min(100, (total / maximo) * 100)
}

/** 1º a 3º em gold; do 4º em diante, cyan. */
export function tomDaPosicao(posicao: number): 'gold' | 'ciano' {
  return posicao <= POSICOES_GOLD ? 'gold' : 'ciano'
}

/** Altura de cada linha no painel do hero (desktop). */
export const ALTURA_LINHA_PAINEL = 30
export const LINHAS_MINIMAS = 10
export const LINHAS_MAXIMAS = 20

/** Quantos times cabem na altura da lista do painel, entre 10 e 20, sem rolagem. */
export function linhasQueCabem(altura: number, alturaLinha = ALTURA_LINHA_PAINEL): number {
  const cabem = Number.isFinite(altura) && alturaLinha > 0 ? Math.floor(altura / alturaLinha) : LINHAS_MINIMAS
  return Math.min(LINHAS_MAXIMAS, Math.max(LINHAS_MINIMAS, cabem))
}
