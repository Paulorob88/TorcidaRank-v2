import { lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProvedorAuth } from './auth/ProvedorAuth'
import { RotaAnonima, RotaEtapa, RotaLogada } from './auth/Guardas'
import { LayoutSite } from './components/site/LayoutSite'
import NaoEncontrado from './pages/site/NaoEncontrado'
import { PAGINAS, preCarregarPaginas } from './paginas'

const Home = lazy(PAGINAS.home)
const Explorador = lazy(PAGINAS.explorador)
const Ranking = lazy(PAGINAS.ranking)
const Times = lazy(PAGINAS.times)
const TimePagina = lazy(PAGINAS.time)
const Comparar = lazy(PAGINAS.comparar)
const Panorama = lazy(PAGINAS.panorama)
const Perfil = lazy(PAGINAS.perfil)
const Entrar = lazy(PAGINAS.entrar)
const Cadastro = lazy(PAGINAS.cadastro)
const NoMapa = lazy(PAGINAS.noMapa)
const Endereco = lazy(PAGINAS.endereco)
const EscolhaTime = lazy(PAGINAS.escolhaTime)
const Privacidade = lazy(PAGINAS.privacidade)

export default function App() {
  useEffect(preCarregarPaginas, [])
  return (
    // useTransitions={false}: o React Router 7 faz cada navegação dentro de startTransition, e o React
    // mantinha a página antiga (e o item antigo ativo no topo) até o módulo da nova chegar. Parecia que o
    // clique não tinha funcionado. Sem transição, a troca é imediata (esqueleto enquanto carrega).
    <BrowserRouter useTransitions={false}>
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
