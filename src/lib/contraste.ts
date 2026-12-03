// Contraste WCAG para o monograma dos times (ux-site §2.2): a sigla usa a cor
// secundária do time; se o contraste com a primária ficar abaixo de 4,5:1,
// vai em branco ou azul-noite, o que contrastar mais.

const BRANCO = '#FFFFFF'
const AZUL_NOITE = '#061521'
export const CONTRASTE_MINIMO = 4.5

function canal(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** "#RGB" ou "#RRGGBB" → [r, g, b]; null se inválido. */
export function lerHex(hex: string): [number, number, number] | null {
  const h = hex.trim().replace(/^#/, '')
  const cheio = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  if (!/^[0-9a-fA-F]{6}$/.test(cheio)) return null
  return [0, 2, 4].map((i) => Number.parseInt(cheio.slice(i, i + 2), 16)) as [number, number, number]
}

export function luminancia(hex: string): number {
  const rgb = lerHex(hex)
  if (!rgb) return 0
  const [r, g, b] = rgb.map(canal)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** Cor da sigla sobre o fundo do monograma. */
export function corDaSigla(fundo: string, preferida: string): string {
  if (lerHex(preferida) && contraste(fundo, preferida) >= CONTRASTE_MINIMO) return preferida
  return contraste(fundo, BRANCO) >= contraste(fundo, AZUL_NOITE) ? BRANCO : AZUL_NOITE
}
