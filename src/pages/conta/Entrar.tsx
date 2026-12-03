import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { erroDaVoltaDoGoogle } from '../../auth/mensagens'
import { BotaoGoogle } from '../../components/conta/BotaoGoogle'
import { ErroFormulario } from '../../components/conta/CampoTexto'
import { LayoutConta, Stepper } from '../../components/conta/LayoutConta'
import { Icone } from '../../components/Icone'
import { useSeo } from '../../lib/seo'

/**
 * /entrar e /cadastro: um único botão "Continuar com Google" (decisão de
 * 2026-12-04). Quem entra pela primeira vez cria a conta nesse mesmo clique e
 * segue para endereço e time. O redirecionamento pós-login é da RotaAnonima.
 */
export function PaginaGoogle({ modo }: { modo: 'entrar' | 'cadastro' }) {
  const cadastro = modo === 'cadastro'
  useSeo(cadastro ? 'Criar conta' : 'Entrar', cadastro ? 'Crie sua conta com o Google e marque seu território no mapa das torcidas.' : 'Entre no TorcidaRank com sua conta Google.')
  const local = useLocation()
  const { avisoConta } = useAuth()
  const aviso = (local.state as { aviso?: string } | null)?.aviso ?? null
  const [erro, setErro] = useState<string | null>(() => erroDaVoltaDoGoogle(local.search, local.hash))
  const mensagemErro = avisoConta ?? erro

  return (
    <LayoutConta>
      <div className="conta-form">
        {cadastro && <Stepper atual={1} />}
        <header className="conta-form__cabecalho">
          <img className="conta-form__escudo" src="/brand/escudo-256.png" alt="" width={88} height={96} decoding="async" />
          <p className="s-sobretitulo">{cadastro ? 'Criar conta' : 'Entrar'}</p>
          <h1 className="s-h1">
            Entre na <span className="s-gold">arena</span>
          </h1>
          <p className="s-texto-2">Use sua conta Gmail. Depois, informe seu CEP e escolha seu time.</p>
        </header>
        {aviso && !mensagemErro && (
          <p className="s-aviso" role="status">
            <Icone nome="lock" tamanho={18} />
            {aviso}
          </p>
        )}
        <BotaoGoogle onErro={setErro} />
        <ErroFormulario>{mensagemErro}</ErroFormulario>
        <p className="s-legenda">
          Grátis, com sua conta Gmail. Seu endereço nunca aparece para ninguém. Ao continuar, você concorda com a{' '}
          <Link to="/privacidade">política de privacidade</Link>.
        </p>
      </div>
    </LayoutConta>
  )
}

export default function Entrar() {
  return <PaginaGoogle modo="entrar" />
}
