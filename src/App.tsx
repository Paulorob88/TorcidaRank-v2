import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProvedorAuth } from './auth/ProvedorAuth'
import { RotaAnonima, RotaEtapa, RotaProtegida, RotaPublica, TelaCarregando } from './auth/Guardas'
import { Casca } from './components/Casca'
import BoasVindas from './pages/auth/BoasVindas'
import Entrar from './pages/auth/Entrar'
import Cadastro from './pages/auth/Cadastro'
import EsqueciSenha from './pages/auth/EsqueciSenha'
import Privacidade from './pages/Privacidade'

const MapaPagina = lazy(() => import('./pages/mapa/MapaPagina'))
const RankingPagina = lazy(() => import('./pages/ranking/RankingPagina'))
const StatsPagina = lazy(() => import('./pages/stats/StatsPagina'))
const PerfilPagina = lazy(() => import('./pages/perfil/PerfilPagina'))
const Endereco = lazy(() => import('./pages/cadastro/Endereco'))
const EscolhaTime = lazy(() => import('./pages/cadastro/EscolhaTime'))

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorAuth>
        <Suspense fallback={<TelaCarregando />}>
          <Routes>
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/boas-vindas" element={<RotaAnonima><BoasVindas /></RotaAnonima>} />
            <Route path="/entrar" element={<RotaAnonima><Entrar /></RotaAnonima>} />
            <Route path="/cadastro" element={<Cadastro />} />
            <Route path="/esqueci-senha" element={<EsqueciSenha />} />
            <Route path="/cadastro/endereco" element={<RotaEtapa etapa="endereco"><Endereco /></RotaEtapa>} />
            <Route path="/cadastro/time" element={<RotaEtapa etapa="time"><EscolhaTime /></RotaEtapa>} />
            <Route element={<RotaPublica><Casca /></RotaPublica>}>
              <Route index element={<MapaPagina />} />
              <Route path="/ranking" element={<RankingPagina />} />
            </Route>
            <Route element={<RotaProtegida><Casca /></RotaProtegida>}>
              <Route path="/stats" element={<StatsPagina />} />
              <Route path="/perfil" element={<PerfilPagina />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ProvedorAuth>
    </BrowserRouter>
  )
}
