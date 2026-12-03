import { useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { nomeDoUsuario, useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { useSair } from '../../auth/useSair'
import { useCatalogo } from '../../lib/useCatalogo'
import { Icone } from '../Icone'
import { MarcaComEscudo } from '../Marca'
import { Avatar } from './Avatar'
import { BotaoEntrar } from './BotaoEntrar'
import { Monograma } from './Monograma'
import { LINKS_PRINCIPAIS } from './navegacao'

const FOCAVEIS = 'a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])'

/**
 * Menu em tela cheia do celular (ux-site §4.2): fecha com ✕, Esc ou ao
 * navegar; o foco fica preso dentro dele enquanto aberto.
 */
export function MenuCelular({ onFechar }: { onFechar: () => void }) {
  const { status, usuario, perfil, etapa } = useAuth()
  const sair = useSair()
  const { timePorId } = useCatalogo()
  const painel = useRef<HTMLDivElement>(null)
  const local = useLocation()
  const caminhoInicial = useRef(local.pathname)
  const meuTime = perfil?.timeId ? (timePorId.get(perfil.timeId) ?? null) : null

  useEffect(() => {
    if (local.pathname !== caminhoInicial.current) onFechar()
  }, [local.pathname, onFechar])

  useEffect(() => {
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    painel.current?.querySelector<HTMLElement>(FOCAVEIS)?.focus()
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onFechar()
        return
      }
      if (e.key !== 'Tab' || !painel.current) return
      const itens = [...painel.current.querySelectorAll<HTMLElement>(FOCAVEIS)]
      if (itens.length === 0) return
      const primeiro = itens[0]
      const ultimo = itens[itens.length - 1]
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', tecla)
    return () => {
      document.body.style.overflow = anterior
      document.removeEventListener('keydown', tecla)
    }
  }, [onFechar])

  return (
    <div className="s-menu" id="menu-celular" role="dialog" aria-modal="true" aria-label="Menu" ref={painel}>
      <div className="s-menu__cabeca">
        <Link to="/" className="s-topo__marca" onClick={onFechar} aria-label="TorcidaRank, página inicial">
          <MarcaComEscudo />
          <span className="so-leitor">Página inicial</span>
        </Link>
        <button type="button" className="s-botao-icone s-botao-icone--sem-borda" aria-label="Fechar menu" onClick={onFechar}>
          <Icone nome="close" tamanho={26} />
        </button>
      </div>

      <nav className="s-menu__links" aria-label="Principal">
        {LINKS_PRINCIPAIS.map((l) => (
          <NavLink key={l.para} className="s-menu__link" to={l.para} onClick={onFechar}>
            {l.rotulo}
            <Icone nome="arrow_forward" tamanho={22} />
          </NavLink>
        ))}
      </nav>

      <div className="s-menu__bloco">
        {status === 'autenticado' ? (
          <>
            <div className="s-time">
              <Avatar usuario={usuario} className="s-avatar--40" />
              {meuTime && <Monograma time={meuTime} tamanho={28} decorativo />}
              <div>
                <strong>{nomeDoUsuario(usuario)}</strong>
                {meuTime && <p className="s-legenda">Torcedor do {meuTime.nome}</p>}
              </div>
            </div>
            {etapa !== 'completo' && (
              <Link className="s-botao s-botao--primario" to={ROTA_ETAPA[etapa]} onClick={onFechar}>
                Completar cadastro
              </Link>
            )}
            <Link className="s-botao s-botao--secundario" to="/perfil" onClick={onFechar}>
              <Icone nome="person" tamanho={20} />
              Meu perfil
            </Link>
            <Link className="s-botao s-botao--secundario" to="/ranking/panorama" onClick={onFechar}>
              <Icone nome="insights" tamanho={20} />
              Estatísticas
            </Link>
            <button
              type="button"
              className="s-botao s-botao--fantasma"
              onClick={() => {
                onFechar()
                void sair()
              }}
            >
              <Icone nome="logout" tamanho={20} />
              Sair
            </button>
            <Link className="s-menu__excluir" to="/perfil#excluir-conta" onClick={onFechar}>
              <Icone nome="delete_forever" tamanho={20} />
              Excluir conta
            </Link>
          </>
        ) : (
          <BotaoEntrar className="s-botao s-botao--secundario s-botao--contorno-cyan" />
        )}
      </div>

      <div className="s-menu__rodape">
        <Link to="/ranking/panorama" onClick={onFechar}>
          Panorama
        </Link>
        <Link to="/privacidade" onClick={onFechar}>
          Privacidade
        </Link>
      </div>
    </div>
  )
}
