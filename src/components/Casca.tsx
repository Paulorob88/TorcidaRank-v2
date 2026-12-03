import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { TelaCarregando } from '../auth/Guardas'
import { NavInferior } from './NavInferior'

/** Layout das abas principais: conteúdo + barra inferior (a barra não pisca ao trocar de aba). */
export function Casca() {
  return (
    <div className="app">
      <main className="app__conteudo">
        <Suspense fallback={<TelaCarregando />}>
          <Outlet />
        </Suspense>
      </main>
      <NavInferior />
    </div>
  )
}
