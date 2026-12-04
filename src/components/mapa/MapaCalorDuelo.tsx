import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection } from 'geojson'
import contornoBrasil from '../../data/brazil-border.json'
import { degradeCalor } from '../../lib/coresComparacao'
import { enquadramentoDosDados } from '../../lib/enquadramento'
import { PESO_HEATMAP, RAIO_HEATMAP, intensidadeHeatmap } from '../../lib/heatmapEstilo'
import { denominador, escalaConjunta, fatorIntensidade } from '../../lib/heatmapPeso'
import { carregarEstilo, criarMapa, enquadrarBrasil, type GeoJSONSource, type MapaLibre } from '../../lib/maplibre'
import { buscarHeatmap, pesarComEscala } from '../../services/heatmap'
import type { LadosDuelo } from './PontoLado'

const DEBOUNCE_MS = 350
/** Cada camada a 0,75: forte o bastante para ler, e onde os dois se sobrepõem as cores ainda se misturam. */
const OPACIDADE = 0.75
/** Máscara fora do Brasil igual à da home. */
const OPACIDADE_MASCARA = 0.92
/** Folga em volta da área com torcedores ao enquadrar. */
const FOLGA_DADOS = 48
/** Zoom máximo do enquadramento automático (região metropolitana inteira). */
const ZOOM_MAXIMO_DADOS = 9

export interface EscalaDuelo {
  /** Saturação da escala comum (D): o calor máximo dos dois lados. */
  saturacao: number
}

/**
 * Time × Time em calor (ux-site §8 e decisão de 2026-12-04): dois heatmaps
 * sobrepostos, um por time (heatmap_por_viewport com p_time_id de cada um),
 * cada um no degradê da cor do seu time. Os dois são pesados pela MESMA escala
 * log + p90 (o maior valor visível entre os dois), para a intensidade ser
 * comparável. Abre enquadrado onde os dois times têm torcedores (95% deles, com
 * folga) e o botão "Ver Brasil inteiro" volta ao país todo; a máscara fora do
 * Brasil é a da home (0,92). Mover o mapa refaz as duas consultas; trocar os
 * times enquadra de novo.
 */
export function MapaCalorDuelo({
  timeA,
  timeB,
  lados,
  rotulo,
  className,
  aoEscala,
}: {
  timeA: number
  timeB: number
  lados: LadosDuelo
  rotulo: string
  className?: string
  aoEscala?: (escala: EscalaDuelo) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<MapaLibre | null>(null)
  const recarregarRef = useRef<() => void>(() => {})
  const timesRef = useRef({ a: timeA, b: timeB })
  const ladosRef = useRef(lados)
  const aoEscalaRef = useRef(aoEscala)
  const [aviso, setAviso] = useState<string | null>(null)
  /** Próxima rodada de dados deve enquadrar o mapa nos torcedores (abertura e troca de times). */
  const enquadrarRef = useRef(true)

  useEffect(() => {
    aoEscalaRef.current = aoEscala
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let ativo = true
    let mapa: MapaLibre | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    carregarEstilo().then(
      (estilo) => {
        if (!ativo) return
        mapa = criarMapa({ container, estilo })
        mapaRef.current = mapa
        const m = mapa
        let buscando = false
        let pendente = false

        // Uma rodada por vez (as duas consultas juntas); pedidos no meio viram um pendente.
        async function recarregar() {
          pendente = true
          if (buscando || !m.getSource('calor-a')) return
          buscando = true
          while (pendente && ativo) {
            pendente = false
            try {
              const b = m.getBounds()
              const vista = { zoom: m.getZoom(), minLon: b.getWest(), minLat: b.getSouth(), maxLon: b.getEast(), maxLat: b.getNorth() }
              const { a: idA, b: idB } = timesRef.current
              const [ra, rb] = await Promise.all([
                buscarHeatmap(vista, { timeId: idA, estadoUf: null, sexo: null }),
                buscarHeatmap(vista, { timeId: idB, estadoUf: null, sexo: null }),
              ])
              if (!ativo) break
              if (pendente) continue
              const escala = escalaConjunta({ maxVisivel: ra.stats.maxVisible, p90: ra.stats.p90 }, { maxVisivel: rb.stats.maxVisible, p90: rb.stats.p90 })
              // Reforço de poucos pontos também comum aos dois (pelo total de pontos da vista).
              const fator = fatorIntensidade(ra.geojson.features.length + rb.geojson.features.length)
              await m.getSource<GeoJSONSource>('calor-a')?.setData(pesarComEscala(ra.geojson, escala))
              await m.getSource<GeoJSONSource>('calor-b')?.setData(pesarComEscala(rb.geojson, escala))
              m.setPaintProperty('calor-a', 'heatmap-intensity', intensidadeHeatmap(fator))
              m.setPaintProperty('calor-b', 'heatmap-intensity', intensidadeHeatmap(fator))
              if (enquadrarRef.current) {
                enquadrarRef.current = false
                const pontos = [...ra.geojson.features, ...rb.geojson.features].map((f) => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], total: f.properties.total }))
                const area = enquadramentoDosDados(pontos)
                // O moveend do enquadramento pede a rodada seguinte, já no detalhe da área.
                if (area) m.fitBounds(area, { padding: FOLGA_DADOS, maxZoom: ZOOM_MAXIMO_DADOS, duration: 0 })
              }
              setAviso(null)
              aoEscalaRef.current?.({ saturacao: denominador(escala) })
            } catch (erro) {
              console.error('[comparar] calor', erro)
              if (ativo) setAviso('Não foi possível carregar o calor dos times. Mova o mapa para tentar de novo.')
            }
          }
          buscando = false
        }
        recarregarRef.current = () => void recarregar()

        m.on('load', () => {
          if (m.getLayer('mascara-brasil')) m.setPaintProperty('mascara-brasil', 'fill-opacity', OPACIDADE_MASCARA)
          m.addSource('contorno-duelo-calor', { type: 'geojson', data: contornoBrasil as FeatureCollection })
          m.addLayer({ id: 'contorno-duelo-calor', type: 'line', source: 'contorno-duelo-calor', paint: { 'line-color': '#8FA7C2', 'line-width': 1, 'line-opacity': 0.6 } })
          for (const lado of ['a', 'b'] as const) {
            m.addSource(`calor-${lado}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
            m.addLayer({
              id: `calor-${lado}`,
              type: 'heatmap',
              source: `calor-${lado}`,
              paint: {
                'heatmap-weight': PESO_HEATMAP,
                'heatmap-intensity': intensidadeHeatmap(1),
                'heatmap-color': degradeCalor(ladosRef.current[lado].cor) as never,
                'heatmap-radius': RAIO_HEATMAP,
                'heatmap-opacity': OPACIDADE,
              },
            })
          }
          void recarregar()
        })

        m.on('moveend', () => {
          if (!ativo) return
          clearTimeout(timer)
          timer = setTimeout(() => void recarregar(), DEBOUNCE_MS)
        })
      },
      (e) => {
        console.error('[comparar] estilo', e)
        if (ativo) setAviso('Não foi possível carregar o mapa base.')
      },
    )
    const observador = new ResizeObserver(() => mapa?.resize())
    observador.observe(container)
    return () => {
      ativo = false
      clearTimeout(timer)
      observador.disconnect()
      recarregarRef.current = () => {}
      mapaRef.current = null
      mapa?.remove()
    }
  }, [])

  // Outros times: nova rodada no mesmo enquadramento.
  useEffect(() => {
    timesRef.current = { a: timeA, b: timeB }
    enquadrarRef.current = true
    // Times novos: o quadro anterior pode não conter os torcedores deles; a consulta parte do Brasil inteiro.
    const m = mapaRef.current
    if (m?.loaded()) enquadrarBrasil(m, false)
    recarregarRef.current()
  }, [timeA, timeB])

  // Cores novas (troca ou inversão dos times).
  const chaveCores = `${lados.a.cor}|${lados.b.cor}`
  useEffect(() => {
    ladosRef.current = lados
    const m = mapaRef.current
    for (const lado of ['a', 'b'] as const) if (m?.getLayer(`calor-${lado}`)) m.setPaintProperty(`calor-${lado}`, 'heatmap-color', degradeCalor(lados[lado].cor) as never)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCores])

  return (
    <div className={`s-mapa${className ? ` ${className}` : ''}`} role="region" aria-label={rotulo}>
      <div ref={containerRef} className="s-mapa__canvas" />
      <button
        type="button"
        className="s-botao s-botao--secundario s-botao--pequeno s-mapa__brasil"
        onClick={() => {
          const m = mapaRef.current
          if (m) enquadrarBrasil(m)
        }}
      >
        Ver Brasil inteiro
      </button>
      {aviso && (
        <div className="s-mapa__aviso s-aviso s-aviso--erro" role="status">
          {aviso}
        </div>
      )}
    </div>
  )
}
