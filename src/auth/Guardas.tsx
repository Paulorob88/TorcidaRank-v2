import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Marca } from '../components/Marca'
import { useAuth } from './contexto'
import { ROTA_ETAPA } from './rotas'

export function TelaCarregando() {
  return (
    <div className="tela-carregando" role="status" aria-label="Carregando">
      <Marca tamanho={24} />
      <span className="girador" />
    </div>
  )
}

function ErroPerfil({ mensagem }: { mensagem: string }) {
  const { recarregarPerfil, sair } = useAuth()
  return (
    <div className="tela-carregando">
      <Marca tamanho={22} />
      <p className="tela-carregando__erro">{mensagem}</p>
      <button type="button" className="botao botao--primario" onClick={() => void recarregarPerfil()}>
        Tentar novamente
      </button>
      <button type="button" className="botao-texto" onClick={() => void sair()}>
        Sair
      </button>
    </div>
  )
}

/**
 * Áreas do app (Mapa, Ranking, Stats, Perfil): exigem sessão com e-mail
 * confirmado + bairro_id + time_id. docs/produto.md §14 V-003 (visitante) está
 * em validação, então o acesso sem login fica fechado.
 */
export function RotaProtegida({ children }: { children: ReactNode }) {
  const { status, etapa, erroPerfil } = useAuth()
  const local = useLocation()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'anonimo') return <Navigate to="/boas-vindas" replace state={{ de: local.pathname }} />
  if (erroPerfil) return <ErroPerfil mensagem={erroPerfil} />
  if (etapa !== 'completo') return <Navigate to={ROTA_ETAPA[etapa]} replace />
  return children
}

/** Etapas do cadastro: exigem sessão; levam à etapa que realmente falta. */
export function RotaEtapa({ etapa: esperada, children }: { etapa: 'endereco' | 'time'; children: ReactNode }) {
  const { status, etapa, erroPerfil } = useAuth()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'anonimo') return <Navigate to="/boas-vindas" replace />
  if (erroPerfil) return <ErroPerfil mensagem={erroPerfil} />
  if (etapa !== esperada) return <Navigate to={ROTA_ETAPA[etapa]} replace />
  return children
}

/** Boas-vindas e login: quem já tem sessão vai direto para onde deve estar. */
export function RotaAnonima({ children }: { children: ReactNode }) {
  const { status, etapa } = useAuth()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'autenticado') return <Navigate to={ROTA_ETAPA[etapa]} replace />
  return children
}

/**
 * Áreas públicas (mapa de calor e ranking — decisão do Paulo em 2026-12-03,
 * resolve V-003 com "mapa somente leitura"): visitante entra; quem tem sessão
 * com cadastro incompleto é levado à etapa que falta.
 */
export function RotaPublica({ children }: { children: ReactNode }) {
  const { status, etapa, erroPerfil } = useAuth()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'autenticado' && erroPerfil) return <ErroPerfil mensagem={erroPerfil} />
  if (status === 'autenticado' && etapa !== 'completo') return <Navigate to={ROTA_ETAPA[etapa]} replace />
  return children
}
