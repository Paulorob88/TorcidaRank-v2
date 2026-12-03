import { useMemo, useState } from 'react'
import { filtrarTimes } from '../lib/busca'
import type { Time } from '../services/catalogo'
import { Escudo } from './Escudo'
import { Icone } from './Icone'

interface ListaTimesProps {
  times: Time[]
  selecionadoId: number | null
  onSelecionar: (time: Time) => void
}

/** Busca + lista de times para escolha do time do coração (team_selection_screen.dart). */
export function ListaTimes({ times, selecionadoId, onSelecionar }: ListaTimesProps) {
  const [busca, setBusca] = useState('')
  const filtrados = useMemo(() => filtrarTimes(times, busca), [times, busca])
  return (
    <div className="lista-times">
      <label className="busca">
        <Icone nome="search" tamanho={18} />
        <input
          type="search"
          placeholder="Buscar time..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar time"
        />
      </label>
      <div className="lista-times__itens" role="listbox" aria-label="Times">
        {filtrados.map((t) => {
          const sel = t.id === selecionadoId
          return (
            <button
              key={t.id}
              type="button"
              role="option"
              aria-selected={sel}
              className={`time-item${sel ? ' time-item--on' : ''}`}
              onClick={() => onSelecionar(t)}
            >
              <Escudo sigla={t.sigla} cor={t.corPrimaria} escudoUrl={t.escudoUrl} tamanho={40} />
              <span className="time-item__textos">
                <span className="time-item__nome">{t.nome}</span>
                <span className="time-item__detalhe">
                  {t.uf}
                  {t.serie ? ` · Série ${t.serie}` : ''}
                </span>
              </span>
              {sel && <Icone nome="check_circle" tamanho={20} cor="var(--tr-gold)" preenchido />}
            </button>
          )
        })}
        {filtrados.length === 0 && <p className="vazio">Nenhum time encontrado.</p>}
      </div>
    </div>
  )
}
