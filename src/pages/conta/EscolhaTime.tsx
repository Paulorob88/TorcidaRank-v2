import { useEffect, useId, useMemo, useState } from 'react'
import { useAuth } from '../../auth/contexto'
import { ErroFormulario } from '../../components/conta/CampoTexto'
import { LayoutConta, Stepper } from '../../components/conta/LayoutConta'
import { Icone } from '../../components/Icone'
import { ErroCarga, Esqueleto } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { filtrarTimes } from '../../lib/busca'
import { useSeo } from '../../lib/seo'
import { listarTimes, type Time } from '../../services/catalogo'
import { salvarPrimeiroTime } from '../../services/cadastro'

function GradeTimes({ titulo, times, selecionado, onEscolher }: { titulo: string; times: Time[]; selecionado: Time | null; onEscolher: (t: Time) => void }) {
  const id = useId()
  if (times.length === 0) return null
  return (
    <section aria-labelledby={id} className="conta-times__secao">
      <h2 id={id} className="s-sobretitulo">
        {titulo}
      </h2>
      <ul className="conta-times__grade">
        {times.map((t) => (
          <li key={t.id}>
            <button type="button" className="conta-times__time" aria-pressed={selecionado?.id === t.id} onClick={() => onEscolher(t)}>
              <Monograma time={t} tamanho={40} decorativo />
              <span>{t.nome}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Etapa 4 do cadastro (team_selection_screen.dart): grade com busca, os
 * times da Série A em destaque e confirmação com o monograma grande. Ao
 * salvar, a RotaEtapa leva para "Você está no mapa".
 */
export default function EscolhaTime() {
  useSeo('Seu time', 'Escolha o time do seu coração.')
  const { usuario, recarregarPerfil, sair } = useAuth()
  const idBusca = useId()
  const [times, setTimes] = useState<Time[] | null>(null)
  const [erroLista, setErroLista] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [busca, setBusca] = useState('')
  const [selecionado, setSelecionado] = useState<Time | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    listarTimes().then(
      (lista) => {
        if (!vigente) return
        setTimes(lista)
        setErroLista(false)
      },
      (e) => {
        console.error('[time] lista', e)
        if (vigente) setErroLista(true)
      },
    )
    return () => {
      vigente = false
    }
  }, [tentativa])

  const filtrados = useMemo(() => (times ? filtrarTimes(times, busca) : []), [times, busca])
  const serieA = busca ? [] : filtrados.filter((t) => t.serie === 'A')
  const demais = busca ? filtrados : filtrados.filter((t) => t.serie !== 'A')

  async function confirmar() {
    if (!selecionado || !usuario || salvando) return
    setSalvando(true)
    setErro(null)
    try {
      await salvarPrimeiroTime(usuario.id, selecionado.id)
      await recarregarPerfil()
    } catch (e) {
      console.error('[time] salvar', e)
      setErro('Erro ao salvar. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <LayoutConta largo>
      <div className="conta-form">
        <Stepper atual={4} />
        <header className="conta-form__cabecalho">
          <h1 className="s-h1">
            Qual é o <span className="s-gold">seu time?</span>
          </h1>
          <p className="s-texto-2">Ele vai somar no seu bairro, na sua cidade e no seu estado.</p>
        </header>

        {selecionado && (
          <div className="conta-times__confirmar s-cartao" role="region" aria-label="Confirmação do time">
            <Monograma time={selecionado} tamanho={120} decorativo />
            <p className="s-h3">{selecionado.nome}</p>
            <ErroFormulario>{erro}</ErroFormulario>
            <button type="button" className="s-botao s-botao--primario s-botao--bloco" onClick={() => void confirmar()} disabled={salvando}>
              {salvando ? 'Salvando…' : `Confirmar ${selecionado.nome}`}
            </button>
            <button type="button" className="s-botao s-botao--fantasma s-botao--bloco" onClick={() => setSelecionado(null)} disabled={salvando}>
              Escolher outro
            </button>
          </div>
        )}

        {!selecionado && (
          <>
            <div className="s-campo">
              <label className="s-campo__rotulo" htmlFor={idBusca}>
                Buscar time
              </label>
              <div className="s-campo__caixa">
                <Icone nome="search" tamanho={20} />
                <input id={idBusca} type="search" placeholder="Nome, sigla ou UF" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
              </div>
            </div>
            {erroLista && <ErroCarga mensagem="Não foi possível carregar os times." onTentar={() => setTentativa((n) => n + 1)} />}
            {!erroLista && times === null && <Esqueleto altura={320} raio={16} />}
            {times && filtrados.length === 0 && <p className="s-texto-2">Nenhum time encontrado.</p>}
            <GradeTimes titulo="Série A" times={serieA} selecionado={selecionado} onEscolher={setSelecionado} />
            <GradeTimes titulo={busca ? 'Resultados' : 'Séries B, C e D'} times={demais} selecionado={selecionado} onEscolher={setSelecionado} />
          </>
        )}

        <p className="conta-form__rodape">
          <button type="button" className="conta-link" onClick={() => void sair()}>
            Sair
          </button>
        </p>
      </div>
    </LayoutConta>
  )
}
