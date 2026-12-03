import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProvedorAuth } from './auth/ProvedorAuth'
import { RotaAnonima, RotaEtapa, RotaLogada } from './auth/Guardas'
import { LayoutSite } from './components/site/LayoutSite'
import NaoEncontrado from './pages/site/NaoEncontrado'

const Home = lazy(() => import('./pages/home/Home'))
const Explorador = lazy(() => import('./pages/mapa/Explorador'))
const Ranking = lazy(() => import('./pages/ranking/Ranking'))
const Times = lazy(() => import('./pages/times/Times'))
const TimePagina = lazy(() => import('./pages/times/Time'))
const Comparar = lazy(() => import('./pages/comparar/Comparar'))
const Panorama = lazy(() => import('./pages/ranking/Panorama'))
const Perfil = lazy(() => import('./pages/perfil/Perfil'))
const Entrar = lazy(() => import('./pages/conta/Entrar'))
const Cadastro = lazy(() => import('./pages/conta/Cadastro'))
const NoMapa = lazy(() => import('./pages/conta/NoMapa'))
const Endereco = lazy(() => import('./pages/conta/Endereco'))
const EscolhaTime = lazy(() => import('./pages/conta/EscolhaTime'))
const Privacidade = lazy(() => import('./pages/Privacidade'))

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorAuth>
        <Routes>
          <Route element={<LayoutSite />}>
            {/* Home pública (vitrine); mapa, rankings, times e comparar exigem cadastro completo. */}
            <Route index element={<Home />} />
            <Route path="/mapa" element={<RotaLogada><Explorador /></RotaLogada>} />
            <Route path="/ranking" element={<RotaLogada><Ranking /></RotaLogada>} />
            <Route path="/ranking/panorama" element={<RotaLogada><Panorama /></RotaLogada>} />
            <Route path="/times" element={<RotaLogada><Times /></RotaLogada>} />
            <Route path="/times/:slug" element={<RotaLogada><TimePagina /></RotaLogada>} />
            <Route path="/comparar" element={<RotaLogada><Comparar /></RotaLogada>} />
            <Route path="/entrar" element={<RotaAnonima><Entrar /></RotaAnonima>} />
            <Route path="/cadastro" element={<RotaAnonima><Cadastro /></RotaAnonima>} />
            <Route path="/cadastro/endereco" element={<RotaEtapa etapa="endereco"><Endereco /></RotaEtapa>} />
            <Route path="/cadastro/time" element={<RotaEtapa etapa="time"><EscolhaTime /></RotaEtapa>} />
            <Route path="/cadastro/pronto" element={<RotaLogada><NoMapa /></RotaLogada>} />
            <Route path="/perfil" element={<RotaLogada><Perfil /></RotaLogada>} />
            <Route path="/privacidade" element={<Privacidade />} />

            {/* Compatibilidade com rotas antigas (ux-site §3) */}
            <Route path="/boas-vindas" element={<Navigate to="/" replace />} />
            {/* Login só com Google desde 2026-12-04: não há senha para recuperar. */}
            <Route path="/recuperar-senha" element={<Navigate to="/entrar" replace />} />
            <Route path="/esqueci-senha" element={<Navigate to="/entrar" replace />} />
            <Route path="/stats" element={<Navigate to="/ranking/panorama" replace />} />
            <Route path="/estatisticas" element={<Navigate to="/ranking/panorama" replace />} />

            <Route path="*" element={<NaoEncontrado />} />
          </Route>
        </Routes>
      </ProvedorAuth>
    </BrowserRouter>
  )
}
