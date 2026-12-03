import type { InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icone } from './Icone'

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  icone: string
  rotulo: string
  erro?: string | null
  sufixo?: ReactNode
}

/** Campo de texto com ícone (TrInputField da v1). O rótulo fica visível só para leitores de tela. */
export function Campo({ icone, rotulo, erro, sufixo, id, ...props }: CampoProps) {
  const idCampo = id ?? `campo-${rotulo.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <div className="campo">
      <label className={`campo__caixa${erro ? ' campo__caixa--erro' : ''}`} htmlFor={idCampo}>
        <Icone nome={icone} tamanho={18} />
        <span className="so-leitor">{rotulo}</span>
        <input id={idCampo} placeholder={rotulo} aria-invalid={erro ? true : undefined} {...props} />
        {sufixo}
      </label>
      {erro && <p className="campo__erro">{erro}</p>}
    </div>
  )
}

interface BotaoProps {
  children: ReactNode
  carregando?: boolean
  desabilitado?: boolean
  tipo?: 'submit' | 'button'
  variante?: 'primario' | 'secundario' | 'perigo'
  onClick?: () => void
}

export function Botao({ children, carregando = false, desabilitado = false, tipo = 'submit', variante = 'primario', onClick }: BotaoProps) {
  return (
    <button
      type={tipo}
      className={`botao botao--${variante}`}
      disabled={desabilitado || carregando}
      onClick={onClick}
      aria-busy={carregando}
    >
      {carregando ? <span className="girador girador--botao" /> : children}
    </button>
  )
}

export function MensagemErro({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p className="mensagem-erro" role="alert">
      {children}
    </p>
  )
}

interface CabecalhoAuthProps {
  voltarPara?: string
  onVoltar?: () => void
  passo?: string
  acao?: ReactNode
}

export function CabecalhoAuth({ voltarPara, onVoltar, passo, acao }: CabecalhoAuthProps) {
  return (
    <div className="cabecalho-auth">
      {onVoltar ? (
        <button type="button" className="botao-voltar" onClick={onVoltar} aria-label="Voltar">
          <Icone nome="arrow_back" tamanho={20} />
        </button>
      ) : voltarPara ? (
        <Link className="botao-voltar" to={voltarPara} aria-label="Voltar">
          <Icone nome="arrow_back" tamanho={20} />
        </Link>
      ) : (
        <span />
      )}
      {passo && <span className="cabecalho-auth__passo">{passo}</span>}
      {acao}
    </div>
  )
}

/** Código de 6 dígitos enviado por e-mail (OTP do Supabase Auth). */
export function CampoCodigo({ valor, onMudar }: { valor: string; onMudar: (v: string) => void }) {
  return (
    <input
      className="campo-codigo"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="000000"
      aria-label="Código de 6 dígitos"
      value={valor}
      onChange={(e) => onMudar(e.target.value.replace(/\D/g, '').slice(0, 6))}
      autoFocus
    />
  )
}
