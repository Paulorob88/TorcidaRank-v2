import { useEffect, useState } from 'react'
import { Chip, ChipSexo } from '../../components/Chips'
import { Escudo } from '../../components/Escudo'
import { FolhaEstados, FolhaTimes } from '../../components/Seletores'
import { formatarCompacto, formatarInteiro } from '../../lib/formatar'
import type { Sexo } from '../../lib/sexo'
import { useCatalogo } from '../../lib/useCatalogo'
import type { Time } from '../../services/catalogo'
import { buscarRanking, ultimaAtualizacao, type EntradaRanking, type NivelRanking } from '../../services/ranking'

const ABAS: { nivel: NivelRanking; rotulo: string; titulo: string }[] = [
  { nivel: 'municipio', rotulo: 'Município', titulo: 'Cidades' },
  { nivel: 'estado', rotulo: 'Estado', titulo: 'Estados' },
  { nivel: 'bairro', rotulo: 'Bairro', titulo: 'Bairros' },
]

type Carga =
  | { tipo: 'carregando' }
  | { tipo: 'erro' }
  | { tipo: 'ok'; chave: string; entradas: EntradaRanking[] }

export default function RankingPagina() {
  const { times, estados, timePorId } = useCatalogo()
  const [nivel, setNivel] = useState<NivelRanking>('municipio')
  const [timeId, setTimeId] = useState<number | null>(null)
  const [sexo, setSexo] = useState<Sexo | null>(null)
  const [estadoSigla, setEstadoSigla] = useState<string | null>(null)
  const [folha, setFolha] = useState<'time' | 'estado' | null>(null)
  const [carga, setCarga] = useState<Carga>({ tipo: 'carregando' })
  const [atualizado, setAtualizado] = useState<Date | null>(null)
  const [tentativa, setTentativa] = useState(0)

  const estadoDbId = estados.find((e) => e.sigla === estadoSigla)?.id ?? null
  const chave = `${nivel}|${timeId}|${sexo}|${estadoDbId}|${tentativa}`

  useEffect(() => {
    let vigente = true
    buscarRanking(nivel, { timeId, sexo, estadoDbId })
      .then((entradas) => vigente && setCarga({ tipo: 'ok', chave, entradas }))
      .catch((e) => {
        console.error('[ranking]', e)
        if (vigente) setCarga({ tipo: 'erro' })
      })
    ultimaAtualizacao().then(
      (d) => vigente && setAtualizado(d),
      (e) => console.error('[ranking] atualização', e),
    )
    return () => {
      vigente = false
    }
  }, [chave, nivel, timeId, sexo, estadoDbId])

  const aba = ABAS.find((a) => a.nivel === nivel) ?? ABAS[0]
  const time = timeId !== null ? timePorId.get(timeId) : undefined
  const carregando = carga.tipo === 'carregando' || (carga.tipo === 'ok' && carga.chave !== chave)
  const entradas = carga.tipo === 'ok' ? carga.entradas : []
  const maximo = entradas[0]?.total ?? 0

  return (
    <div className="pagina">
      <div className="pagina__topo">
        <span className="pagina__sobretitulo">RANKING</span>
      </div>
      <h1 className="pagina__titulo">
        {aba.titulo} <span className="gold">mais quentes</span>
      </h1>
      {atualizado && <p className="pagina__frescor num">atualizado em {atualizado.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>}

      <div className="abas" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.nivel}
            type="button"
            role="tab"
            aria-selected={a.nivel === nivel}
            className={`abas__aba${a.nivel === nivel ? ' abas__aba--on' : ''}`}
            onClick={() => setNivel(a.nivel)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      <div className="chips">
        <Chip icone="public" rotulo={estadoSigla ?? 'Brasil'} ativo={estadoSigla !== null} onClick={() => setFolha('estado')} />
        <Chip icone="sports_soccer" rotulo={time ? time.sigla : 'Todos os times'} ativo={timeId !== null} onClick={() => setFolha('time')} />
        <ChipSexo valor={sexo} onMudar={setSexo} />
      </div>

      <div className={`lista-ranking${carregando ? ' lista-ranking--carregando' : ''}`} aria-busy={carregando}>
        {carga.tipo === 'erro' ? (
          <div className="vazio">
            <p>Erro ao carregar o ranking.</p>
            <button type="button" className="botao-texto" onClick={() => setTentativa((n) => n + 1)}>
              Tentar novamente
            </button>
          </div>
        ) : carga.tipo === 'carregando' ? (
          <div className="carregando-bloco">
            <span className="girador" />
          </div>
        ) : entradas.length === 0 ? (
          <p className="vazio">Ainda não há torcedores neste recorte.</p>
        ) : (
          <ol className="lista-ranking__itens">
            {entradas.map((e, i) => (
              <LinhaRanking key={e.id} posicao={i + 1} entrada={e} fracao={maximo ? e.total / maximo : 0} timeFiltrado={time} timePorId={timePorId} />
            ))}
          </ol>
        )}
      </div>

      <FolhaTimes aberta={folha === 'time'} times={times} selecionadoId={timeId} onEscolher={setTimeId} onFechar={() => setFolha(null)} />
      <FolhaEstados
        aberta={folha === 'estado'}
        estados={estados}
        selecionadoSigla={estadoSigla}
        onEscolher={(e) => setEstadoSigla(e?.sigla ?? null)}
        onFechar={() => setFolha(null)}
      />
    </div>
  )
}

interface LinhaRankingProps {
  posicao: number
  entrada: EntradaRanking
  fracao: number
  timeFiltrado: Time | undefined
  timePorId: Map<number, Time>
}

function LinhaRanking({ posicao, entrada, fracao, timeFiltrado, timePorId }: LinhaRankingProps) {
  const podio = posicao <= 3
  // Empate na liderança (T-002): mostra todos os times empatados no topo (até 3).
  const maiorTotal = entrada.times[0]?.total ?? 0
  const lideres = timeFiltrado
    ? [timeFiltrado]
    : entrada.times
        .filter((t) => t.total === maiorTotal)
        .slice(0, 3)
        .map((t) => timePorId.get(t.timeId))
        .filter((t): t is Time => t !== undefined)
  const tamanho = podio ? 40 : 32
  const descricaoLider = timeFiltrado
    ? undefined
    : lideres.length > 1
      ? `Empate: ${lideres.map((t) => t.nome).join(', ')}`
      : lideres[0]
        ? `${lideres[0].nome} lidera`
        : undefined

  return (
    <li className={`linha-ranking linha-ranking--p${Math.min(posicao, 4)}`}>
      <span className="linha-ranking__posicao num">{posicao}</span>
      <span className="linha-ranking__escudos" title={descricaoLider}>
        {lideres.map((t, i) => (
          <span key={t.id} style={{ marginLeft: i ? -tamanho * 0.45 : 0 }}>
            <Escudo sigla={t.sigla} cor={t.corPrimaria} escudoUrl={t.escudoUrl} tamanho={tamanho} destaque={posicao === 1} />
          </span>
        ))}
      </span>
      <span className="linha-ranking__textos">
        <span className="linha-ranking__nome">{entrada.nome}</span>
        <span className="linha-ranking__contexto">
          {[entrada.contexto, descricaoLider].filter(Boolean).join(' · ')}
        </span>
        <span className="barra" aria-hidden="true">
          <span className="barra__valor" style={{ width: `${Math.max(fracao * 100, 2)}%` }} />
        </span>
      </span>
      <span className="linha-ranking__total">
        <span className="linha-ranking__numero num" title={formatarInteiro(entrada.total)}>
          {formatarCompacto(entrada.total)}
        </span>
        <span className="linha-ranking__unidade">{entrada.total === 1 ? 'torcedor' : 'torcedores'}</span>
      </span>
    </li>
  )
}
