import { useState, type FormEvent } from 'react'
import { CampoCep } from '../../components/CampoCep'
import { Folha } from '../../components/Folha'
import { Botao, Campo, MensagemErro } from '../../components/Formulario'
import { ListaTimes } from '../../components/ListaTimes'
import { SeletorSexo } from '../../components/SeletorSexo'
import { formatarData } from '../../lib/formatar'
import type { Sexo } from '../../lib/sexo'
import { dataIsoLocal, exibirTelefone, IDADE_MINIMA, nascimentoValido, ocultarCpf } from '../../lib/validadores'
import { excluirConta, salvarDadosPessoais, trocarEndereco, trocarTime } from '../../services/cadastro'
import type { Time } from '../../services/catalogo'
import type { EnderecoCep } from '../../services/cep'
import type { Perfil } from '../../services/perfil'

interface FolhaDadosProps {
  aberta: boolean
  onFechar: () => void
  userId: string
  nomeAtual: string
  perfil: Perfil
  onSalvo: () => Promise<void>
}

export function FolhaDadosPessoais({ aberta, onFechar, userId, nomeAtual, perfil, onSalvo }: FolhaDadosProps) {
  const [nome, setNome] = useState(nomeAtual)
  const [sexo, setSexo] = useState<Sexo | null>(perfil.sexo)
  const [nascimento, setNascimento] = useState(perfil.dataNascimento ?? '')
  const [hoje] = useState(() => dataIsoLocal(new Date()))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const nascimentoErrado = nascimento !== '' && !nascimentoValido(nascimento)
  const pode = nome.trim() !== '' && sexo !== null && nascimentoValido(nascimento) && !salvando

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!pode || !sexo) return
    setSalvando(true)
    setErro(null)
    try {
      await salvarDadosPessoais(userId, nome, sexo, nascimento)
      await onSalvo()
      onFechar()
    } catch (falha) {
      console.error('[perfil] dados', falha)
      setErro('Erro ao salvar. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Folha aberta={aberta} titulo="Dados pessoais" onFechar={onFechar}>
      <form className="folha-form" onSubmit={salvar} noValidate>
        <Campo icone="person" rotulo="Nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo
          icone="cake"
          rotulo="Data de nascimento"
          type="date"
          min="1906-01-01"
          max={hoje}
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
          erro={nascimentoErrado ? `Você precisa ter pelo menos ${IDADE_MINIMA} anos.` : null}
        />
        <div>
          <p className="rotulo-secao">Sexo</p>
          <SeletorSexo valor={sexo} onMudar={setSexo} variante="completo" permiteLimpar={false} />
        </div>
        <dl className="dados-fixos">
          <div>
            <dt>CPF</dt>
            <dd className="num">{ocultarCpf(perfil.cpf) || '—'}</dd>
          </div>
          <div>
            <dt>Celular</dt>
            <dd className="num">{exibirTelefone(perfil.telefone) || '—'}</dd>
          </div>
        </dl>
        <p className="nota">CPF e celular identificam uma conta por pessoa e não podem ser alterados aqui.</p>
        <MensagemErro>{erro}</MensagemErro>
        <Botao carregando={salvando} desabilitado={!pode}>
          Salvar
        </Botao>
      </form>
    </Folha>
  )
}

function AvisoBloqueio({ ate, oque }: { ate: Date; oque: string }) {
  return (
    <div className="aviso aviso--erro">
      Troca de {oque} bloqueada. Próxima troca liberada em <strong>{formatarData(ate)}</strong>.
    </div>
  )
}

interface FolhaTimeProps {
  aberta: boolean
  onFechar: () => void
  times: Time[]
  timeAtualId: number | null
  bloqueadoAte: Date | null
  onTrocado: () => Promise<void>
}

export function FolhaTrocarTime({ aberta, onFechar, times, timeAtualId, bloqueadoAte, onTrocado }: FolhaTimeProps) {
  const [selecionado, setSelecionado] = useState<Time | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [bloqueio, setBloqueio] = useState<Date | null>(null)
  const ate = bloqueio ?? bloqueadoAte

  async function confirmar() {
    if (!selecionado || salvando) return
    setSalvando(true)
    setErro(null)
    try {
      const r = await trocarTime(selecionado.id)
      if (!r.ok) {
        setBloqueio(r.bloqueadoAte)
        return
      }
      await onTrocado()
      onFechar()
    } catch (falha) {
      console.error('[perfil] time', falha)
      setErro('Erro ao trocar de time. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Folha aberta={aberta} titulo="Trocar de time" onFechar={onFechar}>
      {ate ? (
        <AvisoBloqueio ate={ate} oque="time" />
      ) : (
        <>
          <p className="nota">
            Você pode trocar de time quando quiser, mas só uma vez a cada 180 dias. Depois de confirmar, a próxima troca
            fica bloqueada por 6 meses.
          </p>
          <ListaTimes
            times={times.filter((t) => t.id !== timeAtualId)}
            selecionadoId={selecionado?.id ?? null}
            onSelecionar={setSelecionado}
          />
          {selecionado && (
            <div className="rodape-fixo rodape-fixo--folha">
              <MensagemErro>{erro}</MensagemErro>
              <Botao tipo="button" carregando={salvando} onClick={() => void confirmar()}>
                Entendi, trocar para {selecionado.nome}
              </Botao>
            </div>
          )}
        </>
      )}
    </Folha>
  )
}

interface FolhaEnderecoProps {
  aberta: boolean
  onFechar: () => void
  userId: string
  bloqueadoAte: Date | null
  onTrocado: () => Promise<void>
}

export function FolhaTrocarEndereco({ aberta, onFechar, userId, bloqueadoAte, onTrocado }: FolhaEnderecoProps) {
  const [endereco, setEndereco] = useState<EnderecoCep | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [bloqueio, setBloqueio] = useState<Date | null>(null)
  const ate = bloqueio ?? bloqueadoAte

  async function confirmar() {
    if (!endereco || salvando) return
    setSalvando(true)
    setErro(null)
    try {
      const r = await trocarEndereco(userId, endereco)
      if (!r.ok) {
        setBloqueio(r.bloqueadoAte)
        return
      }
      await onTrocado()
      onFechar()
    } catch (falha) {
      console.error('[perfil] endereço', falha)
      setErro('Erro ao alterar endereço. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Folha aberta={aberta} titulo="Alterar endereço" onFechar={onFechar}>
      {ate ? (
        <AvisoBloqueio ate={ate} oque="endereço" />
      ) : (
        <div className="folha-form">
          <p className="nota">
            Você pode alterar seu endereço quando quiser, mas só uma vez a cada 90 dias. Depois de confirmar, a próxima
            alteração fica bloqueada por 3 meses.
          </p>
          <CampoCep endereco={endereco} onEndereco={setEndereco} />
          <MensagemErro>{erro}</MensagemErro>
          <Botao tipo="button" carregando={salvando} desabilitado={!endereco} onClick={() => void confirmar()}>
            Entendi, alterar endereço
          </Botao>
        </div>
      )}
    </Folha>
  )
}

export function FolhaExcluirConta({ aberta, onFechar }: { aberta: boolean; onFechar: () => void }) {
  const [confirmacao, setConfirmacao] = useState('')
  const [excluindo, setExcluindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const pode = confirmacao.trim().toUpperCase() === 'EXCLUIR'

  async function excluir() {
    if (!pode || excluindo) return
    setExcluindo(true)
    setErro(null)
    try {
      await excluirConta()
    } catch (falha) {
      console.error('[perfil] excluir', falha)
      setErro('Erro ao excluir conta. Tente novamente.')
      setExcluindo(false)
    }
  }

  return (
    <Folha aberta={aberta} titulo="Excluir conta" onFechar={onFechar}>
      <div className="folha-form">
        <p className="nota nota--forte">
          A exclusão é imediata e definitiva. Apagamos sua conta, seu perfil (CPF, celular, CEP, sexo, data de
          nascimento e time) e seu histórico de trocas. Você deixa de ser contado no mapa e no ranking.
        </p>
        <Campo
          icone="warning"
          rotulo='Digite EXCLUIR para confirmar'
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          autoComplete="off"
        />
        <MensagemErro>{erro}</MensagemErro>
        <Botao tipo="button" variante="perigo" carregando={excluindo} desabilitado={!pode} onClick={() => void excluir()}>
          Excluir permanentemente
        </Botao>
      </div>
    </Folha>
  )
}
