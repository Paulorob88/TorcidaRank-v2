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
  /** Conta recusada na volta do Google (e-mail que não é @gmail.com): a sessão é encerrada. */
  avisoConta: string | null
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
 * Nome exibido: full_name (enviado pelo Google; mesma chave da v1), depois
 * name e, por último, o começo do e-mail.
 */
export function nomeDoUsuario(usuario: Pick<User, 'user_metadata' | 'email'> | null): string {
  for (const chave of ['full_name', 'name']) {
    const nome: unknown = usuario?.user_metadata?.[chave]
    if (typeof nome === 'string' && nome.trim()) return nome.trim()
  }
  return usuario?.email?.split('@')[0] ?? ''
}

/** Foto do Google: avatar_url (Supabase) ou picture (OpenID). Só https. */
export function fotoDoUsuario(usuario: Pick<User, 'user_metadata'> | null): string | null {
  for (const chave of ['avatar_url', 'picture']) {
    const url: unknown = usuario?.user_metadata?.[chave]
    if (typeof url === 'string' && url.startsWith('https://')) return url
  }
  return null
}
