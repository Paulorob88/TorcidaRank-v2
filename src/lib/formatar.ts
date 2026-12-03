const inteiro = new Intl.NumberFormat('pt-BR')

/** 1234 → "1.234" */
export function formatarInteiro(n: number): string {
  return inteiro.format(n)
}

/** Formato compacto usado nos cards: 980 → "980", 12400 → "12,4k", 1240000 → "1,24M". */
export function formatarCompacto(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}M`
  if (n >= 1_000) return `${(n / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
  return inteiro.format(n)
}

/** Percentual inteiro: 0.613 → "61%". */
export function formatarPercentual(fracao: number): string {
  return `${Math.round(fracao * 100)}%`
}

/** Date → "28/04/2026". */
export function formatarData(data: Date): string {
  return data.toLocaleDateString('pt-BR')
}

/** "AAAA-MM-DD" (coluna date do Postgres) → "DD/MM/AAAA", sem passar por fuso. */
export function formatarDataIso(iso: string): string {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}
