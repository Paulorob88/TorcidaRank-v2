import { Link } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { ErroCarga, Esqueleto, Vazio, VazioK } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { formatarPercentual } from '../../lib/formatar'
import { calcularLideranca, mostraPercentual, rotuloTorcedores } from '../../lib/lideranca'
import type { Time } from '../../services/catalogo'
import type { ResumoTerritorio, Territorio } from '../../services/territorio'

export type EstadoResumo =
  | { tipo: 'carregando' }
  | { tipo: 'erro' }
  | { tipo: 'ok'; resumo: ResumoTerritorio }

const NOME_NIVEL: Record<Territorio['nivel'], string> = {
  brasil: 'País',
  estado: 'Estado',
  municipio: 'Cidade',
  distrito: 'Distrito',
  bairro: 'Bairro',
}

interface PainelTerritorioProps {
  territorio: Territorio
  estado: EstadoResumo
  timePorId: Map<number, Time>
  filtroSexo: boolean
  filtroTime: Time | null
  onTentar: () => void
}

/** Painel do território (RF-CTX-001): total, líder, top 5 times com % e barra, empate. */
export function PainelTerritorio({ territorio, estado, timePorId, filtroSexo, filtroTime, onTentar }: PainelTerritorioProps) {
  const nome = territorio.nivel === 'brasil' ? 'Brasil' : (territorio.bairro?.nome ?? territorio.distrito?.nome ?? territorio.municipio?.nome ?? territorio.estado?.nome ?? '')
  const contexto =
    territorio.nivel === 'bairro' || territorio.nivel === 'distrito'
      ? [territorio.municipio?.nome, territorio.estado?.sigla].filter(Boolean).join(' · ')
      : territorio.nivel === 'municipio'
        ? (territorio.estado?.sigla ?? '')
        : ''

  return (
    <section className="painel-territorio" aria-labelledby="titulo-territorio" aria-live="polite">
      <p className="s-legenda">
        {NOME_NIVEL[territorio.nivel]}
        {contexto && ` · ${contexto}`}
      </p>
      <h2 id="titulo-territorio" className="s-h2">
        {nome}
      </h2>

      {estado.tipo === 'carregando' && (
        <div className="painel-territorio__lista" aria-busy="true">
          <Esqueleto largura="50%" altura={20} />
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} altura={44} raio={12} />
          ))}
        </div>
      )}

      {estado.tipo === 'erro' && <ErroCarga onTentar={onTentar} />}

      {estado.tipo === 'ok' && <Conteudo resumo={estado.resumo} timePorId={timePorId} filtroSexo={filtroSexo} filtroTime={filtroTime} nome={nome} />}
    </section>
  )
}

function Conteudo({
  resumo,
  timePorId,
  filtroSexo,
  filtroTime,
  nome,
}: {
  resumo: ResumoTerritorio
  timePorId: Map<number, Time>
  filtroSexo: boolean
  filtroTime: Time | null
  nome: string
}) {
  if (resumo.semRecorteSexo) {
    return (
      <Vazio icone="filter_alt_off" titulo="Recorte por sexo indisponível aqui">
        Os distritos não têm contagem por sexo. Aproxime até os bairros ou tire o filtro de sexo.
      </Vazio>
    )
  }
  if (resumo.total === 0) {
    if (filtroSexo) return <VazioK />
    return (
      <Vazio
        icone="add_location_alt"
        titulo={filtroTime ? `Nenhum torcedor do ${filtroTime.nome} aqui ainda` : `Ninguém marcou ${nome} ainda`}
        acao={
          <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
            Seja o primeiro
          </Link>
        }
      />
    )
  }

  const lideranca = calcularLideranca(resumo.times)
  const comPercentual = mostraPercentual(resumo.total)
  const topo = resumo.times.slice(0, 5)

  return (
    <>
      <p className="painel-territorio__total">
        <span className="s-numero">{resumo.total.toLocaleString('pt-BR')}</span>
        <span className="s-texto-2">{resumo.total === 1 ? 'torcedor cadastrado' : 'torcedores cadastrados'}</span>
      </p>
      {!filtroTime && lideranca.tipo === 'lider' && (
        <p className="painel-territorio__lider">
          <Icone nome="workspace_premium" tamanho={18} preenchido className="s-gold" />
          <strong>{timePorId.get(lideranca.timeId)?.nome ?? 'Time'}</strong> lidera
          {comPercentual ? ` com ${formatarPercentual(lideranca.fracao)}` : ''}
        </p>
      )}
      {!filtroTime && lideranca.tipo === 'empate' && (
        <p className="painel-territorio__lider">
          <Icone nome="balance" tamanho={18} className="s-ciano" />
          Empate entre {lideranca.timeIds.map((id) => timePorId.get(id)?.nome ?? 'Time').join(' e ')}
        </p>
      )}
      <ol className="painel-territorio__lista">
        {topo.map((t, i) => {
          const time = timePorId.get(t.timeId) ?? null
          const fracao = t.total / resumo.total
          return (
            <li key={t.timeId} className="painel-territorio__time">
              <span className="painel-territorio__pos s-num">{i + 1}</span>
              <Monograma time={time} tamanho={28} decorativo />
              <div className="painel-territorio__dados">
                <div className="painel-territorio__linha">
                  <span className="s-time__nome">{time?.nome ?? 'Time'}</span>
                  <span className="s-num">{comPercentual ? formatarPercentual(fracao) : rotuloTorcedores(t.total)}</span>
                </div>
                <div className="s-barra" aria-hidden="true">
                  <div className={`s-barra__valor${i === 0 ? ' s-barra__valor--gold' : ''}`} style={{ width: `${Math.max(fracao * 100, 3)}%` }} />
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      {!comPercentual && (
        <p className="s-legenda">A participação em % aparece a partir de 5 torcedores no território.</p>
      )}
      {resumo.times.length > 5 && <p className="s-legenda">E mais {resumo.times.length - 5} times com torcida aqui.</p>}
    </>
  )
}
