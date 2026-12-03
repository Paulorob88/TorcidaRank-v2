import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection, Point } from 'geojson'
import contornoBrasil from '../../data/brazil-border.json'
import { carregarEstilo, CENTRO_BRASIL, criarMapa, ZOOM_BRASIL, type GeoJSONSource, type MapaLibre } from '../../lib/maplibre'
import type { Duelo } from '../../services/duelo'

const FONTE = 'duelo'
/** Mesmos valores de --s-lado-a, --s-lado-b e --s-empate (o MapLibre não lê variáveis CSS). */
const COR = { a: '#FFC928', b: '#00D5FF', empate: '#8FA7C2' }

function geojson(duelo: Duelo | null): FeatureCollection<Point> {
  if (!duelo) return { type: 'FeatureCollection', features: [] }
  return {
    type: 'FeatureCollection',
    features: duelo.areas.flatMap((x) => {
      const c = duelo.cidades.get(x.areaId)
      if (!c || c.lat === null || c.lon === null) return []
      return [{ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [c.lon, c.lat] }, properties: { lado: x.lado, total: x.a + x.b } }]
    }),
  }
}

/**
 * "Quem lidera onde" (ux-site §5.5): um círculo por cidade, dourado para o
 * time A, ciano para o B e cinza no empate; o raio cresce com o total.
 * A cor nunca é a única pista: as listas ao lado trazem os mesmos dados.
 */
export function MapaDuelo({ duelo, rotulo, interativo = true, className }: { duelo: Duelo | null; rotulo: string; interativo?: boolean; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<MapaLibre | null>(null)
  const dueloRef = useRef(duelo)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let ativo = true
    let mapa: MapaLibre | null = null
    carregarEstilo().then(
      (estilo) => {
        if (!ativo) return
        mapa = criarMapa({ container, estilo, centro: CENTRO_BRASIL, zoom: ZOOM_BRASIL, interativo })
        const m = mapa
        m.on('load', () => {
          m.addSource('contorno-duelo', { type: 'geojson', data: contornoBrasil as FeatureCollection })
          m.addLayer({ id: 'contorno-duelo', type: 'line', source: 'contorno-duelo', paint: { 'line-color': '#8FA7C2', 'line-width': 1, 'line-opacity': 0.6 } })
          m.addSource(FONTE, { type: 'geojson', data: geojson(dueloRef.current) })
          m.addLayer({
            id: 'duelo-cidades',
            type: 'circle',
            source: FONTE,
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['ln', ['+', 1, ['get', 'total']]], 0, 5, 7, 18],
              'circle-color': ['match', ['get', 'lado'], 'a', COR.a, 'b', COR.b, COR.empate],
              'circle-opacity': 0.85,
              'circle-stroke-color': '#061521',
              'circle-stroke-width': 2,
            },
          })
          mapaRef.current = m
          enquadrar(m, dueloRef.current)
        })
      },
      (e) => {
        console.error('[duelo] estilo', e)
        if (ativo) setErro(true)
      },
    )
    // O container pode mudar de tamanho depois da criação (CSS da rota, folha, rotação do celular).
    const observador = new ResizeObserver(() => mapa?.resize())
    observador.observe(container)

    return () => {
      ativo = false
      observador.disconnect()
      mapaRef.current = null
      mapa?.remove()
    }
  }, [interativo])

  useEffect(() => {
    dueloRef.current = duelo
    const m = mapaRef.current
    m?.getSource<GeoJSONSource>(FONTE)?.setData(geojson(duelo))
    if (m) enquadrar(m, duelo)
  }, [duelo])

  return (
    <div className={`s-mapa${className ? ` ${className}` : ''}`} role="region" aria-label={rotulo}>
      <div ref={containerRef} className="s-mapa__canvas" />
      {erro && (
        <div className="s-mapa__aviso s-aviso s-aviso--erro" role="status">
          Não foi possível carregar o mapa base.
        </div>
      )}
    </div>
  )
}

/** Enquadra as cidades em disputa (sem passar do zoom 6, para manter o contexto do estado). */
function enquadrar(mapa: MapaLibre, duelo: Duelo | null) {
  const pontos = geojson(duelo).features.map((f) => f.geometry.coordinates)
  if (pontos.length === 0) return
  const lons = pontos.map((p) => p[0])
  const lats = pontos.map((p) => p[1])
  mapa.fitBounds(
    [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ],
    { padding: 48, maxZoom: 6, duration: 0 },
  )
}
