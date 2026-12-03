import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { TelaCarregando } from '../../auth/Guardas'
import { mensagemAuth, SENHA_MINIMA } from '../../auth/mensagens'
import { ROTA_ETAPA } from '../../auth/rotas'
import { CampoSenha, CampoTexto, ErroFormulario } from '../../components/conta/CampoTexto'
import { CodigoSeisCaixas } from '../../components/conta/CodigoSeisCaixas'
import { LayoutConta } from '../../components/conta/LayoutConta'
import { useContagemRegressiva } from '../../components/conta/useContagemRegressiva'
import { useSeo } from '../../lib/seo'
import { SITE_URL } from '../../lib/site'
import { supabase } from '../../lib/supabase'

/**
 * Recuperação de senha como na v1 (forgot_password_screen.dart +
 * reset_password_screen.dart): signInWithOtp sem criar usuário → código de 6
 * dígitos → nova senha (updateUser) → sai e volta para o login com aviso.
 */
export default function RecuperarSenha() {
  useSeo('Recuperar senha', 'Receba um código por e-mail e crie uma nova senha.')
  const { status, etapa } = useAuth()
  const navegar = useNavigate()
  const [passo, setPasso] = useState<1 | 2 | 3>(1)
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [emFluxo, setEmFluxo] = useState(false)
  const [reenviado, setReenviado] = useState(false)
  const { restante, reiniciar } = useContagemRegressiva(60)

  if (status === 'carregando' && !emFluxo) return <TelaCarregando />
  if (status === 'autenticado' && !emFluxo) return <Navigate to={ROTA_ETAPA[etapa]} replace />

  const emailValido = /\S+@\S+\.\S+/.test(email.trim())

  function pedirCodigo() {
    return supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: SITE_URL } })
  }

  async function enviarEmail(e: FormEvent) {
    e.preventDefault()
    if (!emailValido || carregando) return
    setCarregando(true)
    setErro(null)
    const { error } = await pedirCodigo()
    setCarregando(false)
    if (error) {
      setErro(mensagemAuth(error))
      return
    }
    reiniciar()
    setPasso(2)
  }

  async function reenviar() {
    if (restante > 0) return
    setErro(null)
    const { error } = await pedirCodigo()
    if (error) {
      setErro(mensagemAuth(error))
      return
    }
    setReenviado(true)
    reiniciar()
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

  return (
    <LayoutConta>
      {passo === 1 && (
        <form className="conta-form" onSubmit={enviarEmail} noValidate>
          <header className="conta-form__cabecalho">
            <p className="s-sobretitulo">Passo 1 de 3</p>
            <h1 className="s-h1">
              Esqueceu a <span className="s-gold">senha?</span>
            </h1>
            <p className="s-texto-2">Informe o e-mail da sua conta. Vamos enviar um código para você criar uma nova senha.</p>
          </header>
          <CampoTexto rotulo="E-mail" icone="mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <ErroFormulario>{erro}</ErroFormulario>
          <button type="submit" className="s-botao s-botao--primario s-botao--bloco" disabled={!emailValido || carregando}>
            {carregando ? 'Enviando…' : 'Enviar código'}
          </button>
          <p className="conta-form__rodape">
            Lembrou? <Link to="/entrar">Entrar</Link>
          </p>
        </form>
      )}

      {passo === 2 && (
        <form className="conta-form" onSubmit={verificar} noValidate>
          <header className="conta-form__cabecalho">
            <p className="s-sobretitulo">Passo 2 de 3</p>
            <h1 className="s-h1">
              Verifique seu <span className="s-gold">e-mail</span>
            </h1>
            <p className="s-texto-2">
              Enviamos um código de 6 dígitos para <strong className="conta-destaque">{email.trim()}</strong>.
            </p>
          </header>
          <CodigoSeisCaixas valor={codigo} onMudar={setCodigo} desabilitado={carregando} />
          <p className="conta-reenvio">
            {restante > 0 ? (
              <span className="s-texto-2">Reenviar código em {restante} s</span>
            ) : (
              <button type="button" className="conta-link" onClick={() => void reenviar()}>
                Reenviar código
              </button>
            )}
            {reenviado && restante > 0 && <span className="s-texto-2"> · Código reenviado.</span>}
          </p>
          <ErroFormulario>{erro}</ErroFormulario>
          <button type="submit" className="s-botao s-botao--primario s-botao--bloco" disabled={codigo.length !== 6 || carregando}>
            {carregando ? 'Verificando…' : 'Verificar'}
          </button>
          <button
            type="button"
            className="s-botao s-botao--fantasma s-botao--bloco"
            onClick={() => {
              setPasso(1)
              setCodigo('')
              setErro(null)
            }}
          >
            Corrigir o e-mail
          </button>
        </form>
      )}

      {passo === 3 && (
        <form className="conta-form" onSubmit={redefinir} noValidate>
          <header className="conta-form__cabecalho">
            <p className="s-sobretitulo">Passo 3 de 3</p>
            <h1 className="s-h1">
              Nova <span className="s-gold">senha</span>
            </h1>
            <p className="s-texto-2">Escolha uma senha com pelo menos {SENHA_MINIMA} caracteres.</p>
          </header>
          <CampoSenha
            rotulo="Nova senha"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            visivel={verSenha}
            onAlternar={() => setVerSenha((v) => !v)}
            erro={senha.length > 0 && senha.length < SENHA_MINIMA ? `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` : null}
          />
          <CampoSenha
            rotulo="Confirmar nova senha"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            visivel={verSenha}
            onAlternar={() => setVerSenha((v) => !v)}
            erro={confirmacaoErrada ? 'As senhas não coincidem.' : null}
          />
          <ErroFormulario>{erro}</ErroFormulario>
          <button type="submit" className="s-botao s-botao--primario s-botao--bloco" disabled={!podeRedefinir || carregando}>
            {carregando ? 'Salvando…' : 'Redefinir senha'}
          </button>
        </form>
      )}
    </LayoutConta>
  )
}
