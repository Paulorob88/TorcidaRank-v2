import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { CopiarLink } from '../../components/site/CopiarLink'
import { ErroCarga, Esqueleto, Vazio, VazioK } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { Seletor } from '../../components/site/Seletor'
import { formatarInteiro, formatarPercentual } from '../../lib/formatar'
import { mostraPercentual, rotuloTorcedores } from '../../lib/lideranca'
import { useSeo } from '../../lib/seo'
import { ROTULO_SEXO, type Sexo } from '../../lib/sexo'
import { tempoRelativo } from '../../lib/tempo'
import { useCatalogo } from '../../lib/useCatalogo'
import { escreverEstadoRanking, lerEstadoRanking, type EstadoRankingUrl, type NivelUrl } from '../../lib/urlRanking'
import type { Time } from '../../services/catalogo'
import { buscarRanking, ultimaAtualizacao, type EntradaRanking } from '../../services/ranking'
import './ranking.css'

const SEXOS_FILTRO: Sexo[] = ['masculino', 'feminino', 'outro']
const ABAS: { nivel: NivelUrl; rotulo: string }[] = [
  { nivel: 'estado', rotulo: 'Estados' },
  { nivel: 'municipio', rotulo: 'Cidades' },
  { nivel: 'bairro', rotulo: 'Bairros' },
]

type Carga = { chave: string; tipo: 'ok'; lista: EntradaRanking[] } | { chave: string; tipo: 'erro' }

function linkMapa(nivel: NivelUrl, e: EntradaRanking): string {
  return nivel === 'estado' ? `/mapa?uf=${e.contexto ?? ''}` : `/mapa?sel=${nivel}:${e.id}`
}

export default function Ranking() {
  const [params, setParams] = useSearchParams()
  const url = useMemo(() => lerEstadoRanking(params), [params])
  const { times, estados, timePorId } = useCatalogo()
  const [carga, setCarga] = useState<Carga | null>(null)
  const [cidades, setCidades] = useState<{ uf: string; lista: EntradaRanking[] } | null>(null)
  const [atualizado, setAtualizado] = useState<Date | null>(null)
  const [tentativa, setTentativa] = useState(0)

  const estado = url.uf ? (estados.find((e) => e.sigla === url.uf) ?? null) : null
  const time = url.time ? (times.find((t) => t.slug === url.time) ?? null) : null
  const catalogoPronto = estados.length > 0 && times.length > 0
  const chave = `${url.nivel}|${estado?.id}|${url.cidade}|${time?.id}|${url.sexo}|${tentativa}`

  function mudar(m: Partial<EstadoRankingUrl>) {
    setParams(escreverEstadoRanking({ ...url, ...m }), { replace: true })
  }

  useEffect(() => {
    if (!catalogoPronto) return
    let vigente = true
    buscarRanking(url.nivel, { timeId: time?.id ?? null, sexo: url.sexo, estadoDbId: estado?.id ?? null, municipioIbgeId: url.cidade }).then(
      (lista) => vigente && setCarga({ chave, tipo: 'ok', lista }),
      (e) => {
        console.error('[ranking]', e)
        if (vigente) setCarga({ chave, tipo: 'erro' })
      },
    )
    return () => {
      vigente = false
    }
  }, [chave, catalogoPronto]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cidades com torcida na UF (opções do escopo em Bairros).
  useEffect(() => {
    if (url.nivel !== 'bairro' || !estado) return
    let vigente = true
    buscarRanking('municipio', { timeId: null, sexo: null, estadoDbId: estado.id }).then(
      (lista) => vigente && setCidades({ uf: estado.sigla, lista: [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) }),
      (e) => console.error('[ranking] cidades', e),
    )
    return () => {
      vigente = false
    }
  }, [url.nivel, estado])

  useEffect(() => {
    ultimaAtualizacao().then(setAtualizado, (e) => console.error('[ranking] frescor', e))
  }, [])

  const opcoesCidade = cidades && estado && cidades.uf === estado.sigla ? cidades.lista : []
  const cidadeNome = url.cidade ? (opcoesCidade.find((c) => c.id === url.cidade)?.nome ?? null) : null
  const nomeNivel = ABAS.find((a) => a.nivel === url.nivel)?.rotulo ?? ''
  const escopo = cidadeNome ? `de ${cidadeNome}` : estado ? `de ${estado.nome}` : 'do Brasil'
  const titulo = `${nomeNivel} ${time ? `com mais torcedores do ${time.nome}` : 'mais quentes'} ${escopo}`
  useSeo(titulo, `Ranking ao vivo: ${titulo.toLowerCase()}, com o time que lidera cada território.`)

  const atual = carga?.chave === chave ? carga : null

  return (
    <div className="s-pagina">
      <div className="s-container">
        <header className="s-pagina__cabecalho">
          <p className="s-sobretitulo">Ranking</p>
          <h1 className="s-h1">{titulo}</h1>
          <p className="s-legenda">
            Territórios com ao menos 1 torcedor. A % do líder aparece a partir de 5 torcedores.
            {atualizado && ` Atualizado ${tempoRelativo(atualizado)}.`}
          </p>
        </header>

        <div className="ranking-barra">
          <div className="s-abas" role="group" aria-label="Nível do ranking">
            {ABAS.map((a) => (
              <button
                key={a.nivel}
                type="button"
                className="s-aba"
                aria-pressed={url.nivel === a.nivel}
                onClick={() => mudar({ nivel: a.nivel, cidade: null })}
              >
                {a.rotulo}
              </button>
            ))}
          </div>
          <div className="ranking-barra__acoes">
            <Link className="s-link-seta" to="/ranking/panorama">
              Panorama
              <Icone nome="arrow_forward" tamanho={18} />
            </Link>
            <CopiarLink />
          </div>
        </div>

        <div className="ranking-filtros">
          {url.nivel !== 'estado' && (
            <Seletor rotulo="Estado" icone="map" valor={url.uf ?? ''} onMudar={(v) => mudar({ uf: v || null, cidade: null })}>
              <option value="">Brasil inteiro</option>
              {estados.map((e) => (
                <option key={e.id} value={e.sigla}>
                  {e.nome}
                </option>
              ))}
            </Seletor>
          )}
          {url.nivel === 'bairro' && (
            <Seletor
              rotulo="Cidade"
              icone="location_city"
              valor={url.cidade ? String(url.cidade) : ''}
              onMudar={(v) => mudar({ cidade: v ? Number(v) : null })}
              ajuda={!estado ? 'Escolha um estado para filtrar por cidade.' : undefined}
            >
              <option value="">{estado ? `Todas as cidades de ${estado.sigla}` : 'Todas as cidades'}</option>
              {opcoesCidade.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Seletor>
          )}
          <Seletor rotulo="Time" icone="shield" valor={url.time ?? ''} onMudar={(v) => mudar({ time: v || null })}>
            <option value="">Todos os times</option>
            {times.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.nome}
              </option>
            ))}
          </Seletor>
          <Seletor
            rotulo="Sexo"
            icone="wc"
            valor={url.sexo ?? ''}
            onMudar={(v) => mudar({ sexo: (v || null) as Sexo | null })}
            ajuda={url.sexo ? 'Recortes com menos de 5 torcedores ficam ocultos.' : undefined}
          >
            <option value="">Todos</option>
            {SEXOS_FILTRO.map((s) => (
              <option key={s} value={s}>
                {ROTULO_SEXO[s]}
              </option>
            ))}
          </Seletor>
        </div>

        <div aria-live="polite" aria-busy={!atual}>
          {!atual && <EsqueletoTabela />}
          {atual?.tipo === 'erro' && <ErroCarga onTentar={() => setTentativa((n) => n + 1)} />}
          {atual?.tipo === 'ok' && atual.lista.length === 0 &&
            (url.sexo ? (
              <VazioK />
            ) : (
              <Vazio
                icone="add_location_alt"
                titulo={time ? `Nenhum torcedor do ${time.nome} ${escopo} ainda` : `Ninguém marcou território ${escopo} ainda`}
                acao={
                  <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
                    Seja o primeiro
                  </Link>
                }
              />
            ))}
          {atual?.tipo === 'ok' && atual.lista.length > 0 && <Lista nivel={url.nivel} lista={atual.lista} timePorId={timePorId} filtroTime={time} />}
        </div>
      </div>
    </div>
  )
}

function EsqueletoTabela() {
  return (
    <div className="ranking-esqueleto">
      {Array.from({ length: 6 }, (_, i) => (
        <Esqueleto key={i} altura={56} raio={12} />
      ))}
    </div>
  )
}

function Lider({ e, timePorId }: { e: EntradaRanking; timePorId: Map<number, Time> }) {
  const [primeiro, segundo] = e.times
  if (!primeiro) return <span className="s-texto-2">—</span>
  if (segundo && segundo.total === primeiro.total) {
    return (
      <span className="s-time">
        <Icone nome="balance" tamanho={18} className="s-ciano" />
        <span className="s-time__nome">Empate</span>
      </span>
    )
  }
  const time = timePorId.get(primeiro.timeId) ?? null
  return (
    <span className="s-time">
      <Monograma time={time} tamanho={28} decorativo />
      <span className="s-time__nome">{time?.nome ?? 'Time'}</span>
    </span>
  )
}

function Participacao({ e }: { e: EntradaRanking }) {
  const primeiro = e.times[0]
  if (!primeiro) return null
  const fracao = primeiro.total / e.total
  return (
    <span className="ranking-participacao">
      <span className="s-barra" aria-hidden="true">
        <span className="s-barra__valor s-barra__valor--gold" style={{ width: `${Math.max(fracao * 100, 3)}%` }} />
      </span>
      <span className="s-num">{mostraPercentual(e.total) ? formatarPercentual(fracao) : rotuloTorcedores(primeiro.total)}</span>
    </span>
  )
}

function Distribuicao({ e, timePorId }: { e: EntradaRanking; timePorId: Map<number, Time> }) {
  if (e.times.length < 2) return null
  const comPct = mostraPercentual(e.total)
  return (
    <div className="ranking-popover" role="presentation">
      <p className="s-legenda">Times em {e.nome}</p>
      <ol>
        {e.times.slice(0, 5).map((t) => {
          const time = timePorId.get(t.timeId) ?? null
          return (
            <li key={t.timeId}>
              <Monograma time={time} tamanho={20} decorativo />
              <span className="s-time__nome">{time?.nome ?? 'Time'}</span>
              <span className="s-num">{comPct ? formatarPercentual(t.total / e.total) : formatarInteiro(t.total)}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Lista({ nivel, lista, timePorId, filtroTime }: { nivel: NivelUrl; lista: EntradaRanking[]; timePorId: Map<number, Time>; filtroTime: Time | null }) {
  const colunaTerritorio = nivel === 'estado' ? 'Estado' : nivel === 'municipio' ? 'Cidade' : 'Bairro'
  return (
    <>
      <table className="ranking-tabela">
        <caption className="so-leitor">Ranking de {colunaTerritorio.toLowerCase()}s por número de torcedores</caption>
        <thead>
          <tr>
            <th scope="col" className="ranking-tabela__pos">
              #
            </th>
            <th scope="col">{colunaTerritorio}</th>
            {!filtroTime && <th scope="col">Líder</th>}
            <th scope="col" className="ranking-tabela__num">
              Torcedores
            </th>
            {!filtroTime && <th scope="col">Participação do líder</th>}
          </tr>
        </thead>
        <tbody>
          {lista.map((e, i) => (
            <tr key={e.id}>
              <td className={`ranking-tabela__pos ranking-pos ranking-pos--${i + 1}`}>{i + 1}</td>
              <th scope="row" className="ranking-tabela__territorio">
                <Link to={linkMapa(nivel, e)}>{e.nome}</Link>
                {nivel !== 'estado' && e.contexto && <span className="s-legenda"> · {e.contexto}</span>}
                {!filtroTime && <Distribuicao e={e} timePorId={timePorId} />}
              </th>
              {!filtroTime && (
                <td>
                  <Lider e={e} timePorId={timePorId} />
                </td>
              )}
              <td className="ranking-tabela__num s-num">{formatarInteiro(e.total)}</td>
              {!filtroTime && (
                <td>
                  <Participacao e={e} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <ol className="ranking-cartoes">
        {lista.map((e, i) => {
          const lider = e.times[0] ? (timePorId.get(e.times[0].timeId) ?? null) : filtroTime
          return (
            <li key={e.id}>
              <Link className="ranking-cartao" to={linkMapa(nivel, e)}>
                <span className={`ranking-pos ranking-pos--${i + 1} s-num`}>{i + 1}</span>
                <Monograma time={lider} tamanho={28} decorativo />
                <span className="ranking-cartao__nome">
                  <span className="s-time__nome">{e.nome}</span>
                  <span className="s-legenda">
                    {nivel !== 'estado' && e.contexto ? `${e.contexto} · ` : ''}
                    {rotuloTorcedores(e.total)}
                  </span>
                </span>
                {!filtroTime && <Participacao e={e} />}
              </Link>
            </li>
          )
        })}
      </ol>
    </>
  )
}
