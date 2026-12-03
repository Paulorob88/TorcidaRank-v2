import { useCallback, useEffect, useRef, useState } from 'react'
import { Map as MapaLibre, AttributionControl, type GeoJSONSource } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection } from 'geojson'
import contornoBrasil from '../../data/brazil-border.json'
import { Icone } from '../../components/Icone'
import { Marca } from '../../components/Marca'
import type { Sexo } from '../../lib/sexo'
import { buscarHeatmap, type HeatmapFiltros, type HeatmapResultado } from '../../services/heatmap'
import { listarEstados, listarTimes, type Estado, type Time } from '../../services/catalogo'
import { contar } from '../../services/contagem'
import { CartaoZonaQuente, type ZonaQuente } from './CartaoZonaQuente'
import { PainelFiltros } from './PainelFiltros'

const ESTILO_MAPA = `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${import.meta.env.VITE_MAPTILER_KEY}`
const FONTE_HEATMAP = 'torcida-source'
const CAMADA_HEATMAP = 'torcida-heat'
const FONTE_CONTORNO = 'brazil-border-source'
const CAMADA_CONTORNO = 'brazil-border'
const DEBOUNCE_MS = 500
const CENTRO_BRASIL: [number, number] = [-55, -15]
const ZOOM_INICIAL = 3
const ZOOM_ESTADO = 6

const FILTROS_INICIAIS: HeatmapFiltros = { timeId: null, estadoUf: null, sexo: null }

const AVISO_HEATMAP = 'Não foi possível carregar o mapa de calor. Mova o mapa para tentar de novo.'
const AVISO_ESTILO = 'Não foi possível carregar o mapa base. Verifique sua conexão.'

const ROTULO_NIVEL: Record<string, string> = {
  regiao: 'Região',
  estado: 'Estado',
  municipio: 'Município',
  distrito: 'Distrito',
  bairro: 'Bairro',
}

interface ZonaComId extends ZonaQuente {
  id: number
}

/** Ponto com maior total no viewport (mesma regra do _reloadMapData da v1). */
function extrairZonaQuente(resultado: HeatmapResultado): ZonaComId | null {
  let melhor: ZonaComId | null = null
  for (const f of resultado.geojson.features) {
    const p = f.properties
    if (!melhor || p.total > melhor.total) {
      melhor = { id: p.id, nome: p.nome, total: p.total, pontos: 0, nivel: p.nivel || resultado.nivel }
    }
  }
  if (melhor) melhor.pontos = resultado.geojson.features.length
  return melhor
}

export default function MapaPagina() {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<MapaLibre | null>(null)
  const recarregarRef = useRef<() => void>(() => {})
  const filtrosRef = useRef<HeatmapFiltros>(FILTROS_INICIAIS)

  const [aviso, setAviso] = useState<string | null>(null)
  const [nivel, setNivel] = useState('')
  const [zona, setZona] = useState<ZonaComId | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [liderPorZona, setLiderPorZona] = useState<{ chave: string; time: Time | null } | null>(null)
  const [cartaoExpandido, setCartaoExpandido] = useState(true)
  const [painelAberto, setPainelAberto] = useState(false)

  const [times, setTimes] = useState<Time[]>([])
  const [estados, setEstados] = useState<Estado[]>([])
  const [filtros, setFiltros] = useState<HeatmapFiltros>(FILTROS_INICIAIS)

  useEffect(() => {
    listarTimes().then(setTimes, (e) => console.error('[mapa] times', e))
    listarEstados().then(setEstados, (e) => console.error('[mapa] estados', e))
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const mapa = new MapaLibre({
      container,
      style: ESTILO_MAPA,
      center: CENTRO_BRASIL,
      zoom: ZOOM_INICIAL,
      minZoom: 3,
      maxZoom: 12,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
    })
    mapa.touchZoomRotate.disableRotation()
    mapa.addControl(new AttributionControl({ compact: true }), 'top-left')
    mapaRef.current = mapa

    let ativo = true
    let buscando = false
    let pendente = false
    let timer: ReturnType<typeof setTimeout> | undefined

    // Uma busca por vez; pedidos que chegam durante a busca viram um único
    // pendente, executado ao final com o viewport e os filtros do momento.
    async function recarregar() {
      pendente = true
      if (buscando || !mapa.getSource(FONTE_HEATMAP)) return
      buscando = true
      setCarregando(true)
      while (pendente && ativo) {
        pendente = false
        try {
          const limites = mapa.getBounds()
          const resultado = await buscarHeatmap(
            {
              zoom: mapa.getZoom(),
              minLon: limites.getWest(),
              minLat: limites.getSouth(),
              maxLon: limites.getEast(),
              maxLat: limites.getNorth(),
            },
            filtrosRef.current,
          )
          if (!ativo) break
          if (pendente) continue
          await mapa.getSource<GeoJSONSource>(FONTE_HEATMAP)?.setData(resultado.geojson)
          setNivel(resultado.nivel)
          setZona(extrairZonaQuente(resultado))
          setAviso(null)
        } catch (erro) {
          console.error('[heatmap]', erro)
          if (ativo) setAviso(AVISO_HEATMAP)
        }
      }
      buscando = false
      if (ativo) setCarregando(false)
    }
    recarregarRef.current = () => void recarregar()

    mapa.on('error', (evento) => {
      if (mapa.isStyleLoaded()) return
      console.error('[mapa]', evento.error)
      setAviso(AVISO_ESTILO)
    })

    mapa.on('load', () => {
      mapa.addSource(FONTE_HEATMAP, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      // Curvas idênticas às de arena_screen.dart (calibradas em 2026-06-12).
      mapa.addLayer({
        id: CAMADA_HEATMAP,
        type: 'heatmap',
        source: FONTE_HEATMAP,
        paint: {
          'heatmap-weight': [
            'interpolate', ['linear'], ['coalesce', ['to-number', ['get', 'weight']], 0],
            0, 0, 0.001, 0.1, 0.1, 0.35, 0.5, 0.7, 1, 1,
          ],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 0.4, 6, 0.4, 12, 0.3],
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
          'heatmap-radius': [
            'interpolate', ['linear'], ['zoom'],
            3, 8, 5, 7, 7, 22, 9, 24, 11, 22, 12, 20,
          ],
          'heatmap-opacity': 0.65,
        },
      })

      mapa.addSource(FONTE_CONTORNO, {
        type: 'geojson',
        data: contornoBrasil as FeatureCollection,
      })
      mapa.addLayer({
        id: CAMADA_CONTORNO,
        type: 'line',
        source: FONTE_CONTORNO,
        paint: { 'line-color': '#FFC928', 'line-width': 1.2, 'line-opacity': 0.9 },
      })

      void recarregar()
    })

    mapa.on('moveend', () => {
      clearTimeout(timer)
      timer = setTimeout(() => void recarregar(), DEBOUNCE_MS)
    })

    return () => {
      ativo = false
      clearTimeout(timer)
      recarregarRef.current = () => {}
      mapaRef.current = null
      mapa.remove()
    }
  }, [])

  // Líder da zona mais quente: só no nível município e sem filtro de time
  // (stats_contagem filtra por município, não por distrito/bairro).
  const chaveLider =
    zona && zona.nivel === 'municipio' && filtros.timeId === null && times.length > 0
      ? `${zona.id}|${filtros.sexo ?? ''}`
      : null
  const lider = chaveLider !== null && liderPorZona?.chave === chaveLider ? liderPorZona.time : null

  useEffect(() => {
    if (chaveLider === null || !zona) return
    let vigente = true
    contar(['time_id'], { municipioIbgeId: zona.id, sexo: filtros.sexo })
      .then((linhas) => {
        if (!vigente) return
        const topo = linhas.reduce<(typeof linhas)[number] | null>((a, l) => (!a || l.total > a.total ? l : a), null)
        setLiderPorZona({ chave: chaveLider, time: topo ? (times.find((t) => t.id === topo.time_id) ?? null) : null })
      })
      .catch((e) => console.error('[mapa] líder', e))
    return () => {
      vigente = false
    }
  }, [chaveLider, zona, filtros.sexo, times])

  const aplicarFiltros = useCallback((novos: Partial<HeatmapFiltros>) => {
    filtrosRef.current = { ...filtrosRef.current, ...novos }
    setFiltros(filtrosRef.current)
    recarregarRef.current()
  }, [])

  const escolherEstado = useCallback(
    (estado: Estado | null) => {
      aplicarFiltros({ estadoUf: estado?.sigla ?? null })
      if (estado) mapaRef.current?.flyTo({ center: [estado.lon, estado.lat], zoom: ZOOM_ESTADO })
    },
    [aplicarFiltros],
  )

  const voltarAoInicio = () => mapaRef.current?.flyTo({ center: CENTRO_BRASIL, zoom: ZOOM_INICIAL })
  const filtrosAtivos = [filtros.timeId, filtros.estadoUf, filtros.sexo].filter((f) => f !== null).length

  return (
    <div className="mapa">
      <div ref={containerRef} className="mapa__canvas" />
      <div className="mapa__degrade-topo" />

      <header className="mapa__topo">
        <div className="mapa__marca">
          <Marca tamanho={13} />
        </div>
        <div className="mapa__escopo">
          <Icone nome="public" tamanho={14} />
          {ROTULO_NIVEL[nivel] ?? 'Brasil'}
        </div>
      </header>

      <button type="button" className="botao-flutuante mapa__inicio" onClick={voltarAoInicio} aria-label="Voltar ao Brasil inteiro">
        <Icone nome="home" tamanho={20} preenchido />
      </button>

      {painelAberto ? (
        <PainelFiltros
          times={times}
          estados={estados}
          timeId={filtros.timeId}
          estadoSigla={filtros.estadoUf}
          sexo={filtros.sexo}
          onTime={(timeId) => aplicarFiltros({ timeId })}
          onEstado={escolherEstado}
          onSexo={(sexo: Sexo | null) => aplicarFiltros({ sexo })}
          onFechar={() => setPainelAberto(false)}
        />
      ) : (
        <button
          type="button"
          className="botao-flutuante mapa__filtros"
          onClick={() => setPainelAberto(true)}
          aria-label="Abrir filtros"
        >
          <Icone nome="tune" tamanho={20} />
          {filtrosAtivos > 0 && <span className="emblema">{filtrosAtivos}</span>}
        </button>
      )}

      <div className="mapa__rodape">
        {aviso && (
          <div role="status" className="aviso aviso--erro">
            {aviso}
          </div>
        )}
        <CartaoZonaQuente
          zona={zona}
          carregando={carregando}
          lider={lider}
          expandido={cartaoExpandido}
          onAlternar={() => setCartaoExpandido((v) => !v)}
        />
      </div>
    </div>
  )
}
