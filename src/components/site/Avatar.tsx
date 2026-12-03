import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { fotoDoUsuario, nomeDoUsuario } from '../../auth/contexto'

/**
 * Foto do Google (user_metadata.avatar_url ou picture) com a inicial do nome
 * por baixo: se a foto faltar ou falhar ao carregar, fica a inicial.
 * referrerPolicy="no-referrer": as fotos de lh3.googleusercontent.com recusam
 * pedidos com Referer de outro site.
 */
export function Avatar({ usuario, className }: { usuario: Pick<User, 'user_metadata' | 'email'> | null; className?: string }) {
  const foto = fotoDoUsuario(usuario)
  const [falhou, setFalhou] = useState<string | null>(null)
  const inicial = nomeDoUsuario(usuario).slice(0, 1).toUpperCase()
  return (
    <span className={`s-avatar${className ? ` ${className}` : ''}`} aria-hidden="true">
      {foto && falhou !== foto ? <img className="s-avatar__foto" src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFalhou(foto)} /> : inicial}
    </span>
  )
}
