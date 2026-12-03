import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPonteiro } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { Icone } from '../../components/Icone'
import { BuscaMapa, type ItemBusca } from '../../components/mapa/BuscaMapa'
import { LegendaCalor } from '../../components/mapa/LegendaCalor'
import { MapaCalor, type PontoMapa } from '../../components/mapa/MapaCalor'
import { CopiarLink } from '../../components/site/CopiarLink'
import { Seletor } from '../../components/site/Seletor'
import { linkRanking } from '../../lib/linksTerritorio'
import { enquadrarBrasil, type MapaLibre } from '../../lib/maplibre'
import { useSeo } from '../../lib/seo'
import { ROTULO_SEXO, type Sexo } from '../../lib/sexo'
import { escreverEstadoMapa, lerEstadoMapa, type EstadoMapaUrl, type NivelSelecao } from '../../lib/urlMapa'
import { useCatalogo } from '../../lib/useCatalogo'
import type { Estado } from '../../services/catalogo'
import type { HeatmapResultado } from '../../services/heatmap'
import {
  BRASIL,
  centroBairro,
  resolverTerritorio,
  resumoTerritorio,
  rotuloTerritorio,
  territorioDoEstado,
  type Territorio,
} from '../../services/territorio'
import { PainelTerritorio, type EstadoResumo } from './PainelTerritorio'
import './explorador.css'

const SEXOS_FILTRO: Sexo[] = ['masculino', 'feminino', 'outro']
const ZOOM_DO_NIVEL: Record<string, number> = { estado: 5.4, municipio: 9.4, distrito: 12.4, bairro: 13.2 }

type AlturaFolha = 'recolhida' | 'media' | 'cheia'
const ORDEM_ALTURA: AlturaFolha[] = ['recolhida', 'media', 'cheia']

export default function Explorador() {
  const [params, setParams] = useSearchParams()
  const { pathname: caminhoDoMapa } = useLocation()
  const url = useMemo(() => lerEstadoMapa(params), [params])
  const { times, estados, timePorId } = useCatalogo()
  const { status, etapa, perfil } = useAuth()
  const mapaRef = useRef<MapaLibre | null>(null)
  const buscaRef = useRef<HTMLInputElement>(null)
  const [visaoInicial] = useState(() => ({ centro: url.centro ?? undefined, zoom: url.zoom ?? undefined, veioDaUrl: url.centro !== null }))

  const timeFiltro = url.time ? (times.find((t) => t.slug === url.time) ?? null) : null
  const filtros = useMemo(
    () => ({ timeId: timeFiltro?.id ?? null, estadoUf: url.uf, sexo: url.sexo }),
    [timeFiltro?.id, url.uf, url.sexo],
  )

  const [territorio, setTerritorio] = useState<{ chave: string; valor: Territorio } | null>(null)
  const [resumo, setResumo] = useState<{ chave: string; estado: EstadoResumo } | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [heat, setHeat] = useState<{ max: number; nivel: string; vazio: boolean }>({ max: 0, nivel: '', vazio: false })
  const [folha, setFolha] = useState<AlturaFolha>('media')
  const [arrasto, setArrasto] = useState<number | null>(null)

  // ── Estado na URL ───────────────────────────────────────────
  const atualizarUrl = useCallback(
    (mudancas: Partial<EstadoMapaUrl>) => {
      setParams((atual) => escreverEstadoMapa({ ...lerEstadoMapa(atual), ...mudancas }), { replace: true })
    },
    [setParams],
  )

  // ── Território (breadcrumb + painel) ────────────────────────
  const chaveTerritorio = url.selecao ? `${url.selecao.nivel}:${url.selecao.id}` : url.uf ? `uf:${url.uf}` : 'brasil'
  const estadoDaUf = url.uf ? (estados.find((e) => e.sigla === url.uf) ?? null) : null

  useEffect(() => {
    const sel = url.selecao
    if (!sel) return
    let vigente = true
    resolverTerritorio(sel.nivel, sel.id).then(
      (t) => vigente && setTerritorio({ chave: `${sel.nivel}:${sel.id}`, valor: t }),
      (e) => {
        console.error('[mapa] território', e)
        if (vigente) setTerritorio({ chave: `${sel.nivel}:${sel.id}`, valor: BRASIL })
      },
    )
    return () => {
      vigente = false
    }
  }, [url.selecao?.nivel, url.selecao?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const territorioAtual: Territorio = url.selecao
    ? territorio?.chave === chaveTerritorio
      ? territorio.valor
      : BRASIL
    : estadoDaUf
      ? territorioDoEstado(estadoDaUf)
      : BRASIL
  const territorioPronto = !url.selecao || territorio?.chave === chaveTerritorio

  const chaveResumo = `${chaveTerritorio}|${filtros.timeId}|${filtros.sexo}|${tentativa}|${territorioPronto}`
  useEffect(() => {
    if (!territorioPronto) return
    let vigente = true
    resumoTerritorio(territorioAtual, { timeId: filtros.timeId, sexo: filtros.sexo }).then(
      (r) => vigente && setResumo({ chave: chaveResumo, estado: { tipo: 'ok', resumo: r } }),
      (e) => {
        console.error('[mapa] resumo', e)
        if (vigente) setResumo({ chave: chaveResumo, estado: { tipo: 'erro' } })
      },
    )
    return () => {
      vigente = false
    }
  }, [chaveResumo]) // eslint-disable-line react-hooks/exhaustive-deps

  const estadoResumo: EstadoResumo = resumo?.chave === chaveResumo ? resumo.estado : { tipo: 'carregando' }

  // Seleção vinda só da URL (link compartilhado sem centro): voa até o território uma vez.
  const voouInicial = useRef(false)
  useEffect(() => {
    if (voouInicial.current || visaoInicial.veioDaUrl || territorioAtual.nivel === 'brasil' || !territorioPronto) return
    const lugar = territorioAtual.bairro ?? territorioAtual.distrito ?? territorioAtual.municipio
    const centro = lugar && lugar.lat !== null && lugar.lon !== null ? ([lugar.lon, lugar.lat] as [number, number]) : territorioAtual.estado ? ([territorioAtual.estado.lon, territorioAtual.estado.lat] as [number, number]) : null
    if (!centro || !mapaRef.current) return
    voouInicial.current = true
    mapaRef.current.flyTo({ center: centro, zoom: ZOOM_DO_NIVEL[territorioAtual.nivel] ?? 6 })
  })

  useSeo(territorioAtual.nivel === 'brasil' ? 'Mapa das torcidas' : `Torcidas em ${rotuloTerritorio(territorioAtual)}`)

  // ── Ações ───────────────────────────────────────────────────
  function voar(centro: [number, number], zoom: number) {
    mapaRef.current?.flyTo({ center: centro, zoom, essential: true })
  }

  function selecionar(nivel: NivelSelecao, id: number, centro: [number, number] | null) {
    atualizarUrl({ selecao: { nivel, id } })
    if (centro) voar(centro, Math.max(ZOOM_DO_NIVEL[nivel], mapaRef.current?.getZoom() ?? 0))
    if (folha === 'recolhida') setFolha('media')
  }

  function irParaEstado(estado: Estado | null) {
    atualizarUrl({ uf: estado?.sigla ?? null, selecao: null })
    if (estado) voar([estado.lon, estado.lat], ZOOM_DO_NIVEL.estado)
    else if (mapaRef.current) enquadrarBrasil(mapaRef.current)
  }

  function aoClicarPonto(p: PontoMapa) {
    if (p.id === null) {
      voar([p.lon, p.lat], Math.max((mapaRef.current?.getZoom() ?? 0) + 2, 12.4))
      return
    }
    if (p.nivel === 'municipio' || p.nivel === 'distrito' || p.nivel === 'bairro') selecionar(p.nivel, p.id, [p.lon, p.lat])
  }

  function aoEscolherBusca(item: ItemBusca) {
    if (item.tipo === 'estado') irParaEstado(item.estado)
    else if (item.tipo === 'time') atualizarUrl({ time: item.time.slug })
    else {
      atualizarUrl({ selecao: { nivel: 'municipio', id: item.municipio.id } })
      resolverTerritorio('municipio', item.municipio.id).then(
        (t) => {
          if (t.municipio?.lat != null && t.municipio.lon != null) voar([t.municipio.lon, t.municipio.lat], ZOOM_DO_NIVEL.municipio)
        },
        (e) => console.error('[mapa] busca', e),
      )
    }
  }

  async function irParaMeuTerritorio() {
    if (!perfil?.bairroId) return
    try {
      const centro = await centroBairro(perfil.bairroId)
      selecionar('bairro', perfil.bairroId, centro)
    } catch (e) {
      console.error('[mapa] meu território', e)
    }
  }

  const aoResultado = useCallback((r: HeatmapResultado) => {
    setHeat({ max: r.stats.maxVisible, nivel: r.nivel, vazio: r.geojson.features.length === 0 })
  }, [])

  // O fim de um movimento do mapa (animação, enquadramento) pode chegar depois de um clique no
  // topo. setParams navega para "?…" relativo a /mapa e desfazia a troca de página: só grava a vista
  // se a URL do navegador ainda é a do mapa.
  const aoMover = useCallback(
    (centro: [number, number], zoom: number) => {
      if (window.location.pathname !== caminhoDoMapa) return
      atualizarUrl({ centro, zoom })
    },
    [atualizarUrl, caminhoDoMapa],
  )

  // ── Folha inferior (celular) ────────────────────────────────
  const inicioArrasto = useRef<{ y: number; altura: number } | null>(null)
  const painelRef = useRef<HTMLElement>(null)

  function alturaPx(a: AlturaFolha): number {
    const h = window.innerHeight
    return a === 'recolhida' ? 132 : a === 'media' ? h * 0.5 : h * 0.88
  }

  function comecarArrasto(e: EventoPonteiro<HTMLButtonElement>) {
    inicioArrasto.current = { y: e.clientY, altura: painelRef.current?.getBoundingClientRect().height ?? alturaPx(folha) }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function moverArrasto(e: EventoPonteiro<HTMLButtonElement>) {
    if (!inicioArrasto.current) return
    const delta = inicioArrasto.current.y - e.clientY
    if (Math.abs(delta) < 6 && arrasto === null) return
    setArrasto(Math.min(Math.max(inicioArrasto.current.altura + delta, 96), window.innerHeight * 0.92))
  }

  function soltarArrasto() {
    const inicio = inicioArrasto.current
    inicioArrasto.current = null
    if (!inicio) return
    if (arrasto === null) {
      // Toque sem arrasto: alterna entre recolhida e média (ou desce da cheia).
      setFolha((a) => (a === 'recolhida' ? 'media' : 'recolhida'))
      return
    }
    const maisPerto = ORDEM_ALTURA.reduce((melhor, a) => (Math.abs(alturaPx(a) - arrasto) < Math.abs(alturaPx(melhor) - arrasto) ? a : melhor), folha)
    setFolha(maisPerto)
    setArrasto(null)
  }

  function teclaAlca(e: React.KeyboardEvent<HTMLButtonElement>) {
    const i = ORDEM_ALTURA.indexOf(folha)
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setFolha(ORDEM_ALTURA[Math.min(i + 1, 2)])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFolha(ORDEM_ALTURA[Math.max(i - 1, 0)])
    }
  }

  // No celular a folha cobre a parte de baixo: o centro do mapa sobe junto com ela.
  function ajustarFolga(m: MapaLibre, a: AlturaFolha) {
    const celular = window.matchMedia('(max-width: 1023px)').matches
    // No celular a legenda flutua no topo do mapa: folga para ela não cobrir o norte do país.
    m.setPadding({ top: celular ? 96 : 0, left: 0, right: 0, bottom: celular ? Math.min(alturaPx(a), window.innerHeight * 0.5) : 0 })
  }

  useEffect(() => {
    if (mapaRef.current) ajustarFolga(mapaRef.current, folha)
  }, [folha]) // eslint-disable-line react-hooks/exhaustive-deps

  function abrirBusca() {
    setFolha('cheia')
    setTimeout(() => buscaRef.current?.focus(), 260)
  }

  // ── Render ──────────────────────────────────────────────────
  const lugarDestaque = territorioAtual.bairro ?? territorioAtual.distrito
  const destaque: [number, number] | null = lugarDestaque && lugarDestaque.lat !== null && lugarDestaque.lon !== null ? [lugarDestaque.lon, lugarDestaque.lat] : null
  const ranking = linkRanking(territorioAtual)
  const logadoCompleto = status === 'autenticado' && etapa === 'completo' && perfil?.bairroId
  const resumoCurto =
    estadoResumo.tipo === 'ok'
      ? `${estadoResumo.resumo.total.toLocaleString('pt-BR')} ${estadoResumo.resumo.total === 1 ? 'torcedor' : 'torcedores'}`
      : estadoResumo.tipo === 'erro'
        ? 'Não foi possível carregar'
        : 'Carregando…'

  return (
    <div className="explorador">
      <h1 className="so-leitor">Mapa das torcidas: {rotuloTerritorio(territorioAtual)}</h1>

      <aside
        ref={painelRef}
        className={`explorador__painel explorador__painel--${folha}${arrasto !== null ? ' explorador__painel--arrastando' : ''}`}
        style={arrasto !== null ? { height: arrasto } : undefined}
        aria-label="Filtros e território"
      >
        <button
          type="button"
          className="explorador__alca"
          aria-label={folha === 'recolhida' ? 'Expandir painel do território' : 'Recolher painel do território'}
          aria-expanded={folha !== 'recolhida'}
          onPointerDown={comecarArrasto}
          onPointerMove={moverArrasto}
          onPointerUp={soltarArrasto}
          onPointerCancel={soltarArrasto}
          onKeyDown={teclaAlca}
        >
          <span aria-hidden="true" />
        </button>

        <div className="explorador__resumo-curto" aria-hidden={folha !== 'recolhida'}>
          <strong>{rotuloTerritorio(territorioAtual)}</strong>
          <span className="s-texto-2">{resumoCurto}</span>
        </div>

        <div className="explorador__rolagem">
          <BuscaMapa estados={estados} times={times} onEscolher={aoEscolherBusca} campoRef={buscaRef} />

          <nav aria-label="Você está em" className="explorador__trilha">
            <ol>
              <li>
                {territorioAtual.nivel === 'brasil' ? (
                  <span aria-current="location">Brasil</span>
                ) : (
                  <button type="button" onClick={() => irParaEstado(null)}>
                    Brasil
                  </button>
                )}
              </li>
              {territorioAtual.estado && (
                <li>
                  {territorioAtual.nivel === 'estado' ? (
                    <span aria-current="location">{territorioAtual.estado.sigla}</span>
                  ) : (
                    <button type="button" onClick={() => irParaEstado(territorioAtual.estado)}>
                      {territorioAtual.estado.sigla}
                    </button>
                  )}
                </li>
              )}
              {territorioAtual.municipio && (
                <li>
                  {territorioAtual.nivel === 'municipio' ? (
                    <span aria-current="location">{territorioAtual.municipio.nome}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const m = territorioAtual.municipio
                        if (m) selecionar('municipio', m.id, m.lat !== null && m.lon !== null ? [m.lon, m.lat] : null)
                      }}
                    >
                      {territorioAtual.municipio.nome}
                    </button>
                  )}
                </li>
              )}
              {(territorioAtual.distrito || territorioAtual.bairro) && (
                <li>
                  <span aria-current="location">{territorioAtual.bairro?.nome ?? territorioAtual.distrito?.nome}</span>
                </li>
              )}
            </ol>
          </nav>

          <fieldset className="explorador__filtros">
            <legend className="s-sobretitulo">Filtros</legend>
            <Seletor rotulo="Time" icone="shield" valor={url.time ?? ''} onMudar={(v) => atualizarUrl({ time: v || null })}>
              <option value="">Todos os times</option>
              {times.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.nome}
                </option>
              ))}
            </Seletor>
            <Seletor
              rotulo="Estado"
              icone="map"
              valor={url.uf ?? ''}
              onMudar={(v) => irParaEstado(estados.find((e) => e.sigla === v) ?? null)}
            >
              <option value="">Brasil inteiro</option>
              {estados.map((e) => (
                <option key={e.id} value={e.sigla}>
                  {e.nome}
                </option>
              ))}
            </Seletor>
            <Seletor
              rotulo="Sexo"
              icone="wc"
              valor={url.sexo ?? ''}
              onMudar={(v) => atualizarUrl({ sexo: (v || null) as Sexo | null })}
              ajuda={url.sexo ? 'Recortes com menos de 5 torcedores ficam ocultos.' : undefined}
            >
              <option value="">Todos</option>
              {SEXOS_FILTRO.map((s) => (
                <option key={s} value={s}>
                  {ROTULO_SEXO[s]}
                </option>
              ))}
            </Seletor>
          </fieldset>

          <PainelTerritorio
            territorio={territorioAtual}
            estado={estadoResumo}
            timePorId={timePorId}
            filtroSexo={url.sexo !== null}
            filtroTime={timeFiltro}
            onTentar={() => setTentativa((n) => n + 1)}
          />

          <div className="explorador__acoes">
            <Link className="s-link-seta" to={ranking.para}>
              {ranking.rotulo}
              <Icone nome="arrow_forward" tamanho={18} />
            </Link>
            <CopiarLink />
          </div>
        </div>
      </aside>

      <div className="explorador__mapa">
        <MapaCalor
          filtros={filtros}
          rotulo={`Mapa de calor das torcidas: ${rotuloTerritorio(territorioAtual)}. O painel ao lado lista os mesmos dados.`}
          centro={visaoInicial.centro}
          zoom={visaoInicial.zoom}
          dica
          destaque={destaque}
          className="explorador__canvas"
          aoCriar={(m) => {
            mapaRef.current = m
            ajustarFolga(m, folha)
            // Sem câmera na URL: o Brasil inteiro, já descontando a folha do celular.
            if (!visaoInicial.veioDaUrl) enquadrarBrasil(m, false)
          }}
          aoResultado={aoResultado}
          aoClicar={aoClicarPonto}
          aoMover={aoMover}
        />

        <div className="explorador__legenda s-cartao s-cartao--flutuante">
          <LegendaCalor maximo={heat.max} nivel={heat.nivel} vazio={heat.vazio} />
        </div>

        <div className="explorador__controles" role="group" aria-label="Controles do mapa">
          <button type="button" className="explorador__botao explorador__botao--busca" aria-label="Buscar" onClick={abrirBusca}>
            <Icone nome="search" tamanho={22} />
          </button>
          <button type="button" className="explorador__botao explorador__botao--desktop" aria-label="Aproximar" onClick={() => mapaRef.current?.zoomIn()}>
            <Icone nome="add" tamanho={22} />
          </button>
          <button type="button" className="explorador__botao explorador__botao--desktop" aria-label="Afastar" onClick={() => mapaRef.current?.zoomOut()}>
            <Icone nome="remove" tamanho={22} />
          </button>
          <button type="button" className="explorador__botao" aria-label="Ver o Brasil inteiro" onClick={() => irParaEstado(null)}>
            <Icone nome="home" tamanho={22} />
          </button>
          {logadoCompleto && (
            <button type="button" className="explorador__botao explorador__botao--meu" aria-label="Ir para o meu território" onClick={() => void irParaMeuTerritorio()}>
              <Icone nome="my_location" tamanho={22} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
