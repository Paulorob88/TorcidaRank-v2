import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icone } from '../Icone'

/**
 * Diálogo modal nativo (<dialog> + showModal): foco preso, Esc e fundo
 * inerte de graça. No celular vira sheet pelo CSS de .s-dialogo.
 */
export function Dialogo({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="s-dialogo"
      aria-labelledby={id}
      // No modo estrito (dev) o efeito roda duas vezes: o close() da limpeza dispara o evento
      // "close" depois que o diálogo já foi reaberto. Só fecha de verdade se ele está fechado.
      onClose={() => {
        if (!ref.current?.open) onFechar()
      }}
      onClick={(e) => {
        // Clique no fundo (fora do corpo) fecha.
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      <div className="s-dialogo__corpo">
        <div className="s-dialogo__cabecalho">
          <h2 id={id} className="s-h3">
            {titulo}
          </h2>
          <button type="button" className="s-botao-icone" aria-label="Fechar" onClick={() => ref.current?.close()}>
            <Icone nome="close" tamanho={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
