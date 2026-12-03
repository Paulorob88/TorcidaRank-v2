import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { nomeDoUsuario, useAuth } from '../../auth/contexto'
import { Escudo } from '../../components/Escudo'
import { Icone } from '../../components/Icone'
import { formatarData, formatarDataIso } from '../../lib/formatar'
import { ROTULO_SEXO } from '../../lib/sexo'
import { useCatalogo } from '../../lib/useCatalogo'
import { ultimaTroca } from '../../services/cadastro'
import { FolhaDadosPessoais, FolhaExcluirConta, FolhaTrocarEndereco, FolhaTrocarTime } from './Folhas'

const DIA_MS = 86_400_000
const COOLDOWN_TIME_DIAS = 180
const COOLDOWN_ENDERECO_DIAS = 90

type FolhaAberta = 'dados' | 'time' | 'endereco' | 'excluir' | null

function bloqueioAte(ultima: Date | null, dias: number, agora: number): Date | null {
  if (!ultima) return null
  const ate = new Date(ultima.getTime() + dias * DIA_MS)
  return ate.getTime() > agora ? ate : null
}

export default function PerfilPagina() {
  const { usuario, perfil, recarregarPerfil, sair } = useAuth()
  const { times, timePorId } = useCatalogo()
  const [folha, setFolha] = useState<FolhaAberta>(null)
  const [trocas, setTrocas] = useState<{ time: Date | null; endereco: Date | null; agora: number } | null>(null)
  const [saindo, setSaindo] = useState(false)
  const [versao, setVersao] = useState(0)
  const [agora] = useState(() => Date.now())

  useEffect(() => {
    let vigente = true
    Promise.all([ultimaTroca('team_change_history'), ultimaTroca('address_change_history')]).then(
      ([time, endereco]) => vigente && setTrocas({ time, endereco, agora: Date.now() }),
      (e) => console.error('[perfil] histórico', e),
    )
    return () => {
      vigente = false
    }
  }, [versao])

  if (!usuario || !perfil) return null

  const nome = nomeDoUsuario(usuario)
  const time = perfil.timeId !== null ? timePorId.get(perfil.timeId) : undefined
  const criadoEm = new Date(usuario.created_at)
  const diasAtivo = Math.max(1, Math.floor((agora - criadoEm.getTime()) / DIA_MS))
  const bloqueioTime = trocas ? bloqueioAte(trocas.time, COOLDOWN_TIME_DIAS, trocas.agora) : null
  const bloqueioEndereco = trocas ? bloqueioAte(trocas.endereco, COOLDOWN_ENDERECO_DIAS, trocas.agora) : null
  const local = [perfil.bairro, perfil.cidade, perfil.uf].filter(Boolean).join(' · ')

  const aposTroca = async () => {
    await recarregarPerfil()
    setVersao((v) => v + 1)
  }

  const fechar = () => setFolha(null)

  return (
    <div className="pagina">
      <div className="pagina__topo">
        <span className="pagina__sobretitulo">PERFIL</span>
      </div>

      <section className="identidade">
        <div className="identidade__avatar">{nome.charAt(0).toUpperCase()}</div>
        <h1 className="identidade__nome">{nome}</h1>
        <div className="identidade__local">
          <Icone nome="location_on" tamanho={14} />
          {local || '—'}
        </div>
        <div className="identidade__selo">
          <Icone nome="emoji_events" tamanho={14} preenchido />
          Torcedor desde {criadoEm.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
        </div>
      </section>

      <div className="trio">
        <div className="trio__cartao trio__cartao--gold">
          {time ? <Escudo sigla={time.sigla} cor={time.corPrimaria} escudoUrl={time.escudoUrl} tamanho={30} /> : <strong>—</strong>}
          <span>{time?.nome ?? 'time'}</span>
        </div>
        <div className="trio__cartao">
          <strong className="num">{diasAtivo}</strong>
          <span>{diasAtivo === 1 ? 'dia ativo' : 'dias ativo'}</span>
        </div>
        <div className="trio__cartao">
          <strong>{perfil.uf ?? '—'}</strong>
          <span>estado</span>
        </div>
      </div>

      <nav className="menu" aria-label="Opções do perfil">
        <LinhaMenu
          icone="badge"
          rotulo="Dados pessoais"
          valor={[perfil.sexo ? ROTULO_SEXO[perfil.sexo] : null, perfil.dataNascimento ? formatarDataIso(perfil.dataNascimento) : null]
            .filter(Boolean)
            .join(' · ')}
          tinta="ciano"
          onClick={() => setFolha('dados')}
        />
        <LinhaMenu
          icone="emoji_events"
          rotulo="Meu time"
          valor={bloqueioTime ? `troca em ${formatarData(bloqueioTime)}` : (time?.sigla ?? '')}
          tinta="gold"
          onClick={() => setFolha('time')}
        />
        <LinhaMenu
          icone="location_on"
          rotulo="Minha localização"
          valor={bloqueioEndereco ? `troca em ${formatarData(bloqueioEndereco)}` : (perfil.cep ? `${perfil.cep.slice(0, 5)}-${perfil.cep.slice(5)}` : '')}
          tinta="ciano"
          onClick={() => setFolha('endereco')}
        />
        <Link className="menu__linha" to="/privacidade">
          <Icone nome="policy" tamanho={19} cor="var(--tr-cyan)" />
          <span className="menu__rotulo">Política de privacidade</span>
          <Icone nome="chevron_right" tamanho={18} cor="var(--tr-t3)" />
        </Link>
        <button
          type="button"
          className="menu__linha menu__linha--discreta"
          disabled={saindo}
          onClick={() => {
            setSaindo(true)
            void sair()
          }}
        >
          <Icone nome="logout" tamanho={19} />
          <span className="menu__rotulo">{saindo ? 'Saindo…' : 'Sair'}</span>
        </button>
        <button type="button" className="menu__linha menu__linha--perigo" onClick={() => setFolha('excluir')}>
          <Icone nome="delete_forever" tamanho={19} />
          <span className="menu__rotulo">Excluir conta</span>
        </button>
      </nav>

      {folha === 'dados' && (
        <FolhaDadosPessoais aberta onFechar={fechar} userId={usuario.id} nomeAtual={nome} perfil={perfil} onSalvo={recarregarPerfil} />
      )}
      {folha === 'time' && (
        <FolhaTrocarTime aberta onFechar={fechar} times={times} timeAtualId={perfil.timeId} bloqueadoAte={bloqueioTime} onTrocado={aposTroca} />
      )}
      {folha === 'endereco' && (
        <FolhaTrocarEndereco aberta onFechar={fechar} userId={usuario.id} bloqueadoAte={bloqueioEndereco} onTrocado={aposTroca} />
      )}
      {folha === 'excluir' && <FolhaExcluirConta aberta onFechar={fechar} />}
    </div>
  )
}

interface LinhaMenuProps {
  icone: string
  rotulo: string
  valor: string
  tinta: 'ciano' | 'gold'
  onClick: () => void
}

function LinhaMenu({ icone, rotulo, valor, tinta, onClick }: LinhaMenuProps) {
  return (
    <button type="button" className="menu__linha" onClick={onClick}>
      <Icone nome={icone} tamanho={19} cor={tinta === 'gold' ? 'var(--tr-gold)' : 'var(--tr-cyan)'} preenchido={tinta === 'gold'} />
      <span className="menu__rotulo">{rotulo}</span>
      {valor && <span className="menu__valor num">{valor}</span>}
      <Icone nome="chevron_right" tamanho={18} cor="var(--tr-t3)" />
    </button>
  )
}
