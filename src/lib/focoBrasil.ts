import type { Feature, FeatureCollection, Polygon, Position } from 'geojson'
import type { FilterSpecification, StyleSpecification } from 'maplibre-gl'
import contornoBrasil from '../data/brazil-border.json'

/** Bounds do contorno do Brasil (Natural Earth 1:110m). */
export const BOUNDS_BRASIL: [[number, number], [number, number]] = [
  [-74.0, -33.8],
  [-34.7, 5.3],
]

/** Largura ÷ altura do Brasil na projeção Web Mercator (a do mapa). */
export function proporcaoBrasil(): number {
  const [[oeste, sul], [leste, norte]] = BOUNDS_BRASIL
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  return ((leste - oeste) * Math.PI) / 180 / (y(norte) - y(sul))
}

/**
 * Padding do mapa do hero (desktop) para o Brasil ter `fracao` da altura do hero:
 * a área livre à direita do padding esquerdo tem a largura exata do país nessa
 * altura (+ a folga do enquadramento); o que sobra à esquerda fica sob o degradê
 * do texto. Embaixo, o padding fecha a altura pedida.
 */
export function paddingHeroBrasil({ largura, altura, direita, topo, fracao, folga }: { largura: number; altura: number; direita: number; topo: number; fracao: number; folga: number }) {
  const alvo = altura * fracao
  const larguraPais = alvo * proporcaoBrasil() + 2 * folga
  return {
    top: topo,
    right: direita,
    bottom: Math.max(0, Math.round(altura - topo - alvo - 2 * folga)),
    left: Math.max(0, Math.round(largura - direita - larguraPais)),
  }
}

/**
 * Limite de arrasto: o Brasil com folga, para não perder o país de vista.
 * Largo em longitude porque o MapLibre aproxima o zoom até a tela caber no
 * limite: um mapa baixo e largo (1240×420) precisa de ~140° para mostrar o
 * Brasil inteiro.
 */
export const LIMITES_ARRASTO: [[number, number], [number, number]] = [
  [-140, -62],
  [30, 36],
]

/** Cor do fundo (--tr-bg), que o MapLibre não lê de variável CSS. */
const COR_FUNDO = '#061521'

function areaAssinada(anel: Position[]): number {
  let soma = 0
  for (let i = 0; i < anel.length - 1; i++) soma += anel[i][0] * anel[i + 1][1] - anel[i + 1][0] * anel[i][1]
  return soma / 2
}

/** Garante a orientação pedida (anti-horária = área positiva) sem alterar os pontos. */
function orientar(anel: Position[], antiHorario: boolean): Position[] {
  return areaAssinada(anel) > 0 === antiHorario ? anel : [...anel].reverse()
}

/** "Mundo menos o Brasil": retângulo do mundo com o contorno do Brasil como furo. */
export function mascaraMundoMenosBrasil(contorno: FeatureCollection = contornoBrasil as FeatureCollection): FeatureCollection<Polygon> {
  const mundo: Position[] = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ]
  const furos = contorno.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((p) => p[0]) : []))
  const feicao: Feature<Polygon> = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [orientar(mundo, true), ...furos.map((a) => orientar(a, false))] },
  }
  return { type: 'FeatureCollection', features: [feicao] }
}

/** Camada de rótulo de país (source-layer place, class country)? */
function ehRotuloDePais(filtro: unknown): boolean {
  const t = JSON.stringify(filtro ?? '')
  return /"class"/.test(t) && /"country"/.test(t) && !/"!in"/.test(t)
}

/**
 * Foco no Brasil em todos os mapas: máscara escura sobre o resto do mundo
 * (acima do mapa base, abaixo das camadas do site) e só o rótulo de país
 * do Brasil. A máscara some a partir do zoom de cidade, onde o contorno
 * simplificado (1:110m) cortaria a costa.
 */
export function focarNoBrasil(estilo: StyleSpecification): StyleSpecification {
  const layers = estilo.layers.map((camada) => {
    if (camada.type !== 'symbol' || camada['source-layer'] !== 'place' || !ehRotuloDePais(camada.filter)) return camada
    const filtro = ['all', camada.filter, ['==', 'iso_a2', 'BR']] as unknown as FilterSpecification
    return { ...camada, filter: filtro }
  })
  return {
    ...estilo,
    sources: { ...estilo.sources, 'mascara-brasil': { type: 'geojson', data: mascaraMundoMenosBrasil() } },
    layers: [
      ...layers,
      {
        id: 'mascara-brasil',
        type: 'fill',
        source: 'mascara-brasil',
        paint: {
          'fill-color': COR_FUNDO,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, 0.75, 6, 0],
          'fill-antialias': false,
        },
      },
    ],
  }
}
