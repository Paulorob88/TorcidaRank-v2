import { corDaSigla } from '../../lib/contraste'
import type { Time } from '../../services/catalogo'

export type TamanhoMonograma = 20 | 24 | 28 | 40 | 64 | 120

interface MonogramaProps {
  time: Pick<Time, 'sigla' | 'nome' | 'corPrimaria' | 'corSecundaria'> | null
  tamanho?: TamanhoMonograma
  /** Decorativo quando o nome do time já aparece ao lado (evita leitura dupla). */
  decorativo?: boolean
}

/**
 * Monograma do time (ux-site §2.2): círculo na cor primária com a sigla na
 * secundária, trocada por branco/azul-noite quando o contraste fica abaixo de
 * 4,5:1. Sem escudos oficiais. null = monograma vazio.
 */
export function Monograma({ time, tamanho = 28, decorativo = false }: MonogramaProps) {
  const estilo = { width: tamanho, height: tamanho, fontSize: Math.max(8, Math.round(tamanho * 0.32)) }
  if (!time) {
    return <span className="s-monograma s-monograma--vazio" style={estilo} aria-hidden="true" />
  }
  const sigla = time.sigla.slice(0, 3).toUpperCase()
  const acessivel = decorativo ? { 'aria-hidden': true as const } : { role: 'img', 'aria-label': time.nome }
  return (
    <span
      className="s-monograma"
      style={{ ...estilo, background: time.corPrimaria, color: corDaSigla(time.corPrimaria, time.corSecundaria) }}
      {...acessivel}
    >
      {tamanho >= 24 ? sigla : sigla.slice(0, 1)}
    </span>
  )
}

/** Monograma + nome do time, numa linha. */
export function NomeTime({ time, tamanho = 28 }: { time: MonogramaProps['time']; tamanho?: TamanhoMonograma }) {
  return (
    <span className="s-time">
      <Monograma time={time} tamanho={tamanho} decorativo />
      <span className="s-time__nome">{time?.nome ?? 'Time'}</span>
    </span>
  )
}
