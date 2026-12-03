import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { EtapaCadastro, Perfil } from '../services/perfil'

export interface EstadoAuth {
  /** carregando: restaurando sessão ou perfil; anonimo: sem sessão; autenticado: sessão válida. */
  status: 'carregando' | 'anonimo' | 'autenticado'
  sessao: Session | null
  usuario: User | null
  perfil: Perfil | null
  etapa: EtapaCadastro
  erroPerfil: string | null
  recarregarPerfil: () => Promise<void>
  sair: () => Promise<void>
}

export const ContextoAuth = createContext<EstadoAuth | null>(null)

export function useAuth(): EstadoAuth {
  const ctx = useContext(ContextoAuth)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <ProvedorAuth>')
  return ctx
}

/**
 * Nome exibido: full_name (gravado no cadastro por e-mail, mesma chave da v1,
 * e também enviado pelo Google), depois name (outros provedores OAuth) e,
 * por último, o começo do e-mail.
 */
export function nomeDoUsuario(usuario: Pick<User, 'user_metadata' | 'email'> | null): string {
  for (const chave of ['full_name', 'name']) {
    const nome: unknown = usuario?.user_metadata?.[chave]
    if (typeof nome === 'string' && nome.trim()) return nome.trim()
  }
  return usuario?.email?.split('@')[0] ?? ''
}
