import { Link } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { Marca } from '../../components/Marca'

/** Porta de entrada para quem não tem sessão (welcome_screen.dart, sem Google/Apple na v2 por enquanto). */
export default function BoasVindas() {
  return (
    <div className="tela-auth tela-auth--centro">
      <div className="boas-vindas__brilho" aria-hidden="true" />
      <div className="boas-vindas__marca">
        <Marca tamanho={30} />
        <p>O mapa da torcida brasileira</p>
      </div>

      <ul className="boas-vindas__pontos">
        <li>
          <Icone nome="map" tamanho={20} cor="var(--tr-cyan)" />
          Veja onde cada torcida é mais forte, do estado ao bairro.
        </li>
        <li>
          <Icone nome="leaderboard" tamanho={20} cor="var(--tr-gold)" />
          Rankings de estados, cidades e bairros.
        </li>
        <li>
          <Icone nome="location_on" tamanho={20} cor="var(--tr-cyan)" />
          Marque seu território: seu CEP coloca sua torcida no mapa.
        </li>
      </ul>

      <div className="tela-auth__acoes">
        <Link className="botao botao--primario" to="/cadastro">
          Criar conta
        </Link>
        <Link className="botao botao--secundario" to="/entrar">
          Já tenho conta
        </Link>
        <p className="tela-auth__legal">
          Ao continuar você concorda com a <Link to="/privacidade">política de privacidade</Link>.
        </p>
      </div>
    </div>
  )
}
