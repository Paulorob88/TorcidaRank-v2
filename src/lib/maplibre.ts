// MapLibre GL JS 6 no Vite: o worker precisa ser registrado explicitamente,
// senão o mapa falha com "Worker failed to load". Todo código que cria um
// mapa importa o MapLibre por este módulo, garantindo o registro antes.
import { AttributionControl, Map as MapaLibre, setWorkerUrl, type MapOptions, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { traduzirEstilo } from './estiloPt'

setWorkerUrl(workerUrl)

export { AttributionControl, Map as MapaLibre, type GeoJSONSource, type MapLayerMouseEvent } from 'maplibre-gl'

const URL_ESTILO = `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${import.meta.env.VITE_MAPTILER_KEY}`

export const CENTRO_BRASIL: [number, number] = [-54, -15]
export const ZOOM_BRASIL = 3.4

let estiloEmCache: Promise<StyleSpecification> | null = null

/** Estilo do MapTiler já em português (uma busca por sessão). */
export function carregarEstilo(): Promise<StyleSpecification> {
  estiloEmCache ??= fetch(URL_ESTILO)
    .then((r) => {
      if (!r.ok) throw new Error(`estilo do mapa: HTTP ${r.status}`)
      return r.json() as Promise<StyleSpecification>
    })
    .then(traduzirEstilo)
  estiloEmCache.catch(() => {
    estiloEmCache = null
  })
  return estiloEmCache
}

export interface OpcoesMapa {
  container: HTMLElement
  estilo: StyleSpecification
  centro?: [number, number]
  zoom?: number
  /** false: mapa de vitrine (home, painéis), sem capturar rolagem nem arrasto. */
  interativo?: boolean
  minZoom?: number
  maxZoom?: number
}

/**
 * Cria um mapa com o padrão do site: sem rotação nem inclinação, atribuição
 * discreta (sem a pílula branca) e limites de zoom dos níveis do RPC.
 */
export function criarMapa({
  container,
  estilo,
  centro = CENTRO_BRASIL,
  zoom = ZOOM_BRASIL,
  interativo = true,
  minZoom = 2.5,
  maxZoom = 14,
}: OpcoesMapa): MapaLibre {
  const opcoes: MapOptions = {
    container,
    style: estilo,
    center: centro,
    zoom,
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
