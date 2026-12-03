/** Remove acentos e caixa para comparação em buscas. */
export function normalizarBusca(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Filtra times por nome, sigla ou UF. */
export function filtrarTimes<T extends { nome: string; sigla: string; uf: string }>(times: T[], busca: string): T[] {
  const q = normalizarBusca(busca.trim())
  if (!q) return times
  return times.filter(
    (t) => normalizarBusca(t.nome).includes(q) || normalizarBusca(t.sigla).includes(q) || normalizarBusca(t.uf).includes(q),
  )
}
