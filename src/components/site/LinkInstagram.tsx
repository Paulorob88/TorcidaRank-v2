import { INSTAGRAM_URL, INSTAGRAM_USUARIO } from '../../lib/site'

/** Ícone do Instagram em traço (24×24, segue a cor do texto). */
export function IconeInstagram({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Link para o perfil oficial no Instagram (abre em nova aba). */
export function LinkInstagram({ texto = INSTAGRAM_USUARIO, className = 's-link-instagram' }: { texto?: string; className?: string }) {
  return (
    <a className={className} href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="TorcidaRank no Instagram">
      <IconeInstagram />
      <span>{texto}</span>
    </a>
  )
}
