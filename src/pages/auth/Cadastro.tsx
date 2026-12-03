import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Botao, CabecalhoAuth, Campo, CampoCodigo, MensagemErro } from '../../components/Formulario'
import { useAuth } from '../../auth/contexto'
import { TelaCarregando } from '../../auth/Guardas'
import { ROTA_ETAPA } from '../../auth/rotas'
import { mensagemAuth, SENHA_MINIMA } from '../../auth/mensagens'
import { supabase } from '../../lib/supabase'
import { SITE_URL } from '../../lib/site'

/**
 * Cadastro em 2 passos (signup_screen.dart): nome + e-mail + senha → código de
 * 6 dígitos por e-mail. A senha só é gravada (updateUser) depois do código,
 * como na v1. Endereço e time vêm nas etapas seguintes do gate.
 */
export default function Cadastro() {
  const { status, etapa } = useAuth()
  const navegar = useNavigate()
  const [passo, setPasso] = useState<1 | 2>(1)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [emFluxo, setEmFluxo] = useState(false)
  const [reenvio, setReenvio] = useState<'livre' | 'enviando' | 'enviado'>('livre')

  useEffect(() => {
    if (reenvio !== 'enviado') return
    const t = setTimeout(() => setReenvio('livre'), 5000)
    return () => clearTimeout(t)
  }, [reenvio])

  if (status === 'carregando' && !emFluxo) return <TelaCarregando />
  if (status === 'autenticado' && !emFluxo) return <Navigate to={ROTA_ETAPA[etapa]} replace />

  const senhaCurta = senha.length > 0 && senha.length < SENHA_MINIMA
  const podePasso1 = nome.trim() !== '' && /\S+@\S+\.\S+/.test(email.trim()) && senha.length >= SENHA_MINIMA

  async function enviarPasso1(e: FormEvent) {
    e.preventDefault()
    if (!podePasso1 || carregando) return
    setCarregando(true)
    setErro(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        data: { full_name: nome.trim() },
        emailRedirectTo: SITE_URL,
      },
    })
    setCarregando(false)
    if (error) {
      setErro(mensagemAuth(error))
      return
    }
    setPasso(2)
  }

  async function enviarPasso2(e: FormEvent) {
    e.preventDefault()
    if (codigo.length !== 6 || carregando) return
    setCarregando(true)
    setErro(null)
    setEmFluxo(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: codigo, type: 'email' })
    if (error) {
      setErro(mensagemAuth(error))
      setCarregando(false)
      setEmFluxo(false)
      return
    }
    const { error: erroSenha } = await supabase.auth.updateUser({ password: senha })
    if (erroSenha) {
      // Conta criada e e-mail confirmado; só a senha falhou. Segue para o
      // endereço — a senha pode ser definida depois em "Esqueci minha senha".
      console.error('[cadastro] senha', erroSenha)
    }
    navegar(ROTA_ETAPA.endereco, { replace: true })
  }

  async function reenviar() {
    if (reenvio !== 'livre') return
    setReenvio('enviando')
    setErro(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, data: { full_name: nome.trim() }, emailRedirectTo: SITE_URL },
    })
    if (error) {
      setErro(mensagemAuth(error))
      setReenvio('livre')
      return
    }
    setReenvio('enviado')
  }

  if (passo === 2) {
    return (
      <form className="tela-auth" onSubmit={enviarPasso2} noValidate>
        <CabecalhoAuth onVoltar={() => { setPasso(1); setCodigo(''); setErro(null) }} passo="2 / 4" />
        <h1 className="tela-auth__titulo">
          Confirme seu <span className="gold">e-mail</span>
        </h1>
        <p className="tela-auth__texto">
          Enviamos um código de 6 dígitos para <strong>{email.trim()}</strong>. Confira também a caixa de spam.
        </p>
        <CampoCodigo valor={codigo} onMudar={setCodigo} />
        <div className="linha-reenvio">
          <span>Não recebeu?</span>
          <button type="button" className="botao-texto" onClick={() => void reenviar()} disabled={reenvio !== 'livre'}>
            {reenvio === 'enviando' ? 'Enviando…' : reenvio === 'enviado' ? 'Código reenviado' : 'Reenviar'}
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
    <form className="tela-auth" onSubmit={enviarPasso1} noValidate>
      <CabecalhoAuth voltarPara="/boas-vindas" passo="1 / 4" />
      <h1 className="tela-auth__titulo">
        Entre na <span className="gold">arena</span>
      </h1>
      <p className="tela-auth__texto">Crie sua conta e marque seu território.</p>
      <div className="tela-auth__campos">
        <Campo icone="person" rotulo="Nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo
          icone="mail"
          rotulo="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Campo
          icone="lock"
          rotulo={`Senha (mín. ${SENHA_MINIMA} caracteres)`}
          type="password"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          erro={senhaCurta ? `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` : null}
        />
      </div>
      <p className="tela-auth__legal">
        Ao continuar, você concorda com a <Link to="/privacidade">política de privacidade</Link>.
      </p>
      <MensagemErro>{erro}</MensagemErro>
      <Botao carregando={carregando} desabilitado={!podePasso1}>
        Continuar
      </Botao>
      <p className="tela-auth__rodape">
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </form>
  )
}
