import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icone } from '../Icone'

interface CampoTextoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  rotulo: string
  icone?: string
  erro?: string | null
  ajuda?: ReactNode
  sufixo?: ReactNode
}

/** Campo com rótulo visível, erro em linha sob o campo e ligação aria (ux-site §10). */
export function CampoTexto({ rotulo, icone, erro, ajuda, sufixo, ...resto }: CampoTextoProps) {
  const id = useId()
  const descritores = [erro ? `${id}-erro` : null, ajuda ? `${id}-ajuda` : null].filter(Boolean).join(' ') || undefined
  return (
    <div className="s-campo">
      <label className="s-campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <div className={`s-campo__caixa${erro ? ' s-campo__caixa--erro' : ''}`}>
        {icone && <Icone nome={icone} tamanho={20} />}
        <input id={id} aria-invalid={erro ? true : undefined} aria-describedby={descritores} {...resto} />
        {sufixo}
      </div>
      {erro && (
        <p className="s-campo__erro" id={`${id}-erro`}>
          {erro}
        </p>
      )}
      {ajuda && (
        <div className="s-campo__ajuda" id={`${id}-ajuda`}>
          {ajuda}
        </div>
      )}
    </div>
  )
}

/** Senha com botão de mostrar/ocultar. */
export function CampoSenha(props: Omit<CampoTextoProps, 'type' | 'sufixo' | 'icone'> & { visivel: boolean; onAlternar: () => void }) {
  const { visivel, onAlternar, ...resto } = props
  return (
    <CampoTexto
      {...resto}
      icone="lock"
      type={visivel ? 'text' : 'password'}
      sufixo={
        <button type="button" className="conta-olho" onClick={onAlternar} aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={visivel}>
          <Icone nome={visivel ? 'visibility_off' : 'visibility'} tamanho={20} />
        </button>
      }
    />
  )
}

/** Mensagem de erro do formulário inteiro (anunciada ao aparecer). */
export function ErroFormulario({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p className="s-aviso s-aviso--erro conta-erro" role="alert">
      <Icone nome="error" tamanho={18} />
      {children}
    </p>
  )
}
