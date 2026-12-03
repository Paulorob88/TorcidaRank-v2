import { useEffect, useState } from 'react'
import { Icone } from '../Icone'

/** "Copiar link" da URL atual, que já carrega todo o estado da página (ux-site §3). */
export function CopiarLink({ compacto = false }: { compacto?: boolean }) {
  const [estado, setEstado] = useState<'livre' | 'copiado' | 'falhou'>('livre')

  useEffect(() => {
    if (estado === 'livre') return
    const t = setTimeout(() => setEstado('livre'), 2400)
    return () => clearTimeout(t)
  }, [estado])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setEstado('copiado')
    } catch {
      setEstado('falhou')
    }
  }

  const rotulo = estado === 'copiado' ? 'Link copiado' : estado === 'falhou' ? 'Não foi possível copiar' : 'Copiar link'
  return (
    <button
      type="button"
      className={compacto ? 's-botao-icone' : 's-botao s-botao--secundario s-botao--pequeno'}
      onClick={() => void copiar()}
      aria-label={compacto ? rotulo : undefined}
      title={compacto ? rotulo : undefined}
    >
      <Icone nome={estado === 'copiado' ? 'check' : 'link'} tamanho={18} className={estado === 'copiado' ? 's-copiado' : undefined} />
      {!compacto && <span aria-live="polite">{rotulo}</span>}
    </button>
  )
}
