/**
 * Cores do Time × Time (decisão de 2026-12-04, substitui o gold × cyan fixo).
 *
 * Para cada lado, candidatas em ordem: cor primária → cor secundária → branco → cyan.
 * - Lado A: a primeira com contraste ≥ 3:1 contra o fundo do mapa e do cartão.
 * - Lado B: a primeira com contraste ≥ 3:1 e claramente distinta da cor de A
 *   (diferença de luminância relativa ≥ 0,25 ou ΔE76 ≥ 30). Nenhuma serve →
 *   cyan; se A já for cyan → gold.
 *
 * Cor do time com matiz (vermelho, verde, azul) que fica abaixo de 3:1 é clareada
 * em HSL, mantendo matiz e saturação, até chegar a 3:1: o vermelho #CC0000 tem
 * 2,8:1 e o verde #006437 tem 2,3:1 contra o fundo, e sem isso nenhum time
 * vermelho ou verde apareceria com a própria cor. Preto e cinza não têm matiz
 * para preservar e são descartados.
 */

export const FUNDO_COMPARACAO = '#0B1F33'
export const BRANCO = '#F4F8FF'
export const CYAN = '#00D5FF'
export const GOLD = '#FFC928'
export const EMPATE = '#8FA7C2'
const ANEL_ESCURO = '#061521'

const CONTRASTE_MINIMO = 3
const DIFERENCA_LUMINANCIA = 0.25
const DELTA_E_MINIMO = 30
/** Abaixo desta saturação (HSL) a cor é tratada como neutra e não é clareada. */
const SATURACAO_MINIMA = 0.2

export interface CoresDoTime {
  corPrimaria: string | null
  corSecundaria: string | null
}

type Rgb = [number, number, number]

function lerHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function paraHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

function linear(c: number): number {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** Luminância relativa (WCAG 2). */
export function luminancia(hex: string): number {
  const rgb = lerHex(hex)
  if (!rgb) return 0
  const [r, g, b] = rgb.map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Razão de contraste WCAG entre duas cores. */
export function contraste(x: string, y: string): number {
  const [a, b] = [luminancia(x), luminancia(y)].sort((p, q) => q - p)
  return (a + 0.05) / (b + 0.05)
}

function paraLab(hex: string): [number, number, number] {
  const rgb = lerHex(hex) ?? [0, 0, 0]
  const [r, g, b] = rgb.map(linear)
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  const [fx, fy, fz] = [f(x), f(y), f(z)]
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/** Distância de cor CIE76 (ΔE*ab). */
export function deltaE(x: string, y: string): number {
  const [l1, a1, b1] = paraLab(x)
  const [l2, a2, b2] = paraLab(y)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/** Duas cores que o olho separa sem esforço. */
export function saoDistintas(x: string, y: string): boolean {
  return Math.abs(luminancia(x) - luminancia(y)) >= DIFERENCA_LUMINANCIA || deltaE(x, y) >= DELTA_E_MINIMO
}

/** HSL com h em graus e s, l em 0..1. */
export function paraHsl(hex: string): [number, number, number] {
  const rgb = lerHex(hex) ?? [0, 0, 0]
  const [r, g, b] = rgb.map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60
  return [h, s, l]
}

function deHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return paraHex([(r + m) * 255, (g + m) * 255, (b + m) * 255])
}

/**
 * A cor pronta para o fundo escuro: ela mesma se já tem 3:1; clareada (mesma
 * matiz e saturação) se tem matiz; `null` se é neutra e escura demais.
 */
export function ajustarAoFundo(hex: string | null): string | null {
  if (!hex || !lerHex(hex)) return null
  const cor = paraHex(lerHex(hex) as Rgb)
  if (contraste(cor, FUNDO_COMPARACAO) >= CONTRASTE_MINIMO) return cor
  const [h, s, l] = paraHsl(cor)
  if (s < SATURACAO_MINIMA) return null
  for (let nova = l + 0.01; nova <= 0.9; nova += 0.01) {
    const candidata = deHsl(h, s, nova)
    if (contraste(candidata, FUNDO_COMPARACAO) >= CONTRASTE_MINIMO) return candidata
  }
  return null
}

function candidatas(time: CoresDoTime): string[] {
  return [time.corPrimaria, time.corSecundaria].map(ajustarAoFundo).filter((c): c is string => c !== null).concat(BRANCO, CYAN)
}

/** Cor de um lado sozinho (seletor com só um time escolhido, ou lado A). */
export function corDoLadoA(time: CoresDoTime): string {
  return candidatas(time)[0]
}

/** As cores dos dois lados do Time × Time. */
export function coresComparacao(a: CoresDoTime, b: CoresDoTime): { a: string; b: string } {
  const corA = corDoLadoA(a)
  const corB = candidatas(b).find((c) => saoDistintas(c, corA)) ?? (corA === CYAN ? GOLD : CYAN)
  return { a: corA, b: corB === corA ? GOLD : corB }
}

/** Anel de 2 px em volta da bolinha: escuro em cor clara, claro em cor escura. */
export function corDoAnel(cor: string): string {
  return contraste(cor, ANEL_ESCURO) >= contraste(cor, BRANCO) ? ANEL_ESCURO : BRANCO
}

/** Cor clara (branco, quase branco): o calor dela vira "neblina" se o núcleo também for branco. */
const LUMINANCIA_CLARA = 0.7
/** Núcleo do calor de cores claras: branco levemente cyan, para o centro da mancha se destacar. */
export const NUCLEO_COR_CLARA = '#DFF8FF'

function rgba(hex: string, alfa: number): string {
  const [r, g, b] = lerHex(hex) ?? [0, 0, 0]
  return `rgba(${r},${g},${b},${alfa})`
}

/** Cor do centro da mancha: a própria cor do time; em cor clara, branco levemente cyan. */
export function nucleoCalor(cor: string): string {
  return luminancia(cor) > LUMINANCIA_CLARA ? NUCLEO_COR_CLARA : paraHex(lerHex(cor) ?? [0, 0, 0])
}

/**
 * Degradê do calor de um time (heatmap-density 0–1): transparente → cor a 35%
 * → cor cheia → núcleo com a cor a 100% (sem clarear até o branco). Cor clara
 * (branco do Corinthians): transparente → branco, com o núcleo #DFF8FF.
 */
export function degradeCalor(cor: string): (string | number | string[])[] {
  return ['interpolate', ['linear'], ['heatmap-density'], 0, rgba(cor, 0), 0.2, rgba(cor, 0.35), 0.6, cor, 1, nucleoCalor(cor)] as (string | number | string[])[]
}
