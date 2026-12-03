import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection } from 'geojson'
import contornoBrasil from '../../data/brazil-border.json'
import {
  carregarEstilo,
  criarMapa,
  ehEnquadramentoBrasil,
  enquadrarBrasil,
  type GeoJSONSource,
  type MapaLibre,
  type MapLayerMouseEvent,
} from '../../lib/maplibre'
import { formatarInteiro } from '../../lib/formatar'
import { fatorIntensidade } from '../../lib/heatmapPeso'
import { buscarHeatmap, type HeatmapFiltros, type HeatmapResultado } from '../../services/heatmap'

const FONTE = 'torcida'
const CAMADA_PRESENCA = 'torcida-presenca'
const CAMADA_CALOR = 'torcida-calor'
const CAMADA_ALVO = 'torcida-alvo'
const FONTE_CONTORNO = 'contorno-brasil'
const FONTE_DESTAQUE = 'destaque'
const DEBOUNCE_MS = 350

/**
 * Intensidade por zoom, multiplicada pelo reforço de poucos pontos. No zoom
 * afastado o calor precisa de mais densidade para aparecer no país inteiro.
 * O 'zoom' só pode entrar num interpolate de topo, por isso o fator entra
 * nos valores.
 */
function intensidade(fator: number) {
  return ['interpolate', ['linear'], ['zoom'], 2, 1.4 * fator, 5, 1.1 * fator, 8, 0.8 * fator, 12, 0.6 * fator] as never
}

/** Ponto do heatmap clicado ou sob o cursor. */
export interface PontoMapa {
  nivel: string
  id: number | null
  nome: string
  total: number
  lon: number
  lat: number
}

export interface MapaCalorProps {
  filtros: HeatmapFiltros
  rotulo: string
  className?: string
  /** Sem centro: enquadra o Brasil inteiro. */
  centro?: [number, number]
  zoom?: number
  /** false: vitrine (home, painéis): sem arrasto, zoom nem clique. */
  interativo?: boolean
  /** Tooltip com nome e total ao passar o mouse (desktop). */
  dica?: boolean
  /** Ponto a destacar (meu bairro, "você está no mapa"). */
  destaque?: [number, number] | null
  aoCriar?: (mapa: MapaLibre) => void
  aoResultado?: (resultado: HeatmapResultado) => void
  aoClicar?: (ponto: PontoMapa) => void
  aoMover?: (centro: [number, number], zoom: number) => void
}

function pontoDoEvento(e: MapLayerMouseEvent): PontoMapa | null {
  const f = e.features?.[0]
  if (!f || f.geometry.type !== 'Point') return null
  const p = f.properties as { nivel?: string; id?: number | string | null; nome?: string; total?: number | string }
  const [lon, lat] = f.geometry.coordinates
  const id = p.id === null || p.id === undefined || p.id === '' ? null : Number(p.id)
  return { nivel: p.nivel ?? '', id: Number.isFinite(id) ? id : null, nome: p.nome ?? '', total: Number(p.total ?? 0), lon, lat }
}

/**
 * Mapa de calor das torcidas (ux-site §8): calor com escala log adaptativa,
 * camada de presença por baixo (marca "existe torcida aqui" com qualquer
 * volume) e camada invisível de alvo (44 px) para clique e hover.
 */
export function MapaCalor({
  filtros,
  rotulo,
  className,
  centro,
  zoom,
  interativo = true,
  dica = false,
  destaque = null,
  aoCriar,
  aoResultado,
  aoClicar,
  aoMover,
}: MapaCalorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<MapaLibre | null>(null)
  const recarregarRef = useRef<() => void>(() => {})
  const filtrosRef = useRef(filtros)
  const callbacks = useRef({ aoCriar, aoResultado, aoClicar, aoMover })
  const visaoInicial = useRef({ centro, zoom, interativo })
  const destaqueRef = useRef(destaque)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ponto, setPonto] = useState<(PontoMapa & { x: number; y: number }) | null>(null)

  useEffect(() => {
    callbacks.current = { aoCriar, aoResultado, aoClicar, aoMover }
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let ativo = true
    let mapa: MapaLibre | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    // Sem centro: o mapa abre no Brasil inteiro e volta a enquadrá-lo se o
    // container mudar de tamanho (CSS da rota carregado depois, rotação),
    // até o primeiro movimento que não seja esse enquadramento.
    let noBrasil = visaoInicial.current.centro === undefined

    carregarEstilo().then(
      (estilo) => {
        if (!ativo) return
        const v = visaoInicial.current
        mapa = criarMapa({ container, estilo, centro: v.centro, zoom: v.zoom, interativo: v.interativo })
        mapaRef.current = mapa
        const m = mapa
        let buscando = false
        let pendente = false

        // Uma busca por vez; pedidos durante a busca viram um único pendente.
        async function recarregar() {
          pendente = true
          if (buscando || !m.getSource(FONTE)) return
          buscando = true
          while (pendente && ativo) {
            pendente = false
            try {
              const b = m.getBounds()
              const resultado = await buscarHeatmap(
                { zoom: m.getZoom(), minLon: b.getWest(), minLat: b.getSouth(), maxLon: b.getEast(), maxLat: b.getNorth() },
                filtrosRef.current,
              )
              if (!ativo) break
              if (pendente) continue
              await m.getSource<GeoJSONSource>(FONTE)?.setData(resultado.geojson)
              m.setPaintProperty(CAMADA_CALOR, 'heatmap-intensity', intensidade(fatorIntensidade(resultado.geojson.features.length)))
              setAviso(null)
              callbacks.current.aoResultado?.(resultado)
            } catch (erro) {
              console.error('[heatmap]', erro)
              if (ativo) setAviso('Não foi possível carregar o calor das torcidas. Mova o mapa para tentar de novo.')
            }
          }
          buscando = false
        }
        recarregarRef.current = () => void recarregar()

        m.on('error', (evento) => {
          if (m.isStyleLoaded()) return
          console.error('[mapa]', evento.error)
          setAviso('Não foi possível carregar o mapa base. Verifique sua conexão.')
        })

        m.on('load', () => {
          m.addSource(FONTE_CONTORNO, { type: 'geojson', data: contornoBrasil as FeatureCollection })
          m.addLayer({
            id: 'contorno-brasil',
            type: 'line',
            source: FONTE_CONTORNO,
            paint: { 'line-color': '#FFC928', 'line-width': 1.2, 'line-opacity': 0.85 },
          })
          m.addSource(FONTE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          // Presença: círculo discreto POR BAIXO do calor, sem contorno branco, que
          // esmaece onde o peso é alto (só marca o que o calor sozinho não mostra).
          m.addLayer({
            id: CAMADA_PRESENCA,
            type: 'circle',
            source: FONTE,
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4, 5, 5, 12, 6],
              'circle-color': '#00D5FF',
              'circle-opacity': ['interpolate', ['linear'], ['coalesce', ['get', 'weight'], 0], 0, 0.75, 1, 0.35],
              'circle-stroke-width': 0,
            },
          })
          m.addLayer({
            id: CAMADA_CALOR,
            type: 'heatmap',
            source: FONTE,
            paint: {
              'heatmap-weight': ['interpolate', ['linear'], ['coalesce', ['to-number', ['get', 'weight']], 0], 0, 0, 1, 1],
              'heatmap-intensity': intensidade(1),
              'heatmap-color': [
                'interpolate', ['linear'], ['heatmap-density'],
                0, 'rgba(0,120,255,0)',
                0.05, 'rgba(0,120,255,0.2)',
                0.2, '#0078FF',
                0.4, '#00D5FF',
                0.6, '#FFC928',
                0.8, '#FFE07A',
                1, '#FFFFFF',
              ],
              // Raio: maior no zoom afastado, para uma cidade aparecer como mancha
              // na visão do país; do zoom 7 em diante, a curva calibrada da v1.
              'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 2, 26, 5, 24, 7, 22, 9, 24, 11, 22, 12, 20],
              'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.85, 7, 0.75, 10, 0.65],
            },
          })
          // Alvo invisível de 44 px para clique/hover sobre os pontos.
          m.addLayer({
            id: CAMADA_ALVO,
            type: 'circle',
            source: FONTE,
            paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-stroke-width': 0 },
          })
          m.addSource(FONTE_DESTAQUE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          m.addLayer({
            id: 'destaque-anel',
            type: 'circle',
            source: FONTE_DESTAQUE,
            paint: {
              'circle-radius': 16,
              'circle-color': 'rgba(255,201,40,0.15)',
              'circle-stroke-color': '#FFC928',
              'circle-stroke-width': 2,
            },
          })
          aplicarDestaque(m, destaqueRef.current)
          callbacks.current.aoCriar?.(m)
          void recarregar()
        })

        m.on('movestart', (e) => {
          if (!ehEnquadramentoBrasil(e)) noBrasil = false
        })

        m.on('moveend', () => {
          // Depois de desmontado (map.remove() ainda pode emitir eventos), nada sai daqui.
          if (!ativo) return
          clearTimeout(timer)
          timer = setTimeout(() => void recarregar(), DEBOUNCE_MS)
          const c = m.getCenter()
          callbacks.current.aoMover?.([c.lng, c.lat], m.getZoom())
        })

        if (v.interativo) {
          m.on('click', CAMADA_ALVO, (e) => {
            const p = pontoDoEvento(e)
            if (p) callbacks.current.aoClicar?.(p)
          })
          m.on('mousemove', CAMADA_ALVO, (e) => {
            m.getCanvas().style.cursor = 'pointer'
            const p = pontoDoEvento(e)
            setPonto(p ? { ...p, x: e.point.x, y: e.point.y } : null)
          })
          m.on('mouseleave', CAMADA_ALVO, () => {
            m.getCanvas().style.cursor = ''
            setPonto(null)
          })
        }
      },
      (erro) => {
        console.error('[mapa] estilo', erro)
        if (ativo) setAviso('Não foi possível carregar o mapa base. Verifique sua conexão.')
      },
    )

    // O container pode mudar de tamanho depois da criação (CSS da rota, folha, rotação do celular).
    const observador = new ResizeObserver(() => {
      if (!mapa) return
      mapa.resize()
      if (noBrasil) enquadrarBrasil(mapa, false)
    })
    observador.observe(container)

    return () => {
      ativo = false
      observador.disconnect()
      clearTimeout(timer)
      recarregarRef.current = () => {}
      mapaRef.current = null
      mapa?.remove()
    }
  }, [])

  // Filtros novos → nova busca no mesmo viewport.
  const chaveFiltros = `${filtros.timeId}|${filtros.estadoUf}|${filtros.sexo}`
  useEffect(() => {
    filtrosRef.current = filtros
    recarregarRef.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveFiltros])

  const chaveDestaque = destaque ? destaque.join(',') : ''
  useEffect(() => {
    destaqueRef.current = destaque
    const m = mapaRef.current
    if (m?.getSource(FONTE_DESTAQUE)) aplicarDestaque(m, destaque)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveDestaque])

  return (
    <div className={`s-mapa${className ? ` ${className}` : ''}`} role="region" aria-label={rotulo}>
      <div ref={containerRef} className="s-mapa__canvas" />
      {aviso && (
        <div className="s-mapa__aviso s-aviso s-aviso--erro" role="status">
          {aviso}
        </div>
      )}
      {dica && ponto && (
        <div className="s-dica-mapa" style={{ left: ponto.x, top: ponto.y }} aria-hidden="true">
          <strong>{ponto.nome || 'Sem nome'}</strong>
          {formatarInteiro(ponto.total)} {ponto.total === 1 ? 'torcedor' : 'torcedores'} · clique para detalhes
        </div>
      )}
    </div>
  )
}

function aplicarDestaque(mapa: MapaLibre, ponto: [number, number] | null) {
  mapa.getSource<GeoJSONSource>(FONTE_DESTAQUE)?.setData({
    type: 'FeatureCollection',
    features: ponto ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: ponto }, properties: {} }] : [],
  })
}
