import type { FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson'

/**
 * Projeção própria dos mapas em SVG/canvas da home (sem MapLibre nem tiles):
 * Mercator esférica em unidades de radianos (x = λ, y = ln tan(π/4 + φ/2)),
 * a mesma proporção do Web Mercator dos mapas logados. Câmera = centro +
 * escala (pixels por radiano).
 */

export type Ponto = [number, number]

export interface Caixa {
  oeste: number
  sul: number
  leste: number
  norte: number
}

export interface Camera {
  /** Centro na projeção (radianos). */
  x: number
  y: number
  /** Pixels por radiano. */
  escala: number
}

export interface Area {
  top: number
  right: number
  bottom: number
  left: number
}

const RAD = Math.PI / 180

/** [lon, lat] → [x, y] na Mercator (y cresce para o norte). */
export function projetar(lon: number, lat: number): Ponto {
  const φ = Math.max(-85, Math.min(85, lat)) * RAD
  return [lon * RAD, Math.log(Math.tan(Math.PI / 4 + φ / 2))]
}

/** Caixa de qualquer coleção de polígonos. */
export function caixaDe(coordenadas: Position[][][]): Caixa {
  let oeste = Infinity
  let sul = Infinity
  let leste = -Infinity
  let norte = -Infinity
  for (const poligono of coordenadas)
    for (const anel of poligono)
      for (const [lon, lat] of anel) {
        if (lon < oeste) oeste = lon
        if (lon > leste) leste = lon
        if (lat < sul) sul = lat
        if (lat > norte) norte = lat
      }
  return { oeste, sul, leste, norte }
}

/** Polígonos de uma feição (Polygon ou MultiPolygon) como lista de polígonos. */
export function poligonosDe(geometria: Polygon | MultiPolygon): Position[][][] {
  return geometria.type === 'Polygon' ? [geometria.coordinates] : geometria.coordinates
}

/** Polígonos de uma coleção inteira. */
export function poligonosDaColecao(colecao: FeatureCollection): Position[][][] {
  return colecao.features.flatMap((f) => (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon' ? poligonosDe(f.geometry) : []))
}

/**
 * Câmera que encaixa a caixa dentro da área livre (largura × altura menos o
 * padding), centrada nessa área.
 */
export function enquadrar(caixa: Caixa, largura: number, altura: number, area: Area): Camera {
  const [x0, y0] = projetar(caixa.oeste, caixa.sul)
  const [x1, y1] = projetar(caixa.leste, caixa.norte)
  const livreL = Math.max(1, largura - area.left - area.right)
  const livreA = Math.max(1, altura - area.top - area.bottom)
  const escala = Math.min(livreL / Math.max(x1 - x0, 1e-9), livreA / Math.max(y1 - y0, 1e-9))
  // Centro da área livre em pixels → centro da câmera na projeção.
  const cxTela = area.left + livreL / 2
  const cyTela = area.top + livreA / 2
  const cxMapa = (x0 + x1) / 2
  const cyMapa = (y0 + y1) / 2
  return { x: cxMapa - (cxTela - largura / 2) / escala, y: cyMapa + (cyTela - altura / 2) / escala, escala }
}

/** Matriz SVG/canvas (a, b, c, d, e, f) da projeção para a tela. */
export function matrizCamera(c: Camera, largura: number, altura: number): [number, number, number, number, number, number] {
  return [c.escala, 0, 0, -c.escala, largura / 2 - c.x * c.escala, altura / 2 + c.y * c.escala]
}

/** Ponto da projeção → pixel na tela. */
export function naTela(p: Ponto, c: Camera, largura: number, altura: number): Ponto {
  return [largura / 2 + (p[0] - c.x) * c.escala, altura / 2 - (p[1] - c.y) * c.escala]
}

/** Suavização de entrada e saída (cúbica). */
export function suavizar(t: number): number {
  const u = Math.max(0, Math.min(1, t))
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
}

/** Interpola duas câmeras: centro linear e escala geométrica (zoom constante na percepção). */
export function interpolarCamera(a: Camera, b: Camera, t: number): Camera {
  const u = suavizar(t)
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, escala: a.escala * Math.pow(b.escala / a.escala, u) }
}

/** `d` de um path SVG com os polígonos já projetados (precisão de ~10 m). */
export function caminhoSvg(poligonos: Position[][][]): string {
  const partes: string[] = []
  for (const poligono of poligonos)
    for (const anel of poligono) {
      anel.forEach(([lon, lat], i) => {
        const [x, y] = projetar(lon, lat)
        partes.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(5)} ${y.toFixed(5)}`)
      })
      partes.push('Z')
    }
  return partes.join('')
}

export interface Parada {
  /** null = Brasil inteiro. */
  uf: string | null
  duracaoMs: number
}

/** Roteiro do hero (2026-12-04): Brasil 5 s → SP → RJ → MG → CE → RS, 4 s cada. */
export const ROTEIRO_HERO: Parada[] = [
  { uf: null, duracaoMs: 5000 },
  { uf: 'SP', duracaoMs: 4000 },
  { uf: 'RJ', duracaoMs: 4000 },
  { uf: 'MG', duracaoMs: 4000 },
  { uf: 'CE', duracaoMs: 4000 },
  { uf: 'RS', duracaoMs: 4000 },
]

export const TRANSICAO_MS = 1500

/**
 * Paradas que valem a viagem: o Brasil sempre, e só os estados com calor.
 * Só o Brasil (ou nada com calor) → roteiro de uma parada, sem câmera.
 */
export function paradasComTorcida(roteiro: Parada[], ufsComCalor: ReadonlySet<string>): Parada[] {
  return roteiro.filter((p) => p.uf === null || ufsComCalor.has(p.uf))
}

/**
 * Câmera no instante `t` (ms) de um roteiro em laço: cada parada fica parada
 * `duracaoMs` e depois viaja `TRANSICAO_MS` até a próxima.
 */
export function cameraNoTempo(paradas: Parada[], cameras: Camera[], t: number): Camera {
  if (paradas.length <= 1) return cameras[0]
  const ciclo = paradas.reduce((s, p) => s + p.duracaoMs + TRANSICAO_MS, 0)
  let resto = ((t % ciclo) + ciclo) % ciclo
  for (let i = 0; i < paradas.length; i++) {
    const parada = paradas[i].duracaoMs
    if (resto < parada) return cameras[i]
    resto -= parada
    if (resto < TRANSICAO_MS) return interpolarCamera(cameras[i], cameras[(i + 1) % paradas.length], resto / TRANSICAO_MS)
    resto -= TRANSICAO_MS
  }
  return cameras[0]
}

/** Índice da parada em que a câmera está parada no instante `t`, ou null durante uma viagem. */
export function paradaNoTempo(paradas: Parada[], t: number): number | null {
  if (paradas.length <= 1) return 0
  const ciclo = paradas.reduce((s, p) => s + p.duracaoMs + TRANSICAO_MS, 0)
  let resto = ((t % ciclo) + ciclo) % ciclo
  for (let i = 0; i < paradas.length; i++) {
    if (resto < paradas[i].duracaoMs) return i
    resto -= paradas[i].duracaoMs + TRANSICAO_MS
    if (resto < 0) return null
  }
  return null
}
