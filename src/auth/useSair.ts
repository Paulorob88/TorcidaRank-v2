import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from './contexto'

/**
 * Sair de qualquer página: vai para a home antes de encerrar a sessão (assim a
 * guarda da página logada não manda para /entrar) e então faz o signOut.
 */
export function useSair(): () => Promise<void> {
  const { sair } = useAuth()
  const navegar = useNavigate()
  return useCallback(async () => {
    navegar('/', { replace: true })
    await sair()
  }, [navegar, sair])
}
