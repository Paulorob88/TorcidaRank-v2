import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Botao, CabecalhoAuth, Campo, MensagemErro } from '../../components/Formulario'
import { Marca } from '../../components/Marca'
import { supabase } from '../../lib/supabase'
import { mensagemAuth } from '../../auth/mensagens'

/** Login com e-mail + senha (login_screen.dart). O redirecionamento pós-login é feito pela RotaAnonima. */
export default function Entrar() {
  const local = useLocation()
  const aviso = (local.state as { aviso?: string } | null)?.aviso ?? null
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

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
    <form className="tela-auth" onSubmit={enviar} noValidate>
      <CabecalhoAuth voltarPara="/boas-vindas" />
      <div className="tela-auth__marca">
        <Marca tamanho={24} />
      </div>
      <h1 className="tela-auth__titulo">
        Bem-vindo <span className="gold">de volta</span>
      </h1>
      {aviso && <p className="aviso aviso--ok">{aviso}</p>}

      <div className="tela-auth__campos">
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
          rotulo="Senha"
          type="password"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <Link className="link-direita" to="/esqueci-senha">
          Esqueceu a senha?
        </Link>
      </div>

      <MensagemErro>{erro}</MensagemErro>
      <Botao carregando={carregando} desabilitado={!podeEnviar}>
        Entrar
      </Botao>
      <p className="tela-auth__rodape">
        Não tem conta? <Link to="/cadastro">Criar conta</Link>
      </p>
    </form>
  )
}
