import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Botao, CabecalhoAuth, Campo, CampoCodigo, MensagemErro } from '../../components/Formulario'
import { useAuth } from '../../auth/contexto'
import { TelaCarregando } from '../../auth/Guardas'
import { ROTA_ETAPA } from '../../auth/rotas'
import { mensagemAuth, SENHA_MINIMA } from '../../auth/mensagens'
import { supabase } from '../../lib/supabase'
import { SITE_URL } from '../../lib/site'

/**
 * Recuperação de senha como na v1 (forgot_password_screen.dart +
 * reset_password_screen.dart): signInWithOtp sem criar usuário → código de 6
 * dígitos → nova senha (updateUser) → sai e volta para o login.
 */
export default function EsqueciSenha() {
  const { status, etapa } = useAuth()
  const navegar = useNavigate()
  const [passo, setPasso] = useState<1 | 2 | 3>(1)
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [emFluxo, setEmFluxo] = useState(false)
  const [reenviado, setReenviado] = useState(false)

  if (status === 'carregando' && !emFluxo) return <TelaCarregando />
  if (status === 'autenticado' && !emFluxo) return <Navigate to={ROTA_ETAPA[etapa]} replace />

  async function pedirCodigo() {
    return supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: SITE_URL },
    })
  }

  async function enviarEmail(e: FormEvent) {
    e.preventDefault()
    if (!/\S+@\S+\.\S+/.test(email.trim()) || carregando) return
    setCarregando(true)
    setErro(null)
    const { error } = await pedirCodigo()
    setCarregando(false)
    if (error) {
      setErro(mensagemAuth(error))
      return
    }
    setPasso(2)
  }

  async function reenviar() {
    setErro(null)
    const { error } = await pedirCodigo()
    if (error) setErro(mensagemAuth(error))
    else setReenviado(true)
  }

  async function verificar(e: FormEvent) {
    e.preventDefault()
    if (codigo.length !== 6 || carregando) return
    setCarregando(true)
    setErro(null)
    setEmFluxo(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: codigo, type: 'email' })
    setCarregando(false)
    if (error) {
      setErro(mensagemAuth(error))
      setEmFluxo(false)
      return
    }
    setPasso(3)
  }

  const confirmacaoErrada = confirmacao.length > 0 && confirmacao !== senha
  const podeRedefinir = senha.length >= SENHA_MINIMA && senha === confirmacao

  async function redefinir(e: FormEvent) {
    e.preventDefault()
    if (!podeRedefinir || carregando) return
    setCarregando(true)
    setErro(null)
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) {
      setErro(mensagemAuth(error))
      setCarregando(false)
      return
    }
    await supabase.auth.signOut()
    navegar('/entrar', { replace: true, state: { aviso: 'Senha redefinida. Entre com a nova senha.' } })
  }

  if (passo === 3) {
    return (
      <form className="tela-auth" onSubmit={redefinir} noValidate>
        <CabecalhoAuth passo="3 / 3" />
        <h1 className="tela-auth__titulo">
          Nova <span className="gold">senha</span>
        </h1>
        <p className="tela-auth__texto">Escolha uma senha com pelo menos {SENHA_MINIMA} caracteres.</p>
        <div className="tela-auth__campos">
          <Campo
            icone="lock"
            rotulo={`Nova senha (mín. ${SENHA_MINIMA} caracteres)`}
            type="password"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <Campo
            icone="lock"
            rotulo="Confirmar nova senha"
            type="password"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            erro={confirmacaoErrada ? 'As senhas não coincidem.' : null}
          />
        </div>
        <MensagemErro>{erro}</MensagemErro>
        <Botao carregando={carregando} desabilitado={!podeRedefinir}>
          Redefinir senha
        </Botao>
      </form>
    )
  }

  if (passo === 2) {
    return (
      <form className="tela-auth" onSubmit={verificar} noValidate>
        <CabecalhoAuth onVoltar={() => { setPasso(1); setCodigo(''); setErro(null) }} passo="2 / 3" />
        <h1 className="tela-auth__titulo">
          Verifique seu <span className="gold">e-mail</span>
        </h1>
        <p className="tela-auth__texto">
          Enviamos um código de 6 dígitos para <strong>{email.trim()}</strong>.
        </p>
        <CampoCodigo valor={codigo} onMudar={setCodigo} />
        <div className="linha-reenvio">
          <span>Não recebeu?</span>
          <button type="button" className="botao-texto" onClick={() => void reenviar()} disabled={reenviado}>
            {reenviado ? 'Código reenviado' : 'Reenviar'}
          </button>
        </div>
        <MensagemErro>{erro}</MensagemErro>
        <Botao carregando={carregando} desabilitado={codigo.length !== 6}>
          Verificar
        </Botao>
      </form>
    )
  }

  return (
    <form className="tela-auth" onSubmit={enviarEmail} noValidate>
      <CabecalhoAuth voltarPara="/entrar" passo="1 / 3" />
      <h1 className="tela-auth__titulo">
        Esqueceu a <span className="gold">senha?</span>
      </h1>
      <p className="tela-auth__texto">Informe o e-mail da sua conta. Vamos enviar um código para você criar uma nova senha.</p>
      <div className="tela-auth__campos">
        <Campo
          icone="mail"
          rotulo="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <MensagemErro>{erro}</MensagemErro>
      <Botao carregando={carregando} desabilitado={!/\S+@\S+\.\S+/.test(email.trim())}>
        Enviar código
      </Botao>
    </form>
  )
}
