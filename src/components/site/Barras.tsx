import type { ReactNode } from 'react'
import { formatarInteiro, formatarPercentual } from '../../lib/formatar'
import { mostraPercentual } from '../../lib/lideranca'
import { Vazio } from './Estados'

export const TEXTO_K = 'Ainda não há torcedores suficientes neste recorte para mostrar sem identificar ninguém.'

export interface LinhaBarra {
  chave: string | number
  rotulo: ReactNode
  total: number
}

/**
 * Barras horizontais com o valor escrito: a barra é reforço, o número é o dado.
 * A % do total só aparece quando o recorte tem ao menos 5 torcedores (V-004).
 */
export function Barras({ linhas, total, vazio }: { linhas: LinhaBarra[]; total: number; vazio?: ReactNode }) {
  if (linhas.length === 0) {
    return (
      vazio ?? (
        <Vazio icone="lock" titulo="Recorte protegido">
          {TEXTO_K}
        </Vazio>
      )
    )
  }
  const maior = Math.max(...linhas.map((l) => l.total))
  const comPct = mostraPercentual(total)
  return (
    <ol className="s-barras">
      {linhas.map((l) => (
        <li key={l.chave}>
          <span className="s-barras__rotulo">{l.rotulo}</span>
          <span className="s-num">
            {formatarInteiro(l.total)}
            {comPct && <span className="s-legenda"> · {formatarPercentual(l.total / total)}</span>}
          </span>
          <span className="s-barra" aria-hidden="true">
            <span className="s-barra__valor" style={{ width: `${Math.max((l.total / maior) * 100, 3)}%` }} />
          </span>
        </li>
      ))}
    </ol>
  )
}
