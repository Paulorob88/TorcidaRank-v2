import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface FolhaProps {
  aberta: boolean
  titulo: string
  onFechar: () => void
  children: ReactNode
}

/** Bottom sheet modal (equivalente ao showModalBottomSheet da v1). */
export function Folha({ aberta, titulo, onFechar, children }: FolhaProps) {
  useEffect(() => {
    if (!aberta) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberta, onFechar])

  if (!aberta) return null
  return createPortal(
    <div className="folha__fundo" onClick={onFechar}>
      <div
        className="folha"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="folha__alca" />
        <div className="folha__titulo">{titulo}</div>
        <div className="folha__conteudo">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

interface ItemFolhaProps {
  selecionado: boolean
  onClick: () => void
  children: ReactNode
  inicio?: ReactNode
  detalhe?: string
}

export function ItemFolha({ selecionado, onClick, children, inicio, detalhe }: ItemFolhaProps) {
  return (
    <button type="button" className={`folha__item${selecionado ? ' folha__item--on' : ''}`} onClick={onClick}>
      {inicio}
      <span className="folha__item-texto">
        <span>{children}</span>
        {detalhe && <span className="folha__item-detalhe">{detalhe}</span>}
      </span>
      {selecionado && <span className="icone folha__check" aria-hidden="true">check</span>}
    </button>
  )
}
