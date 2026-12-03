import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { TelaCarregando } from '../../auth/Guardas'
import { mensagemAuth, SENHA_MINIMA } from '../../auth/mensagens'
import { ROTA_ETAPA } from '../../auth/rotas'
import { BotaoGoogle } from '../../components/conta/BotaoGoogle'
import { CampoSenha, CampoTexto, ErroFormulario } from '../../components/conta/CampoTexto'
import { CodigoSeisCaixas } from '../../components/conta/CodigoSeisCaixas'
import { LayoutConta, Stepper } from '../../components/conta/LayoutConta'
import { useContagemRegressiva } from '../../components/conta/useContagemRegressiva'
import { forcaSenha, type NivelSenha } from '../../lib/forcaSenha'
import { useSeo } from '../../lib/seo'
import { SITE_URL } from '../../lib/site'
import { supabase } from '../../lib/supabase'

const ROTULO_FORCA: Record<NivelSenha, string> = {
  vazia: '',
  curta: `Mínimo de ${SENHA_MINIMA} caracteres`,
  fraca: 'Senha fraca',
  media: 'Senha razoável',
  forte: 'Senha forte',
}

function MedidorSenha({ senha }: { senha: string }) {
  const nivel = forcaSenha(senha)
  const barras = { vazia: 0, curta: 1, fraca: 1, media: 2, forte: 3 }[nivel]
  return (
    <span className={`conta-forca conta-forca--${nivel}`}>
      <span className="conta-forca__barras" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={i <= barras ? 'conta-forca__on' : undefined} />
        ))}
      </span>
      <span aria-live="polite">{ROTULO_FORCA[nivel] || `Use ao menos ${SENHA_MINIMA} caracteres. Misturar letras, números e símbolos deixa mais forte.`}</span>
    </span>
  )
}

/**
 * Etapas 1 e 2 do cadastro (signup_screen.dart): nome + e-mail + senha →
 * código de 6 dígitos. A senha só é gravada (updateUser) depois do código,
 * como na v1. Endereço e time vêm nas rotas seguintes.
 */
export default function Cadastro() {
  useSeo('Criar conta', 'Crie sua conta e marque seu território no mapa das torcidas.')
  const { status, etapa } = useAuth()
  const navegar = useNavigate()
  const [passo, setPasso] = useState<1 | 2>(1)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [emFluxo, setEmFluxo] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  const [reenviado, setReenviado] = useState(false)
  const { restante, reiniciar } = useContagemRegressiva(60)

  if (status === 'carregando' && !emFluxo) return <TelaCarregando />
  if (status === 'autenticado' && !emFluxo) return <Navigate to={ROTA_ETAPA[etapa]} replace />

  const senhaCurta = senha.length > 0 && senha.length < SENHA_MINIMA
  const emailValido = /\S+@\S+\.\S+/.test(email.trim())
  const podePasso1 = nome.trim() !== '' && emailValido && senha.length >= SENHA_MINIMA

  function pedirCodigo() {
    return supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, data: { full_name: nome.trim() }, emailRedirectTo: SITE_URL },
    })
  }

  async function enviarPasso1(e: FormEvent) {
    e.preventDefault()
    if (!podePasso1 || carregando) return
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
      // endereço: a senha pode ser definida depois em "Esqueci minha senha".
      console.error('[cadastro] senha', erroSenha)
    }
    navegar(ROTA_ETAPA.endereco, { replace: true })
  }

  async function reenviar() {
    if (restante > 0 || reenviando) return
    setReenviando(true)
    setErro(null)
    const { error } = await pedirCodigo()
    setReenviando(false)
    if (error) {
      setErro(mensagemAuth(error))
      return
    }
    setReenviado(true)
    reiniciar()
  }

  if (passo === 2) {
    return (
      <LayoutConta>
        <form className="conta-form" onSubmit={enviarPasso2} noValidate>
          <Stepper atual={2} />
          <header className="conta-form__cabecalho">
            <h1 className="s-h1">
              Confirme seu <span className="s-gold">e-mail</span>
            </h1>
            <p className="s-texto-2">
              Enviamos um código de 6 dígitos para <strong className="conta-destaque">{email.trim()}</strong>. Confira também o spam.
            </p>
          </header>
          <CodigoSeisCaixas valor={codigo} onMudar={setCodigo} desabilitado={carregando} />
          <p className="conta-reenvio">
            {restante > 0 ? (
              <span className="s-texto-2">Reenviar código em {restante} s</span>
            ) : (
              <button type="button" className="conta-link" onClick={() => void reenviar()} disabled={reenviando}>
                {reenviando ? 'Reenviando…' : 'Reenviar código'}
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
      </LayoutConta>
    )
  }

  return (
    <LayoutConta>
      <form className="conta-form" onSubmit={enviarPasso1} noValidate>
        <Stepper atual={1} />
        <header className="conta-form__cabecalho">
          <h1 className="s-h1">
            Entre na <span className="s-gold">arena</span>
          </h1>
          <p className="s-texto-2">Crie sua conta e marque seu território.</p>
        </header>
        <BotaoGoogle onErro={setErro} />
        <CampoTexto rotulo="Nome" icone="person" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        <CampoTexto
          rotulo="E-mail"
          icone="mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          erro={email.trim() && !emailValido && email.includes('@') && email.includes('.') ? 'E-mail inválido.' : null}
        />
        <CampoSenha
          rotulo="Senha"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          visivel={verSenha}
          onAlternar={() => setVerSenha((v) => !v)}
          erro={senhaCurta ? `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` : null}
          ajuda={<MedidorSenha senha={senha} />}
        />
        <p className="s-legenda">
          Ao continuar, você concorda com a <Link to="/privacidade">política de privacidade</Link>.
        </p>
        <ErroFormulario>{erro}</ErroFormulario>
        <button type="submit" className="s-botao s-botao--primario s-botao--bloco" disabled={!podePasso1 || carregando}>
          {carregando ? 'Enviando código…' : 'Continuar'}
        </button>
        <p className="conta-form__rodape">
          Já tem conta? <Link to="/entrar">Entrar</Link>
        </p>
      </form>
    </LayoutConta>
  )
}
