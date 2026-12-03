import { useEffect, useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { ErroCarga, Esqueleto, Vazio } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { Seletor } from '../../components/site/Seletor'
import { filtrarTimes } from '../../lib/busca'
import { rotuloTorcedores } from '../../lib/lideranca'
import { useSeo } from '../../lib/seo'
import { useCatalogo } from '../../lib/useCatalogo'
import { totaisPorTime } from '../../services/times'
import './times.css'

const SERIES = ['A', 'B', 'C', 'D']

export default function Times() {
  useSeo('Times', 'Os times do TorcidaRank, das séries A a D, com o total de torcedores cadastrados de cada um.')
  const idBusca = useId()
  const [params, setParams] = useSearchParams()
  const { times, estados } = useCatalogo()
  const [busca, setBusca] = useState('')
  const [totais, setTotais] = useState<Map<number, number> | null>(null)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const serie = SERIES.includes(params.get('serie') ?? '') ? params.get('serie') : null
  const uf = params.get('uf')?.toUpperCase() ?? null

  useEffect(() => {
    let vigente = true
    totaisPorTime().then(
      (t) => {
        if (!vigente) return
        setTotais(t)
        setErro(false)
      },
      (e) => {
        console.error('[times]', e)
        if (vigente) setErro(true)
      },
    )
    return () => {
      vigente = false
    }
  }, [tentativa])

  function mudar(nome: 'serie' | 'uf', valor: string | null) {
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

  const lista = useMemo(() => {
    const filtrados = filtrarTimes(times, busca).filter((t) => (!serie || t.serie === serie) && (!uf || t.uf === uf))
    // Com torcida primeiro (mais torcedores no topo); depois por nome.
    return filtrados.sort((a, b) => (totais?.get(b.id) ?? 0) - (totais?.get(a.id) ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [times, busca, serie, uf, totais])

  const ufsComTime = useMemo(() => estados.filter((e) => times.some((t) => t.uf === e.sigla)), [estados, times])

  return (
    <div className="s-pagina">
      <div className="s-container">
        <header className="s-pagina__cabecalho">
          <p className="s-sobretitulo">Times</p>
          <h1 className="s-h1">Escolha um time e veja onde está a torcida</h1>
          <p className="s-legenda">{times.length > 0 ? `${times.length} times das séries A a D.` : ''}</p>
        </header>

        <div className="times-filtros">
          <div className="s-campo">
            <label className="s-campo__rotulo" htmlFor={idBusca}>
              Buscar time
            </label>
            <div className="s-campo__caixa">
              <Icone nome="search" tamanho={20} />
              <input id={idBusca} type="search" placeholder="Nome, sigla ou UF" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
            </div>
          </div>
          <Seletor rotulo="Estado" icone="map" valor={uf ?? ''} onMudar={(v) => mudar('uf', v || null)}>
            <option value="">Todos os estados</option>
            {ufsComTime.map((e) => (
              <option key={e.id} value={e.sigla}>
                {e.nome}
              </option>
            ))}
          </Seletor>
          <div className="times-series">
            <span className="s-campo__rotulo" id={`${idBusca}-serie`}>
              Série
            </span>
            <div className="s-chips" role="group" aria-labelledby={`${idBusca}-serie`}>
              <button type="button" className="s-chip" aria-pressed={!serie} onClick={() => mudar('serie', null)}>
                Todas
              </button>
              {SERIES.map((s) => (
                <button key={s} type="button" className="s-chip" aria-pressed={serie === s} onClick={() => mudar('serie', s)}>
                  Série {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {erro && <ErroCarga mensagem="Não foi possível carregar os totais dos times." onTentar={() => setTentativa((n) => n + 1)} />}

        {times.length === 0 ? (
          <div className="times-grade">
            {Array.from({ length: 12 }, (_, i) => (
              <Esqueleto key={i} altura={180} raio={16} />
            ))}
          </div>
        ) : lista.length === 0 ? (
          <Vazio icone="search_off" titulo="Nenhum time encontrado">
            Tente outro nome ou tire os filtros.
          </Vazio>
        ) : (
          <ul className="times-grade" aria-live="polite">
            {lista.map((t) => {
              const total = totais?.get(t.id) ?? 0
              return (
                <li key={t.id}>
                  <Link className={`times-cartao${totais && total === 0 ? ' times-cartao--vazio' : ''}`} to={`/times/${t.slug}`}>
                    <Monograma time={t} tamanho={64} decorativo />
                    <span className="times-cartao__nome">{t.nome}</span>
                    <span className="s-legenda">
                      {t.uf}
                      {t.serie ? ` · Série ${t.serie}` : ''}
                    </span>
                    <span className="times-cartao__total">
                      {totais === null ? <Esqueleto largura={80} altura={14} /> : total > 0 ? rotuloTorcedores(total) : 'sem torcedores ainda'}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
