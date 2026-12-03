import { useEffect, useState } from 'react'
import { Chip, ChipSexo } from '../../components/Chips'
import { Escudo } from '../../components/Escudo'
import { FolhaTimes } from '../../components/Seletores'
import { formatarCompacto, formatarInteiro } from '../../lib/formatar'
import { ROTULO_SEXO, SEXOS, type Sexo } from '../../lib/sexo'
import { useCatalogo } from '../../lib/useCatalogo'
import { buscarEstatisticas, type Estatisticas } from '../../services/estatisticas'
import { BarraEmpilhada, BarrasHorizontais, CartaoGrafico, CartaoMetrica, Colunas } from './Graficos'

const CLASSE_SEXO: Record<Sexo, string> = {
  masculino: 'cor-ciano',
  feminino: 'cor-gold',
  outro: 'cor-neutra',
  prefiro_nao_informar: 'cor-neutra-escura',
}

type Carga = { tipo: 'carregando' } | { tipo: 'erro' } | { tipo: 'ok'; chave: string; dados: Estatisticas }

export default function StatsPagina() {
  const { times, timePorId } = useCatalogo()
  const [timeId, setTimeId] = useState<number | null>(null)
  const [sexo, setSexo] = useState<Sexo | null>(null)
  const [folhaTimes, setFolhaTimes] = useState(false)
  const [carga, setCarga] = useState<Carga>({ tipo: 'carregando' })
  const [tentativa, setTentativa] = useState(0)
  const chave = `${timeId}|${sexo}|${tentativa}`

  useEffect(() => {
    let vigente = true
    buscarEstatisticas({ timeId, sexo })
      .then((dados) => vigente && setCarga({ tipo: 'ok', chave, dados }))
      .catch((e) => {
        console.error('[stats]', e)
        if (vigente) setCarga({ tipo: 'erro' })
      })
    return () => {
      vigente = false
    }
  }, [chave, timeId, sexo])

  const time = timeId !== null ? timePorId.get(timeId) : undefined
  const desatualizado = carga.tipo === 'ok' && carga.chave !== chave

  return (
    <div className="pagina">
      <div className="pagina__topo">
        <span className="pagina__sobretitulo">ESTATÍSTICAS</span>
      </div>
      <h1 className="pagina__titulo">
        Brasil · <span className="ciano">{time ? time.nome : 'todas as torcidas'}</span>
      </h1>
      <p className="pagina__frescor">contagens em tempo real, sempre agregadas</p>

      <div className="chips">
        <Chip icone="sports_soccer" rotulo={time ? time.sigla : 'Todos os times'} ativo={timeId !== null} onClick={() => setFolhaTimes(true)} />
        <ChipSexo valor={sexo} onMudar={setSexo} />
      </div>

      {carga.tipo === 'erro' ? (
        <div className="vazio">
          <p>Erro ao carregar as estatísticas.</p>
          <button type="button" className="botao-texto" onClick={() => setTentativa((n) => n + 1)}>
            Tentar novamente
          </button>
        </div>
      ) : carga.tipo === 'carregando' ? (
        <div className="carregando-bloco">
          <span className="girador" />
        </div>
      ) : (
        <div className={`stats${desatualizado ? ' stats--carregando' : ''}`} aria-busy={desatualizado}>
          <div className="grade-metricas">
            <CartaoMetrica icone="groups" valor={formatarCompacto(carga.dados.torcedores)} rotulo="Torcedores" tinta="ciano" />
            <CartaoMetrica icone="shield" valor={`${carga.dados.estados}/${carga.dados.totalEstados}`} rotulo="Estados" tinta="gold" />
            <CartaoMetrica icone="location_city" valor={formatarInteiro(carga.dados.municipios)} rotulo="Municípios" tinta="ciano" />
            <CartaoMetrica
              icone={timeId === null ? 'sports_soccer' : 'holiday_village'}
              valor={formatarInteiro(timeId === null ? carga.dados.times : carga.dados.bairros)}
              rotulo={timeId === null ? 'Times com torcida' : 'Bairros'}
              tinta="ciano"
            />
          </div>

          {sexo === null && (
            <CartaoGrafico titulo="PÚBLICO" subtitulo="Distribuição por sexo">
              <BarraEmpilhada
                segmentos={SEXOS.map((s) => ({
                  chave: s,
                  rotulo: ROTULO_SEXO[s],
                  total: carga.dados.porSexo.find((x) => x.sexo === s)?.total ?? 0,
                  classe: CLASSE_SEXO[s],
                }))}
              />
            </CartaoGrafico>
          )}

          <CartaoGrafico titulo="PÚBLICO" subtitulo="Faixas etárias">
            <Colunas itens={carga.dados.porFaixa} />
          </CartaoGrafico>

          <CartaoGrafico titulo="COBERTURA" subtitulo="Distribuição por região">
            <BarrasHorizontais itens={carga.dados.porRegiao.map((r) => ({ chave: r.rotulo, rotulo: r.rotulo, total: r.total }))} />
          </CartaoGrafico>

          <CartaoGrafico titulo="COBERTURA" subtitulo="Top estados">
            <BarrasHorizontais
              modo="absoluto"
              itens={carga.dados.porEstado.slice(0, 10).map((e) => ({ chave: e.rotulo, rotulo: e.rotulo, total: e.total }))}
            />
          </CartaoGrafico>

          {timeId === null && (
            <CartaoGrafico titulo="TOP 10 TIMES" subtitulo="Torcedores cadastrados">
              <BarrasHorizontais
                modo="absoluto"
                itens={carga.dados.porTime.slice(0, 10).map((t) => {
                  const info = timePorId.get(t.timeId)
                  return {
                    chave: String(t.timeId),
                    rotulo: info ? (
                      <span className="rotulo-time">
                        <Escudo sigla={info.sigla} cor={info.corPrimaria} escudoUrl={info.escudoUrl} tamanho={20} />
                        {info.sigla}
                      </span>
                    ) : (
                      '—'
                    ),
                    total: t.total,
                  }
                })}
              />
            </CartaoGrafico>
          )}
        </div>
      )}

      <FolhaTimes aberta={folhaTimes} times={times} selecionadoId={timeId} onEscolher={setTimeId} onFechar={() => setFolhaTimes(false)} />
    </div>
  )
}
