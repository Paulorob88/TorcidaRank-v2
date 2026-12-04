import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LinkInstagram } from '../../components/site/LinkInstagram'
import { useAuth } from '../../auth/contexto'
import { MapaCalor } from '../../components/mapa/MapaCalor'
import { Monograma } from '../../components/site/Monograma'
import type { MapaLibre } from '../../lib/maplibre'
import { useSeo } from '../../lib/seo'
import { useCatalogo } from '../../lib/useCatalogo'
import { centroBairro } from '../../services/territorio'
import '../../components/conta/conta.css'

const FILTROS = { timeId: null, estadoUf: null, sexo: null }

/**
 * Fim do cadastro (ux-site §5.6): voa do Brasil até o CENTROIDE do bairro
 * (nunca a coordenada do CEP) e destaca o ponto. Sem centroide ainda, o
 * bairro está na fila de enriquecimento e a tela diz isso.
 */
export default function NoMapa() {
  useSeo('Você está no mapa', 'Seu território foi marcado.')
  const { perfil } = useAuth()
  const { timePorId } = useCatalogo()
  const mapaRef = useRef<MapaLibre | null>(null)
  const [centro, setCentro] = useState<{ estado: 'carregando' } | { estado: 'ok'; ponto: [number, number] | null }>({ estado: 'carregando' })
  const time = perfil?.timeId ? (timePorId.get(perfil.timeId) ?? null) : null

  useEffect(() => {
    if (!perfil?.bairroId) return
    let vigente = true
    centroBairro(perfil.bairroId).then(
      (ponto) => vigente && setCentro({ estado: 'ok', ponto }),
      (e) => {
        console.error('[no mapa] centroide', e)
        if (vigente) setCentro({ estado: 'ok', ponto: null })
      },
    )
    return () => {
      vigente = false
    }
  }, [perfil?.bairroId])

  const ponto = centro.estado === 'ok' ? centro.ponto : null
  useEffect(() => {
    const m = mapaRef.current
    if (!m || !ponto) return
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduzido) m.jumpTo({ center: ponto, zoom: 13 })
    else m.flyTo({ center: ponto, zoom: 13, duration: 4500, essential: true })
  }, [ponto])

  return (
    <div className="no-mapa">
      <MapaCalor
        filtros={FILTROS}
        interativo={false}
        destaque={ponto}
        className="no-mapa__mapa"
        rotulo="Mapa voando até o seu bairro"
        aoCriar={(m) => {
          mapaRef.current = m
          if (ponto) m.flyTo({ center: ponto, zoom: 13, duration: 4500 })
        }}
      />
      <div className="no-mapa__cartao s-cartao s-cartao--flutuante">
        {time && <Monograma time={time} tamanho={64} decorativo />}
        <p className="s-sobretitulo">Cadastro concluído</p>
        <h1 className="s-h1">
          Você está <span className="s-gold">no mapa!</span>
        </h1>
        <p className="s-texto-2">
          {perfil?.bairro ? `${perfil.bairro} · ${perfil.cidade ?? ''} · ${perfil.uf ?? ''}` : 'Seu território foi marcado.'}
          {time ? ` Mais um torcedor do ${time.nome} por aqui.` : ''}
        </p>
        {centro.estado === 'ok' && !ponto && (
          <p className="s-aviso" role="status">
            Seu bairro ainda está sendo posicionado no mapa. Ele já conta no ranking e aparece no mapa assim que a posição for confirmada.
          </p>
        )}
        <div className="no-mapa__acoes">
          <Link className="s-botao s-botao--primario" to={perfil?.bairroId ? `/mapa?sel=bairro:${perfil.bairroId}` : '/mapa'}>
            Ver meu território
          </Link>
          <Link className="s-botao s-botao--secundario" to={perfil?.uf ? `/ranking?nivel=bairro&uf=${perfil.uf}` : '/ranking'}>
            Ver o ranking
          </Link>
        </div>
        <p className="no-mapa__social">
          <LinkInstagram texto="Siga @torcidarank no Instagram" />
        </p>
      </div>
    </div>
  )
}
