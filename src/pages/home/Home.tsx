import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { Icone } from '../../components/Icone'
import { RankingBarras, type LinhaRankingBarras } from '../../components/RankingBarras'
import { MapaCalor } from '../../components/mapa/MapaCalor'
import { MapaDuelo } from '../../components/mapa/MapaDuelo'
import { ErroCarga, Esqueleto, Vazio } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { SeloAoVivo } from '../../components/site/SeloAoVivo'
import { Seletor } from '../../components/site/Seletor'
import { guardarCepPendente } from '../../lib/cepPendente'
import { formatarInteiro } from '../../lib/formatar'
import { rotuloTorcedores } from '../../lib/lideranca'
import { BOUNDS_BRASIL } from '../../lib/focoBrasil'
import { enquadrarBrasil, type MapaLibre } from '../../lib/maplibre'
import { useSeo } from '../../lib/seo'
import { useMidia } from '../../lib/useMidia'
import { useCatalogo } from '../../lib/useCatalogo'
import { apenasDigitos, mascararCep } from '../../lib/validadores'
import type { Time } from '../../services/catalogo'
import { contar } from '../../services/contagem'
import { buscarDuelo, timesMaisTorcedores, type Duelo } from '../../services/duelo'
import { buscarRanking, type EntradaRanking, type NivelRanking } from '../../services/ranking'
import { resolverTerritorio } from '../../services/territorio'
import { totaisPorTime } from '../../services/times'
import './home.css'

const FILTROS_HERO = { timeId: null, estadoUf: null, sexo: null }
const SEM_FILTRO = { timeId: null, sexo: null, estadoDbId: null }
const PASSO_TOUR_MS = 8000

type Carga<T> = { tipo: 'carregando' } | { tipo: 'erro' } | { tipo: 'ok'; valor: T }

interface Totais {
  torcedores: number
  cidades: number
}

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

async function carregarTotais(): Promise<Totais> {
  const linhas = await contar(['municipio_ibge_id'])
  return { torcedores: linhas.reduce((s, l) => s + l.total, 0), cidades: linhas.filter((l) => l.total > 0).length }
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
  useSeo(null, 'O mapa de calor das torcidas do Brasil, do estado ao bairro. Marque seu território com o seu CEP e veja quem lidera cada cidade.')
  const [tentativa, setTentativa] = useState(0)
  const totais = useCarga(carregarTotais, tentativa)
  const rankings = useCarga(carregarRankings, tentativa)
  const porTime = useCarga(totaisPorTime, tentativa) // stats_contagem agrupado por time_id
  const { times, timePorId } = useCatalogo()
  // Um só bloco "Ranking de times": no desktop dentro do hero, no celular logo depois dele.
  const desktop = useMidia('(min-width: 1024px)')
  const rankingTimes = <CartaoRankingTimes carga={porTime} timePorId={timePorId} onTentar={() => setTentativa((n) => n + 1)} />

  return (
    <div className="home">
      <Hero totais={totais} rankings={rankings} timePorId={timePorId} rankingTimes={desktop ? rankingTimes : null} />
      {!desktop && <div className="s-container home-times-celular">{rankingTimes}</div>}
      <SecaoRanking rankings={rankings} timePorId={timePorId} onTentar={() => setTentativa((n) => n + 1)} />
      <SecaoDuelo times={times} timePorId={timePorId} />
      <ComoFunciona />
    </div>
  )
}

// ── Hero ─────────────────────────────────────────────────────

function Hero({ totais, rankings, timePorId, rankingTimes }: { totais: Carga<Totais>; rankings: Carga<Rankings>; timePorId: Map<number, Time>; rankingTimes: ReactNode }) {
  const navegar = useNavigate()
  const mapaRef = useRef<MapaLibre | null>(null)
  const visao = useRef<{ centro: [number, number]; zoom: number } | null>(null)
  const [pausado, setPausado] = useState(false)
  // null = Brasil inteiro (enquadrado pelos bounds, que dependem do tamanho da tela).
  const [paradas, setParadas] = useState<({ centro: [number, number]; zoom: number } | null)[]>([])

  const cidadeLider = rankings.tipo === 'ok' ? (rankings.valor.municipio[0] ?? null) : null
  const estadoLider = rankings.tipo === 'ok' ? (rankings.valor.estado[0] ?? null) : null

  // Roteiro do voo: Brasil → UF com mais torcedores → cidade líder (ux-site §5.1).
  useEffect(() => {
    if (!estadoLider || !cidadeLider) return
    let vigente = true
    Promise.all([resolverTerritorio('estado', estadoLider.id), resolverTerritorio('municipio', cidadeLider.id)]).then(
      ([uf, cidade]) => {
        if (!vigente) return
        const lista: ({ centro: [number, number]; zoom: number } | null)[] = [null]
        if (uf.estado) lista.push({ centro: [uf.estado.lon, uf.estado.lat], zoom: 5.4 })
        const m = cidade.municipio
        if (m && m.lat !== null && m.lon !== null) lista.push({ centro: [m.lon, m.lat], zoom: 9 })
        setParadas(lista)
      },
      (e) => console.error('[home] voo', e),
    )
    return () => {
      vigente = false
    }
  }, [estadoLider?.id, cidadeLider?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (pausado || paradas.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let i = 0
    const t = setInterval(() => {
      i = (i + 1) % paradas.length
      const p = paradas[i]
      const m = mapaRef.current
      if (!m) return
      if (p) m.flyTo({ center: p.centro, zoom: p.zoom, duration: 3200, essential: false })
      else m.fitBounds(BOUNDS_BRASIL, { padding: 24, duration: 3200 })
    }, PASSO_TOUR_MS)
    return () => clearInterval(t)
  }, [pausado, paradas])

  const aoCriar = useCallback((m: MapaLibre) => {
    mapaRef.current = m
    if (window.matchMedia('(min-width: 1024px)').matches) {
      m.setPadding({ top: 64, bottom: 0, right: 0, left: Math.round(window.innerWidth * 0.4) })
    } else {
      m.setPadding({ top: 64, left: 0, right: 0, bottom: Math.round(window.innerHeight * 0.3) })
    }
    enquadrarBrasil(m, false)
  }, [])

  const aoMover = useCallback((centro: [number, number], zoom: number) => {
    visao.current = { centro, zoom }
  }, [])

  function abrirMapa() {
    if (!visao.current) return navegar('/mapa')
    const { centro, zoom } = visao.current
    navegar(`/mapa?z=${zoom.toFixed(2)}&c=${centro[0].toFixed(4)},${centro[1].toFixed(4)}`)
  }

  const timeLider = cidadeLider?.times[0] ? (timePorId.get(cidadeLider.times[0].timeId) ?? null) : null
  const vazio = totais.tipo === 'ok' && totais.valor.torcedores === 0

  return (
    <section
      className="home-hero"
      aria-labelledby="home-titulo"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <div className="home-hero__mapa">
        <MapaCalor
          filtros={FILTROS_HERO}
          rotulo="Mapa de calor das torcidas no Brasil, ao vivo. O ranking logo abaixo traz os mesmos dados."
          interativo={false}
          aoCriar={aoCriar}
          aoMover={aoMover}
        />
        <button type="button" className="home-hero__abrir" tabIndex={-1} aria-hidden="true" onClick={abrirMapa} />
      </div>

      <div className="s-container home-hero__conteudo">
        <div className="home-hero__texto">
          <p className="home-hero__ao-vivo" aria-live="polite">
            <SeloAoVivo>
              {totais.tipo === 'ok' && !vazio && (
                <>
                  {' · '}
                  {rotuloTorcedores(totais.valor.torcedores)} · {totais.valor.cidades} {totais.valor.cidades === 1 ? 'cidade' : 'cidades'}
                </>
              )}
              {vazio && ' · Seja o primeiro torcedor do mapa'}
              {totais.tipo === 'erro' && ' · totais indisponíveis agora'}
            </SeloAoVivo>
          </p>
          <h1 id="home-titulo" className="s-display">
            De quem é <span className="s-gold">o seu bairro?</span>
          </h1>
          <p className="home-hero__apoio">O mapa de calor das torcidas do Brasil, do estado ao bairro.</p>
          <ChamadaCep />
          <Link className="s-link-seta" to="/mapa">
            Explorar o mapa
            <Icone nome="arrow_forward" tamanho={18} />
          </Link>
          {rankingTimes}
        </div>

        {cidadeLider && timeLider && (
          <aside className="home-hero__cartao s-cartao s-cartao--flutuante" aria-label="Cidade com mais torcedores">
            <Monograma time={timeLider} tamanho={40} decorativo />
            <div>
              <p className="s-legenda">
                {cidadeLider.nome}
                {cidadeLider.contexto ? ` · ${cidadeLider.contexto}` : ''}
              </p>
              <p className="home-hero__cartao-lider">
                {cidadeLider.times.length > 1 && cidadeLider.times[0].total === cidadeLider.times[1].total ? 'Empate na liderança' : `${timeLider.nome} lidera`}
              </p>
              <p className="s-legenda">{rotuloTorcedores(cidadeLider.total)}</p>
            </div>
          </aside>
        )}
      </div>
    </section>
  )
}

function ChamadaCep() {
  const navegar = useNavigate()
  const { status, etapa, perfil } = useAuth()
  const [cep, setCep] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  if (status === 'autenticado') {
    if (etapa === 'completo') {
      return (
        <div className="home-cep__logado">
          <Link className="s-botao s-botao--primario" to={perfil?.bairroId ? `/mapa?sel=bairro:${perfil.bairroId}` : '/mapa'}>
            <Icone nome="my_location" tamanho={20} />
            Ver meu território
          </Link>
        </div>
      )
    }
    return (
      <div className="home-cep__logado">
        <Link className="s-botao s-botao--primario" to={ROTA_ETAPA[etapa === 'time' ? 'time' : 'endereco']}>
          Completar cadastro
        </Link>
      </div>
    )
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (apenasDigitos(cep).length !== 8) {
      setErro('Digite os 8 números do CEP.')
      return
    }
    guardarCepPendente(cep)
    navegar('/cadastro')
  }

  return (
    <form className="home-cep" onSubmit={enviar} noValidate>
      <div className="s-campo home-cep__campo">
        <label className="s-campo__rotulo" htmlFor="home-cep">
          Seu CEP
        </label>
        <div className={`s-campo__caixa${erro ? ' s-campo__caixa--erro' : ''}`}>
          <Icone nome="location_on" tamanho={20} />
          <input
            id="home-cep"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            value={cep}
            maxLength={9}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? 'home-cep-erro home-cep-ajuda' : 'home-cep-ajuda'}
            onChange={(e) => {
              setCep(mascararCep(e.target.value))
              setErro(null)
            }}
          />
        </div>
      </div>
      <button type="submit" className="s-botao s-botao--primario home-cep__botao">
        Marque seu território
      </button>
      {erro && (
        <p className="s-campo__erro home-cep__linha" id="home-cep-erro" role="alert">
          {erro}
        </p>
      )}
      <p className="s-campo__ajuda home-cep__linha" id="home-cep-ajuda">
        Seu CEP posiciona sua torcida no bairro. Ele nunca aparece para ninguém.
      </p>
    </form>
  )
}

// ── Ranking de times (primeira tela) ─────────────────────────

function CartaoRankingTimes({ carga, timePorId, onTentar }: { carga: Carga<Map<number, number>>; timePorId: Map<number, Time>; onTentar: () => void }) {
  const linhas: LinhaRankingBarras[] =
    carga.tipo === 'ok'
      ? [...carga.valor].map(([id, total]) => {
          const time = timePorId.get(id) ?? null
          return { id, total, time, nome: time?.nome ?? 'Time' }
        })
      : []
  const comTorcida = linhas.some((l) => l.total > 0)
  return (
    <section className="s-cartao home-times" aria-labelledby="home-times-titulo">
      <div className="home-times__cabecalho">
        <div>
          <div className="s-titulo-ao-vivo">
            <h2 id="home-times-titulo" className="home-times__titulo">
              Ranking de times
            </h2>
            <SeloAoVivo />
          </div>
          <p className="s-legenda">Torcedores cadastrados no Brasil</p>
        </div>
        <Link className="s-link-seta home-times__link" to="/ranking">
          Ver ranking completo
          <Icone nome="arrow_forward" tamanho={16} />
        </Link>
      </div>
      {carga.tipo === 'carregando' && <Esqueleto altura={96} raio={12} />}
      {carga.tipo === 'erro' && <ErroCarga mensagem="Não foi possível carregar o ranking de times." onTentar={onTentar} />}
      {carga.tipo === 'ok' && !comTorcida && (
        <Vazio
          icone="emoji_events"
          titulo="Nenhum time no placar ainda"
          acao={
            <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
              Marque seu território
            </Link>
          }
        >
          O primeiro torcedor coloca o seu time no topo.
        </Vazio>
      )}
      {carga.tipo === 'ok' && comTorcida && <RankingBarras itens={linhas} rotulo="Ranking de times por torcedores cadastrados no Brasil" />}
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
          <div className="home-duelo">
            <MapaDuelo
              duelo={dados.duelo}
              interativo={false}
              className="home-duelo__mapa"
              rotulo={`Mapa das cidades: dourado onde ${dados.a.nome} tem mais torcedores, ciano onde ${dados.b.nome} tem mais, cinza no empate.`}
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
                  <span className="home-duelo__ponto home-duelo__ponto--a" aria-hidden="true" />
                  {dados.a.nome} na frente
                </li>
                <li>
                  <span className="home-duelo__ponto home-duelo__ponto--b" aria-hidden="true" />
                  {dados.b.nome} na frente
                </li>
                <li>
                  <span className="home-duelo__ponto home-duelo__ponto--empate" aria-hidden="true" />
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
  { icone: 'person_add', titulo: 'Crie sua conta', texto: 'Com e-mail e senha. Confirmamos com um código de 6 dígitos.' },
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
