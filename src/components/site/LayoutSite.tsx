import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useOnline } from '../../lib/useOnline'
import { Icone } from '../Icone'
import { Esqueleto } from './Estados'
import { Rodape } from './Rodape'
import { Topo } from './Topo'

function CarregandoPagina() {
  return (
    <div className="s-pagina s-container" aria-busy="true" aria-label="Carregando">
      <Esqueleto largura="40%" altura={40} />
      <Esqueleto largura="70%" altura={18} estilo={{ marginTop: 16 }} />
      <Esqueleto altura={320} raio={16} estilo={{ marginTop: 32 }} />
    </div>
  )
}

/**
 * Casca de todas as páginas: "pular para o conteúdo", topo, conteúdo e rodapé.
 * O topo é transparente só sobre o hero da home; o /mapa não tem rodapé.
 */
export function LayoutSite() {
  const { pathname, hash, state } = useLocation()
  // Aviso passado na navegação (ex.: "Sua conta foi excluída."): some em 8 s ou ao fechar.
  const avisoNovo = (state as { avisoSite?: string } | null)?.avisoSite ?? null
  const [aviso, setAviso] = useState<string | null>(null)
  const [avisoVisto, setAvisoVisto] = useState<string | null>(null)
  if (avisoNovo && avisoNovo !== avisoVisto) {
    setAvisoVisto(avisoNovo)
    setAviso(avisoNovo)
  }
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 8000)
    return () => clearTimeout(t)
  }, [aviso])
  const online = useOnline()
  const home = pathname === '/'
  const telaCheia = pathname === '/mapa'

  // Nova rota começa no topo; âncoras (#como-funciona) rolam até o alvo.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
      return
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <a className="s-pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Topo transparente={home} />
      {aviso && (
        <div className="s-aviso s-aviso--ok s-aviso-site" role="status">
          <span>{aviso}</span>
          <button type="button" className="s-botao-icone s-botao-icone--sem-borda" aria-label="Fechar aviso" onClick={() => setAviso(null)}>
            <Icone nome="close" tamanho={18} />
          </button>
        </div>
      )}
      {!online && (
        <div className="s-faixa-offline" role="status">
          Sem conexão. Mostrando o último dado carregado.
        </div>
      )}
      <main id="conteudo" tabIndex={-1} className={telaCheia ? 's-main s-main--tela-cheia' : 's-main'}>
        <Suspense fallback={<CarregandoPagina />}>
          <Outlet />
        </Suspense>
      </main>
      {!telaCheia && <Rodape />}
    </>
  )
}
