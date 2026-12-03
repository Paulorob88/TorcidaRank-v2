import { NavLink } from 'react-router-dom'
import { Icone } from './Icone'

const ABAS = [
  { rota: '/', rotulo: 'Mapa', icone: 'map', tinta: 'ciano' },
  { rota: '/ranking', rotulo: 'Ranking', icone: 'leaderboard', tinta: 'gold' },
  { rota: '/stats', rotulo: 'Stats', icone: 'bar_chart', tinta: 'ciano' },
  { rota: '/perfil', rotulo: 'Perfil', icone: 'person', tinta: 'gold' },
] as const

/** Barra inferior (V2Nav de design/reference/screens-v2.jsx). */
export function NavInferior() {
  return (
    <nav className="nav-inferior" aria-label="Navegação principal">
      {ABAS.map((aba) => (
        <NavLink
          key={aba.rota}
          to={aba.rota}
          end={aba.rota === '/'}
          className={({ isActive }) => `nav-inferior__aba nav-inferior__aba--${aba.tinta}${isActive ? ' nav-inferior__aba--on' : ''}`}
        >
          {({ isActive }) => (
            <>
              <Icone nome={aba.icone} tamanho={23} preenchido={isActive} peso={isActive ? 600 : 400} />
              <span>{aba.rotulo}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
