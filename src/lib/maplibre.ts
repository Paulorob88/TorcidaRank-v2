// MapLibre GL JS 6 no Vite: o worker precisa ser registrado explicitamente,
// senão o mapa falha com "Worker failed to load". Todo código que cria um
// mapa importa o MapLibre por este módulo, garantindo o registro antes.
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

export { AttributionControl, Map as MapaLibre, type GeoJSONSource } from 'maplibre-gl'
