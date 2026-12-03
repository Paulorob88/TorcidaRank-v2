import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/contexto'
import { Botao, CabecalhoAuth, MensagemErro } from '../../components/Formulario'
import { ListaTimes } from '../../components/ListaTimes'
import { listarTimes, type Time } from '../../services/catalogo'
import { salvarPrimeiroTime } from '../../services/cadastro'

/** Etapa 4 do cadastro: time do coração (team_selection_screen.dart). */
export default function EscolhaTime() {
  const { usuario, recarregarPerfil, sair } = useAuth()
  const navegar = useNavigate()
  const [times, setTimes] = useState<Time[] | null>(null)
  const [erroLista, setErroLista] = useState(false)
  const [tentativa, setTentativa] = useState(0)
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

  async function confirmar() {
    if (!selecionado || !usuario || salvando) return
    setSalvando(true)
    setErro(null)
    try {
      await salvarPrimeiroTime(usuario.id, selecionado.id)
      await recarregarPerfil()
      navegar('/', { replace: true })
    } catch (e) {
      console.error('[time] salvar', e)
      setErro('Erro ao salvar. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <div className="tela-auth tela-auth--lista">
      <CabecalhoAuth
        passo="4 / 4"
        acao={
          <button type="button" className="botao-texto botao-texto--discreto" onClick={() => void sair()}>
            Sair
          </button>
        }
      />
      <h1 className="tela-auth__titulo">
        Qual é o <span className="gold">seu time?</span>
      </h1>
      <p className="tela-auth__texto">Selecione o time que você torce para aparecer no mapa.</p>

      {erroLista ? (
        <div className="vazio">
          <p>Não foi possível carregar os times.</p>
          <button type="button" className="botao-texto" onClick={() => setTentativa((n) => n + 1)}>
            Tentar novamente
          </button>
        </div>
      ) : times === null ? (
        <div className="carregando-bloco">
          <span className="girador" />
        </div>
      ) : (
        <ListaTimes times={times} selecionadoId={selecionado?.id ?? null} onSelecionar={setSelecionado} />
      )}

      {selecionado && (
        <div className="rodape-fixo">
          <MensagemErro>{erro}</MensagemErro>
          <Botao tipo="button" carregando={salvando} onClick={() => void confirmar()}>
            Confirmar — {selecionado.nome}
          </Botao>
        </div>
      )}
    </div>
  )
}
