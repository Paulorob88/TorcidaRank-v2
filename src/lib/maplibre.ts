// MapLibre GL JS 6 no Vite: o worker precisa ser registrado explicitamente,
// senão o mapa falha com "Worker failed to load". Todo código que cria um
// mapa importa o MapLibre por este módulo, garantindo o registro antes.
import { AttributionControl, Map as MapaLibre, setWorkerUrl, type MapOptions, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { traduzirEstilo } from './estiloPt'
import { BOUNDS_BRASIL, focarNoBrasil, LIMITES_ARRASTO } from './focoBrasil'

setWorkerUrl(workerUrl)

export { AttributionControl, Map as MapaLibre, type GeoJSONSource, type MapLayerMouseEvent } from 'maplibre-gl'

const URL_ESTILO = `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${import.meta.env.VITE_MAPTILER_KEY}`

/** Folga do enquadramento do Brasil (px), além do padding do próprio mapa. */
export const FOLGA_BRASIL = 24

/** Marca dos eventos de movimento disparados por enquadrarBrasil. */
export const MOVIMENTO_BRASIL = { enquadramentoBrasil: true }

/** Câmera que mostra o Brasil inteiro (respeita o padding atual do mapa). */
export function enquadrarBrasil(mapa: MapaLibre, animar = true): void {
  mapa.fitBounds(BOUNDS_BRASIL, { padding: FOLGA_BRASIL, duration: animar ? 1200 : 0, essential: true }, MOVIMENTO_BRASIL)
}

/** O evento de movimento veio de enquadrarBrasil? */
export function ehEnquadramentoBrasil(evento: object): boolean {
  return 'enquadramentoBrasil' in evento
}

let estiloEmCache: Promise<StyleSpecification> | null = null

/** Estilo do MapTiler já em português e com foco no Brasil (uma busca por sessão). */
export function carregarEstilo(): Promise<StyleSpecification> {
  estiloEmCache ??= fetch(URL_ESTILO)
    .then((r) => {
      if (!r.ok) throw new Error(`estilo do mapa: HTTP ${r.status}`)
      return r.json() as Promise<StyleSpecification>
    })
    .then((e) => focarNoBrasil(traduzirEstilo(e)))
  estiloEmCache.catch(() => {
    estiloEmCache = null
  })
  return estiloEmCache
}

export interface OpcoesMapa {
  container: HTMLElement
  estilo: StyleSpecification
  /** Sem centro: enquadra o Brasil inteiro. */
  centro?: [number, number]
  zoom?: number
  /** false: mapa de vitrine (home, painéis), sem capturar rolagem nem arrasto. */
  interativo?: boolean
  minZoom?: number
  maxZoom?: number
}

/**
 * Cria um mapa com o padrão do site: sem rotação nem inclinação, atribuição
 * discreta (sem a pílula branca), limites de zoom dos níveis do RPC e
 * arrasto limitado ao entorno do Brasil.
 */
export function criarMapa({
  container,
  estilo,
  centro,
  zoom,
  interativo = true,
  minZoom = 2,
  maxZoom = 14,
}: OpcoesMapa): MapaLibre {
  const opcoes: MapOptions = {
    container,
    style: estilo,
    ...(centro ? { center: centro, zoom: zoom ?? 4 } : { bounds: BOUNDS_BRASIL, fitBoundsOptions: { padding: FOLGA_BRASIL } }),
    maxBounds: LIMITES_ARRASTO,
    minZoom,
    maxZoom,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: false,
    interactive: interativo,
    cooperativeGestures: false,
  }
  const mapa = new MapaLibre(opcoes)
  if (interativo) mapa.touchZoomRotate.disableRotation()
  mapa.addControl(new AttributionControl({ compact: false }), 'bottom-right')
  return mapa
}
