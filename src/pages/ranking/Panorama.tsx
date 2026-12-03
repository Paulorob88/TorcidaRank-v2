import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { Barras, TEXTO_K } from '../../components/site/Barras'
import { CopiarLink } from '../../components/site/CopiarLink'
import { ErroCarga, Esqueleto, Vazio } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { Seletor } from '../../components/site/Seletor'
import { formatarInteiro } from '../../lib/formatar'
import { useSeo } from '../../lib/seo'
import { ehSexo, ROTULO_SEXO, type Sexo } from '../../lib/sexo'
import { useCatalogo } from '../../lib/useCatalogo'
import type { Time } from '../../services/catalogo'
import { buscarEstatisticas, type Estatisticas } from '../../services/estatisticas'
import { buscarRanking, type EntradaRanking } from '../../services/ranking'
import './ranking.css'
import { SeloAoVivo } from '../../components/site/SeloAoVivo'

const SEXOS_FILTRO: Sexo[] = ['masculino', 'feminino', 'outro']

interface Dados {
  stats: Estatisticas
  municipios: EntradaRanking[]
}

type Carga = { chave: string; tipo: 'ok'; dados: Dados } | { chave: string; tipo: 'erro' }

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = `panorama-${titulo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <section className="s-cartao panorama-bloco" aria-labelledby={id}>
      <h2 id={id} className="s-h3 s-cartao__titulo">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

export default function Panorama() {
  const [params, setParams] = useSearchParams()
  const { times, timePorId } = useCatalogo()
  const slug = params.get('time')
  const sexoParam = params.get('sexo')
  const sexo: Sexo | null = ehSexo(sexoParam) ? sexoParam : null
  const time = slug ? (times.find((t) => t.slug === slug) ?? null) : null
  const [carga, setCarga] = useState<Carga | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const pronto = times.length > 0
  const chave = `${time?.id}|${sexo}|${tentativa}`

  useSeo(time ? `Panorama da torcida do ${time.nome}` : 'Panorama das torcidas', 'Quantos torcedores, onde estão e como se dividem por sexo, idade e região. Só contagens agregadas.')

  function mudar(nome: 'time' | 'sexo', valor: string) {
    setParams(
      (atual) => {
        const p = new URLSearchParams(atual)
        if (valor) p.set(nome, valor)
        else p.delete(nome)
        return p
      },
      { replace: true },
    )
  }

  useEffect(() => {
    if (!pronto) return
    let vigente = true
    const filtros = { timeId: time?.id ?? null, sexo }
    Promise.all([buscarEstatisticas(filtros), buscarRanking('municipio', { ...filtros, estadoDbId: null })]).then(
      ([stats, municipios]) => vigente && setCarga({ chave, tipo: 'ok', dados: { stats, municipios: municipios.slice(0, 10) } }),
      (e) => {
        console.error('[panorama]', e)
        if (vigente) setCarga({ chave, tipo: 'erro' })
      },
    )
    return () => {
      vigente = false
    }
  }, [chave, pronto]) // eslint-disable-line react-hooks/exhaustive-deps

  const atual = carga?.chave === chave ? carga : null

  return (
    <div className="s-pagina">
      <div className="s-container">
        <header className="s-pagina__cabecalho">
          <p className="s-titulo-ao-vivo">
            <span className="s-sobretitulo">Panorama</span>
            <SeloAoVivo />
          </p>
          <h1 className="s-h1">{time ? `A torcida do ${time.nome} em números` : 'As torcidas do Brasil em números'}</h1>
          <p className="s-legenda">Só contagens agregadas. Recortes com menos de 5 pessoas ficam ocultos para proteger quem está aqui.</p>
        </header>

        <div className="ranking-barra">
          <Link className="s-link-seta" to="/ranking">
            <Icone nome="arrow_back" tamanho={18} />
            Voltar ao ranking
          </Link>
          <CopiarLink />
        </div>

        <div className="ranking-filtros">
          <Seletor rotulo="Time" icone="shield" valor={slug ?? ''} onMudar={(v) => mudar('time', v)}>
            <option value="">Todos os times</option>
            {times.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.nome}
              </option>
            ))}
          </Seletor>
          <Seletor rotulo="Sexo" icone="wc" valor={sexo ?? ''} onMudar={(v) => mudar('sexo', v)}>
            <option value="">Todos</option>
            {SEXOS_FILTRO.map((s) => (
              <option key={s} value={s}>
                {ROTULO_SEXO[s]}
              </option>
            ))}
          </Seletor>
        </div>

        <div aria-live="polite" aria-busy={!atual}>
          {!atual && (
            <div className="panorama-grade">
              {Array.from({ length: 6 }, (_, i) => (
                <Esqueleto key={i} altura={220} raio={16} />
              ))}
            </div>
          )}
          {atual?.tipo === 'erro' && <ErroCarga onTentar={() => setTentativa((n) => n + 1)} />}
          {atual?.tipo === 'ok' && <Conteudo dados={atual.dados} timePorId={timePorId} filtroTime={time !== null} />}
        </div>
      </div>
    </div>
  )
}

function Conteudo({ dados, timePorId, filtroTime }: { dados: Dados; timePorId: Map<number, Time>; filtroTime: boolean }) {
  const { stats, municipios } = dados
  const metricas = useMemo(
    () => [
      { rotulo: 'Torcedores', valor: formatarInteiro(stats.torcedores), extra: '' },
      { rotulo: 'Times com torcida', valor: formatarInteiro(stats.times), extra: '' },
      { rotulo: 'Estados', valor: formatarInteiro(stats.estados), extra: `de ${stats.totalEstados}` },
      { rotulo: 'Cidades', valor: formatarInteiro(stats.municipios), extra: '' },
      { rotulo: 'Bairros', valor: formatarInteiro(stats.bairros), extra: '' },
    ],
    [stats],
  )

  if (stats.torcedores === 0) {
    return (
      <Vazio icone="lock" titulo="Nada para mostrar neste recorte">
        {TEXTO_K}
      </Vazio>
    )
  }

  return (
    <>
      <dl className="panorama-metricas">
        {metricas.map((m) => (
          <div key={m.rotulo} className="s-cartao">
            <dt className="s-legenda">{m.rotulo}</dt>
            <dd>
              <span className="s-numero">{m.valor}</span>
              {m.extra && <span className="s-legenda"> {m.extra}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="panorama-grade">
        {!filtroTime && (
          <Bloco titulo="Times">
            <Barras
              total={stats.torcedores}
              linhas={stats.porTime.slice(0, 10).map((t) => {
                const time = timePorId.get(t.timeId) ?? null
                return {
                  chave: t.timeId,
                  total: t.total,
                  rotulo: (
                    <span className="s-time">
                      <Monograma time={time} tamanho={20} decorativo />
                      <span className="s-time__nome">{time?.nome ?? 'Time'}</span>
                    </span>
                  ),
                }
              })}
            />
          </Bloco>
        )}
        <Bloco titulo="Estados">
          <Barras total={stats.torcedores} linhas={stats.porEstado.slice(0, 10).map((e) => ({ chave: e.rotulo, rotulo: e.rotulo, total: e.total }))} />
        </Bloco>
        <Bloco titulo="Cidades">
          <Barras
            total={stats.torcedores}
            linhas={municipios.map((m) => ({ chave: m.id, rotulo: `${m.nome}${m.contexto ? ` · ${m.contexto}` : ''}`, total: m.total }))}
          />
        </Bloco>
        <Bloco titulo="Regiões">
          <Barras total={stats.torcedores} linhas={stats.porRegiao.map((r) => ({ chave: r.rotulo, rotulo: r.rotulo, total: r.total }))} />
        </Bloco>
        <Bloco titulo="Sexo">
          <Barras total={stats.torcedores} linhas={stats.porSexo.map((s) => ({ chave: s.sexo, rotulo: ROTULO_SEXO[s.sexo], total: s.total }))} />
        </Bloco>
        <Bloco titulo="Faixa etária">
          <Barras total={stats.torcedores} linhas={stats.porFaixa.map((f) => ({ chave: f.rotulo, rotulo: f.rotulo === '<10' ? 'Até 9 anos' : `${f.rotulo} anos`, total: f.total }))} />
        </Bloco>
      </div>
    </>
  )
}
