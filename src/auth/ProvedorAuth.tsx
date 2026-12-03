import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isAuthApiError, type Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { buscarPerfil, etapaDoPerfil, type Perfil } from '../services/perfil'
import { ContextoAuth, type EstadoAuth } from './contexto'

export function ProvedorAuth({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [sessaoPronta, setSessaoPronta] = useState(false)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [perfilDoUsuario, setPerfilDoUsuario] = useState<string | null>(null)
  const [erroPerfil, setErroPerfil] = useState<string | null>(null)

  const userId = sessao?.user.id ?? null

  useEffect(() => {
    let ativo = true

    async function restaurar() {
      const { data } = await supabase.auth.getSession()
      let atual = data.session
      if (atual) {
        // JWT local pode sobreviver a um usuário removido no servidor.
        const { error } = await supabase.auth.getUser()
        if (error && isAuthApiError(error)) {
          await supabase.auth.signOut()
          atual = null
        }
      }
      // Gate V-001: só sessões com e-mail confirmado entram no app.
      if (atual && !atual.user.email_confirmed_at) {
        await supabase.auth.signOut()
        atual = null
      }
      if (!ativo) return
      setSessao(atual)
      setSessaoPronta(true)
    }
    void restaurar()

    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      if (!ativo) return
      setSessao(novaSessao && novaSessao.user.email_confirmed_at ? novaSessao : null)
    })
    return () => {
      ativo = false
      data.subscription.unsubscribe()
    }
  }, [])

  const carregarPerfil = useCallback(async (id: string) => {
    try {
      const p = await buscarPerfil(id)
      setPerfil(p)
      setErroPerfil(null)
    } catch (e) {
      console.error('[auth] perfil', e)
      setErroPerfil('Não foi possível carregar seu perfil. Verifique sua conexão.')
    } finally {
      setPerfilDoUsuario(id)
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    let ativo = true
    buscarPerfil(userId).then(
      (p) => {
        if (!ativo) return
        setPerfil(p)
        setErroPerfil(null)
        setPerfilDoUsuario(userId)
      },
      (e) => {
        console.error('[auth] perfil', e)
        if (!ativo) return
        setErroPerfil('Não foi possível carregar seu perfil. Verifique sua conexão.')
        setPerfilDoUsuario(userId)
      },
    )
    return () => {
      ativo = false
    }
  }, [userId])

  const recarregarPerfil = useCallback(async () => {
    if (userId) await carregarPerfil(userId)
  }, [userId, carregarPerfil])

  const sair = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const valor = useMemo<EstadoAuth>(() => {
    const perfilPronto = userId !== null && perfilDoUsuario === userId
    const status = !sessaoPronta ? 'carregando' : !userId ? 'anonimo' : perfilPronto ? 'autenticado' : 'carregando'
    const perfilAtual = perfilPronto ? perfil : null
    return {
      status,
      sessao,
      usuario: sessao?.user ?? null,
      perfil: perfilAtual,
      etapa: etapaDoPerfil(perfilAtual),
      erroPerfil: perfilPronto ? erroPerfil : null,
      recarregarPerfil,
      sair,
    }
  }, [sessaoPronta, userId, perfilDoUsuario, perfil, sessao, erroPerfil, recarregarPerfil, sair])

  return <ContextoAuth.Provider value={valor}>{children}</ContextoAuth.Provider>
}
