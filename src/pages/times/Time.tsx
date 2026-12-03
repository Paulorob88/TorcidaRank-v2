import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { MapaCalor } from '../../components/mapa/MapaCalor'
import { Barras } from '../../components/site/Barras'
import { CopiarLink } from '../../components/site/CopiarLink'
import { ErroCarga, Esqueleto, Vazio } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { formatarInteiro } from '../../lib/formatar'
import { useSeo } from '../../lib/seo'
import { useCatalogo } from '../../lib/useCatalogo'
import type { EntradaRanking } from '../../services/ranking'
import { buscarPerfilTime, type PerfilTime } from '../../services/times'
import NaoEncontrado from '../site/NaoEncontrado'
import './times.css'

type Aba = 'estado' | 'municipio' | 'bairro'
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'estado', rotulo: 'Estados' },
  { id: 'municipio', rotulo: 'Cidades' },
  { id: 'bairro', rotulo: 'Bairros' },
]

function plural(n: number, um: string, varios: string) {
  return `${formatarInteiro(n)} ${n === 1 ? um : varios}`
}

export default function Time() {
  const { slug } = useParams()
  const { times } = useCatalogo()
  const time = times.find((t) => t.slug === slug) ?? null
  const [carga, setCarga] = useState<{ id: number; tipo: 'ok'; perfil: PerfilTime } | { id: number; tipo: 'erro' } | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [aba, setAba] = useState<Aba>('municipio')

  useSeo(time ? `Torcida do ${time.nome}` : null, time ? `Onde está a torcida do ${time.nome}: estados, cidades e bairros, e onde o time lidera.` : '')

  useEffect(() => {
    if (!time) return
    let vigente = true
    buscarPerfilTime(time.id).then(
      (perfil) => vigente && setCarga({ id: time.id, tipo: 'ok', perfil }),
      (e) => {
        console.error('[time]', e)
        if (vigente) setCarga({ id: time.id, tipo: 'erro' })
      },
    )
    return () => {
      vigente = false
    }
  }, [time, tentativa])

  if (times.length === 0) {
    return (
      <div className="s-pagina">
        <div className="s-container">
          <Esqueleto altura={220} raio={22} />
        </div>
      </div>
    )
  }
  if (!time) return <NaoEncontrado />

  const atual = carga?.id === time.id ? carga : null
  const perfil = atual?.tipo === 'ok' ? atual.perfil : null
  const listas: Record<Aba, EntradaRanking[]> = perfil
    ? { estado: perfil.topEstados, municipio: perfil.topCidades, bairro: perfil.topBairros }
    : { estado: [], municipio: [], bairro: [] }

  return (
    <div className="s-pagina time-pagina">
      <div className="s-container">
        <header className="time-hero" style={{ '--time-cor': time.corPrimaria } as CSSProperties}>
          <Monograma time={time} tamanho={120} decorativo />
          <div className="time-hero__texto">
            <p className="s-sobretitulo">Time</p>
            <h1 className="s-h1">{time.nome}</h1>
            <p className="s-texto-2">
              {time.nomeCompleto} · {time.uf}
              {time.serie ? ` · Série ${time.serie}` : ''}
            </p>
            <p className="time-hero__numeros" aria-live="polite">
              {perfil ? (
                <>
                  <strong>{plural(perfil.total, 'torcedor', 'torcedores')}</strong> · {plural(perfil.estados, 'estado', 'estados')} ·{' '}
                  {plural(perfil.cidades, 'cidade', 'cidades')} · lidera em {plural(perfil.lideradas.length, 'cidade', 'cidades')}
                </>
              ) : atual?.tipo === 'erro' ? (
                'Números indisponíveis agora.'
              ) : (
                <Esqueleto largura={320} altura={18} />
              )}
            </p>
          </div>
          <div className="time-hero__acoes">
            <Link className="s-botao s-botao--secundario s-botao--pequeno" to={`/comparar?a=${time.slug}`}>
              <Icone nome="compare_arrows" tamanho={18} />
              Comparar com…
            </Link>
            <CopiarLink />
          </div>
        </header>

        <section className="time-mapa" aria-labelledby="time-mapa-titulo">
          <div className="time-mapa__cabecalho">
            <h2 id="time-mapa-titulo" className="s-h3">
              Mapa da torcida
            </h2>
            <Link className="s-link-seta" to={`/mapa?time=${time.slug}`}>
              Abrir no explorador
              <Icone nome="arrow_forward" tamanho={18} />
            </Link>
          </div>
          <MapaCalor
            filtros={{ timeId: time.id, estadoUf: null, sexo: null }}
            interativo={false}
            className="time-mapa__mapa"
            rotulo={`Mapa de calor da torcida do ${time.nome}. As listas abaixo trazem os mesmos dados.`}
          />
        </section>

        {atual?.tipo === 'erro' && <ErroCarga onTentar={() => setTentativa((n) => n + 1)} />}

        {perfil && perfil.total === 0 && (
          <Vazio
            icone="add_location_alt"
            titulo={`O ${time.nome} ainda não tem torcedores no mapa`}
            acao={
              <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
                Seja o primeiro
              </Link>
            }
          />
        )}

        {(!atual || (perfil && perfil.total > 0)) && (
          <div className="time-listas">
            <section className="s-cartao" aria-labelledby="time-onde">
              <div className="s-cartao__titulo">
                <h2 id="time-onde" className="s-h3">
                  Onde a torcida está
                </h2>
                <div className="s-abas" role="group" aria-label="Nível">
                  {ABAS.map((a) => (
                    <button key={a.id} type="button" className="s-aba" aria-pressed={aba === a.id} onClick={() => setAba(a.id)}>
                      {a.rotulo}
                    </button>
                  ))}
                </div>
              </div>
              {perfil ? (
                <Barras
                  total={perfil.total}
                  linhas={listas[aba].map((e) => ({
                    chave: e.id,
                    total: e.total,
                    rotulo: aba === 'estado' ? e.nome : `${e.nome}${e.contexto ? ` · ${e.contexto}` : ''}`,
                  }))}
                />
              ) : (
                <Esqueleto altura={160} raio={12} />
              )}
            </section>

            <section className="s-cartao" aria-labelledby="time-lidera">
              <h2 id="time-lidera" className="s-h3 s-cartao__titulo">
                Onde o {time.nome} lidera
              </h2>
              {!perfil && <Esqueleto altura={160} raio={12} />}
              {perfil && perfil.lideradas.length === 0 && <p className="s-texto-2">Ainda não é o nº 1 sozinho em nenhuma cidade.</p>}
              {perfil && perfil.lideradas.length > 0 && (
                <ul className="time-lideradas">
                  {perfil.lideradas.map((c) => (
                    <li key={c.id}>
                      <Link to={`/mapa?sel=municipio:${c.id}`}>
                        <Icone nome="workspace_premium" tamanho={18} preenchido className="s-gold" />
                        {c.nome}
                        {c.uf && <span className="s-legenda"> · {c.uf}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
