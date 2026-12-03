import type { ReactNode } from 'react'
import { Icone } from '../../components/Icone'
import { formatarCompacto, formatarInteiro, formatarPercentual } from '../../lib/formatar'

export function CartaoGrafico({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: ReactNode }) {
  return (
    <section className="cartao-grafico">
      <div className="cartao-grafico__sobretitulo">{titulo}</div>
      <h2 className="cartao-grafico__subtitulo">{subtitulo}</h2>
      {children}
    </section>
  )
}

export function CartaoMetrica({ icone, valor, rotulo, tinta }: { icone: string; valor: string; rotulo: string; tinta: 'ciano' | 'gold' }) {
  return (
    <div className={`cartao-metrica cartao-metrica--${tinta}`}>
      <span className="cartao-metrica__icone">
        <Icone nome={icone} tamanho={17} preenchido />
      </span>
      <div className="cartao-metrica__valor num">{valor}</div>
      <div className="cartao-metrica__rotulo">{rotulo}</div>
    </div>
  )
}

export interface Segmento {
  chave: string
  rotulo: string
  total: number
  classe: string
}

/** Barra empilhada 100% com legenda + percentual em texto (identidade nunca só pela cor). */
export function BarraEmpilhada({ segmentos }: { segmentos: Segmento[] }) {
  const soma = segmentos.reduce((s, x) => s + x.total, 0)
  if (soma === 0) return <p className="vazio">Sem dados neste recorte.</p>
  return (
    <>
      <div className="barra-empilhada" role="img" aria-label={segmentos.map((s) => `${s.rotulo} ${formatarPercentual(s.total / soma)}`).join(', ')}>
        {segmentos
          .filter((s) => s.total > 0)
          .map((s) => (
            <span
              key={s.chave}
              className={`barra-empilhada__parte ${s.classe}`}
              style={{ flexGrow: s.total }}
              title={`${s.rotulo}: ${formatarInteiro(s.total)} (${formatarPercentual(s.total / soma)})`}
            />
          ))}
      </div>
      <ul className="legenda">
        {segmentos.map((s) => (
          <li key={s.chave}>
            <span className={`legenda__amostra ${s.classe}`} />
            <span className="legenda__rotulo">{s.rotulo}</span>
            <span className="legenda__valor num">{formatarPercentual(s.total / soma)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Histograma vertical de série única; o maior valor em gold. */
export function Colunas({ itens }: { itens: { rotulo: string; total: number }[] }) {
  const soma = itens.reduce((s, x) => s + x.total, 0)
  const max = Math.max(0, ...itens.map((i) => i.total))
  if (soma === 0) return <p className="vazio">Sem dados neste recorte.</p>
  return (
    <div className="colunas">
      <div className="colunas__area">
        {itens.map((i) => {
          const pico = i.total === max
          return (
            <div key={i.rotulo} className="colunas__coluna" title={`${i.rotulo}: ${formatarInteiro(i.total)} (${formatarPercentual(i.total / soma)})`}>
              <span className={`colunas__valor num${pico ? ' colunas__valor--pico' : ''}`}>{formatarPercentual(i.total / soma)}</span>
              <span className={`colunas__barra${pico ? ' colunas__barra--pico' : ''}`} style={{ height: `${(i.total / max) * 100}%` }} />
            </div>
          )
        })}
      </div>
      <div className="colunas__eixo">
        {itens.map((i) => (
          <span key={i.rotulo} className={i.total === max ? 'gold' : undefined}>
            {i.rotulo}
          </span>
        ))}
      </div>
    </div>
  )
}

interface ItemBarra {
  chave: string
  rotulo: ReactNode
  total: number
}

/** Barras horizontais de série única com rótulo e valor diretos; o líder em gold. */
export function BarrasHorizontais({ itens, modo = 'percentual' }: { itens: ItemBarra[]; modo?: 'percentual' | 'absoluto' }) {
  const soma = itens.reduce((s, x) => s + x.total, 0)
  const max = Math.max(0, ...itens.map((i) => i.total))
  if (soma === 0) return <p className="vazio">Sem dados neste recorte.</p>
  return (
    <ul className="barras-h">
      {itens.map((i, idx) => {
        const lider = idx === 0
        return (
          <li key={i.chave} className="barras-h__linha" title={`${formatarInteiro(i.total)} (${formatarPercentual(i.total / soma)})`}>
            <span className={`barras-h__rotulo${lider ? ' barras-h__rotulo--lider' : ''}`}>{i.rotulo}</span>
            <span className="barra barra--grossa">
              <span className={`barra__valor${lider ? ' barra__valor--gold' : ''}`} style={{ width: `${Math.max((i.total / max) * 100, 2)}%` }} />
            </span>
            <span className={`barras-h__valor num${lider ? ' gold' : ''}`}>
              {modo === 'percentual' ? formatarPercentual(i.total / soma) : formatarCompacto(i.total)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
