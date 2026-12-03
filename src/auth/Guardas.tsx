import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { Esqueleto } from '../components/site/Estados'
import { useAuth } from './contexto'
import { ROTA_ETAPA } from './rotas'

export function TelaCarregando() {
  return (
    <div className="s-pagina s-container" role="status" aria-label="Carregando">
      <Esqueleto largura="36%" altura={36} />
      <Esqueleto largura="60%" altura={18} estilo={{ marginTop: 16 }} />
      <Esqueleto altura={240} raio={16} estilo={{ marginTop: 32 }} />
    </div>
  )
}

function ErroPerfil({ mensagem }: { mensagem: string }) {
  const { recarregarPerfil, sair } = useAuth()
  return (
    <div className="s-pagina s-container">
      <div className="s-vazio s-vazio--erro" role="alert">
        <Icone nome="cloud_off" tamanho={36} className="s-vazio__icone" />
        <p className="s-vazio__titulo">{mensagem}</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="s-botao s-botao--primario s-botao--pequeno" onClick={() => void recarregarPerfil()}>
            Tentar de novo
          </button>
          <button type="button" className="s-botao s-botao--fantasma s-botao--pequeno" onClick={() => void sair()}>
            Sair
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Páginas da conta (/perfil): exigem sessão com e-mail confirmado + bairro_id
 * + time_id (gate V-001). As páginas públicas não usam guarda: visitante e
 * cadastro incompleto navegam livremente (ux-site §12, decisão 6).
 */
export function RotaLogada({ children }: { children: ReactNode }) {
  const { status, etapa, erroPerfil } = useAuth()
  const local = useLocation()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'anonimo') return <Navigate to="/entrar" replace state={{ de: local.pathname }} />
  if (erroPerfil) return <ErroPerfil mensagem={erroPerfil} />
  if (etapa !== 'completo') return <Navigate to={ROTA_ETAPA[etapa]} replace />
  return children
}

/** Etapas do cadastro (endereço, time): exigem sessão; levam à etapa que realmente falta. */
export function RotaEtapa({ etapa: esperada, children }: { etapa: 'endereco' | 'time'; children: ReactNode }) {
  const { status, etapa, erroPerfil } = useAuth()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'anonimo') return <Navigate to="/cadastro" replace />
  if (erroPerfil) return <ErroPerfil mensagem={erroPerfil} />
  // Quem acaba de escolher o time cai em "Você está no mapa" (fim do assistente, §5.6).
  if (etapa === 'completo' && esperada === 'time') return <Navigate to="/cadastro/pronto" replace />
  if (etapa !== esperada) return <Navigate to={ROTA_ETAPA[etapa]} replace />
  return children
}

/** Login e recuperação de senha: quem já tem sessão volta para onde estava ou para a etapa que falta. */
export function RotaAnonima({ children }: { children: ReactNode }) {
  const { status, etapa } = useAuth()
  const local = useLocation()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'autenticado') {
    const de = (local.state as { de?: string } | null)?.de
    return <Navigate to={etapa === 'completo' && de ? de : ROTA_ETAPA[etapa]} replace />
  }
  return children
}
