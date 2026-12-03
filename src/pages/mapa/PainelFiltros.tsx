import { useState } from 'react'
import { Icone } from '../../components/Icone'
import { SeletorSexo } from '../../components/SeletorSexo'
import { FolhaEstados, FolhaTimes } from '../../components/Seletores'
import type { Sexo } from '../../lib/sexo'
import type { Estado, Time } from '../../services/catalogo'

interface PainelFiltrosProps {
  times: Time[]
  estados: Estado[]
  timeId: number | null
  estadoSigla: string | null
  sexo: Sexo | null
  onTime: (id: number | null) => void
  onEstado: (estado: Estado | null) => void
  onSexo: (sexo: Sexo | null) => void
  onFechar: () => void
}

/** Painel de filtros do mapa — TIME + ESTADO + SEXO (porte de filter_panel.dart). */
export function PainelFiltros(props: PainelFiltrosProps) {
  const { times, estados, timeId, estadoSigla, sexo } = props
  const [folha, setFolha] = useState<'time' | 'estado' | null>(null)
  const timeSelecionado = times.find((t) => t.id === timeId)

  return (
    <div className="painel-filtros" role="region" aria-label="Filtros do mapa">
      <div className="painel-filtros__cabecalho">
        <span>FILTROS</span>
        <button type="button" className="botao-icone botao-icone--mini" onClick={props.onFechar} aria-label="Fechar filtros">
          <Icone nome="chevron_right" tamanho={16} />
        </button>
      </div>

      <div className="painel-filtros__secao">TIME</div>
      <Pilula
        rotulo={timeId === null ? 'Todos' : (timeSelecionado?.sigla ?? '—')}
        ativo={timeId !== null}
        onAbrir={() => setFolha('time')}
        onLimpar={() => props.onTime(null)}
        desabilitado={times.length === 0}
      />

      <div className="painel-filtros__divisor" />
      <div className="painel-filtros__secao">ESTADO</div>
      <Pilula
        rotulo={estadoSigla ?? 'BR'}
        ativo={estadoSigla !== null}
        onAbrir={() => setFolha('estado')}
        onLimpar={() => props.onEstado(null)}
        desabilitado={estados.length === 0}
      />

      <div className="painel-filtros__divisor" />
      <div className="painel-filtros__secao">SEXO</div>
      <SeletorSexo valor={sexo} onMudar={props.onSexo} />

      <FolhaTimes
        aberta={folha === 'time'}
        times={times}
        selecionadoId={timeId}
        onEscolher={props.onTime}
        onFechar={() => setFolha(null)}
      />
      <FolhaEstados
        aberta={folha === 'estado'}
        estados={estados}
        selecionadoSigla={estadoSigla}
        onEscolher={props.onEstado}
        onFechar={() => setFolha(null)}
      />
    </div>
  )
}

interface PilulaProps {
  rotulo: string
  ativo: boolean
  desabilitado: boolean
  onAbrir: () => void
  onLimpar: () => void
}

function Pilula({ rotulo, ativo, desabilitado, onAbrir, onLimpar }: PilulaProps) {
  return (
    <div className={`pilula-filtro${ativo ? ' pilula-filtro--on' : ''}`}>
      <button type="button" className="pilula-filtro__rotulo" onClick={onAbrir} disabled={desabilitado}>
        {rotulo}
      </button>
      {ativo && (
        <button type="button" className="pilula-filtro__limpar" onClick={onLimpar} aria-label="Limpar filtro">
          <Icone nome="close" tamanho={13} />
        </button>
      )}
    </div>
  )
}
