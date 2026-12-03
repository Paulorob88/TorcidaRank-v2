import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { Icone } from '../../components/Icone'
import { RankingBarras, type LinhaRankingBarras } from '../../components/RankingBarras'
import { MapaCalor } from '../../components/mapa/MapaCalor'
import { MapaDuelo, PontoLado } from '../../components/mapa/MapaDuelo'
import { BotaoGoogle } from '../../components/conta/BotaoGoogle'
import { ErroCarga, Esqueleto, Vazio } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { SeloAoVivo } from '../../components/site/SeloAoVivo'
import { Seletor } from '../../components/site/Seletor'
import { coresComparacao, EMPATE } from '../../lib/coresComparacao'
import { formatarInteiro } from '../../lib/formatar'
import { rotuloTorcedores } from '../../lib/lideranca'
import { BOUNDS_BRASIL } from '../../lib/focoBrasil'
import { enquadrarBrasil, type MapaLibre } from '../../lib/maplibre'
import { useSeo } from '../../lib/seo'
import { useMidia } from '../../lib/useMidia'
import { useCatalogo } from '../../lib/useCatalogo'
import type { Time } from '../../services/catalogo'
import { contar } from '../../services/contagem'
import { buscarDuelo, timesMaisTorcedores, type Duelo } from '../../services/duelo'
import { buscarRanking, type EntradaRanking, type NivelRanking } from '../../services/ranking'
import { totaisPorTime } from '../../services/times'
import './home.css'

const FILTROS_HERO = { timeId: null, estadoUf: null, sexo: null }
const SEM_FILTRO = { timeId: null, sexo: null, estadoDbId: null }

type Carga<T> = { tipo: 'carregando' } | { tipo: 'erro' } | { tipo: 'ok'; valor: T }

interface Rankings {
  estado: EntradaRanking[]
  municipio: EntradaRanking[]
  bairro: EntradaRanking[]
}

interface DadosDuelo {
  a: Time
  b: Time
  duelo: Duelo
}

function useCarga<T>(carregar: () => Promise<T>, tentativa: number): Carga<T> {
  const [estado, setEstado] = useState<{ tentativa: number; carga: Carga<T> }>({ tentativa: -1, carga: { tipo: 'carregando' } })
  useEffect(() => {
    let vigente = true
    carregar().then(
      (valor) => vigente && setEstado({ tentativa, carga: { tipo: 'ok', valor } }),
      (e) => {
        console.error('[home]', e)
        if (vigente) setEstado({ tentativa, carga: { tipo: 'erro' } })
      },
    )
    return () => {
      vigente = false
    }
  }, [tentativa]) // eslint-disable-line react-hooks/exhaustive-deps
  return estado.tentativa === tentativa ? estado.carga : { tipo: 'carregando' }
}

/** Total de torcedores cadastrados (selo "Ao vivo"). */
type Totais = number

async function carregarTotais(): Promise<Totais> {
  const linhas = await contar(['time_id'])
  return linhas.reduce((s, l) => s + l.total, 0)
}

async function carregarRankings(): Promise<Rankings> {
  const [estado, municipio, bairro] = await Promise.all([
    buscarRanking('estado', SEM_FILTRO),
    buscarRanking('municipio', SEM_FILTRO),
    buscarRanking('bairro', SEM_FILTRO),
  ])
  return { estado: estado.slice(0, 5), municipio: municipio.slice(0, 5), bairro: bairro.slice(0, 5) }
}

export default function Home() {
  useSeo(null, 'Veja onde cada torcida domina no Brasil, do estado ao bairro. Marque seu território com o seu CEP e veja quem lidera cada cidade.')
  const [tentativa, setTentativa] = useState(0)
  const totais = useCarga(carregarTotais, tentativa)
  const rankings = useCarga(carregarRankings, tentativa)
  const porTime = useCarga(totaisPorTime, tentativa) // stats_contagem agrupado por time_id
  const { times, timePorId } = useCatalogo()
  // Um só bloco "Ranking de times": no desktop no painel de vidro à direita do hero, no celular logo depois dele.
  const desktop = useMidia('(min-width: 1024px)')
  const rankingTimes = <CartaoRankingTimes carga={porTime} timePorId={timePorId} vidro={desktop} onTentar={() => setTentativa((n) => n + 1)} />

  return (
    <div className="home">
      <Hero totais={totais} rankingTimes={desktop ? rankingTimes : null} />
      {!desktop && <div className="s-container home-times-celular">{rankingTimes}</div>}
      <SecaoRanking rankings={rankings} timePorId={timePorId} onTentar={() => setTentativa((n) => n + 1)} />
      <SecaoDuelo times={times} timePorId={timePorId} />
      <ComoFunciona />
    </div>
  )
}

// ── Hero ─────────────────────────────────────────────────────

const PASSO_VOO_MS = 8000
const DURACAO_VOO_MS = 4500
/** Voo do hero: Brasil → São Paulo → Rio de Janeiro → Brasil (null = Brasil inteiro). */
const PARADAS_VOO: ({ centro: [number, number]; zoom: number } | null)[] = [
  null,
  { centro: [-46.633, -23.55], zoom: 9 },
  { centro: [-43.21, -22.9], zoom: 9.4 },
]

/**
 * Mapa base do hero: estados com rótulo sutil, cidades só no zoom (SP/RJ),
 * sem nomes de países, e máscara de 0.92 na cor do fundo para nada fora do
 * Brasil aparecer.
 */
function prepararMapaHero(m: MapaLibre) {
  for (const camada of m.getStyle().layers ?? []) {
    if (camada.type !== 'symbol') continue
    const fonte = (camada as { 'source-layer'?: string })['source-layer']
    if (fonte !== 'place') continue
    if (/^(Country|Continent)/.test(camada.id)) m.setLayoutProperty(camada.id, 'visibility', 'none')
    else if (/^State/.test(camada.id)) {
      // O Brasil inteiro no hero fica perto do zoom 2,8; a camada original só começa no 3.
      m.setLayerZoomRange(camada.id, 2, 9)
      m.setLayoutProperty(camada.id, 'text-size', ['interpolate', ['linear'], ['zoom'], 2, 9, 6, 11])
      m.setPaintProperty(camada.id, 'text-opacity', 0.55)
    }
    else m.setLayerZoomRange(camada.id, 7, 24)
  }
  if (m.getLayer('mascara-brasil')) m.setPaintProperty('mascara-brasil', 'fill-opacity', 0.92)
  m.scrollZoom.disable() // não sequestra a rolagem da página
  // No celular o mapa fica atrás do texto: arrastar com um dedo rolaria o mapa em vez da página.
  if (!window.matchMedia('(min-width: 1024px)').matches) m.dragPan.disable()
}

/** Borda direita do que está escrito no elemento (a caixa de um parágrafo vai além da linha mais longa). */
function fimDoConteudo(el: Element): number {
  const faixa = document.createRange()
  faixa.selectNodeContents(el)
  return faixa.getBoundingClientRect().right
}

/** Brasil no vão entre o texto (esquerda) e o painel ancorado à direita; no celular, nos 55% de cima. */
function ajustarPaddingHero(m: MapaLibre, texto: HTMLElement | null, painel: HTMLElement | null) {
  if (window.matchMedia('(min-width: 1024px)').matches) {
    // Largura da coluna de texto: subtítulo (44 caracteres), botão e link. O selo e o título não entram:
    // o fim do título em 2 linhas passa da coluna, mas fica sobre o scrim.
    const esquerda = texto ? Math.round(Math.max(...[...texto.querySelectorAll('.home-hero__apoio, .home-hero__acao, .home-hero__explorar')].map(fimDoConteudo))) : Math.round(window.innerWidth * 0.4)
    const direita = painel ? Math.round(painel.getBoundingClientRect().width) : 400
    m.setPadding({ top: 64, bottom: 0, left: esquerda, right: direita })
  } else {
    m.setPadding({ top: 72, left: 16, right: 16, bottom: Math.round(m.getContainer().clientHeight * 0.06) })
  }
}

function Hero({ totais, rankingTimes }: { totais: Carga<Totais>; rankingTimes: ReactNode }) {
  const mapaRef = useRef<MapaLibre | null>(null)
  const textoRef = useRef<HTMLDivElement | null>(null)
  const painelRef = useRef<HTMLDivElement | null>(null)
  const [pausado, setPausado] = useState(false)
  const [mapaPronto, setMapaPronto] = useState(false)

  const aoCriar = useCallback((m: MapaLibre) => {
    mapaRef.current = m
    prepararMapaHero(m)
    ajustarPaddingHero(m, textoRef.current, painelRef.current)
    enquadrarBrasil(m, false)
    setMapaPronto(true)
  }, [])

  useEffect(() => {
    let quadro = 0
    function aoRedimensionar() {
      cancelAnimationFrame(quadro)
      quadro = requestAnimationFrame(() => {
        const m = mapaRef.current
        if (m) ajustarPaddingHero(m, textoRef.current, painelRef.current)
      })
    }
    window.addEventListener('resize', aoRedimensionar)
    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('resize', aoRedimensionar)
    }
  }, [])

  // Voo lento e contínuo (ux-site §5.1): 8 s por parada, pausado no hover/foco
  // e desligado com prefers-reduced-motion.
  useEffect(() => {
    if (!mapaPronto || pausado) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let i = 0
    const t = setInterval(() => {
      const m = mapaRef.current
      if (!m) return
      i = (i + 1) % PARADAS_VOO.length
      const p = PARADAS_VOO[i]
      if (p) m.flyTo({ center: p.centro, zoom: p.zoom, duration: DURACAO_VOO_MS, curve: 1.2, essential: false })
      else m.fitBounds(BOUNDS_BRASIL, { padding: 24, duration: DURACAO_VOO_MS, essential: false })
    }, PASSO_VOO_MS)
    return () => clearInterval(t)
  }, [mapaPronto, pausado])

  const vazio = totais.tipo === 'ok' && totais.valor === 0

  return (
    <section
      className="home-hero"
      aria-labelledby="home-titulo"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      onTouchStart={() => setPausado(true)}
    >
      <div className="home-hero__mapa">
        <MapaCalor
          filtros={FILTROS_HERO}
          rotulo="Mapa de calor das torcidas no Brasil, ao vivo. O Ranking de times traz os mesmos dados."
          aoCriar={aoCriar}
        />
        <div className="home-hero__zoom">
          <button type="button" className="s-botao-icone" aria-label="Aproximar o mapa" onClick={() => mapaRef.current?.zoomIn()}>
            <Icone nome="add" tamanho={20} />
          </button>
          <button type="button" className="s-botao-icone" aria-label="Afastar o mapa" onClick={() => mapaRef.current?.zoomOut()}>
            <Icone nome="remove" tamanho={20} />
          </button>
        </div>
      </div>

      <div className="s-container home-hero__conteudo">
        <div className="home-hero__texto" ref={textoRef}>
          <p className="home-hero__ao-vivo" aria-live="polite">
            <SeloAoVivo>
              {totais.tipo === 'ok' && !vazio && ` · ${rotuloTorcedores(totais.valor)}`}
              {vazio && ' · Seja o primeiro torcedor do mapa'}
              {totais.tipo === 'erro' && ' · totais indisponíveis agora'}
            </SeloAoVivo>
          </p>
          <h1 id="home-titulo" className="home-hero__titulo">
            <span className="home-hero__linha">Qual é o seu</span>{' '}
            <span className="home-hero__linha s-gold">
              <span className="home-hero__parte">time do</span> <span className="home-hero__parte">coração?</span>
            </span>
          </h1>
          <p className="home-hero__apoio">Veja onde cada torcida domina no Brasil, do estado ao bairro.</p>
          <AcaoHero />
          <Link className="s-link-seta home-hero__explorar" to="/mapa">
            Explorar o mapa
            <Icone nome="arrow_forward" tamanho={18} />
          </Link>
        </div>
      </div>

      {rankingTimes && (
        <div className="home-hero__painel" ref={painelRef}>
          {rankingTimes}
        </div>
      )}
    </section>
  )
}

/** CTA do hero: "Continuar com Google" para o visitante; para quem já entrou, o próximo passo. */
function AcaoHero() {
  const { status, etapa, perfil } = useAuth()
  const [erro, setErro] = useState<string | null>(null)

  if (status === 'autenticado') {
    return (
      <div className="home-hero__acao">
        {etapa === 'completo' ? (
          <Link className="s-botao s-botao--primario home-hero__botao" to={perfil?.bairroId ? `/mapa?sel=bairro:${perfil.bairroId}` : '/mapa'}>
            <Icone nome="my_location" tamanho={20} />
            Ver meu território
          </Link>
        ) : (
          <Link className="s-botao s-botao--primario home-hero__botao" to={ROTA_ETAPA[etapa]}>
            Completar cadastro
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="home-hero__acao">
      <BotaoGoogle variante="primario" className="home-hero__botao" onErro={setErro} />
      {erro && (
        <p className="s-campo__erro" role="alert">
          {erro}
        </p>
      )}
      <p className="home-hero__micro">Grátis, com sua conta Gmail. Seu endereço nunca aparece para ninguém.</p>
    </div>
  )
}

// ── Ranking de times (primeira tela) ─────────────────────────

function CartaoRankingTimes({ carga, timePorId, vidro, onTentar }: { carga: Carga<Map<number, number>>; timePorId: Map<number, Time>; vidro: boolean; onTentar: () => void }) {
  const linhas: LinhaRankingBarras[] =
    carga.tipo === 'ok'
      ? [...carga.valor].map(([id, total]) => {
          const time = timePorId.get(id) ?? null
          return { id, total, time, nome: time?.nome ?? 'Time' }
        })
      : []
  const comTorcida = linhas.some((l) => l.total > 0)
  // Painel do desktop: todos os times com torcida numa lista que rola entre o cabeçalho e o rodapé,
  // com esmaecimento nas bordas (o de cima só depois de rolar). Celular: top 10 e o link.
  const [rolagem, setRolagem] = useState({ rolou: false, noFim: true })
  const medirRolagem = useCallback((lista: HTMLDivElement | null) => {
    if (!lista) return
    const rolou = lista.scrollTop > 1
    const noFim = lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 1
    setRolagem((atual) => (atual.rolou === rolou && atual.noFim === noFim ? atual : { rolou, noFim }))
  }, [])
  return (
    <section className={`s-cartao home-times${vidro ? ' s-cartao--flutuante' : ''}`} aria-labelledby="home-times-titulo">
      <header className="home-times__cabecalho">
        <div className="home-times__linha-titulo">
          <h2 id="home-times-titulo" className="home-times__titulo">
            Ranking de times
          </h2>
          <SeloAoVivo />
        </div>
        <p className="home-times__sub">Torcedores cadastrados no Brasil</p>
      </header>
      {carga.tipo === 'carregando' && <Esqueleto altura={96} raio={12} />}
      {carga.tipo === 'erro' && <ErroCarga mensagem="Não foi possível carregar o ranking de times." onTentar={onTentar} />}
      {carga.tipo === 'ok' && !comTorcida && (
        <Vazio
          icone="emoji_events"
          titulo="Nenhum time no placar ainda"
          acao={
            <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
              Continuar com Google
            </Link>
          }
        >
          O primeiro torcedor coloca o seu time no topo.
        </Vazio>
      )}
      {carga.tipo === 'ok' && comTorcida && (
        vidro ? (
          <div
            className={`home-times__lista${rolagem.rolou ? ' home-times__lista--rolou' : ''}${rolagem.noFim ? '' : ' home-times__lista--mais'}`}
            ref={medirRolagem}
            onScroll={(e) => medirRolagem(e.currentTarget)}
            tabIndex={0}
            role="region"
            aria-label="Ranking de times, role para ver todos"
          >
            <RankingBarras itens={linhas} limite={linhas.length} rotulo="Ranking de times por torcedores cadastrados no Brasil" />
          </div>
        ) : (
          <RankingBarras itens={linhas} rotulo="Ranking de times por torcedores cadastrados no Brasil" />
        )
      )}
      <footer className="home-times__rodape">
        <Link className="s-link-seta" to="/ranking">
          Ver ranking completo
          <Icone nome="arrow_forward" tamanho={16} />
        </Link>
      </footer>
    </section>
  )
}

// ── Ranking ao vivo ──────────────────────────────────────────

const TITULO_NIVEL: Record<NivelRanking, string> = { estado: 'Estados', municipio: 'Cidades', bairro: 'Bairros' }

function linkArea(nivel: NivelRanking, e: EntradaRanking): string {
  if (nivel === 'estado') return `/mapa?uf=${e.contexto ?? ''}`
  return `/mapa?sel=${nivel}:${e.id}`
}

function SecaoRanking({ rankings, timePorId, onTentar }: { rankings: Carga<Rankings>; timePorId: Map<number, Time>; onTentar: () => void }) {
  return (
    <section className="s-secao" aria-labelledby="home-ranking">
      <div className="s-container">
        <div className="s-cabecalho-secao">
          <div>
            <p className="s-titulo-ao-vivo">
              <span className="s-sobretitulo">Ranking</span>
              <SeloAoVivo />
            </p>
            <h2 id="home-ranking" className="s-h2">
              Onde cada torcida é maior
            </h2>
          </div>
          <Link className="s-link-seta" to="/ranking">
            Ver ranking completo
            <Icone nome="arrow_forward" tamanho={18} />
          </Link>
        </div>

        {rankings.tipo === 'erro' ? (
          <ErroCarga onTentar={onTentar} />
        ) : (
          <div className="home-rankings">
            {(['estado', 'municipio', 'bairro'] as const).map((nivel) => (
              <article key={nivel} className="s-cartao home-rankings__cartao" aria-labelledby={`home-ranking-${nivel}`}>
                <h3 id={`home-ranking-${nivel}`} className="s-h3 s-cartao__titulo">
                  {TITULO_NIVEL[nivel]}
                </h3>
                {rankings.tipo === 'carregando' && (
                  <div className="home-rankings__lista" aria-busy="true">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Esqueleto key={i} altura={40} raio={10} />
                    ))}
                  </div>
                )}
                {rankings.tipo === 'ok' && rankings.valor[nivel].length === 0 && (
                  <Vazio icone="add_location_alt" titulo="Ninguém por aqui ainda" />
                )}
                {rankings.tipo === 'ok' && rankings.valor[nivel].length > 0 && (
                  <ol className="home-rankings__lista">
                    {rankings.valor[nivel].map((e, i) => {
                      const lider = e.times[0] ? (timePorId.get(e.times[0].timeId) ?? null) : null
                      return (
                        <li key={e.id}>
                          <Link className="home-rankings__linha" to={linkArea(nivel, e)}>
                            <span className={`home-rankings__pos s-num${i < 3 ? ` home-rankings__pos--${i + 1}` : ''}`}>{i + 1}</span>
                            <Monograma time={lider} tamanho={28} decorativo />
                            <span className="home-rankings__nome">
                              <span className="s-time__nome">{e.nome}</span>
                              {nivel !== 'estado' && e.contexto && <span className="s-legenda">{e.contexto}</span>}
                            </span>
                            <span className="s-num">{formatarInteiro(e.total)}</span>
                          </Link>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// ── Time × Time ──────────────────────────────────────────────

function SecaoDuelo({ times, timePorId }: { times: Time[]; timePorId: Map<number, Time> }) {
  const navegar = useNavigate()
  const [carga, setCarga] = useState<Carga<DadosDuelo | null>>({ tipo: 'carregando' })
  const [escolhaA, setEscolhaA] = useState('')
  const [escolhaB, setEscolhaB] = useState('')
  const prontos = timePorId.size > 0

  useEffect(() => {
    if (!prontos) return
    let vigente = true
    timesMaisTorcedores(2)
      .then(async (topo) => {
        if (topo.length < 2) return null
        const a = timePorId.get(topo[0].timeId)
        const b = timePorId.get(topo[1].timeId)
        if (!a || !b) return null
        return { a, b, duelo: await buscarDuelo(a.id, b.id) }
      })
      .then(
        (valor) => vigente && setCarga({ tipo: 'ok', valor }),
        (e) => {
          console.error('[home] duelo', e)
          if (vigente) setCarga({ tipo: 'erro' })
        },
      )
    return () => {
      vigente = false
    }
  }, [prontos]) // eslint-disable-line react-hooks/exhaustive-deps

  const dados = carga.tipo === 'ok' ? carga.valor : null
  const cores = dados ? coresComparacao(dados.a, dados.b) : null

  return (
    <section className="s-secao" aria-labelledby="home-duelo">
      <div className="s-container">
        <div className="s-cabecalho-secao">
          <div>
            <p className="s-sobretitulo">Time × Time</p>
            <h2 id="home-duelo" className="s-h2">
              {dados ? `${dados.a.nome} × ${dados.b.nome}` : 'Quem lidera onde'}
            </h2>
          </div>
          <Link className="s-botao s-botao--secundario" to={dados ? `/comparar?a=${dados.a.slug}&b=${dados.b.slug}` : '/comparar'}>
            Comparar outros times
          </Link>
        </div>

        {carga.tipo === 'carregando' && <Esqueleto altura={320} raio={16} />}
        {carga.tipo === 'erro' && <ErroCarga />}

        {carga.tipo === 'ok' && dados && (
          <div className="home-duelo" style={{ '--s-lado-a': cores?.a, '--s-lado-b': cores?.b } as CSSProperties}>
            <MapaDuelo
              duelo={dados.duelo}
              lados={{ a: { nome: dados.a.nome, cor: cores?.a ?? EMPATE }, b: { nome: dados.b.nome, cor: cores?.b ?? EMPATE } }}
              interativo={false}
              className="home-duelo__mapa"
              rotulo={`Mapa das cidades: um círculo por cidade na cor de ${dados.a.nome} onde ele tem mais torcedores, na cor de ${dados.b.nome} onde ele tem mais, cinza no empate.`}
            />
            <div className="home-duelo__placar">
              <div className="home-duelo__lado home-duelo__lado--a">
                <Monograma time={dados.a} tamanho={64} decorativo />
                <p className="s-h3">{dados.a.nome}</p>
                <p className="s-numero">{formatarInteiro(dados.duelo.totalA)}</p>
                <p className="s-legenda">torcedores · lidera em {dados.duelo.cidadesA} {dados.duelo.cidadesA === 1 ? 'cidade' : 'cidades'}</p>
              </div>
              <span className="home-duelo__x" aria-hidden="true">
                ×
              </span>
              <div className="home-duelo__lado home-duelo__lado--b">
                <Monograma time={dados.b} tamanho={64} decorativo />
                <p className="s-h3">{dados.b.nome}</p>
                <p className="s-numero">{formatarInteiro(dados.duelo.totalB)}</p>
                <p className="s-legenda">torcedores · lidera em {dados.duelo.cidadesB} {dados.duelo.cidadesB === 1 ? 'cidade' : 'cidades'}</p>
              </div>
              {dados.duelo.empates > 0 && (
                <p className="s-legenda home-duelo__empates">
                  Empate em {dados.duelo.empates} {dados.duelo.empates === 1 ? 'cidade' : 'cidades'}
                </p>
              )}
              <ul className="home-duelo__legenda" aria-label="Legenda do mapa">
                <li>
                  <PontoLado cor={cores?.a ?? EMPATE} />
                  {dados.a.nome} na frente
                </li>
                <li>
                  <PontoLado cor={cores?.b ?? EMPATE} />
                  {dados.b.nome} na frente
                </li>
                <li>
                  <PontoLado cor={EMPATE} />
                  Empate
                </li>
              </ul>
            </div>
          </div>
        )}

        {carga.tipo === 'ok' && !dados && (
          <form
            className="home-duelo__escolha s-cartao"
            onSubmit={(e) => {
              e.preventDefault()
              if (escolhaA && escolhaB && escolhaA !== escolhaB) navegar(`/comparar?a=${escolhaA}&b=${escolhaB}`)
            }}
          >
            <p className="s-texto-2">Ainda não há dois times com torcida no mapa. Escolha dois times para comparar.</p>
            <Seletor rotulo="Primeiro time" valor={escolhaA} onMudar={setEscolhaA}>
              <option value="">Escolha</option>
              {times.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.nome}
                </option>
              ))}
            </Seletor>
            <Seletor rotulo="Segundo time" valor={escolhaB} onMudar={setEscolhaB}>
              <option value="">Escolha</option>
              {times.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.nome}
                </option>
              ))}
            </Seletor>
            <button type="submit" className="s-botao s-botao--primario" disabled={!escolhaA || !escolhaB || escolhaA === escolhaB}>
              Comparar
            </button>
          </form>
        )}
      </div>
    </section>
  )
}

// ── Como funciona ────────────────────────────────────────────

const PASSOS = [
  { icone: 'person_add', titulo: 'Crie sua conta', texto: 'Com um clique, usando sua conta Gmail.' },
  { icone: 'location_on', titulo: 'Informe seu CEP', texto: 'Ele posiciona sua torcida no bairro e nunca aparece para ninguém.' },
  { icone: 'shield', titulo: 'Escolha seu time', texto: 'Pronto: seu bairro ganha mais um torcedor no mapa e no ranking.' },
]

function ComoFunciona() {
  return (
    <section className="s-secao" id="como-funciona" aria-labelledby="home-como">
      <div className="s-container">
        <div className="s-cabecalho-secao">
          <div>
            <p className="s-sobretitulo">Como funciona</p>
            <h2 id="home-como" className="s-h2">
              Três passos para entrar no mapa
            </h2>
          </div>
        </div>
        <ol className="home-passos">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="s-cartao home-passos__item">
              <span className="home-passos__numero s-num" aria-hidden="true">
                {i + 1}
              </span>
              <Icone nome={p.icone} tamanho={28} className="s-ciano" />
              <h3 className="s-h3">{p.titulo}</h3>
              <p className="s-texto-2">{p.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
