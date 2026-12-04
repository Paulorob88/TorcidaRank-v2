import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { encerrarSessaoLocal, excluirConta } from '../../services/cadastro'
import { Icone } from '../Icone'
import { Dialogo } from '../site/Dialogo'
import { CampoTexto, ErroFormulario } from './CampoTexto'

/** Texto que confirma a exclusão: tem de ser digitado exatamente assim. */
export const PALAVRA_EXCLUIR = 'EXCLUIR'

/**
 * Exclusão definitiva da conta (RPC delete_own_account), com a palavra de
 * confirmação. Usado no /perfil e na saída "Não moro no Brasil" do cadastro.
 */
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
      console.error('[conta] excluir', falha)
      setErro(`Não foi possível excluir a conta: ${falha instanceof Error ? falha.message : 'erro desconhecido'}. Sua conta continua ativa; tente novamente.`)
      setExcluindo(false)
      return
    }
    // Primeiro a home (pública), depois o fim da sessão: as guardas não chegam a mandar para /entrar.
    navegar('/', { replace: true, state: { avisoSite: 'Sua conta foi excluída.' } })
    await encerrarSessaoLocal()
  }

  return (
    <Dialogo titulo="Excluir minha conta" onFechar={onFechar}>
      <div className="s-dialogo__form">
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
