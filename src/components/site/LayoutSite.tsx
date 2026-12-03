import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useOnline } from '../../lib/useOnline'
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
  const { pathname, hash } = useLocation()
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
