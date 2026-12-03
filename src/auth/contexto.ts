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

/** Nome exibido: metadata full_name gravado no cadastro (mesma chave da v1). */
export function nomeDoUsuario(usuario: User | null): string {
  const nome = usuario?.user_metadata?.full_name
  if (typeof nome === 'string' && nome.trim()) return nome.trim()
  return usuario?.email?.split('@')[0] ?? ''
}
