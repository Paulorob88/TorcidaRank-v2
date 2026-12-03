import { Link } from 'react-router-dom'
import { useSeo } from '../../lib/seo'
import { Icone } from '../../components/Icone'
import { ContornoBrasil } from '../../components/site/ContornoBrasil'

/** 404 desenhado, com atalhos para o mapa e o ranking (ux-site §3). */
export default function NaoEncontrado({ titulo = 'Página não encontrada' }: { titulo?: string }) {
  useSeo(titulo)
  return (
    <div className="s-pagina s-container">
      <div className="s-erro404">
        <ContornoBrasil className="s-erro404__contorno" />
        <p className="s-sobretitulo">Erro 404</p>
        <h1 className="s-h1">{titulo}</h1>
        <p className="s-texto-2">Esse endereço não existe no mapa. Que tal voltar para o jogo?</p>
        <div className="s-erro404__acoes">
          <Link className="s-botao s-botao--primario" to="/mapa">
            <Icone nome="map" tamanho={20} />
            Explorar o mapa
          </Link>
          <Link className="s-botao s-botao--secundario" to="/ranking">
            <Icone nome="leaderboard" tamanho={20} />
            Ver o ranking
          </Link>
        </div>
      </div>
    </div>
  )
}
