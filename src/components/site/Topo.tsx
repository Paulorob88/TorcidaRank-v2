import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { nomeDoUsuario, useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { useCatalogo } from '../../lib/useCatalogo'
import { Icone } from '../Icone'
import { Marca } from '../Marca'
import { MenuCelular } from './MenuCelular'
import { Monograma } from './Monograma'
import { LINKS_PRINCIPAIS } from './navegacao'

/** Selo gold de cadastro incompleto (ux-site §4.1 e decisão 6 do §12). */
export function SeloCompletar() {
  const { status, etapa } = useAuth()
  if (status !== 'autenticado' || etapa === 'completo') return null
  return (
    <Link className="s-selo" to={ROTA_ETAPA[etapa]}>
      <Icone nome="error" tamanho={16} preenchido />
      Completar cadastro
    </Link>
  )
}

function MenuConta() {
  const { usuario, perfil, sair } = useAuth()
  const { timePorId } = useCatalogo()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const nome = nomeDoUsuario(usuario)
  const meuTime = perfil?.timeId ? (timePorId.get(perfil.timeId) ?? null) : null

  useEffect(() => {
    if (!aberto) return
    function fora(e: MouseEvent) {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false)
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <div className="s-conta" ref={raiz}>
      <button
        type="button"
        className="s-conta__botao"
        aria-expanded={aberto}
        aria-haspopup="true"
        onClick={() => setAberto((v) => !v)}
      >
        {meuTime && <Monograma time={meuTime} tamanho={28} decorativo />}
        <span className="s-avatar" aria-hidden="true">
          {nome.slice(0, 1).toUpperCase()}
        </span>
        <span className="so-leitor">Menu da conta de {nome}</span>
        <Icone nome="expand_more" tamanho={18} />
      </button>
      {aberto && (
        <div className="s-conta__menu">
          <div className="s-conta__cabeca">
            <strong>{nome}</strong>
            {meuTime && <span className="s-legenda">Torcedor do {meuTime.nome}</span>}
          </div>
          <Link className="s-conta__item" to="/perfil" onClick={() => setAberto(false)}>
            <Icone nome="person" tamanho={20} />
            Meu perfil
          </Link>
          <Link className="s-conta__item" to="/ranking/panorama" onClick={() => setAberto(false)}>
            <Icone nome="insights" tamanho={20} />
            Estatísticas
          </Link>
          <button type="button" className="s-conta__item" onClick={() => {
              setAberto(false)
              void sair()
            }}>
            <Icone nome="logout" tamanho={20} />
            Sair
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Barra de topo fixa (ux-site §4). Transparente sobre o hero da home até a
 * página rolar; sólida nas demais. No celular, só a marca e o botão de menu.
 */
export function Topo({ transparente }: { transparente: boolean }) {
  const { status } = useAuth()
  const [rolado, setRolado] = useState(false)
  const [menuAberto, setMenuAberto] = useState(false)
  const botaoMenu = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!transparente) return
    const atualizar = () => setRolado(window.scrollY > 24)
    atualizar()
    window.addEventListener('scroll', atualizar, { passive: true })
    return () => window.removeEventListener('scroll', atualizar)
  }, [transparente])

  const classe = `s-topo${!transparente ? ' s-topo--solido' : rolado ? ' s-topo--rolado' : ''}`

  return (
    <header className={classe}>
      <div className="s-container s-topo__barra">
        <Link className="s-topo__marca" to="/" aria-label="TorcidaRank, página inicial">
          <Marca tamanho={17} />
        </Link>
        <nav className="s-topo__nav" aria-label="Principal">
          {LINKS_PRINCIPAIS.map((l) => (
            <NavLink key={l.para} className="s-topo__link" to={l.para}>
              {l.rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="s-topo__acoes s-topo__acoes--desktop">
          {status === 'autenticado' ? (
            <>
              <SeloCompletar />
              <MenuConta />
            </>
          ) : status === 'anonimo' ? (
            <>
              <Link className="s-botao s-botao--fantasma s-botao--pequeno" to="/entrar">
                Entrar
              </Link>
              <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
                Marque seu território
              </Link>
            </>
          ) : null}
        </div>
        <div className="s-topo__acoes s-topo__acoes--celular">
          <SeloCompletar />
          <button
            ref={botaoMenu}
            type="button"
            className="s-botao-icone s-botao-icone--sem-borda s-topo__menu-botao"
            aria-label="Abrir menu"
            aria-expanded={menuAberto}
            aria-controls="menu-celular"
            onClick={() => setMenuAberto(true)}
          >
            <Icone nome="menu" tamanho={26} />
          </button>
        </div>
      </div>
      {menuAberto && (
        <MenuCelular
          onFechar={() => {
            setMenuAberto(false)
            botaoMenu.current?.focus()
          }}
        />
      )}
    </header>
  )
}
