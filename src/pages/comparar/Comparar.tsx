import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icone } from '../../components/Icone'
import { MapaDuelo, PontoLado, type LadosDuelo } from '../../components/mapa/MapaDuelo'
import { CopiarLink } from '../../components/site/CopiarLink'
import { ErroCarga, Esqueleto, Vazio } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { Seletor } from '../../components/site/Seletor'
import { corDoLadoA, coresComparacao, EMPATE } from '../../lib/coresComparacao'
import { disputasApertadas } from '../../lib/duelo'
import { formatarInteiro, formatarPercentual } from '../../lib/formatar'
import { useSeo } from '../../lib/seo'
import { useCatalogo } from '../../lib/useCatalogo'
import type { Time } from '../../services/catalogo'
import { buscarDuelo, timesMaisTorcedores, type Duelo } from '../../services/duelo'
import './comparar.css'

type Carga = { chave: string; tipo: 'ok'; duelo: Duelo } | { chave: string; tipo: 'erro' }

export default function Comparar() {
  const [params, setParams] = useSearchParams()
  const { times } = useCatalogo()
  const slugA = params.get('a')
  const slugB = params.get('b')
  const a = slugA ? (times.find((t) => t.slug === slugA) ?? null) : null
  const b = slugB && slugB !== slugA ? (times.find((t) => t.slug === slugB) ?? null) : null
  const [carga, setCarga] = useState<Carga | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const chave = `${a?.id}|${b?.id}|${tentativa}`

  useSeo(a && b ? `${a.nome} × ${b.nome}` : 'Comparar times', 'Compare duas torcidas: total de torcedores, estados e cidades em que cada uma lidera, e as disputas mais apertadas.')

  function definir(lado: 'a' | 'b', slug: string | null) {
    setParams(
      (atual) => {
        const p = new URLSearchParams(atual)
        if (slug) p.set(lado, slug)
        else p.delete(lado)
        return p
      },
      { replace: true },
    )
  }

  function inverter() {
    const p = new URLSearchParams()
    if (slugB) p.set('a', slugB)
    if (slugA) p.set('b', slugA)
    setParams(p, { replace: true })
  }

  // Sem escolha: sugere os dois times com mais torcedores (ou completa o lado que falta).
  const precisaSugestao = times.length > 0 && (!slugA || !slugB)
  useEffect(() => {
    if (!precisaSugestao) return
    let vigente = true
    timesMaisTorcedores(3).then(
      (topo) => {
        if (!vigente) return
        const porId = new Map(times.map((t) => [t.id, t]))
        const sugestoes = topo.map((x) => porId.get(x.timeId)?.slug).filter((s): s is string => Boolean(s))
        const p = new URLSearchParams(params)
        const livres = sugestoes.filter((s) => s !== p.get('a') && s !== p.get('b'))
        if (!p.get('a') && livres[0]) p.set('a', livres.shift() as string)
        if (!p.get('b') && livres[0]) p.set('b', livres[0])
        if (p.toString() !== params.toString()) setParams(p, { replace: true })
      },
      (e) => console.error('[comparar] sugestão', e),
    )
    return () => {
      vigente = false
    }
  }, [precisaSugestao]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!a || !b) return
    let vigente = true
    buscarDuelo(a.id, b.id).then(
      (duelo) => vigente && setCarga({ chave, tipo: 'ok', duelo }),
      (e) => {
        console.error('[comparar]', e)
        if (vigente) setCarga({ chave, tipo: 'erro' })
      },
    )
    return () => {
      vigente = false
    }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  const atual = a && b && carga?.chave === chave ? carga : null
  // Cores dos times com a regra de contraste; com um lado só, ele usa a própria cor.
  const cores = a && b ? coresComparacao(a, b) : { a: a ? corDoLadoA(a) : null, b: b ? corDoLadoA(b) : null }
  const estiloCores = { ...(cores.a && { '--s-lado-a': cores.a }), ...(cores.b && { '--s-lado-b': cores.b }) } as CSSProperties

  return (
    <div className="s-pagina" style={estiloCores}>
      <div className="s-container">
        <header className="s-pagina__cabecalho">
          <p className="s-sobretitulo">Comparar</p>
          <h1 className="s-h1">{a && b ? `${a.nome} × ${b.nome}` : 'Time × Time'}</h1>
          <p className="s-legenda">Quem tem mais torcedores e onde cada torcida lidera, cidade por cidade.</p>
        </header>

        <div className="comparar-seletor">
          <LadoSeletor lado="a" time={a} times={times} outro={b} onMudar={(s) => definir('a', s)} />
          <button type="button" className="s-botao-icone comparar-seletor__inverter" onClick={inverter} aria-label="Inverter os times" title="Inverter os times">
            <Icone nome="swap_horiz" tamanho={22} />
          </button>
          <LadoSeletor lado="b" time={b} times={times} outro={a} onMudar={(s) => definir('b', s)} />
          <div className="comparar-seletor__copiar">
            <CopiarLink />
          </div>
        </div>

        {(!a || !b) && times.length > 0 && !precisaSugestao && (
          <Vazio icone="compare_arrows" titulo="Escolha dois times diferentes">
            {a || b
              ? `${(a ?? b)?.nome} já está escolhido. Escolha o outro time para ver o placar e o mapa, cada um na cor do próprio time.`
              : 'Escolha o Time 1 e o Time 2 para ver o placar e o mapa, cada um na cor do próprio time.'}
          </Vazio>
        )}
        {a && b && !atual && (
          <div className="comparar-esqueleto">
            <Esqueleto altura={180} raio={16} />
            <Esqueleto altura={420} raio={16} />
          </div>
        )}
        {atual?.tipo === 'erro' && <ErroCarga onTentar={() => setTentativa((n) => n + 1)} />}
        {a && b && atual?.tipo === 'ok' && cores.a && cores.b && (
          <Resultado a={a} b={b} duelo={atual.duelo} lados={{ a: { nome: a.nome, cor: cores.a }, b: { nome: b.nome, cor: cores.b } }} />
        )}
      </div>
    </div>
  )
}

function LadoSeletor({ lado, time, times, outro, onMudar }: { lado: 'a' | 'b'; time: Time | null; times: Time[]; outro: Time | null; onMudar: (slug: string | null) => void }) {
  return (
    <div className={`comparar-lado comparar-lado--${lado}`}>
      <Monograma time={time} tamanho={40} decorativo />
      <Seletor rotulo={lado === 'a' ? 'Time 1' : 'Time 2'} valor={time?.slug ?? ''} onMudar={(v) => onMudar(v || null)}>
        <option value="">Escolha um time</option>
        {times
          .filter((t) => t.id !== outro?.id)
          .map((t) => (
            <option key={t.id} value={t.slug}>
              {t.nome}
            </option>
          ))}
      </Seletor>
    </div>
  )
}

function LinhaPlacar({ rotulo, a, b }: { rotulo: string; a: number; b: number }) {
  const soma = a + b
  const fa = soma > 0 ? a / soma : 0.5
  return (
    <div className="comparar-placar__linha">
      <span className="comparar-placar__valor comparar-placar__valor--a s-num">{formatarInteiro(a)}</span>
      <div className="comparar-placar__centro">
        <span className="s-legenda">{rotulo}</span>
        <span className="comparar-placar__barra" aria-hidden="true">
          <span className="comparar-placar__parte--a" style={{ flexGrow: soma > 0 ? fa : 1 }} />
          <span className="comparar-placar__parte--b" style={{ flexGrow: soma > 0 ? 1 - fa : 1 }} />
        </span>
      </div>
      <span className="comparar-placar__valor comparar-placar__valor--b s-num">{formatarInteiro(b)}</span>
    </div>
  )
}

function Resultado({ a, b, duelo, lados }: { a: Time; b: Time; duelo: Duelo; lados: LadosDuelo }) {
  if (duelo.totalA + duelo.totalB === 0) {
    return (
      <Vazio
        icone="add_location_alt"
        titulo={`Nem ${a.nome} nem ${b.nome} têm torcedores no mapa ainda`}
        acao={
          <Link className="s-botao s-botao--primario s-botao--pequeno" to="/cadastro">
            Marque seu território
          </Link>
        }
      />
    )
  }
  const disputas = disputasApertadas(duelo.areas, 10)
  return (
    <>
      <section className="s-cartao comparar-placar" aria-label="Placar">
        <div className="comparar-placar__times">
          <span className="s-time">
            <Monograma time={a} tamanho={28} decorativo />
            <span className="s-time__nome">{a.nome}</span>
          </span>
          <span className="s-time">
            <span className="s-time__nome">{b.nome}</span>
            <Monograma time={b} tamanho={28} decorativo />
          </span>
        </div>
        <LinhaPlacar rotulo="Torcedores" a={duelo.totalA} b={duelo.totalB} />
        <LinhaPlacar rotulo="Estados liderados" a={duelo.estadosA} b={duelo.estadosB} />
        <LinhaPlacar rotulo="Cidades lideradas" a={duelo.cidadesA} b={duelo.cidadesB} />
        {duelo.empates > 0 && (
          <p className="s-legenda comparar-placar__empates">
            Empate em {duelo.empates} {duelo.empates === 1 ? 'cidade' : 'cidades'}
          </p>
        )}
      </section>

      <section className="comparar-mapa" aria-labelledby="comparar-mapa-titulo">
        <h2 id="comparar-mapa-titulo" className="s-h3">
          Quem lidera onde
        </h2>
        <MapaDuelo
          duelo={duelo}
          lados={lados}
          className="comparar-mapa__mapa"
          rotulo={`Mapa das cidades: um círculo por cidade na cor de ${a.nome} onde ele tem mais torcedores, na cor de ${b.nome} onde ele tem mais, cinza no empate. A tabela abaixo traz as disputas.`}
        />
        <ul className="comparar-legenda" aria-label="Legenda do mapa">
          <li>
            <PontoLado cor={lados.a.cor} />
            {a.nome} na frente
          </li>
          <li>
            <PontoLado cor={lados.b.cor} />
            {b.nome} na frente
          </li>
          <li>
            <PontoLado cor={EMPATE} />
            Empate
          </li>
          <li className="s-legenda">Tamanho do círculo = torcedores dos dois times somados</li>
        </ul>
      </section>

      <section className="s-cartao" aria-labelledby="comparar-disputas">
        <h2 id="comparar-disputas" className="s-h3 s-cartao__titulo">
          Disputas mais apertadas
        </h2>
        {disputas.length === 0 ? (
          <p className="s-texto-2">Ainda não há cidade com torcedores dos dois times.</p>
        ) : (
          <div className="comparar-tabela-rolagem">
            <table className="comparar-tabela">
              <caption className="so-leitor">Cidades com os dois times, da menor diferença para a maior</caption>
              <thead>
                <tr>
                  <th scope="col">Cidade</th>
                  <th scope="col" className="comparar-tabela__num">
                    <span className="comparar-tabela__sigla">
                      <PontoLado cor={lados.a.cor} />
                      {a.sigla}
                    </span>
                  </th>
                  <th scope="col" className="comparar-tabela__num">
                    <span className="comparar-tabela__sigla">
                      <PontoLado cor={lados.b.cor} />
                      {b.sigla}
                    </span>
                  </th>
                  <th scope="col" className="comparar-tabela__num">
                    Diferença
                  </th>
                </tr>
              </thead>
              <tbody>
                {disputas.map((d) => {
                  const c = duelo.cidades.get(d.areaId)
                  const soma = d.a + d.b
                  return (
                    <tr key={d.areaId}>
                      <th scope="row">
                        <Link to={`/mapa?sel=municipio:${d.areaId}`}>{c?.nome ?? 'Cidade'}</Link>
                        {c?.uf && <span className="s-legenda"> · {c.uf}</span>}
                      </th>
                      <td className="comparar-tabela__num s-num">{formatarInteiro(d.a)}</td>
                      <td className="comparar-tabela__num s-num">{formatarInteiro(d.b)}</td>
                      <td className="comparar-tabela__num s-num">
                        {d.a === d.b ? 'Empate' : soma >= 5 ? formatarPercentual(Math.abs(d.a - d.b) / soma) : formatarInteiro(Math.abs(d.a - d.b))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
