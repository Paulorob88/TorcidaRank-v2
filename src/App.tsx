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
const PerfilPagina = lazy(() => import('./pages/perfil/PerfilPagina'))
const Entrar = lazy(() => import('./pages/conta/Entrar'))
const Cadastro = lazy(() => import('./pages/conta/Cadastro'))
const RecuperarSenha = lazy(() => import('./pages/conta/RecuperarSenha'))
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
            <Route index element={<Home />} />
            <Route path="/mapa" element={<Explorador />} />
            <Route path="/ranking" element={<Ranking />} />
            <Route path="/ranking/panorama" element={<Panorama />} />
            <Route path="/times" element={<Times />} />
            <Route path="/times/:slug" element={<TimePagina />} />
            <Route path="/comparar" element={<Comparar />} />
            <Route path="/entrar" element={<RotaAnonima><Entrar /></RotaAnonima>} />
            <Route path="/cadastro" element={<Cadastro />} />
            <Route path="/cadastro/endereco" element={<RotaEtapa etapa="endereco"><Endereco /></RotaEtapa>} />
            <Route path="/cadastro/time" element={<RotaEtapa etapa="time"><EscolhaTime /></RotaEtapa>} />
            <Route path="/cadastro/pronto" element={<RotaLogada><NoMapa /></RotaLogada>} />
            <Route path="/recuperar-senha" element={<RecuperarSenha />} />
            <Route path="/perfil" element={<RotaLogada><PerfilPagina /></RotaLogada>} />
            <Route path="/privacidade" element={<Privacidade />} />

            {/* Compatibilidade com rotas antigas (ux-site §3) */}
            <Route path="/boas-vindas" element={<Navigate to="/" replace />} />
            <Route path="/esqueci-senha" element={<Navigate to="/recuperar-senha" replace />} />
            <Route path="/stats" element={<Navigate to="/ranking/panorama" replace />} />
            <Route path="/estatisticas" element={<Navigate to="/ranking/panorama" replace />} />

            <Route path="*" element={<NaoEncontrado />} />
          </Route>
        </Routes>
      </ProvedorAuth>
    </BrowserRouter>
  )
}
