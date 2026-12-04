import { Link } from 'react-router-dom'
import { EMAIL_CONTATO, SLOGAN } from '../../lib/site'
import { LinkInstagram } from './LinkInstagram'

/** Rodapé do site (ux-site §4.3). Rede social: só o Instagram oficial (decisão de 2026-12-04). */
export function Rodape() {
  return (
    <footer className="s-rodape">
      <div className="s-container">
        <div className="s-rodape__grade">
          <div className="s-rodape__marca">
            <img className="s-rodape__logo" src="/brand/logo-horizontal-600.png" alt="TorcidaRank" width={177} height={44} loading="lazy" decoding="async" />
            <p className="s-texto-2">{SLOGAN}</p>
            <LinkInstagram />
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
        </div>
      </div>
    </footer>
  )
}
