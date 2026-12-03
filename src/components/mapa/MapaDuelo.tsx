import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection, Point } from 'geojson'
import type { ExpressionSpecification } from 'maplibre-gl'
import contornoBrasil from '../../data/brazil-border.json'
import { corDoAnel, EMPATE } from '../../lib/coresComparacao'
import { formatarInteiro } from '../../lib/formatar'
import { carregarEstilo, criarMapa, type GeoJSONSource, type MapaLibre } from '../../lib/maplibre'
import type { Duelo } from '../../services/duelo'

const FONTE = 'duelo'
const CAMADA = 'duelo-cidades'

/** Cor e nome de cada lado: a cor vem de `coresComparacao` (a mesma do resto da página). */
export interface LadosDuelo {
  a: { nome: string; cor: string }
  b: { nome: string; cor: string }
}

interface Dica {
  x: number
  y: number
  cidade: string
  lado: 'a' | 'b' | 'empate'
  a: number
  b: number
}

function geojson(duelo: Duelo | null): FeatureCollection<Point> {
  if (!duelo) return { type: 'FeatureCollection', features: [] }
  return {
    type: 'FeatureCollection',
    features: duelo.areas.flatMap((x) => {
      const c = duelo.cidades.get(x.areaId)
      if (!c || c.lat === null || c.lon === null) return []
      const cidade = c.uf ? `${c.nome} · ${c.uf}` : c.nome
      return [{ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [c.lon, c.lat] }, properties: { lado: x.lado, total: x.a + x.b, a: x.a, b: x.b, cidade } }]
    }),
  }
}

function pintura(lados: LadosDuelo): { 'circle-color': ExpressionSpecification; 'circle-stroke-color': ExpressionSpecification } {
  return {
    'circle-color': ['match', ['get', 'lado'], 'a', lados.a.cor, 'b', lados.b.cor, EMPATE],
    'circle-stroke-color': ['match', ['get', 'lado'], 'a', corDoAnel(lados.a.cor), 'b', corDoAnel(lados.b.cor), corDoAnel(EMPATE)],
  }
}

/**
 * "Quem lidera onde" (ux-site §5.5): um círculo por cidade na cor do time que
 * lidera (cinza no empate), com anel de 2 px para separar do mapa; o raio cresce
 * com o total. A cor nunca é a única pista: a dica de cada círculo diz o time e
 * os números, e a legenda e a tabela trazem os mesmos dados.
 */
export function MapaDuelo({ duelo, lados, rotulo, interativo = true, className }: { duelo: Duelo | null; lados: LadosDuelo; rotulo: string; interativo?: boolean; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<MapaLibre | null>(null)
  const dueloRef = useRef(duelo)
  const ladosRef = useRef(lados)
  const [erro, setErro] = useState(false)
  const [dica, setDica] = useState<Dica | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let ativo = true
    let mapa: MapaLibre | null = null
    carregarEstilo().then(
      (estilo) => {
        if (!ativo) return
        mapa = criarMapa({ container, estilo, interativo })
        const m = mapa
        m.on('load', () => {
          m.addSource('contorno-duelo', { type: 'geojson', data: contornoBrasil as FeatureCollection })
          m.addLayer({ id: 'contorno-duelo', type: 'line', source: 'contorno-duelo', paint: { 'line-color': '#8FA7C2', 'line-width': 1, 'line-opacity': 0.6 } })
          m.addSource(FONTE, { type: 'geojson', data: geojson(dueloRef.current) })
          m.addLayer({
            id: CAMADA,
            type: 'circle',
            source: FONTE,
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['ln', ['+', 1, ['get', 'total']]], 0, 5, 7, 18],
              ...pintura(ladosRef.current),
              'circle-opacity': 0.9,
              'circle-stroke-width': 2,
            },
          })
          const mostrar = (e: { point: { x: number; y: number }; features?: { properties: Record<string, unknown> }[] }) => {
            const p = e.features?.[0]?.properties
            if (!p) return setDica(null)
            setDica({ x: e.point.x, y: e.point.y, cidade: String(p.cidade), lado: p.lado as Dica['lado'], a: Number(p.a), b: Number(p.b) })
          }
          m.on('mousemove', CAMADA, (e) => {
            m.getCanvas().style.cursor = 'default'
            mostrar(e)
          })
          m.on('click', CAMADA, mostrar)
          m.on('mouseleave', CAMADA, () => setDica(null))
          m.on('movestart', () => setDica(null))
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

  const chaveLados = `${lados.a.cor}|${lados.b.cor}`
  useEffect(() => {
    ladosRef.current = lados
    const m = mapaRef.current
    if (!m?.getLayer(CAMADA)) return
    const nova = pintura(lados)
    m.setPaintProperty(CAMADA, 'circle-color', nova['circle-color'])
    m.setPaintProperty(CAMADA, 'circle-stroke-color', nova['circle-stroke-color'])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveLados])

  const lider = dica ? (dica.lado === 'a' ? lados.a : dica.lado === 'b' ? lados.b : null) : null

  return (
    <div className={`s-mapa${className ? ` ${className}` : ''}`} role="region" aria-label={rotulo}>
      <div ref={containerRef} className="s-mapa__canvas" />
      {erro && (
        <div className="s-mapa__aviso s-aviso s-aviso--erro" role="status">
          Não foi possível carregar o mapa base.
        </div>
      )}
      {dica && (
        <div className="s-dica-mapa" style={{ left: dica.x, top: dica.y }} aria-hidden="true">
          <strong>{dica.cidade}</strong>
          <span className="s-dica-mapa__lider">
            <PontoLado cor={lider?.cor ?? EMPATE} />
            {lider ? `${lider.nome} na frente` : 'Empate'}
          </span>
          <span className="s-dica-mapa__placar">
            {lados.a.nome} {formatarInteiro(dica.a)} × {formatarInteiro(dica.b)} {lados.b.nome}
          </span>
        </div>
      )}
    </div>
  )
}

/** Bolinha da legenda e da dica: a cor do lado com o mesmo anel do mapa. */
export function PontoLado({ cor }: { cor: string }) {
  return <span className="s-ponto-lado" style={{ background: cor, borderColor: corDoAnel(cor) }} aria-hidden="true" />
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
