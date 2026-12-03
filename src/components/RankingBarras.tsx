import { formatarInteiro } from '../lib/formatar'
import { larguraBarra, ordenarRanking, tomDaPosicao, type ItemRankingBarras } from '../lib/rankingBarras'
import type { Time } from '../services/catalogo'
import { Monograma } from './site/Monograma'

export interface LinhaRankingBarras extends ItemRankingBarras {
  time: Time | null
}

interface RankingBarrasProps {
  itens: readonly LinhaRankingBarras[]
  /** Nome da lista para leitor de tela ("Ranking de times"). */
  rotulo: string
  limite?: number
  singular?: string
  plural?: string
}

/**
 * Ranking em barras horizontais: posição · monograma + nome · barra · número.
 * 1º a 3º em gold e o resto em cyan, sobre um trilho sutil. A posição está
 * sempre escrita, então a cor nunca é a única pista. O leitor de tela ouve
 * cada linha inteira ("1º, Palmeiras, 3 torcedores").
 */
export function RankingBarras({ itens, rotulo, limite = 10, singular = 'torcedor', plural = 'torcedores' }: RankingBarrasProps) {
  const linhas = ordenarRanking(itens, limite)
  const maximo = linhas[0]?.total ?? 0
  return (
    <ol className="s-ranking-barras" aria-label={rotulo}>
      {linhas.map((l, i) => {
        const posicao = i + 1
        const unidade = l.total === 1 ? singular : plural
        return (
          <li key={l.id} className={`s-ranking-barras__item s-ranking-barras__item--${tomDaPosicao(posicao)}`}>
            <span className="so-leitor">{`${posicao}º, ${l.nome}, ${formatarInteiro(l.total)} ${unidade}`}</span>
            <span className="s-ranking-barras__posicao" aria-hidden="true">
              {posicao}
            </span>
            <span className="s-ranking-barras__time" aria-hidden="true">
              <Monograma time={l.time} tamanho={24} decorativo />
              <span className="s-ranking-barras__nome">{l.nome}</span>
            </span>
            <span className="s-ranking-barras__trilho" aria-hidden="true">
              <span className="s-ranking-barras__barra" style={{ width: `${larguraBarra(l.total, maximo)}%` }} />
            </span>
            <span className="s-ranking-barras__numero" aria-hidden="true">
              {formatarInteiro(l.total)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
