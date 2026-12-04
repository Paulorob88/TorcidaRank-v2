import type { FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson'
import estadosBr from '../data/estados-br.json'
import { caixaDe, caminhoSvg, poligonosDe, poligonosDaColecao, projetar, type Caixa } from './projecaoBrasil'

/**
 * Geometria dos mapas próprios da home (malha de UFs do IBGE, qualidade
 * mínima, ~90 KB): caminhos SVG já projetados, caixas por estado e o contorno
 * do país derivado das próprias UFs (arestas que só uma UF usa). Assim o
 * contorno coincide com as divisas em qualquer zoom.
 */

const colecao = estadosBr as unknown as FeatureCollection<Polygon | MultiPolygon, { sigla: string }>

export const CAIXA_BRASIL: Caixa = caixaDe(poligonosDaColecao(colecao))

/** Caixa de cada UF (para a câmera do hero). */
export const CAIXA_UF: ReadonlyMap<string, Caixa> = new Map(colecao.features.map((f) => [f.properties.sigla, caixaDe(poligonosDe(f.geometry))]))

/** Todas as UFs num só caminho (preenchimento + divisas). */
export const CAMINHO_ESTADOS = caminhoSvg(poligonosDaColecao(colecao))

/** Arestas usadas por uma só UF: a costa e a fronteira terrestre. */
export function arestasDoContorno(poligonos: Position[][][]): [Position, Position][] {
  const chave = (p: Position) => `${p[0]},${p[1]}`
  const usos = new Map<string, { a: Position; b: Position; n: number }>()
  for (const poligono of poligonos)
    for (const anel of poligono)
      for (let i = 0; i < anel.length - 1; i++) {
        const a = anel[i]
        const b = anel[i + 1]
        const ka = chave(a)
        const kb = chave(b)
        if (ka === kb) continue
        const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
        const atual = usos.get(k)
        if (atual) atual.n++
        else usos.set(k, { a, b, n: 1 })
      }
  return [...usos.values()].filter((u) => u.n === 1).map((u) => [u.a, u.b])
}

/** Arestas do contorno encadeadas num caminho SVG (segmentos contíguos viram uma linha só). */
function caminhoContorno(arestas: [Position, Position][]): string {
  const partes: string[] = []
  let fim: string | null = null
  for (const [a, b] of arestas) {
    const [xa, ya] = projetar(a[0], a[1])
    const [xb, yb] = projetar(b[0], b[1])
    const inicio = `${xa.toFixed(5)} ${ya.toFixed(5)}`
    if (inicio !== fim) partes.push(`M${inicio}`)
    fim = `${xb.toFixed(5)} ${yb.toFixed(5)}`
    partes.push(`L${fim}`)
  }
  return partes.join('')
}

export const CAMINHO_CONTORNO = caminhoContorno(arestasDoContorno(poligonosDaColecao(colecao)))
