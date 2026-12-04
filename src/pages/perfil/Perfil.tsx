import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { nomeDoUsuario, useAuth } from '../../auth/contexto'
import { useSair } from '../../auth/useSair'
import { Avatar } from '../../components/site/Avatar'
import { Icone } from '../../components/Icone'
import { MapaCalor } from '../../components/mapa/MapaCalor'
import { ErroCarga, Esqueleto } from '../../components/site/Estados'
import { Monograma } from '../../components/site/Monograma'
import { formatarData, formatarDataIso } from '../../lib/formatar'
import { posicaoDoTime, rotuloTorcedores, type PosicaoTime } from '../../lib/lideranca'
import { useSeo } from '../../lib/seo'
import { ROTULO_SEXO } from '../../lib/sexo'
import { useCatalogo } from '../../lib/useCatalogo'
import { exibirTelefone, ocultarCpf } from '../../lib/validadores'
import { ultimaTroca } from '../../services/cadastro'
import { buscarMeuTerritorio, type MeuTerritorio } from '../../services/territorio'
import { DialogoExcluirConta } from '../../components/conta/DialogoExcluirConta'
import { DialogoDadosPessoais, DialogoTrocarEndereco, DialogoTrocarTime } from './Dialogos'
import '../../components/conta/conta.css'
import './perfil.css'

const DIA_MS = 86_400_000
const COOLDOWN_TIME_DIAS = 180
const COOLDOWN_ENDERECO_DIAS = 90

type DialogoAberto = 'dados' | 'time' | 'endereco' | 'excluir' | null

function bloqueioAte(ultima: Date | null, dias: number, agora: number): Date | null {
  if (!ultima) return null
  const ate = new Date(ultima.getTime() + dias * DIA_MS)
  return ate.getTime() > agora ? ate : null
}

function textoPosicao(p: PosicaoTime | null): string {
  if (!p) return 'sem torcedores ainda'
  return `${p.posicao}º${p.empatado ? ' (empate)' : ''} · ${rotuloTorcedores(p.total)}`
}

export default function Perfil() {
  useSeo('Meu perfil', 'Seu território, seu time e os dados da sua conta.')
  const { usuario, perfil, recarregarPerfil } = useAuth()
  const sair = useSair()
  const { hash } = useLocation()
  const { times, timePorId } = useCatalogo()
  const [dialogo, setDialogo] = useState<DialogoAberto>(null)
  const [trocas, setTrocas] = useState<{ time: Date | null; endereco: Date | null; agora: number } | null>(null)
  const [territorio, setTerritorio] = useState<{ bairroId: number; tipo: 'ok'; dados: MeuTerritorio } | { bairroId: number; tipo: 'erro' } | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [saindo, setSaindo] = useState(false)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let vigente = true
    Promise.all([ultimaTroca('team_change_history'), ultimaTroca('address_change_history')]).then(
      ([time, endereco]) => vigente && setTrocas({ time, endereco, agora: Date.now() }),
      (e) => console.error('[perfil] histórico', e),
    )
    return () => {
      vigente = false
    }
  }, [versao])

  // "Excluir conta" do menu do avatar: /perfil#excluir-conta rola até a seção.
  useEffect(() => {
    if (hash === '#excluir-conta') document.getElementById('excluir-conta')?.scrollIntoView({ block: 'center' })
  }, [hash])

  const bairroId = perfil?.bairroId ?? null
  useEffect(() => {
    if (!bairroId) return
    let vigente = true
    buscarMeuTerritorio(bairroId).then(
      (dados) => vigente && setTerritorio({ bairroId, tipo: 'ok', dados }),
      (e) => {
        console.error('[perfil] território', e)
        if (vigente) setTerritorio({ bairroId, tipo: 'erro' })
      },
    )
    return () => {
      vigente = false
    }
  }, [bairroId, versao, tentativa])

  if (!usuario || !perfil) return null

  const nome = nomeDoUsuario(usuario)
  const time = perfil.timeId !== null ? (timePorId.get(perfil.timeId) ?? null) : null
  const bloqueioTime = trocas ? bloqueioAte(trocas.time, COOLDOWN_TIME_DIAS, trocas.agora) : null
  const bloqueioEndereco = trocas ? bloqueioAte(trocas.endereco, COOLDOWN_ENDERECO_DIAS, trocas.agora) : null
  const meu = territorio?.bairroId === bairroId ? territorio : null
  const dados = meu?.tipo === 'ok' ? meu.dados : null
  const criadoEm = new Date(usuario.created_at)

  const aposTroca = async () => {
    await recarregarPerfil()
    setVersao((v) => v + 1)
  }
  const fechar = () => setDialogo(null)

  const posicoes = dados && perfil.timeId !== null
    ? [
        { nivel: 'Bairro', lugar: dados.territorio.bairro?.nome ?? perfil.bairro ?? '—', p: posicaoDoTime(dados.bairro, perfil.timeId) },
        { nivel: 'Cidade', lugar: dados.territorio.municipio?.nome ?? perfil.cidade ?? '—', p: posicaoDoTime(dados.cidade, perfil.timeId) },
        { nivel: 'Estado', lugar: dados.territorio.estado?.sigla ?? perfil.uf ?? '—', p: posicaoDoTime(dados.estado, perfil.timeId) },
      ]
    : []

  return (
    <div className="s-pagina">
      <div className="s-container">
        <header className="perfil-cabecalho">
          <Avatar usuario={usuario} className="perfil-cabecalho__avatar" />
          <div>
            <p className="s-sobretitulo">Meu perfil</p>
            <h1 className="s-h1">{nome}</h1>
            <p className="s-texto-2">
              Torcedor desde {criadoEm.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
              {time ? ` · ${time.nome}` : ''}
            </p>
          </div>
        </header>

        <div className="perfil-colunas">
          <section className="s-cartao perfil-territorio" aria-labelledby="perfil-territorio">
            <h2 id="perfil-territorio" className="s-h3 s-cartao__titulo">
              Meu território
            </h2>
            <div className="perfil-territorio__mapa">
              {dados ? (
                <MapaCalor
                  filtros={{ timeId: null, estadoUf: null, sexo: null }}
                  interativo={false}
                  centro={dados.centro ?? undefined}
                  zoom={dados.centro ? 12.5 : undefined}
                  destaque={dados.territorio.bairro?.lat != null && dados.territorio.bairro.lon != null ? [dados.territorio.bairro.lon, dados.territorio.bairro.lat] : null}
                  rotulo={`Mapa do seu bairro, ${perfil.bairro ?? ''}.`}
                />
              ) : meu?.tipo === 'erro' ? (
                <ErroCarga onTentar={() => setTentativa((n) => n + 1)} />
              ) : (
                <Esqueleto altura={260} raio={12} />
              )}
            </div>
            <p className="perfil-territorio__local">
              <Icone nome="location_on" tamanho={18} className="s-gold" />
              {[perfil.bairro, perfil.cidade, perfil.uf].filter(Boolean).join(' · ') || '—'}
            </p>
            {time && (
              <div className="perfil-posicoes">
                <p className="s-time">
                  <Monograma time={time} tamanho={28} decorativo />
                  <span>
                    Posição do <strong>{time.nome}</strong>
                  </span>
                </p>
                {posicoes.length === 0 ? (
                  <Esqueleto altura={120} raio={12} />
                ) : (
                  <dl className="perfil-posicoes__lista">
                    {posicoes.map((x) => (
                      <div key={x.nivel} className={x.p?.posicao === 1 && !x.p.empatado ? 'perfil-posicoes__lider' : undefined}>
                        <dt>
                          <span className="s-legenda">{x.nivel}</span>
                          <span className="perfil-posicoes__lugar">{x.lugar}</span>
                        </dt>
                        <dd className="s-num">{textoPosicao(x.p)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
            <div className="perfil-territorio__acoes">
              <Link className="s-botao s-botao--secundario s-botao--pequeno" to={bairroId ? `/mapa?sel=bairro:${bairroId}` : '/mapa'}>
                <Icone nome="map" tamanho={18} />
                Ver no mapa
              </Link>
              {time && (
                <Link className="s-botao s-botao--secundario s-botao--pequeno" to={`/comparar?a=${time.slug}`}>
                  <Icone nome="compare_arrows" tamanho={18} />
                  Comparar meu time com…
                </Link>
              )}
            </div>
          </section>

          <div className="perfil-conta">
            <section className="s-cartao" aria-labelledby="perfil-dados">
              <div className="s-cartao__titulo">
                <h2 id="perfil-dados" className="s-h3">
                  Dados pessoais
                </h2>
                <button type="button" className="s-botao s-botao--fantasma s-botao--pequeno" onClick={() => setDialogo('dados')}>
                  Editar
                </button>
              </div>
              <dl className="perfil-dados">
                <div>
                  <dt>Nome</dt>
                  <dd>{nome}</dd>
                </div>
                <div>
                  <dt>E-mail</dt>
                  <dd>{usuario.email}</dd>
                </div>
                <div>
                  <dt>Sexo</dt>
                  <dd>{perfil.sexo ? ROTULO_SEXO[perfil.sexo] : '—'}</dd>
                </div>
                <div>
                  <dt>Nascimento</dt>
                  <dd className="s-num">{perfil.dataNascimento ? formatarDataIso(perfil.dataNascimento) : '—'}</dd>
                </div>
                <div>
                  <dt>CPF</dt>
                  <dd className="s-num">{ocultarCpf(perfil.cpf) || '—'}</dd>
                </div>
                <div>
                  <dt>Celular</dt>
                  <dd className="s-num">{exibirTelefone(perfil.telefone) || '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="s-cartao" aria-labelledby="perfil-time">
              <div className="s-cartao__titulo">
                <h2 id="perfil-time" className="s-h3">
                  Meu time
                </h2>
                <button type="button" className="s-botao s-botao--fantasma s-botao--pequeno" onClick={() => setDialogo('time')}>
                  Trocar
                </button>
              </div>
              <p className="s-time">
                <Monograma time={time} tamanho={40} decorativo />
                <span className="s-time__nome">{time?.nome ?? '—'}</span>
              </p>
              <p className="s-legenda perfil-prazo">
                {bloqueioTime ? `Próxima troca em ${formatarData(bloqueioTime)}.` : 'Troca liberada (uma a cada 180 dias).'}
              </p>
            </section>

            <section className="s-cartao" aria-labelledby="perfil-endereco">
              <div className="s-cartao__titulo">
                <h2 id="perfil-endereco" className="s-h3">
                  Meu endereço
                </h2>
                <button type="button" className="s-botao s-botao--fantasma s-botao--pequeno" onClick={() => setDialogo('endereco')}>
                  Alterar
                </button>
              </div>
              <p>
                {perfil.cep ? <span className="s-num">{`${perfil.cep.slice(0, 5)}-${perfil.cep.slice(5)}`} · </span> : null}
                {[perfil.bairro, perfil.cidade, perfil.uf].filter(Boolean).join(' · ')}
              </p>
              <p className="s-legenda perfil-prazo">
                {bloqueioEndereco ? `Próxima alteração em ${formatarData(bloqueioEndereco)}.` : 'Alteração liberada (uma a cada 90 dias).'}
              </p>
            </section>

            <section className="s-cartao perfil-links" aria-label="Privacidade e sessão">
              <Link to="/privacidade" className="perfil-links__item">
                <Icone nome="policy" tamanho={20} className="s-ciano" />
                Política de privacidade
                <Icone nome="chevron_right" tamanho={20} />
              </Link>
              <button
                type="button"
                className="perfil-links__item"
                disabled={saindo}
                onClick={() => {
                  setSaindo(true)
                  void sair()
                }}
              >
                <Icone nome="logout" tamanho={20} />
                {saindo ? 'Saindo…' : 'Sair'}
              </button>
            </section>

            <section id="excluir-conta" className="s-cartao perfil-perigo" aria-labelledby="perfil-perigo">
              <h2 id="perfil-perigo" className="s-h3">
                Excluir conta
              </h2>
              <p className="s-texto-2">Apaga sua conta, seu endereço, seu time e seu histórico de trocas, e tira você do mapa e dos rankings. Não dá para desfazer.</p>
              <button type="button" className="s-botao s-botao--perigo s-botao--pequeno" onClick={() => setDialogo('excluir')}>
                <Icone nome="delete_forever" tamanho={18} />
                Excluir minha conta
              </button>
            </section>
          </div>
        </div>
      </div>

      {dialogo === 'dados' && <DialogoDadosPessoais onFechar={fechar} userId={usuario.id} nomeAtual={nome} perfil={perfil} onSalvo={recarregarPerfil} />}
      {dialogo === 'time' && <DialogoTrocarTime onFechar={fechar} times={times} timeAtualId={perfil.timeId} bloqueadoAte={bloqueioTime} onTrocado={aposTroca} />}
      {dialogo === 'endereco' && <DialogoTrocarEndereco onFechar={fechar} userId={usuario.id} bloqueadoAte={bloqueioEndereco} onTrocado={aposTroca} />}
      {dialogo === 'excluir' && <DialogoExcluirConta onFechar={fechar} />}
    </div>
  )
}
