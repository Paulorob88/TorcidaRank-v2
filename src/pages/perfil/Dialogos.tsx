import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CampoCepConta } from '../../components/conta/CampoCepConta'
import { CampoTexto, ErroFormulario } from '../../components/conta/CampoTexto'
import { EscolhaDeTime } from '../../components/conta/EscolhaDeTime'
import { GrupoSexo } from '../../components/conta/GrupoSexo'
import { Icone } from '../../components/Icone'
import { Dialogo } from '../../components/site/Dialogo'
import { Monograma } from '../../components/site/Monograma'
import { formatarData } from '../../lib/formatar'
import type { Sexo } from '../../lib/sexo'
import { dataIsoLocal, IDADE_MINIMA, nascimentoValido } from '../../lib/validadores'
import { encerrarSessaoLocal, excluirConta, salvarDadosPessoais, trocarEndereco, trocarTime } from '../../services/cadastro'
import type { Time } from '../../services/catalogo'
import type { EnderecoCep } from '../../services/cep'
import type { Perfil } from '../../services/perfil'

function AvisoBloqueio({ ate, oque }: { ate: Date; oque: string }) {
  return (
    <p className="s-aviso" role="status">
      <Icone nome="schedule" tamanho={18} />
      <span>
        Troca de {oque} bloqueada. A próxima fica liberada em <strong>{formatarData(ate)}</strong>.
      </span>
    </p>
  )
}

export function DialogoDadosPessoais({ onFechar, userId, nomeAtual, perfil, onSalvo }: { onFechar: () => void; userId: string; nomeAtual: string; perfil: Perfil; onSalvo: () => Promise<void> }) {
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
      setSalvando(false)
    }
  }

  return (
    <Dialogo titulo="Dados pessoais" onFechar={onFechar}>
      <form className="perfil-form" onSubmit={salvar} noValidate>
        <CampoTexto rotulo="Nome" icone="person" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        <CampoTexto
          rotulo="Data de nascimento"
          icone="cake"
          type="date"
          min="1906-01-01"
          max={hoje}
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
          erro={nascimentoErrado ? `Você precisa ter pelo menos ${IDADE_MINIMA} anos.` : null}
        />
        <GrupoSexo valor={sexo} onMudar={setSexo} />
        <p className="s-legenda">CPF e celular identificam uma conta por pessoa e não podem ser alterados aqui.</p>
        <ErroFormulario>{erro}</ErroFormulario>
        <div className="s-dialogo__acoes">
          <button type="button" className="s-botao s-botao--fantasma" onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="s-botao s-botao--primario" disabled={!pode}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}

export function DialogoTrocarTime({ onFechar, times, timeAtualId, bloqueadoAte, onTrocado }: { onFechar: () => void; times: Time[]; timeAtualId: number | null; bloqueadoAte: Date | null; onTrocado: () => Promise<void> }) {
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
        setSalvando(false)
        return
      }
      await onTrocado()
      onFechar()
    } catch (falha) {
      console.error('[perfil] time', falha)
      setErro('Erro ao trocar de time. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <Dialogo titulo="Trocar de time" onFechar={onFechar}>
      {ate ? (
        <AvisoBloqueio ate={ate} oque="time" />
      ) : selecionado ? (
        <div className="perfil-form perfil-confirmar">
          <Monograma time={selecionado} tamanho={64} decorativo />
          <p className="s-aviso" role="status">
            <Icone nome="warning" tamanho={18} />
            <span>
              Depois de confirmar, a próxima troca fica bloqueada por <strong>180 dias</strong>.
            </span>
          </p>
          <ErroFormulario>{erro}</ErroFormulario>
          <div className="s-dialogo__acoes">
            <button type="button" className="s-botao s-botao--fantasma" onClick={() => setSelecionado(null)} disabled={salvando}>
              Escolher outro
            </button>
            <button type="button" className="s-botao s-botao--primario" onClick={() => void confirmar()} disabled={salvando}>
              {salvando ? 'Trocando…' : `Entendi, trocar para ${selecionado.nome}`}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="s-texto-2">Você pode trocar de time uma vez a cada 180 dias.</p>
          <EscolhaDeTime times={times.filter((t) => t.id !== timeAtualId)} selecionado={selecionado} onEscolher={setSelecionado} />
        </>
      )}
    </Dialogo>
  )
}

export function DialogoTrocarEndereco({ onFechar, userId, bloqueadoAte, onTrocado }: { onFechar: () => void; userId: string; bloqueadoAte: Date | null; onTrocado: () => Promise<void> }) {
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
        setSalvando(false)
        return
      }
      await onTrocado()
      onFechar()
    } catch (falha) {
      console.error('[perfil] endereço', falha)
      setErro('Erro ao alterar endereço. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <Dialogo titulo="Alterar endereço" onFechar={onFechar}>
      {ate ? (
        <AvisoBloqueio ate={ate} oque="endereço" />
      ) : (
        <div className="perfil-form">
          <p className="s-aviso" role="status">
            <Icone nome="warning" tamanho={18} />
            <span>
              Você pode alterar o endereço uma vez a cada 90 dias. Depois de confirmar, a próxima alteração fica bloqueada por <strong>3 meses</strong>.
            </span>
          </p>
          <CampoCepConta endereco={endereco} onEndereco={setEndereco} />
          <ErroFormulario>{erro}</ErroFormulario>
          <div className="s-dialogo__acoes">
            <button type="button" className="s-botao s-botao--fantasma" onClick={onFechar}>
              Cancelar
            </button>
            <button type="button" className="s-botao s-botao--primario" onClick={() => void confirmar()} disabled={!endereco || salvando}>
              {salvando ? 'Salvando…' : 'Entendi, alterar endereço'}
            </button>
          </div>
        </div>
      )}
    </Dialogo>
  )
}

/** Texto que confirma a exclusão: tem de ser digitado exatamente assim. */
export const PALAVRA_EXCLUIR = 'EXCLUIR'

export function DialogoExcluirConta({ onFechar }: { onFechar: () => void }) {
  const navegar = useNavigate()
  const [confirmacao, setConfirmacao] = useState('')
  const [excluindo, setExcluindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const pode = confirmacao === PALAVRA_EXCLUIR

  async function excluir() {
    if (!pode || excluindo) return
    setExcluindo(true)
    setErro(null)
    try {
      await excluirConta()
    } catch (falha) {
      // Falhou no servidor: a sessão continua, para tentar de novo.
      console.error('[perfil] excluir', falha)
      setErro(`Não foi possível excluir a conta: ${falha instanceof Error ? falha.message : 'erro desconhecido'}. Sua conta continua ativa; tente novamente.`)
      setExcluindo(false)
      return
    }
    // Primeiro a home (pública), depois o fim da sessão: a guarda do /perfil não chega a mandar para /entrar.
    navegar('/', { replace: true, state: { avisoSite: 'Sua conta foi excluída.' } })
    await encerrarSessaoLocal()
  }

  return (
    <Dialogo titulo="Excluir minha conta" onFechar={onFechar}>
      <div className="perfil-form">
        <p className="s-aviso s-aviso--erro">
          <Icone nome="warning" tamanho={18} />
          <span>
            Esta ação é permanente e não pode ser desfeita. Vamos apagar sua conta, seu endereço, seu time e seu histórico de trocas. Sua torcida deixa de contar no
            mapa e nos rankings. Se quiser voltar, poderá criar uma conta nova com o Google.
          </span>
        </p>
        <CampoTexto
          rotulo={`Para confirmar, digite ${PALAVRA_EXCLUIR}`}
          icone="warning"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <ErroFormulario>{erro}</ErroFormulario>
        <div className="s-dialogo__acoes">
          <button type="button" className="s-botao s-botao--fantasma" onClick={onFechar} disabled={excluindo}>
            Cancelar
          </button>
          <button type="button" className="s-botao s-botao--perigo" onClick={() => void excluir()} disabled={!pode || excluindo}>
            {excluindo ? 'Excluindo…' : 'Excluir conta definitivamente'}
          </button>
        </div>
      </div>
    </Dialogo>
  )
}
