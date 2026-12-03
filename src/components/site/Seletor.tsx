import { useId, type ReactNode } from 'react'
import { Icone } from '../Icone'

interface SeletorProps {
  rotulo: string
  valor: string
  onMudar: (valor: string) => void
  children: ReactNode
  icone?: string
  ajuda?: string
}

/** <select> com rótulo visível (ux-site §10: nada de rótulo só para leitor de tela). */
export function Seletor({ rotulo, valor, onMudar, children, icone, ajuda }: SeletorProps) {
  const id = useId()
  return (
    <div className="s-campo">
      <label className="s-campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <div className="s-campo__caixa">
        {icone && <Icone nome={icone} tamanho={18} />}
        <select id={id} value={valor} onChange={(e) => onMudar(e.target.value)} aria-describedby={ajuda ? `${id}-ajuda` : undefined}>
          {children}
        </select>
        <Icone nome="expand_more" tamanho={20} className="s-campo__seta" />
      </div>
      {ajuda && (
        <p className="s-campo__ajuda" id={`${id}-ajuda`}>
          {ajuda}
        </p>
      )}
    </div>
  )
}
