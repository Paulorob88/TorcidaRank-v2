import type { ReactNode } from 'react'

/** Selo "Ao vivo": os dados vêm das contagens em tempo real (ux-site §6). */
export function SeloAoVivo({ children }: { children?: ReactNode }) {
  return (
    <span className="s-ao-vivo">
      <span className="s-ao-vivo__pulso" aria-hidden="true" />
      Ao vivo
      {children}
    </span>
  )
}
