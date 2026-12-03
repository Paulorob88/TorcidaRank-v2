import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { mensagemAuth } from '../../auth/mensagens'
import { BotaoGoogle } from '../../components/conta/BotaoGoogle'
import { CampoSenha, CampoTexto, ErroFormulario } from '../../components/conta/CampoTexto'
import { LayoutConta } from '../../components/conta/LayoutConta'
import { Icone } from '../../components/Icone'
import { useSeo } from '../../lib/seo'
import { supabase } from '../../lib/supabase'

/** Login com e-mail e senha (login_screen.dart). O redirecionamento pós-login é da RotaAnonima. */
export default function Entrar() {
  useSeo('Entrar', 'Entre na sua conta do TorcidaRank.')
  const local = useLocation()
  const aviso = (local.state as { aviso?: string } | null)?.aviso ?? null
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [carregando, setCarregando] = useState(false)
  // Volta do Google com erro (consentimento negado, provedor desligado): o
  // Supabase devolve error/error_description na query ou no hash.
  const [erro, setErro] = useState<string | null>(() => {
    const params = new URLSearchParams(local.search + '&' + local.hash.replace(/^#/, ''))
    return params.get('error') ? 'Não foi possível entrar com o Google. Tente de novo ou use seu e-mail.' : null
  })

  const podeEnviar = email.trim() !== '' && senha !== ''

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!podeEnviar || carregando) return
    setCarregando(true)
    setErro(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    if (error) {
      setErro(mensagemAuth(error))
      setCarregando(false)
    }
  }

  return (
    <LayoutConta>
      <form className="conta-form" onSubmit={enviar} noValidate>
        <header className="conta-form__cabecalho">
          <p className="s-sobretitulo">Entrar</p>
          <h1 className="s-h1">
            Bem-vindo <span className="s-gold">de volta</span>
          </h1>
        </header>
        {aviso && (
          <p className="s-aviso s-aviso--ok" role="status">
            <Icone nome="check_circle" tamanho={18} />
            {aviso}
          </p>
        )}
        <BotaoGoogle onErro={setErro} />
        <CampoTexto rotulo="E-mail" icone="mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <CampoSenha
          rotulo="Senha"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          visivel={verSenha}
          onAlternar={() => setVerSenha((v) => !v)}
          ajuda={
            <Link className="conta-link" to="/recuperar-senha">
              Esqueceu a senha?
            </Link>
          }
        />
        <ErroFormulario>{erro}</ErroFormulario>
        <button type="submit" className="s-botao s-botao--primario s-botao--bloco" disabled={!podeEnviar || carregando}>
          {carregando ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="conta-form__rodape">
          Não tem conta? <Link to="/cadastro">Criar conta</Link>
        </p>
      </form>
    </LayoutConta>
  )
}
