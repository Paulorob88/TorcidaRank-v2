import { Escudo } from '../../components/Escudo'
import { Icone } from '../../components/Icone'
import { formatarCompacto } from '../../lib/formatar'
import type { Time } from '../../services/catalogo'

export interface ZonaQuente {
  nome: string
  total: number
  pontos: number
  nivel: string
}

interface CartaoZonaQuenteProps {
  zona: ZonaQuente | null
  carregando: boolean
  lider: Time | null
  expandido: boolean
  onAlternar: () => void
}

const ROTULO_PONTOS: Record<string, string> = {
  regiao: 'regiões',
  estado: 'estados',
  municipio: 'municípios',
  distrito: 'distritos',
  bairro: 'bairros',
}

/** "Território dominante": ponto com mais torcedores no viewport (porte de hot_zone_card.dart). */
export function CartaoZonaQuente({ zona, carregando, lider, expandido, onAlternar }: CartaoZonaQuenteProps) {
  if (!expandido) {
    return (
      <button type="button" className="zona-quente-pilula" onClick={onAlternar} aria-expanded={false}>
        <span className="zona-quente__tag">
          <Icone nome="local_fire_department" tamanho={14} preenchido />
          TERRITÓRIO DOMINANTE
        </span>
        <Icone nome="keyboard_arrow_up" tamanho={20} cor="var(--tr-t3)" />
      </button>
    )
  }

  return (
    <div className="zona-quente">
      <button type="button" className="zona-quente__recolher" onClick={onAlternar} aria-expanded aria-label="Recolher card">
        <Icone nome="keyboard_arrow_down" tamanho={20} />
      </button>
      <div className="zona-quente__tag">
        <Icone nome="local_fire_department" tamanho={14} preenchido />
        TERRITÓRIO DOMINANTE
      </div>
      <div className="zona-quente__corpo">
        {lider && <Escudo sigla={lider.sigla} cor={lider.corPrimaria} escudoUrl={lider.escudoUrl} tamanho={42} destaque />}
        <div className="zona-quente__textos">
          <div className={`zona-quente__nome${zona ? '' : ' zona-quente__nome--vazio'}`}>
            {zona ? zona.nome : carregando ? 'Carregando…' : 'Sem torcedores nesta área'}
          </div>
          {lider && zona && (
            <div className="zona-quente__lider">
              <strong>{lider.nome}</strong> lidera na região
            </div>
          )}
        </div>
      </div>
      <div className="zona-quente__metricas">
        <Metrica valor={zona ? '#1' : '—'} rotulo="ranking" tinta="gold" />
        <span className="zona-quente__sep" />
        <Metrica valor={zona ? formatarCompacto(zona.total) : '—'} rotulo="torcedores" tinta="ciano" />
        <span className="zona-quente__sep" />
        <Metrica
          valor={zona ? String(zona.pontos) : '—'}
          rotulo={zona ? (ROTULO_PONTOS[zona.nivel] ?? 'pontos') : 'pontos'}
          tinta="ciano"
        />
      </div>
    </div>
  )
}

function Metrica({ valor, rotulo, tinta }: { valor: string; rotulo: string; tinta: 'gold' | 'ciano' }) {
  return (
    <div className="metrica-inline">
      <div className={`metrica-inline__valor metrica-inline__valor--${tinta}`}>{valor}</div>
      <div className="metrica-inline__rotulo">{rotulo}</div>
    </div>
  )
}
