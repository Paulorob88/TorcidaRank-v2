import { Link } from 'react-router-dom'
import { EMAIL_CONTATO } from '../../lib/site'
import { Marca } from '../Marca'

/** Rodapé do site (ux-site §4.3). Sem redes sociais por decisão de 2026-12-03. */
export function Rodape() {
  return (
    <footer className="s-rodape">
      <div className="s-container">
        <div className="s-rodape__grade">
          <div className="s-rodape__marca">
            <Marca tamanho={18} />
            <p className="s-texto-2">O mapa de calor das torcidas do Brasil, do estado ao bairro.</p>
          </div>
          <nav className="s-rodape__coluna" aria-label="Explorar">
            <h2 className="s-rodape__titulo">Explorar</h2>
            <Link to="/mapa">Mapa</Link>
            <Link to="/ranking">Ranking</Link>
            <Link to="/times">Times</Link>
            <Link to="/comparar">Comparar</Link>
            <Link to="/ranking/panorama">Panorama</Link>
          </nav>
          <nav className="s-rodape__coluna" aria-label="Conta">
            <h2 className="s-rodape__titulo">Conta</h2>
            <Link to="/entrar">Entrar</Link>
            <Link to="/cadastro">Cadastro</Link>
            <Link to="/perfil">Perfil</Link>
          </nav>
          <nav className="s-rodape__coluna" aria-label="Sobre">
            <h2 className="s-rodape__titulo">Sobre</h2>
            <Link to="/#como-funciona">Como funciona</Link>
            <Link to="/privacidade">Privacidade</Link>
            <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>
          </nav>
        </div>
        <div className="s-rodape__linha s-legenda">
          <p>Dados agregados de torcedores cadastrados. Atualização em tempo real.</p>
          <p>
            Mapa ©{' '}
            <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">
              MapTiler
            </a>{' '}
            ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              colaboradores do OpenStreetMap
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}
