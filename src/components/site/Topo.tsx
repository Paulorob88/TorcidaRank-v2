import { useCallback, useEffect, useRef, useState, type KeyboardEvent as TeclaReact } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { nomeDoUsuario, useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { useSair } from '../../auth/useSair'
import { useCatalogo } from '../../lib/useCatalogo'
import { Icone } from '../Icone'
import { MarcaComEscudo } from '../Marca'
import { Avatar } from './Avatar'
import { BotaoEntrar } from './BotaoEntrar'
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

/**
 * Menu do avatar: itens são <a>/<button> de verdade. Abre com clique, Enter ou
 * Espaço no avatar; setas percorrem os itens; Espaço também ativa os links; Esc
 * e clique fora fecham, e o foco volta ao avatar.
 */
function MenuConta() {
  const { usuario, perfil } = useAuth()
  const sair = useSair()
  const { timePorId } = useCatalogo()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const nome = nomeDoUsuario(usuario)
  const meuTime = perfil?.timeId ? (timePorId.get(perfil.timeId) ?? null) : null

  const fechar = useCallback((devolverFoco: boolean) => {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }, [])

  useEffect(() => {
    if (!aberto) return
    menu.current?.querySelector<HTMLElement>('.s-conta__item')?.focus()
    // Clique fora: o alvo dentro do menu nunca fecha (o item recebe o próprio clique).
    function fora(e: PointerEvent) {
      if (!raiz.current?.contains(e.target as Node)) fechar(false)
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        fechar(true)
        return
      }
      const itens = [...(menu.current?.querySelectorAll<HTMLElement>('.s-conta__item') ?? [])]
      const i = itens.indexOf(document.activeElement as HTMLElement)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const passo = e.key === 'ArrowDown' ? 1 : -1
        itens[(i + passo + itens.length) % itens.length]?.focus()
      } else if (e.key === 'Tab' && i !== -1 && ((e.shiftKey && i === 0) || (!e.shiftKey && i === itens.length - 1))) {
        fechar(false)
      }
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto, fechar])

  // Espaço num link: mesmo efeito do Enter (botões já respondem às duas teclas).
  const espacoAtiva = (e: TeclaReact<HTMLAnchorElement>) => {
    if (e.key === ' ') {
      e.preventDefault()
      e.currentTarget.click()
    }
  }

  return (
    <div className="s-conta" ref={raiz}>
      <button
        ref={botao}
        type="button"
        className="s-conta__botao"
        aria-expanded={aberto}
        aria-controls="menu-conta"
        onClick={() => setAberto((v) => !v)}
      >
        {meuTime && <Monograma time={meuTime} tamanho={28} decorativo />}
        <Avatar usuario={usuario} />
        <span className="so-leitor">Menu da conta de {nome}</span>
        <Icone nome="expand_more" tamanho={18} />
      </button>
      {aberto && (
        <div className="s-conta__menu" id="menu-conta" ref={menu}>
          <div className="s-conta__cabeca">
            <strong>{nome}</strong>
            {meuTime && <span className="s-legenda">Torcedor do {meuTime.nome}</span>}
          </div>
          <Link className="s-conta__item" to="/perfil" onClick={() => fechar(false)} onKeyDown={espacoAtiva}>
            <Icone nome="person" tamanho={20} />
            Meu perfil
          </Link>
          <Link className="s-conta__item" to="/ranking/panorama" onClick={() => fechar(false)} onKeyDown={espacoAtiva}>
            <Icone nome="insights" tamanho={20} />
            Estatísticas
          </Link>
          <button
            type="button"
            className="s-conta__item"
            onClick={() => {
              fechar(false)
              void sair()
            }}
          >
            <Icone nome="logout" tamanho={20} />
            Sair
          </button>
          <span className="s-conta__separador" aria-hidden="true" />
          <Link className="s-conta__item s-conta__item--perigo" to="/perfil#excluir-conta" onClick={() => fechar(false)} onKeyDown={espacoAtiva}>
            <Icone nome="delete_forever" tamanho={20} />
            Excluir conta
          </Link>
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
          <MarcaComEscudo />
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
            <BotaoEntrar className="s-botao s-botao--secundario s-botao--pequeno s-botao--contorno-cyan" />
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
