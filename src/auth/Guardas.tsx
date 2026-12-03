import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { Esqueleto } from '../components/site/Estados'
import { useEffect } from 'react'
import { useAuth } from './contexto'
import { guardarVolta, lerVolta, limparVolta, ROTA_ETAPA } from './rotas'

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
 * Páginas que exigem conta com cadastro completo (e-mail confirmado + bairro_id
 * + time_id, gate V-001): /mapa, /ranking, /ranking/panorama, /times,
 * /times/:slug, /comparar e /perfil (decisão de 2026-12-04). Sem sessão vai
 * para /entrar e volta para cá depois; cadastro incompleto vai para a etapa
 * que falta. A home, /privacidade e as telas de conta continuam públicas.
 */
export function RotaLogada({ children }: { children: ReactNode }) {
  const { status, etapa, erroPerfil } = useAuth()
  const local = useLocation()
  const destino = local.pathname + local.search + local.hash
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'anonimo') {
    guardarVolta(destino)
    return <Navigate to="/entrar" replace state={{ de: destino, aviso: 'Entre com sua conta Gmail para ver o mapa completo.' }} />
  }
  if (erroPerfil) return <ErroPerfil mensagem={erroPerfil} />
  if (etapa !== 'completo') {
    guardarVolta(destino)
    return <Navigate to={ROTA_ETAPA[etapa]} replace />
  }
  return <Chegou>{children}</Chegou>
}

/** Já na página protegida: a volta guardada foi usada. */
function Chegou({ children }: { children: ReactNode }) {
  useEffect(limparVolta, [])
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

/** Entrar e cadastro: quem já tem sessão volta para onde estava ou para a etapa que falta. */
export function RotaAnonima({ children }: { children: ReactNode }) {
  const { status, etapa } = useAuth()
  const local = useLocation()
  if (status === 'carregando') return <TelaCarregando />
  if (status === 'autenticado') {
    const de = (local.state as { de?: string } | null)?.de ?? lerVolta()
    return <Navigate to={etapa === 'completo' && de ? de : ROTA_ETAPA[etapa]} replace />
  }
  return children
}
