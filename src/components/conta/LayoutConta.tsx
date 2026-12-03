import { useEffect, useState, type ReactNode } from 'react'
import { MapaCalor } from '../mapa/MapaCalor'
import { contar } from '../../services/contagem'
import { rotuloTorcedores } from '../../lib/lideranca'
import { useMidia } from '../../lib/useMidia'
import './conta.css'

const ETAPAS = ['Conta', 'Código', 'Endereço', 'Time']
const FILTROS = { timeId: null, estadoUf: null, sexo: null }

/** Stepper do cadastro: "1 Conta · 2 Código · 3 Endereço · 4 Time". */
export function Stepper({ atual }: { atual: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="conta-stepper" aria-label={`Etapa ${atual} de 4`}>
      {ETAPAS.map((nome, i) => {
        const n = i + 1
        const estado = n < atual ? 'feita' : n === atual ? 'atual' : 'futura'
        return (
          <li key={nome} className={`conta-stepper__item conta-stepper__item--${estado}`} aria-current={n === atual ? 'step' : undefined}>
            <span className="conta-stepper__numero" aria-hidden="true">
              {n}
            </span>
            <span>{nome}</span>
            {estado === 'feita' && <span className="so-leitor"> (concluída)</span>}
          </li>
        )
      })}
    </ol>
  )
}

function useTotalTorcedores(): number | null {
  const [total, setTotal] = useState<number | null>(null)
  useEffect(() => {
    let vigente = true
    contar(['time_id']).then(
      (linhas) => vigente && setTotal(linhas.reduce((s, l) => s + l.total, 0)),
      (e) => console.error('[conta] total', e),
    )
    return () => {
      vigente = false
    }
  }, [])
  return total
}

/**
 * Duas colunas (ux-site §5.6): o formulário à esquerda (máx. 440 px) e, no
 * desktop, o mapa vivo desfocado com a frase da marca e o contador real.
 */
export function LayoutConta({ children, largo = false }: { children: ReactNode; largo?: boolean }) {
  const total = useTotalTorcedores()
  // No celular só o formulário (§5.6): o mapa nem é criado.
  const desktop = useMidia('(min-width: 1024px)')
  return (
    <div className="conta">
      <div className={`conta__formulario${largo ? ' conta__formulario--largo' : ''}`}>{children}</div>
      {desktop && (
      <aside className="conta__painel" aria-label="O mapa ao vivo">
        <div className="conta__mapa" aria-hidden="true">
          <MapaCalor filtros={FILTROS} interativo={false} rotulo="Mapa de calor das torcidas" />
        </div>
        <div className="conta__frase">
          <p className="s-display conta__titulo">
            Qual é o seu <span className="s-gold">time do coração?</span>
          </p>
          <p className="conta__contador">
            {total === null ? 'Torcedores marcando território agora' : total === 0 ? 'Seja o primeiro torcedor do mapa' : `${rotuloTorcedores(total)} já marcaram território`}
          </p>
        </div>
      </aside>
      )}
    </div>
  )
}

