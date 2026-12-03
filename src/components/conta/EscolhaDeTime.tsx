import { useId, useMemo, useState } from 'react'
import { filtrarTimes } from '../../lib/busca'
import type { Time } from '../../services/catalogo'
import { Icone } from '../Icone'
import { Monograma } from '../site/Monograma'

function Grade({ titulo, times, selecionado, onEscolher }: { titulo: string; times: Time[]; selecionado: Time | null; onEscolher: (t: Time) => void }) {
  const id = useId()
  if (times.length === 0) return null
  return (
    <section aria-labelledby={id} className="conta-times__secao">
      <h2 id={id} className="s-sobretitulo">
        {titulo}
      </h2>
      <ul className="conta-times__grade">
        {times.map((t) => (
          <li key={t.id}>
            <button type="button" className="conta-times__time" aria-pressed={selecionado?.id === t.id} onClick={() => onEscolher(t)}>
              <Monograma time={t} tamanho={40} decorativo />
              <span>{t.nome}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Busca + grade de monogramas com a Série A em destaque (cadastro e troca de time). */
export function EscolhaDeTime({ times, selecionado, onEscolher }: { times: Time[]; selecionado: Time | null; onEscolher: (t: Time) => void }) {
  const idBusca = useId()
  const [busca, setBusca] = useState('')
  const filtrados = useMemo(() => filtrarTimes(times, busca), [times, busca])
  const serieA = busca ? [] : filtrados.filter((t) => t.serie === 'A')
  const demais = busca ? filtrados : filtrados.filter((t) => t.serie !== 'A')
  return (
    <div className="conta-times">
      <div className="s-campo">
        <label className="s-campo__rotulo" htmlFor={idBusca}>
          Buscar time
        </label>
        <div className="s-campo__caixa">
          <Icone nome="search" tamanho={20} />
          <input id={idBusca} type="search" placeholder="Nome, sigla ou UF" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
        </div>
      </div>
      {filtrados.length === 0 && <p className="s-texto-2">Nenhum time encontrado.</p>}
      <Grade titulo="Série A" times={serieA} selecionado={selecionado} onEscolher={onEscolher} />
      <Grade titulo={busca ? 'Resultados' : 'Séries B, C e D'} times={demais} selecionado={selecionado} onEscolher={onEscolher} />
    </div>
  )
}
